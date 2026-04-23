import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";
interface MongoAudit {
  _id?: unknown;
  userId?: string | null;
  action?: string;
  entity?: string | null;
  entityId?: string | null;
  oldValues?: unknown;
  newValues?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
  success?: boolean;
  errorMessage?: string | null;
  createdAt?: Date;
}

async function ensureAdmin(session: { user?: { id?: string; role?: string } } | null) {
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
      const filter: Record<string, unknown> = {};
      if (q) {
        const re = { $regex: q, $options: "i" };
        (filter as Record<string, unknown> & { $or?: unknown }).$or = [{ action: re }, { entity: re }, { entityId: re }, { errorMessage: re }, { ipAddress: re }, { userAgent: re }];
      }

      const cursor = db.collection("auditLogs").find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit);
      const items = await cursor.toArray() as MongoAudit[];
      const total = await db.collection("auditLogs").countDocuments(filter);
      const mapped = items.map((a: MongoAudit) => ({ id: String((a as { _id?: unknown })._id), userId: a.userId || null, action: a.action, entity: a.entity || null, entityId: a.entityId || null, oldValues: a.oldValues || null, newValues: a.newValues || null, ipAddress: a.ipAddress || null, userAgent: a.userAgent || null, success: !!a.success, errorMessage: a.errorMessage || null, createdAt: a.createdAt }));
      return NextResponse.json({ items: mapped, total, page });
    }

    const where: Record<string, unknown> = {};
    if (q) (where as Record<string, unknown>).OR = [{ action: { contains: q } }, { entity: { contains: q } }, { entityId: { contains: q } }, { errorMessage: { contains: q } }];

    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * limit, take: limit }),
      prisma.auditLog.count({ where }),
    ]);

    const mapped = items.map((a: { id: string; userId?: string | null; action?: string; entity?: string | null; entityId?: string | null; oldValues?: unknown; newValues?: unknown; ipAddress?: string | null; userAgent?: string | null; success?: boolean; errorMessage?: string | null; createdAt?: Date }) => ({ id: a.id, userId: a.userId || null, action: a.action, entity: a.entity || null, entityId: a.entityId || null, oldValues: a.oldValues || null, newValues: a.newValues || null, ipAddress: a.ipAddress || null, userAgent: a.userAgent || null, success: !!a.success, errorMessage: a.errorMessage || null, createdAt: a.createdAt }));
    return NextResponse.json({ items: mapped, total, page });
  } catch (err: unknown) {
    console.error("GET /api/admin/audits error:", err);
    return NextResponse.json({ error: (err as Error)?.message || "Internal Server Error" }, { status: 500 });
  }
}
