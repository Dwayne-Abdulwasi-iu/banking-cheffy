/*
  Update existing admin user with PIN
  Usage: NODE_ENV=development DATABASE_URL="..." node scripts/update-admin-pin.js
*/

const bcrypt = require('bcryptjs');

async function run() {
  const dbUrl = process.env.DATABASE_URL;
  const email = process.env.SEED_ADMIN_EMAIL || 'admin123@gmail.com';
  const pin = '0987';

  if (!dbUrl) {
    console.error('DATABASE_URL is required');
    process.exit(1);
  }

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
      
      const result = await users.updateOne(
        { email: email.toLowerCase(), role: 'ADMIN' },
        {
          $set: {
            pin: hashedPin,
            pinCreatedAt: now,
            pinExpiresAt: pinExpiresAt,
            pinAttempts: 0,
            pinLockedUntil: null,
          },
        }
      );

      if (result.modifiedCount === 0) {
        console.log('No admin user found with email:', email);
        process.exit(1);
      }

      console.log('✓ Admin PIN updated successfully — PIN: 0987');
      process.exit(0);
    } catch (e) {
      console.error('Error updating admin (mongo):', e);
      process.exit(1);
    } finally {
      try { await client.close(); } catch {};
    }
  } else {
    console.error('Only MongoDB is supported for this script');
    process.exit(1);
  }
}

run();
