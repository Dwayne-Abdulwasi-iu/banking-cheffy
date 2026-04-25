import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { ObjectId } from "mongodb";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getDb } from "@/lib/mongo";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Check if user is admin
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Only admins can fix transactions" }, { status: 403 });
  }

  const body = await req.json();
  const { transactionId, transactionReference, balanceAfter } = body;

  if (!balanceAfter && balanceAfter !== 0) {
    return NextResponse.json(
      { error: "Missing balanceAfter value or other required fields" },
      { status: 400 }
    );
  }

  if (!transactionId && !transactionReference) {
    return NextResponse.json(
      { error: "Must provide either transactionId or transactionReference" },
      { status: 400 }
    );
  }

  try {
    // Find the transaction
    let transaction;
    if (transactionId) {
      transaction = await prisma.transaction.findUnique({
        where: { id: transactionId },
        include: { fromAccount: true, toAccount: true }
      });
    } else if (transactionReference) {
      transaction = await prisma.transaction.findFirst({
        where: { reference: transactionReference },
        include: { fromAccount: true, toAccount: true }
      });
    }

    if (!transaction) {
      return NextResponse.json(
        { error: "Transaction not found" },
        { status: 404 }
      );
    }

    const oldBalanceAfter = transaction.balanceAfter;

    // Update the transaction
    const updated = await prisma.transaction.update({
      where: { id: transaction.id },
      data: { balanceAfter },
      include: { fromAccount: true, toAccount: true }
    });

    // Sync to MongoDB if using MongoDB
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      try {
        const db = await getDb();
        await db.collection("transactions").updateOne(
          { _id: new ObjectId(transaction.id) },
          { $set: { balanceAfter, updatedAt: new Date() } }
        );
      } catch (syncErr) {
        console.warn("⚠️ MongoDB sync failed:", syncErr);
        // Continue anyway, Prisma update was successful
      }
    }

    return NextResponse.json({
      success: true,
      message: "Transaction balance after updated successfully",
      transaction: {
        id: updated.id,
        reference: updated.reference,
        amount: updated.amount,
        fee: updated.fee,
        type: updated.type,
        status: updated.status,
        oldBalanceAfter,
        newBalanceAfter: updated.balanceAfter,
        fromAccount: updated.fromAccount?.accountNumber,
        toAccount: updated.toAccount?.accountNumber
      }
    });
  } catch (error: unknown) {
    console.error("Fix transaction balance error:", error);
    return NextResponse.json(
      { error: (error as Error)?.message || "Internal error" },
      { status: 500 }
    );
  }
}

// GET endpoint to find transactions with $0 balance after
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Check if user is admin
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Only admins can access this" }, { status: 403 });
  }

  try {
    // Find all completed transactions with $0 balance after
    const zeroBalanceTransactions = await prisma.transaction.findMany({
      where: {
        balanceAfter: 0,
        status: "COMPLETED"
      },
      include: { fromAccount: true, toAccount: true },
      orderBy: { createdAt: "desc" },
      take: 100
    });

    return NextResponse.json({
      count: zeroBalanceTransactions.length,
      transactions: zeroBalanceTransactions.map(tx => ({
        id: tx.id,
        reference: tx.reference,
        type: tx.type,
        amount: tx.amount,
        fee: tx.fee,
        balanceAfter: tx.balanceAfter,
        fromAccount: tx.fromAccount?.accountNumber,
        toAccount: tx.toAccount?.accountNumber,
        createdAt: tx.createdAt
      }))
    });
  } catch (error: unknown) {
    console.error("Error fetching zero balance transactions:", error);
    return NextResponse.json(
      { error: (error as Error)?.message || "Internal error" },
      { status: 500 }
    );
  }
}
