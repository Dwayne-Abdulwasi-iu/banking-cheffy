import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
// Use inline Prisma types to avoid namespace export differences
import { generateReference, formatCurrency } from "@/lib/utils";
import { sendTransactionEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { fromAccountId, toAccountId, beneficiaryId, amount, description } = body;

  if (!fromAccountId || amount === undefined) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const transferAmount = parseFloat(amount);
  if (isNaN(transferAmount) || transferAmount <= 0) {
    return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
  }

  // Transfer fee: $0 for internal, $2.50 for external
  const isInternal = Boolean(toAccountId);
  const fee = isInternal ? 0 : 2.5;
  const totalDebit = transferAmount + fee;

  try {
    const result = await prisma.$transaction(async (tx: import('@prisma/client').Prisma.TransactionClient) => {
      // Lock and get from account
      const fromAccount = await tx.account.findFirst({
        where: { id: fromAccountId, userId: session.user.id, status: "ACTIVE" },
      });

      if (!fromAccount) {
        throw new Error("Source account not found or inactive");
      }

      const fromBalance = parseFloat(fromAccount.availableBalance.toString());
      if (fromBalance < totalDebit) {
        throw new Error(
          `Insufficient funds. Available: ${formatCurrency(fromBalance)}, Required: ${formatCurrency(totalDebit)}`
        );
      }

      // Daily transfer limit check ($10,000)
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const todayTransfers = await tx.transaction.aggregate({
        where: {
          fromAccountId,
          type: "TRANSFER",
          createdAt: { gte: todayStart },
          status: "COMPLETED",
        },
        _sum: { amount: true },
      });

      const todayTotal =
        parseFloat((todayTransfers._sum.amount || 0).toString()) + transferAmount;
      if (todayTotal > 10000) {
        throw new Error("Daily transfer limit of $10,000 exceeded");
      }

      const reference = generateReference();
      const newFromBalance = fromBalance - totalDebit;

      // Update from account
      await tx.account.update({
        where: { id: fromAccountId },
        data: {
          balance: newFromBalance,
          availableBalance: newFromBalance,
        },
      });

      // Create the transfer transaction
      const transaction = await tx.transaction.create({
        data: {
          fromAccountId,
          toAccountId: isInternal ? toAccountId : null,
          type: "TRANSFER",
          status: "COMPLETED",
          amount: transferAmount,
          fee,
          description: description || "Transfer",
          reference,
          balanceAfter: newFromBalance,
        },
      });

      // If internal transfer, credit the to account
      if (isInternal && toAccountId) {
        const toAccount = await tx.account.findFirst({
          where: { id: toAccountId, status: "ACTIVE" },
        });

        if (!toAccount) throw new Error("Destination account not found or inactive");

        const toBalance = parseFloat(toAccount.availableBalance.toString());
        const newToBalance = toBalance + transferAmount;

        await tx.account.update({
          where: { id: toAccount.id },
          data: { balance: newToBalance, availableBalance: newToBalance },
        });

        // Create receive transaction record
        await tx.transaction.update({
          where: { id: transaction.id },
          data: { balanceAfter: newFromBalance },
        });
      }

      // If external transfer, create fee transaction if fee > 0
      if (fee > 0) {
        await tx.transaction.create({
          data: {
            fromAccountId,
            type: "FEE",
            status: "COMPLETED",
            amount: fee,
            description: "Transfer fee",
            reference: `${reference}-FEE`,
            category: "Fee",
            balanceAfter: newFromBalance,
          },
        });
      }

      // Notifications
      await tx.notification.create({
        data: {
          userId: session.user.id,
          type: "TRANSACTION",
          title: "Transfer Sent",
          message: `${formatCurrency(transferAmount)} has been transferred successfully. Ref: ${reference}`,
          link: `/transactions/${transaction.id}`,
          metadata: { transactionId: transaction.id, amount: transferAmount },
        },
      });

      return { transaction, fromAccount };
    });

    // Send email notification
    const user = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (user) {
      try {
        await sendTransactionEmail(user.email, user.firstName, {
          type: "TRANSFER",
          amount: formatCurrency(transferAmount),
          reference: result.transaction.reference,
          description: description || "Transfer",
          date: new Date().toLocaleString(),
          balance: formatCurrency(parseFloat(result.fromAccount.availableBalance.toString()) - totalDebit),
        });
      } catch (e) {
        console.error("Email send failed:", e);
      }
    }

    try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}

    return NextResponse.json({ message: "Transfer completed successfully", transaction: result.transaction }, { status: 200 });
  } catch (error: unknown) {
    return NextResponse.json({ error: (error as Error)?.message || "Transfer failed" }, { status: 400 });
  }
}
