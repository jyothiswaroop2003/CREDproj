/**
 * SettlementEngine Service
 * 
 * Optimizes the settlement process by:
 * - Converting complex pairwise debts into minimal payment transactions
 * - Using a greedy algorithm to pair debtors with creditors
 * - Minimizing the number of transactions needed
 * 
 * Algorithm: Greedy Settlement
 * 1. Calculate net balance for each user (how much they owe total vs are owed)
 * 2. Separate users into debtors and creditors
 * 3. Match largest debtor with largest creditor
 * 4. Process until all debts are settled
 */

import { SettlementSuggestion } from '../models/types';

interface UserNet {
  userId: string;
  net: number; // Negative = owes, Positive = is owed
}

export class SettlementEngine {
  /**
   * Calculates the net balance for each user in a group
   * Net balance = isOwedBy - owes (what others owe them minus what they owe)
   */
  private calculateNetBalances(balances: Map<string, Map<string, number>>): UserNet[] {
    const netBalances: UserNet[] = [];

    balances.forEach((userBalances, userId) => {
      let net = 0;
      userBalances.forEach((amount) => {
        net -= amount; // Negative amount in map = owed by this user, positive = owes
      });
      
      if (Math.abs(net) > 0.01) { // Only include if there's a meaningful balance
        netBalances.push({ userId, net });
      }
    });

    return netBalances;
  }

  /**
   * Generates optimal settlement suggestions using greedy algorithm
   * 
   * @param balances Map of userId -> Map of otherUserId -> amount owed
   * @returns Array of settlement suggestions (who should pay whom)
   */
  generateSettlements(balances: Map<string, Map<string, number>>): SettlementSuggestion[] {
    const netBalances = this.calculateNetBalances(balances);
    
    if (netBalances.length === 0) {
      return [];
    }

    // Separate into debtors (negative net) and creditors (positive net)
    const debtors = netBalances
      .filter((u) => u.net < 0)
      .sort((a, b) => a.net - b.net); // Most indebted first

    const creditors = netBalances
      .filter((u) => u.net > 0)
      .sort((a, b) => b.net - a.net); // Most owed first

    const settlements: SettlementSuggestion[] = [];

    // Greedy matching: match largest debtor with largest creditor
    let debtorIdx = 0;
    let creditorIdx = 0;

    while (debtorIdx < debtors.length && creditorIdx < creditors.length) {
      const debtor = debtors[debtorIdx];
      const creditor = creditors[creditorIdx];

      // Amount to settle: minimum of debt and credit
      const settlementAmount = Math.min(Math.abs(debtor.net), creditor.net);

      settlements.push({
        from: debtor.userId,
        to: creditor.userId,
        amount: Math.round(settlementAmount * 100) / 100,
      });

      // Update remaining balances
      debtor.net += settlementAmount;
      creditor.net -= settlementAmount;

      // Move to next debtor/creditor if current is settled
      if (Math.abs(debtor.net) < 0.01) {
        debtorIdx++;
      }
      if (Math.abs(creditor.net) < 0.01) {
        creditorIdx++;
      }
    }

    return settlements;
  }

  /**
   * Simplifies existing balances by netting off circular debts
   * Example: A owes B $10, B owes C $10, C owes A $10 -> all settle to zero
   */
  simplifyBalances(balances: Map<string, Map<string, number>>): Map<string, Map<string, number>> {
    const simplified = new Map<string, Map<string, number>>();

    // Copy structure
    balances.forEach((userBalances, userId) => {
      simplified.set(userId, new Map(userBalances));
    });

    // For each pair of users, net their mutual debts
    const userIds = Array.from(balances.keys());

    for (let i = 0; i < userIds.length; i++) {
      for (let j = i + 1; j < userIds.length; j++) {
        const userId1 = userIds[i];
        const userId2 = userIds[j];

        const balance1To2 = simplified.get(userId1)?.get(userId2) || 0;
        const balance2To1 = simplified.get(userId2)?.get(userId1) || 0;

        // Net the balances
        if (balance1To2 > balance2To1) {
          simplified.get(userId1)!.set(userId2, balance1To2 - balance2To1);
          simplified.get(userId2)!.set(userId1, 0);
        } else {
          simplified.get(userId2)!.set(userId1, balance2To1 - balance1To2);
          simplified.get(userId1)!.set(userId2, 0);
        }
      }
    }

    return simplified;
  }
}
