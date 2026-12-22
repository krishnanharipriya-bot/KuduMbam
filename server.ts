import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  fromSheetRow,
  parsePaymentMode,
  parseSpreadsheetId,
  SHEETS_TAB_NAME,
  stripNotesForSync,
} from './src/services/sheetsMapper.ts';
import type { SheetTransaction, TransactionCategory } from './src/types/finance.ts';

const REQUIRED_SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TRANSACTION_ID_PATTERN = /^[a-zA-Z0-9_-]{1,100}$/;
const GOOGLE_API_TIMEOUT_MS = 8000;

/**
 * Preparation-phase gate: live Google Sheets syncing stays explicitly OFF
 * until OAuth setup is approved and enabled by the user.
 * No API keys, OAuth secrets, or private keys are stored in this file.
 */
const LIVE_SHEETS_SYNC_ENABLED = false;

export interface VerifiedTokenInfo {
  sub?: string;
  email?: string;
  aud?: string;
  azp?: string;
  scope: string;
  expiresIn: number;
}

export interface AuthenticatedRequest extends Request {
  accessToken?: string;
  verifiedToken?: VerifiedTokenInfo;
  spreadsheetId?: string;
}

/**
 * Extracts a Bearer token string from the Authorization header.
 * Note: extraction alone is NOT authentication — the token must be verified with Google.
 */
export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader || typeof authHeader !== 'string') return null;
  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || !parts[1]) {
    return null;
  }
  return parts[1];
}

/**
 * Validates a Transaction ID format for POST, PUT, and DELETE routes.
 */
export function validateTransactionId(
  rawId: unknown
): { ok: true; value: string } | { ok: false; error: string } {
  const id = typeof rawId === 'string' ? rawId.trim() : String(rawId ?? '').trim();
  if (!id || !TRANSACTION_ID_PATTERN.test(id)) {
    return {
      ok: false,
      error:
        'Transaction ID must be 1–100 characters containing only letters, numbers, hyphens, or underscores.',
    };
  }
  return { ok: true, value: id };
}

function isTimeoutError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return err.name === 'TimeoutError' || err.name === 'AbortError';
}

function createTimeoutSignal(timeoutMs: number = GOOGLE_API_TIMEOUT_MS): AbortSignal {
  return AbortSignal.timeout(timeoutMs);
}

/**
 * Verifies a Google OAuth access token directly with Google's tokeninfo endpoint.
 * Rejects invalid, expired, missing-scope, or wrong-audience tokens — and fails
 * securely if GOOGLE_OAUTH_CLIENT_ID is not configured.
 */
export async function verifyGoogleAccessToken(
  token: string,
  fetchImpl: typeof fetch = fetch,
  expectedClientId: string = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() ?? ''
): Promise<
  | { ok: true; info: VerifiedTokenInfo }
  | { ok: false; status: 401 | 403 | 503; error: string }
