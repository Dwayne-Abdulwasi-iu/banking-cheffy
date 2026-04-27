import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";
import { resetPinSchema } from "@/lib/validations";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = resetPinSchema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: validated.error.issues },
        { status: 400 }
      );
    }

    const { token, newPin } = validated.data;
    const db = await getDb();
    const tokens = db.collection("verificationtokens");

    // Find and validate recovery token
    const recoveryToken = await tokens.findOne({
      token,
      type: "PIN_RECOVERY",
      expires: { $gt: new Date() },
    });

    if (!recoveryToken) {
      return NextResponse.json(
        { error: "Invalid or expired recovery link" },
        { status: 400 }
      );
    }

    // Get user
    const users = db.collection("users");
    const user = await users.findOne({
      _id: new ObjectId(recoveryToken.identifier),
    });

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 400 }
      );
    }

    // Hash new PIN
    const hashedPin = await bcrypt.hash(newPin, 12);

    // Update user PIN and reset attempt tracking
    await users.updateOne(
      { _id: new ObjectId(recoveryToken.identifier) },
      {
        $set: {
          pin: hashedPin,
          pinCreatedAt: new Date(),
          pinExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
          pinAttempts: 0,
          pinLockedUntil: null,
          updatedAt: new Date(),
        },
      }
    );

    // Delete the recovery token (mark as used)
    await tokens.deleteOne({ _id: recoveryToken._id });

    return NextResponse.json(
      { message: "PIN reset successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("PIN reset error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
