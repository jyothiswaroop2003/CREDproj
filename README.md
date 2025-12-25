# CREDproj

# Expense Sharing Application - Backend System Design

## Overview

This is a **simplified version of an expense sharing system** similar to Splitwise. The system allows users to create groups, add shared expenses, track balances, and settle dues efficiently.

## 🎯 Core Features

- ✅ **Create Groups**: Manage expense groups with multiple members
- ✅ **Add Shared Expenses**: Support for three split types
- ✅ **Track Balances**: Know who owes whom and how much
- ✅ **Settle Dues**: Optimize settlement with minimal transactions
- ✅ **Balance Simplification**: Automatically settle circular debts

## 📊 Supported Split Types

### 1. **Equal Split**
Divides the expense equally among all participants.

```typescript
// Example: $300 dinner split equally among 3 people = $100 each
createExpense(groupId, 'Dinner', 300, paidById, 'EQUAL', 
  [{userId: user1, amount: 0}, {userId: user2, amount: 0}, {userId: user3, amount: 0}],
  createdById)
```

### 2. **Exact Amount Split**
Each participant pays a specific amount.

```typescript
// Example: $300 split as $100, $120, $80
createExpense(groupId, 'Dinner', 300, paidById, 'EXACT',
  [{userId: user1, amount: 100}, {userId: user2, amount: 120}, {userId: user3, amount: 80}],
  createdById)
```

### 3. **Percentage Split**
Each participant pays a percentage of the total.

```typescript
// Example: $300 split as 40%, 35%, 25%
createExpense(groupId, 'Dinner', 300, paidById, 'PERCENTAGE',
  [{userId: user1, amount: 40}, {userId: user2, amount: 35}, {userId: user3, amount: 25}],
  createdById)
```

## 🏗️ Architecture

### Project Structure

```
src/
├── models/
│   └── types.ts              # Core type definitions
├── services/
│   ├── ExpenseSplitter.ts    # Split logic (Equal, Exact, Percentage)
│   ├── BalanceTracker.ts     # Balance tracking and calculations
│   ├── SettlementEngine.ts   # Debt settlement optimization
│   └── ExpenseManager.ts     # Main orchestration service
└── utils/
    └── IdGenerator.ts         # Utility for generating IDs

tests/
└── expense-manager.test.ts    # Comprehensive unit tests
```

## 🔧 Core Services

### 1. **ExpenseSplitter** 
Handles the logic of splitting expenses based on split type.

**Key Methods:**
- `calculateSplit(expense)`: Calculates how much each person owes
- `roundSplits(splitMap)`: Rounds amounts to 2 decimal places
- `validateSplit(amount, splits, splitType)`: Ensures mathematical consistency

**Design Decision:** Separated to keep split logic independent and testable.

---

### 2. **BalanceTracker**
Maintains pairwise balances between users in a group.

**Key Methods:**
- `addBalance(groupId, userId, otherUserId, amount)`: Records a debt
- `getBalance(groupId, user1, user2)`: Gets balance between two users
- `getUserBalance(groupId, userId)`: Gets summary for one user
- `getGroupBalances(groupId, userIds)`: Gets all balances in group

**Design Decision:** Uses a nested Map structure (`Map<groupId, Map<userId, Map<otherUserId, amount>>>`) for O(1) lookups and flexible balance management.

**Balance Representation:**
- Positive amount = first user owes second user
- Negative amount = first user is owed by second user

Example:
```
User A → User B: +$100 (A owes B $100)
User B → User A: -$100 (B is owed by A $100)
```

---

### 3. **SettlementEngine**
Optimizes settlement by minimizing the number of transactions needed.

**Key Methods:**
- `generateSettlements(balances)`: Creates optimal payment plan
- `simplifyBalances(balances)`: Eliminates circular debts
- `calculateNetBalances(balances)`: Computes net balance per user

**Algorithm: Greedy Settlement**

1. Calculate net balance for each user (isOwedBy - owes)
2. Separate users into debtors and creditors
3. Match largest debtor with largest creditor
4. Process until all debts settled

**Example:**
```
Before:
A owes B $50
B owes C $75
C owes A $25

After Simplification (all circular debts netted):
A owes C $25
```

---

### 4. **ExpenseManager**
Main orchestration layer providing high-level API.

**Key Methods:**
- `createUser(name, email)`: Create a user
- `createGroup(name, members)`: Create expense group
- `createExpense(...)`: Add expense with splits
- `getUserBalance(groupId, userId)`: Get user's balance
- `getSettlementSuggestions(groupId)`: Get optimal settlement plan
- `settlePayment(groupId, fromUserId, toUserId, amount)`: Record payment

---

## 💾 Data Model

### User
```typescript
interface User {
  id: string;
  name: string;
  email: string;
}
```

### Group
```typescript
interface Group {
  id: string;
  name: string;
  members: User[];
  createdAt: Date;
  description?: string;
}
```

