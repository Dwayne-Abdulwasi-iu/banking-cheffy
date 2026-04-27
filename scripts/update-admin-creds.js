/*
  Update existing admin user email and password
  Usage: NODE_ENV=development DATABASE_URL="..." ADMIN_EMAIL="famouszch@gmail.com" ADMIN_PASSWORD="Ceasar2001" node scripts/update-admin-creds.js
*/

const bcrypt = require('bcryptjs');

async function run() {
  const dbUrl = process.env.DATABASE_URL;
  const newEmail = process.env.ADMIN_EMAIL || 'famouszch@gmail.com';
  const newPassword = process.env.ADMIN_PASSWORD || 'Ceasar2001';

  if (!dbUrl) {
    console.error('DATABASE_URL is required');
    process.exit(1);
  }

  const hashedPassword = await bcrypt.hash(newPassword, 12);
  const now = new Date();

  if (dbUrl.startsWith('mongodb')) {
    const { MongoClient } = require('mongodb');
    const client = new MongoClient(dbUrl, { useNewUrlParser: true, useUnifiedTopology: true });
    try {
      await client.connect();
      const dbName = process.env.MONGODB_DB_NAME || (new URL(dbUrl)).pathname.replace('/', '') || 'banking';
      const db = client.db(dbName);
      const users = db.collection('users');
      
      // Find the admin user (regardless of current email)
      const adminUser = await users.findOne({ role: 'ADMIN' });
      
      if (!adminUser) {
        console.log('No admin user found');
        process.exit(1);
      }

      const result = await users.updateOne(
        { _id: adminUser._id },
        {
          $set: {
            email: newEmail.toLowerCase(),
            password: hashedPassword,
            updatedAt: now,
          },
        }
      );

      if (result.modifiedCount === 0) {
        console.log('Failed to update admin user');
        process.exit(1);
      }

      console.log('✓ Admin credentials updated successfully');
      console.log('  Email:', newEmail);
      console.log('  Password:', newPassword);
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
