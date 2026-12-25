import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, Loader2, Plus, Trash2 } from 'lucide-react';
import type { ExpenseInput, ExpenseRow } from '../types/expense';
import { getTodayISO, getYesterdayISO } from '../utils/analytics';

interface ExpenseFormProps {
  mode: 'create' | 'edit';
  initialRow?: ExpenseRow;
  existingCategories: string[];
  suggestedInvoices: string[];
  invoiceCategoryLookup: Record<string, string>;
  currencySymbol: string;
  nextEmptyRow?: number;
  hasExtraSideData?: boolean;
  onSubmit: (input: ExpenseInput) => Promise<boolean>;
  onDelete?: (row: ExpenseRow) => void;
  onCancel?: () => void;
}

const STARTER_CATEGORY_CHIPS = [
  'Groceries',
  'Dining',
  'Transport',
  'Bills',
  'Shopping',
  'Health',
  'Travel',
  'Other',
];

const QUICK_AMOUNTS = [10, 20, 50, 100];

export function ExpenseForm({
  mode,
  initialRow,
  existingCategories,
  suggestedInvoices,
  invoiceCategoryLookup,
  currencySymbol,
  nextEmptyRow,
  hasExtraSideData,
  onSubmit,
  onDelete,
  onCancel,
}: ExpenseFormProps) {
  const [date, setDate] = useState(initialRow?.date || getTodayISO());
  const [amountStr, setAmountStr] = useState(
    initialRow ? String(initialRow.amount) : '',
  );
  const [invoice, setInvoice] = useState(initialRow?.invoice || '');
  const [category, setCategory] = useState(
    initialRow?.category || existingCategories[0] || '',
  );
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const amountRef = useRef<HTMLInputElement | null>(null);
  const newCatRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (mode === 'create' && !category && existingCategories.length > 0) {
      setCategory(existingCategories[0]);
    }
  }, [existingCategories, mode, category]);

  useEffect(() => {
    if (isAddingCategory) {
      newCatRef.current?.focus();
    }
  }, [isAddingCategory]);

  const categoryOptions = useMemo(() => {
    const base =
      existingCategories.length > 0 ? existingCategories : STARTER_CATEGORY_CHIPS;
    const merged = new Set<string>([...base, ...customCategories]);
    if (category.trim()) merged.add(category.trim());
    return Array.from(merged);
  }, [existingCategories, customCategories, category]);

  const todayISO = getTodayISO();
  const yesterdayISO = getYesterdayISO();

  const handleInvoiceChange = (value: string) => {
    setInvoice(value);
    if (mode === 'create') {
      const match = invoiceCategoryLookup[value.trim().toLowerCase()];
      if (match) {
        setCategory(match);
      }
    }
  };

  const handleAddCustomCategory = () => {
    const cleaned = newCategoryInput.trim();
    if (!cleaned) {
      setIsAddingCategory(false);
      return;
    }
    setCustomCategories((prev) => (prev.includes(cleaned) ? prev : [...prev, cleaned]));
    setCategory(cleaned);
    setNewCategoryInput('');
    setIsAddingCategory(false);
  };

  const handleQuickAddAmount = (delta: number) => {
    const current = parseFloat(amountStr);
    const next = (Number.isFinite(current) && current > 0 ? current : 0) + delta;
    setAmountStr(next % 1 === 0 ? String(next) : next.toFixed(2));
    setError(null);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = parseFloat(amountStr);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter an amount greater than 0.');
      amountRef.current?.focus();
      return;
    }
    if (!date) {
      setError('Choose a date for this expense.');
      return;
    }
    const finalCategory = category.trim() || 'Uncategorized';

    setIsSubmitting(true);
    try {
      const ok = await onSubmit({
        date,
        amount: Math.round(parsedAmount * 100) / 100,
        invoice: invoice.trim(),
        category: finalCategory,
      });

      if (ok && mode === 'create') {
        setAmountStr('');
        setInvoice('');
        setJustSaved(true);
        setTimeout(() => setJustSaved(false), 2200);
        // Keep date and category selected for rapid consecutive entries
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const datalistId = mode === 'create' ? 'invoice-suggestions-create' : 'invoice-suggestions-edit';

  return (
    <form onSubmit={handleFormSubmit} className="space-y-5">
      {error && (
        <div
          role="alert"
          className="bg-[#FEF3F2] border border-[#FECDCA] rounded-xl px-4 py-3 text-sm text-[#B42318]"
        >
          {error}
        </div>
      )}

      {/* Amount Field */}
      <div className="bg-white border border-[#E2E7EF] rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={`amount-${mode}`} className="text-xs font-semibold text-[#5A6474]">
            Amount
          </label>
          <span className="text-xs text-[#7B8596] tabular-nums">
            {mode === 'edit' && initialRow
              ? `Row ${initialRow.rowNumber} · A:D`
              : nextEmptyRow
                ? `Next row ${nextEmptyRow}${hasExtraSideData ? ' · pivot safe' : ''}`
                : 'Columns A:D'}
          </span>
        </div>

        <div className="flex items-baseline gap-2 border-b border-[#EDF0F5] pb-3 focus-within:border-[#0F6E56] transition-colors">
          <span className="text-2xl sm:text-3xl font-semibold text-[#5A6474] select-none">
            {currencySymbol}
          </span>
          <input
            ref={amountRef}
            id={`amount-${mode}`}
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={amountStr}
            onChange={(e) => {
              setAmountStr(e.target.value);
              if (error) setError(null);
            }}
            placeholder="0.00"
            autoComplete="off"
            className="w-full font-mono text-4xl sm:text-[42px] font-semibold tabular-nums text-[#0F172A] placeholder:text-[#C5CDD8] bg-transparent focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-0.5">
          {QUICK_AMOUNTS.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => handleQuickAddAmount(val)}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#F5F7FA] hover:bg-[#E7F3EF] hover:text-[#0F6E56] text-xs font-mono font-semibold text-[#0F172A] tabular-nums transition-colors whitespace-nowrap shrink-0"
            >
              +{currencySymbol}
              {val}
            </button>
          ))}
          {amountStr && (
            <button
              type="button"
              onClick={() => setAmountStr('')}
              className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-[#7B8596] hover:text-[#0F172A] hover:bg-[#F5F7FA] transition-colors whitespace-nowrap shrink-0 ml-auto"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Date & Invoice */}
      <div className="bg-white border border-[#E2E7EF] rounded-2xl p-5 space-y-5">
        {/* Date */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={`date-${mode}`} className="text-xs font-semibold text-[#5A6474]">
              Date
            </label>
            <div className="flex items-center gap-1 bg-[#F5F7FA] p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setDate(todayISO)}
                className={`min-h-[34px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  date === todayISO
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#5A6474] hover:text-[#0F172A]'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setDate(yesterdayISO)}
                className={`min-h-[34px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  date === yesterdayISO
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#5A6474] hover:text-[#0F172A]'
                }`}
              >
                Yesterday
              </button>
            </div>
          </div>
          <div className="relative">
            <Calendar
              className="w-4 h-4 text-[#7B8596] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id={`date-${mode}`}
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[#E2E7EF] bg-[#F5F7FA] focus:bg-white focus:border-[#0F6E56] focus:outline-none focus:ring-2 focus:ring-[#0F6E56]/15 text-[15px] font-medium text-[#0F172A] tabular-nums"
            />
          </div>
        </div>

        {/* Invoice / Description */}
        <div className="space-y-2">
          <label htmlFor={`invoice-${mode}`} className="text-xs font-semibold text-[#5A6474] block">
            Invoice / description
          </label>
          <input
            id={`invoice-${mode}`}
            type="text"
            list={datalistId}
            value={invoice}
            onChange={(e) => handleInvoiceChange(e.target.value)}
            placeholder="Merchant, receipt, or short note"
            className="w-full min-h-[48px] px-4 rounded-xl border border-[#E2E7EF] bg-[#F5F7FA] focus:bg-white focus:border-[#0F6E56] focus:outline-none focus:ring-2 focus:ring-[#0F6E56]/15 text-[15px] text-[#0F172A] placeholder:text-[#8E98A8]"
          />
          {suggestedInvoices.length > 0 && (
            <datalist id={datalistId}>
              {suggestedInvoices.map((inv) => (
                <option key={inv} value={inv} />
              ))}
            </datalist>
          )}
        </div>

        {/* Category */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#5A6474]">Category</span>
            {existingCategories.length === 0 && (
              <span className="text-xs text-[#7B8596]">Tap a suggestion or add your own</span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {categoryOptions.map((cat) => {
              const isSelected = category.trim().toLowerCase() === cat.toLowerCase();
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[42px] px-3.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#0F6E56] text-white'
                      : 'bg-[#F5F7FA] text-[#0F172A] hover:bg-[#EEF1F6]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}

            {isAddingCategory ? (
              <div className="flex items-center gap-1.5">
                <input
                  ref={newCatRef}
                  type="text"
                  value={newCategoryInput}
                  onChange={(e) => setNewCategoryInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomCategory();
                    } else if (e.key === 'Escape') {
                      setIsAddingCategory(false);
                      setNewCategoryInput('');
                    }
                  }}
                  placeholder="Category name"
                  className="w-36 min-h-[42px] px-3 rounded-xl border border-[#0F6E56] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F6E56]/15"
                />
                <button
                  type="button"
                  onClick={handleAddCustomCategory}
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#0F172A] text-white text-sm font-medium whitespace-nowrap"
                >
                  Add
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsAddingCategory(true)}
                className="min-h-[42px] px-3.5 rounded-xl border border-dashed border-[#C5CDD8] text-sm font-medium text-[#5A6474] hover:border-[#0F6E56] hover:text-[#0F6E56] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                New
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Submit & Actions */}
      <div className="space-y-2.5 pt-1">
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full min-h-[52px] rounded-2xl bg-[#0F6E56] hover:bg-[#0C5A46] active:scale-[0.99] text-white text-[15px] font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              Saving to sheet…
            </>
          ) : justSaved && mode === 'create' ? (
            <>
              <Check className="w-5 h-5" aria-hidden="true" />
              Added to Payment Log
            </>
          ) : mode === 'edit' ? (
            'Save changes'
          ) : (
            'Add expense'
          )}
        </button>

        {mode === 'edit' && (
          <div className="flex items-center gap-2.5">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="flex-1 min-h-[46px] rounded-xl border border-[#E2E7EF] bg-white hover:bg-[#F5F7FA] text-sm font-medium text-[#0F172A] transition-colors"
              >
                Cancel
              </button>
            )}
            {onDelete && initialRow && (
              <button
                type="button"
                onClick={() => onDelete(initialRow)}
                className="flex-1 min-h-[46px] rounded-xl border border-[#FECDCA] bg-[#FEF3F2] hover:bg-[#FEE4E2] text-sm font-medium text-[#B42318] inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Delete row
              </button>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
