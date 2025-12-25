/**
 * ExpenseSplitter Service
 * 
 * Handles the logic of splitting expenses based on split type:
 * - EQUAL: Split amount equally among all participants
 * - EXACT: Split by exact amount specified for each user
 * - PERCENTAGE: Split by percentage specified for each user
 */

import { Expense, ExpenseSplit, SplitType } from '../models/types';

export class ExpenseSplitter {
  /**
   * Validates split amounts against the total expense amount
   * Ensures mathematical consistency
   */
  private validateSplit(amount: number, splits: ExpenseSplit[], splitType: SplitType): void {
    if (splitType === 'EQUAL') {
      // For equal split, just ensure we have participants
      if (splits.length === 0) {
        throw new Error('At least one participant required for equal split');
      }
    } else if (splitType === 'EXACT') {
      const totalSplit = splits.reduce((sum, split) => sum + split.amount, 0);
      // Allow for small floating point errors (within 0.01)
      if (Math.abs(totalSplit - amount) > 0.01) {
        throw new Error(`Exact split amounts (${totalSplit}) don't match expense amount (${amount})`);
      }
    } else if (splitType === 'PERCENTAGE') {
      const totalPercentage = splits.reduce((sum, split) => sum + split.amount, 0);
      // Allow for small floating point errors (within 0.1%)
      if (Math.abs(totalPercentage - 100) > 0.1) {
        throw new Error(`Percentage split (${totalPercentage}%) must equal 100%`);
      }
    }
  }

  /**
   * Calculates how much each participant owes based on split type
   */
  calculateSplit(expense: Expense): Map<string, number> {
    this.validateSplit(expense.amount, expense.splits, expense.splitType);

    const splitMap = new Map<string, number>();

    if (expense.splitType === 'EQUAL') {
      const amountPerPerson = expense.amount / expense.splits.length;
      expense.splits.forEach((split) => {
        splitMap.set(split.userId, amountPerPerson);
      });
    } else if (expense.splitType === 'EXACT') {
      expense.splits.forEach((split) => {
        splitMap.set(split.userId, split.amount);
      });
    } else if (expense.splitType === 'PERCENTAGE') {
      expense.splits.forEach((split) => {
        const amount = (split.amount / 100) * expense.amount;
        splitMap.set(split.userId, amount);
      });
    }

    return splitMap;
  }

  /**
   * Rounds all split amounts to 2 decimal places
   */
  roundSplits(splitMap: Map<string, number>): Map<string, number> {
    const rounded = new Map<string, number>();
    splitMap.forEach((amount, userId) => {
      rounded.set(userId, Math.round(amount * 100) / 100);
    });
    return rounded;
  }
}
