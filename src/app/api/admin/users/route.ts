import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import type { WhereInputLocal, TransactionUncheckedCreateInputLocal } from '@/lib/prisma-local';
// Use inline Prisma types to avoid namespace export differences
import { getDb } from "@/lib/mongo";
import { generateReference, formatCurrency } from "@/lib/utils";
import { ObjectId } from "mongodb";

type SessionLike = { user?: { id?: string; role?: string } } | null;

interface MongoUser {
  _id?: unknown;
  id?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  role?: string;
  isActive?: boolean;
  createdAt?: Date;
}

interface MongoAccountAgg {
  _id: string;
  count?: number;
  balance?: number;
}

async function ensureAdmin(session: SessionLike) {
  if (!session?.user?.id) return false;
  return session.user.role === "ADMIN";
}

async function writeAudit({ session, req, action, entity, entityId, oldValues, newValues, success = true, errorMessage }: { session?: SessionLike; req: NextRequest; action: string; entity?: string; entityId?: string; oldValues?: unknown; newValues?: unknown; success?: boolean; errorMessage?: string }) {
  try {
    const ua = req.headers.get("user-agent") || null;
    const ip = req.headers.get("x-forwarded-for") ?? null;

    if (process.env.DATABASE_URL?.startsWith("mongodb")) {
      const db = await getDb();
      await db.collection("auditLogs").insertOne({
        userId: session?.user?.id || null,
        action,
        entity: entity || null,
        entityId: entityId || null,
        oldValues: oldValues || null,
        newValues: newValues || null,
        ipAddress: ip,
        userAgent: ua,
        success: success,
        errorMessage: errorMessage || null,
        createdAt: new Date(),
      });
      return;
    }

    // Prisma audit
    await prisma.auditLog.create({
      data: {
        userId: session?.user?.id || null,
        action,
        entity,
        entityId,
        oldValues: oldValues || undefined,
        newValues: newValues || undefined,
        ipAddress: ip || undefined,
        userAgent: ua || undefined,
        success,
        errorMessage: errorMessage || undefined,
      },
    });
  } catch (e: unknown) {
    console.error("writeAudit error:", e);
  }
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!await ensureAdmin(session)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") || "1");
  const limit = 20;
  const q = searchParams.get("search") || "";

  try {
    if (process.env.DATABASE_URL?.startsWith("mongodb")) {
      const db = await getDb();
      const filter: Record<string, unknown> = {};
      if (q) filter.$or = [{ email: { $regex: q, $options: "i" } }, { firstName: { $regex: q, $options: "i" } }, { lastName: { $regex: q, $options: "i" } }];

      const cursor = db.collection("users").find(filter).skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 });
      const users = await cursor.toArray();
      const total = await db.collection("users").countDocuments(filter);

      const userIds = users.map((u: MongoUser) => String(u._id));
      const accounts = await db.collection("accounts").aggregate([
        { $match: { userId: { $in: userIds } } },
        { $group: { _id: "$userId", count: { $sum: 1 }, balance: { $sum: "$balance" } } }
      ]).toArray().catch(() => [] as MongoAccountAgg[]);
      const accMap = new Map((accounts as MongoAccountAgg[]).map((a) => [a._id, a]));

      const mapped = users.map((u: MongoUser) => ({ id: String(u._id), email: u.email, firstName: u.firstName, lastName: u.lastName, role: u.role, isActive: u.isActive, createdAt: u.createdAt, _count: { accounts: accMap.get(String(u._id))?.count || 0 }, totalBalance: accMap.get(String(u._id))?.balance || 0 }));

      return NextResponse.json({ users: mapped, total });
    }

    // Prisma path
    const where: WhereInputLocal = {};
    if (q) (where as WhereInputLocal).OR = [{ email: { contains: q } }, { firstName: { contains: q } }, { lastName: { contains: q } }];
    const wherePrisma = where as WhereInputLocal;
    const users = await prisma.user.findMany({ where: wherePrisma, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: "desc" }, include: { _count: { select: { accounts: true } } } });
    const total = await prisma.user.count({ where: wherePrisma });

    // Compute total balances per user
    const accounts = await prisma.account.groupBy({ by: ["userId"], _sum: { balance: true } }).catch(() => [] as { userId: string; _sum: { balance?: number } }[]);
    const accMap = new Map(accounts.map((a: any) => [a.userId, a._sum.balance || 0]));

    const mapped = users.map((u: any) => ({ id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName, role: u.role, isActive: u.isActive, createdAt: u.createdAt, _count: u._count, totalBalance: accMap.get(u.id) || 0 }));

    return NextResponse.json({ users: mapped, total });
  } catch (err: unknown) {
    console.error("GET /api/admin/users error:", err);
    return NextResponse.json({ error: (err as Error)?.message || "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!await ensureAdmin(session)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { userId, action, amount } = body;

  if (!userId || !action) return NextResponse.json({ error: "Missing params" }, { status: 400 });

  try {
    if (process.env.DATABASE_URL?.startsWith("mongodb")) {
      const db = await getDb();
      if (action === "activate") {
        await db.collection("users").updateOne({ _id: new ObjectId(userId) }, { $set: { isActive: true } });
        await writeAudit({ session, req, action: "ADMIN_ACTIVATE", entity: "User", entityId: userId });
        try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}
      } else if (action === "deactivate") {
        await db.collection("users").updateOne({ _id: new ObjectId(userId) }, { $set: { isActive: false } });
        await writeAudit({ session, req, action: "ADMIN_DEACTIVATE", entity: "User", entityId: userId });
        try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}
      } else if (action === "make-admin") {
        await db.collection("users").updateOne({ _id: new ObjectId(userId) }, { $set: { role: "ADMIN" } });
        await writeAudit({ session, req, action: "ADMIN_MAKE_ADMIN", entity: "User", entityId: userId });
        try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}
      } else if (action === "adjust-balance") {
          const amt = Number(amount || 0);
          const counterpartyName = body.counterpartyName || null;
          const counterpartyAccountNumber = body.counterpartyAccountNumber || null;
          if (isNaN(amt)) {
            await writeAudit({ session, req, action: "ADMIN_ADJUST_BALANCE", entity: "Account", entityId: userId, success: false, errorMessage: "Invalid amount" });
            return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
          }
          // Heuristic: update primary account balance for user (first account)
          const acct = await db.collection("accounts").findOne({ userId: userId });
          if (!acct) {
            await writeAudit({ session, req, action: "ADMIN_ADJUST_BALANCE", entity: "Account", entityId: userId, success: false, errorMessage: "Account not found" });
            return NextResponse.json({ error: "Account not found" }, { status: 404 });
          }
          const oldBal = Number(acct.balance || 0);

          // Determine transaction direction
          const isCredit = amt > 0;
          const absAmt = Math.abs(amt);

          // Try to resolve counterparty internal account by accountNumber
          let counterpartyAccount: unknown = null;
          if (counterpartyAccountNumber) {
            counterpartyAccount = await db.collection("accounts").findOne({ accountNumber: counterpartyAccountNumber }).catch(() => null);
          }

          // Update balances
          const acctIdVal = (acct as { _id?: unknown })._id;
          const acctFilter = (() => {
            try { return { _id: new ObjectId(String(acctIdVal)) }; } catch { return { _id: String(acctIdVal) }; }
          })();
          if (isCredit) {
            // credit user's account
            await db.collection("accounts").updateOne(acctFilter as unknown as import('mongodb').Filter<import('mongodb').Document>, { $inc: { balance: absAmt, availableBalance: absAmt } });
          } else {
            // debit user's account
            await db.collection("accounts").updateOne(acctFilter as unknown as import('mongodb').Filter<import('mongodb').Document>, { $inc: { balance: -absAmt, availableBalance: -absAmt } });
          }

          // If counterparty is internal, update their balances accordingly (mirror)
          if (counterpartyAccount) {
            const cpIdVal = (counterpartyAccount as { _id?: unknown })._id;
            const cpFilter = (() => {
              try { return { _id: new ObjectId(String(cpIdVal)) }; } catch { return { _id: String(cpIdVal) }; }
            })();
            if (isCredit) {
              await db.collection("accounts").updateOne(cpFilter as unknown as import('mongodb').Filter<import('mongodb').Document>, { $inc: { balance: -absAmt, availableBalance: -absAmt } }).catch(() => null);
            } else {
              await db.collection("accounts").updateOne(cpFilter as unknown as import('mongodb').Filter<import('mongodb').Document>, { $inc: { balance: absAmt, availableBalance: absAmt } }).catch(() => null);
            }
          }

          // Create transaction record
          const txDoc = {
            fromAccountId: isCredit ? (counterpartyAccount ? String((counterpartyAccount as { _id?: unknown })._id) : counterpartyAccountNumber) : String(acct._id),
            toAccountId: isCredit ? String(acct._id) : (counterpartyAccount ? String((counterpartyAccount as { _id?: unknown })._id) : counterpartyAccountNumber),
            type: isCredit ? "CREDIT" : "DEBIT",
            status: "COMPLETED",
            amount: absAmt,
            description: (counterpartyName || (counterpartyAccount ? ((counterpartyAccount as { accountName?: string; accountNumber?: string }).accountName || (counterpartyAccount as { accountName?: string; accountNumber?: string }).accountNumber) : counterpartyAccountNumber) || 'External'),
            counterpartyName: counterpartyName || null,
            counterpartyAccountNumber: counterpartyAccountNumber || null,
            balanceAfter: isCredit ? oldBal + absAmt : oldBal - absAmt,
            createdAt: new Date(),
            userId,
          };

          const txRes = await db.collection("transactions").insertOne(txDoc as unknown as import('mongodb').Document);

          // Create notification for user about the credit/debit
          try {
            await db.collection("notifications").insertOne({
              userId: session!.user.id,
              type: "TRANSACTION",
              title: isCredit ? "Account Credited" : "Account Debited",
              message: `${formatCurrency(absAmt)} has been ${isCredit ? "credited to" : "debited from"} your account.`,
              link: `/transactions/${String(txRes.insertedId)}`,
              createdAt: new Date(),
              isRead: false,
              metadata: { transactionId: String(txRes.insertedId), amount: absAmt },
            });
          } catch (e) {
            console.error("Notification insert failed:", e);
          }

          await writeAudit({ session, req, action: "ADMIN_ADJUST_BALANCE", entity: "Account", entityId: String(acct._id), oldValues: { balance: oldBal }, newValues: { balance: (isCredit ? oldBal + absAmt : oldBal - absAmt) } });
          try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}

          // Return updated summary including original balance and recent transactions
          const recentTx = await db.collection("transactions").find({ $or: [{ fromAccountId: String(acct._id) }, { toAccountId: String(acct._id) }] }).sort({ createdAt: -1 }).limit(10).toArray();
          return NextResponse.json({ message: "OK", originalBalance: oldBal, newBalance: isCredit ? oldBal + absAmt : oldBal - absAmt, recentTransactions: recentTx });
      }
      return NextResponse.json({ message: "OK" });
    }

    // Prisma path
    if (action === "activate") {
      await prisma.user.update({ where: { id: userId }, data: { isActive: true } });
      await writeAudit({ session, req, action: "ADMIN_ACTIVATE", entity: "User", entityId: userId });
      try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}
    } else if (action === "deactivate") {
      await prisma.user.update({ where: { id: userId }, data: { isActive: false } });
      await writeAudit({ session, req, action: "ADMIN_DEACTIVATE", entity: "User", entityId: userId });
      try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}
    } else if (action === "make-admin") {
      await prisma.user.update({ where: { id: userId }, data: { role: "ADMIN" } });
      await writeAudit({ session, req, action: "ADMIN_MAKE_ADMIN", entity: "User", entityId: userId });
      try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}
    } else if (action === "adjust-balance") {
      const amt = Number(amount || 0);
      if (isNaN(amt)) {
        await writeAudit({ session, req, action: "ADMIN_ADJUST_BALANCE", entity: "Account", entityId: userId, success: false, errorMessage: "Invalid amount" });
        return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
      }
      // Update primary account
      const acct = await prisma.account.findFirst({ where: { userId } });
      if (!acct) {
        await writeAudit({ session, req, action: "ADMIN_ADJUST_BALANCE", entity: "Account", entityId: userId, success: false, errorMessage: "Account not found" });
        return NextResponse.json({ error: "Account not found" }, { status: 404 });
      }
      const oldBal = Number(acct.balance || 0);
      await prisma.account.update({ where: { id: acct.id }, data: { balance: { increment: amt }, availableBalance: { increment: amt } } });
      const desc = body.counterpartyName || body.counterpartyAccountNumber || 'External';
      const txData: TransactionUncheckedCreateInputLocal = {
        type: amt >= 0 ? "DEPOSIT" : "WITHDRAWAL",
        amount: Math.abs(amt),
        description: desc,
        status: "COMPLETED",
        reference: `ADMIN-${Date.now()}`,
        toAccountId: amt >= 0 ? acct.id : undefined,
        fromAccountId: amt < 0 ? acct.id : undefined,
      };
      const tx = await prisma.transaction.create({ data: txData as any });

      // Create Prisma notification for the user
      try {
        await prisma.notification.create({
          data: {
            userId,
            type: "TRANSACTION",
            title: amt >= 0 ? "Account Credited" : "Account Debited",
            message: `${formatCurrency(Math.abs(amt))} has been ${amt >= 0 ? "credited to" : "debited from"} your account.`,
            link: `/transactions/${tx.id}`,
            metadata: { transactionId: tx.id, amount: Math.abs(amt) },
          },
        });
      } catch (e) {
        console.error("Prisma notification create failed:", e);
      }
      await writeAudit({ session, req, action: "ADMIN_ADJUST_BALANCE", entity: "Account", entityId: acct.id, oldValues: { balance: oldBal }, newValues: { balance: (Number(oldBal) + amt) } });
      try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}
    }

    return NextResponse.json({ message: "OK" });
  } catch (err: unknown) {
    console.error("PATCH /api/admin/users error:", err);
    await writeAudit({ session: (await getServerSession(authOptions)), req, action: "ADMIN_ERROR", entity: "User", entityId: body?.userId || null, success: false, errorMessage: (err as Error)?.message });
    return NextResponse.json({ error: (err as Error)?.message || "Internal Server Error" }, { status: 500 });
  }
}
