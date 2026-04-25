import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongo";
import { hashPassword } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const { email, otp, password } = await req.json();

    if (!email || !otp || !password) {
      return NextResponse.json(
        { error: "Email, OTP, and password are required" },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const tokensCollection = db.collection("verificationTokens");
    
    // Find the verification token
    const token = await tokensCollection.findOne({
      identifier: email.toLowerCase(),
      token: otp,
    });

    if (!token) {
      return NextResponse.json(
        { error: "Invalid or expired OTP" },
        { status: 400 }
      );
    }

    // Check if token is expired
    if (token.expires < new Date()) {
      await tokensCollection.deleteOne({
        identifier: email.toLowerCase(),
        token: otp,
      });
      return NextResponse.json(
        { error: "OTP has expired" },
        { status: 400 }
      );
    }

    // Find user
    const usersCollection = db.collection("users");
    const user = await usersCollection.findOne({
      email: email.toLowerCase(),
    });

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    // Hash new password
    const hashedPassword = await hashPassword(password);

    // Update user password and invalidate all sessions
    await usersCollection.updateOne(
      { _id: user._id },
      { 
        $set: { 
          password: hashedPassword,
          passwordChangedAt: new Date() // Track when password was changed
        }
      }
    );

    // Delete the used OTP
    await tokensCollection.deleteOne({
      identifier: email.toLowerCase(),
      token: otp,
    });

    // Invalidate all sessions for this user (delete any existing session tokens)
    const sessionsCollection = db.collection("sessions");
    await sessionsCollection.deleteMany({ userId: user._id.toString() });

    // Create audit log
    const auditCollection = db.collection("auditLogs");
    await auditCollection.insertOne({
      userId: user._id,
      action: "PASSWORD_RESET",
      entity: "User",
      entityId: user._id,
      details: "Password reset via OTP verification",
      ipAddress: req.headers.get("x-forwarded-for") || "unknown",
      success: true,
      createdAt: new Date(),
    });

    console.log(`[VERIFY-OTP] Password reset successful for ${email}. All sessions invalidated.`);

    return NextResponse.json(
      { message: "Password reset successfully. Please log in with your new password." },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error resetting password:", error);
    return NextResponse.json(
      { error: "An error occurred while resetting password" },
      { status: 500 }
    );
  }
}
