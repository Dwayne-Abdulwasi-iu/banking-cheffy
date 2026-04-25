// Direct MongoDB script to recalculate account balance
const { MongoClient } = require('mongodb');

async function run() {
  const uri = process.argv[2] || process.env.DATABASE_URL;
  
  if (!uri) {
    console.error('❌ MongoDB URI required (pass as argument or set DATABASE_URL)');
    process.exit(1);
  }

  const client = new MongoClient(uri);
  
  try {
    await client.connect();
    const db = client.db('banking');
    
    console.log('📊 Analyzing and fixing account balances...\n');
    
    // Get all users
    const users = await db.collection('users').find({}).toArray();
    console.log(`Found ${users.length} users\n`);
    
    for (const user of users) {
      console.log(`👤 User: ${user.email || user.name}`);
      
      // Get all accounts for this user (using _id or id)
      const userId = user.id || String(user._id);
      const accounts = await db.collection('accounts').find({ userId: userId }).toArray();
      console.log(`   Found ${accounts.length} accounts`);
      
      for (const account of accounts) {
        console.log(`\n  💳 Account: ${account.accountName} (${account.accountNumber})`);
        console.log(`     Current balance: $${parseFloat(account.balance || 0).toFixed(2)}`);
        
        // Get all completed transactions for this account
        const accountId = String(account._id);
        const transactions = await db.collection('transactions').find({
          $or: [
            { fromAccountId: accountId },
            { toAccountId: accountId }
          ],
          status: 'COMPLETED'
        }).sort({ createdAt: 1 }).toArray();
        
        console.log(`     Found ${transactions.length} completed transactions`);
        
        if (transactions.length === 0) {
          console.log(`     ✅ No transactions (balance is correct)`);
          continue;
        }
        
        // Calculate the correct balance
        let calculatedBalance = parseFloat(account.balance || 0);
        
        // Work backwards from current balance to find starting balance
        for (let i = transactions.length - 1; i >= 0; i--) {
          const tx = transactions[i];
          if (tx.fromAccountId === accountId) {
            // Money went out, add it back to get the original balance
            calculatedBalance += (parseFloat(tx.amount || 0) + parseFloat(tx.fee || 0));
          } else if (tx.toAccountId === accountId) {
            // Money came in, subtract it to get the original balance
            calculatedBalance -= parseFloat(tx.amount || 0);
          }
        }
        
        console.log(`     Original balance (calculated): $${calculatedBalance.toFixed(2)}`);
        
        // Now calculate forward to verify
        let balance = calculatedBalance;
        let transactionLog = [];
        for (const tx of transactions) {
          if (tx.fromAccountId === accountId) {
            balance -= (parseFloat(tx.amount || 0) + parseFloat(tx.fee || 0));
          } else if (tx.toAccountId === accountId) {
            balance += parseFloat(tx.amount || 0);
          }
          transactionLog.push(`       ${tx.type.padEnd(10)} (${tx.reference}): $${balance.toFixed(2)}`);
        }
        
        // Show last few transactions
        console.log(`     Recent transactions:`);
        transactionLog.slice(-5).forEach(log => console.log(log));
        console.log(`     Final calculated balance: $${balance.toFixed(2)}`);
        
        // Update the account balance if different
        const currentBalance = parseFloat(account.balance || 0);
        if (Math.abs(balance - currentBalance) > 0.01) {
          console.log(`\n     ⚠️  MISMATCH DETECTED!`);
          console.log(`        Current: $${currentBalance.toFixed(2)}`);
          console.log(`        Correct: $${balance.toFixed(2)}`);
          console.log(`        Difference: $${(balance - currentBalance).toFixed(2)}`);
          
          const result = await db.collection('accounts').updateOne(
            { _id: account._id },
            { $set: { balance: balance, updatedAt: new Date() } }
          );
          
          if (result.modifiedCount > 0) {
            console.log(`     ✅ UPDATED balance to $${balance.toFixed(2)}`);
          }
        } else {
          console.log(`     ✅ Balance is correct!`);
        }
      }
    }
    
    console.log('\n\n✅ Balance recalculation complete!');
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  } finally {
    await client.close();
  }
}

run();
