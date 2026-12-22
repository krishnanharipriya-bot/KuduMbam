import { SheetTransaction, Transaction, TransactionInput } from '../types/finance';
import {
  deleteLocalNote,
  hydrateNotes,
  setLocalNote,
} from './dataAdapter';
import { parseSpreadsheetId, stripNotesForSync } from './sheetsMapper';

export type SheetsErrorCode =
  | 'NOT_CONNECTED'
  | 'AUTH_REQUIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'NETWORK_ERROR';

export class SheetsServiceError extends Error {
  constructor(
    public readonly code: SheetsErrorCode,
    message: string,
    public readonly status?: number
  ) {
    super(message);
    this.name = 'SheetsServiceError';
  }
}

export interface GoogleSheetsClientOptions {
  /** Returns the short-lived Google OAuth access token from React/JS memory only. */
  getAccessToken: () => string | null;
  /** Returns the validated target Spreadsheet ID (non-secret identifier). */
  getSpreadsheetId: () => string;
  /** Base URL for the backend proxy endpoints (defaults to same-origin `/api/transactions`). */
  apiBasePath?: string;
}

/**
 * Prepared client adapter for the future live Google Sheets integration.
 *
 * IMPORTANT:
 * - Not activated during the preparation phase (`localDataService` remains active).
 * - Never stores OAuth tokens in localStorage or sessionStorage.
 * - Always strips local-only `notes` before sending any payload to `/api/transactions`.
 * - Offline changes remain strictly separate in local storage until the user retries.
 */
export function createGoogleSheetsClient(options: GoogleSheetsClientOptions) {
  const basePath = options.apiBasePath ?? '/api/transactions';

  async function request<T>(
    path: string,
    init: RequestInit = {}
  ): Promise<T> {
    const token = options.getAccessToken();
    if (!token) {
      throw new SheetsServiceError(
        'AUTH_REQUIRED',
        'Please sign in with Google before syncing with Google Sheets.',
        401
      );
    }

    const spreadsheetId = parseSpreadsheetId(options.getSpreadsheetId());
    if (!spreadsheetId) {
      throw new SheetsServiceError(
        'VALIDATION_ERROR',
        'Please enter a valid Google Spreadsheet ID or Google Sheets URL.',
        400
      );
    }

    let response: Response;
    try {
      response = await fetch(`${basePath}${path}`, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Spreadsheet-Id': spreadsheetId,
          ...(init.headers ?? {}),
        },
      });
    } catch {
      throw new SheetsServiceError(
        'NETWORK_ERROR',
        'Unable to reach the server. Local data remains unchanged in browser storage.'
      );
    }

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      const message =
        payload.error || 'Google Sheets request failed. Local data remains unchanged.';

      if (response.status === 401) {
        throw new SheetsServiceError('AUTH_REQUIRED', message, 401);
      }
      if (response.status === 403) {
        throw new SheetsServiceError('FORBIDDEN', message, 403);
      }
      if (response.status === 404) {
        throw new SheetsServiceError('NOT_FOUND', message, 404);
      }
      if (response.status === 503) {
        throw new SheetsServiceError('NOT_CONNECTED', message, 503);
      }
      throw new SheetsServiceError('VALIDATION_ERROR', message, response.status);
    }

    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  return {
    source: 'google-sheets' as const,

    async listTransactions(): Promise<Transaction[]> {
      const data = await request<{ transactions: SheetTransaction[] }>('', {
        method: 'GET',
      });
      // Re-attach local-only `notes` from browser storage after loading 8 synced fields.
      return hydrateNotes(data.transactions);
    },

    async createTransaction(input: TransactionInput & { id: string }): Promise<Transaction> {
      const payload: SheetTransaction = stripNotesForSync(input);
      const data = await request<{ transaction: SheetTransaction }>('', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (input.notes) {
        setLocalNote(data.transaction.id, input.notes);
      }
      return {
        ...data.transaction,
        notes: (input.notes ?? '').trim(),
      };
    },

    async updateTransaction(transaction: Transaction): Promise<Transaction> {
      const payload: SheetTransaction = stripNotesForSync(transaction);
      const data = await request<{ transaction: SheetTransaction }>(
        `/${encodeURIComponent(payload.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        }
      );
      setLocalNote(data.transaction.id, transaction.notes);
      return {
        ...data.transaction,
        notes: transaction.notes.trim(),
      };
    },

    async deleteTransaction(id: string): Promise<void> {
      await request<void>(`/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      deleteLocalNote(id);
    },
  };
}
