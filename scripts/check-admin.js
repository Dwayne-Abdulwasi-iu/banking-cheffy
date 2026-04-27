const { MongoClient } = require('mongodb');

async function run() {
  const uri = process.env.DATABASE_URL;
  const dbName = process.env.MONGODB_DB_NAME || 'banking_free';

  if (!uri) {
    console.error('DATABASE_URL is required');
    process.exit(1);
  }

  const client = new MongoClient(uri);

  try {
    await client.connect();
    const db = client.db(dbName);

    // Find admin user
    const adminUser = await db.collection('users').findOne({ role: 'ADMIN' });

    if (!adminUser) {
      console.log('No admin user found in database');
      return;
    }

    console.log('Admin User Details:');
    console.log('==================');
    console.log(`Email: ${adminUser.email}`);
    console.log(`First Name: ${adminUser.firstName}`);
    console.log(`Last Name: ${adminUser.lastName}`);
    console.log(`Role: ${adminUser.role}`);
    console.log(`Active: ${adminUser.isActive}`);
    console.log(`Created: ${adminUser.createdAt}`);
    console.log(`User ID: ${adminUser._id.toString()}`);

    // Note: Password and PIN are hashed and cannot be displayed for security

  } finally {
    await client.close();
  }
}

run().catch(console.error);