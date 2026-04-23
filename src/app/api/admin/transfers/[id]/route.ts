import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { formatCurrency } from "@/lib/utils";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const action = body.action as string;
    const { id } = await params;

    const tx = await prisma.transaction.findUnique({ where: { id } });
    if (!tx) return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    if (tx.type !== "TRANSFER") return NextResponse.json({ error: "Not a transfer" }, { status: 400 });
    if (tx.status !== "PENDING") return NextResponse.json({ error: "Transfer is not pending" }, { status: 400 });

    console.log("Processing transfer:", { id, tx, action });

    if (action === "approve") {
      // Process the transfer: handle internal and external transfers
      // If accounts don't exist, still approve for record keeping (admin can handle transfer on another platform)
      const result = await prisma.$transaction(async (p: any) => {
        let newFromBal = 0;
        
        // Only process balance updates if source account exists
        if (tx.fromAccountId) {
          const fromAccount = await p.account.findUnique({ where: { id: tx.fromAccountId } });
          
          if (fromAccount) {
            const amount = Number(tx.amount || 0);
            const fee = Number(tx.fee || 0) || 0;
            const totalDebit = amount + fee;

            const fromBal = Number(fromAccount.availableBalance || 0);
            if (fromBal < totalDebit) throw new Error("Insufficient funds to approve transfer");

            newFromBal = fromBal - totalDebit;
            await p.account.update({ where: { id: fromAccount.id }, data: { balance: newFromBal, availableBalance: newFromBal } });

            // If internal transfer (toAccountId present), credit destination
            if (tx.toAccountId) {
              const toAccount = await p.account.findUnique({ where: { id: tx.toAccountId } });
              if (toAccount) {
                const toBal = Number(toAccount.availableBalance || 0);
                const newToBal = toBal + amount;
                await p.account.update({ where: { id: toAccount.id }, data: { balance: newToBal, availableBalance: newToBal } });
              }
            }

            // If fee > 0, create FEE transaction record
            if (fee > 0) {
              // Check if FEE transaction already exists to avoid duplicate
              const existingFee = await p.transaction.findUnique({
                where: { reference: `TXN-${tx.reference}-FEE` },
              }).catch(() => null);
              
              if (!existingFee) {
                await p.transaction.create({
                  data: {
                    fromAccountId: fromAccount.id,
                    type: "FEE",
                    status: "COMPLETED",
                    amount: fee,
                    description: "Transfer fee",
                    reference: `TXN-${tx.reference}-FEE`,
                    category: "Fee",
                    balanceAfter: newFromBal,
                  },
                }).catch(() => null); // Ignore if reference already exists
              }
            }

            // Create notification for user if possible
            if (fromAccount?.userId) {
              await p.notification.create({ data: { userId: fromAccount.userId, type: "TRANSACTION", title: "Transfer Approved", message: `Your transfer ${tx.reference} was approved.`, link: `/transactions/${tx.id}` } });
            }
          }
        }

        // Update the original transaction to completed
        const updated = await p.transaction.update({ where: { id: tx.id }, data: { status: "COMPLETED", balanceAfter: newFromBal } });
        return updated;
      });

      return NextResponse.json({ message: "Transfer approved", transaction: result });
    }

    if (action === "decline") {
      // Mark transaction as FAILED and notify
      const updated = await prisma.transaction.update({ where: { id: tx.id }, data: { status: "FAILED" } });
      if (tx.fromAccountId) {
        const accountForNotif = await prisma.account.findUnique({ where: { id: tx.fromAccountId } });
        if (accountForNotif?.userId) {
          await prisma.notification.create({ data: { userId: accountForNotif.userId, type: "TRANSACTION", title: "Transfer Declined", message: `Your transfer ${updated.reference} was declined.`, link: `/transactions/${updated.id}` } });
        }
      }
      return NextResponse.json({ message: "Transfer declined", transaction: updated });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: unknown) {
    console.error("PATCH /api/admin/transfers/[id] error:", err);
    return NextResponse.json({ error: (err as Error)?.message || "Internal server error" }, { status: 500 });
  }
}
