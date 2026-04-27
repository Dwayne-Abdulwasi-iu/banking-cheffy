/*
  CLI seed script to create an admin user.
  Usage: NODE_ENV=development DATABASE_URL="..." node scripts/seed-admin.js
  This script intentionally does not expose any HTTP endpoints.
*/

const bcrypt = require('bcryptjs');

async function run() {
  const dbUrl = process.env.DATABASE_URL;
  const email = process.env.SEED_ADMIN_EMAIL || 'admin123@gmail.com';
  const password = process.env.SEED_ADMIN_PASSWORD || 'admin123';
  const pin = '0987';

  if (!dbUrl) {
    console.error('DATABASE_URL is required');
    process.exit(1);
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const hashedPin = await bcrypt.hash(pin, 12);
  const now = new Date();
  const pinExpiresAt = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000); // 1 year from now

  if (dbUrl.startsWith('mongodb')) {
    const { MongoClient } = require('mongodb');
    const client = new MongoClient(dbUrl, { useNewUrlParser: true, useUnifiedTopology: true });
    try {
      await client.connect();
      const dbName = process.env.MONGODB_DB_NAME || (new URL(dbUrl)).pathname.replace('/', '') || 'banking';
      const db = client.db(dbName);
      const users = db.collection('users');
      const existing = await users.findOne({ email: email.toLowerCase() });
      if (existing) {
        console.log('Admin already exists:', existing._id.toString());
        return process.exit(0);
      }
      const res = await users.insertOne({
        email: email.toLowerCase(),
        password: hashedPassword,
        pin: hashedPin,
        firstName: 'Admin',
        lastName: 'User',
        role: 'ADMIN',
        isActive: true,
        pinCreatedAt: now,
        pinExpiresAt: pinExpiresAt,
        pinAttempts: 0,
        pinLockedUntil: null,
        createdAt: now,
        updatedAt: now,
      });
      console.log('Admin created with id', res.insertedId.toString(), '— PIN: 0987');
      process.exit(0);
    } catch (e) {
      console.error('Error seeding admin (mongo):', e);
      process.exit(1);
    } finally {
      try { await client.close(); } catch {};
    }
  } else {
    // Prisma path
    try {
      const { PrismaClient } = require('@prisma/client');
      const prisma = new PrismaClient();
      const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
      if (existing) {
        console.log('Admin already exists:', existing.id);
        await prisma.$disconnect();
        return process.exit(0);
      }
      const user = await prisma.user.create({ 
        data: { 
          email: email.toLowerCase(), 
          password: hashedPassword, 
          pin: hashedPin,
          firstName: 'Admin', 
          lastName: 'User', 
          role: 'ADMIN', 
          isActive: true,
          pinCreatedAt: now,
          pinExpiresAt: pinExpiresAt,
          pinAttempts: 0,
          pinLockedUntil: null
        } 
      });
      console.log('Admin created with id', user.id, '— PIN: 0987');
      await prisma.$disconnect();
      process.exit(0);
    } catch (e) {
      console.error('Error seeding admin (prisma):', e);
      process.exit(1);
    }
  }
}

run();
