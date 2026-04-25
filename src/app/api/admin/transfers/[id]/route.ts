import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { formatCurrency } from "@/lib/utils";
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  console.log("PATCH /api/admin/transfers/[id] - REQUEST STARTED");
  
  const session = await getServerSession(authOptions);
  if (!session) {
    console.log("PATCH /api/admin/transfers/[id] - NO SESSION");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  console.log("PATCH /api/admin/transfers/[id] - SESSION VALID", { userId: session.user?.id });

  try {
    const body = await req.json();
    const action = body.action as string;
    const { id } = await params;

    console.log("PATCH /api/admin/transfers/[id] - PARAMS", { id, action, bodyKeys: Object.keys(body) });

    const tx = await prisma.transaction.findUnique({ where: { id } });
    
    console.log("PATCH /api/admin/transfers/[id] - TX FOUND", { 
      found: !!tx, 
      txId: tx?.id, 
      txType: tx?.type,
      txStatus: tx?.status 
    });

    if (!tx) return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    if (tx.type !== "TRANSFER") return NextResponse.json({ error: "Not a transfer" }, { status: 400 });
    if (tx.status !== "PENDING") return NextResponse.json({ error: "Transfer is not pending" }, { status: 400 });

    console.log("Processing transfer:", { id, tx, action });

    if (action === "approve") {
      // Process the transfer: handle internal and external transfers
      // If accounts don't exist, still approve for record keeping (admin can handle transfer on another platform)
      let newFromBal = 0;
      let newToBal = 0;
      const result = await prisma.$transaction(async (p: any) => {
        
        console.log("Transfer details for approval:", {
          txId: tx.id,
          fromAccountId: tx.fromAccountId,
          toAccountId: tx.toAccountId,
          type: tx.type,
          status: tx.status,
          amount: tx.amount,
          isExternal: !tx.toAccountId
        });
        
        // Only process balance updates if source account exists
        if (tx.fromAccountId) {
          const fromAccount = await p.account.findUnique({ where: { id: tx.fromAccountId } });
          
          console.log("Fetched from account:", {
            found: !!fromAccount,
            accountId: tx.fromAccountId,
            currentBalance: fromAccount?.balance,
            currentAvailable: fromAccount?.availableBalance
          });

          if (fromAccount) {
            const amount = Number(tx.amount || 0);
            const fee = Number(tx.fee || 0) || 0;
            const totalDebit = amount + fee;

            const fromBal = Number(fromAccount.availableBalance || 0);
            
            console.log("Balance check:", {
              currentBalance: fromBal,
              transferAmount: amount,
              fee: fee,
              totalDebit: totalDebit,
              hasSufficientFunds: fromBal >= totalDebit
            });

            if (fromBal < totalDebit) throw new Error("Insufficient funds to approve transfer");

            newFromBal = fromBal - totalDebit;
            
            console.log("About to update account balance:", {
              accountId: fromAccount.id,
              oldBalance: fromBal,
              newBalance: newFromBal,
              debitAmount: totalDebit
            });

            await p.account.update({ where: { id: fromAccount.id }, data: { balance: newFromBal, availableBalance: newFromBal } });

            console.log("Account balance updated successfully");

            // If internal transfer (toAccountId present), credit destination
            if (tx.toAccountId) {
              const toAccount = await p.account.findUnique({ where: { id: tx.toAccountId } });
              if (toAccount) {
                const toBal = Number(toAccount.availableBalance || 0);
                newToBal = toBal + amount;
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

        // Update the original transaction to completed with balanceAfter
        const updated = await p.transaction.update({ 
          where: { id: tx.id }, 
          data: { 
            status: "COMPLETED", 
            balanceAfter: newFromBal,
            // Ensure updatedAt is refreshed
          } 
        });

        console.log("Transfer updated to COMPLETED:", {
          txId: updated.id,
          status: updated.status,
          reference: updated.reference,
          balanceAfter: updated.balanceAfter,
          fromAccountId: updated.fromAccountId,
          toAccountId: updated.toAccountId
        });

        // If internal transfer with both accounts, create a companion CREDIT transaction record 
        // for the receiving account to ensure it appears in their transaction history
        if (tx.toAccountId && newToBal > 0) {
          const existingCompanion = await p.transaction.findFirst({
            where: { reference: `TXN-${tx.reference}-CREDIT` },
          }).catch(() => null);
          
          if (!existingCompanion) {
            try {
              await p.transaction.create({
                data: {
                  fromAccountId: tx.fromAccountId,
                  toAccountId: tx.toAccountId,
                  type: "TRANSFER",
                  status: "COMPLETED",
                  amount: Number(tx.amount || 0),
                  fee: 0,
                  description: tx.description || "Transfer",
                  reference: `TXN-${tx.reference}-CREDIT`,
                  balanceAfter: newToBal,
                  metadata: { isCompanionRecord: true, originalTransactionId: tx.id },
                },
              });
            } catch (e) {
              console.warn("Failed to create companion transaction record:", e);
              // Don't fail the entire approval if companion record fails
            }
          }
        }

        return updated;
      });

      console.log("TRANSFER APPROVAL COMPLETE:", {
        transactionId: result.id,
        reference: result.reference,
        status: result.status,
        newBalanceAfter: result.balanceAfter,
        amount: result.amount,
        fee: result.fee,
        timestamp: new Date().toISOString()
      });

      // Ensure MongoDB sync if using MongoDB
      if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
        try {
          const db = await getDb();
          console.log("📝 [TRANSFER-APPROVAL] Syncing to MongoDB...");
          
          // Update transaction by reference
          const mongoResult = await db.collection("transactions").updateOne(
            { reference: result.reference },
            { $set: {
              fromAccountId: result.fromAccountId,
              toAccountId: result.toAccountId,
              type: result.type,
              status: result.status,
              amount: result.amount,
              fee: result.fee,
              description: result.description,
              reference: result.reference,
              balanceAfter: result.balanceAfter,
              updatedAt: new Date()
            }},
            { upsert: true }
          );
          
          console.log("📝 [TRANSFER-APPROVAL] Transaction sync result:", {
            matched: mongoResult.matchedCount,
            modified: mongoResult.modifiedCount,
            upserted: mongoResult.upsertedId ? mongoResult.upsertedId.toString() : null,
            reference: result.reference
          });

          // Also sync the updated account balance to MongoDB
          if (tx.fromAccountId) {
            const acctFilter: Record<string, unknown> = { userId: session.user.id };
            try {
              acctFilter['_id'] = new ObjectId(tx.fromAccountId);
            } catch {
              acctFilter['id'] = tx.fromAccountId;
            }

            const accountSyncResult = await db.collection("accounts").updateOne(
              acctFilter as any,
              { $set: {
                balance: newFromBal,
                availableBalance: newFromBal,
                updatedAt: new Date()
              }}
            );

            console.log("📝 [TRANSFER-APPROVAL] Account balance sync result:", {
              accountId: tx.fromAccountId,
              newBalance: newFromBal,
              matched: accountSyncResult.matchedCount,
              modified: accountSyncResult.modifiedCount
            });
          }

          // If internal transfer, also sync the receiving account balance
          if (tx.toAccountId && newToBal > 0) {
            const toAcctFilter: Record<string, unknown> = { userId: session.user.id };
            try {
              toAcctFilter['_id'] = new ObjectId(tx.toAccountId);
            } catch {
              toAcctFilter['id'] = tx.toAccountId;
            }

            const toAccountSyncResult = await db.collection("accounts").updateOne(
              toAcctFilter as any,
              { $set: {
                balance: newToBal,
                availableBalance: newToBal,
                updatedAt: new Date()
              }}
            );

            console.log("📝 [TRANSFER-APPROVAL] Receiving account balance sync result:", {
              accountId: tx.toAccountId,
              newBalance: newToBal,
              matched: toAccountSyncResult.matchedCount,
              modified: toAccountSyncResult.modifiedCount
            });
          }
        } catch (syncErr) {
          console.warn("⚠️ [TRANSFER-APPROVAL] MongoDB sync failed (non-critical):", syncErr);
          // Don't fail the transfer approval if sync fails
        }
      }

      return NextResponse.json({ message: "Transfer approved", transaction: result });
    }

    if (action === "decline") {
      // Mark transaction as FAILED and notify both sender and recipient for internal transfers
      const updated = await prisma.transaction.update({ where: { id: tx.id }, data: { status: "FAILED" } });
      
      // Notify sender
      if (tx.fromAccountId) {
        const accountForNotif = await prisma.account.findUnique({ where: { id: tx.fromAccountId } });
        if (accountForNotif?.userId) {
          await prisma.notification.create({ data: { userId: accountForNotif.userId, type: "TRANSACTION", title: "Transfer Declined", message: `Your transfer ${updated.reference} was declined.`, link: `/transactions/${updated.id}` } });
        }
      }

      // Notify recipient for internal transfers
      if (tx.toAccountId) {
        const toAccount = await prisma.account.findUnique({ where: { id: tx.toAccountId } });
        if (toAccount?.userId) {
          await prisma.notification.create({ data: { userId: toAccount.userId, type: "TRANSACTION", title: "Incoming Transfer Declined", message: `An incoming transfer ${updated.reference} was declined.`, link: `/transactions/${updated.id}` } });
        }
      }

      return NextResponse.json({ message: "Transfer declined", transaction: updated });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: unknown) {
    console.error("PATCH /api/admin/transfers/[id] CAUGHT ERROR:", {
      error: err,
      message: (err as Error)?.message,
      stack: (err as Error)?.stack,
      type: typeof err
    });
    return NextResponse.json({ error: (err as Error)?.message || "Internal server error" }, { status: 500 });
  }
}
