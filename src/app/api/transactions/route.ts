import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
// Use inline Prisma types to avoid namespace export differences
import type { TransactionType, TransactionStatus } from '@prisma/client';
import type { TransactionWhereInputLocal } from '@/lib/prisma-local';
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
  const id = searchParams.get("id");

  const skip = (page - 1) * limit;

  try {
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      const userAccounts = await db.collection("accounts").find({ userId: session.user.id }).project({ _id: 1 }).toArray();
      const accountIds = userAccounts.map((a: MongoAccount) => a._id ? String(a._id) : a.id).filter(Boolean);

      console.log("🔍 [TRANSACTIONS] User's accounts:", {
        userId: session.user.id,
        accountIds: accountIds,
        accountCount: userAccounts.length,
      });

      // If specific ID is requested, bypass account filtering
      if (id) {
        try {
          const singleTx = await db.collection("transactions").findOne({ 
            $or: [{ id: id }, { _id: new ObjectId(id) }]
          });
          
          if (!singleTx) {
            return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
          }

          const accountsMap: Record<string, MongoAccount> = {};
          const neededAccountIds = [singleTx.fromAccountId, singleTx.toAccountId].filter(Boolean);
          if (neededAccountIds.length) {
            const converted = neededAccountIds.map((id) => {
              try { return new ObjectId(String(id)); } catch { return undefined; }
            }).filter((v): v is ObjectId => v !== undefined);
            const accs = converted.length ? await db.collection("accounts").find({ _id: { $in: converted } }).toArray() : [];
            for (const a of accs) accountsMap[String(a._id)] = { ...a, id: String(a._id) } as MongoAccount;
          }

          const shaped = {
            ...singleTx,
            id: singleTx._id ? String(singleTx._id) : singleTx.id,
            fromAccountId: singleTx.fromAccountId ? String(singleTx.fromAccountId) : singleTx.fromAccountId,
            toAccountId: singleTx.toAccountId ? String(singleTx.toAccountId) : singleTx.toAccountId,
            fromAccount: accountsMap[String(singleTx.fromAccountId)] || null,
            toAccount: accountsMap[String(singleTx.toAccountId)] || null,
            amount: Number((singleTx as any).amount) || 0,
            type: (singleTx as any).type,
            status: (singleTx as any).status,
            description: (singleTx as any).description,
            reference: (singleTx as any).reference,
            createdAt: (singleTx as any).createdAt,
          };

          return NextResponse.json({ transactions: [shaped], accountIds });
        } catch (err) {
          console.error("Error fetching single transaction:", err);
          return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
        }
      }

      const filter: Record<string, unknown> = { $or: [ { fromAccountId: { $in: accountIds } }, { toAccountId: { $in: accountIds } } ] };
      if (accountId && accountIds.includes(accountId)) {
        console.log("🔍 [TRANSACTIONS] Filtering by single accountId:", accountId);
        (filter as Record<string, unknown>).$or = [ { fromAccountId: accountId }, { toAccountId: accountId } ];
      }
      if (type) {
        console.log("🔍 [TRANSACTIONS] Filtering by type:", type);
        (filter as Record<string, unknown>).type = type;
      }
      if (status) {
        console.log("🔍 [TRANSACTIONS] Filtering by status:", status);
        (filter as Record<string, unknown>).status = status;
      }
      if (search) {
        console.log("🔍 [TRANSACTIONS] Filtering by search:", search);
        (filter as Record<string, unknown>).$text = { $search: search };
      }
      if (startDate || endDate) {
        const createdFilter: Record<string, unknown> = {};
        if (startDate) createdFilter.$gte = new Date(startDate);
        if (endDate) createdFilter.$lte = new Date(new Date(endDate).setHours(23,59,59));
        (filter as Record<string, unknown>).createdAt = createdFilter;
      }

      console.log("🔍 [TRANSACTIONS] Final filter:", JSON.stringify(filter, null, 2));

      // Check if ANY transaction exists with this reference (debug)
      const allTxns = await db.collection("transactions").find({}).toArray();
      console.log("🔍 [TRANSACTIONS] Total transactions in DB:", allTxns.length);
      if (search) {
        const txWithRef = await db.collection("transactions").findOne({ reference: search });
        console.log("🔍 [TRANSACTIONS] Looking for reference '" + search + "':", txWithRef ? "FOUND" : "NOT FOUND");
        if (txWithRef) {
          console.log("🔍 [TRANSACTIONS] Transaction details:", {
            id: txWithRef._id,
            reference: (txWithRef as any).reference,
            status: (txWithRef as any).status,
            fromAccountId: (txWithRef as any).fromAccountId,
            toAccountId: (txWithRef as any).toAccountId,
            userId: (txWithRef as any).userId
          });
        }
      }

      const total = await db.collection("transactions").countDocuments(filter);
      const transactions = await db.collection("transactions").find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray();

      console.log("🔍 [TRANSACTIONS] Query results:", {
        total: total,
        returned: transactions.length,
        filter: JSON.stringify(filter),
        queryParams: { page, limit, type, status, accountId, search, startDate, endDate }
      });

      if (transactions.length > 0) {
        console.log("🔍 [TRANSACTIONS] First 3 transactions:", transactions.slice(0, 3).map((t: MongoTransaction) => ({
          id: t.id || t._id,
          fromAccountId: t.fromAccountId,
          toAccountId: t.toAccountId,
          type: (t as any).type,
          status: (t as any).status,
          reference: (t as any).reference,
          amount: (t as any).amount
        })));
      } else {
        console.log("🔍 [TRANSACTIONS] ⚠️ NO transactions returned! Checking accounts...");
        const acctCheck = await db.collection("accounts").findOne({ _id: accountIds.length > 0 ? new ObjectId(accountIds[0]) : undefined });
        console.log("🔍 [TRANSACTIONS] First account check:", acctCheck);
      }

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
        amount: Number((t as any).amount) || 0,
        type: (t as any).type,
        status: (t as any).status,
        description: (t as any).description,
        reference: (t as any).reference,
        createdAt: (t as any).createdAt,
      }));

      return NextResponse.json({ transactions: shaped, total, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }, accountIds });
    }

    // Prisma fallback
    const userAccounts = await prisma.account.findMany({ where: { userId: session.user.id }, select: { id: true } });
    const accountIds = userAccounts.map((a: any) => a.id);

    // If specific ID is requested, bypass account filtering
    if (id) {
      const transaction = await prisma.transaction.findUnique({
        where: { id },
        include: {
          fromAccount: { select: { accountName: true, accountNumber: true, accountType: true } },
          toAccount: { select: { accountName: true, accountNumber: true, accountType: true } },
          billPayment: true,
        },
      });

      if (!transaction) {
        return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
      }

      return NextResponse.json({ transactions: [transaction], accountIds });
    }

    const whereBase: TransactionWhereInputLocal = {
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
      (where as TransactionWhereInputLocal).AND = [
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
      (where as TransactionWhereInputLocal).createdAt = createdObj as unknown as TransactionWhereInputLocal;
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
      total,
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
