// Script to fix a transaction's balance after field
const { MongoClient } = require('mongodb');
const { PrismaClient } = require('@prisma/client');

async function run() {
  const dbUrl = process.env.DATABASE_URL;
  
  if (!dbUrl) {
    console.error('❌ DATABASE_URL is required');
    process.exit(1);
  }

  const transactionRef = process.argv[2];
  const newBalanceAfter = process.argv[3];

  if (!transactionRef) {
    console.error(`
❌ Usage: node fix-transaction.js <transaction-reference> [new-balance-after]

Examples:
  # Fix with specific balance after value
  node fix-transaction.js TXN-MOC4QG4J-UUJHX9 69947.50

  # Find and display transaction (no fix applied)
  node fix-transaction.js TXN-MOC4QG4J-UUJHX9
    `);
    process.exit(1);
  }

  // Use Prisma for the main update
  const prisma = new PrismaClient();

  try {
    console.log('\n🔍 Looking for transaction:', transactionRef);

    // Find the transaction
    const transaction = await prisma.transaction.findFirst({
      where: { reference: transactionRef },
      include: { fromAccount: true, toAccount: true }
    });

    if (!transaction) {
      console.error('❌ Transaction not found:', transactionRef);
      await prisma.$disconnect();
      process.exit(1);
    }

    console.log('\n📋 Transaction Found:');
    console.log(`  ID: ${transaction.id}`);
    console.log(`  Reference: ${transaction.reference}`);
    console.log(`  Type: ${transaction.type}`);
    console.log(`  Status: ${transaction.status}`);
    console.log(`  Amount: $${transaction.amount}`);
    console.log(`  Fee: $${transaction.fee}`);
    console.log(`  From Account: ${transaction.fromAccount?.accountNumber} (Balance: $${transaction.fromAccount?.balance})`);
    console.log(`  To Account: ${transaction.toAccount?.accountNumber} (Balance: $${transaction.toAccount?.balance})`);
    console.log(`  Current Balance After: $${transaction.balanceAfter || '0.00'}`);

    if (!newBalanceAfter && newBalanceAfter !== '0') {
      console.log('\nⓘ No balance after value provided. To fix, run:');
      console.log(`  node fix-transaction.js ${transactionRef} <new-balance-after>`);
      await prisma.$disconnect();
      process.exit(0);
    }

    const balanceAfterValue = parseFloat(newBalanceAfter);
    
    if (isNaN(balanceAfterValue)) {
      console.error('❌ Invalid balance after value:', newBalanceAfter);
      await prisma.$disconnect();
      process.exit(1);
    }

    // Confirm update
    console.log(`\n✏️  Updating Balance After: $${transaction.balanceAfter || '0.00'} → $${balanceAfterValue.toFixed(2)}`);

    // Update in Prisma (MongoDB via Prisma)
    const updated = await prisma.transaction.update({
      where: { id: transaction.id },
      data: { balanceAfter: balanceAfterValue },
      include: { fromAccount: true, toAccount: true }
    });

    console.log('✅ Transaction updated successfully!');
    console.log(`\n📊 Updated Transaction:`);
    console.log(`  Reference: ${updated.reference}`);
    console.log(`  Balance After: $${updated.balanceAfter?.toFixed(2) || '0.00'}`);
    console.log(`  Updated At: ${updated.updatedAt}`);

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

run();
