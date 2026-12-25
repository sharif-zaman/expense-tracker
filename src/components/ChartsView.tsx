import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { BudgetPreferences, ExpenseRow } from '../types/expense';
import {
  computeCategoryBreakdown,
  computeDailyPace,
  computeMonthlyTrend,
  computePivotTable,
  formatCurrency,
  formatMonthLabel,
} from '../utils/analytics';

interface ChartsViewProps {
  expenses: ExpenseRow[];
  monthExpenses: ExpenseRow[];
  selectedMonth: string;
  allCategories: string[];
  budgetPrefs: BudgetPreferences;
  onSelectMonth: (monthKey: string) => void;
  onFilterCategory: (category: string) => void;
}

export function ChartsView({
  expenses,
  monthExpenses,
  selectedMonth,
  allCategories,
  budgetPrefs,
  onSelectMonth,
  onFilterCategory,
}: ChartsViewProps) {
  const sym = budgetPrefs.currencySymbol;
  const budget = budgetPrefs.monthlyBudget;
  const monthTotal = monthExpenses.reduce((sum, e) => sum + e.amount, 0);

  const categoryBreakdown = computeCategoryBreakdown(monthExpenses, allCategories);
  const monthlyTrend = computeMonthlyTrend(expenses, 12);
  const dailyPace = computeDailyPace(monthExpenses, selectedMonth, budget);
  const pivot = computePivotTable(expenses);

  if (expenses.length === 0) {
    return (
      <div className="bg-white border border-[#E2E7EF] rounded-2xl px-6 py-16 text-center space-y-2">
        <h2 className="text-base font-semibold text-[#0F172A]">No chart data yet</h2>
        <p className="text-sm text-[#5A6474] max-w-sm mx-auto">
          Once your Payment Log spreadsheet has expense rows, your monthly trend, category share,
          daily pace, and pivot table will render here automatically.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Monthly Trend Bar Chart */}
      <section className="bg-white border border-[#E2E7EF] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Monthly spending trend</h2>
            <p className="text-xs text-[#7B8596] mt-0.5">
              Tap a bar to switch the active month
              {budget > 0 ? ` · Dashed line shows ${formatCurrency(budget, sym)} budget` : ''}
            </p>
          </div>
          {monthlyTrend.length > 0 && (
            <span className="font-mono text-xs text-[#5A6474] tabular-nums">
              Avg{' '}
              {formatCurrency(
                monthlyTrend.reduce((s, p) => s + p.total, 0) / monthlyTrend.length,
                sym,
              )}
              /mo
            </span>
          )}
        </div>

        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={monthlyTrend}
              margin={{ top: 10, right: 8, left: -8, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EDF0F5" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#5A6474', fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#7B8596', fontSize: 11 }}
                tickFormatter={(v) => formatCurrency(Number(v), sym, true)}
                width={56}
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
                formatter={(value) => [formatCurrency(Number(value ?? 0), sym), 'Total']}
              />
              {budget > 0 && (
                <ReferenceLine
                  y={budget}
                  stroke="#B45309"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                />
              )}
              <Bar
                dataKey="total"
                radius={[6, 6, 0, 0]}
                maxBarSize={42}
                className="cursor-pointer"
                onClick={(data) => {
                  const payload = data?.payload as { monthKey?: string } | undefined;
                  if (payload?.monthKey) {
                    onSelectMonth(payload.monthKey);
                  }
                }}
              >
                {monthlyTrend.map((point) => (
                  <Cell
                    key={point.monthKey}
                    fill={
                      point.monthKey === selectedMonth
                        ? '#0F6E56'
                        : budget > 0 && point.total > budget
                          ? '#D98A7C'
                          : '#B9C7C2'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Two-Column Breakdown: Category Donut + Daily Spending Pace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Category Donut + Table */}
        <section className="lg:col-span-6 bg-white border border-[#E2E7EF] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Category breakdown</h2>
              <p className="text-xs text-[#7B8596] mt-0.5">
                {formatMonthLabel(selectedMonth, 'long')}
              </p>
            </div>
            <span className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
              {formatCurrency(monthTotal, sym)}
            </span>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#7B8596]">
              No expenses logged in {formatMonthLabel(selectedMonth, 'long')}.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="total"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {categoryBreakdown.map((item) => (
                        <Cell key={item.category} fill={item.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2E7EF',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                      formatter={(value) => [formatCurrency(Number(value ?? 0), sym), 'Spent']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="divide-y divide-[#EDF0F5] border-t border-[#EDF0F5]">
                {categoryBreakdown.map((item) => {
                  const catBudget = budgetPrefs.categoryBudgets[item.category] ?? 0;
                  const catRatio = catBudget > 0 ? item.total / catBudget : 0;
                  const isOver = catBudget > 0 && item.total > catBudget;
                  return (
                    <button
                      key={item.category}
                      type="button"
                      onClick={() => onFilterCategory(item.category)}
                      className="w-full py-3 text-left hover:bg-[#F5F7FA] -mx-2 px-2 rounded-lg transition-colors space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2 min-w-0 text-sm font-medium text-[#0F172A]">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: item.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.category}</span>
                          <span className="text-xs font-normal text-[#7B8596] tabular-nums shrink-0">
                            {item.count}
                          </span>
                        </span>
                        <span className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums shrink-0">
                          {formatCurrency(item.total, sym)}{' '}
                          <span className="text-xs font-normal text-[#7B8596]">
                            {item.percentage.toFixed(0)}%
                          </span>
                        </span>
                      </div>

                      {catBudget > 0 && (
                        <div className="space-y-1">
                          <div className="h-1.5 w-full rounded-full bg-[#EEF1F6] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, catRatio * 100)}%`,
                                backgroundColor: isOver ? '#B42318' : item.color,
                              }}
                            />
                          </div>
                          <div className="flex justify-between text-[11px] tabular-nums">
                            <span className={isOver ? 'text-[#B42318] font-medium' : 'text-[#7B8596]'}>
                              {isOver
                                ? `Over by ${formatCurrency(item.total - catBudget, sym)}`
                                : `${formatCurrency(catBudget - item.total, sym)} remaining`}
                            </span>
                            <span className="text-[#7B8596]">
                              Cap {formatCurrency(catBudget, sym)}
                            </span>
                          </div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Daily Spending Pace */}
        <section className="lg:col-span-6 bg-white border border-[#E2E7EF] rounded-2xl p-5 sm:p-6 flex flex-col space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Daily spending pace</h2>
            <p className="text-xs text-[#7B8596] mt-0.5">
              Bars show daily totals; line tracks cumulative spend
              {budget > 0 ? ' vs linear budget pace' : ''}
            </p>
          </div>

          <div className="h-72 lg:flex-1 lg:min-h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={dailyPace}
                margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EDF0F5" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#7B8596', fontSize: 11 }}
                  interval={4}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#7B8596', fontSize: 11 }}
                  tickFormatter={(v) => formatCurrency(Number(v), sym, true)}
                  width={56}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E7EF',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  labelFormatter={(label) => `Day ${label}`}
                  formatter={(value, name) => {
                    const label =
                      name === 'daily'
                        ? 'Daily total'
                        : name === 'cumulative'
                          ? 'Cumulative'
                          : 'Budget pace';
                    return [formatCurrency(Number(value ?? 0), sym), label];
                  }}
                />
                <Bar dataKey="daily" fill="#C7DAD3" radius={[3, 3, 0, 0]} maxBarSize={14} />
                <Area
                  type="monotone"
                  dataKey="cumulative"
                  stroke="#0F6E56"
                  strokeWidth={2}
                  fill="#0F6E56"
                  fillOpacity={0.08}
                  connectNulls={false}
                  dot={false}
                />
                {budget > 0 && (
                  <Line
                    type="linear"
                    dataKey="budgetPace"
                    stroke="#B45309"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Mobile-Friendly Pivot Table (mirrors columns F:H of Payment Log) */}
      {pivot.categories.length > 0 && pivot.months.length > 0 && (
        <section className="bg-white border border-[#E2E7EF] rounded-2xl overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-[#EDF0F5]">
            <h2 className="text-base font-semibold text-[#0F172A]">Category by month summary</h2>
            <p className="text-xs text-[#7B8596] mt-0.5">
              Same pivot breakdown as your spreadsheet&apos;s summary table (scroll horizontally on
              mobile)
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[#F5F7FA] text-[#5A6474] text-xs">
                  <th className="sticky left-0 z-10 bg-[#F5F7FA] text-left font-semibold px-4 sm:px-6 py-3 border-b border-[#E2E7EF] whitespace-nowrap">
                    Category
                  </th>
                  {pivot.months.map((mk) => (
                    <th
                      key={mk}
                      className={`text-right font-semibold px-3.5 py-3 border-b border-[#E2E7EF] whitespace-nowrap tabular-nums ${
                        mk === selectedMonth ? 'text-[#0F6E56]' : ''
                      }`}
                    >
                      {formatMonthLabel(mk, 'short')}
                    </th>
                  ))}
                  <th className="text-right font-semibold px-4 sm:px-6 py-3 border-b border-[#E2E7EF] text-[#0F172A] whitespace-nowrap tabular-nums">
                    Grand total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F5]">
                {pivot.categories.map((cat) => (
                  <tr key={cat} className="hover:bg-[#F5F7FA]/60">
                    <td className="sticky left-0 z-10 bg-white font-medium text-[#0F172A] px-4 sm:px-6 py-3 whitespace-nowrap">
                      {cat}
                    </td>
                    {pivot.months.map((mk) => {
                      const val = pivot.cells[cat]?.[mk] ?? 0;
                      return (
                        <td
                          key={mk}
                          className={`text-right font-mono text-xs px-3.5 py-3 whitespace-nowrap tabular-nums ${
                            val > 0 ? 'text-[#0F172A]' : 'text-[#A0A8B6]'
                          }`}
                        >
                          {val > 0 ? formatCurrency(val, sym) : '—'}
                        </td>
                      );
                    })}
                    <td className="text-right font-mono text-xs font-semibold text-[#0F172A] px-4 sm:px-6 py-3 whitespace-nowrap tabular-nums">
                      {formatCurrency(pivot.rowTotals[cat] ?? 0, sym)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#F5F7FA] font-semibold">
                  <td className="sticky left-0 z-10 bg-[#F5F7FA] text-[#0F172A] px-4 sm:px-6 py-3 border-t border-[#E2E7EF] whitespace-nowrap">
                    Grand total
                  </td>
                  {pivot.months.map((mk) => (
                    <td
                      key={mk}
                      className="text-right font-mono text-xs text-[#0F172A] px-3.5 py-3 border-t border-[#E2E7EF] whitespace-nowrap tabular-nums"
                    >
                      {formatCurrency(pivot.colTotals[mk] ?? 0, sym)}
                    </td>
                  ))}
                  <td className="text-right font-mono text-xs text-[#0F6E56] px-4 sm:px-6 py-3 border-t border-[#E2E7EF] whitespace-nowrap tabular-nums">
                    {formatCurrency(pivot.grandTotal, sym)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
