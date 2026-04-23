import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";

interface MongoNotification {
  _id?: unknown;
  id?: string;
  userId?: string;
  isRead?: boolean;
  createdAt?: Date | string;
  [key: string]: unknown;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      const notifications = await db.collection("notifications").find({ userId: session.user.id }).sort({ createdAt: -1 }).limit(50).toArray() as MongoNotification[];
      const mapped = notifications.map((n: MongoNotification) => ({ ...n, id: (n as { _id?: unknown })._id ? String((n as { _id?: unknown })._id) : n.id }));
      const unreadCount = await db.collection("notifications").countDocuments({ userId: session.user.id, isRead: false });
      return NextResponse.json({ notifications: mapped, unreadCount });
    }

    const notifications = await prisma.notification.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    const unreadCount = await prisma.notification.count({
      where: { userId: session.user.id, isRead: false },
    });

    return NextResponse.json({ notifications, unreadCount });
  } catch (err: unknown) {
    console.error('Notifications GET error:', err);
    return NextResponse.json({ error: (err as Error)?.message || 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { ids, markAll } = body;
  try {
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      if (markAll) {
        await db.collection("notifications").updateMany({ userId: session.user.id, isRead: false }, { $set: { isRead: true } });
      } else if (ids && Array.isArray(ids)) {
          const converted = ids.map((i: unknown) => {
            try { return new ObjectId(String(i)); } catch { return undefined; }
          }).filter((v): v is ObjectId => v !== undefined);
        await db.collection("notifications").updateMany({ _id: { $in: converted }, userId: session.user.id }, { $set: { isRead: true } });
      }
      return NextResponse.json({ message: "Notifications marked as read" });
    }

    if (markAll) {
      await prisma.notification.updateMany({
        where: { userId: session.user.id, isRead: false },
        data: { isRead: true },
      });
    } else if (ids && Array.isArray(ids)) {
      await prisma.notification.updateMany({
        where: { id: { in: ids }, userId: session.user.id },
        data: { isRead: true },
      });
    }

    return NextResponse.json({ message: "Notifications marked as read" });
  } catch (err: unknown) {
    console.error('Notifications PATCH error:', err);
    return NextResponse.json({ error: (err as Error)?.message || 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  try {
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      if (id) {
        // Build filter using ObjectId where possible
        const base: Record<string, unknown> = { userId: session.user.id };
        const filter = ((): Record<string, unknown> => {
          try { return { ...base, _id: new ObjectId(String(id)) }; }
          catch { return { ...base, _id: String(id) }; }
        })();
        await db.collection("notifications").deleteMany(filter as unknown as import('mongodb').Filter<import('mongodb').Document>);
      } else {
        await db.collection("notifications").deleteMany({ userId: session.user.id, isRead: true });
      }
      return NextResponse.json({ message: "Notifications deleted" });
    }

    if (id) {
      await prisma.notification.deleteMany({ where: { id, userId: session.user.id } });
    } else {
      await prisma.notification.deleteMany({ where: { userId: session.user.id, isRead: true } });
    }

    return NextResponse.json({ message: "Notifications deleted" });
  } catch (err: unknown) {
    console.error('Notifications DELETE error:', err);
    return NextResponse.json({ error: (err as Error)?.message || 'Internal server error' }, { status: 500 });
  }
}
