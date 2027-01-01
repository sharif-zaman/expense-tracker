import { useState } from 'react';
import { ExternalLink, LogOut, Table2, X } from 'lucide-react';
import type { BudgetPreferences, SelectedSheetConfig } from '../types/expense';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEmail?: string | null;
  userName?: string | null;
  sheetConfig: SelectedSheetConfig;
  hasExtraSideData: boolean;
  lastSyncedLabel?: string | null;
  categories: string[];
  budgetPrefs: BudgetPreferences;
  onSavePrefs: (prefs: BudgetPreferences) => void;
  onChangeSheet: () => void;
  onSwitchAccount: () => void;
  onSignOut: () => void;
}

const CURRENCY_OPTIONS = ['$', '€', '£', '৳', '₹', '¥', 'A$', 'C$'];

export function SettingsModal({
  isOpen,
  onClose,
  userEmail,
  userName,
  sheetConfig,
  hasExtraSideData,
  lastSyncedLabel,
  categories,
  budgetPrefs,
  onSavePrefs,
  onChangeSheet,
  onSwitchAccount,
  onSignOut,
}: SettingsModalProps) {
  const [currency, setCurrency] = useState(budgetPrefs.currencySymbol);
  const [monthlyBudget, setMonthlyBudget] = useState(
    budgetPrefs.monthlyBudget > 0 ? String(budgetPrefs.monthlyBudget) : '',
  );
  const [catBudgets, setCatBudgets] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(budgetPrefs.categoryBudgets)) {
      if (v > 0) out[k] = String(v);
    }
    return out;
  });

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedMonthly = parseFloat(monthlyBudget);
    const nextCatBudgets: Record<string, number> = {};
    for (const [k, v] of Object.entries(catBudgets)) {
      const n = parseFloat(v);
      if (Number.isFinite(n) && n > 0) {
        nextCatBudgets[k] = n;
      }
    }
    onSavePrefs({
      currencySymbol: currency.trim() || '$',
      monthlyBudget: Number.isFinite(parsedMonthly) && parsedMonthly > 0 ? parsedMonthly : 0,
      categoryBudgets: nextCatBudgets,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E7EF] shadow-xl flex flex-col max-h-[88dvh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 bg-[#D5DBE3] rounded-full mx-auto mt-2.5" />

        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#EDF0F5]">
          <h2 id="settings-title" className="text-lg font-semibold text-[#0F172A]">
            Settings & Budget
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#5A6474] hover:text-[#0F172A] hover:bg-[#F5F7FA] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
          {/* Connected Sheet */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-[#5A6474]">Connected spreadsheet</h3>
            <div className="bg-[#F5F7FA] rounded-xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[#E7F3EF] text-[#0F6E56] flex items-center justify-center shrink-0">
                  <Table2 className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#0F172A] truncate">
                    {sheetConfig.spreadsheetTitle}
                  </div>
                  <div className="text-xs text-[#5A6474] truncate">
                    Tab: {sheetConfig.sheetName}
                    {hasExtraSideData ? ' · Columns E–H preserved' : ''}
                    {lastSyncedLabel ? ` · Synced ${lastSyncedLabel}` : ''}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onChangeSheet();
                }}
                className="min-h-[40px] px-3.5 rounded-lg border border-[#E2E7EF] bg-white hover:bg-[#EEF1F6] text-xs font-semibold text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
              >
                Change
              </button>
            </div>
            {sheetConfig.spreadsheetUrl && (
              <a
                href={sheetConfig.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F6E56] hover:underline"
              >
                Open in Google Sheets
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          {/* Currency */}
          <div className="space-y-2.5 pt-4 border-t border-[#EDF0F5]">
            <label htmlFor="currency-input" className="text-xs font-semibold text-[#5A6474] block">
              Currency symbol
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CURRENCY_OPTIONS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => setCurrency(sym)}
                  className={`min-w-[44px] min-h-[44px] px-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    currency === sym
                      ? 'bg-[#0F6E56] text-white'
                      : 'bg-[#F5F7FA] text-[#0F172A] hover:bg-[#EEF1F6]'
                  }`}
                >
                  {sym}
                </button>
              ))}
              <input
                id="currency-input"
                type="text"
                maxLength={4}
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                aria-label="Custom currency symbol"
                placeholder="Custom"
                className="w-20 min-h-[44px] px-3 rounded-xl border border-[#E2E7EF] bg-white text-sm text-center font-medium text-[#0F172A] focus:border-[#0F6E56] focus:outline-none"
              />
            </div>
          </div>

          {/* Monthly Budget Target */}
          <div className="space-y-2 pt-4 border-t border-[#EDF0F5]">
            <label htmlFor="monthly-budget" className="text-xs font-semibold text-[#5A6474] block">
              Monthly budget target (stored on this device)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#5A6474] pointer-events-none">
                {currency || '$'}
              </span>
              <input
                id="monthly-budget"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                placeholder="e.g. 2500"
                className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[#E2E7EF] bg-white font-mono text-base font-medium tabular-nums text-[#0F172A] focus:border-[#0F6E56] focus:outline-none focus:ring-2 focus:ring-[#0F6E56]/15"
              />
            </div>
            <p className="text-xs text-[#7B8596]">
              Used for your monthly progress bar and daily spending pace line. Leave blank to track
              totals without a cap.
            </p>
          </div>

          {/* Category Budgets */}
          {categories.length > 0 && (
            <div className="space-y-2.5 pt-4 border-t border-[#EDF0F5]">
              <h3 className="text-xs font-semibold text-[#5A6474]">
                Category monthly caps (optional)
              </h3>
              <div className="divide-y divide-[#EDF0F5] border border-[#E2E7EF] rounded-xl overflow-hidden">
                {categories.map((cat) => (
                  <div
                    key={cat}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 bg-white"
                  >
                    <span className="text-sm text-[#0F172A] truncate">{cat}</span>
                    <div className="relative w-32 shrink-0">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#7B8596] pointer-events-none">
                        {currency || '$'}
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        value={catBudgets[cat] ?? ''}
                        onChange={(e) =>
                          setCatBudgets((prev) => ({ ...prev, [cat]: e.target.value }))
                        }
                        placeholder="No cap"
                        aria-label={`Budget cap for ${cat}`}
                        className="w-full min-h-[40px] pl-7 pr-2.5 rounded-lg border border-[#E2E7EF] bg-[#F5F7FA] focus:bg-white font-mono text-sm tabular-nums text-right text-[#0F172A] focus:border-[#0F6E56] focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Account */}
          <div className="pt-4 border-t border-[#EDF0F5] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#0F172A] truncate">
                  {userName || 'Google account'}
                </div>
                {userEmail && <div className="text-xs text-[#5A6474] truncate">{userEmail}</div>}
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[42px] px-3.5 rounded-xl border border-[#E2E7EF] text-sm font-medium text-[#B42318] hover:bg-[#FEF3F2] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSwitchAccount();
              }}
              className="text-xs font-medium text-[#0F6E56] hover:underline"
            >
              Switch Google account
            </button>
          </div>

          <div className="pt-2 pb-safe sm:pb-0 flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] rounded-xl border border-[#E2E7EF] bg-white text-sm font-medium text-[#0F172A] hover:bg-[#F5F7FA] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[48px] rounded-xl bg-[#0F6E56] hover:bg-[#0C5A46] text-white text-sm font-semibold transition-colors"
            >
              Save preferences
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
