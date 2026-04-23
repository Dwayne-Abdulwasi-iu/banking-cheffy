import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";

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
      let filter: any = { userId: session.user.id };
      try {
        filter._id = new ObjectId(id as string);
      } catch {
        filter.id = id as string;
      }

      const acct = await db.collection("accounts").findOne(filter);
      if (!acct) return NextResponse.json({ error: "Account not found" }, { status: 404 });

      const accountIdStr = acct._id ? String(acct._id) : acct.id;

      // load recent transactions for this account
      const txFilter: any = { $or: [{ fromAccountId: accountIdStr }, { toAccountId: accountIdStr }] };
      const transactions = await db.collection("transactions").find(txFilter).sort({ createdAt: -1 }).limit(10).toArray();

      // populate related accounts
      const neededAccountIds = Array.from(new Set(transactions.flatMap((t: any) => [t.fromAccountId, t.toAccountId].filter(Boolean))));
      const converted = neededAccountIds.map((aid) => {
        try { return new ObjectId(aid); } catch { return aid; }
      });
      const accs = converted.length ? await db.collection("accounts").find({ _id: { $in: converted } }).toArray() : [];
      const accountsMap: any = {};
      for (const a of accs) accountsMap[String(a._id)] = { ...a, id: String(a._id) };

      const shaped = transactions.map((t: any) => ({
        ...t,
        id: t._id ? String(t._id) : t.id,
        fromAccountId: t.fromAccountId ? String(t.fromAccountId) : t.fromAccountId,
        toAccountId: t.toAccountId ? String(t.toAccountId) : t.toAccountId,
        fromAccount: accountsMap[String(t.fromAccountId)] || null,
        toAccount: accountsMap[String(t.toAccountId)] || null,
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
    const sent = (account as any).sentTransactions || [];
    const recv = (account as any).receivedTransactions || [];
    const combined = [...sent, ...recv].sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 10);
    const out = {
      ...account,
      transactions: combined,
    };

    return NextResponse.json(out);
  } catch (err) {
    console.error("Accounts [id] GET error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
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
  const updateData: any = {};
  if (accountName) updateData.accountName = accountName;
  if (status && session.user.role === "ADMIN") updateData.status = status;

  const account = await prisma.account.updateMany({
    where: { id, userId: session.user.id },
    data: updateData,
  });

  if (!account.count) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

  return NextResponse.json({ message: "Account updated" });
}
