const { MongoClient } = require('mongodb');

async function run() {
  const uri = process.env.DATABASE_URL;
  const client = new MongoClient(uri);
  
  try {
    await client.connect();
    const db = client.db('banking');
    
    // Find the admin account
    const account = await db.collection('accounts').findOne({ balance: 70000 });
    console.log('Account:', account.accountName, 'ID:', String(account._id));
    
    // Get transactions
    const txns = await db.collection('transactions').find({
      $or: [
        { fromAccountId: String(account._id) },
        { toAccountId: String(account._id) }
      ]
    }).sort({ createdAt: 1 }).toArray();
    
    console.log('\nTransactions:');
    txns.forEach((t, i) => {
      const isFrom = t.fromAccountId === String(account._id);
      console.log(`${i+1}. ${t.type.padEnd(10)} | Amount: $${t.amount} | Fee: $${t.fee || 0} | Dir: ${isFrom ? 'FROM' : 'TO'}`);
    });
    
    console.log('\nBalance Calculation:');
    let balance = 0;
    txns.forEach(t => {
      const isFrom = t.fromAccountId === String(account._id);
      if (isFrom) {
        balance -= (Number(t.amount) + Number(t.fee || 0));
      } else {
        balance += Number(t.amount);
      }
      console.log('  After ' + t.type + ': $' + balance.toFixed(2));
    });
    
    console.log('\nExpected balance: $' + balance.toFixed(2));
    console.log('Current balance: $' + account.balance.toFixed(2));
    
    if (Math.abs(balance - account.balance) > 0.01) {
      console.log('\n⚠️  Mismatch! Updating balance...');
      await db.collection('accounts').updateOne(
        { _id: account._id },
        { $set: { balance: balance, updatedAt: new Date() } }
      );
      console.log('✅ Balance updated to $' + balance.toFixed(2));
    }
    
  } finally {
    await client.close();
  }
}

run();
