/**
 * Core type definitions for the Expense Sharing Application
 */

export type SplitType = 'EQUAL' | 'EXACT' | 'PERCENTAGE';

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Group {
  id: string;
  name: string;
  members: User[];
  createdAt: Date;
  description?: string;
}

export enum SplitCategory {
  EQUAL = 'EQUAL',
  EXACT = 'EXACT',
  PERCENTAGE = 'PERCENTAGE'
}

export interface ExpenseSplit {
  userId: string;
  amount: number; // For EXACT split, this is the exact amount. For PERCENTAGE, this is the percentage value
}

export interface Expense {
  id: string;
  groupId: string;
  description: string;
  amount: number;
  paidBy: string; // User ID who paid the expense
  splitType: SplitType;
  splits: ExpenseSplit[]; // Who splits and their split values
  createdAt: Date;
  createdBy: string; // User ID who created the expense
}

export interface Transaction {
  id: string;
  fromUserId: string; // Who owes
  toUserId: string; // Who is owed to
  amount: number;
  groupId?: string;
  settledAt?: Date;
}

export interface UserBalance {
  userId: string;
  owes: number; // How much this user owes in total
  isOwedBy: number; // How much others owe this user
  balances: Record<string, number>; // Balance with each user (positive = owed by, negative = owes to)
}

export interface SettlementSuggestion {
  from: string; // User ID
  to: string; // User ID
  amount: number;
}
