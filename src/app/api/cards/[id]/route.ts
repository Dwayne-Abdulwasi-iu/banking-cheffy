import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import type { CardUpdateInputLocal } from '@/lib/prisma-local';
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { action, dailyLimit, monthlyLimit, isOnlineEnabled, isInternational, isContactless } = body;

  const { id } = await params;

  try {
    // MongoDB branch
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      
      let cardId: ObjectId;
      try {
        cardId = new ObjectId(id);
      } catch {
        return NextResponse.json({ error: "Invalid card ID" }, { status: 400 });
      }

      const card = await db.collection("cards").findOne({
        _id: cardId,
        userId: session.user.id,
      });

      if (!card) return NextResponse.json({ error: "Card not found" }, { status: 404 });

      const updateData: Record<string, any> = { updatedAt: new Date() };

      if (action === "freeze") {
        if (card.status === "BLOCKED") {
          return NextResponse.json({ error: "Cannot freeze a blocked card" }, { status: 400 });
        }
        updateData.status = "FROZEN";
        updateData.frozenAt = new Date();
      } else if (action === "unfreeze") {
        if (card.status !== "FROZEN") {
          return NextResponse.json({ error: "Card is not frozen" }, { status: 400 });
        }
        updateData.status = "ACTIVE";
        updateData.frozenAt = null;
      } else if (action === "block") {
        updateData.status = "BLOCKED";
      } else {
        // Update limits/settings
        if (dailyLimit !== undefined) updateData.dailyLimit = parseFloat(dailyLimit);
        if (monthlyLimit !== undefined) updateData.monthlyLimit = parseFloat(monthlyLimit);
        if (isOnlineEnabled !== undefined) updateData.isOnlineEnabled = isOnlineEnabled;
        if (isInternational !== undefined) updateData.isInternational = isInternational;
        if (isContactless !== undefined) updateData.isContactless = isContactless;
      }

      await db.collection("cards").updateOne(
        { _id: cardId },
        { $set: updateData }
      );

      if (action === "freeze" || action === "unfreeze" || action === "block") {
        await db.collection("notifications").insertOne({
          userId: session.user.id,
          type: "CARD",
          title: `Card ${action === "freeze" ? "Frozen" : action === "unfreeze" ? "Unfrozen" : "Blocked"}`,
          message: `Your card ending in ${card.lastFourDigits} has been ${action === "freeze" ? "frozen" : action === "unfreeze" ? "unfrozen" : "blocked"}.`,
          link: "/cards",
          createdAt: new Date(),
          isRead: false,
        });
      }

      return NextResponse.json({ message: "Card updated successfully" });
    }

    // Prisma branch
    const card = await prisma.card.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!card) return NextResponse.json({ error: "Card not found" }, { status: 404 });

    let updateData: Partial<CardUpdateInputLocal> = {};

    if (action === "freeze") {
      if (card.status === "BLOCKED") {
        return NextResponse.json({ error: "Cannot freeze a blocked card" }, { status: 400 });
      }
      updateData = { status: "FROZEN", frozenAt: new Date() };
    } else if (action === "unfreeze") {
      if (card.status !== "FROZEN") {
        return NextResponse.json({ error: "Card is not frozen" }, { status: 400 });
      }
      updateData = { status: "ACTIVE", frozenAt: null };
    } else if (action === "block") {
      updateData = { status: "BLOCKED" };
    } else {
      // Update limits/settings
      if (dailyLimit !== undefined) updateData.dailyLimit = parseFloat(dailyLimit);
      if (monthlyLimit !== undefined) updateData.monthlyLimit = parseFloat(monthlyLimit);
      if (isOnlineEnabled !== undefined) updateData.isOnlineEnabled = isOnlineEnabled;
      if (isInternational !== undefined) updateData.isInternational = isInternational;
      if (isContactless !== undefined) updateData.isContactless = isContactless;
    }

    const updated = await prisma.card.update({
      where: { id },
      data: updateData as CardUpdateInputLocal,
    });

    if (action === "freeze" || action === "unfreeze" || action === "block") {
      await prisma.notification.create({
        data: {
          userId: session.user.id,
          type: "CARD",
          title: `Card ${action === "freeze" ? "Frozen" : action === "unfreeze" ? "Unfrozen" : "Blocked"}`,
          message: `Your card ending in ${card.lastFourDigits} has been ${action === "freeze" ? "frozen" : action === "unfreeze" ? "unfrozen" : "blocked"}.`,
          link: "/cards",
        },
      });
    }

    return NextResponse.json({ message: "Card updated successfully" });
  } catch (err: unknown) {
    console.error('Cards PATCH error:', err);
    return NextResponse.json({ error: (err as Error)?.message || 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  try {
    // MongoDB branch
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      
      let cardId: ObjectId;
      try {
        cardId = new ObjectId(id);
      } catch {
        return NextResponse.json({ error: "Invalid card ID" }, { status: 400 });
      }

      const card = await db.collection("cards").findOne({
        _id: cardId,
        userId: session.user.id,
      });

      if (!card) return NextResponse.json({ error: "Card not found" }, { status: 404 });

      await db.collection("cards").deleteOne({
        _id: cardId,
      });

      await db.collection("notifications").insertOne({
        userId: session.user.id,
        type: "CARD",
        title: "Card Deleted",
        message: `Your card ending in ${card.lastFourDigits} has been deleted.`,
        link: "/cards",
        createdAt: new Date(),
        isRead: false,
      });

      return NextResponse.json({ message: "Card deleted successfully" });
    }

    // Prisma branch
    const card = await prisma.card.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!card) return NextResponse.json({ error: "Card not found" }, { status: 404 });

    await prisma.card.delete({
      where: { id },
    });

    await prisma.notification.create({
      data: {
        userId: session.user.id,
        type: "CARD",
        title: "Card Deleted",
        message: `Your card ending in ${card.lastFourDigits} has been deleted.`,
        link: "/cards",
      },
    });

    return NextResponse.json({ message: "Card deleted successfully" });
  } catch (err: unknown) {
    console.error('Cards DELETE error:', err);
    return NextResponse.json({ error: (err as Error)?.message || 'Internal server error' }, { status: 500 });
  }
}
