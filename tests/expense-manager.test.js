"use strict";
/**
 * Unit Tests for Expense Sharing Application
 */
Object.defineProperty(exports, "__esModule", { value: true });
const ExpenseManager_1 = require("../src/services/ExpenseManager");
const ExpenseSplitter_1 = require("../src/services/ExpenseSplitter");
const BalanceTracker_1 = require("../src/services/BalanceTracker");
const SettlementEngine_1 = require("../src/services/SettlementEngine");
// Helper to create test users
function createTestUsers(count) {
    const users = [];
    for (let i = 0; i < count; i++) {
        users.push({
            id: `user${i + 1}`,
            name: `User ${i + 1}`,
            email: `user${i + 1}@example.com`,
        });
    }
    return users;
}
describe('ExpenseSplitter', () => {
    let splitter;
    beforeEach(() => {
        splitter = new ExpenseSplitter_1.ExpenseSplitter();
    });
    describe('Equal Split', () => {
        it('should split amount equally among participants', () => {
            const expense = {
                id: 'exp1',
                groupId: 'group1',
                description: 'Dinner',
                amount: 300,
                paidBy: 'user1',
                splitType: 'EQUAL',
                splits: [
                    { userId: 'user1', amount: 0 },
                    { userId: 'user2', amount: 0 },
                    { userId: 'user3', amount: 0 },
                ],
                createdAt: new Date(),
                createdBy: 'user1',
            };
            const split = splitter.calculateSplit(expense);
            expect(split.get('user1')).toBe(100);
            expect(split.get('user2')).toBe(100);
            expect(split.get('user3')).toBe(100);
        });
        it('should throw error if no participants', () => {
            const expense = {
                id: 'exp1',
                groupId: 'group1',
                description: 'Dinner',
                amount: 300,
                paidBy: 'user1',
                splitType: 'EQUAL',
                splits: [],
                createdAt: new Date(),
                createdBy: 'user1',
            };
            expect(() => splitter.calculateSplit(expense)).toThrow('At least one participant required');
        });
    });
    describe('Exact Split', () => {
        it('should split by exact amounts', () => {
            const expense = {
                id: 'exp1',
                groupId: 'group1',
                description: 'Dinner',
                amount: 300,
                paidBy: 'user1',
                splitType: 'EXACT',
                splits: [
                    { userId: 'user1', amount: 100 },
                    { userId: 'user2', amount: 150 },
                    { userId: 'user3', amount: 50 },
                ],
                createdAt: new Date(),
                createdBy: 'user1',
            };
            const split = splitter.calculateSplit(expense);
            expect(split.get('user1')).toBe(100);
            expect(split.get('user2')).toBe(150);
            expect(split.get('user3')).toBe(50);
        });
        it('should throw error if amounts do not sum to total', () => {
            const expense = {
                id: 'exp1',
                groupId: 'group1',
                description: 'Dinner',
                amount: 300,
                paidBy: 'user1',
                splitType: 'EXACT',
                splits: [
                    { userId: 'user1', amount: 100 },
                    { userId: 'user2', amount: 150 },
                    { userId: 'user3', amount: 40 },
                ],
                createdAt: new Date(),
                createdBy: 'user1',
            };
            expect(() => splitter.calculateSplit(expense)).toThrow("don't match");
        });
    });
    describe('Percentage Split', () => {
        it('should split by percentages', () => {
            const expense = {
                id: 'exp1',
                groupId: 'group1',
                description: 'Dinner',
                amount: 300,
                paidBy: 'user1',
                splitType: 'PERCENTAGE',
                splits: [
                    { userId: 'user1', amount: 50 },
                    { userId: 'user2', amount: 30 },
                    { userId: 'user3', amount: 20 },
                ],
                createdAt: new Date(),
                createdBy: 'user1',
            };
            const split = splitter.calculateSplit(expense);
            expect(split.get('user1')).toBe(150);
            expect(split.get('user2')).toBe(90);
            expect(split.get('user3')).toBe(60);
        });
        it('should throw error if percentages do not sum to 100', () => {
            const expense = {
                id: 'exp1',
                groupId: 'group1',
                description: 'Dinner',
                amount: 300,
                paidBy: 'user1',
                splitType: 'PERCENTAGE',
                splits: [
                    { userId: 'user1', amount: 50 },
                    { userId: 'user2', amount: 30 },
                    { userId: 'user3', amount: 15 },
                ],
                createdAt: new Date(),
                createdBy: 'user1',
            };
            expect(() => splitter.calculateSplit(expense)).toThrow('100%');
        });
    });
});
describe('BalanceTracker', () => {
    let tracker;
    beforeEach(() => {
        tracker = new BalanceTracker_1.BalanceTracker();
    });
    it('should track balance between users', () => {
        tracker.initializeGroup('group1', ['user1', 'user2']);
        tracker.addBalance('group1', 'user1', 'user2', 100);
        expect(tracker.getBalance('group1', 'user1', 'user2')).toBe(100);
        expect(tracker.getBalance('group1', 'user2', 'user1')).toBe(-100);
    });
    it('should get user balance summary', () => {
        tracker.initializeGroup('group1', ['user1', 'user2', 'user3']);
        tracker.addBalance('group1', 'user1', 'user2', 50);
        tracker.addBalance('group1', 'user1', 'user3', 30);
        const balance = tracker.getUserBalance('group1', 'user1');
        expect(balance.userId).toBe('user1');
        expect(balance.owes).toBe(80);
        expect(balance.isOwedBy).toBe(0);
    });
    it('should handle settlement', () => {
        tracker.initializeGroup('group1', ['user1', 'user2']);
        tracker.addBalance('group1', 'user1', 'user2', 100);
        tracker.settleBalance('group1', 'user1', 'user2', 50);
        expect(tracker.getBalance('group1', 'user1', 'user2')).toBe(50);
    });
});
describe('SettlementEngine', () => {
    let engine;
    beforeEach(() => {
        engine = new SettlementEngine_1.SettlementEngine();
    });
    it('should generate settlement suggestions', () => {
        // Simulate: user1 owes 100, user2 owes 100, user3 is owed 200
        const balances = new Map();
        balances.set('user1', new Map([['user3', 100]]));
        balances.set('user2', new Map([['user3', 100]]));
        balances.set('user3', new Map([['user1', -100], ['user2', -100]]));
        const settlements = engine.generateSettlements(balances);
        expect(settlements.length).toBe(2);
        expect(settlements.every((s) => s.to === 'user3')).toBe(true);
        expect(settlements.reduce((sum, s) => sum + s.amount, 0)).toBe(200);
    });
    it('should simplify circular debts', () => {
        // A owes B 10, B owes C 10, C owes A 10
        const balances = new Map();
        balances.set('A', new Map([['B', 10], ['C', -10]]));
        balances.set('B', new Map([['A', -10], ['C', 10]]));
        balances.set('C', new Map([['A', 10], ['B', -10]]));
        const simplified = engine.simplifyBalances(balances);
        // After simplification, net off mutual debts (A↔B and B↔C are netted)
        // Remaining: A owes C 10, or equivalent
        const originalTotal = Array.from(balances.values()).reduce((sum, userMap) => sum + Array.from(userMap.values()).reduce((s, v) => s + Math.abs(v), 0), 0);
        const simplifiedTotal = Array.from(simplified.values()).reduce((sum, userMap) => sum + Array.from(userMap.values()).reduce((s, v) => s + Math.abs(v), 0), 0);
        // Simplified should have fewer or equal total transactions
        expect(simplifiedTotal).toBeLessThanOrEqual(originalTotal);
    });
});
describe('ExpenseManager', () => {
    let manager;
    let users;
    beforeEach(() => {
        manager = new ExpenseManager_1.ExpenseManager();
        users = createTestUsers(3);
        users.forEach((user) => manager.createUser(user.name, user.email));
    });
    it('should create a group', () => {
        const group = manager.createGroup('Friends', users);
        expect(group.name).toBe('Friends');
        expect(group.members).toHaveLength(3);
    });
    it('should add an equal split expense', () => {
        const group = manager.createGroup('Friends', users);
        const expense = manager.createExpense(group.id, 'Dinner', 300, users[0].id, 'EQUAL', users.map((u) => ({ userId: u.id, amount: 0 })), users[0].id);
        expect(expense.amount).toBe(300);
        const balance1 = manager.getUserBalance(group.id, users[1].id);
        expect(balance1.owes).toBe(100);
    });
    it('should handle multiple expenses and calculate net balances', () => {
        const group = manager.createGroup('Friends', users);
        // Expense 1: user1 pays 300 for everyone equally
        manager.createExpense(group.id, 'Dinner', 300, users[0].id, 'EQUAL', users.map((u) => ({ userId: u.id, amount: 0 })), users[0].id);
        // Expense 2: user2 pays 150 for users 2 and 3
        manager.createExpense(group.id, 'Movie', 150, users[1].id, 'EQUAL', [users[1], users[2]].map((u) => ({ userId: u.id, amount: 0 })), users[0].id);
        const balance1 = manager.getUserBalance(group.id, users[0].id);
        expect(balance1.isOwedBy).toBeGreaterThan(0);
        const settlements = manager.getSettlementSuggestions(group.id);
        expect(settlements.length).toBeGreaterThan(0);
    });
});
//# sourceMappingURL=expense-manager.test.js.map