import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (session.user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") || "1");
  const limit = 20;
  const skip = (page - 1) * limit;

  try {
    if (process.env.DATABASE_URL?.startsWith("mongodb")) {
      const db = await getDb();
      const cursor = db.collection("transactions").find({}).sort({ createdAt: -1 }).skip(skip).limit(limit);
      const transactions = await cursor.toArray();
      const total = await db.collection("transactions").countDocuments();

      // populate minimal account/user info
      const accountIds = Array.from(new Set(transactions.flatMap((t: any) => [t.fromAccountId, t.toAccountId].filter(Boolean))));
      const convertedAccIds = accountIds.map((id: any) => { try { return new ObjectId(id); } catch { return id; } });
      const accounts = convertedAccIds.length ? await db.collection("accounts").find({ _id: { $in: convertedAccIds } }).toArray().catch(() => []) : [];
      const accountsMap = new Map(accounts.map((a: any) => [String(a._id), { accountName: a.accountName, accountNumber: a.accountNumber }]));

      const userIds = Array.from(new Set(transactions.flatMap((t: any) => [t.userId].filter(Boolean))));
      const convertedUserIds = userIds.map((id: any) => { try { return new ObjectId(id); } catch { return id; } });
      const users = convertedUserIds.length ? await db.collection("users").find({ _id: { $in: convertedUserIds } }).toArray().catch(() => []) : [];
      const usersMap = new Map(users.map((u: any) => [String(u._id), { email: u.email }]));

      const shaped = transactions.map((t: any) => ({
        ...t,
        id: t._id ? String(t._id) : t.id,
        fromAccount: accountsMap.get(String(t.fromAccountId)) || null,
        toAccount: accountsMap.get(String(t.toAccountId)) || null,
        user: usersMap.get(String(t.userId)) || null,
      }));

      return NextResponse.json({ transactions: shaped, total });
    }

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        include: {
          fromAccount: { include: { user: { select: { email: true } } } },
          toAccount: { include: { user: { select: { email: true } } } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.transaction.count(),
    ]);

    return NextResponse.json({ transactions, total });
  } catch (err: any) {
    console.error("GET /api/admin/transactions error:", err);
    return NextResponse.json({ error: err?.message || "Internal Server Error" }, { status: 500 });
  }
}
