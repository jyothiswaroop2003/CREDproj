# Architecture & Design Document

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      ExpenseManager                          │
│           (Orchestration & High-Level API)                  │
└────────┬───────────┬────────────────┬──────────────┬────────┘
         │           │                │              │
    ┌────▼────┐ ┌───▼──────┐  ┌─────▼────┐  ┌──────▼──────┐
    │ User    │ │  Group   │  │ Expense  │  │ Transaction │
    │ Service │ │ Service  │  │ Service  │  │  Service    │
    └─────────┘ └──────────┘  └──────────┘  └─────────────┘
         │           │                │              │
         └───────────┼─────┬──────────┴──────────────┘
                     │     │
              ┌──────▼─────▼──────────┐
              │  Expense Processing   │
              │  (Core Logic Layer)   │
              └──────┬────┬───┬───────┘
                     │    │   │
        ┌────────────┘    │   └──────────────┐
        │                 │                  │
    ┌───▼────────┐  ┌─────▼────────┐  ┌─────▼──────────┐
    │  Expense   │  │    Balance   │  │  Settlement    │
    │  Splitter  │  │   Tracker    │  │    Engine      │
    └────────────┘  └──────────────┘  └────────────────┘
```

## Service Responsibilities

### ExpenseManager (Orchestrator)
- **Role**: Main API entry point
- **Responsibilities**:
  - User and group management
  - Expense creation coordination
  - Balance query
  - Settlement calculation orchestration
- **Dependencies**: All other services

### ExpenseSplitter (Pure Logic)
- **Role**: Split calculation engine
- **Responsibilities**:
  - Validate split parameters
  - Calculate individual share amounts
  - Handle equal, exact, and percentage splits
  - Round amounts to currency precision
- **Dependencies**: None (pure functions)

### BalanceTracker (State Management)
- **Role**: Balance database
- **Responsibilities**:
  - Maintain pairwise balances
  - Record new debts
  - Calculate summaries
  - Track who owes whom
- **Dependencies**: None

### SettlementEngine (Algorithm)
- **Role**: Settlement optimization
- **Responsibilities**:
  - Generate minimal settlement plan
  - Simplify circular debts
  - Calculate net balances
- **Dependencies**: None

---

## Data Flow

### Creating an Expense

```
User Input
   │
   ▼
ExpenseManager.createExpense()
   │
   ├─► ExpenseSplitter.calculateSplit()
   │   └─► Returns: Map<userId, amount>
   │
   ├─► Validate splits
   │
   ├─► For each participant:
   │   └─► BalanceTracker.addBalance()
   │       └─► Updates: Map<groupId, Map<userId, Map<otherUserId, amount>>>
   │
   └─► Return: Expense record
```

### Getting Settlement Suggestions

```
User Query
   │
   ▼
ExpenseManager.getSettlementSuggestions()
   │
   ├─► Build complete balance map
   │   └─► For each user: BalanceTracker.getUserGroupBalances()
   │
   ├─► SettlementEngine.generateSettlements()
   │   │
   │   ├─► calculateNetBalances()
   │   │   └─► Sum all balances per user
   │   │
   │   ├─► Separate debtors and creditors
   │   │
   │   └─► Greedy matching
   │       └─► Match largest debtor with largest creditor
   │
   └─► Return: SettlementSuggestion[]
