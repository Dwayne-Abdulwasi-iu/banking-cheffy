// Recalculate account balance based on all completed transactions
const { PrismaClient } = require('@prisma/client');

async function run() {
  const prisma = new PrismaClient();
  
  try {
    // Find all users
    const users = await prisma.user.findMany();
    console.log(`Found ${users.length} users`);
    
    for (const user of users) {
      console.log(`\n📊 Processing user: ${user.email} (${user.id})`);
      
      // Get all accounts for this user
      const accounts = await prisma.account.findMany({ where: { userId: user.id } });
      console.log(`  Found ${accounts.length} accounts`);
      
      for (const account of accounts) {
        console.log(`\n  💳 Account: ${account.accountName} (${account.accountNumber})`);
        console.log(`     Current balance: $${parseFloat(account.balance || 0).toFixed(2)}`);
        
        // Get all completed transactions for this account
        const transactions = await prisma.transaction.findMany({
          where: {
            OR: [
              { fromAccountId: account.id },
              { toAccountId: account.id }
            ],
            status: 'COMPLETED'
          },
          orderBy: { createdAt: 'asc' }
        });
        
        console.log(`     Found ${transactions.length} completed transactions`);
        
        if (transactions.length === 0) continue;
        
        // Calculate the correct balance
        let calculatedBalance = parseFloat(account.balance || 0);
        
        // Work backwards from current balance to find starting balance
        for (let i = transactions.length - 1; i >= 0; i--) {
          const tx = transactions[i];
          if (tx.fromAccountId === account.id) {
            // Money went out, add it back
            calculatedBalance += (parseFloat(tx.amount || 0) + parseFloat(tx.fee || 0));
          } else if (tx.toAccountId === account.id) {
            // Money came in, subtract it
            calculatedBalance -= parseFloat(tx.amount || 0);
          }
        }
        
        console.log(`     Starting balance (calculated): $${calculatedBalance.toFixed(2)}`);
        
        // Now calculate forward to verify
        let balance = calculatedBalance;
        for (const tx of transactions) {
          if (tx.fromAccountId === account.id) {
            balance -= (parseFloat(tx.amount || 0) + parseFloat(tx.fee || 0));
          } else if (tx.toAccountId === account.id) {
            balance += parseFloat(tx.amount || 0);
          }
          console.log(`     After ${tx.type} (${tx.reference}): $${balance.toFixed(2)}`);
        }
        
        // Update the account balance if different
        const currentBalance = parseFloat(account.balance || 0);
        if (Math.abs(balance - currentBalance) > 0.01) {
          console.log(`\n   ⚠️  Balance mismatch detected!`);
          console.log(`     Current: $${currentBalance.toFixed(2)}`);
          console.log(`     Correct: $${balance.toFixed(2)}`);
          
          const result = await prisma.account.update({
            where: { id: account.id },
            data: { balance: balance }
          });
          
          console.log(`   ✅ Updated account balance to $${balance.toFixed(2)}`);
        } else {
          console.log(`   ✅ Balance is correct`);
        }
      }
    }
    
    console.log('\n✅ Done!');
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

run();
