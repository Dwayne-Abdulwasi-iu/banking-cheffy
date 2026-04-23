import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import type { WhereInputLocal } from '@/lib/prisma-local';
// Use inline Prisma types to avoid namespace export differences
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";

interface MongoLoan {
  _id?: unknown;
  id?: string;
  userId?: string;
  disbursementAccountId?: string;
  loanType?: string;
  totalAmount?: number;
  termMonths?: number;
  [key: string]: unknown;
}

interface MongoUserMini {
  _id?: unknown;
  firstName?: string;
  lastName?: string;
  email?: string;
}

interface MongoAccountMini {
  _id?: unknown;
  accountName?: string;
  accountNumber?: string;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Use session role (avoid calling Prisma in Mongo deployments)
  if (session.user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || "PENDING";
  const page = parseInt(searchParams.get("page") || "1");
  const limit = 20;

  try {
    if (process.env.DATABASE_URL?.startsWith("mongodb")) {
      const db = await getDb();
      const filter: Record<string, unknown> = { status };
      const cursor = db.collection("loans").find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit);
      const loans = await cursor.toArray() as MongoLoan[];

      // populate user and disbursementAccount minimal fields
      const userIds = Array.from(new Set(loans.map((l: MongoLoan) => l.userId)));
      const convertedUserIds = userIds.map((id) => {
        try { return new ObjectId(String(id)); } catch { return undefined; }
      }).filter((v): v is ObjectId => v !== undefined);
      const users = convertedUserIds.length ? await db.collection("users").find({ _id: { $in: convertedUserIds } }).toArray().catch(() => [] as MongoUserMini[]) : [] as MongoUserMini[];
      const usersMap = new Map(users.map((u: MongoUserMini) => [String(u._id), { id: String(u._id), firstName: u.firstName, lastName: u.lastName, email: u.email }]));

      const accountIds = Array.from(new Set(loans.map((l: MongoLoan) => l.disbursementAccountId).filter(Boolean)));
      const convertedAccountIds = accountIds.map((id) => {
        try { return new ObjectId(String(id)); } catch { return undefined; }
      }).filter((v): v is ObjectId => v !== undefined);
      const accounts = convertedAccountIds.length ? await db.collection("accounts").find({ _id: { $in: convertedAccountIds } }).toArray().catch(() => [] as MongoAccountMini[]) : [] as MongoAccountMini[];
      const accountsMap = new Map(accounts.map((a: MongoAccountMini) => [String((a as { _id?: unknown })._id), { accountName: a.accountName, accountNumber: a.accountNumber }]));

      const mapped = loans.map((l: MongoLoan) => ({
        ...l,
        id: String(l._id),
        user: usersMap.get(String(l.userId)) || null,
        disbursementAccount: l.disbursementAccountId ? accountsMap.get(String(l.disbursementAccountId)) || null : null,
      }));

      const total = await db.collection("loans").countDocuments(filter);
      return NextResponse.json({ loans: mapped, total });
    }

    const wherePrisma = { status: status } as WhereInputLocal;
    const loans = await prisma.loan.findMany({
      where: wherePrisma,
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    });

    const total = await prisma.loan.count({ where: wherePrisma });

    return NextResponse.json({ loans, total });
  } catch (err: unknown) {
    console.error("GET /api/admin/loans error:", err);
    return NextResponse.json({ error: (err as Error)?.message || "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (user?.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { loanId, action } = await req.json();

  try {
    if (process.env.DATABASE_URL?.startsWith("mongodb")) {
      const db = await getDb();
      // Build filter for loan id using ObjectId when possible
      let loanFilter: Record<string, unknown> = { _id: String(loanId) };
      try { loanFilter = { _id: new ObjectId(String(loanId)) }; } catch { loanFilter = { _id: String(loanId) }; }
      const loan = await db.collection("loans").findOne(loanFilter as unknown as import('mongodb').Filter<import('mongodb').Document>);
      if (!loan) return NextResponse.json({ error: "Loan not found" }, { status: 404 });

      if (action === "approve") {
        const startDate = new Date();
        const endDate = new Date();
        endDate.setMonth(endDate.getMonth() + loan.termMonths);

        let accountId: unknown = null;
        if (loan.disbursementAccountId) {
          try { accountId = new ObjectId(loan.disbursementAccountId); } catch { accountId = loan.disbursementAccountId; }
        }

        const ops: unknown[] = [];
        ops.push({ updateOne: { filter: { _id: new ObjectId(loanId) }, update: { $set: { status: "ACTIVE", startDate, endDate, remainingBalance: loan.totalAmount } } } });

        if (accountId) {
          ops.push({ updateOne: { filter: { _id: accountId }, update: { $inc: { balance: loan.totalAmount, availableBalance: loan.totalAmount } } } });

          ops.push({ insertOne: { document: { toAccountId: accountId, type: "DEPOSIT", amount: loan.totalAmount, description: `${loan.loanType} Loan Disbursement`, status: "COMPLETED", reference: `LOAN-${String(loanId).slice(0,8).toUpperCase()}`, createdAt: new Date() } } });
        }

        ops.push({ insertOne: { document: { userId: loan.userId, title: "Loan Approved! 🎉", message: `Your ${loan.loanType.toLowerCase()} loan of $${(loan.totalAmount || 0).toLocaleString()} has been approved and disbursed to your account.`, type: "LOAN", createdAt: new Date(), read: false } } });

        // Execute operations across collections sequentially (bulkWrite across DB not available)
        await db.collection("loans").updateOne({ _id: new ObjectId(loanId) }, { $set: { status: "ACTIVE", startDate, endDate, remainingBalance: loan.totalAmount } });
        if (accountId) {
          await db.collection("accounts").updateOne({ _id: accountId }, { $inc: { balance: loan.totalAmount, availableBalance: loan.totalAmount } });
          await db.collection("transactions").insertOne({ toAccountId: accountId, type: "DEPOSIT", amount: loan.totalAmount, description: `${loan.loanType} Loan Disbursement`, status: "COMPLETED", reference: `LOAN-${String(loanId).slice(0,8).toUpperCase()}`, createdAt: new Date() });
        }
        await db.collection("notifications").insertOne({ userId: loan.userId, title: "Loan Approved! 🎉", message: `Your ${loan.loanType.toLowerCase()} loan of $${(loan.totalAmount || 0).toLocaleString()} has been approved and disbursed to your account.`, type: "LOAN", createdAt: new Date(), read: false });
        try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}
      } else if (action === "reject") {
        await db.collection("loans").updateOne({ _id: new ObjectId(loanId) }, { $set: { status: "REJECTED" } });
        await db.collection("notifications").insertOne({ userId: loan.userId, title: "Loan Application Update", message: `Your ${loan.loanType.toLowerCase()} loan application of $${(loan.totalAmount || 0).toLocaleString()} was not approved at this time. Please contact support for more details.`, type: "LOAN", createdAt: new Date(), read: false });
        try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}
      }

      return NextResponse.json({ message: "Loan updated successfully" });
    }

    const loan = await prisma.loan.findUnique({ where: { id: loanId } });
    if (!loan) return NextResponse.json({ error: "Loan not found" }, { status: 404 });

    if (action === "approve") {
      const startDate = new Date();
      const endDate = new Date();
      endDate.setMonth(endDate.getMonth() + loan.termMonths);

      await prisma.$transaction([
        prisma.loan.update({
          where: { id: loanId },
          data: { status: "ACTIVE", startDate, endDate, remainingBalance: loan.principalAmount },
        }),
        prisma.notification.create({
          data: {
            userId: loan.userId,
            title: "Loan Approved! 🎉",
            message: `Your ${loan.loanType.toLowerCase()} loan of $${loan.principalAmount.toString()} has been approved.`,
            type: "LOAN",
          },
        }),
      ]);
      try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}
    } else if (action === "reject") {
      await prisma.$transaction([
        prisma.loan.update({ where: { id: loanId }, data: { status: "REJECTED" } }),
        prisma.notification.create({
          data: {
            userId: loan.userId,
            title: "Loan Application Update",
            message: `Your ${loan.loanType.toLowerCase()} loan application was not approved at this time. Please contact support for more details.`,
            type: "LOAN",
          },
        }),
      ]);
      try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}
    }

    return NextResponse.json({ message: "Loan updated successfully" });
    } catch (err: unknown) {
    console.error("PATCH /api/admin/loans error:", err);
    return NextResponse.json({ error: (err as Error)?.message || "Internal Server Error" }, { status: 500 });
  }
}