```

---

## Balance Model

### Representation

```
balances: Map<groupId, Map<userId, Map<otherUserId, amount>>>
```

**Semantics:**
- `balances[groupId][userA][userB] = +50`: userA owes userB $50
- `balances[groupId][userA][userB] = -50`: userA is owed $50 by userB

### Example

Three friends: Alice, Bob, Charlie

After expenses:
- Alice paid $300 for hotel (split equally) → Bob and Charlie each owe $100
- Bob paid $120 for gas → Alice owes $40, Charlie owes $30
- Charlie paid $180 for meals (40%, 40%, 20%) → Alice owes $72, Bob owes $72

Balance Map:
```
{
  "Alice": {
    "Bob": -60,      // Alice is owed $60 by Bob
    "Charlie": -72   // Alice is owed $72 by Charlie
  },
  "Bob": {
    "Alice": 60,     // Bob owes Alice $60
    "Charlie": -42   // Bob is owed $42 by Charlie
  },
  "Charlie": {
    "Alice": 72,     // Charlie owes Alice $72
    "Bob": 42        // Charlie owes Bob $42
  }
}
```

---

## Settlement Algorithm

### Greedy Matching Strategy

**Goal**: Minimize total transactions while settling all debts.

**Algorithm**:
1. Calculate net balance for each user
2. Separate into debtors (net < 0) and creditors (net > 0)
3. Sort debtors by amount (largest first)
4. Sort creditors by amount (largest first)
5. Match largest debtor with largest creditor
6. Repeat until all settled

**Complexity**: O(n log n) where n = number of users

**Example**:

Net balances:
```
Alice: +$132 (owed)
Bob: -$102 (owes)
Charlie: -$30 (owes)
```

Settlement:
1. Match Bob ($102) with Alice ($132)
   - Bob pays Alice $102
   - Remaining: Alice +$30, Charlie -$30

2. Match Charlie ($30) with Alice ($30)
   - Charlie pays Alice $30
   - Complete!

Final settlements:
```
Bob → Alice: $102
Charlie → Alice: $30
```

---

## Error Handling

### Validation Points

1. **Split Validation**
   - Equal split: At least 1 participant
   - Exact split: Sum equals expense amount (tolerance: $0.01)
   - Percentage split: Sum equals 100% (tolerance: 0.1%)

2. **Group Validation**
   - Group must exist before creating expenses
   - User must be in group (for some operations)
   - Non-negative amounts only

3. **Balance Validation**
   - Settlement amounts must be positive
   - Payment cannot exceed debt

---

## Extension Points

### Adding New Split Types

1. Add type to `SplitType` enum in `types.ts`
2. Implement calculation in `ExpenseSplitter.calculateSplit()`
3. Add validation in `validateSplit()`
4. Add unit tests
5. Update documentation

Example: Weighted split by usage hours
```typescript
// Add type
export type SplitType = 'EQUAL' | 'EXACT' | 'PERCENTAGE' | 'WEIGHTED';

// Add calculation
else if (expense.splitType === 'WEIGHTED') {
  const totalWeight = splits.reduce((sum, s) => sum + s.amount, 0);
  expense.splits.forEach((split) => {
    const amount = (split.amount / totalWeight) * expense.amount;
    splitMap.set(split.userId, amount);
  });
}
```

### Adding Persistence

Replace in-memory Maps with database:

```typescript
// Current
private groups: Map<string, Group> = new Map();

// With database
private db: Database;

async getGroup(groupId: string): Promise<Group> {
  return this.db.groups.findOne({ id: groupId });
}
```

### Adding Authorization

```typescript
async createExpense(
  groupId: string,
  // ... other params
  userId: string  // Add current user
): Promise<Expense> {
  const user = await this.auth.getCurrentUser(userId);
  const group = await this.getGroup(groupId);
  
  // Verify user is in group
  if (!group.members.some(m => m.id === user.id)) {
    throw new Error('User not in group');
  }
  
  // ... rest of logic
}
```

---

## Performance Considerations

### Time Complexity

| Operation | Complexity | Notes |
|-----------|-----------|-------|
| Create Expense | O(n) | n = group members |
| Get Balance | O(1) | Map lookup |
| Get Settlements | O(m log m) | m = non-zero balances |
| Simplify Balances | O(n²) | n = group members |

### Space Complexity

| Data Structure | Space | Notes |
|---|---|---|
| Balance Map | O(n²) | n = group members |
| Expense List | O(e) | e = total expenses |
| Settlement Plan | O(m) | m = non-zero balances |

### Optimization Opportunities

1. **Caching**: Cache settlement calculations until new expense added
2. **Lazy Loading**: Only calculate group balances when requested
3. **Incremental Updates**: Update affected balances only
4. **Batch Operations**: Process multiple expenses in transaction

---

## Testing Strategy

### Unit Tests

- **ExpenseSplitter**: Test each split type and validation
- **BalanceTracker**: Test balance recording and retrieval
- **SettlementEngine**: Test settlement generation and simplification
- **ExpenseManager**: Integration tests with real workflows

### Test Coverage Goals

- All validation paths
- All split types
- Multiple expense scenarios
- Edge cases (rounding, zero balances)
- Error conditions

### Integration Tests

```typescript
// Real scenario: multiple users, multiple expenses, multiple splits
const group = manager.createGroup(...);
manager.createExpense(...); // Hotel
manager.createExpense(...); // Gas
manager.createExpense(...); // Meals

const balances = manager.getGroupBalances(group.id);
const settlements = manager.getSettlementSuggestions(group.id);

// Verify correctness
```

---

## Future Improvements

### Phase 1: Core Features
- ✅ Equal, exact, percentage splits
- ✅ Balance tracking
- ✅ Settlement optimization

### Phase 2: Data Persistence
- Database integration (PostgreSQL)
- Transaction logging
- Audit trail

### Phase 3: User Interface
- REST API
- Web dashboard
- Mobile app

### Phase 4: Advanced Features
- Multi-currency support
- Recurring expenses
- Receipt uploads
- Categories and reporting
- Friend suggestions
- Split templates

### Phase 5: Enterprise
- Organizations
- Role-based access
- Bulk operations
- Analytics and insights
