import {
  CATEGORY_COLORS,
  EXPENSE_CATEGORIES,
  SAMPLE_BUDGETS,
  SAMPLE_TRANSACTIONS,
} from '../data/sampleData';
import {
  BudgetItem,
  CategoryBreakdown,
  ExpenseCategory,
  FinanceSummary,
  NotesByTransactionId,
  SheetTransaction,
  Transaction,
  TransactionInput,
} from '../types/finance';
import {
  parseSpreadsheetId,
  stripNotesForSync,
  toSheetRow,
  TRANSACTION_SHEET_COLUMNS,
} from './sheetsMapper';
import {
  createTransactionRecord,
  FinanceDataService,
  normalizeTransaction,
  normalizeTransactions,
} from './transactionService';

const STORAGE_KEYS = {
  transactions: 'kudumbam_transactions_v2',
  budgets: 'kudumbam_budgets_v2',
  notes: 'kudumbam_notes_v1',
  spreadsheetId: 'kudumbam_spreadsheet_id_v1',
};

const LEGACY_KEYS = ['kudumbam_transactions_v1', 'kudumbam_budgets_v1'];

function clearLegacyKeys(): void {
  try {
    LEGACY_KEYS.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

/**
 * Local-only sidecar storage for transaction `notes`, keyed by Transaction ID.
 * Guarantees notes survive reloads while staying strictly out of Google Sheets payloads.
 */
export function loadLocalNotes(): NotesByTransactionId {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.notes);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: NotesByTransactionId = {};
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'string' && value.trim()) {
        clean[id] = value.trim();
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveLocalNotes(notes: NotesByTransactionId): void {
  try {
    localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
  } catch {
    // Ignore storage quota errors in restricted iframe contexts
  }
}

export function setLocalNote(id: string, note: string): void {
  const current = loadLocalNotes();
  const trimmed = note.trim();
  if (trimmed) {
    current[id] = trimmed;
  } else {
    delete current[id];
  }
  saveLocalNotes(current);
}

export function deleteLocalNote(id: string): void {
  const current = loadLocalNotes();
  if (id in current) {
    delete current[id];
    saveLocalNotes(current);
  }
}

export function hydrateNotes(
  records: ReadonlyArray<SheetTransaction | Transaction>,
  notesMap: NotesByTransactionId = loadLocalNotes()
): Transaction[] {
  return records.map((record) => ({
    ...record,
    notes: notesMap[record.id] ?? ('notes' in record ? record.notes : '') ?? '',
  }));
}

/**
 * Non-secret user preference storing only the validated Google Spreadsheet ID.
 * Never stores OAuth tokens, API keys, or credentials.
 */
export function loadConfiguredSpreadsheetId(): string {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.spreadsheetId) ?? '';
    return parseSpreadsheetId(raw) ?? '';
  } catch {
    return '';
  }
}

export function saveConfiguredSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) {
    try {
      localStorage.removeItem(STORAGE_KEYS.spreadsheetId);
    } catch {
      // Ignore storage access errors
    }
    return '';
  }
  const parsed = parseSpreadsheetId(trimmed);
  if (!parsed) return null;
  try {
    localStorage.setItem(STORAGE_KEYS.spreadsheetId, parsed);
  } catch {
    // Ignore storage access errors
  }
  return parsed;
}

/**
 * Storage adapter interface kept for backwards compatibility with existing imports.
 */
export interface FinanceDataAdapter {
  loadTransactions(): Transaction[];
  saveTransactions(transactions: Transaction[]): void;
  loadBudgets(): BudgetItem[];
  saveBudgets(budgets: BudgetItem[]): void;
  resetToSample(): { transactions: Transaction[]; budgets: BudgetItem[] };
}

export const localFinanceAdapter: FinanceDataAdapter = {
  loadTransactions(): Transaction[] {
    clearLegacyKeys();
    const notesMap = loadLocalNotes();
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.transactions);
      if (!raw) {
        const seeded = normalizeTransactions(SAMPLE_TRANSACTIONS);
        const seededNotes: NotesByTransactionId = {};
        seeded.forEach((t) => {
          if (t.notes) seededNotes[t.id] = t.notes;
        });
        saveLocalNotes(seededNotes);
        return seeded;
      }
      const parsed = JSON.parse(raw) as Transaction[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return hydrateNotes(normalizeTransactions(SAMPLE_TRANSACTIONS), notesMap);
      }
      const normalized = normalizeTransactions(parsed);
      return normalized.map((t) => ({
        ...t,
        notes: t.notes || notesMap[t.id] || '',
      }));
    } catch {
      return normalizeTransactions(SAMPLE_TRANSACTIONS);
    }
  },
  saveTransactions(transactions: Transaction[]): void {
    try {
      const normalized = normalizeTransactions(transactions);
      // Persist only the 8 synced fields in the transactions list
      // and keep `notes` strictly inside the local-only sidecar map.
      const stripped: SheetTransaction[] = normalized.map((t) => stripNotesForSync(t));
      const notesMap: NotesByTransactionId = {};
      normalized.forEach((t) => {
        if (t.notes) notesMap[t.id] = t.notes;
      });
      localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(stripped));
      saveLocalNotes(notesMap);
    } catch {
      // Ignore storage quota errors in restricted iframe contexts
    }
  },
  loadBudgets(): BudgetItem[] {
    clearLegacyKeys();
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.budgets);
      if (!raw) return [...SAMPLE_BUDGETS];
      const parsed = JSON.parse(raw) as BudgetItem[];
      return Array.isArray(parsed) && parsed.length === EXPENSE_CATEGORIES.length
        ? parsed
        : [...SAMPLE_BUDGETS];
    } catch {
      return [...SAMPLE_BUDGETS];
    }
  },
  saveBudgets(budgets: BudgetItem[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.budgets, JSON.stringify(budgets));
    } catch {
      // Ignore storage quota errors in restricted iframe contexts
    }
  },
  resetToSample() {
    const transactions = normalizeTransactions(SAMPLE_TRANSACTIONS);
    const budgets = [...SAMPLE_BUDGETS];
    this.saveTransactions(transactions);
    this.saveBudgets(budgets);
    return { transactions, budgets };
  },
};