### Expense
```typescript
interface Expense {
  id: string;
  groupId: string;
  description: string;
  amount: number;
  paidBy: string;           // User ID who paid
  splitType: SplitType;     // EQUAL | EXACT | PERCENTAGE
  splits: ExpenseSplit[];   // Who participates and split values
  createdAt: Date;
  createdBy: string;
}
```

### UserBalance
```typescript
interface UserBalance {
  userId: string;
  owes: number;              // Total amount owed by user
  isOwedBy: number;          // Total amount owed to user
  balances: Record<string, number>;  // Balance with each user
}
```

---

## 🚀 Usage Example

```typescript
import { ExpenseManager } from './src/services/ExpenseManager';

// Initialize
const manager = new ExpenseManager();

// Create users
const alice = manager.createUser('Alice', 'alice@example.com');
const bob = manager.createUser('Bob', 'bob@example.com');
const charlie = manager.createUser('Charlie', 'charlie@example.com');

// Create group
const group = manager.createGroup('Weekend Trip', [alice, bob, charlie]);

// Add expense: Alice pays $300 for dinner, split equally
manager.createExpense(
  group.id,
  'Dinner',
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

// Check balances
const aliceBalance = manager.getUserBalance(group.id, alice.id);
console.log(aliceBalance);
// {
//   userId: 'alice-id',
//   owes: 0,
//   isOwedBy: 200,
//   balances: { 'bob-id': -100, 'charlie-id': -100 }
// }

// Get settlement suggestions
const settlements = manager.getSettlementSuggestions(group.id);
// [
//   { from: 'bob-id', to: 'alice-id', amount: 100 },
//   { from: 'charlie-id', to: 'alice-id', amount: 100 }
// ]

// Settle payment
manager.settlePayment(group.id, bob.id, alice.id, 100);
```

---

## 🧪 Testing

The system includes comprehensive unit tests covering:

- **ExpenseSplitter**: Equal, exact, and percentage splits with validation
- **BalanceTracker**: Balance tracking and settlement operations
- **SettlementEngine**: Settlement suggestions and circular debt simplification
- **ExpenseManager**: End-to-end workflow with multiple expenses

**Run Tests:**
```bash
npm test
```

---

## 🤔 Design Decisions

### 1. **Service Separation**
Each service has a single responsibility:
- **ExpenseSplitter**: Only handles split calculations
- **BalanceTracker**: Only tracks balances
- **SettlementEngine**: Only optimizes settlements
- **ExpenseManager**: Orchestrates everything

**Benefit:** Easy to test, modify, and extend independently.

### 2. **Pairwise Balance Model**
Used pairwise balances (`A→B: $50`) instead of global ledger.

**Advantages:**
- Easy to see who owes whom
- Simple to settle individual transactions
- Supports balance simplification
- Clear semantics

**Trade-off:** More storage for complete history, but simpler logic.

### 3. **Greedy Settlement Algorithm**
Uses a greedy approach to match debtors with creditors.

**Why Greedy?**
- O(n log n) complexity
- Close to optimal in practice
- Easy to understand and explain
- Deterministic results

**Alternative:** Graph-based approach would be more complex but potentially better for very large groups.

### 4. **In-Memory Storage**
Current implementation uses in-memory Maps.

**For Production:**
- Replace with persistent database (PostgreSQL, MongoDB)
- Add transaction logs for audit
- Implement proper data validation and error handling
- Add authentication and authorization

### 5. **Floating Point Handling**
Rounds to 2 decimal places and allows small tolerance (0.01) for comparisons.

**Why:**
- Prevents floating point precision errors
- Matches real-world currency
- Ensures balanced expenses

---

## 📈 Complexity Analysis

| Operation | Time | Space |
|-----------|------|-------|
| Add Expense | O(n) | O(n) |
| Get Balance | O(1) | O(1) |
| Get Settlements | O(m log m) | O(m) |
| Simplify Balances | O(n²) | O(n²) |

Where:
- `n` = number of participants in group
- `m` = number of non-zero balances

---

## 🔒 Future Enhancements

1. **Persistent Storage**: Add database integration
2. **Authentication**: User login and authorization
3. **Notifications**: Notify users of debts and payments
4. **Categories**: Track expenses by category
5. **Recurring Expenses**: Handle monthly/regular expenses
6. **Photos**: Attach receipts to expenses
7. **Comments**: Allow comments on expenses
8. **Statistics**: Monthly reports and statistics
9. **Advanced Settlements**: Multi-currency support
10. **Debt History**: Track payment history

---

## 🎓 Key Concepts Demonstrated

- **Object-Oriented Design**: Service-based architecture
- **Data Structures**: Maps for efficient lookups
- **Algorithms**: Greedy matching for settlement optimization
- **Testing**: Comprehensive unit test coverage
- **Validation**: Input validation and error handling
- **Separation of Concerns**: Independent, testable services
- **Type Safety**: TypeScript interfaces and types

---

## 📝 Notes

- All monetary amounts are in the smallest currency unit (cents) or standard decimal representation
- Balances are simplified to eliminate circular debts
- Settlement suggestions minimize total number of transactions
- Each expense maintains its original data for audit trail
