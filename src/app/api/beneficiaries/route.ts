import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getDb } from "@/lib/mongo";
import { beneficiarySchema } from "@/lib/validations";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      const items = await db.collection("beneficiaries").find({ userId: session.user.id, isActive: true }).sort({ createdAt: -1 }).toArray();
      const mapped = items.map((b: { _id?: unknown; id?: string } & Record<string, unknown>) => ({ ...b, id: (b as { _id?: unknown })._id ? String((b as { _id?: unknown })._id) : b.id }));
      return NextResponse.json(mapped);
    }

    const beneficiaries = await prisma.beneficiary.findMany({
      where: { userId: session.user.id, isActive: true },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(beneficiaries);
  } catch (err) {
    console.error('Beneficiaries GET error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const validated = beneficiarySchema.safeParse(body);

  if (!validated.success) {
    return NextResponse.json({ error: "Validation failed", issues: validated.error.issues }, { status: 400 });
  }

  try {
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      const existing = await db.collection("beneficiaries").findOne({ userId: session.user.id, accountNumber: validated.data.accountNumber, isActive: true });
      if (existing) return NextResponse.json({ error: "Beneficiary with this account number already exists" }, { status: 409 });
      const doc = { userId: session.user.id, ...validated.data, isActive: true, createdAt: new Date(), updatedAt: new Date() };
      const res = await db.collection("beneficiaries").insertOne(doc);
      const created = { ...doc, id: String(res.insertedId), _id: res.insertedId };
      return NextResponse.json(created, { status: 201 });
    }

    // Prisma fallback
    const existing = await prisma.beneficiary.findFirst({
      where: {
        userId: session.user.id,
        accountNumber: validated.data.accountNumber,
        isActive: true,
      },
    });

    if (existing) {
      return NextResponse.json({ error: "Beneficiary with this account number already exists" }, { status: 409 });
    }

    const beneficiary = await prisma.beneficiary.create({
      data: { userId: session.user.id, ...validated.data },
    });

    return NextResponse.json(beneficiary, { status: 201 });
  } catch (err) {
    console.error('Beneficiaries POST error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "ID is required" }, { status: 400 });
  }

  try {
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      const { ObjectId } = await import("mongodb");
      
      // Soft delete - mark as inactive instead of removing
      const result = await db.collection("beneficiaries").updateOne(
        { _id: new ObjectId(id), userId: session.user.id },
        { $set: { isActive: false, updatedAt: new Date() } }
      );
      
      if (result.matchedCount === 0) {
        return NextResponse.json({ error: "Beneficiary not found" }, { status: 404 });
      }
      
      return NextResponse.json({ success: true });
    }

    // Prisma fallback
    await prisma.beneficiary.update({
      where: { id },
      data: { isActive: false },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Beneficiaries DELETE error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
