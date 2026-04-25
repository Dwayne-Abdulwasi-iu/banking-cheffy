// Check what's in MongoDB
const { MongoClient } = require('mongodb');

async function run() {
  const uri = process.argv[2] || process.env.DATABASE_URL;
  
  const client = new MongoClient(uri);
  
  try {
    await client.connect();
    const db = client.db('banking');
    
    // List all collections
    const collections = await db.listCollections().toArray();
    console.log('📊 Collections in MongoDB:\n');
    for (const col of collections) {
      const count = await db.collection(col.name).countDocuments();
      console.log(`  - ${col.name}: ${count} documents`);
    }
    
    // Check users
    console.log('\n👤 First few users:');
    const users = await db.collection('users').find({}).limit(3).toArray();
    users.forEach(u => {
      console.log(`  - ${u.email || u.name} (id: ${u.id})`);
    });
    
    // Check accounts
    console.log('\n💳 First few accounts:');
    const accounts = await db.collection('accounts').find({}).limit(3).toArray();
    if (accounts.length === 0) {
      console.log('  - No accounts found!');
      
      // Check if there's a different way accounts are stored
      const allDocs = await db.collection('accounts').find({}).toArray();
      console.log(`\nAll accounts in collection: ${allDocs.length}`);
    } else {
      accounts.forEach(a => {
        console.log(`  - ${a.accountName} (userId: ${a.userId})`);
      });
    }
    
  } catch (err) {
    console.error('❌ Error:', err.message);
  } finally {
    await client.close();
  }
}

run();
