import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
// Use inline Prisma types to avoid namespace export differences

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { action, dailyLimit, monthlyLimit, isOnlineEnabled, isInternational, isContactless } = body;

  const { id } = await params;

  const card = await prisma.card.findFirst({
    where: { id, userId: session.user.id },
  });

  if (!card) return NextResponse.json({ error: "Card not found" }, { status: 404 });

  let updateData: Partial<import('@prisma/client').Prisma.CardUpdateInput> = {};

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
    data: updateData as import('@prisma/client').Prisma.CardUpdateInput,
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
}
