import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import prisma from "@/lib/prisma";
import type { PrismaClientType } from '@/lib/prisma-local';
// Use inline Prisma types to avoid namespace export differences
import { getDb } from "@/lib/mongo";
import { registerSchema } from "@/lib/validations";
import { generateAccountNumber } from "@/lib/utils";
import { sendVerificationEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = registerSchema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: validated.error.issues },
        { status: 400 }
      );
    }

    const { email, password, pin, firstName, lastName, phone, dateOfBirth } =
      validated.data;

    // If DATABASE_URL points to MongoDB, use Mongo for registration (avoids Prisma DB connection error)
    let user: { id: string; email: string; firstName?: string; lastName?: string } | null = null;
    if (process.env.DATABASE_URL?.startsWith("mongodb")) {
      const db = await getDb();

      const users = db.collection("users");
      const existingUser = await users.findOne({ email: email.toLowerCase() });
      if (existingUser) {
        return NextResponse.json(
          { error: "An account with this email already exists" },
          { status: 409 }
        );
      }

      const hashedPassword = await bcrypt.hash(password, 12);
      const hashedPin = await bcrypt.hash(pin, 12);

      const userResult = await users.insertOne({
        email: email.toLowerCase(),
        password: hashedPassword,
        pin: hashedPin,
        firstName,
        lastName,
        phone,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        role: "USER",
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const userId = userResult.insertedId.toString();

      // Create initial checking account
      const accounts = db.collection("accounts");
      const accountNumber = generateAccountNumber();
      await accounts.insertOne({
        userId,
        accountNumber,
        accountType: "CHECKING",
        accountName: `${firstName}'s Checking`,
        balance: 0,
        availableBalance: 0,
        isPrimary: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Create KYC record
      const kyc = db.collection("kyc");
      await kyc.insertOne({ userId, status: "NOT_SUBMITTED", createdAt: new Date(), updatedAt: new Date() });

      // Welcome notification
      const notifications = db.collection("notifications");
      await notifications.insertOne({
        userId,
        type: "ACCOUNT",
        title: "Welcome to CHAFFEY BANK! 🎉",
        message:
          "Your account has been created successfully. Complete your profile and KYC to unlock all features.",
        link: "/settings/kyc",
        isRead: false,
        createdAt: new Date(),
      });

      user = { id: userId, email: email.toLowerCase(), firstName, lastName };
      // create verification token below using `user`
    } else {
      // Fallback to existing Prisma flow when not using Mongo
      const existingUser = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
      if (existingUser) {
        return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
      }

      const hashedPassword = await bcrypt.hash(password, 12);
      const hashedPin = await bcrypt.hash(pin, 12);

      user = await prisma.$transaction(async (tx: any) => {
        const newUser = await tx.user.create({
          data: {
            email: email.toLowerCase(),
            password: hashedPassword,
            pin: hashedPin,
            firstName,
            lastName,
            phone,
            dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
          },
        });

        const accountNumber = generateAccountNumber();
        await tx.account.create({
          data: {
            userId: newUser.id,
            accountNumber,
            accountType: "CHECKING",
            accountName: `${firstName}'s Checking`,
            balance: 0,
            availableBalance: 0,
            isPrimary: true,
          },
        });

        await tx.kYC.create({ data: { userId: newUser.id } });

        await tx.notification.create({
          data: {
            userId: newUser.id,
            type: "ACCOUNT",
            title: "Welcome to CHAFFEY BANK! 🎉",
            message:
              "Your account has been created successfully. Complete your profile and KYC to unlock all features.",
            link: "/settings/kyc",
          },
        });

        return newUser;
      });
    }

    // Send verification email
    const token = uuidv4();
    if (process.env.DATABASE_URL?.startsWith("mongodb")) {
      const db = await getDb();
      const vt = db.collection("verificationTokens");
      await vt.insertOne({
        identifier: user!.email,
        token,
        expires: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
        type: "EMAIL",
        createdAt: new Date(),
      });
    } else {
      await prisma.verificationToken.create({
        data: {
          identifier: user!.email,
          token,
          expires: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
          type: "EMAIL",
        },
      });
    }

    try {
      await sendVerificationEmail(user!.email, user!.firstName ?? "", token);
    } catch (emailError) {
      console.error("Failed to send verification email:", emailError);
    }

    return NextResponse.json(
      {
        message:
          "Account created successfully. Please check your email to verify your account.",
        userId: user!.id,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error);
    // TEMP DEBUG: return error details to help identify the server error
    // Remove detailed error output in production
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
