import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { z } from "zod";

const schema = z.object({
  token: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { token, email, password } = schema.parse(body);

    // Find the verification token
    const verificationToken = await prisma.verificationToken.findUnique({
      where: { identifier_token: { identifier: email, token } },
    });

    if (!verificationToken) {
      return NextResponse.json(
        { error: "Invalid or expired reset link" },
        { status: 400 }
      );
    }

    // Check expiry
    if (new Date(verificationToken.expires) < new Date()) {
      await prisma.verificationToken.delete({
        where: { identifier_token: { identifier: email, token } },
      });
      return NextResponse.json(
        { error: "Reset link has expired. Please request a new one." },
        { status: 400 }
      );
    }

    // Hash and update password, invalidate all sessions
    const hashed = await hashPassword(password);
    await prisma.user.update({
      where: { email },
      data: { 
        password: hashed,
        passwordChangedAt: new Date()
      },
    });

    // Delete all sessions for this user (force re-login)
    await prisma.session.deleteMany({
      where: {
        user: {
          email: email
        }
      }
    });

    // Delete used token
    await prisma.verificationToken.delete({
      where: { identifier_token: { identifier: email, token } },
    });

    // Create audit log
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: "PASSWORD_RESET",
          newValues: { note: "Password reset via email link. All sessions invalidated." },
          ipAddress: req.headers.get("x-forwarded-for") ?? "unknown",
        },
      });

      // Notify user
      await prisma.notification.create({
        data: {
          userId: user.id,
          title: "Password Changed",
          message:
            "Your password was successfully reset. You have been logged out from all devices. If you did not do this, contact support immediately.",
          type: "SECURITY",
        },
      });
    }

    return NextResponse.json({ message: "Password reset successful. Please log in with your new password." });
  } catch (err) {
    if (err instanceof z.ZodError) {
      const zErr = err as z.ZodError;
      return NextResponse.json({ error: zErr.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    console.error("Reset password error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