> {
  if (!expectedClientId) {
    return {
      ok: false,
      status: 503,
      error:
        'Server OAuth audience validation is not configured (missing GOOGLE_OAUTH_CLIENT_ID).',
    };
  }

  let response: globalThis.Response;
  try {
    response = await fetchImpl('https://oauth2.googleapis.com/tokeninfo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ access_token: token }).toString(),
      signal: createTimeoutSignal(),
    });
  } catch (err) {
    return {
      ok: false,
      status: isTimeoutError(err) ? 503 : 401,
      error: isTimeoutError(err)
        ? 'Google token verification timed out. Please try again.'
        : 'Unable to verify Google access token at this time.',
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      status: 401,
      error: 'Google access token is invalid or expired. Please sign in again.',
    };
  }

  const data = (await response.json().catch(() => ({}))) as {
    sub?: string;
    email?: string;
    aud?: string;
    azp?: string;
    scope?: string;
    expires_in?: string | number;
    error_description?: string;
  };

  const expiresIn = Number(data.expires_in ?? 0);
  if (!Number.isFinite(expiresIn) || expiresIn <= 0) {
    return {
      ok: false,
      status: 401,
      error: 'Google access token has expired. Please sign in again.',
    };
  }

  const tokenAudience = typeof data.aud === 'string' ? data.aud.trim() : '';
  const tokenAzp = typeof data.azp === 'string' ? data.azp.trim() : '';
  if (tokenAudience !== expectedClientId && tokenAzp !== expectedClientId) {
    return {
      ok: false,
      status: 401,
      error: 'Google access token was not issued for this application.',
    };
  }

  const scopeStr = typeof data.scope === 'string' ? data.scope : '';
  const grantedScopes = scopeStr.split(/\s+/).filter(Boolean);
  if (!grantedScopes.includes(REQUIRED_SHEETS_SCOPE)) {
    return {
      ok: false,
      status: 403,
      error: 'Missing required Google Sheets permission scope. Please re-authorize.',
    };
  }

  return {
    ok: true,
    info: {
      sub: data.sub,
      email: data.email,
      aud: tokenAudience || undefined,
      azp: tokenAzp || undefined,
      scope: scopeStr,
      expiresIn,
    },
  };
}

/**
 * Confirms the authenticated user has access to the configured spreadsheet
 * and that the required `Transactions` tab exists using only the Google Sheets API
 * (no Google Drive API scope required).
 * Write permission will be validated directly by Google Sheets API v4 responses
 * when live write calls are implemented.
 */
