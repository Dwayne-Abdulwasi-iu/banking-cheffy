import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Check if user is admin
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Only admins can fix balances" }, { status: 403 });
  }

  const body = await req.json();
  const { transactionId, accountId } = body;

  if (!transactionId || !accountId) {
    return NextResponse.json({ error: "Missing transactionId or accountId" }, { status: 400 });
  }

  try {
    // Get the transaction
    const tx = await prisma.transaction.findUnique({
      where: { id: transactionId },
      include: { fromAccount: true, toAccount: true }
    });

    if (!tx) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    // Get all transactions for this account, ordered by date
    const allTxsForAccount = await prisma.transaction.findMany({
      where: {
        OR: [
          { fromAccountId: accountId },
          { toAccountId: accountId }
        ],
        status: "COMPLETED"
      },
      orderBy: { createdAt: "asc" },
      include: { fromAccount: true, toAccount: true }
    });

    // Get the account's starting balance (we'll assume the earliest transaction tells us the balance)
    // In this case, we'll calculate backwards from the current balance
    const account = await prisma.account.findUnique({ where: { id: accountId } });
    if (!account) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    // For simplicity, we'll recalculate balances forward from the oldest transaction
    let runningBalance = account.balance;
    
    // Calculate backward from current balance to the start
    for (let i = allTxsForAccount.length - 1; i >= 0; i--) {
      const t = allTxsForAccount[i];
      if (t.fromAccountId === accountId) {
        // Money going out, so balance was higher before
        runningBalance += (t.amount + (t.fee || 0));
      } else if (t.toAccountId === accountId) {
        // Money coming in, so balance was lower before
        runningBalance -= t.amount;
      }
    }

    // Now calculate forward with the correct starting balance
    let balanceAfterTx = runningBalance;
    const updates: { id: string; balanceAfter: number }[] = [];

    for (const t of allTxsForAccount) {
      if (t.fromAccountId === accountId) {
        // Money going out
        balanceAfterTx -= (t.amount + (t.fee || 0));
      } else if (t.toAccountId === accountId) {
        // Money coming in
        balanceAfterTx += t.amount;
      }

      updates.push({ id: t.id, balanceAfter: balanceAfterTx });
    }

    // Apply all updates
    for (const update of updates) {
      await prisma.transaction.update({
        where: { id: update.id },
        data: { balanceAfter: update.balanceAfter }
      });
    }

    // Sync to MongoDB if using MongoDB
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      try {
        const db = await getDb();
        for (const update of updates) {
          await db.collection("transactions").updateOne(
            { id: update.id },
            { $set: { balanceAfter: update.balanceAfter, updatedAt: new Date() } }
          );
        }
      } catch (syncErr) {
        console.warn("⚠️ MongoDB sync failed:", syncErr);
      }
    }

    return NextResponse.json({
      message: `Fixed ${updates.length} transactions`,
      updates,
      startingBalance: runningBalance
    });
  } catch (error: unknown) {
    console.error("Fix balances error:", error);
    return NextResponse.json({ error: (error as Error)?.message || "Internal error" }, { status: 500 });
  }
}
