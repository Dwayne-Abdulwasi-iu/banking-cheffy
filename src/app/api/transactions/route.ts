import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
// Use inline Prisma types to avoid namespace export differences
import type { TransactionType, TransactionStatus } from '@prisma/client';
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";

// Minimal Mongo document shapes used here
interface MongoTransaction {
  _id?: unknown;
  id?: string;
  fromAccountId?: string;
  toAccountId?: string;
  userId?: string;
  createdAt?: string | Date;
}

interface MongoAccount {
  _id?: unknown;
  id?: string;
  accountName?: string;
  accountNumber?: string;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");
  const type = searchParams.get("type");
  const status = searchParams.get("status");
  const accountId = searchParams.get("accountId");
  const search = searchParams.get("search");
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");

  const skip = (page - 1) * limit;

  try {
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      const userAccounts = await db.collection("accounts").find({ userId: session.user.id }).project({ _id: 1 }).toArray();
      const accountIds = userAccounts.map((a: MongoAccount) => a._id ? String(a._id) : a.id).filter(Boolean);

      const filter: Record<string, unknown> = { $or: [ { fromAccountId: { $in: accountIds } }, { toAccountId: { $in: accountIds } } ] };
      if (accountId && accountIds.includes(accountId)) (filter as Record<string, unknown>).$or = [ { fromAccountId: accountId }, { toAccountId: accountId } ];
      if (type) (filter as Record<string, unknown>).type = type;
      if (status) (filter as Record<string, unknown>).status = status;
      if (search) (filter as Record<string, unknown>).$text = { $search: search };
      if (startDate || endDate) {
        const createdFilter: Record<string, unknown> = {};
        if (startDate) createdFilter.$gte = new Date(startDate);
        if (endDate) createdFilter.$lte = new Date(new Date(endDate).setHours(23,59,59));
        (filter as Record<string, unknown>).createdAt = createdFilter;
      }

      const total = await db.collection("transactions").countDocuments(filter);
      const transactions = await db.collection("transactions").find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray();

      // Simple populate for fromAccount/toAccount
      const accountsMap: Record<string, MongoAccount> = {};
      const neededAccountIds = Array.from(new Set(transactions.flatMap((t: MongoTransaction) => [t.fromAccountId, t.toAccountId].filter(Boolean))));
      if (neededAccountIds.length) {
        const converted = neededAccountIds.map((id) => {
          try { return new ObjectId(String(id)); } catch { return undefined; }
        }).filter((v): v is ObjectId => v !== undefined);
        const accs = converted.length ? await db.collection("accounts").find({ _id: { $in: converted } }).toArray() : [];
        for (const a of accs) accountsMap[String(a._id)] = { ...a, id: String(a._id) } as MongoAccount;
      }

      const shaped = transactions.map((t: MongoTransaction) => ({
        ...t,
        id: t._id ? String(t._id) : t.id,
        fromAccountId: t.fromAccountId ? String(t.fromAccountId) : t.fromAccountId,
        toAccountId: t.toAccountId ? String(t.toAccountId) : t.toAccountId,
        fromAccount: accountsMap[String(t.fromAccountId)] || null,
        toAccount: accountsMap[String(t.toAccountId)] || null,
      }));

      return NextResponse.json({ transactions: shaped, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }, accountIds });
    }

    // Prisma fallback
    const userAccounts = await prisma.account.findMany({ where: { userId: session.user.id }, select: { id: true } });
    const accountIds = userAccounts.map((a) => a.id);

    const whereBase: import('@prisma/client').Prisma.TransactionWhereInput = {
      OR: [
        { fromAccountId: { in: accountIds } },
        { toAccountId: { in: accountIds } },
      ],
    };
    const where = whereBase;

    if (accountId && accountIds.includes(accountId)) {
      where.OR = [{ fromAccountId: accountId }, { toAccountId: accountId }];
    }

    if (type) where.type = type as unknown as TransactionType;
    if (status) where.status = status as unknown as TransactionStatus;
    if (search) {
      (where as import('@prisma/client').Prisma.TransactionWhereInput).AND = [
        {
          OR: [
            { description: { contains: search, mode: "insensitive" } },
            { reference: { contains: search, mode: "insensitive" } },
            { merchantName: { contains: search, mode: "insensitive" } },
            { category: { contains: search, mode: "insensitive" } },
          ],
        },
      ];
    }
    if (startDate || endDate) {
      const createdObj: Record<string, unknown> = {};
      if (startDate) createdObj.gte = new Date(startDate);
      if (endDate) createdObj.lte = new Date(new Date(endDate).setHours(23, 59, 59));
      (where as import('@prisma/client').Prisma.TransactionWhereInput).createdAt = createdObj as unknown as import('@prisma/client').Prisma.TransactionWhereInput['createdAt'];
    }

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          fromAccount: { select: { accountName: true, accountNumber: true, accountType: true } },
          toAccount: { select: { accountName: true, accountNumber: true, accountType: true } },
          billPayment: true,
        },
      }),
      prisma.transaction.count({ where }),
    ]);

    return NextResponse.json({
      transactions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      accountIds,
    });
  } catch (err) {
    console.error('Transactions GET error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
