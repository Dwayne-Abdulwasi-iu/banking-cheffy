import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { MongoDBAdapter } from "@next-auth/mongodb-adapter";
import type { Adapter } from "next-auth/adapters";
import bcrypt from "bcryptjs";
import speakeasy from "speakeasy";
import { clientPromise, getDb } from "@/lib/mongo";

export async function hashPassword(password: string) {
  const saltRounds = 10;
  return bcrypt.hash(password, saltRounds);
}

export const authOptions: NextAuthOptions = {
  adapter: MongoDBAdapter(clientPromise) as unknown as Adapter,
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        pin: { label: "PIN", type: "password" },
        totpCode: { label: "2FA Code", type: "text" },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email and password are required");
        }

        if (!credentials?.pin) {
          throw new Error("PIN is required");
        }

        const db = await getDb();
        const users = db.collection("users");
        const user = await users.findOne({ email: credentials.email.toLowerCase() });

        if (!user) {
          throw new Error("Invalid email or password");
        }

        if (user.isActive === false) {
          throw new Error("Your account has been deactivated. Please contact support.");
        }

        // Check if account is locked
        if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
          const minutesLeft = Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 60000);
          throw new Error(`Account locked. Try again in ${minutesLeft} minute(s).`);
        }

        const isPasswordValid = await bcrypt.compare(credentials.password, user.password || "");

        if (!isPasswordValid) {
          // Increment failed login count
          const newCount = (user.failedLoginCount || 0) + 1;
          const lockedUntil = newCount >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;

          await users.updateOne({ _id: user._id }, { $set: { failedLoginCount: newCount, ...(lockedUntil && { lockedUntil }) } });

          if (newCount >= 5) {
            throw new Error("Too many failed attempts. Account locked for 15 minutes.");
          }

          throw new Error(`Invalid email or password. ${5 - newCount} attempts remaining.`);
        }

        // Check if PIN is locked
        if (user.pinLockedUntil && new Date(user.pinLockedUntil) > new Date()) {
          const minutesLeft = Math.ceil((new Date(user.pinLockedUntil).getTime() - Date.now()) / 60000);
          throw new Error(`PIN locked due to too many failed attempts. Try again in ${minutesLeft} minute(s).`);
        }

        // Check if PIN is expired (30 days for security policy)
        if (user.pinExpiresAt && new Date(user.pinExpiresAt) < new Date()) {
          throw new Error("Your PIN has expired. Please reset it from Settings.");
        }

        // Validate PIN
        const isPinValid = await bcrypt.compare(credentials.pin, user.pin || "");

        if (!isPinValid) {
          // Track failed PIN attempts
          const newPinAttempts = (user.pinAttempts || 0) + 1;
          const pinLockedUntil = newPinAttempts >= 5 ? new Date(Date.now() + 30 * 60 * 1000) : null; // Lock for 30 min

          await users.updateOne(
            { _id: user._id },
            { $set: { pinAttempts: newPinAttempts, ...(pinLockedUntil && { pinLockedUntil }) } }
          );

          if (newPinAttempts >= 5) {
            throw new Error("Too many failed PIN attempts. PIN locked for 30 minutes.");
          }

          throw new Error(`Invalid PIN. ${5 - newPinAttempts} attempts remaining.`);
        }

        // Validate 2FA if enabled
        if (user.twoFactorEnabled && user.twoFactorSecret) {
          if (!credentials.totpCode) {
            throw new Error("2FA_REQUIRED");
          }
          const isValid = speakeasy.totp.verify({
            secret: user.twoFactorSecret,
            encoding: "base32",
            token: credentials.totpCode,
            window: 1,
          });
          if (!isValid) {
            throw new Error("Invalid 2FA code");
          }
        }

        // Reset failed login count and update last login
        const ipAddress = (req?.headers?.["x-forwarded-for"] as string) || (req?.headers?.["x-real-ip"] as string) || "unknown";

        await users.updateOne(
          { _id: user._id },
          {
            $set: {
              failedLoginCount: 0,
              lockedUntil: null,
              pinAttempts: 0,
              pinLockedUntil: null,
              lastLoginAt: new Date(),
              lastLoginIp: ipAddress,
            },
          }
        );

        // Audit log (Mongo)
        const audit = db.collection("auditLogs");
        await audit.insertOne({ userId: user._id, action: "LOGIN", entity: "User", entityId: user._id, ipAddress, success: true, createdAt: new Date() });

        return {
          id: String(user._id),
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          profileImage: user.profileImage,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = (user as { id?: string }).id || token.id;
        token.firstName = (user as { firstName?: string }).firstName || "";
        token.lastName = (user as { lastName?: string }).lastName || "";
        token.role = (user as { role?: string }).role || "USER";
        token.profileImage = (user as { profileImage?: string | null }).profileImage ?? null;
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        session.user.firstName = token.firstName as string;
        session.user.lastName = token.lastName as string;
        session.user.role = token.role as string;
        session.user.profileImage = token.profileImage as string | null;
      }
      return session;
    },
  },
  events: {
    async signOut({ token }) {
      if (token?.id) {
        try {
          const db = await getDb();
          const audit = db.collection('auditLogs');
          await audit.insertOne({ userId: token.id as string, action: 'LOGOUT', entity: 'User', entityId: token.id as string, success: true, createdAt: new Date() });
        } catch (e) {
          console.error('Failed to write audit log on signOut:', e);
        }
      }
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
  debug: process.env.NODE_ENV === "development",
};
