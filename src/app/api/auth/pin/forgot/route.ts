import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { getDb } from "@/lib/mongo";
import { forgotPinSchema } from "@/lib/validations";
import { sendPinRecoveryEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = forgotPinSchema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: validated.error.issues },
        { status: 400 }
      );
    }

    const { email } = validated.data;
    const db = await getDb();
    const users = db.collection("users");

    // Find user by email
    const user = await users.findOne({ email: email.toLowerCase() });
    if (!user) {
      // Don't reveal if email exists for security
      return NextResponse.json(
        { message: "If that email exists, a recovery link has been sent" },
        { status: 200 }
      );
    }

    // Generate recovery token
    const token = uuidv4();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    // Store recovery token in VerificationToken collection
    const tokens = db.collection("verificationtokens");
    await tokens.insertOne({
      identifier: user._id.toString(),
      token,
      expires: expiresAt,
      type: "PIN_RECOVERY",
      createdAt: new Date(),
    });

    // Send recovery email
    try {
      await sendPinRecoveryEmail(
        user.email,
        user.firstName || "User",
        token
      );
    } catch (emailError) {
      console.error("Failed to send PIN recovery email:", emailError);
      // Still return success to avoid revealing email existence
    }

    return NextResponse.json(
      { message: "If that email exists, a recovery link has been sent" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Forgot PIN error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
