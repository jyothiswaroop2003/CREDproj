/**
 * Example Usage - Three Friends Expense Sharing
 * 
 * Scenario: Three friends go on a trip and share various expenses
 */

import { ExpenseManager } from '../src/services/ExpenseManager';
import { Expense, UserBalance, SettlementSuggestion } from '../src/models/types';

// Initialize the expense manager
const manager = new ExpenseManager();

// Step 1: Create Users
console.log('=== Creating Users ===');
const alice = manager.createUser('Alice Johnson', 'alice@example.com');
const bob = manager.createUser('Bob Smith', 'bob@example.com');
const charlie = manager.createUser('Charlie Brown', 'charlie@example.com');

console.log(`Created: ${alice.name}, ${bob.name}, ${charlie.name}\n`);

// Step 2: Create a Group
console.log('=== Creating Group ===');
const tripGroup = manager.createGroup('Weekend Trip', [alice, bob, charlie], 'Summer road trip to the mountains');
console.log(`Created group: "${tripGroup.name}"\n`);

// Step 3: Add Expenses

// Expense 1: Alice pays for hotel ($300, split equally)
console.log('=== Adding Expense 1: Hotel ===');
const hotelExpense = manager.createExpense(
  tripGroup.id,
  'Hotel for 2 nights',
  300,
  alice.id,
  'EQUAL',
  [
    { userId: alice.id, amount: 0 },
    { userId: bob.id, amount: 0 },
    { userId: charlie.id, amount: 0 }
  ],
  alice.id
);
console.log(`Alice paid $300 for hotel, split equally = $100 each`);
console.log(`Expense created: ${hotelExpense.id}\n`);

// Expense 2: Bob pays for gas ($120, unequal split)
console.log('=== Adding Expense 2: Gas ===');
const gasExpense = manager.createExpense(
  tripGroup.id,
  'Gas for the trip',
  120,
  bob.id,
  'EXACT',
  [
    { userId: alice.id, amount: 40 },    // Alice drove 1/3 of the way
    { userId: bob.id, amount: 50 },      // Bob drove half
    { userId: charlie.id, amount: 30 }   // Charlie drove 1/4
  ],
  bob.id
);
console.log(`Bob paid $120 for gas`);
console.log(`Split: Alice $40, Bob $50, Charlie $30`);
console.log(`Expense created: ${gasExpense.id}\n`);

// Expense 3: Charlie pays for meals ($180, percentage split)
console.log('=== Adding Expense 3: Meals ===');
const mealsExpense = manager.createExpense(
  tripGroup.id,
  'Meals throughout the trip',
  180,
  charlie.id,
  'PERCENTAGE',
  [
    { userId: alice.id, amount: 40 },    // 40%
    { userId: bob.id, amount: 40 },      // 40%
    { userId: charlie.id, amount: 20 }   // 20%
  ],
  charlie.id
);
console.log(`Charlie paid $180 for meals`);
console.log(`Split: Alice 40% ($72), Bob 40% ($72), Charlie 20% ($36)`);
console.log(`Expense created: ${mealsExpense.id}\n`);

// Step 4: View All Expenses
console.log('=== All Expenses ===');
const expenses: Expense[] = manager.getGroupExpenses(tripGroup.id);
expenses.forEach((expense: Expense) => {
  console.log(`- ${expense.description}: $${expense.amount.toFixed(2)} (paid by ${manager.getUser(expense.paidBy)?.name})`);
});
console.log();

// Step 5: Check Individual Balances
console.log('=== Individual Balances ===');
const groupBalances = manager.getGroupBalances(tripGroup.id);

groupBalances.forEach((balance: UserBalance, userId: string) => {
  const user = manager.getUser(userId);
  console.log(`\n${user?.name}:`);
  console.log(`  Total owes: $${balance.owes.toFixed(2)}`);
  console.log(`  Total is owed: $${balance.isOwedBy.toFixed(2)}`);
  
  if (Object.keys(balance.balances).length > 0) {
    console.log(`  Details:`);
    Object.entries(balance.balances).forEach(([otherUserId, amount]: [string, unknown]) => {
      const otherUser = manager.getUser(otherUserId);
      const numAmount = amount as number;
      if (numAmount > 0) {
        console.log(`    Owes ${otherUser?.name}: $${numAmount.toFixed(2)}`);
      } else if (numAmount < 0) {
        console.log(`    Is owed by ${otherUser?.name}: $${Math.abs(numAmount).toFixed(2)}`);
      }
    });
  }
});
console.log();

// Step 6: Get Settlement Suggestions
console.log('=== Settlement Suggestions ===');
const settlements: SettlementSuggestion[] = manager.getSettlementSuggestions(tripGroup.id);

if (settlements.length === 0) {
  console.log('All balances are settled!');
} else {
  console.log('Suggested payments to settle all debts:\n');
  settlements.forEach((settlement: SettlementSuggestion, index: number) => {
    const fromUser = manager.getUser(settlement.from);
    const toUser = manager.getUser(settlement.to);
    console.log(`${index + 1}. ${fromUser?.name} pays ${toUser?.name}: $${settlement.amount.toFixed(2)}`);
  });

  const totalSettlement = settlements.reduce((sum: number, s: SettlementSuggestion) => sum + s.amount, 0);
  console.log(`\nTotal to settle: $${totalSettlement.toFixed(2)}`);
}

console.log('\n=== Scenario Complete ===');
