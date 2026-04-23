import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import type { AccountUpdateManyMutationInputLocal } from '@/lib/prisma-local';
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";
// Use inline Prisma types to avoid namespace export differences

interface MongoTransaction {
  _id?: unknown;
  id?: string;
  fromAccountId?: string;
  toAccountId?: string;
  createdAt?: string | Date;
  [key: string]: unknown;
}

interface MongoAccount {
  _id?: unknown;
  id?: string;
  cards?: unknown[];
  [key: string]: unknown;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await params;

    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      // try to match by ObjectId or by string id
      const filter: Record<string, unknown> = { userId: session.user.id };
      try {
        filter['_id'] = new ObjectId(id as string);
      } catch {
        filter['id'] = id as string;
      }

      const acct = await db.collection("accounts").findOne(filter);
      if (!acct) return NextResponse.json({ error: "Account not found" }, { status: 404 });

      const accountIdStr = acct._id ? String(acct._id) : acct.id;

      // load recent transactions for this account
      const txFilter: Record<string, unknown> = { $or: [{ fromAccountId: accountIdStr }, { toAccountId: accountIdStr }] };
      const transactions = await db.collection("transactions").find(txFilter).sort({ createdAt: -1 }).limit(10).toArray() as MongoTransaction[];

      // populate related accounts
      const neededAccountIds = Array.from(new Set(transactions.flatMap((t: MongoTransaction) => [t.fromAccountId, t.toAccountId].filter(Boolean))));
      const converted = neededAccountIds.map((aid) => {
        try { return new ObjectId(String(aid)); } catch { return undefined; }
      }).filter((v): v is ObjectId => v !== undefined);
      const accs = converted.length ? await db.collection("accounts").find({ _id: { $in: converted } }).toArray() : [];
      const accountsMap: Record<string, MongoAccount> = {};
      for (const a of accs) accountsMap[String(a._id)] = { ...a, id: String(a._id) } as MongoAccount;

      const shaped = transactions.map((t: MongoTransaction) => ({
        ...t,
        id: t._id ? String(t._id) : t.id,
        fromAccountId: t.fromAccountId ? String(t.fromAccountId) : t.fromAccountId,
        toAccountId: t.toAccountId ? String(t.toAccountId) : t.toAccountId,
        fromAccount: accountsMap[String(t.fromAccountId || '')] || null,
        toAccount: accountsMap[String(t.toAccountId || '')] || null,
      }));

      const account = {
        ...acct,
        id: acct._id ? String(acct._id) : acct.id,
        transactions: shaped,
        cards: acct.cards || [],
      };

      return NextResponse.json(account);
    }

    const account = await prisma.account.findFirst({
      where: { id, userId: session.user.id },
      include: {
        sentTransactions: {
          orderBy: { createdAt: "desc" },
          take: 10,
          include: { toAccount: true },
        },
        receivedTransactions: {
          orderBy: { createdAt: "desc" },
          take: 10,
          include: { fromAccount: true },
        },
        cards: true,
      },
    });

    if (!account) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    // Normalize prisma shape to match client expectation: combine sent/received into transactions
    const sent = (account as { sentTransactions?: { createdAt?: string | Date }[] }).sentTransactions || [];
    const recv = (account as { receivedTransactions?: { createdAt?: string | Date }[] }).receivedTransactions || [];
    const combined = [...sent, ...recv].sort((a: { createdAt?: string | Date }, b: { createdAt?: string | Date }) => new Date((b.createdAt as string) || '').getTime() - new Date((a.createdAt as string) || '').getTime()).slice(0, 10);
    const out = {
      ...account,
      transactions: combined,
    };

    return NextResponse.json(out);
  } catch (err: unknown) {
    console.error("Accounts [id] GET error:", err);
    return NextResponse.json({ error: (err as Error)?.message || "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const body = await req.json();
  const { accountName, status } = body;

  // Admin can change status; user can only rename
  const updateData: Partial<{ accountName?: string; status?: string }> = {};
  if (accountName) updateData.accountName = accountName;
  if (status && session.user.role === "ADMIN") updateData.status = status;

  const account = await prisma.account.updateMany({
    where: { id, userId: session.user.id },
    data: updateData as AccountUpdateManyMutationInputLocal,
  });

  if (!account.count) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

  return NextResponse.json({ message: "Account updated" });
}
