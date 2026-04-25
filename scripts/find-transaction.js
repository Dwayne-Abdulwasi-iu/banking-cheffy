// Script to find a transaction by reference
const { MongoClient } = require('mongodb');

async function run() {
  const dbUrl = process.env.DATABASE_URL;
  const reference = process.argv[2] || 'TXN-MOC4QG4J-UUJHX9';

  if (!dbUrl) {
    console.error('DATABASE_URL is required');
    process.exit(1);
  }

  const client = new MongoClient(dbUrl, { useNewUrlParser: true, useUnifiedTopology: true });
  try {
    await client.connect();
    const dbName = process.env.MONGODB_DB_NAME || (new URL(dbUrl)).pathname.replace('/', '') || 'banking';
    const db = client.db(dbName);
    const txns = db.collection('transactions');

    console.log('\n🔍 Searching for transactions with reference:', reference);
    
    // Search for exact reference
    const exactMatch = await txns.findOne({ reference });
    if (exactMatch) {
      console.log('\n✅ FOUND - Exact match:');
      console.log(JSON.stringify(exactMatch, null, 2));
    } else {
      console.log('\n❌ No exact match found');
    }

    // Search for reference patterns (with suffixes)
    const pattern = new RegExp(`^${reference}`);
    const matches = await txns.find({ reference: { $regex: pattern } }).toArray();
    if (matches.length > 0) {
      console.log(`\n🔍 Found ${matches.length} transactions with matching reference pattern:`);
      matches.forEach((tx, idx) => {
        console.log(`\n[${idx + 1}] Reference: ${tx.reference}`);
        console.log(`    Status: ${tx.status}`);
        console.log(`    Type: ${tx.type}`);
        console.log(`    From: ${tx.fromAccountId}`);
        console.log(`    To: ${tx.toAccountId}`);
        console.log(`    Amount: ${tx.amount}, Fee: ${tx.fee}`);
      });
    }

    // Also search by partial reference (in case stored differently)
    const shortRef = reference.split('-').pop();
    console.log(`\n🔍 Searching for transactions with partial reference (${shortRef})...`);
    const partialMatches = await txns.find({ reference: { $regex: shortRef } }).toArray();
    if (partialMatches.length > 0) {
      console.log(`Found ${partialMatches.length} matches:`);
      partialMatches.slice(0, 5).forEach((tx, idx) => {
        console.log(`  [${idx + 1}] ${tx.reference} (${tx.type}, ${tx.status})`);
      });
    }

    // Show all recent transactions
    console.log(`\n🔍 All transactions in database (last 10):`);
    const allTxns = await txns.find({}).sort({ createdAt: -1 }).limit(10).toArray();
    allTxns.forEach((tx, idx) => {
      console.log(`  [${idx + 1}] Ref: ${tx.reference}, Type: ${tx.type}, Status: ${tx.status}, From: ${tx.fromAccountId}, To: ${tx.toAccountId}, Amount: ${tx.amount}`);
    });

  } catch (e) {
    console.error('Error:', e);
    process.exit(1);
  } finally {
    try { await client.close(); } catch { }
  }
}

run();
