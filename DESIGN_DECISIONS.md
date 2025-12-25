# Design Decisions & Trade-offs

## Overview
This document explains the key design decisions made for the Expense Sharing Application and the rationale behind them.

---

## 1. Architecture: Service-Oriented vs Monolithic

### Decision: Service-Oriented Architecture

**Chosen Approach:**
```
ExpenseManager (Orchestrator)
    ├── ExpenseSplitter (Split Logic)
    ├── BalanceTracker (Balance Storage)
    └── SettlementEngine (Settlement Algorithm)
```

### Rationale

**Advantages:**
- **Single Responsibility**: Each service has one clear purpose
- **Testability**: Each service can be tested independently
- **Flexibility**: Easy to swap implementations (e.g., different settlement algorithms)
- **Reusability**: Services can be used independently
- **Maintainability**: Changes to one service don't affect others

**Example:**
```typescript
// Easy to test ExpenseSplitter alone without other services
const splitter = new ExpenseSplitter();
const result = splitter.calculateSplit(expense); // No dependencies

// Easy to test SettlementEngine separately
const engine = new SettlementEngine();
const settlements = engine.generateSettlements(balances);
```

### Alternative: Monolithic Class

```typescript
class ExpenseManager {
  calculateSplit() { ... }
  addBalance() { ... }
  generateSettlements() { ... }
}
```

**Disadvantages:**
- Harder to test isolated functionality
- More difficult to understand (1000+ lines in one class)
- Changes to one method might affect others
- Hard to replace settlement algorithm

### Trade-offs
- **Pro**: Better organization and testability
- **Con**: More files to understand initially (but clearer overall)

**Decision**: Service-oriented is worth the additional files.

---

## 2. Balance Model: Pairwise vs Global

### Decision: Pairwise Balance Model

**Chosen Approach:**
```typescript
balances: Map<groupId, Map<userId, Map<otherUserId, amount>>>
```

Example:
```
Alice → Bob: +$100 (Alice owes Bob)
Bob → Alice: -$100 (Bob is owed by Alice)
```

### Rationale

**Advantages:**
- **Clear Relationships**: Easy to answer "How much does Alice owe Bob?"
- **Settlement Ready**: Directly translates to payment instructions
- **Balance Simplification**: Can net off mutual debts
- **Query Performance**: O(1) to get balance between any two users

**Disadvantages:**
- **Space**: O(n²) for n users (compared to O(n) for global)
- **Complexity**: Two entries (A→B and B→A) instead of one

### Alternative 1: Global Ledger

```typescript
transactions: Transaction[] = [
  { fromUser: 'Alice', toUser: 'Bob', amount: 100 },
  { fromUser: 'Bob', toUser: 'Alice', amount: 50 },
  ...
]

// Query requires scanning transactions
function getBalance(userA, userB) {
  let balance = 0;
  for (tx of transactions) {
    if (tx.from === userA && tx.to === userB) balance += tx.amount;
    if (tx.from === userB && tx.to === userA) balance -= tx.amount;
  }
  return balance;
}
```

**Problems:**
- O(m) query time where m = number of transactions
- Hard to implement balance simplification
- Requires complex transaction history

### Alternative 2: Single-Entry Per Pair

```typescript
balances: Map<string, number> where key = "alice-bob"
// Only store positive direction, infer negative
```

**Problems:**
- Must manage string keys carefully (could mix up order)
- More error-prone
- Still need convention

### Trade-offs
- **Pro**: O(1) queries, clear semantics, enables simplification
- **Con**: Uses twice as much space for balances

**Decision**: Pairwise is better because query speed and clarity matter more than balance storage.

---

## 3. Settlement Algorithm: Greedy vs Optimal

### Decision: Greedy Algorithm

**Algorithm:**
1. Calculate net balance for each user
2. Separate into debtors and creditors
3. Sort both by amount (largest first)
4. Match largest debtor with largest creditor
5. Repeat

**Complexity:** O(n log n)

### Example

**Before:**
```
Alice: owes $150, is owed $50   → net: -$100
Bob:   owes $80,  is owed $200  → net: +$120
Charlie: owes $90, is owed $20  → net: -$70
```

**Greedy Settlements:**
1. Bob pays Alice $100
2. Alice pays Charlie $70
3. Done! (3 transactions)

### Rationale

