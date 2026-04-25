const { MongoClient } = require('mongodb');

async function run() {
  const uri = process.env.DATABASE_URL;
  const client = new MongoClient(uri);
  
  try {
    await client.connect();
    const db = client.db('banking');
    
    // Get all accounts
    const accounts = await db.collection('accounts').find({}).toArray();
    console.log('All accounts in database:');
    accounts.forEach(acc => {
      console.log(`  ${acc.accountName}: $${acc.balance} (ID: ${String(acc._id)})`);
    });
    
  } finally {
    await client.close();
  }
}

run();
