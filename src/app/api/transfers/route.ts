import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import type { PrismaClientType } from '@/lib/prisma-local';
import { generateReference, formatCurrency } from "@/lib/utils";
import { sendTransactionEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { fromAccountId, toAccountId, beneficiaryId, amount, description } = body;

  // Provide clearer validation errors for debugging
  const missing: string[] = [];
  if (!fromAccountId) missing.push("fromAccountId");
  if (amount === undefined || amount === null) missing.push("amount");
  if (missing.length) {
    console.warn("/api/transfers missing fields:", missing, "body:", body);
    return NextResponse.json({ error: "Missing required fields", missing }, { status: 400 });
  }

  const transferAmount = Number(amount);
  if (!isFinite(transferAmount) || transferAmount <= 0) {
    console.warn("/api/transfers invalid amount:", amount, "body:", body);
    return NextResponse.json({ error: "Invalid amount", amount }, { status: 400 });
  }

  // Transfer fee: $0 for internal, $2.50 for external
  const isInternal = Boolean(toAccountId);
  const fee = isInternal ? 0 : 2.5;
  const totalDebit = transferAmount + fee;

  try {
    // For internal transfers (toAccountId provided) create a pending transfer request
    if (isInternal && toAccountId) {
      const reference = generateReference();
      const pending = await prisma.transaction.create({
        data: {
          fromAccountId,
          toAccountId,
          type: "TRANSFER",
          status: "PENDING",
          amount: transferAmount,
          fee,
          description: description || "Transfer",
          reference,
        },
      });

      // Notify admins (try to pick an admin user id)
      try {
        const adminUser = await prisma.user.findFirst({ where: { role: "ADMIN" } });
        if (adminUser) {
          await prisma.notification.create({
            data: {
              userId: adminUser.id,
              type: "TRANSACTION",
              title: "Transfer Approval Required",
              message: `Transfer of ${formatCurrency(transferAmount)} requires approval. Ref: ${reference}`,
              link: `/platform`,
              metadata: { transactionId: pending.id } as any,
            },
          });
        }
      } catch (e) {
        console.error("Failed to create admin notification:", e);
      }

      return NextResponse.json({ message: "Transfer request created", transaction: pending }, { status: 200 });
    }

    // For beneficiary or external transfers, create a pending request instead of processing immediately
    const reference = generateReference();
    const pending = await prisma.transaction.create({
      data: {
        fromAccountId,
        toAccountId: null,
        type: "TRANSFER",
        status: "PENDING",
        amount: transferAmount,
        fee,
        description: description || (beneficiaryId ? `Beneficiary transfer` : `External transfer`),
        reference,
        metadata: { beneficiaryId: beneficiaryId || null, externalAccountNumber: body.externalAccountNumber || null, externalBankName: body.externalBankName || null } as any,
      },
    });

    try {
      const adminUser = await prisma.user.findFirst({ where: { role: "ADMIN" } });
      if (adminUser) {
        await prisma.notification.create({
          data: {
            userId: adminUser.id,
            type: "TRANSACTION",
            title: "Transfer Approval Required",
            message: `Transfer of ${formatCurrency(transferAmount)} requires approval. Ref: ${reference}`,
            link: `/platform`,
            metadata: { transactionId: pending.id } as any,
          },
        });
      }
    } catch (e) {
      console.error("Failed to create admin notification:", e);
    }

    return NextResponse.json({ message: "Transfer request created", transaction: pending }, { status: 200 });
  } catch (error: unknown) {
    const err = error as Error | undefined;
    const msg = err?.message || "Transfer failed";
    // Log full error object/stack for diagnostics
    console.error("/api/transfers error:", error);
    // Treat connectivity/server errors as 503
    const lower = String(msg).toLowerCase();
    if (/can't reach database|failed to connect|timed out|enotfound|ec2|econnrefused|getaddrinfo|mongonetworkerror/i.test(lower || "")) {
      return NextResponse.json({ error: msg }, { status: 503 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