export async function verifySpreadsheetPermission(
  accessToken: string,
  spreadsheetId: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: true } | { ok: false; status: 403 | 404 | 503; error: string }> {
  const safeId = encodeURIComponent(spreadsheetId);
  const sheetMetaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${safeId}?fields=sheets.properties.title`;

  let metaRes: globalThis.Response;
  try {
    metaRes = await fetchImpl(sheetMetaUrl, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: createTimeoutSignal(),
    });
  } catch (err) {
    return {
      ok: false,
      status: isTimeoutError(err) ? 503 : 403,
      error: isTimeoutError(err)
        ? 'Spreadsheet permission check timed out. Please try again.'
        : 'Could not verify spreadsheet permissions with Google.',
    };
  }

  if (metaRes.status === 404) {
    return {
      ok: false,
      status: 404,
      error: 'Spreadsheet not found. Please check the Spreadsheet ID.',
    };
  }
  if (!metaRes.ok) {
    return {
      ok: false,
      status: 403,
      error: 'You do not have permission to access this Google Spreadsheet.',
    };
  }

  const meta = (await metaRes.json().catch(() => ({}))) as {
    sheets?: Array<{ properties?: { title?: string } }>;
  };
  const hasTransactionsTab = (meta.sheets ?? []).some(
    (s) => s.properties?.title === SHEETS_TAB_NAME
  );
  if (!hasTransactionsTab) {
    return {
      ok: false,
      status: 404,
      error: `Tab "${SHEETS_TAB_NAME}" was not found in this spreadsheet.`,
    };
  }

  return { ok: true };
}

/**
 * Validates and sanitizes an incoming transaction payload to the EXACT 8 synced fields.
 * Explicitly drops `notes` and any extraneous fields, and enforces Payment Mode allowlist:
 * Bank, UPI, Cash, Card.
 */
export function validateIncomingSheetTransaction(
  body: unknown
): { ok: true; value: SheetTransaction } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const raw = body as Record<string, unknown>;
  const idCheck = validateTransactionId(raw.id);
  const date = String(raw.date ?? '').trim();
  const member = String(raw.member ?? '').trim();
  const rawType = String(raw.type ?? '').trim().toLowerCase();
  const category = String(raw.category ?? '').trim() as TransactionCategory;
  const description = String(raw.description ?? '').trim();
  const amount = Number(raw.amount);
  const paymentMode = parsePaymentMode(String(raw.paymentMode ?? ''), false);

  if (!idCheck.ok) {
    return { ok: false, error: idCheck.error };
  }
  const id = idCheck.value;
  if (!ISO_DATE_PATTERN.test(date)) {
    return { ok: false, error: 'Date must use YYYY-MM-DD format.' };
  }
  if (!member) {
    return { ok: false, error: 'Family member name is required.' };
  }
  if (rawType !== 'income' && rawType !== 'expense') {
    return { ok: false, error: 'Transaction Type must be income or expense.' };
  }
  if (!category) {
    return { ok: false, error: 'Category is required.' };
  }
  if (!description) {
    return { ok: false, error: 'Description is required.' };
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Amount must be a positive number.' };
  }
  if (!paymentMode) {
    return {
      ok: false,
      error: 'Payment Mode must be exactly one of: Bank, UPI, Cash, Card.',
    };
  }

  const clean = stripNotesForSync({
    id,
    date,
    member,
    type: rawType,
    category,
    description,
    amount,
    paymentMode,
  });

  return { ok: true, value: clean };
}

async function requireVerifiedSheetsAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!LIVE_SHEETS_SYNC_ENABLED) {
    res.status(503).json({
      error:
        'Live Google Sheets sync is not enabled yet. KuduMbam is running in local storage preparation mode.',
      mode: 'preparation',
    });
    return;
  }

  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    res.status(401).json({
      error: 'Missing or malformed Authorization Bearer token.',
    });
    return;
  }

  const spreadsheetId = parseSpreadsheetId(String(req.headers['x-spreadsheet-id'] ?? ''));
  if (!spreadsheetId) {
    res.status(400).json({
      error: 'Missing or invalid X-Spreadsheet-Id header.',
    });
    return;
  }

  const verification = await verifyGoogleAccessToken(token);
  if (!verification.ok) {
    res.status(verification.status).json({ error: verification.error });
    return;
  }

  const permission = await verifySpreadsheetPermission(token, spreadsheetId);
  if (!permission.ok) {
    res.status(permission.status).json({ error: permission.error });
    return;
  }

  req.accessToken = token;
  req.verifiedToken = verification.info;
  req.spreadsheetId = spreadsheetId;
  next();
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      sheetsSyncEnabled: LIVE_SHEETS_SYNC_ENABLED,
      targetTab: SHEETS_TAB_NAME,
      mode: 'local-preparation',
    });
  });

  app.get('/api/transactions', requireVerifiedSheetsAuth, (_req: Request, res: Response) => {
    // Future live phase reads Transactions!A2:H and parses rows with fromSheetRow.
    void fromSheetRow;
    res.status(503).json({
      error: 'Live Google Sheets read is disabled during the preparation phase.',
    });
  });

  app.post('/api/transactions', requireVerifiedSheetsAuth, (req: Request, res: Response) => {
    const validated = validateIncomingSheetTransaction(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    res.status(503).json({
      error: 'Live Google Sheets append is disabled during the preparation phase.',
    });
  });

  app.put('/api/transactions/:id', requireVerifiedSheetsAuth, (req: Request, res: Response) => {
    const validated = validateIncomingSheetTransaction({
      ...(typeof req.body === 'object' && req.body ? req.body : {}),
      id: req.params.id,
    });
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    res.status(503).json({
      error: 'Live Google Sheets update is disabled during the preparation phase.',
    });
  });

  app.delete('/api/transactions/:id', requireVerifiedSheetsAuth, (req: Request, res: Response) => {
    const idCheck = validateTransactionId(req.params.id);
    if (!idCheck.ok) {
      res.status(400).json({ error: idCheck.error });
      return;
    }
    res.status(503).json({
      error: 'Live Google Sheets delete is disabled during the preparation phase.',
    });
  });

  return app;
}

async function startServer(): Promise<void> {
  const port = Number(process.env.PORT ?? 3000);
  const app = createApiApp();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`KuduMbam server ready on http://localhost:${port} (local preparation mode)`);
  });
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  void startServer();
}
