import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Home,
  List,
  Loader2,
  Plus,
  RefreshCw,
  Settings,
  Table2,
  X,
} from 'lucide-react';
import { ChartsView } from './components/ChartsView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ExpenseForm } from './components/ExpenseForm';
import { GoogleSignInScreen } from './components/GoogleSignInScreen';
import { LogView } from './components/LogView';
import { OverviewView } from './components/OverviewView';
import { SettingsModal } from './components/SettingsModal';
import { SheetPickerModal } from './components/SheetPickerModal';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/auth';
import {
  appendExpense,
  deleteExpenseRowSafe,
  fetchExpenses,
  SheetsApiError,
  updateExpense,
} from './services/sheets';
import type {
  ActiveTab,
  BudgetPreferences,
  ColumnMapping,
  ConfirmDialogState,
  ExpenseInput,
  ExpenseRow,
  SelectedSheetConfig,
} from './types/expense';
import {
  formatCurrency,
  formatMonthLabel,
  getAvailableMonths,
  getCurrentMonthKey,
  getInvoiceCategoryLookup,
  getMonthKey,
  getSortedCategories,
  getSuggestedInvoices,
} from './utils/analytics';
import {
  clearCachedSnapshot,
  loadBudgetPrefs,
  loadCachedSnapshot,
  loadSelectedSheet,
  saveBudgetPrefs,
  saveCachedSnapshot,
  saveSelectedSheet,
} from './utils/storage';

const DEFAULT_MAPPING: ColumnMapping = {
  dateCol: 0,
  amountCol: 1,
  invoiceCol: 2,
  categoryCol: 3,
};

function getPreviousMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getNextMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatLastSynced(ts: number | null): string | null {
  if (!ts) return null;
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function App() {
  // Auth state
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Sheet & data state
  const [sheetConfig, setSheetConfig] = useState<SelectedSheetConfig | null>(() =>
    loadSelectedSheet(),
  );
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [columnMapping, setColumnMapping] = useState<ColumnMapping>(DEFAULT_MAPPING);
  const [nextEmptyRow, setNextEmptyRow] = useState(2);
  const [lastRow, setLastRow] = useState(1);
  const [hasExtraSideData, setHasExtraSideData] = useState(false);
  const [hasCachedData, setHasCachedData] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  // UI & navigation state
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthKey());
  const [logCategoryFilter, setLogCategoryFilter] = useState<string | undefined>(undefined);
  const [editingRow, setEditingRow] = useState<ExpenseRow | null>(null);
  const [isSheetPickerOpen, setIsSheetPickerOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [budgetPrefs, setBudgetPrefs] = useState<BudgetPreferences>(() => loadBudgetPrefs());
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const hydrateFromCache = useCallback(
    (uid: string, config: SelectedSheetConfig | null): boolean => {
      if (!config) return false;
      const cached = loadCachedSnapshot(uid, config.spreadsheetId, config.sheetName);
      if (!cached) {
        setHasCachedData(false);
        return false;
      }
      setExpenses(cached.expenses);
      setColumnMapping(cached.columnMapping);
      setNextEmptyRow(cached.nextEmptyRow);
      setLastRow(cached.lastRow);
      setHasExtraSideData(cached.hasExtraSideData);
      setLastSyncedAt(cached.syncedAt);
      setHasCachedData(true);
      return true;
    },
    [],
  );

  const handleUnauthorized = useCallback(() => {
    clearAccessToken();
    setToken(null);
    setAuthNotice('Tap reconnect to refresh your Google Sheets connection.');
  }, []);

  // Auth listener: distinguishes signed-out users vs returning Firebase users whose Sheets token expired.
  useEffect(() => {
    const savedSheet = loadSelectedSheet();
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        hydrateFromCache(signedInUser.uid, savedSheet);
        setIsCheckingAuth(false);
      },
      (returningUser) => {
        setUser(returningUser);
        setToken(null);
        hydrateFromCache(returningUser.uid, savedSheet);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setHasCachedData(false);
        setLastSyncedAt(null);
        setIsCheckingAuth(false);
      },
    );
    return unsubscribe;
  }, [hydrateFromCache]);

  const refreshExpenses = useCallback(
    async (overrideConfig?: SelectedSheetConfig, overrideToken?: string, overrideUid?: string) => {
      const activeToken = overrideToken ?? (await getAccessToken()) ?? token;
      const activeSheet = overrideConfig ?? sheetConfig;
      const activeUid = overrideUid ?? user?.uid;
      if (!activeToken || !activeSheet) return;

      setIsLoadingData(true);
      setDataError(null);
      try {
        const res = await fetchExpenses(
          activeToken,
          activeSheet.spreadsheetId,
          activeSheet.sheetName,
        );
        const now = Date.now();
        setExpenses(res.expenses);
        setColumnMapping(res.columnMapping);
        setNextEmptyRow(res.nextEmptyRow);
        setLastRow(res.lastRow);
        setHasExtraSideData(res.hasExtraSideData);
        setLastSyncedAt(now);
        setHasCachedData(true);
        if (activeUid) {
          saveCachedSnapshot(activeUid, {
            spreadsheetId: activeSheet.spreadsheetId,
            sheetName: activeSheet.sheetName,
            expenses: res.expenses,
            columnMapping: res.columnMapping,
            nextEmptyRow: res.nextEmptyRow,
            lastRow: res.lastRow,
            hasExtraSideData: res.hasExtraSideData,
            syncedAt: now,
          });
        }
      } catch (err) {
        if (err instanceof SheetsApiError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setDataError(
          err instanceof Error
            ? err.message
            : 'Unable to load rows from Google Sheets. Please try again.',
        );
      } finally {
        setIsLoadingData(false);
      }
    },
    [token, sheetConfig, user?.uid, handleUnauthorized],
  );

  // Sync automatically whenever we have a live token & selected sheet.
  useEffect(() => {
    if (token && sheetConfig) {
      void refreshExpenses(sheetConfig, token, user?.uid);
    }
  }, [token, sheetConfig, user?.uid, refreshExpenses]);

  const handleLogin = async (options?: {
    selectAccount?: boolean;
  }): Promise<{ user: User; accessToken: string } | null> => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn({
        loginHint: options?.selectAccount ? null : user?.email ?? null,
        selectAccount: options?.selectAccount ?? false,
      });
      if (result) {
        setToken(result.accessToken);
        setUser(result.user);
        if (sheetConfig) {
          hydrateFromCache(result.user.uid, sheetConfig);
        }
        return result;
      }
      return null;
    } catch (err) {
      console.error('Login failed:', err);
      const message = 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.';
      setAuthNotice(message);
      if (hasCachedData) {
        showToast(message, 'error');
      }
      return null;
    } finally {
      setIsLoggingIn(false);
    }
  };

  // On-demand token refresh directly inside user click handlers (prevents pop-up blocking!).
  const ensureAccessToken = async (): Promise<string | null> => {
    const fresh = await getAccessToken();
    if (fresh) return fresh;
    if (token) return token;
    const result = await handleLogin({ selectAccount: false });
    return result?.accessToken ?? null;
  };

  const handleManualSync = async () => {
    const activeToken = await ensureAccessToken();
    if (!activeToken || !sheetConfig) return;
    await refreshExpenses(sheetConfig, activeToken, user?.uid);
    showToast('Synced with Google Sheets');
  };

  const handleOpenSheetPicker = async () => {
    const activeToken = await ensureAccessToken();
    if (!activeToken) return;
    setIsSheetPickerOpen(true);
  };

  const handleSwitchAccount = async () => {
    const previousUid = user?.uid;
    clearAccessToken();
    setToken(null);
    const result = await handleLogin({ selectAccount: true });
    if (result) {
      if (previousUid && previousUid !== result.user.uid) {
        clearCachedSnapshot(previousUid);
      }
      showToast('Google account updated');
    }
  };

  const handleSignOut = async () => {
    setIsSettingsOpen(false);
    setIsSheetPickerOpen(false);
    setEditingRow(null);
    clearCachedSnapshot(user?.uid);
    await logout();
    setUser(null);
    setToken(null);
    setExpenses([]);
    setHasCachedData(false);
    setLastSyncedAt(null);
    setAuthNotice(null);
  };

  const handleSelectSheet = (config: SelectedSheetConfig) => {
    saveSelectedSheet(config);
    setSheetConfig(config);
    setIsSheetPickerOpen(false);
    setDataError(null);
    if (user?.uid) {
      hydrateFromCache(user.uid, config);
    }
    showToast(`Connected to ${config.spreadsheetTitle}`);
  };

  const handleSavePrefs = (next: BudgetPreferences) => {
    setBudgetPrefs(next);
    saveBudgetPrefs(next);
    showToast('Preferences saved');
  };

  // Derived analytics helpers
  const allCategories = useMemo(() => getSortedCategories(expenses), [expenses]);
  const suggestedInvoices = useMemo(() => getSuggestedInvoices(expenses), [expenses]);
  const invoiceCategoryLookup = useMemo(() => getInvoiceCategoryLookup(expenses), [expenses]);
  const availableMonths = useMemo(() => getAvailableMonths(expenses), [expenses]);

  const monthExpenses = useMemo(
    () => expenses.filter((e) => getMonthKey(e.date) === selectedMonth),
    [expenses, selectedMonth],
  );

  const prevMonthKey = useMemo(() => getPreviousMonthKey(selectedMonth), [selectedMonth]);
  const prevMonthTotal = useMemo(
    () =>
      expenses
        .filter((e) => getMonthKey(e.date) === prevMonthKey)
        .reduce((sum, e) => sum + e.amount, 0),
    [expenses, prevMonthKey],
  );

  const currentMonthKey = getCurrentMonthKey();
  const lastSyncedLabel = formatLastSynced(lastSyncedAt);

  // CRUD handlers (automatically reconnect on-demand if the 1-hour token expired)
  const handleCreateExpense = async (input: ExpenseInput): Promise<boolean> => {
    if (!sheetConfig) return false;
    const activeToken = await ensureAccessToken();
    if (!activeToken) return false;

    try {
      await appendExpense(
        activeToken,
        sheetConfig.spreadsheetId,
        sheetConfig.sheetName,
        input,
        columnMapping,
        nextEmptyRow,
      );
      await refreshExpenses(sheetConfig, activeToken, user?.uid);
      const entryMonth = getMonthKey(input.date);
      if (entryMonth !== 'Unknown') {
        setSelectedMonth(entryMonth);
      }
      showToast(`Added ${formatCurrency(input.amount, budgetPrefs.currencySymbol)} to sheet`);
      return true;
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        handleUnauthorized();
        return false;
      }
      showToast(err instanceof Error ? err.message : 'Failed to save expense', 'error');
      return false;
    }
  };

  const requestUpdateExpense = async (input: ExpenseInput): Promise<boolean> => {
    if (!editingRow || !sheetConfig) return false;
    const targetRow = editingRow;

    setConfirmDialog({
      isOpen: true,
      title: `Update row ${targetRow.rowNumber}?`,
      description: `This will overwrite columns A–D for row ${targetRow.rowNumber} in "${sheetConfig.sheetName}".`,
      details: [
        { label: 'Date', value: `${targetRow.date} → ${input.date}` },
        {
          label: 'Amount',
          value: `${formatCurrency(targetRow.amount, budgetPrefs.currencySymbol)} → ${formatCurrency(input.amount, budgetPrefs.currencySymbol)}`,
        },
        { label: 'Invoice', value: input.invoice || '—' },
        { label: 'Category', value: input.category },
      ],
      confirmLabel: 'Save changes',
      variant: 'primary',
      onConfirm: async () => {
        const activeToken = await ensureAccessToken();
        if (!activeToken) return;
        try {
          await updateExpense(
            activeToken,
            sheetConfig.spreadsheetId,
            sheetConfig.sheetName,
            targetRow.rowNumber,
            input,
            columnMapping,
          );
          setEditingRow(null);
          await refreshExpenses(sheetConfig, activeToken, user?.uid);
          showToast(`Updated row ${targetRow.rowNumber}`);
        } catch (err) {
          if (err instanceof SheetsApiError && err.status === 401) {
            handleUnauthorized();
            return;
          }
          showToast(err instanceof Error ? err.message : 'Failed to update row', 'error');
        }
      },
    });

    return false;
  };

  const requestDeleteExpense = (row: ExpenseRow) => {
    if (!sheetConfig) return;
    setConfirmDialog({
      isOpen: true,
      title: `Delete row ${row.rowNumber}?`,
      description: `This permanently removes this entry from "${sheetConfig.sheetName}" and shifts rows below it up in columns A–D only. Summary tables in columns E–H stay untouched.`,
      details: [
        { label: 'Date', value: row.date },
        { label: 'Amount', value: formatCurrency(row.amount, budgetPrefs.currencySymbol) },
        { label: 'Invoice', value: row.invoice || '—' },
        { label: 'Category', value: row.category },
      ],
      confirmLabel: 'Delete row',
      variant: 'danger',
      onConfirm: async () => {
        const activeToken = await ensureAccessToken();
        if (!activeToken) return;
        try {
          await deleteExpenseRowSafe(
            activeToken,
            sheetConfig.spreadsheetId,
            sheetConfig.sheetName,
            row.rowNumber,
            lastRow,
          );
          setEditingRow(null);
          await refreshExpenses(sheetConfig, activeToken, user?.uid);
          showToast('Entry deleted');
        } catch (err) {
          if (err instanceof SheetsApiError && err.status === 401) {
            handleUnauthorized();
            return;
          }
          showToast(err instanceof Error ? err.message : 'Failed to delete row', 'error');
        }
      },
    });
  };

  const handleFilterCategory = (category: string) => {
    setLogCategoryFilter(category);
    setActiveTab('log');
  };

  // --- Auth & Sheet Gates ---

  if (isCheckingAuth) {
    return (
      <div className="min-h-dvh bg-[#F5F7FA] flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-[#0F6E56] animate-spin" aria-label="Loading" />
      </div>
    );
  }

  // Completely signed out
  if (!user) {
    return (
      <GoogleSignInScreen
        onSignIn={() => void handleLogin({ selectAccount: false })}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  // Returning Firebase user with no live token AND no cached snapshot yet → streamlined 1-tap reconnect card
  const canShowWorkspaceFromCache = Boolean(sheetConfig && hasCachedData);
  if (!token && !canShowWorkspaceFromCache) {
    return (
      <GoogleSignInScreen
        onSignIn={() => void handleLogin({ selectAccount: false })}
        onSwitchAccount={() => void handleSwitchAccount()}
        isSigningIn={isLoggingIn}
        notice={authNotice}
        returningUserEmail={user.email}
        returningSheetName={sheetConfig?.spreadsheetTitle}
      />
    );
  }

  if (!sheetConfig && token) {
    return (
      <SheetPickerModal
        accessToken={token}
        currentSelection={null}
        onSelect={handleSelectSheet}
        onUnauthorized={handleUnauthorized}
        isInitialSetup
      />
    );
  }

  // Defensive narrowing
  if (!sheetConfig) {
    return null;
  }

  const pageTitleMap: Record<ActiveTab, string> = {
    overview: 'Payment Log',
    add: 'Add expense',
    log: 'Expense log',
    charts: 'Budget charts',
  };

  return (
    <div className="min-h-dvh bg-[#F5F7FA] flex flex-col">
      {/* Desktop Top Bar (3-zone contract) */}
      <header className="hidden md:block sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E7EF]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          >
            Payment Log
          </button>

          {/* Zone 2: 4 concise nav links */}
          <nav className="flex items-center gap-7 text-sm font-medium" aria-label="Primary">
            {(
              [
                { id: 'overview', label: 'Overview' },
                { id: 'log', label: 'Log' },
                { id: 'charts', label: 'Charts' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id !== 'log') setLogCategoryFilter(undefined);
                  setActiveTab(item.id);
                }}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'border-[#0F6E56] text-[#0F172A]'
                    : 'border-transparent text-[#5A6474] hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="py-1 border-b-2 border-transparent text-[#5A6474] hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Settings
            </button>
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <button
            type="button"
            onClick={() => setActiveTab('add')}
            className="min-h-[40px] px-4 rounded-xl bg-[#0F6E56] hover:bg-[#0C5A46] text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add expense
          </button>
        </div>
      </header>

      {/* Mobile Compact Sticky Top Bar (52px) */}
      <header className="md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E7EF] pt-safe">
        <div className="h-[52px] px-4 flex items-center justify-between gap-2">
          <h1 className="text-[17px] font-bold tracking-tight text-[#0F172A] truncate">
            {pageTitleMap[activeTab]}
          </h1>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleManualSync()}
              disabled={isLoadingData || isLoggingIn}
              aria-label="Sync from Google Sheets"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#5A6474] hover:bg-[#F5F7FA] transition-colors disabled:opacity-50"
            >
              <RefreshCw
                className={`w-[18px] h-[18px] ${
                  isLoadingData || isLoggingIn ? 'animate-spin text-[#0F6E56]' : ''
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              aria-label="Open settings"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#5A6474] hover:bg-[#F5F7FA] transition-colors"
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-6 pt-4 md:pt-7 pb-safe-nav md:pb-12 space-y-5">
        {/* Quiet Reconnect Bar when showing cached data without an active 1-hour Sheets token */}
        {!token && hasCachedData && (
          <div className="bg-white border border-[#E2E7EF] rounded-xl px-4 py-2.5 flex items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[#5A6474] truncate">
              Showing saved sheet data{lastSyncedLabel ? ` · synced ${lastSyncedLabel}` : ''}
            </p>
            <button
              type="button"
              onClick={() => void handleManualSync()}
              disabled={isLoggingIn}
              className="min-h-[36px] px-3.5 rounded-lg bg-[#E7F3EF] hover:bg-[#D5EBE3] text-[#0F6E56] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {isLoggingIn ? 'Reconnecting…' : 'Sync now'}
            </button>
          </div>
        )}

        {/* Workspace Toolbar: Month Switcher + Sheet Context */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {activeTab !== 'add' ? (
            <div className="inline-flex items-center bg-white border border-[#E2E7EF] rounded-xl p-1">
              <button
                type="button"
                onClick={() => setSelectedMonth((m) => getPreviousMonthKey(m))}
                aria-label="Previous month"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5A6474] hover:text-[#0F172A] hover:bg-[#F5F7FA] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="Select month"
                className="px-2 min-h-[40px] bg-transparent text-sm font-semibold text-[#0F172A] focus:outline-none cursor-pointer"
              >
                {Array.from(new Set([selectedMonth, currentMonthKey, ...availableMonths]))
                  .sort((a, b) => b.localeCompare(a))
                  .map((mk) => (
                    <option key={mk} value={mk}>
                      {formatMonthLabel(mk, 'long')}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                onClick={() => setSelectedMonth((m) => getNextMonthKey(m))}
                aria-label="Next month"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5A6474] hover:text-[#0F172A] hover:bg-[#F5F7FA] transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="text-sm text-[#5A6474]">
              Logging directly to{' '}
              <span className="font-semibold text-[#0F172A]">{sheetConfig.spreadsheetTitle}</span>
            </div>
          )}

          <div className="hidden md:flex items-center gap-2 text-xs text-[#5A6474]">
            <button
              type="button"
              onClick={() => void handleOpenSheetPicker()}
              className="min-h-[38px] px-3 rounded-lg hover:bg-white border border-transparent hover:border-[#E2E7EF] inline-flex items-center gap-1.5 transition-colors"
            >
              <Table2 className="w-3.5 h-3.5 text-[#0F6E56]" aria-hidden="true" />
              <span className="truncate max-w-[200px]">
                {sheetConfig.spreadsheetTitle} · {sheetConfig.sheetName}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void handleManualSync()}
              disabled={isLoadingData || isLoggingIn}
              className="min-h-[38px] px-3 rounded-lg hover:bg-white border border-transparent hover:border-[#E2E7EF] inline-flex items-center gap-1.5 text-[#0F172A] font-medium transition-colors disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  isLoadingData || isLoggingIn ? 'animate-spin text-[#0F6E56]' : ''
                }`}
              />
              Sync
            </button>
          </div>
        </div>

        {/* Inline API Error Banner */}
        {dataError && (
          <div
            role="alert"
            className="bg-[#FEF3F2] border border-[#FECDCA] rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-sm text-[#B42318]">{dataError}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleOpenSheetPicker()}
                className="min-h-[38px] px-3 rounded-lg border border-[#FECDCA] bg-white text-xs font-semibold text-[#0F172A]"
              >
                Switch sheet
              </button>
              <button
                type="button"
                onClick={() => void handleManualSync()}
                className="min-h-[38px] px-3 rounded-lg bg-[#B42318] text-white text-xs font-semibold"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {/* Loading Skeleton */}
        {isLoadingData && expenses.length === 0 && activeTab !== 'add' ? (
          <div className="space-y-5 animate-pulse">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 bg-white border border-[#E2E7EF] rounded-2xl p-6 h-60" />
              <div className="lg:col-span-5 bg-white border border-[#E2E7EF] rounded-2xl p-6 h-60" />
            </div>
            <div className="bg-white border border-[#E2E7EF] rounded-2xl p-6 h-48" />
          </div>
        ) : activeTab === 'overview' ? (
          <OverviewView
            selectedMonth={selectedMonth}
            monthExpenses={monthExpenses}
            prevMonthTotal={prevMonthTotal}
            allCategories={allCategories}
            budgetPrefs={budgetPrefs}
            onAddClick={() => setActiveTab('add')}
            onViewCharts={() => setActiveTab('charts')}
            onViewLog={() => setActiveTab('log')}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onSelectExpense={(row) => setEditingRow(row)}
            onFilterCategory={handleFilterCategory}
          />
        ) : activeTab === 'add' ? (
          <div className="max-w-xl mx-auto">
            <ExpenseForm
              mode="create"
              existingCategories={allCategories}
              suggestedInvoices={suggestedInvoices}
              invoiceCategoryLookup={invoiceCategoryLookup}
              currencySymbol={budgetPrefs.currencySymbol}
              nextEmptyRow={nextEmptyRow}
              hasExtraSideData={hasExtraSideData}
              onSubmit={handleCreateExpense}
            />
          </div>
        ) : activeTab === 'log' ? (
          <LogView
            expenses={expenses}
            selectedMonth={selectedMonth}
            allCategories={allCategories}
            currencySymbol={budgetPrefs.currencySymbol}
            initialCategoryFilter={logCategoryFilter}
            onClearInitialCategory={() => setLogCategoryFilter(undefined)}
            onSelectExpense={(row) => setEditingRow(row)}
          />
        ) : (
          <ChartsView
            expenses={expenses}
            monthExpenses={monthExpenses}
            selectedMonth={selectedMonth}
            allCategories={allCategories}
            budgetPrefs={budgetPrefs}
            onSelectMonth={(mk) => setSelectedMonth(mk)}
            onFilterCategory={handleFilterCategory}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (64px + safe area) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E2E7EF] pb-safe"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          {(
            [
              { id: 'overview', label: 'Overview', icon: Home },
              { id: 'add', label: 'Add', icon: Plus },
              { id: 'log', label: 'Log', icon: List },
              { id: 'charts', label: 'Charts', icon: BarChart3 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id !== 'log') setLogCategoryFilter(undefined);
                  setActiveTab(item.id);
                }}
                className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  isActive ? 'text-[#0F6E56]' : 'text-[#7B8596]'
                }`}
              >
                <Icon
                  className={`w-[22px] h-[22px] ${item.id === 'add' && isActive ? 'stroke-[2.5]' : ''}`}
                  strokeWidth={isActive ? 2.25 : 1.75}
                  aria-hidden="true"
                />
                <span className="text-[11px] font-medium tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Edit Expense Sheet / Modal */}
      {editingRow && (
        <div
          className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-[#0F172A]/45 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit expense"
          onClick={() => setEditingRow(null)}
        >
          <div
            className="w-full sm:max-w-lg bg-[#F5F7FA] rounded-t-3xl sm:rounded-2xl border border-[#E2E7EF] shadow-xl max-h-[90dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden w-10 h-1 bg-[#D5DBE3] rounded-full mx-auto mt-2.5" />
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E7EF] bg-white">
              <h2 className="text-base font-semibold text-[#0F172A]">Edit expense</h2>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                aria-label="Close edit drawer"
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#5A6474] hover:bg-[#F5F7FA]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 pb-safe sm:pb-5">
              <ExpenseForm
                mode="edit"
                initialRow={editingRow}
                existingCategories={allCategories}
                suggestedInvoices={suggestedInvoices}
                invoiceCategoryLookup={invoiceCategoryLookup}
                currencySymbol={budgetPrefs.currencySymbol}
                hasExtraSideData={hasExtraSideData}
                onSubmit={requestUpdateExpense}
                onDelete={requestDeleteExpense}
                onCancel={() => setEditingRow(null)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Sheet Picker Modal */}
      {isSheetPickerOpen && token && (
        <SheetPickerModal
          accessToken={token}
          currentSelection={sheetConfig}
          onSelect={handleSelectSheet}
          onUnauthorized={handleUnauthorized}
          onClose={() => setIsSheetPickerOpen(false)}
        />
      )}

      {/* Settings Modal */}
      {isSettingsOpen && (
        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          userEmail={user.email}
          userName={user.displayName}
          sheetConfig={sheetConfig}
          hasExtraSideData={hasExtraSideData}
          lastSyncedLabel={lastSyncedLabel}
          categories={allCategories}
          budgetPrefs={budgetPrefs}
          onSavePrefs={handleSavePrefs}
          onChangeSheet={() => void handleOpenSheetPicker()}
          onSwitchAccount={() => void handleSwitchAccount()}
          onSignOut={() => void handleSignOut()}
        />
      )}

      {/* Explicit Confirmation Dialog */}
      <ConfirmDialog dialog={confirmDialog} onClose={() => setConfirmDialog(null)} />

      {/* Transient Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl text-sm font-medium shadow-lg whitespace-nowrap ${
            toast.type === 'error'
              ? 'bg-[#B42318] text-white'
              : 'bg-[#0F172A] text-white'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
