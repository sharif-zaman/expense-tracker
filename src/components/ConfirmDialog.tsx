import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import type { ConfirmDialogState } from '../types/expense';

interface ConfirmDialogProps {
  dialog: ConfirmDialogState | null;
  onClose: () => void;
}

export function ConfirmDialog({ dialog, onClose }: ConfirmDialogProps) {
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    if (!dialog?.isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [dialog?.isOpen, isBusy, onClose]);

  if (!dialog?.isOpen) return null;

  const handleConfirm = async () => {
    setIsBusy(true);
    try {
      await dialog.onConfirm();
      onClose();
    } finally {
      setIsBusy(false);
    }
  };

  const isDanger = dialog.variant === 'danger';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={() => !isBusy && onClose()}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E7EF] shadow-xl p-6 pb-safe sm:pb-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 bg-[#D5DBE3] rounded-full mx-auto -mt-2 mb-1" />

        <div className="flex items-start gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              isDanger ? 'bg-[#FEF3F2] text-[#B42318]' : 'bg-[#E7F3EF] text-[#0F6E56]'
            }`}
          >
            {isDanger ? (
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h3 id="confirm-dialog-title" className="text-base font-semibold text-[#0F172A]">
              {dialog.title}
            </h3>
            <p className="text-sm text-[#5A6474] mt-1 leading-relaxed">{dialog.description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Close dialog"
            className="min-w-[40px] min-h-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-[#7B8596] hover:text-[#0F172A] hover:bg-[#F5F7FA] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {dialog.details && dialog.details.length > 0 && (
          <dl className="bg-[#F5F7FA] rounded-xl px-4 py-3 space-y-2 text-sm">
            {dialog.details.map((item) => (
              <div key={item.label} className="flex items-baseline justify-between gap-4">
                <dt className="text-[#5A6474] shrink-0">{item.label}</dt>
                <dd className="text-[#0F172A] font-medium text-right truncate tabular-nums">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="min-h-[44px] px-5 rounded-xl border border-[#E2E7EF] bg-white text-sm font-medium text-[#0F172A] hover:bg-[#F5F7FA] active:scale-[0.99] transition-all whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isBusy}
            className={`min-h-[44px] px-5 rounded-xl text-sm font-semibold text-white active:scale-[0.99] transition-all whitespace-nowrap shrink-0 disabled:opacity-60 ${
              isDanger
                ? 'bg-[#B42318] hover:bg-[#912018]'
                : 'bg-[#0F6E56] hover:bg-[#0C5A46]'
            }`}
          >
            {isBusy ? 'Saving…' : dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