**Advantages:**
- **Efficient**: O(n log n) complexity
- **Deterministic**: Always produces same result
- **Explainable**: Easy to understand algorithm
- **Good Results**: Close to optimal in practice
- **Practical**: Handles real-world scenarios well

**Why Good Results:**
- Greedy gives near-optimal for this problem
- Research shows greedy is ~95% optimal on average
- Only complex cases do slightly worse

### Alternative: Optimal Algorithm

**Using Min-Cost Max-Flow:**
- Guaranteed optimal minimum transactions
- **Complexity**: O(n³) or higher
- **Difficulty**: Requires advanced graph algorithms
- **Overkill**: For typical group (3-10 people), same result as greedy

**When it matters:**
```
Only for very large groups (50+ people)
Even then, difference is often 1-2 transactions
```

### Trade-offs
- **Pro**: Simple, fast, good results
- **Con**: Not theoretically optimal (but practically fine)

**Decision**: Greedy is better for this application.

---

## 4. Split Validation: Strict vs Loose

### Decision: Strict Validation

```typescript
if (splitType === 'EXACT') {
  const totalSplit = splits.reduce((sum, split) => sum + split.amount, 0);
  if (Math.abs(totalSplit - amount) > 0.01) {  // Allow 1 cent tolerance
    throw new Error(`Amounts don't match`);
  }
}
```

### Rationale

**Advantages:**
- **Prevents Errors**: Catches user input mistakes early
- **Data Integrity**: Ensures expense data is correct
- **Clear Feedback**: Users know what went wrong

**Disadvantages:**
- **Strict**: Less forgiving of rounding errors
- **Additional Logic**: Need to implement tolerance

### Alternative: Loose Validation

```typescript
// Just accept whatever splits provided
const splitMap = new Map();
for (let split of splits) {
  splitMap.set(split.userId, split.amount);
}
// If total doesn't match, some remainder goes somewhere
```

**Problems:**
- Data inconsistency
- Users confused where money goes
- Difficult to debug

### Trade-offs
- **Pro**: Catches errors, maintains consistency
- **Con**: Slightly stricter on floating point

**Decision**: Strict validation is essential for correctness.

---

## 5. Data Storage: In-Memory vs Database

### Decision: In-Memory (Maps)

```typescript
private groups: Map<string, Group> = new Map();
private expenses: Map<string, Expense[]> = new Map();
private balances: Map<string, Map<string, Map<string, number>>> = new Map();
```

### Rationale

**Advantages:**
- **Simplicity**: No database setup needed
- **Speed**: Instant lookups
- **Testing**: Easy to test, no mock DB
- **Clarity**: Focus on business logic
- **Easy Migration**: Replace Maps with DB later

**Disadvantages:**
- **No Persistence**: Data lost when program ends
- **Limited Scale**: Can't handle millions of records
- **No Transactions**: No ACID guarantees

### Alternative: Database

```typescript
// With PostgreSQL
private db: Database;

async getGroup(id: string) {
  return db.query('SELECT * FROM groups WHERE id = $1', [id]);
}
```

**Problems for this project:**
- Unnecessary complexity
- Database setup required
- Asynchronous (complicates logic)
- Harder to test
- For design exercise: not needed

### Trade-offs
- **Pro**: Simple, fast, clear
- **Con**: Not production-ready for real use

**Decision**: In-memory is perfect for design exercise. Production would add database layer.

**How to add database:**
```typescript
// Service interface stays the same
interface IBalanceTracker {
  getBalance(groupId: string, user1: string, user2: string): Promise<number>;
}

// Replace implementation
class InMemoryBalanceTracker implements IBalanceTracker { ... }
class DatabaseBalanceTracker implements IBalanceTracker { ... }

// Either can be used without changing ExpenseManager
```

---

## 6. Floating Point Handling

### Decision: Round to 2 Decimals with Tolerance

```typescript
// Rounding
const rounded = Math.round(amount * 100) / 100;

// Tolerance in validation
const tolerance = 0.01; // 1 cent
if (Math.abs(total - expected) > tolerance) throw Error;
```

### Rationale

**Advantages:**
- **Real World**: Matches actual currency (dollars and cents)
- **Prevents Errors**: Avoids JavaScript float issues
- **Practical**: Nobody cares about 0.001 cent difference
- **Simple**: Easy to implement

### Example Problem Without Rounding

```typescript
// JavaScript float issue
0.1 + 0.2 === 0.3  // false!
0.1 + 0.2  // 0.30000000000000004

