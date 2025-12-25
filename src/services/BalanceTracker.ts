/**
 * BalanceTracker Service
 * 
 * Maintains and tracks user balances in a group:
 * - Records who owes whom
 * - Provides balance snapshots for users
 * - Handles settlement of dues
 */

import { UserBalance } from '../models/types';

export class BalanceTracker {
  // Map: groupId -> Map: userId -> Map: otherUserId -> amount owed
  // Positive amount = user owes to otherUser
  // Negative amount = otherUser owes to user
  private balances: Map<string, Map<string, Map<string, number>>> = new Map();

  /**
   * Initializes balance tracking for a group
   */
  initializeGroup(groupId: string, userIds: string[]): void {
    if (!this.balances.has(groupId)) {
      const groupBalances = new Map<string, Map<string, number>>();
      userIds.forEach((userId) => {
        groupBalances.set(userId, new Map<string, number>());
      });
      this.balances.set(groupId, groupBalances);
    }
  }

  /**
   * Records that a user owes an amount to another user
   * Positive amount: user owes
   * Negative amount: user is owed by
   */
  addBalance(groupId: string, userId: string, otherUserId: string, amount: number): void {
    if (!this.balances.has(groupId)) {
      this.initializeGroup(groupId, [userId, otherUserId]);
    }

    const groupBalances = this.balances.get(groupId)!;

    // Ensure both users exist in the balance map
    if (!groupBalances.has(userId)) {
      groupBalances.set(userId, new Map<string, number>());
    }
    if (!groupBalances.has(otherUserId)) {
      groupBalances.set(otherUserId, new Map<string, number>());
    }

    // Update balance from userId's perspective
    const currentBalance = groupBalances.get(userId)?.get(otherUserId) || 0;
    groupBalances.get(userId)!.set(otherUserId, currentBalance + amount);

    // Update balance from otherUserId's perspective (inverse)
    const otherCurrentBalance = groupBalances.get(otherUserId)?.get(userId) || 0;
    groupBalances.get(otherUserId)!.set(userId, otherCurrentBalance - amount);
  }

  /**
   * Settles a transaction between two users
   */
  settleBalance(groupId: string, fromUserId: string, toUserId: string, amount: number): void {
    // When userId pays toUserId, the debt decreases
    this.addBalance(groupId, fromUserId, toUserId, -amount);
  }

  /**
   * Gets the balance between two specific users
   * Positive = first user owes second user
   * Negative = second user owes first user
   */
  getBalance(groupId: string, userId: string, otherUserId: string): number {
    if (!this.balances.has(groupId)) {
      return 0;
    }

    const groupBalances = this.balances.get(groupId)!;
    if (!groupBalances.has(userId)) {
      return 0;
    }

    return groupBalances.get(userId)?.get(otherUserId) || 0;
  }

  /**
   * Gets all balances for a user in a specific group
   */
  getUserGroupBalances(groupId: string, userId: string): Map<string, number> {
    if (!this.balances.has(groupId)) {
      return new Map();
    }

    const groupBalances = this.balances.get(groupId)!;
    return groupBalances.get(userId) || new Map();
  }

  /**
   * Gets comprehensive balance summary for a user
   */
  getUserBalance(groupId: string, userId: string): UserBalance {
    const balances = this.getUserGroupBalances(groupId, userId);
    let owes = 0;
    let isOwedBy = 0;

    balances.forEach((amount) => {
      if (amount > 0) {
        owes += amount;
      } else {
        isOwedBy -= amount;
      }
    });

    return {
      userId,
      owes,
      isOwedBy,
      balances: Object.fromEntries(balances),
    };
  }

  /**
   * Gets balances for all users in a group
   */
  getGroupBalances(groupId: string, userIds: string[]): Map<string, UserBalance> {
    const result = new Map<string, UserBalance>();
    userIds.forEach((userId) => {
      result.set(userId, this.getUserBalance(groupId, userId));
    });
    return result;
  }

  /**
   * Clears all balance data (for testing/reset purposes)
   */
  reset(): void {
    this.balances.clear();
  }
}