/**
 * Default localStorage-backed implementation of FinanceDataService.
 * Remains the active offline fallback; offline edits stay strictly local
 * until the user explicitly reconnects or retries Google Sheets sync.
 */
export const localDataService: FinanceDataService = {
  source: 'local-storage',
  listTransactions(): Transaction[] {
    return localFinanceAdapter.loadTransactions();
  },
  createTransaction(input: TransactionInput): Transaction {
    const current = localFinanceAdapter.loadTransactions();
    const record = createTransactionRecord(input, current);
    localFinanceAdapter.saveTransactions([record, ...current]);
    return record;
  },
  updateTransaction(transaction: Transaction): Transaction {
    const current = localFinanceAdapter.loadTransactions();
    const normalized = normalizeTransaction(transaction);
    const next = current.map((item) =>
      item.id === normalized.id ? normalized : item
    );
    localFinanceAdapter.saveTransactions(next);
    return normalized;
  },
  deleteTransaction(id: string): void {
    const current = localFinanceAdapter.loadTransactions();
    localFinanceAdapter.saveTransactions(current.filter((item) => item.id !== id));
    deleteLocalNote(id);
  },
  listBudgets(): BudgetItem[] {
    return localFinanceAdapter.loadBudgets();
  },
  saveBudgets(budgets: BudgetItem[]): void {
    localFinanceAdapter.saveBudgets(budgets);
  },
  resetSampleData(): { transactions: Transaction[]; budgets: BudgetItem[] } {
    return localFinanceAdapter.resetToSample();
  },
};

/** Active data service used by the app (stays local-storage during preparation phase). */
export const financeDataService: FinanceDataService = localDataService;

export function computeFinanceSummary(
  transactions: Transaction[],
  budgets: BudgetItem[]
): FinanceSummary {
  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpenses = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const remainingBalance = totalIncome - totalExpenses;
  const savingsRate =
    totalIncome > 0 ? Math.round((remainingBalance / totalIncome) * 1000) / 10 : 0;

  const totalBudget = budgets.reduce((sum, b) => sum + b.budget, 0);
  const budgetUtilization =
    totalBudget > 0 ? Math.round((totalExpenses / totalBudget) * 100) : 0;

  return {
    totalIncome,
    totalExpenses,
    remainingBalance,
    savingsRate,
    totalBudget,
    budgetUtilization,
  };
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  budgets: BudgetItem[]
): CategoryBreakdown[] {
  const expenseTxns = transactions.filter((t) => t.type === 'expense');
  const totalExpenses = expenseTxns.reduce((sum, t) => sum + t.amount, 0);

  const budgetMap = new Map<ExpenseCategory, number>();
  budgets.forEach((b) => budgetMap.set(b.category, b.budget));

  return EXPENSE_CATEGORIES.map((category) => {
    const catTxns = expenseTxns.filter((t) => t.category === category);
    const amount = catTxns.reduce((sum, t) => sum + t.amount, 0);
    const budget = budgetMap.get(category) ?? 0;
    const variance = budget - amount;
    const percentageOfExpenses =
      totalExpenses > 0 ? Math.round((amount / totalExpenses) * 1000) / 10 : 0;
    const utilization = budget > 0 ? Math.round((amount / budget) * 100) : amount > 0 ? 100 : 0;

    let status: CategoryBreakdown['status'] = 'On track';
    if (amount > budget) {
      status = 'Over budget';
    } else if (utilization >= 90) {
      status = 'Near limit';
    }

    return {
      category,
      amount,
      budget,
      variance,
      percentageOfExpenses,
      utilization,
      transactionCount: catTxns.length,
      color: CATEGORY_COLORS[category],
      status,
    };
  });
}

function escapeCSVCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports transactions using the EXACT 8 Google Sheets `Transactions` tab columns:
 * Transaction ID, Date, Member, Transaction Type, Category, Description, Amount, Payment Mode.
 * Local-only `notes` is never exported.
 */
export function exportTransactionsCSV(transactions: Transaction[]): void {
  const headers = [...TRANSACTION_SHEET_COLUMNS];
  const rows = transactions.map((t) =>
    toSheetRow(t).map((cell) => escapeCSVCell(cell))
  );

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'kudumbam-transactions.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
