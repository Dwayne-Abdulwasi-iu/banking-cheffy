import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import type { CardUncheckedCreateInputLocal } from '@/lib/prisma-local';
import {
  generateCardNumber,
  generateCVV,
} from "@/lib/utils";
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";
// Use inline Prisma types to avoid namespace export differences

interface MongoCard {
  _id?: unknown;
  id?: string;
  accountId?: string;
  lastFourDigits?: string;
  [key: string]: unknown;
}

interface MongoAccountMini {
  _id?: unknown;
  accountName?: string;
  accountType?: string;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      const cards = await db
        .collection("cards")
        .find({ userId: session.user.id })
        .sort({ createdAt: -1 })
        .toArray();

      // simple account populate
      const accountIds = Array.from(new Set(cards.map((c: MongoCard) => c.accountId).filter(Boolean)));
      const accountsMap: Record<string, MongoAccountMini> = {};
      if (accountIds.length) {
        const converted = accountIds.map((id) => {
          try { return new ObjectId(String(id)); } catch { return undefined; }
        }).filter((v): v is ObjectId => v !== undefined);
        const accs = converted.length ? await db.collection("accounts").find({ _id: { $in: converted } }).toArray() : [];
        for (const a of accs) accountsMap[String((a as { _id?: unknown })._id)] = { accountName: a.accountName, accountType: a.accountType } as MongoAccountMini;
      }

      const maskedCards = cards.map((card: MongoCard) => ({
        ...card,
        id: (card as { _id?: unknown })._id ? String((card as { _id?: unknown })._id) : card.id,
        account: card.accountId ? accountsMap[String(card.accountId)] || null : null,
        lastFourDigits: card.lastFourDigits,
        maskedNumber: `**** **** **** ${card.lastFourDigits}`,
        cvv: undefined,
        cardNumber: undefined,
      }));

      return NextResponse.json(maskedCards);
    }

    const cards = await prisma.card.findMany({
      where: { userId: session.user.id },
      include: { account: { select: { accountName: true, accountType: true } } },
      orderBy: { createdAt: "desc" },
    });

    // Mask CVV and full card number for security
    const maskedCards = cards.map(({ cvv, cardNumber, ...card }: any) => ({
      ...card,
      lastFourDigits: card.lastFourDigits,
      maskedNumber: `**** **** **** ${card.lastFourDigits}`,
    }));

    return NextResponse.json(maskedCards);
  } catch (err: unknown) {
    console.error('Cards GET error:', err);
    return NextResponse.json({ error: (err as Error)?.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { accountId, cardType, cardName, isVirtual } = body;

  if (!accountId || !cardType || !cardName) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  try {
    // MongoDB branch
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      
      // Find account
      const account = await db.collection("accounts").findOne({
        _id: new ObjectId(accountId),
        userId: session.user.id,
        status: { $ne: "DELETED" }
      });

      if (!account) {
        return NextResponse.json({ error: "Account not found or inactive" }, { status: 404 });
      }

      // Max 2 cards per account
      const cardCount = await db.collection("cards").countDocuments({
        accountId: accountId,
        status: { $ne: "BLOCKED" }
      });

      if (cardCount >= 2) {
        return NextResponse.json({ error: "Maximum 2 cards per account" }, { status: 400 });
      }

      const cardNumber = generateCardNumber();
      const cvv = generateCVV();
      const now = new Date();
      const expiryYear = now.getFullYear() + 4;
      const expiryMonth = now.getMonth() + 1;

      const cardData = {
        userId: session.user.id,
        accountId: accountId,
        cardNumber,
        cardType,
        cardName,
        expiryMonth,
        expiryYear,
        cvv,
        lastFourDigits: cardNumber.slice(-4),
        isVirtual: isVirtual ?? false,
        status: "ACTIVE",
        createdAt: now,
        updatedAt: now,
      };

      const result = await db.collection("cards").insertOne(cardData);

      await db.collection("notifications").insertOne({
        userId: session.user.id,
        type: "CARD",
        title: "New Card Created",
        message: `Your ${cardType.toLowerCase()} card ending in ${cardData.lastFourDigits} has been created.`,
        link: "/cards",
        createdAt: now,
        isRead: false,
      });

      return NextResponse.json(
        { 
          message: "Card created successfully", 
          card: { 
            ...cardData, 
            _id: result.insertedId,
            id: String(result.insertedId),
            cardNumber: undefined, 
            cvv: undefined 
          } 
        },
        { status: 201 }
      );
    }

    // Prisma branch
    const account = await prisma.account.findFirst({
      where: { id: accountId, userId: session.user.id, status: "ACTIVE" },
    });

    if (!account) {
      return NextResponse.json({ error: "Account not found or inactive" }, { status: 404 });
    }

    // Max 2 cards per account
    const cardCount = await prisma.card.count({
      where: { accountId, status: { not: "BLOCKED" } },
    });
    if (cardCount >= 2) {
      return NextResponse.json({ error: "Maximum 2 cards per account" }, { status: 400 });
    }

    const cardNumber = generateCardNumber();
    const cvv = generateCVV();
    const now = new Date();
    const expiryYear = now.getFullYear() + 4;
    const expiryMonth = now.getMonth() + 1;

    const card = await prisma.card.create({
      data: {
        userId: session.user.id,
        accountId,
        cardNumber,
        cardType: cardType as unknown as CardUncheckedCreateInputLocal["cardType"],
        cardName,
        expiryMonth,
        expiryYear,
        cvv,
        lastFourDigits: cardNumber.slice(-4),
        isVirtual: isVirtual ?? false,
      } as any,
    });

    await prisma.notification.create({
      data: {
        userId: session.user.id,
        type: "CARD",
        title: "New Card Created",
        message: `Your ${cardType.toLowerCase()} card ending in ${card.lastFourDigits} has been created.`,
        link: "/cards",
      },
    });

    return NextResponse.json(
      { message: "Card created successfully", card: { ...card, cardNumber: undefined, cvv: undefined } },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error('Cards POST error:', err);
    return NextResponse.json({ error: (err as Error)?.message || 'Internal server error' }, { status: 500 });
  }
}