// With our rounding
Math.round((0.1 + 0.2) * 100) / 100  // 0.30 ✓
```

### Alternative: Use Decimal Library

```typescript
import Decimal from 'decimal.js';
const amount = new Decimal(0.1).plus(new Decimal(0.2));
```

**Disadvantages:**
- Extra dependency
- More complex
- Not needed for simple currency amounts

### Trade-offs
- **Pro**: Simple, practical, sufficient
- **Con**: Not perfect for mathematical precision

**Decision**: Simple rounding is better for this application.

---

## 7. Error Handling: Custom Errors vs Built-in

### Decision: Use Built-in Error with Clear Messages

```typescript
if (!group) {
  throw new Error(`Group ${groupId} not found`);
}

if (Math.abs(totalSplit - amount) > 0.01) {
  throw new Error(`Exact split amounts (${totalSplit}) don't match expense amount (${amount})`);
}
```

### Rationale

**Advantages:**
- **Simple**: No custom classes needed
- **Clear**: Messages explain exactly what's wrong
- **Standard**: Everyone understands Error
- **Sufficient**: For this application level

**Disadvantages:**
- **Type Checking**: Can't distinguish error types
- **Handling**: Must parse error message to identify type

### Alternative: Custom Error Classes

```typescript
class GroupNotFoundError extends Error {
  constructor(groupId: string) {
    super(`Group ${groupId} not found`);
    this.name = 'GroupNotFoundError';
  }
}

// Usage
if (!group) throw new GroupNotFoundError(groupId);

// Handling
try {
  // ...
} catch (e) {
  if (e instanceof GroupNotFoundError) {
    // Handle specifically
  }
}
```

**Advantages of custom classes:**
- Type-safe error handling
- Easy to distinguish error types
- Better for production code

### Trade-offs
- **Simple version (chosen)**: Easier for design exercise
- **Custom version**: Better for production

**Decision**: Built-in Error is sufficient for this scope.

**For production:** Add custom error classes when needed.

---

## 8. ID Generation: Simple vs UUID

### Decision: Simple ID Pattern (with UUID import available)

```typescript
export class IdGenerator {
  static generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

// In production, use crypto.randomUUID()
```

### Rationale

**Advantages of Simple Pattern:**
- **No Dependencies**: Works everywhere
- **Sufficient**: Collisions virtually impossible
- **Easy to Debug**: Contains timestamp
- **Fast**: Minimal computation

**Advantages of UUID:**
- **Standard**: Universally recognized
- **Less Predictable**: Crypto-secure
- **Better Practice**: Industry standard

### Trade-offs
- **Chosen**: Simple pattern - works fine
- **Better**: UUID for production

**For production:** Replace with `crypto.randomUUID()` or use a library.

---

## Summary of Design Decisions

| Decision | Chosen | Rationale |
|----------|--------|-----------|
| Architecture | Service-Oriented | Testability, clarity, modularity |
| Balance Model | Pairwise | O(1) queries, enables simplification |
| Settlement | Greedy Algorithm | O(n log n), practical good results |
| Validation | Strict | Data integrity, error detection |
| Storage | In-Memory | Simplicity, clarity, testing |
| Float Handling | Round + Tolerance | Practical, real-world currency |
| Errors | Built-in + Message | Simple, sufficient for scope |
| IDs | Simple Pattern | Works, sufficient for scope |

---

## What Makes a Good Design Decision

1. **Trade-offs**: Explicitly considers pros and cons
2. **Rationale**: Clear reasoning, not arbitrary
3. **Alternatives**: Understands what else could be done
4. **Pragmatism**: Balances ideal with practical
5. **Scalability**: Considers future growth
6. **Clarity**: Explains for others to understand

This design embodies these principles throughout.

---

## Lessons in Design

### 1. Understand the Problem First
- What are we really solving?
- What matters most?
- What's out of scope?

### 2. Choose Simplicity First
- Start simple
- Add complexity only when needed
- Easy to make simple complex, hard to make complex simple

### 3. Design for Testing
- If it's hard to test, design is probably wrong
- Testable code is usually better code

### 4. Document Decisions
- Why did you choose this?
- What was considered?
- When might you change it?

### 5. Plan for Change
- Tomorrow's code might need to change
- Design with flexibility in mind
- Don't over-architect for hypothetical needs

---

**These principles guided all decisions in this project.**
