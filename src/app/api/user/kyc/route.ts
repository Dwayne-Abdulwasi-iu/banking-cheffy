import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
// Use inline Prisma types to avoid namespace export differences
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { documentType, documentNumber, dateOfBirth, address } = await req.json();

  if (!documentType || !documentNumber || !dateOfBirth) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const existing = await prisma.kYC.findUnique({ where: { userId: session.user.id } });

  if (existing?.status === "APPROVED") {
    return NextResponse.json({ error: "Your identity is already verified" }, { status: 400 });
  }

  const kyc = await prisma.kYC.upsert({
    where: { userId: session.user.id },
    create: {
      userId: session.user.id,
      documentType,
      documentNumber,
      status: "PENDING",
    },
    update: {
      documentType,
      documentNumber,
      status: "PENDING",
      submittedAt: new Date(),
    },
  });

  // If dateOfBirth or address were provided, update the user's profile
  const userUpdate: Partial<{ dateOfBirth?: Date; address?: string }> = {};
  if (dateOfBirth) userUpdate.dateOfBirth = new Date(dateOfBirth);
  if (address) userUpdate.address = address;
  if (Object.keys(userUpdate).length > 0) {
    await prisma.user.update({ where: { id: session.user.id }, data: userUpdate as import('@prisma/client').Prisma.UserUpdateInput });
  }

  await prisma.notification.create({
    data: {
      userId: session.user.id,
      title: "KYC Documents Submitted",
      message: "Your identity verification documents have been received. We'll review them within 24-48 hours.",
      type: "ACCOUNT",
    },
  });

  return NextResponse.json({ kyc, message: "KYC submitted for review" }, { status: 201 });
}
