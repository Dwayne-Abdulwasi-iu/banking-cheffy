import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongo";
import { sendPasswordResetOTP } from "@/lib/email";
import { ObjectId } from "mongodb";

export async function POST(req: NextRequest) {
  const { email } = await req.json();

  if (!email) return NextResponse.json({ error: "Email is required" }, { status: 400 });

  const db = await getDb();
  const usersCollection = db.collection("users");
  const user = await usersCollection.findOne({ email: email.toLowerCase() });

  if (user) {
    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    console.log(`[FORGOT-PASSWORD] User found: ${email}, OTP: ${otp}`);

    try {
      const tokensCollection = db.collection("verificationTokens");
      await tokensCollection.updateOne(
        { identifier: email.toLowerCase(), token: otp },
        { $set: { identifier: email.toLowerCase(), token: otp, expires } },
        { upsert: true }
      );

      console.log(`[FORGOT-PASSWORD] Attempting to send OTP email to ${email}...`);
      await sendPasswordResetOTP(email, user.name || user.firstName || "User", otp);
      console.log(`[FORGOT-PASSWORD] Email sent successfully!`);
    } catch (error) {
      console.error("[FORGOT-PASSWORD] Error sending OTP email:", error);
    }
  } else {
    console.log(`[FORGOT-PASSWORD] User not found: ${email}`);
  }

  return NextResponse.json({ message: "If an account with that email exists, we've sent a password reset code." });
}
