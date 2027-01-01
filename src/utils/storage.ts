import type {
  BudgetPreferences,
  ColumnMapping,
  ExpenseRow,
  SelectedSheetConfig,
} from '../types/expense';

const SHEET_CONFIG_KEY = 'payment_log_selected_sheet_v1';
const BUDGET_PREFS_KEY = 'payment_log_budget_prefs_v1';
const EXPENSE_CACHE_PREFIX = 'payment_log_cache_v1_';

export const DEFAULT_BUDGET_PREFS: BudgetPreferences = {
  currencySymbol: '$',
  monthlyBudget: 0,
  categoryBudgets: {},
};

export interface CachedSheetSnapshot {
  spreadsheetId: string;
  sheetName: string;
  expenses: ExpenseRow[];
  columnMapping: ColumnMapping;
  nextEmptyRow: number;
  lastRow: number;
  hasExtraSideData: boolean;
  syncedAt: number;
}

/** Stores ONLY non-sensitive sheet selection preference (never auth tokens). */
export function loadSelectedSheet(): SelectedSheetConfig | null {
  try {
    const raw = localStorage.getItem(SHEET_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SelectedSheetConfig;
    if (!parsed.spreadsheetId || !parsed.sheetName) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSelectedSheet(config: SelectedSheetConfig | null): void {
  try {
    if (!config) {
      localStorage.removeItem(SHEET_CONFIG_KEY);
      return;
    }
    localStorage.setItem(SHEET_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadBudgetPrefs(): BudgetPreferences {
  try {
    const raw = localStorage.getItem(BUDGET_PREFS_KEY);
    if (!raw) return DEFAULT_BUDGET_PREFS;
    const parsed = JSON.parse(raw) as Partial<BudgetPreferences>;
    return {
      currencySymbol:
        typeof parsed.currencySymbol === 'string' && parsed.currencySymbol.trim()
          ? parsed.currencySymbol.trim().slice(0, 4)
          : '$',
      monthlyBudget:
        typeof parsed.monthlyBudget === 'number' && Number.isFinite(parsed.monthlyBudget) && parsed.monthlyBudget >= 0
          ? parsed.monthlyBudget
          : 0,
      categoryBudgets:
        parsed.categoryBudgets && typeof parsed.categoryBudgets === 'object'
          ? parsed.categoryBudgets
          : {},
    };
  } catch {
    return DEFAULT_BUDGET_PREFS;
  }
}

export function saveBudgetPrefs(prefs: BudgetPreferences): void {
  try {
    localStorage.setItem(BUDGET_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Caches last-synced Google Sheet rows per Firebase user ID so returning users
 * can view their real budget charts and log immediately without a login wall.
 * Never stores OAuth access tokens.
 */
export function loadCachedSnapshot(
  uid: string,
  spreadsheetId: string,
  sheetName: string,
): CachedSheetSnapshot | null {
  try {
    const raw = localStorage.getItem(`${EXPENSE_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedSheetSnapshot;
    if (
      parsed.spreadsheetId !== spreadsheetId ||
      parsed.sheetName !== sheetName ||
      !Array.isArray(parsed.expenses)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveCachedSnapshot(uid: string, snapshot: CachedSheetSnapshot): void {
  try {
    localStorage.setItem(`${EXPENSE_CACHE_PREFIX}${uid}`, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearCachedSnapshot(uid?: string): void {
  try {
    if (uid) {
      localStorage.removeItem(`${EXPENSE_CACHE_PREFIX}${uid}`);
      return;
    }
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key?.startsWith(EXPENSE_CACHE_PREFIX)) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore storage errors
  }
}
