import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getDb } from "@/lib/mongo";

const CACHE_TTL = Number(process.env.ADMIN_STATS_TTL_SECONDS || 60);

function getCachedStats() {
  try {
    const c = ((globalThis as unknown) as { __adminStatsCache?: { value: unknown; expires: number } }).__adminStatsCache;
    if (!c) return null;
    if (Date.now() > c.expires) { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; return null; }
    return c.value as unknown;
  } catch (e) { return null; }
}

function setCachedStats(value: unknown) {
  try { ((globalThis as unknown) as { __adminStatsCache?: { value: unknown; expires: number } }).__adminStatsCache = { value, expires: Date.now() + CACHE_TTL * 1000 }; } catch (e) { /* ignore */ }
}

async function ensureAdmin(session: { user?: { id?: string; role?: string } } | null) {
  if (!session?.user?.id) return false;
  return session.user.role === "ADMIN";
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!await ensureAdmin(session)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Return cached value when available
  const cached = getCachedStats();
  if (cached) return NextResponse.json(cached);

  try {
    if (process.env.DATABASE_URL?.startsWith("mongodb")) {
      const db = await getDb();

      const [totalUsers, totalAccounts, totalTransactions, pendingLoans, pendingKYC] = await Promise.all([
        db.collection("users").countDocuments(),
        db.collection("accounts").countDocuments(),
        db.collection("transactions").countDocuments(),
        db.collection("loans").countDocuments({ status: "PENDING" }),
        db.collection("kyc").countDocuments({ status: "PENDING" }),
      ]);

      const totalDepositsAgg = await db.collection("transactions").aggregate([
        { $match: { type: "DEPOSIT", status: "COMPLETED" } },
        { $group: { _id: null, sum: { $sum: "$amount" } } }
      ]).toArray();
      const totalDeposits = (totalDepositsAgg[0]?.sum) || 0;

      const now = new Date();
      const monthlyStats: { month: string; volume: number }[] = [];
      for (let i = 5; i >= 0; i--) {
        const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
        const agg = await db.collection("transactions").aggregate([
          { $match: { createdAt: { $gte: start, $lt: end }, status: "COMPLETED" } },
          { $group: { _id: null, sum: { $sum: "$amount" } } }
        ]).toArray();
        monthlyStats.push({ month: start.toLocaleString('default', { month: 'short' }), volume: agg[0]?.sum || 0 });
      }

      const recentUsersRaw = await db.collection("users").find().sort({ createdAt: -1 }).limit(5).toArray();
      const recentUsers = recentUsersRaw.map((u: { _id?: unknown; firstName?: string; lastName?: string; email?: string; isActive?: boolean; createdAt?: Date }) => ({ id: String((u as { _id?: unknown })._id), firstName: u.firstName, lastName: u.lastName, email: u.email, isActive: u.isActive, createdAt: u.createdAt }));

      const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const newUsersThisMonth = await db.collection("users").countDocuments({ createdAt: { $gte: firstOfMonth } });

      const result = { totalUsers, totalAccounts, totalTransactions, totalDeposits, pendingLoans, pendingKYC, monthlyStats, recentUsers, newUsersThisMonth };
      setCachedStats(result);
      return NextResponse.json(result);
    }

    // Prisma path
    const [totalUsers, totalAccounts, totalTransactions, pendingLoans, pendingKYC] = await Promise.all([
      prisma.user.count(),
      prisma.account.count(),
      prisma.transaction.count(),
      prisma.loan.count({ where: { status: 'PENDING' } }),
      prisma.kYC.count({ where: { status: 'PENDING' } }).catch(() => 0),
    ]);

    const totalDepositsRow = await prisma.transaction.aggregate({ where: { type: 'DEPOSIT', status: 'COMPLETED' }, _sum: { amount: true } }).catch(() => ({ _sum: { amount: 0 } }));
    const totalDeposits = Number(totalDepositsRow._sum.amount || 0);

    const now = new Date();
    const monthlyStats: { month: string; volume: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
      const agg = await prisma.transaction.aggregate({ where: { createdAt: { gte: start, lt: end }, status: 'COMPLETED' }, _sum: { amount: true } }).catch(() => ({ _sum: { amount: 0 } }));
      monthlyStats.push({ month: start.toLocaleString('default', { month: 'short' }), volume: Number(agg._sum.amount || 0) });
    }

    const recentUsers = await prisma.user.findMany({ orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, email: true, firstName: true, lastName: true, isActive: true, createdAt: true } });
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const newUsersThisMonth = await prisma.user.count({ where: { createdAt: { gte: firstOfMonth } } });

    const result = { totalUsers, totalAccounts, totalTransactions, totalDeposits, pendingLoans, pendingKYC, monthlyStats, recentUsers, newUsersThisMonth };
    setCachedStats(result);
    return NextResponse.json(result);
  } catch (err: unknown) {
    console.error("GET /api/admin/stats error:", err);
    return NextResponse.json({ error: (err as Error)?.message || "Internal Server Error" }, { status: 500 });
  }
}

