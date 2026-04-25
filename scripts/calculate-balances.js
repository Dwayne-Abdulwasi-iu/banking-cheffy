// Script to calculate and fix transaction balance after values
// This script finds all completed transactions with incorrect balance after values
const { PrismaClient } = require('@prisma/client');

async function run() {
  const prisma = new PrismaClient();

  try {
    const command = process.argv[2];

    if (!command) {
      console.log(`
📋 Transaction Balance Calculator & Fixer

Usage:
  node calculate-balances.js find-zero      - Find all transactions with $0 balance after
  node calculate-balances.js find-account <account-id>  - Calculate and verify balances for an account
  node calculate-balances.js fix-account <account-id>   - Fix all transactions for an account
  node calculate-balances.js fix-transaction <txn-id> <balance-after> - Fix specific transaction

Examples:
  node calculate-balances.js find-zero
  node calculate-balances.js find-account clk12345...
  node calculate-balances.js fix-account clk12345...
  node calculate-balances.js fix-transaction clk12345... 69947.50
      `);
      process.exit(0);
    }

    if (command === 'find-zero') {
      console.log('\n🔍 Finding all completed transactions with $0 balance after...\n');

      const zeroBalanceTransactions = await prisma.transaction.findMany({
        where: {
          balanceAfter: 0,
          status: 'COMPLETED'
        },
        include: { fromAccount: true, toAccount: true },
        orderBy: { createdAt: 'desc' },
        take: 50
      });

      if (zeroBalanceTransactions.length === 0) {
        console.log('✅ No transactions with $0 balance after found!');
      } else {
        console.log(`📊 Found ${zeroBalanceTransactions.length} transactions with $0 balance after:\n`);
        zeroBalanceTransactions.forEach((tx, idx) => {
          console.log(`[${idx + 1}] ${tx.reference}`);
          console.log(`    Type: ${tx.type} | Amount: $${tx.amount} | Fee: $${tx.fee}`);
          console.log(`    From: ${tx.fromAccount?.accountNumber} | To: ${tx.toAccount?.accountNumber}`);
          console.log(`    Status: ${tx.status} | Created: ${tx.createdAt}\n`);
        });

        console.log('\n💡 To fix one of these transactions, use:');
        console.log(`   node fix-transaction.js <reference> <new-balance-after>`);
      }
    } else if (command === 'find-account') {
      const accountId = process.argv[3];
      if (!accountId) {
        console.error('❌ Account ID required');
        process.exit(1);
      }

      console.log(`\n🔍 Analyzing transactions for account: ${accountId}\n`);

      const account = await prisma.account.findUnique({
        where: { id: accountId }
      });

      if (!account) {
        console.error('❌ Account not found');
        process.exit(1);
      }

      console.log(`📊 Current Account Balance: $${account.balance.toFixed(2)}\n`);

      // Get all transactions for this account in chronological order
      const transactions = await prisma.transaction.findMany({
        where: {
          OR: [
            { fromAccountId: accountId },
            { toAccountId: accountId }
          ],
          status: 'COMPLETED'
        },
        orderBy: { createdAt: 'asc' }
      });

      console.log(`📝 Found ${transactions.length} completed transactions\n`);

      // Calculate what the balance should be
      let runningBalance = account.balance;

      // Work backwards from current balance
      for (let i = transactions.length - 1; i >= 0; i--) {
        const tx = transactions[i];
        if (tx.fromAccountId === accountId) {
          runningBalance += (tx.amount + (tx.fee || 0));
        } else {
          runningBalance -= tx.amount;
        }
      }

      console.log(`💰 Calculated Starting Balance: $${runningBalance.toFixed(2)}\n`);

      // Now calculate forward
      runningBalance = runningBalance;
      console.log('📋 Transaction Analysis:\n');

      let hasErrors = false;
      for (const tx of transactions) {
        if (tx.fromAccountId === accountId) {
          runningBalance -= (tx.amount + (tx.fee || 0));
        } else {
          runningBalance += tx.amount;
        }

        const expectedBalance = runningBalance;
        const actualBalance = tx.balanceAfter;
        const isCorrect = Math.abs(expectedBalance - (actualBalance || 0)) < 0.01;

        if (!isCorrect) {
          hasErrors = true;
          console.log(`⚠️  [${tx.reference}]`);
          console.log(`   Type: ${tx.type} | Amount: $${tx.amount} | Fee: $${tx.fee || 0}`);
          console.log(`   Expected: $${expectedBalance.toFixed(2)} | Actual: $${actualBalance?.toFixed(2) || '0.00'}`);
          console.log(`   ${isCorrect ? '✅' : '❌'}\n`);
        }
      }

      if (!hasErrors) {
        console.log('✅ All balances are correct!');
      }

    } else if (command === 'fix-transaction') {
      const txnId = process.argv[3];
      const balanceAfter = process.argv[4];

      if (!txnId || !balanceAfter) {
        console.error('❌ Transaction ID and balance after value required');
        process.exit(1);
      }

      const balanceValue = parseFloat(balanceAfter);
      if (isNaN(balanceValue)) {
        console.error('❌ Invalid balance after value');
        process.exit(1);
      }

      console.log(`\n✏️  Updating transaction ${txnId} balance after to $${balanceValue.toFixed(2)}\n`);

      const updated = await prisma.transaction.update({
        where: { id: txnId },
        data: { balanceAfter: balanceValue }
      });

      console.log('✅ Transaction updated successfully!');
      console.log(`   Reference: ${updated.reference}`);
      console.log(`   New Balance After: $${updated.balanceAfter?.toFixed(2)}`);

    } else if (command === 'fix-account') {
      const accountId = process.argv[3];
      if (!accountId) {
        console.error('❌ Account ID required');
        process.exit(1);
      }

      console.log(`\n🔧 Fixing transaction balances for account: ${accountId}\n`);

      const account = await prisma.account.findUnique({
        where: { id: accountId }
      });

      if (!account) {
        console.error('❌ Account not found');
        process.exit(1);
      }

      // Get all transactions for this account
      const transactions = await prisma.transaction.findMany({
        where: {
          OR: [
            { fromAccountId: accountId },
            { toAccountId: accountId }
          ],
          status: 'COMPLETED'
        },
        orderBy: { createdAt: 'asc' }
      });

      if (transactions.length === 0) {
        console.log('No completed transactions found for this account.');
        process.exit(0);
      }

      // Calculate starting balance
      let runningBalance = account.balance;
      for (let i = transactions.length - 1; i >= 0; i--) {
        const tx = transactions[i];
        if (tx.fromAccountId === accountId) {
          runningBalance += (tx.amount + (tx.fee || 0));
        } else {
          runningBalance -= tx.amount;
        }
      }

      console.log(`💰 Starting Balance: $${runningBalance.toFixed(2)}`);
      console.log(`📝 Processing ${transactions.length} transactions...\n`);

      // Calculate forward and fix
      runningBalance = runningBalance;
      let updatedCount = 0;

      for (const tx of transactions) {
        if (tx.fromAccountId === accountId) {
          runningBalance -= (tx.amount + (tx.fee || 0));
        } else {
          runningBalance += tx.amount;
        }

        const expectedBalance = runningBalance;
        if (Math.abs(expectedBalance - (tx.balanceAfter || 0)) >= 0.01) {
          console.log(`Fixing: ${tx.reference}`);
          console.log(`  $${tx.balanceAfter?.toFixed(2) || '0.00'} → $${expectedBalance.toFixed(2)}`);

          await prisma.transaction.update({
            where: { id: tx.id },
            data: { balanceAfter: expectedBalance }
          });
          updatedCount++;
        }
      }

      console.log(`\n✅ Fixed ${updatedCount} transactions`);
    } else {
      console.error('❌ Unknown command:', command);
      process.exit(1);
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

run();
