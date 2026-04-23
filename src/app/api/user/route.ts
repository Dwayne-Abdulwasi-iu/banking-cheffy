import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { profileUpdateSchema, changePasswordSchema } from "@/lib/validations";
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    if (process.env.DATABASE_URL?.startsWith("mongodb")) {
      const db = await getDb();
      const users = db.collection("users");
      const user = await users.findOne({ _id: new ObjectId(session.user.id) });
      if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

      const kyc = await db.collection("kyc").findOne({ userId: session.user.id }).catch(() => null);
      const accountsCount = await db.collection("accounts").countDocuments({ userId: session.user.id }).catch(() => 0);
      const cardsCount = await db.collection("cards").countDocuments({ userId: session.user.id }).catch(() => 0);
      const loansCount = await db.collection("loans").countDocuments({ userId: session.user.id }).catch(() => 0);

      const mapped = {
        id: String(user._id),
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        dateOfBirth: user.dateOfBirth,
        address: user.address,
        city: user.city,
        state: user.state,
        zipCode: user.zipCode,
        country: user.country,
        profileImage: user.profileImage,
        role: user.role,
        twoFactorEnabled: user.twoFactorEnabled,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
        kyc: { status: kyc?.status || "NOT_SUBMITTED" },
        _count: { accounts: accountsCount, cards: cardsCount, loans: loansCount },
      };

      return NextResponse.json(mapped);
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        dateOfBirth: true,
        address: true,
        city: true,
        state: true,
        zipCode: true,
        country: true,
        profileImage: true,
        role: true,
        twoFactorEnabled: true,
        lastLoginAt: true,
        createdAt: true,
        kyc: { select: { status: true } },
        _count: { select: { accounts: true, cards: true, loans: true } },
      },
    });

    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    return NextResponse.json(user);
  } catch (err: unknown) {
    console.error("GET /api/user error:", err);
    return NextResponse.json({ error: (err as Error)?.message || "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { action } = body;

  if (action === "change-password") {
    const validated = changePasswordSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json({ error: "Validation failed", issues: validated.error.issues }, { status: 400 });
    }
    try {
      if (process.env.DATABASE_URL?.startsWith("mongodb")) {
        const db = await getDb();
        const users = db.collection("users");
        const user = await users.findOne({ _id: new ObjectId(session.user.id) });
        if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

        const isValid = await bcrypt.compare(validated.data.currentPassword, user.password || "");
        if (!isValid) {
          return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
        }

        const hashed = await bcrypt.hash(validated.data.newPassword, 12);
        await users.updateOne({ _id: new ObjectId(session.user.id) }, { $set: { password: hashed } });

        const audit = db.collection("auditLogs");
        await audit.insertOne({ userId: session.user.id, action: "PASSWORD_CHANGE", entity: "User", entityId: session.user.id, success: true, createdAt: new Date() });

        const notifications = db.collection("notifications");
        await notifications.insertOne({ userId: session.user.id, type: "SECURITY", title: "Password Changed", message: "Your password has been changed successfully.", createdAt: new Date(), isRead: false });

        return NextResponse.json({ message: "Password changed successfully" });
      }

      const user = await prisma.user.findUnique({ where: { id: session.user.id } });
      if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

      const isValid = await bcrypt.compare(validated.data.currentPassword, user.password);
      if (!isValid) {
        return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
      }

      const hashed = await bcrypt.hash(validated.data.newPassword, 12);
      await prisma.user.update({
        where: { id: session.user.id },
        data: { password: hashed },
      });

      await prisma.auditLog.create({
        data: {
          userId: session.user.id,
          action: "PASSWORD_CHANGE",
          entity: "User",
          entityId: session.user.id,
          success: true,
        },
      });

      await prisma.notification.create({
        data: {
          userId: session.user.id,
          type: "SECURITY",
          title: "Password Changed",
          message: "Your password has been changed successfully.",
        },
      });

      return NextResponse.json({ message: "Password changed successfully" });
    } catch (err: unknown) {
      console.error("PATCH /api/user change-password error:", err);
      return NextResponse.json({ error: (err as Error)?.message || "Internal Server Error" }, { status: 500 });
    }
  }

  // Update profile
  try {
    const validated = profileUpdateSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json({ error: "Validation failed", issues: validated.error.issues }, { status: 400 });
    }

    if (process.env.DATABASE_URL?.startsWith("mongodb")) {
      const db = await getDb();
      const users = db.collection("users");
      await users.updateOne({ _id: new ObjectId(session.user.id) }, { $set: validated.data });
      const updated = await users.findOne({ _id: new ObjectId(session.user.id) });

      if (!updated) return NextResponse.json({ error: "User not found" }, { status: 404 });

      const result = {
        id: String(updated._id),
        email: updated.email,
        firstName: updated.firstName,
        lastName: updated.lastName,
        phone: updated.phone,
        address: updated.address,
        city: updated.city,
        state: updated.state,
        zipCode: updated.zipCode,
        country: updated.country,
      };

      return NextResponse.json({ message: "Profile updated successfully", user: result });
    }

    const updated = await prisma.user.update({
      where: { id: session.user.id },
      data: validated.data,
      select: {
        id: true, email: true, firstName: true, lastName: true,
        phone: true, address: true, city: true, state: true, zipCode: true, country: true,
      },
    });

    return NextResponse.json({ message: "Profile updated successfully", user: updated });
  } catch (err: unknown) {
    console.error("PATCH /api/user profile update error:", err);
    return NextResponse.json({ error: (err as Error)?.message || "Internal Server Error" }, { status: 500 });
  }
}
