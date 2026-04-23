import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getDb } from "@/lib/mongo";
import bcrypt from "bcryptjs";

export async function GET() {
  // Return connectivity / status
  try {
    if ((process.env.DATABASE_URL || "").startsWith('mongodb')) {
      const db = await getDb();
      const users = await db.collection('users').findOne({ role: 'ADMIN' });
      return NextResponse.json({ db: 'mongodb', adminExists: !!users });
    } else {
      const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
      return NextResponse.json({ db: 'prisma', adminExists: !!admin });
    }
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message || 'DB error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if ((session.user as any)?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    if ((process.env.DATABASE_URL || "").startsWith('mongodb')) {
      const db = await getDb();
      const usersColl = db.collection('users');
      const existing = await usersColl.findOne({ role: 'ADMIN' });
      if (!existing) {
        const hashed = await bcrypt.hash('admin123', 10);
        const res = await usersColl.insertOne({ email: 'admin@example.com', password: hashed, firstName: 'Admin', lastName: 'User', role: 'ADMIN', isActive: true, createdAt: new Date(), updatedAt: new Date() });
        // create sample account
        const accounts = db.collection('accounts');
        await accounts.insertOne({ userId: String(res.insertedId), accountNumber: '00010001', accountType: 'CHECKING', accountName: 'Admin Checking', balance: 1000, availableBalance: 1000, isPrimary: true, createdAt: new Date(), updatedAt: new Date() });
        return NextResponse.json({ createdAdmin: true, email: 'admin@example.com', password: 'admin123' });
      }
      return NextResponse.json({ createdAdmin: false, message: 'Admin already exists' });
    } else {
      const existing = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
      if (!existing) {
        const password = 'admin123';
        const hashed = await bcrypt.hash(password, 10);
        const u = await prisma.user.create({ data: { email: 'admin@example.com', password: hashed, firstName: 'Admin', lastName: 'User', role: 'ADMIN', isActive: true } });
        await prisma.account.create({ data: { userId: u.id, accountNumber: '00010001', accountName: 'Admin Checking', accountType: 'CHECKING', balance: 1000, availableBalance: 1000, isPrimary: true } });
        return NextResponse.json({ createdAdmin: true, email: 'admin@example.com', password });
      }
      return NextResponse.json({ createdAdmin: false, message: 'Admin already exists' });
    }
  } catch (err: unknown) {
    console.error('Admin setup error:', err);
    return NextResponse.json({ error: (err as Error).message || 'Setup failed' }, { status: 500 });
  }
}
