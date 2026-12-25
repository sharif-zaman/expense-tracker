import type {
  ColumnMapping,
  DriveSpreadsheetFile,
  ExpenseInput,
  ExpenseRow,
  SpreadsheetMetadata,
} from '../types/expense';

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

const DEFAULT_MAPPING: ColumnMapping = {
  dateCol: 0,
  amountCol: 1,
  invoiceCol: 2,
  categoryCol: 3,
};

function quoteSheetName(name: string): string {
  const escaped = name.replace(/'/g, "''");
  return `'${escaped}'`;
}

async function apiFetch<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (init?.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, { ...init, headers });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // Keep default message
    }
    throw new SheetsApiError(message, res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

export async function listDriveSpreadsheets(
  token: string,
  searchQuery?: string,
): Promise<DriveSpreadsheetFile[]> {
  let q = "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false";
  if (searchQuery && searchQuery.trim()) {
    const safe = searchQuery.trim().replace(/'/g, "\\'");
    q += ` and name contains '${safe}'`;
  }
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '30',
  });
  const data = await apiFetch<{ files?: DriveSpreadsheetFile[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    token,
  );
  const files = data.files ?? [];
  // Prioritize likely expense/payment log sheets at the top while keeping modifiedTime order
  return [...files].sort((a, b) => {
    const score = (name: string) => {
      const lower = name.toLowerCase();
      if (lower.includes('payment log')) return 3;
      if (lower.includes('payment') || lower.includes('expense') || lower.includes('budget')) return 2;
      if (lower.includes('log')) return 1;
      return 0;
    };
    const diff = score(b.name) - score(a.name);
    if (diff !== 0) return diff;
    return (b.modifiedTime ?? '').localeCompare(a.modifiedTime ?? '');
  });
}

export async function fetchSpreadsheetMetadata(
  token: string,
  spreadsheetId: string,
): Promise<SpreadsheetMetadata> {
  const params = new URLSearchParams({
    fields: 'spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,gridProperties)',
  });
  const data = await apiFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?${params.toString()}`, token);

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title ?? 'Untitled Spreadsheet',
    spreadsheetUrl: data.spreadsheetUrl,
    tabs: (data.sheets ?? []).map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title ?? 'Sheet1',
      rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    })),
  };
}

export async function createPaymentLogSpreadsheet(
  token: string,
  title = 'Payment Log',
): Promise<{ spreadsheetId: string; spreadsheetTitle: string; sheetName: string; spreadsheetUrl?: string }> {
  const created = await apiFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', token, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [
        {
          properties: {
            title: 'Payment Log',
            gridProperties: {
              rowCount: 1000,
              columnCount: 12,
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  const sheetName = created.sheets?.[0]?.properties?.title ?? 'Payment Log';
  const range = encodeURIComponent(`${quoteSheetName(sheetName)}!A1:D1`);

  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${created.spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [['Date', 'Amount', 'Invoice', 'Category']],
      }),
    },
  );

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetTitle: created.properties?.title ?? title,
    sheetName,
    spreadsheetUrl: created.spreadsheetUrl,
  };
}

function parseColumnMapping(headerRow: string[]): { mapping: ColumnMapping; hasHeaders: boolean } {
  const normalized = headerRow.map((h) => String(h ?? '').trim().toLowerCase());
  const dateCol = normalized.findIndex((h) => h.includes('date') || h === 'day');
  const amountCol = normalized.findIndex(
    (h) => h.includes('amount') || h.includes('cost') || h.includes('price') || h.includes('total'),
  );
  const invoiceCol = normalized.findIndex(
    (h) =>
      h.includes('invoice') ||
      h.includes('desc') ||
      h.includes('note') ||
      h.includes('merchant') ||
      h.includes('item') ||
      h.includes('memo'),
  );
  const categoryCol = normalized.findIndex((h) => h.includes('cat') || h.includes('type') || h.includes('group'));

  const foundCount = [dateCol, amountCol, invoiceCol, categoryCol].filter((i) => i >= 0).length;
  if (foundCount >= 2) {
    return {
      hasHeaders: true,
      mapping: {
        dateCol: dateCol >= 0 ? dateCol : 0,
        amountCol: amountCol >= 0 ? amountCol : 1,
        invoiceCol: invoiceCol >= 0 ? invoiceCol : 2,
        categoryCol: categoryCol >= 0 ? categoryCol : 3,
      },
    };
  }
  return { hasHeaders: false, mapping: DEFAULT_MAPPING };
}

export function parseSheetAmount(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  const s = String(raw ?? '').trim();
  if (!s) return 0;
  // Detect parentheses for negative accounting numbers like (45.20)
  const isParenNegative = s.startsWith('(') && s.endsWith(')');
  // Remove currency symbols and spaces
  const cleaned = s.replace(/[($€£¥₹৳,\s)]/g, '').replace(/[^0-9.-]/g, '');
  const num = parseFloat(cleaned);
  if (!Number.isFinite(num)) return 0;
  return isParenNegative ? -Math.abs(num) : num;
}

export function parseSheetDate(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';

  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // YYYY/MM/DD
  const ymd = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (ymd) {
    return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
  }

  // MM/DD/YYYY or M/D/YY (standard Google Sheets US format)
  const mdy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
  if (mdy) {
    let part1 = Number(mdy[1]);
    let part2 = Number(mdy[2]);
    let year = Number(mdy[3]);
    if (year < 100) year += 2000;
    // If first part > 12, it must be DD/MM/YYYY
    if (part1 > 12 && part2 <= 12) {
      const tmp = part1;
      part1 = part2;
      part2 = tmp;
    }
    if (part1 >= 1 && part1 <= 12 && part2 >= 1 && part2 <= 31) {
      return `${year}-${String(part1).padStart(2, '0')}-${String(part2).padStart(2, '0')}`;
    }
  }

  // Google Sheets serial date number (e.g., 45651)
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const serial = Number(s);
    if (serial > 30000 && serial < 70000) {
      const epoch = new Date(Date.UTC(1899, 11, 30));
      epoch.setUTCDate(epoch.getUTCDate() + Math.floor(serial));
      return epoch.toISOString().slice(0, 10);
    }
  }

  // Fallback native Date parse (e.g., "Dec 25, 2026" or "25 Dec 2026")
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() > 1990 && parsed.getFullYear() < 2100) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return s;
}

export interface FetchExpensesResult {
  expenses: ExpenseRow[];
  columnMapping: ColumnMapping;
  nextEmptyRow: number;
  lastRow: number;
  hasExtraSideData: boolean;
}

export async function fetchExpenses(
  token: string,
  spreadsheetId: string,
  sheetName: string,
): Promise<FetchExpensesResult> {
  const quoted = quoteSheetName(sheetName);
  const rangeAD = encodeURIComponent(`${quoted}!A1:D5000`);
  const rangeEH = encodeURIComponent(`${quoted}!E1:H4`);

  const [valuesRes, sideRes] = await Promise.all([
    apiFetch<{ values?: string[][] }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${rangeAD}?valueRenderOption=FORMATTED_VALUE`,
      token,
    ),
    apiFetch<{ values?: string[][] }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${rangeEH}?valueRenderOption=FORMATTED_VALUE`,
      token,
    ).catch(() => ({ values: undefined })),
  ]);

  const rows = valuesRes.values ?? [];
  const hasExtraSideData = Boolean(
    sideRes.values?.some((r) => r.some((cell) => String(cell ?? '').trim().length > 0)),
  );

  if (rows.length === 0) {
    return {
      expenses: [],
      columnMapping: DEFAULT_MAPPING,
      nextEmptyRow: 2,
      lastRow: 1,
      hasExtraSideData,
    };
  }

  const { mapping, hasHeaders } = parseColumnMapping(rows[0] ?? []);
  const startIdx = hasHeaders ? 1 : 0;

  const expenses: ExpenseRow[] = [];
  let lastNonEmptyRow = hasHeaders ? 1 : 0;

  for (let i = startIdx; i < rows.length; i++) {
    const r = rows[i] ?? [];
    const rowNumber = i + 1;
    const rawDate = String(r[mapping.dateCol] ?? '').trim();
    const rawAmount = r[mapping.amountCol];
    const invoice = String(r[mapping.invoiceCol] ?? '').trim();
    const category = String(r[mapping.categoryCol] ?? '').trim();

    const isEmpty = !rawDate && (rawAmount === undefined || String(rawAmount).trim() === '') && !invoice && !category;
    if (isEmpty) continue;

    lastNonEmptyRow = rowNumber;
    expenses.push({
      rowNumber,
      date: parseSheetDate(rawDate),
      rawDate,
      amount: parseSheetAmount(rawAmount),
      invoice,
      category: category || 'Uncategorized',
    });
  }

  const nextEmptyRow = Math.max(hasHeaders ? 2 : 1, lastNonEmptyRow + 1);
  return {
    expenses,
    columnMapping: mapping,
    nextEmptyRow,
    lastRow: Math.max(hasHeaders ? 1 : 0, lastNonEmptyRow),
    hasExtraSideData,
  };
}

function buildRowValues(input: ExpenseInput, mapping: ColumnMapping): (string | number)[] {
  const row: (string | number)[] = ['', '', '', ''];
  row[mapping.dateCol] = input.date;
  row[mapping.amountCol] = Math.round(input.amount * 100) / 100;
  row[mapping.invoiceCol] = input.invoice.trim();
  row[mapping.categoryCol] = input.category.trim() || 'Uncategorized';
  return row;
}

/**
 * Appends strictly to columns A:D at nextEmptyRow using PUT so that
 * any pivot table in columns F:H is NEVER shifted or corrupted.
 */
export async function appendExpense(
  token: string,
  spreadsheetId: string,
  sheetName: string,
  input: ExpenseInput,
  mapping: ColumnMapping,
  nextEmptyRow: number,
): Promise<void> {
  const rowValues = buildRowValues(input, mapping);
  const range = encodeURIComponent(`${quoteSheetName(sheetName)}!A${nextEmptyRow}:D${nextEmptyRow}`);

  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values: [rowValues] }),
    },
  );
}

/** Updates a single expense row strictly in columns A:D. */
export async function updateExpense(
  token: string,
  spreadsheetId: string,
  sheetName: string,
  rowNumber: number,
  input: ExpenseInput,
  mapping: ColumnMapping,
): Promise<void> {
  const rowValues = buildRowValues(input, mapping);
  const range = encodeURIComponent(`${quoteSheetName(sheetName)}!A${rowNumber}:D${rowNumber}`);

  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values: [rowValues] }),
    },
  );
}

/**
 * Deletes a row inside columns A:D ONLY by shifting subsequent A:D rows up
 * and clearing the trailing row, leaving columns E:Z (e.g. Pivot Table) untouched.
 */
export async function deleteExpenseRowSafe(
  token: string,
  spreadsheetId: string,
  sheetName: string,
  rowNumber: number,
  lastRow: number,
): Promise<void> {
  const quoted = quoteSheetName(sheetName);
  if (rowNumber >= lastRow) {
    const clearRange = encodeURIComponent(`${quoted}!A${rowNumber}:D${rowNumber}`);
    await apiFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${clearRange}:clear`,
      token,
      { method: 'POST' },
    );
    return;
  }

  // Read remaining rows from rowNumber+1 .. lastRow in columns A:D
  const readRange = encodeURIComponent(`${quoted}!A${rowNumber + 1}:D${lastRow}`);
  const nextData = await apiFetch<{ values?: (string | number)[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${readRange}?valueRenderOption=UNFORMATTED_VALUE`,
    token,
  );

  const normalizedRows: (string | number)[][] = [];
  const expectedCount = lastRow - rowNumber;
  for (let i = 0; i < expectedCount; i++) {
    const src = nextData.values?.[i] ?? [];
    normalizedRows.push([src[0] ?? '', src[1] ?? '', src[2] ?? '', src[3] ?? '']);
  }
  // Blank trailing row so no duplicate remains
  normalizedRows.push(['', '', '', '']);

  const writeRange = encodeURIComponent(`${quoted}!A${rowNumber}:D${lastRow}`);
  await apiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${writeRange}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values: normalizedRows }),
    },
  );
}

// --- Google Picker dynamic loader (exact client-side pattern, no developer key) ---

declare global {
  interface Window {
    gapi?: {
      load: (api: string, callback: () => void) => void;
    };
    google?: {
      picker?: {
        ViewId: { SPREADSHEETS: string; DOCS: string };
        Action: { PICKED: string; CANCEL: string };
        PickerBuilder: new () => {
          addView: (view: unknown) => {
            setOAuthToken: (token: string) => {
              setCallback: (cb: (data: { action: string; docs?: Array<{ id: string; name: string; url?: string }> }) => void) => {
                setOrigin: (origin: string) => {
                  setTitle: (title: string) => {
                    build: () => { setVisible: (visible: boolean) => void };
                  };
                };
              };
            };
          };
        };
      };
    };
  }
}

let gapiPromise: Promise<void> | null = null;

function loadPickerLibrary(): Promise<void> {
  if (window.google?.picker) return Promise.resolve();
  if (gapiPromise) return gapiPromise;

  gapiPromise = new Promise<void>((resolve, reject) => {
    const onScriptReady = () => {
      if (!window.gapi) {
        reject(new Error('Google Picker failed to initialize.'));
        return;
      }
      window.gapi.load('picker', () => resolve());
    };

    const existing = document.querySelector('script[src="https://apis.google.com/js/api.js"]');
    if (existing) {
      if (window.gapi) {
        onScriptReady();
      } else {
        existing.addEventListener('load', onScriptReady, { once: true });
        existing.addEventListener('error', () => reject(new Error('Failed to load Google Picker script.')), { once: true });
      }
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.async = true;
    script.onload = onScriptReady;
    script.onerror = () => reject(new Error('Failed to load Google Picker script.'));
    document.head.appendChild(script);
  });

  return gapiPromise;
}

export async function openGoogleSheetPicker(
  accessToken: string,
): Promise<{ id: string; name: string; url?: string } | null> {
  await loadPickerLibrary();
  const pickerApi = window.google?.picker;
  if (!pickerApi) {
    throw new Error('Google Picker is unavailable right now.');
  }

  const pickerOrigin =
    window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
      ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
      : window.location.origin;

  return new Promise((resolve) => {
    const picker = new pickerApi.PickerBuilder()
      .addView(pickerApi.ViewId.SPREADSHEETS)
      .setOAuthToken(accessToken)
      .setCallback((data) => {
        if (data.action === pickerApi.Action.PICKED && data.docs?.[0]) {
          const doc = data.docs[0];
          resolve({ id: doc.id, name: doc.name, url: doc.url });
        } else if (data.action === pickerApi.Action.CANCEL) {
          resolve(null);
        }
      })
      .setOrigin(pickerOrigin)
      .setTitle('Select your Payment Log sheet')
      .build();
    picker.setVisible(true);
  });
}
