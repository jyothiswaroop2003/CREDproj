/**
 * ExpenseManager Service
 * 
 * Main orchestration layer that:
 * - Manages groups and users
 * - Handles expense creation and processing
 * - Coordinates between other services
 * - Provides high-level API for the application
 */

import { User, Group, Expense, ExpenseSplit, UserBalance, SettlementSuggestion } from '../models/types';
import { ExpenseSplitter } from './ExpenseSplitter';
import { BalanceTracker } from './BalanceTracker';
import { SettlementEngine } from './SettlementEngine';

// Simple UUID generator
const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
const uuidv4 = generateId;

export class ExpenseManager {
  private groups: Map<string, Group> = new Map();
  private expenses: Map<string, Expense[]> = new Map();
  private users: Map<string, User> = new Map();

  private splitter: ExpenseSplitter;
  private balanceTracker: BalanceTracker;
  private settlementEngine: SettlementEngine;

  constructor() {
    this.splitter = new ExpenseSplitter();
    this.balanceTracker = new BalanceTracker();
    this.settlementEngine = new SettlementEngine();
  }

  /**
   * Creates a new user
   */
  createUser(name: string, email: string): User {
    const user: User = {
      id: uuidv4(),
      name,
      email,
    };
    this.users.set(user.id, user);
    return user;
  }

  /**
   * Gets a user by ID
   */
  getUser(userId: string): User | undefined {
    return this.users.get(userId);
  }

  /**
   * Creates a new group with initial members
   */
  createGroup(name: string, members: User[], description?: string): Group {
    const group: Group = {
      id: uuidv4(),
      name,
      members,
      createdAt: new Date(),
      description,
    };
    this.groups.set(group.id, group);
    this.expenses.set(group.id, []);

    // Initialize balance tracking
    this.balanceTracker.initializeGroup(group.id, members.map((m) => m.id));

    return group;
  }

  /**
   * Gets a group by ID
   */
  getGroup(groupId: string): Group | undefined {
    return this.groups.get(groupId);
  }

  /**
   * Adds a user to an existing group
   */
  addUserToGroup(groupId: string, user: User): void {
    const group = this.groups.get(groupId);
    if (!group) {
      throw new Error(`Group ${groupId} not found`);
    }

    if (!group.members.find((m) => m.id === user.id)) {
      group.members.push(user);
    }
  }

  /**
   * Creates and records an expense with splits
   * 
   * @param groupId - The group this expense belongs to
   * @param description - What the expense is for
   * @param amount - Total expense amount
   * @param paidBy - User ID who paid
   * @param splitType - Type of split (EQUAL, EXACT, PERCENTAGE)
   * @param splits - Array of {userId, amount} for split calculation
   * @param createdBy - User ID who created the expense
   * 
   * @example
   * // Equal split among 3 people
   * createExpense(groupId, 'Dinner', 30, paidById, 'EQUAL', 
   *   [{userId: user1Id, amount: 0}, {userId: user2Id, amount: 0}, {userId: user3Id, amount: 0}],
   *   createdById)
   * 
   * @example
   * // Exact amounts
   * createExpense(groupId, 'Dinner', 30, paidById, 'EXACT',
   *   [{userId: user1Id, amount: 10}, {userId: user2Id, amount: 15}, {userId: user3Id, amount: 5}],
   *   createdById)
   * 
   * @example
   * // Percentage split
   * createExpense(groupId, 'Dinner', 30, paidById, 'PERCENTAGE',
   *   [{userId: user1Id, amount: 40}, {userId: user2Id, amount: 40}, {userId: user3Id, amount: 20}],
   *   createdById)
   */
  createExpense(
    groupId: string,
    description: string,
    amount: number,
    paidBy: string,
    splitType: string,
    splits: ExpenseSplit[],
    createdBy: string
  ): Expense {
    const group = this.groups.get(groupId);
    if (!group) {
      throw new Error(`Group ${groupId} not found`);
    }

    const expense: Expense = {
      id: uuidv4(),
      groupId,
      description,
      amount,
      paidBy,
      splitType: splitType as any,
      splits,
      createdAt: new Date(),
      createdBy,
    };

    // Calculate how much each person owes
    const splitMap = this.splitter.calculateSplit(expense);
    const roundedSplits = this.splitter.roundSplits(splitMap);

    // Update balances
    roundedSplits.forEach((owedAmount, userId) => {
      if (userId !== paidBy && owedAmount > 0) {
        // userId owes paidBy the amount
        this.balanceTracker.addBalance(groupId, userId, paidBy, owedAmount);
      }
    });

    // Record the expense
    this.expenses.get(groupId)!.push(expense);

    return expense;
  }

  /**
   * Gets all expenses for a group
   */
  getGroupExpenses(groupId: string): Expense[] {
    return this.expenses.get(groupId) || [];
  }

  /**
   * Gets balance summary for a user in a group
   */
  getUserBalance(groupId: string, userId: string): UserBalance {
    return this.balanceTracker.getUserBalance(groupId, userId);
  }

  /**
   * Gets balance summary for all users in a group
   */
  getGroupBalances(groupId: string): Map<string, UserBalance> {
    const group = this.groups.get(groupId);
    if (!group) {
      throw new Error(`Group ${groupId} not found`);
    }

    return this.balanceTracker.getGroupBalances(groupId, group.members.map((m) => m.id));
  }

  /**
   * Gets settlement suggestions to minimize payment transactions
   */
  getSettlementSuggestions(groupId: string): SettlementSuggestion[] {
    // Get all user IDs in the group
    const group = this.groups.get(groupId);
    if (!group) {
      throw new Error(`Group ${groupId} not found`);
    }

    // Build complete balance map for all users
    const completeBalances = new Map<string, Map<string, number>>();
    group.members.forEach((member) => {
      completeBalances.set(member.id, this.balanceTracker.getUserGroupBalances(groupId, member.id));
    });

    return this.settlementEngine.generateSettlements(completeBalances);
  }

  /**
   * Settles a payment between two users in a group
   */
  settlePayment(groupId: string, fromUserId: string, toUserId: string, amount: number): void {
    const group = this.groups.get(groupId);
    if (!group) {
      throw new Error(`Group ${groupId} not found`);
    }

    this.balanceTracker.settleBalance(groupId, fromUserId, toUserId, amount);
  }

  /**
   * Gets detailed balance information between specific users
   */
  getBalance(groupId: string, userId1: string, userId2: string): number {
    return this.balanceTracker.getBalance(groupId, userId1, userId2);
  }

  /**
   * Resets all data (useful for testing)
   */
  reset(): void {
    this.groups.clear();
    this.expenses.clear();
    this.users.clear();
    this.balanceTracker.reset();
  }
}
