import type { BudgetPreferences, SelectedSheetConfig } from '../types/expense';

const SHEET_CONFIG_KEY = 'payment_log_selected_sheet_v1';
const BUDGET_PREFS_KEY = 'payment_log_budget_prefs_v1';

export const DEFAULT_BUDGET_PREFS: BudgetPreferences = {
  currencySymbol: '$',
  monthlyBudget: 0,
  categoryBudgets: {},
};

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
