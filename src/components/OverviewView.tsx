import { ArrowRight, Plus, SlidersHorizontal } from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { BudgetPreferences, ExpenseRow } from '../types/expense';
import {
  computeCategoryBreakdown,
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
  getCurrentMonthKey,
  getDaysInMonth,
} from '../utils/analytics';

interface OverviewViewProps {
  selectedMonth: string;
  monthExpenses: ExpenseRow[];
  prevMonthTotal: number;
  allCategories: string[];
  budgetPrefs: BudgetPreferences;
  onAddClick: () => void;
  onViewCharts: () => void;
  onViewLog: () => void;
  onOpenSettings: () => void;
  onSelectExpense: (row: ExpenseRow) => void;
  onFilterCategory: (category: string) => void;
}

export function OverviewView({
  selectedMonth,
  monthExpenses,
  prevMonthTotal,
  allCategories,
  budgetPrefs,
  onAddClick,
  onViewCharts,
  onViewLog,
  onOpenSettings,
  onSelectExpense,
  onFilterCategory,
}: OverviewViewProps) {
  const sym = budgetPrefs.currencySymbol;
  const totalSpent = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const categories = computeCategoryBreakdown(monthExpenses, allCategories);

  const isCurrentMonth = selectedMonth === getCurrentMonthKey();
  const daysElapsed = isCurrentMonth
    ? Math.max(1, new Date().getDate())
    : getDaysInMonth(selectedMonth);
  const dailyAvg = monthExpenses.length > 0 ? totalSpent / daysElapsed : 0;
  const topCategory = categories[0] ?? null;

  const budget = budgetPrefs.monthlyBudget;
  const hasBudget = budget > 0;
  const budgetRatio = hasBudget ? totalSpent / budget : 0;
  const budgetRemaining = hasBudget ? budget - totalSpent : 0;
  const isOverBudget = hasBudget && totalSpent > budget;
  const isNearBudget = hasBudget && !isOverBudget && budgetRatio >= 0.8;

  const diffVsPrev = prevMonthTotal > 0 ? totalSpent - prevMonthTotal : null;
  const diffPercent =
    prevMonthTotal > 0 ? ((totalSpent - prevMonthTotal) / prevMonthTotal) * 100 : null;

  const recentEntries = [...monthExpenses]
    .sort((a, b) => b.date.localeCompare(a.date) || b.rowNumber - a.rowNumber)
    .slice(0, 6);

  const chartData = categories.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Primary Monthly Spend Summary + Budget Pace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-7 bg-white border border-[#E2E7EF] rounded-2xl p-6 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-[#5A6474]">
                {formatMonthLabel(selectedMonth, 'long')}
              </span>
              {diffVsPrev !== null && diffPercent !== null && (
                <span className="text-xs font-medium text-[#5A6474] tabular-nums">
                  {diffVsPrev >= 0 ? '+' : ''}
                  {diffPercent.toFixed(0)}% vs prev month
                </span>
              )}
            </div>

            <div className="font-mono text-[clamp(2rem,5vw,2.75rem)] font-semibold tracking-[-0.03em] text-[#0F172A] tabular-nums leading-tight">
              {formatCurrency(totalSpent, sym)}
            </div>

            {hasBudget ? (
              <p className="text-sm text-[#5A6474]">
                {isOverBudget ? (
                  <span className="font-semibold text-[#B42318]">
                    Over budget by {formatCurrency(Math.abs(budgetRemaining), sym)}
                  </span>
                ) : isNearBudget ? (
                  <span className="font-semibold text-[#B45309]">
                    Near limit · {formatCurrency(budgetRemaining, sym)} left
                  </span>
                ) : (
                  <span className="font-medium text-[#0F6E56]">
                    On track · {formatCurrency(budgetRemaining, sym)} left
                  </span>
                )}{' '}
                <span className="tabular-nums">of {formatCurrency(budget, sym)}</span>
              </p>
            ) : (
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F6E56] hover:underline"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                Set a monthly budget target
              </button>
            )}
          </div>

          {hasBudget && (
            <div className="space-y-2">
              <div className="h-2.5 w-full rounded-full bg-[#EEF1F6] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isOverBudget
                      ? 'bg-[#B42318]'
                      : isNearBudget
                        ? 'bg-[#B45309]'
                        : 'bg-[#0F6E56]'
                  }`}
                  style={{ width: `${Math.min(100, budgetRatio * 100)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-[#7B8596] tabular-nums">
                <span>{(budgetRatio * 100).toFixed(0)}% of budget used</span>
                <span>
                  {isCurrentMonth
                    ? `Day ${daysElapsed} of ${getDaysInMonth(selectedMonth)}`
                    : `${getDaysInMonth(selectedMonth)} days`}
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#EDF0F5]">
            <div className="min-w-0">
              <div className="text-xs text-[#7B8596]">Entries</div>
              <div className="font-mono text-base sm:text-lg font-semibold text-[#0F172A] tabular-nums mt-0.5">
                {monthExpenses.length}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-xs text-[#7B8596]">Daily avg</div>
              <div className="font-mono text-base sm:text-lg font-semibold text-[#0F172A] tabular-nums mt-0.5 truncate">
                {formatCurrency(dailyAvg, sym)}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-xs text-[#7B8596]">Top category</div>
              <div className="text-sm sm:text-base font-semibold text-[#0F172A] truncate mt-0.5">
                {topCategory ? topCategory.category : '—'}
              </div>
            </div>
          </div>
        </section>

        {/* Category Mini Chart */}
        <section className="lg:col-span-5 bg-white border border-[#E2E7EF] rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-semibold text-[#0F172A]">Top categories</h2>
            <button
              type="button"
              onClick={onViewCharts}
              className="text-xs font-medium text-[#0F6E56] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              All charts
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {chartData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 space-y-2">
              <p className="text-sm font-medium text-[#0F172A]">No spending logged yet</p>
              <p className="text-xs text-[#7B8596] max-w-[220px]">
                Add an expense for {formatMonthLabel(selectedMonth, 'long')} to see your category
                breakdown.
              </p>
              <button
                type="button"
                onClick={onAddClick}
                className="mt-2 min-h-[42px] px-4 rounded-xl bg-[#0F6E56] hover:bg-[#0C5A46] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add expense
              </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col gap-4">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ top: 0, right: 12, left: 0, bottom: 0 }}
                  >
                    <XAxis type="number" hide />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={92}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#0F172A', fontSize: 12 }}
                    />
                    <Tooltip
                      cursor={{ fill: '#F5F7FA' }}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2E7EF',
                        borderRadius: '10px',
                        fontSize: '12px',
                        boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                      }}
                      formatter={(value) => [
                        formatCurrency(Number(value ?? 0), sym),
                        'Spent',
                      ]}
                    />
                    <Bar
                      dataKey="total"
                      radius={[0, 6, 6, 0]}
                      barSize={18}
                      onClick={(entry) => {
                        const payload = entry?.payload as { category?: string } | undefined;
                        if (payload?.category) {
                          onFilterCategory(payload.category);
                        }
                      }}
                      className="cursor-pointer"
                    >
                      {chartData.map((item) => (
                        <Cell key={item.category} fill={item.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="divide-y divide-[#EDF0F5] border-t border-[#EDF0F5] pt-1">
                {chartData.slice(0, 3).map((item) => (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() => onFilterCategory(item.category)}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#F5F7FA] -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <span className="flex items-center gap-2 min-w-0 text-sm text-[#0F172A]">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.category}</span>
                    </span>
                    <span className="font-mono text-xs font-medium text-[#5A6474] tabular-nums shrink-0">
                      {formatCurrency(item.total, sym)} · {item.percentage.toFixed(0)}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Recent Entries */}
      <section className="bg-white border border-[#E2E7EF] rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#EDF0F5]">
          <h2 className="text-sm font-semibold text-[#0F172A]">Recent entries</h2>
          {monthExpenses.length > 0 && (
            <button
              type="button"
              onClick={onViewLog}
              className="text-xs font-medium text-[#0F6E56] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              View full log ({monthExpenses.length})
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {recentEntries.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <p className="text-sm font-medium text-[#0F172A]">
              No expenses recorded in {formatMonthLabel(selectedMonth, 'long')}
            </p>
            <p className="text-xs text-[#7B8596]">
              Tap Add Expense to write your first entry directly to your Google Sheet.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EDF0F5]">
            {recentEntries.map((row) => (
              <button
                key={row.rowNumber}
                type="button"
                onClick={() => onSelectExpense(row)}
                className="w-full min-h-[60px] px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#F5F7FA] transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[15px] font-medium text-[#0F172A] truncate">
                    {row.invoice || row.category}
                  </div>
                  <div className="text-xs text-[#5A6474] truncate mt-0.5 tabular-nums">
                    {formatShortDate(row.date)} · {row.category}
                  </div>
                </div>
                <div className="font-mono text-[15px] font-semibold text-[#0F172A] tabular-nums shrink-0">
                  {formatCurrency(row.amount, sym)}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
