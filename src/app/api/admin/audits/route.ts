import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";

async function ensureAdmin(session: any) {
  if (!session?.user?.id) return false;
  return session.user.role === "ADMIN";
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!await ensureAdmin(session)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");
  const q = searchParams.get("q") || "";

  try {
    if (process.env.DATABASE_URL?.startsWith("mongodb")) {
      const db = await getDb();
      const filter: any = {};
      if (q) {
        const re = { $regex: q, $options: "i" };
        filter.$or = [{ action: re }, { entity: re }, { entityId: re }, { errorMessage: re }, { ipAddress: re }, { userAgent: re }];
      }

      const cursor = db.collection("auditLogs").find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit);
      const items = await cursor.toArray();
      const total = await db.collection("auditLogs").countDocuments(filter);
      const mapped = items.map((a: any) => ({ id: String(a._id), userId: a.userId || null, action: a.action, entity: a.entity || null, entityId: a.entityId || null, oldValues: a.oldValues || null, newValues: a.newValues || null, ipAddress: a.ipAddress || null, userAgent: a.userAgent || null, success: !!a.success, errorMessage: a.errorMessage || null, createdAt: a.createdAt }));
      return NextResponse.json({ items: mapped, total, page });
    }

    const where: any = {};
    if (q) {
      where.OR = [{ action: { contains: q } }, { entity: { contains: q } }, { entityId: { contains: q } }, { errorMessage: { contains: q } }];
    }

    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * limit, take: limit }),
      prisma.auditLog.count({ where }),
    ]);

    // typing `a` explicitly prevents implicit `any` errors during build
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mapped = items.map((a: any) => ({ id: a.id, userId: a.userId || null, action: a.action, entity: a.entity || null, entityId: a.entityId || null, oldValues: a.oldValues || null, newValues: a.newValues || null, ipAddress: a.ipAddress || null, userAgent: a.userAgent || null, success: !!a.success, errorMessage: a.errorMessage || null, createdAt: a.createdAt }));
    return NextResponse.json({ items: mapped, total, page });
  } catch (err: any) {
    console.error("GET /api/admin/audits error:", err);
    return NextResponse.json({ error: err?.message || "Internal Server Error" }, { status: 500 });
  }
}
