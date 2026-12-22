export type TransactionType = 'income' | 'expense';

export type ExpenseCategory =
  | 'Rent'
  | 'Groceries'
  | 'Education'
  | 'Transport'
  | 'Utilities'
  | 'Shopping'
  | 'Other';

export type IncomeCategory = 'Salary' | 'Freelance' | 'Investment' | 'Other Income';

export type TransactionCategory = ExpenseCategory | IncomeCategory;

export type PaymentMode = 'Bank' | 'UPI' | 'Cash' | 'Card';

export interface Transaction {
  id: string; // Unique Transaction ID
  date: string; // YYYY-MM-DD
  type: TransactionType;
  amount: number; // INR (integer)
  category: TransactionCategory;
  description: string;
  member: string; // Family Member
  paymentMode: PaymentMode;
  notes: string; // Local-only note; never sent to Google Sheets
}

/**
 * Exact 8-field representation synchronized with the Google Sheets `Transactions` tab.
 * Deliberately excludes local-only `notes`.
 */
export interface SheetTransaction {
  id: string;
  date: string;
  member: string;
  type: TransactionType;
  category: TransactionCategory;
  description: string;
  amount: number;
  paymentMode: PaymentMode;
}

export type NotesByTransactionId = Record<string, string>;

export type DataSourceStatus =
  | 'local-only'
  | 'sheets-not-connected'
  | 'sheets-connected'
  | 'sheets-auth-required'
  | 'sheets-error';

export type TransactionInput = Omit<Transaction, 'id' | 'notes'> & {
  notes?: string;
};

export interface BudgetItem {
  category: ExpenseCategory;
  budget: number; // INR monthly budget
}

export interface FamilyMember {
  id: string;
  name: string;
  role: string;
  initials: string;
  primaryResponsibility: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface FinanceSummary {
  totalIncome: number;
  totalExpenses: number;
  remainingBalance: number;
  savingsRate: number;
  totalBudget: number;
  budgetUtilization: number;
}

export interface CategoryBreakdown {
  category: ExpenseCategory;
  amount: number;
  budget: number;
  variance: number;
  percentageOfExpenses: number;
  utilization: number;
  transactionCount: number;
  color: string;
  status: 'On track' | 'Near limit' | 'Over budget';
}

export type AppSection =
  | 'dashboard'
  | 'transactions'
  | 'budget'
  | 'analysis'
  | 'assistant'
  | 'family';
