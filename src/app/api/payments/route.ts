import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import type { PrismaClientType } from '@/lib/prisma-local';
// Use inline Prisma types to avoid namespace export differences
import { generateReference, formatCurrency } from "@/lib/utils";
import { billPaymentSchema } from "@/lib/validations";
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";

interface MongoAccount {
  _id?: unknown;
  id?: string;
  availableBalance?: number | string;
  balance?: number | string;
  userId?: string;
}

interface MongoTransaction {
  _id?: unknown;
  id?: string;
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const validated = billPaymentSchema.safeParse(body);

  if (!validated.success) {
    return NextResponse.json({ error: "Validation failed", issues: validated.error.issues }, { status: 400 });
  }

  const { accountId, billerName, billerCode, accountRef, amount, category, description } = validated.data;
  const payAmount = parseFloat(amount);

  try {
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      const accountsColl = db.collection("accounts");
      const txColl = db.collection("transactions");
      const bpColl = db.collection("billPayments");
      const notifColl = db.collection("notifications");

      let maybeId: string | ObjectId = accountId;
      try { maybeId = new ObjectId(String(accountId)); } catch { maybeId = accountId; }
      const accFilter: Record<string, unknown> = { userId: session.user.id, status: "ACTIVE" };
      accFilter._id = maybeId;
      const acc = await accountsColl.findOne(accFilter as unknown as import('mongodb').Filter<import('mongodb').Document>);
      if (!acc) throw new Error("Account not found or inactive");

      const balance = parseFloat(acc.availableBalance || acc.balance || 0);
      if (balance < payAmount) throw new Error(`Insufficient funds. Available: ${formatCurrency(balance)}`);

      const reference = generateReference();
      const newBalance = balance - payAmount;

      await accountsColl.updateOne(accFilter as unknown as import('mongodb').Filter<import('mongodb').Document>, { $set: { balance: newBalance, availableBalance: newBalance, updatedAt: new Date() } });

      const txDoc = {
        fromAccountId: accountId,
        type: "BILL_PAYMENT",
        status: "COMPLETED",
        amount: payAmount,
        description: description || `Bill payment - ${billerName}`,
        reference,
        category,
        merchantName: billerName,
        balanceAfter: newBalance,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const txRes = await txColl.insertOne(txDoc);
      await bpColl.insertOne({ transactionId: String(txRes.insertedId), billerName, billerCode, accountRef, category, createdAt: new Date() });
      await notifColl.insertOne({ userId: session.user.id, type: "TRANSACTION", title: "Bill Payment Successful", message: `${formatCurrency(payAmount)} paid to ${billerName}. Ref: ${reference}`, link: `/transactions/${String(txRes.insertedId)}`, createdAt: new Date(), isRead: false });
      await notifColl.insertOne({ userId: session.user.id, type: "TRANSACTION", title: "Account Debited", message: `${formatCurrency(payAmount)} has been debited from your account. Balance: ${formatCurrency(newBalance)}`, link: `/transactions/${String(txRes.insertedId)}`, createdAt: new Date(), isRead: false });
      try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}

      return NextResponse.json({ message: "Bill payment successful", transaction: { ...txDoc, id: String(txRes.insertedId), _id: txRes.insertedId } }, { status: 200 });
    }

    const result = await prisma.$transaction(async (tx: any) => {
      const account = await tx.account.findFirst({
        where: { id: accountId, userId: session.user.id, status: "ACTIVE" },
      });

      if (!account) throw new Error("Account not found or inactive");

      const balance = parseFloat(account.availableBalance.toString());
      if (balance < payAmount) {
        throw new Error(`Insufficient funds. Available: ${formatCurrency(balance)}`);
      }

      const reference = generateReference();
      const newBalance = balance - payAmount;

      await tx.account.update({
        where: { id: accountId },
        data: { balance: newBalance, availableBalance: newBalance },
      });

      const transaction = await tx.transaction.create({
        data: {
          fromAccountId: accountId,
          type: "BILL_PAYMENT",
          status: "COMPLETED",
          amount: payAmount,
          description: description || `Bill payment - ${billerName}`,
          reference,
          category,
          merchantName: billerName,
          balanceAfter: newBalance,
        },
      });

      try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}

      await tx.billPayment.create({
        data: {
          transactionId: transaction.id,
          billerName,
          billerCode,
          accountRef,
          category,
        },
      });

      await tx.notification.create({
        data: {
          userId: session.user.id,
          type: "TRANSACTION",
          title: "Bill Payment Successful",
          message: `${formatCurrency(payAmount)} paid to ${billerName}. Ref: ${reference}`,
          link: `/transactions/${transaction.id}`,
        },
      });

      await tx.notification.create({
        data: {
          userId: session.user.id,
          type: "TRANSACTION",
          title: "Account Debited",
          message: `${formatCurrency(payAmount)} has been debited from your account. Balance: ${formatCurrency(newBalance)}`,
          link: `/transactions/${transaction.id}`,
        },
      });

      return transaction;
    });

    return NextResponse.json({ message: "Bill payment successful", transaction: result }, { status: 200 });
  } catch (error: unknown) {
    return NextResponse.json({ error: (error as Error)?.message || "Payment failed" }, { status: 400 });
  }
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      const userAccounts = await db.collection("accounts").find({ userId: session.user.id }).project({ _id: 1 }).toArray();
      const accountIds = userAccounts.map((a: MongoAccount) => String(a._id));
      const txs = await db.collection("transactions").find({ fromAccountId: { $in: accountIds }, type: "BILL_PAYMENT" }).sort({ createdAt: -1 }).limit(50).toArray();
      const payments = await db.collection("billPayments").find({ transactionId: { $in: txs.map((t: MongoTransaction) => String(t._id)) } }).toArray();
      const paymentsByTx: Record<string, unknown> = {};
      for (const p of payments) paymentsByTx[String((p as { transactionId?: unknown }).transactionId)] = p;
      const shaped = txs.map((t: MongoTransaction) => ({ ...t, id: t._id ? String(t._id) : t.id, billPayment: (paymentsByTx[String((t as { _id?: unknown })._id)] || paymentsByTx[String(t.id)]) || null }));
      return NextResponse.json(shaped);
    }

    const userAccounts = await prisma.account.findMany({
      where: { userId: session.user.id },
      select: { id: true },
    });
    const accountIds = userAccounts.map((a: any) => a.id);

    const payments = await prisma.billPayment.findMany({
      where: { transaction: { fromAccountId: { in: accountIds } } },
      include: { transaction: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json(payments);
  } catch (err) {
    console.error('Payments GET error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
