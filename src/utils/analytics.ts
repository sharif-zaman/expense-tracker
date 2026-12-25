import type { ExpenseRow } from '../types/expense';

export const CATEGORY_PALETTE = [
  '#0F6E56', // Deep emerald
  '#2B6CB0', // Steel blue
  '#B45309', // Warm amber
  '#6D54A3', // Muted indigo
  '#B84A39', // Terracotta
  '#0E7490', // Slate teal
  '#475569', // Cool slate
  '#9A3412', // Rust
  '#4D7C0F', // Olive
  '#9D174D', // Berry
];

export function getCategoryColor(category: string, allCategories: string[]): string {
  const idx = allCategories.indexOf(category);
  if (idx >= 0) {
    return CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length];
  }
  let hash = 0;
  for (let i = 0; i < category.length; i++) {
    hash = (hash * 31 + category.charCodeAt(i)) >>> 0;
  }
  return CATEGORY_PALETTE[hash % CATEGORY_PALETTE.length];
}

export function formatCurrency(amount: number, symbol = '$', compact = false): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (compact && abs >= 1000) {
    const k = abs / 1000;
    return `${sign}${symbol}${k >= 100 ? k.toFixed(0) : k.toFixed(1)}k`;
  }
  return `${sign}${symbol}${abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getYesterdayISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getCurrentMonthKey(): string {
  return getTodayISO().slice(0, 7);
}

export function getMonthKey(dateISO: string): string {
  if (/^\d{4}-\d{2}/.test(dateISO)) {
    return dateISO.slice(0, 7);
  }
  return 'Unknown';
}

export function formatMonthLabel(monthKey: string, style: 'short' | 'long' = 'long'): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  if (style === 'short') {
    return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  }
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatMonthOnlyShort(monthKey: string): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short' });
}

export function formatDateHeading(dateISO: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return dateISO || 'Undated';
  const today = getTodayISO();
  const yesterday = getYesterdayISO();
  const [y, m, day] = dateISO.split('-').map(Number);
  const d = new Date(y, m - 1, day);
  const formatted = d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  if (dateISO === today) return `Today · ${formatted}`;
  if (dateISO === yesterday) return `Yesterday · ${formatted}`;
  return formatted;
}

export function formatShortDate(dateISO: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return dateISO || '—';
  const [y, m, day] = dateISO.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function getDaysInMonth(monthKey: string): number {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return 30;
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function getAvailableMonths(expenses: ExpenseRow[]): string[] {
  const set = new Set<string>();
  const current = getCurrentMonthKey();
  set.add(current);
  for (const e of expenses) {
    const mk = getMonthKey(e.date);
    if (mk !== 'Unknown') set.add(mk);
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function getSortedCategories(expenses: ExpenseRow[]): string[] {
  const counts = new Map<string, number>();
  for (const e of expenses) {
    const cat = e.category.trim() || 'Uncategorized';
    counts.set(cat, (counts.get(cat) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([cat]) => cat);
}

export interface CategorySummary {
  category: string;
  total: number;
  count: number;
  percentage: number;
  color: string;
}

export function computeCategoryBreakdown(
  monthExpenses: ExpenseRow[],
  allCategories: string[],
): CategorySummary[] {
  const map = new Map<string, { total: number; count: number }>();
  let grandTotal = 0;

  for (const e of monthExpenses) {
    const cat = e.category.trim() || 'Uncategorized';
    const prev = map.get(cat) ?? { total: 0, count: 0 };
    map.set(cat, { total: prev.total + e.amount, count: prev.count + 1 });
    grandTotal += e.amount;
  }

  return Array.from(map.entries())
    .map(([category, data]) => ({
      category,
      total: Math.round(data.total * 100) / 100,
      count: data.count,
      percentage: grandTotal > 0 ? (data.total / grandTotal) * 100 : 0,
      color: getCategoryColor(category, allCategories),
    }))
    .sort((a, b) => b.total - a.total);
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  total: number;
  count: number;
}

export function computeMonthlyTrend(expenses: ExpenseRow[], maxMonths = 12): MonthlyTrendPoint[] {
  const map = new Map<string, { total: number; count: number }>();
  for (const e of expenses) {
    const mk = getMonthKey(e.date);
    if (mk === 'Unknown') continue;
    const prev = map.get(mk) ?? { total: 0, count: 0 };
    map.set(mk, { total: prev.total + e.amount, count: prev.count + 1 });
  }

  const keys = Array.from(map.keys()).sort((a, b) => a.localeCompare(b));
  const sliced = keys.slice(-maxMonths);
  return sliced.map((mk) => {
    const data = map.get(mk)!;
    return {
      monthKey: mk,
      label: formatMonthLabel(mk, 'short'),
      total: Math.round(data.total * 100) / 100,
      count: data.count,
    };
  });
}

export interface DailyPacePoint {
  day: number;
  label: string;
  daily: number;
  cumulative: number | null;
  budgetPace: number | null;
}

export function computeDailyPace(
  monthExpenses: ExpenseRow[],
  monthKey: string,
  monthlyBudget: number,
): DailyPacePoint[] {
  const daysInMonth = getDaysInMonth(monthKey);
  const dailyMap = new Map<number, number>();
  for (const e of monthExpenses) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(e.date)) {
      const day = Number(e.date.slice(8, 10));
      dailyMap.set(day, (dailyMap.get(day) ?? 0) + e.amount);
    }
  }

  let running = 0;
  const points: DailyPacePoint[] = [];
  const isCurrentMonth = monthKey === getCurrentMonthKey();
  const todayDay = new Date().getDate();

  for (let d = 1; d <= daysInMonth; d++) {
    const daily = Math.round((dailyMap.get(d) ?? 0) * 100) / 100;
    running = Math.round((running + daily) * 100) / 100;
    const isFutureEmpty = isCurrentMonth && d > todayDay && daily === 0;
    points.push({
      day: d,
      label: String(d),
      daily,
      cumulative: isFutureEmpty ? null : running,
      budgetPace:
        monthlyBudget > 0 ? Math.round(((monthlyBudget * d) / daysInMonth) * 100) / 100 : null,
    });
  }
  return points;
}

export interface PivotTableData {
  months: string[];
  categories: string[];
  cells: Record<string, Record<string, number>>;
  rowTotals: Record<string, number>;
  colTotals: Record<string, number>;
  grandTotal: number;
}

/** Mirrors the pivot table from columns F:H of the user's Payment Log sheet. */
export function computePivotTable(expenses: ExpenseRow[]): PivotTableData {
  const monthsSet = new Set<string>();
  const categoriesSet = new Set<string>();
  const cells: Record<string, Record<string, number>> = {};
  const rowTotals: Record<string, number> = {};
  const colTotals: Record<string, number> = {};
  let grandTotal = 0;

  for (const e of expenses) {
    const mk = getMonthKey(e.date);
    if (mk === 'Unknown') continue;
    const cat = e.category.trim() || 'Uncategorized';
    monthsSet.add(mk);
    categoriesSet.add(cat);
    if (!cells[cat]) cells[cat] = {};
    cells[cat][mk] = Math.round(((cells[cat][mk] ?? 0) + e.amount) * 100) / 100;
    rowTotals[cat] = Math.round(((rowTotals[cat] ?? 0) + e.amount) * 100) / 100;
    colTotals[mk] = Math.round(((colTotals[mk] ?? 0) + e.amount) * 100) / 100;
    grandTotal = Math.round((grandTotal + e.amount) * 100) / 100;
  }

  const months = Array.from(monthsSet).sort((a, b) => b.localeCompare(a));
  const categories = Array.from(categoriesSet).sort(
    (a, b) => (rowTotals[b] ?? 0) - (rowTotals[a] ?? 0) || a.localeCompare(b),
  );

  return { months, categories, cells, rowTotals, colTotals, grandTotal };
}

export function getSuggestedInvoices(expenses: ExpenseRow[]): string[] {
  const seen = new Map<string, number>();
  for (const e of expenses) {
    const inv = e.invoice.trim();
    if (!inv) continue;
    seen.set(inv, (seen.get(inv) ?? 0) + 1);
  }
  return Array.from(seen.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 25)
    .map(([inv]) => inv);
}

export function getInvoiceCategoryLookup(expenses: ExpenseRow[]): Record<string, string> {
  const map: Record<string, Record<string, number>> = {};
  for (const e of expenses) {
    const inv = e.invoice.trim().toLowerCase();
    const cat = e.category.trim();
    if (!inv || !cat) continue;
    if (!map[inv]) map[inv] = {};
    map[inv][cat] = (map[inv][cat] ?? 0) + 1;
  }
  const result: Record<string, string> = {};
  for (const [inv, counts] of Object.entries(map)) {
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    if (top) result[inv] = top[0];
  }
  return result;
}
