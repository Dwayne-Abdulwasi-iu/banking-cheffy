import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ObjectId } from "mongodb";

interface MongoKyc {
  _id?: unknown;
  id?: string;
  userId?: string;
  status?: string;
  submittedAt?: Date;
  [key: string]: unknown;
}

interface MongoUserMini {
  _id?: unknown;
  id?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  createdAt?: Date;
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") ?? "PENDING";
    const page = parseInt(searchParams.get("page") ?? "1");
    const limit = 20;

    const where: Record<string, unknown> | undefined = status === "ALL" ? undefined : { status: status as unknown };

    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await import("@/lib/mongo").then(m => m.getDb());
      const filter: Record<string, unknown> = {};
      if (status !== "ALL") (filter as Record<string, unknown>).status = status;
      const skip = (page - 1) * limit;
      const cursor = db.collection("kyc").find(filter).sort({ submittedAt: -1 }).skip(skip).limit(limit);
      const kycsRaw = await cursor.toArray() as MongoKyc[];
      const total = await db.collection("kyc").countDocuments(filter);

      // populate users
      const userIds = Array.from(new Set(kycsRaw.map((k: MongoKyc) => k.userId).filter(Boolean)));
      const converted = userIds.map((id) => {
        try { return new ObjectId(String(id)); } catch { return undefined; }
      }).filter((v): v is ObjectId => v !== undefined);
      const users = converted.length ? await db.collection("users").find({ _id: { $in: converted } }).toArray().catch(() => []) : [] as MongoUserMini[];
      const usersMap = new Map(users.map((u: MongoUserMini) => [String(u._id), { id: String(u._id), firstName: u.firstName, lastName: u.lastName, email: u.email, createdAt: u.createdAt }]));

      const kycs = kycsRaw.map((k: MongoKyc) => ({ ...k, id: k._id ? String(k._id) : k.id, user: usersMap.get(String(k.userId)) || null }));
      return NextResponse.json({ kycs, total, page, pages: Math.ceil(total / limit) });
    }

    const [kycs, total] = await Promise.all([
      prisma.kYC.findMany({
        where,
        include: { user: { select: { id: true, firstName: true, lastName: true, email: true, createdAt: true } } },
        orderBy: { submittedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.kYC.count({ where }),
    ]);

    return NextResponse.json({ kycs, total, page, pages: Math.ceil(total / limit) });
  } catch (err: unknown) {
    console.error("GET /api/admin/kyc error:", err);
    return NextResponse.json({ error: (err as Error)?.message || "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { kycId, action, rejectionReason } = await req.json();

    if (!kycId || !["approve", "reject"].includes(action)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const newStatus = action === "approve" ? "APPROVED" : "REJECTED";

    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await import("@/lib/mongo").then(m => m.getDb());
      // Build a DB filter that uses an ObjectId when possible, otherwise fall back to string id
      let filter: Record<string, unknown> = { _id: String(kycId) };
      try {
        const oid = new (await import("mongodb")).ObjectId(String(kycId));
        filter = { _id: oid };
      } catch {
        filter = { _id: String(kycId) };
      }

      const update: Record<string, unknown> = { status: newStatus, reviewedAt: new Date(), reviewedBy: session.user.id };
      if (newStatus === "REJECTED" && rejectionReason) (update as Record<string, unknown>).rejectionReason = rejectionReason;

      const res = await db.collection("kyc").findOneAndUpdate(filter as unknown as import('mongodb').Filter<import('mongodb').Document>, { $set: update }, { returnDocument: "after" });
      const kyc = res && (res.value as MongoKyc);
      if (!kyc) return NextResponse.json({ error: "KYC not found" }, { status: 404 });

      await db.collection("notifications").insertOne({ userId: kyc.userId, title: `KYC ${newStatus === "APPROVED" ? "Approved" : "Rejected"}`, message: newStatus === "APPROVED" ? "Your identity verification has been approved. You now have full access to all features." : `Your identity verification was rejected. Reason: ${rejectionReason ?? "Please resubmit with valid documents."}`, type: "ACCOUNT", createdAt: new Date() });

      await db.collection("auditLogs").insertOne({ userId: session.user.id, action: `KYC_${newStatus}`, newValues: { note: `KYC ${newStatus} for kyc ${kycId}` }, ipAddress: req.headers.get("x-forwarded-for") ?? null, createdAt: new Date() });

      return NextResponse.json({ kyc });
    }

    const kyc = await prisma.kYC.update({
      where: { id: kycId },
      data: {
        status: newStatus,
        reviewedAt: new Date(),
        reviewedBy: session.user.id,
        ...(newStatus === "REJECTED" && rejectionReason ? { rejectionReason } : {}),
      },
      include: { user: true },
    });

    // Notify user
    await prisma.notification.create({
      data: {
        userId: kyc.userId,
        title: `KYC ${newStatus === "APPROVED" ? "Approved" : "Rejected"}`,
        message:
          newStatus === "APPROVED"
            ? "Your identity verification has been approved. You now have full access to all features."
            : `Your identity verification was rejected. Reason: ${rejectionReason ?? "Please resubmit with valid documents."}`,
        type: "ACCOUNT",
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: `KYC_${newStatus}`,
        newValues: { note: `KYC ${newStatus} for user ${kyc.user.email}` },
        ipAddress: req.headers.get("x-forwarded-for") ?? "unknown",
      },
    });

    return NextResponse.json({ kyc });
  } catch (err: unknown) {
    console.error("PATCH /api/admin/kyc error:", err);
    return NextResponse.json({ error: (err as Error)?.message || "Internal Server Error" }, { status: 500 });
  }
}
