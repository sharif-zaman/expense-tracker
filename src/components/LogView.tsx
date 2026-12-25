import { useMemo, useState } from 'react';
import { ArrowDownWideNarrow, ArrowUpDown, Search, X } from 'lucide-react';
import type { ExpenseRow } from '../types/expense';
import {
  formatCurrency,
  formatDateHeading,
  formatMonthLabel,
  getMonthKey,
} from '../utils/analytics';

interface LogViewProps {
  expenses: ExpenseRow[];
  selectedMonth: string;
  allCategories: string[];
  currencySymbol: string;
  initialCategoryFilter?: string;
  onClearInitialCategory?: () => void;
  onSelectExpense: (row: ExpenseRow) => void;
}

export function LogView({
  expenses,
  selectedMonth,
  allCategories,
  currencySymbol,
  initialCategoryFilter,
  onClearInitialCategory,
  onSelectExpense,
}: LogViewProps) {
  const [scope, setScope] = useState<'month' | 'all'>('month');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategoryFilter || 'ALL');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');

  const activeCategory = initialCategoryFilter ?? selectedCategory;

  const setCategoryFilter = (cat: string) => {
    if (onClearInitialCategory && initialCategoryFilter) {
      onClearInitialCategory();
    }
    setSelectedCategory(cat);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((row) => {
        if (scope === 'month' && getMonthKey(row.date) !== selectedMonth) {
          return false;
        }
        if (activeCategory !== 'ALL' && row.category !== activeCategory) {
          return false;
        }
        if (q) {
          const hay = `${row.invoice} ${row.category} ${row.date} ${row.amount}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'amount') {
          return b.amount - a.amount || b.date.localeCompare(a.date);
        }
        return b.date.localeCompare(a.date) || b.rowNumber - a.rowNumber;
      });
  }, [expenses, scope, selectedMonth, activeCategory, search, sortBy]);

  const filteredTotal = useMemo(
    () => filtered.reduce((sum, r) => sum + r.amount, 0),
    [filtered],
  );

  const groupedByDate = useMemo(() => {
    if (sortBy === 'amount') return null;
    const groups: Array<{ date: string; subtotal: number; rows: ExpenseRow[] }> = [];
    let current: { date: string; subtotal: number; rows: ExpenseRow[] } | null = null;
    for (const row of filtered) {
      if (!current || current.date !== row.date) {
        current = { date: row.date, subtotal: 0, rows: [] };
        groups.push(current);
      }
      current.rows.push(row);
      current.subtotal += row.amount;
    }
    return groups;
  }, [filtered, sortBy]);

  return (
    <div className="space-y-4">
      {/* Filter Controls */}
      <div className="bg-white border border-[#E2E7EF] rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Month / All segmented control */}
          <div className="inline-flex items-center p-1 bg-[#F5F7FA] rounded-xl">
            <button
              type="button"
              onClick={() => setScope('month')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                scope === 'month'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#5A6474] hover:text-[#0F172A]'
              }`}
            >
              {formatMonthLabel(selectedMonth, 'short')}
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                scope === 'all'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#5A6474] hover:text-[#0F172A]'
              }`}
            >
              All months
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSortBy((s) => (s === 'date' ? 'amount' : 'date'))}
            className="min-h-[40px] px-3 rounded-xl border border-[#E2E7EF] bg-white hover:bg-[#F5F7FA] text-xs font-medium text-[#0F172A] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            {sortBy === 'date' ? (
              <>
                <ArrowUpDown className="w-3.5 h-3.5 text-[#5A6474]" />
                Newest
              </>
            ) : (
              <>
                <ArrowDownWideNarrow className="w-3.5 h-3.5 text-[#0F6E56]" />
                Highest
              </>
            )}
          </button>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#7B8596] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice, category, or amount…"
            className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-[#E2E7EF] bg-[#F5F7FA] focus:bg-white focus:border-[#0F6E56] focus:outline-none focus:ring-2 focus:ring-[#0F6E56]/15 text-sm text-[#0F172A]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="w-9 h-9 flex items-center justify-center rounded-lg text-[#7B8596] hover:text-[#0F172A] absolute right-1 top-1/2 -translate-y-1/2"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Category filter bar */}
        {allCategories.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('ALL')}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeCategory === 'ALL'
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-[#F5F7FA] text-[#5A6474] hover:text-[#0F172A]'
              }`}
            >
              All
            </button>
            {allCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeCategory === cat
                    ? 'bg-[#0F6E56] text-white'
                    : 'bg-[#F5F7FA] text-[#5A6474] hover:text-[#0F172A]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Summary line */}
      <div className="flex items-center justify-between px-1 text-xs text-[#5A6474] tabular-nums">
        <span>
          {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
          {activeCategory !== 'ALL' ? ` · ${activeCategory}` : ''}
        </span>
        <span className="font-mono font-semibold text-[#0F172A]">
          Total {formatCurrency(filteredTotal, currencySymbol)}
        </span>
      </div>

      {/* Ledger List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E2E7EF] rounded-2xl px-6 py-12 text-center space-y-1.5">
          <p className="text-sm font-medium text-[#0F172A]">No matching expenses</p>
          <p className="text-xs text-[#7B8596]">
            {search || activeCategory !== 'ALL'
              ? 'Try clearing your search or switching category filters.'
              : 'Entries you log will appear here and sync with your sheet.'}
          </p>
        </div>
      ) : groupedByDate ? (
        <div className="space-y-4">
          {groupedByDate.map((group) => (
            <section
              key={group.date}
              className="bg-white border border-[#E2E7EF] rounded-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-5 py-2.5 bg-[#F5F7FA]/80 border-b border-[#EDF0F5]">
                <h3 className="text-xs font-semibold text-[#5A6474]">
                  {formatDateHeading(group.date)}
                </h3>
                <span className="font-mono text-xs font-medium text-[#5A6474] tabular-nums">
                  {formatCurrency(group.subtotal, currencySymbol)}
                </span>
              </div>
              <div className="divide-y divide-[#EDF0F5]">
                {group.rows.map((row) => (
                  <button
                    key={row.rowNumber}
                    type="button"
                    onClick={() => onSelectExpense(row)}
                    className="w-full min-h-[60px] px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#F5F7FA] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-[15px] font-medium text-[#0F172A] truncate">
                        {row.invoice || row.category}
                      </div>
                      <div className="text-xs text-[#5A6474] truncate mt-0.5">
                        {row.category} · Row {row.rowNumber}
                      </div>
                    </div>
                    <div className="font-mono text-[15px] font-semibold text-[#0F172A] tabular-nums shrink-0">
                      {formatCurrency(row.amount, currencySymbol)}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <section className="bg-white border border-[#E2E7EF] rounded-2xl overflow-hidden divide-y divide-[#EDF0F5]">
          {filtered.map((row) => (
            <button
              key={row.rowNumber}
              type="button"
              onClick={() => onSelectExpense(row)}
              className="w-full min-h-[60px] px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#F5F7FA] transition-colors"
            >
              <div className="min-w-0">
                <div className="text-[15px] font-medium text-[#0F172A] truncate">
                  {row.invoice || row.category}
                </div>
                <div className="text-xs text-[#5A6474] truncate mt-0.5 tabular-nums">
                  {row.date} · {row.category}
                </div>
              </div>
              <div className="font-mono text-[15px] font-semibold text-[#0F172A] tabular-nums shrink-0">
                {formatCurrency(row.amount, currencySymbol)}
              </div>
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
