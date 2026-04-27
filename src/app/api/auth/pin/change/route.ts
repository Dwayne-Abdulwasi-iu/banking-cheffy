import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";
import { changePinSchema } from "@/lib/validations";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const validated = changePinSchema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: validated.error.issues },
        { status: 400 }
      );
    }

    const { currentPin, newPin } = validated.data;
    const db = await getDb();
    const users = db.collection("users");

    // Fetch user
    const user = await users.findOne({ _id: new ObjectId(session.user.id) });
    if (!user || !user.pin) {
      return NextResponse.json(
        { error: "User or PIN not found" },
        { status: 400 }
      );
    }

    // Verify current PIN
    const isPinValid = await bcrypt.compare(currentPin, user.pin);
    if (!isPinValid) {
      // Track failed PIN attempt
      await users.updateOne(
        { _id: new ObjectId(session.user.id) },
        {
          $set: {
            pinAttempts: (user.pinAttempts || 0) + 1,
            ...(((user.pinAttempts || 0) + 1) >= 5 && {
              pinLockedUntil: new Date(Date.now() + 30 * 60 * 1000), // Lock for 30 min
            }),
          },
        }
      );

      if (((user.pinAttempts || 0) + 1) >= 5) {
        return NextResponse.json(
          { error: "Too many failed attempts. PIN locked for 30 minutes." },
          { status: 403 }
        );
      }

      return NextResponse.json(
        { error: "Current PIN is incorrect" },
        { status: 401 }
      );
    }

    // Hash new PIN and update
    const hashedPin = await bcrypt.hash(newPin, 12);
    await users.updateOne(
      { _id: new ObjectId(session.user.id) },
      {
        $set: {
          pin: hashedPin,
          pinCreatedAt: new Date(),
          pinExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
          pinAttempts: 0, // Reset attempts
          pinLockedUntil: null,
          updatedAt: new Date(),
        },
      }
    );

    return NextResponse.json(
      { message: "PIN changed successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("PIN change error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
