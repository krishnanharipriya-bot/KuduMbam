import {
  BudgetItem,
  Transaction,
  TransactionInput,
} from '../types/finance';
import {
  ALLOWED_PAYMENT_MODES,
  fromSheetRow,
  parsePaymentMode,
  SHEETS_APPEND_RANGE,
  SHEETS_READ_RANGE,
  SHEETS_TAB_NAME,
  toSheetRow,
  TRANSACTION_SHEET_COLUMNS,
  TransactionSheetRow,
} from './sheetsMapper';

export {
  ALLOWED_PAYMENT_MODES,
  SHEETS_APPEND_RANGE,
  SHEETS_READ_RANGE,
  SHEETS_TAB_NAME,
  TRANSACTION_SHEET_COLUMNS,
};
export type { TransactionSheetRow };

/**
 * Contract for future Google Sheets API integration or backend persistence.
 * Implement this interface without credentials in the client; route API calls
 * through the Express proxy with verified Google OAuth Bearer tokens.
 */
export interface FinanceDataService {
  readonly source: 'local-storage' | 'google-sheets';
  listTransactions(): Transaction[];
  createTransaction(input: TransactionInput): Transaction;
  updateTransaction(transaction: Transaction): Transaction;
  deleteTransaction(id: string): void;
  listBudgets(): BudgetItem[];
  saveBudgets(budgets: BudgetItem[]): void;
  resetSampleData(): { transactions: Transaction[]; budgets: BudgetItem[] };
}

/**
 * Generates a collision-resistant unique Transaction ID.
 * Checks against existingIds whenever provided to guarantee uniqueness.
 */
export function generateTransactionId(existingIds?: ReadonlySet<string>): string {
  const createCandidate = (): string => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `txn-${crypto.randomUUID().slice(0, 8)}`;
    }
    const ts = Date.now().toString(36);
    const rand = Math.random().toString(36).slice(2, 7);
    return `txn-${ts}-${rand}`;
  };

  let candidate = createCandidate();
  while (existingIds && existingIds.has(candidate)) {
    candidate = createCandidate();
  }
  return candidate;
}

/**
 * Normalizes a transaction record so all fields are consistently typed.
 * Migrates any legacy local `'Bank Transfer'` values to `'Bank'`.
 */
export function normalizeTransaction(
  raw: Omit<Transaction, 'notes'> & { notes?: string; paymentMode?: string },
  existingIds?: Set<string>
): Transaction {
  let id = (raw.id ?? '').trim();
  if (!id || (existingIds && existingIds.has(id))) {
    id = generateTransactionId(existingIds);
  }
  if (existingIds) {
    existingIds.add(id);
  }

  const paymentMode = parsePaymentMode(raw.paymentMode, true) ?? 'UPI';

  return {
    id,
    date: (raw.date ?? '').trim(),
    type: raw.type === 'income' ? 'income' : 'expense',
    amount: Math.round(Number(raw.amount) || 0),
    category: raw.category,
    description: (raw.description ?? '').trim(),
    member: (raw.member ?? '').trim(),
    paymentMode,
    notes: (raw.notes ?? '').trim(),
  };
}

/**
 * Normalizes an entire transaction array while guaranteeing every ID is unique.
 */
export function normalizeTransactions(
  items: ReadonlyArray<Omit<Transaction, 'notes'> & { notes?: string; paymentMode?: string }>
): Transaction[] {
  const seenIds = new Set<string>();
  return items.map((item) => normalizeTransaction(item, seenIds));
}

/**
 * Builds a complete, normalized Transaction record with a unique ID.
 */
export function createTransactionRecord(
  input: TransactionInput,
  existingTransactions: ReadonlyArray<Transaction>
): Transaction {
  const existingIds = new Set(existingTransactions.map((t) => t.id));
  return normalizeTransaction(
    {
      ...input,
      id: generateTransactionId(existingIds),
      notes: input.notes ?? '',
    },
    existingIds
  );
}

/**
 * Maps a Transaction into the exact 8-column Google Sheets `Transactions` row tuple.
 * Never includes local-only `notes`.
 */
export function transactionToSheetRow(transaction: Transaction): TransactionSheetRow {
  return toSheetRow(transaction);
}

/**
 * Maps an 8-column Google Sheets `Transactions` row back into a Transaction record
 * with an empty local-only `notes` string (hydrated from local sidecar separately).
 */
export function sheetRowToTransaction(
  row: ReadonlyArray<string | number | null | undefined>
): Transaction | null {
  const parsed = fromSheetRow(row);
  if (!parsed) return null;
  return {
    ...parsed,
    notes: '',
  };
}
