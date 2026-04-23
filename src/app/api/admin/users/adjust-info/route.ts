import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getDb } from "@/lib/mongo";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role !== "ADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "Missing userId" }, { status: 400 });

  try {
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      const acct = await db.collection("accounts").findOne({ userId });
      if (!acct) return NextResponse.json({ error: "Account not found" }, { status: 404 });
      const recentTx = await db.collection("transactions").find({ $or: [{ fromAccountId: String(acct._id) }, { toAccountId: String(acct._id) }] }).sort({ createdAt: -1 }).limit(10).toArray();
      return NextResponse.json({ account: { id: String(acct._id), balance: acct.balance, availableBalance: acct.availableBalance }, recentTransactions: recentTx });
    }

    const acct = await prisma.account.findFirst({ where: { userId } });
    if (!acct) return NextResponse.json({ error: "Account not found" }, { status: 404 });
    const recentTx = await prisma.transaction.findMany({ where: { OR: [{ fromAccountId: acct.id }, { toAccountId: acct.id }] }, orderBy: { createdAt: "desc" }, take: 10 });
    return NextResponse.json({ account: { id: acct.id, balance: acct.balance, availableBalance: acct.availableBalance }, recentTransactions: recentTx });
  } catch (err: unknown) {
    console.error("GET /api/admin/users/adjust-info error:", err);
    return NextResponse.json({ error: (err as Error)?.message || "Internal Server Error" }, { status: 500 });
  }
}
