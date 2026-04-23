import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getDb } from "@/lib/mongo";
import { generateReference, formatCurrency } from "@/lib/utils";
import { ObjectId } from "mongodb";

async function ensureAdmin(session: any) {
  if (!session?.user?.id) return false;
  return session.user.role === "ADMIN";
}

async function writeAudit({ session, req, action, entity, entityId, oldValues, newValues, success = true, errorMessage }: any) {
  try {
    const ua = req.headers.get("user-agent") || null;
    const ip = req.headers.get("x-forwarded-for") || req.ip || null;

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
  } catch (e) {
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
      const filter: any = {};
      if (q) filter.$or = [{ email: { $regex: q, $options: "i" } }, { firstName: { $regex: q, $options: "i" } }, { lastName: { $regex: q, $options: "i" } }];

      const cursor = db.collection("users").find(filter).skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 });
      const users = await cursor.toArray();
      const total = await db.collection("users").countDocuments(filter);

      // Map accounts count for each user
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const userIds = users.map((u: any) => String(u._id));
      const accounts = await db.collection("accounts").aggregate([
        { $match: { userId: { $in: userIds } } },
        { $group: { _id: "$userId", count: { $sum: 1 }, balance: { $sum: "$balance" } } }
      ]).toArray().catch(() => []);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const accMap = new Map(accounts.map((a: any) => [a._id, a]));

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const mapped = users.map((u: any) => ({ id: String(u._id), email: u.email, firstName: u.firstName, lastName: u.lastName, role: u.role, isActive: u.isActive, createdAt: u.createdAt, _count: { accounts: accMap.get(String(u._id))?.count || 0 }, totalBalance: accMap.get(String(u._id))?.balance || 0 }));

      return NextResponse.json({ users: mapped, total });
    }

    // Prisma path
    const where: any = {};
    if (q) where.OR = [{ email: { contains: q } }, { firstName: { contains: q } }, { lastName: { contains: q } }];
    const users = await prisma.user.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: "desc" }, include: { _count: { select: { accounts: true } } } });
    const total = await prisma.user.count({ where });

    // Compute total balances per user
    const accounts = await prisma.account.groupBy({ by: ["userId"], _sum: { balance: true } }).catch(() => [] as any);
    const accMap = new Map(accounts.map((a: any) => [a.userId, a._sum.balance || 0]));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mapped = users.map((u: any) => ({ id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName, role: u.role, isActive: u.isActive, createdAt: u.createdAt, _count: u._count, totalBalance: accMap.get(u.id) || 0 }));

    return NextResponse.json({ users: mapped, total });
  } catch (err: any) {
    console.error("GET /api/admin/users error:", err);
    return NextResponse.json({ error: err?.message || "Internal Server Error" }, { status: 500 });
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
        try { (globalThis as any).__adminStatsCache = null; } catch (e) {}
      } else if (action === "deactivate") {
        await db.collection("users").updateOne({ _id: new ObjectId(userId) }, { $set: { isActive: false } });
        await writeAudit({ session, req, action: "ADMIN_DEACTIVATE", entity: "User", entityId: userId });
        try { (globalThis as any).__adminStatsCache = null; } catch (e) {}
      } else if (action === "make-admin") {
        await db.collection("users").updateOne({ _id: new ObjectId(userId) }, { $set: { role: "ADMIN" } });
        await writeAudit({ session, req, action: "ADMIN_MAKE_ADMIN", entity: "User", entityId: userId });
        try { (globalThis as any).__adminStatsCache = null; } catch (e) {}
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
          let counterpartyAccount: any = null;
          if (counterpartyAccountNumber) {
            counterpartyAccount = await db.collection("accounts").findOne({ accountNumber: counterpartyAccountNumber }).catch(() => null);
          }

          // Update balances
          if (isCredit) {
            // credit user's account
            await db.collection("accounts").updateOne({ _id: acct._id }, { $inc: { balance: absAmt, availableBalance: absAmt } });
          } else {
            // debit user's account
            await db.collection("accounts").updateOne({ _id: acct._id }, { $inc: { balance: -absAmt, availableBalance: -absAmt } });
          }

          // If counterparty is internal, update their balances accordingly (mirror)
          if (counterpartyAccount) {
            if (isCredit) {
              await db.collection("accounts").updateOne({ _id: counterpartyAccount._id }, { $inc: { balance: -absAmt, availableBalance: -absAmt } }).catch(() => null);
            } else {
              await db.collection("accounts").updateOne({ _id: counterpartyAccount._id }, { $inc: { balance: absAmt, availableBalance: absAmt } }).catch(() => null);
            }
          }

          // Create transaction record
          const txDoc: any = {
            fromAccountId: isCredit ? (counterpartyAccount ? String(counterpartyAccount._id) : counterpartyAccountNumber) : String(acct._id),
            toAccountId: isCredit ? String(acct._id) : (counterpartyAccount ? String(counterpartyAccount._id) : counterpartyAccountNumber),
            type: isCredit ? "CREDIT" : "DEBIT",
            status: "COMPLETED",
            amount: absAmt,
            description: (counterpartyName || (counterpartyAccount ? (counterpartyAccount.accountName || counterpartyAccount.accountNumber) : counterpartyAccountNumber) || 'External'),
            counterpartyName: counterpartyName || null,
            counterpartyAccountNumber: counterpartyAccountNumber || null,
            balanceAfter: isCredit ? oldBal + absAmt : oldBal - absAmt,
            createdAt: new Date(),
            userId,
          };

          const txRes = await db.collection("transactions").insertOne(txDoc);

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
          try { (globalThis as any).__adminStatsCache = null; } catch (e) {}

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
      try { (globalThis as any).__adminStatsCache = null; } catch (e) {}
    } else if (action === "deactivate") {
      await prisma.user.update({ where: { id: userId }, data: { isActive: false } });
      await writeAudit({ session, req, action: "ADMIN_DEACTIVATE", entity: "User", entityId: userId });
      try { (globalThis as any).__adminStatsCache = null; } catch (e) {}
    } else if (action === "make-admin") {
      await prisma.user.update({ where: { id: userId }, data: { role: "ADMIN" } });
      await writeAudit({ session, req, action: "ADMIN_MAKE_ADMIN", entity: "User", entityId: userId });
      try { (globalThis as any).__adminStatsCache = null; } catch (e) {}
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
      const oldBal = acct.balance as any;
      await prisma.account.update({ where: { id: acct.id }, data: { balance: { increment: amt }, availableBalance: { increment: amt } } });
      const desc = body.counterpartyName || body.counterpartyAccountNumber || 'External';
      const txData: any = {
        type: amt >= 0 ? "DEPOSIT" : "WITHDRAWAL",
        amount: Math.abs(amt),
        description: desc,
        status: "COMPLETED",
        reference: `ADMIN-${Date.now()}`,
      };
      if (amt >= 0) txData.toAccountId = acct.id;
      else txData.fromAccountId = acct.id;
      const tx = await prisma.transaction.create({ data: txData });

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
      try { (globalThis as any).__adminStatsCache = null; } catch (e) {}
    }

    return NextResponse.json({ message: "OK" });
  } catch (err: any) {
    console.error("PATCH /api/admin/users error:", err);
    await writeAudit({ session: (await getServerSession(authOptions)), req, action: "ADMIN_ERROR", entity: "User", entityId: body?.userId || null, success: false, errorMessage: err?.message });
    return NextResponse.json({ error: err?.message || "Internal Server Error" }, { status: 500 });
  }
}
