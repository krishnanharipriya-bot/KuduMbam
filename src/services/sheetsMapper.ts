import {
  PaymentMode,
  SheetTransaction,
  Transaction,
  TransactionCategory,
  TransactionType,
} from '../types/finance';

/**
 * Target Google Sheets configuration for the `Transactions` tab.
 * Exact 8-column order (A:H) — local-only `notes` is intentionally excluded.
 */
export const SHEETS_TAB_NAME = 'Transactions' as const;
export const SHEETS_READ_RANGE = `${SHEETS_TAB_NAME}!A2:H` as const;
export const SHEETS_APPEND_RANGE = `${SHEETS_TAB_NAME}!A:H` as const;

export const ALLOWED_PAYMENT_MODES: readonly PaymentMode[] = [
  'Bank',
  'UPI',
  'Cash',
  'Card',
] as const;

export const TRANSACTION_SHEET_COLUMNS = [
  'Transaction ID',
  'Date',
  'Member',
  'Transaction Type',
  'Category',
  'Description',
  'Amount',
  'Payment Mode',
] as const;

export type TransactionSheetRow = readonly [
  id: string,
  date: string,
  member: string,
  type: TransactionType,
  category: TransactionCategory,
  description: string,
  amount: number,
  paymentMode: PaymentMode,
];

const SPREADSHEET_ID_PATTERN = /^[a-zA-Z0-9_-]{20,128}$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Normalizes a Payment Mode string strictly to Bank, UPI, Cash, or Card.
 * Accepts legacy local `'Bank Transfer'` by migrating it to `'Bank'`.
 * Returns null if the value does not match an allowed payment mode.
 */
export function parsePaymentMode(
  raw: string | null | undefined,
  allowLegacyBankTransfer = false
): PaymentMode | null {
  const cleaned = String(raw ?? '').trim().toLowerCase();
  if (cleaned === 'bank') return 'Bank';
  if (allowLegacyBankTransfer && cleaned === 'bank transfer') return 'Bank';
  if (cleaned === 'upi') return 'UPI';
  if (cleaned === 'cash') return 'Cash';
  if (cleaned === 'card') return 'Card';
  return null;
}

/**
 * Extracts and validates a Google Spreadsheet ID from either a raw ID
 * or a https://docs.google.com/spreadsheets/d/<ID>/... URL.
 * Rejects malformed values, non-Google hosts, and unsafe URL schemes.
 */
export function parseSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (SPREADSHEET_ID_PATTERN.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'docs.google.com') {
      return null;
    }
    const match = parsed.pathname.match(/^\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,128})(?:\/|$)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/**
 * Produces a strict 8-field payload for Google Sheets sync.
 * Explicitly drops local-only `notes` and any extraneous properties.
 */
export function stripNotesForSync(
  transaction: Omit<Transaction, 'notes'> & { notes?: string }
): SheetTransaction {
  const paymentMode = parsePaymentMode(transaction.paymentMode, true);
  if (!paymentMode) {
    throw new Error(
      `Invalid payment mode "${String(transaction.paymentMode)}". Allowed values: Bank, UPI, Cash, Card.`
    );
  }

  return {
    id: String(transaction.id ?? '').trim(),
    date: String(transaction.date ?? '').trim(),
    member: String(transaction.member ?? '').trim(),
    type: transaction.type === 'income' ? 'income' : 'expense',
    category: transaction.category,
    description: String(transaction.description ?? '').trim(),
    amount: Math.round(Number(transaction.amount) || 0),
    paymentMode,
  };
}

/**
 * Serializes a Transaction to the exact 8-column Google Sheets row tuple (A:H).
 * Never includes local-only `notes`.
 */
export function toSheetRow(
  transaction: Omit<Transaction, 'notes'> & { notes?: string }
): TransactionSheetRow {
  const clean = stripNotesForSync(transaction);
  return [
    clean.id,
    clean.date,
    clean.member,
    clean.type,
    clean.category,
    clean.description,
    clean.amount,
    clean.paymentMode,
  ];
}

/**
 * Deserializes an 8-column Google Sheets row (A:H) into a strict SheetTransaction.
 * Returns null if required fields are missing, Amount is not positive, or Payment Mode
 * is not one of Bank, UPI, Cash, or Card.
 */
export function fromSheetRow(
  row: ReadonlyArray<string | number | null | undefined>
): SheetTransaction | null {
  if (row.length < 8) return null;

  const id = String(row[0] ?? '').trim();
  const date = String(row[1] ?? '').trim();
  const member = String(row[2] ?? '').trim();
  const rawType = String(row[3] ?? '').trim().toLowerCase();
  const category = String(row[4] ?? '').trim() as TransactionCategory;
  const description = String(row[5] ?? '').trim();
  const amount = Number(String(row[6] ?? '').replace(/,/g, '').trim());
  const paymentMode = parsePaymentMode(String(row[7] ?? ''), false);

  const type: TransactionType | null =
    rawType === 'income' || rawType === 'expense' ? rawType : null;

  if (
    !id ||
    !ISO_DATE_PATTERN.test(date) ||
    !member ||
    !type ||
    !category ||
    !description ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !paymentMode
  ) {
    return null;
  }

  return {
    id,
    date,
    member,
    type,
    category,
    description,
    amount: Math.round(amount),
    paymentMode,
  };
}
