import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react';
import type { ConfirmDialogState } from '../lib/types';

interface ConfirmModalProps {
  dialog: ConfirmDialogState | null;
  onClose: () => void;
}

export function ConfirmModal({ dialog, onClose }: ConfirmModalProps) {
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!dialog) {
      setSubmitting(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog, submitting, onClose]);

  if (!dialog) return null;

  const isDanger = dialog.variant === 'danger';

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await dialog.onConfirm();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="glass-modal w-full max-w-md rounded-3xl p-6 shadow-2xl animate-enter">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 ${
                isDanger
                  ? 'bg-[#FDF0EC] text-[#8A3928]'
                  : 'bg-[#EBF0F5] text-[#2C4359]'
              }`}
            >
              {isDanger ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <CheckCircle2 className="h-5 w-5" />
              )}
            </div>
            <h2
              id="confirm-dialog-title"
              className="text-lg font-semibold text-[#1E293B] leading-snug"
            >
              {dialog.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close confirmation dialog"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 rounded-full flex items-center justify-center text-[#556275] hover:bg-slate-100 hover:text-[#1E293B] transition-colors disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#556275]">
          {dialog.description}
        </p>

        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-[44px] px-5 rounded-full text-sm font-medium text-[#1E293B] bg-slate-100 hover:bg-slate-200 transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {dialog.cancelLabel || 'Cancel'}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className={`min-h-[44px] px-5 rounded-full text-sm font-medium text-white inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap ${
              isDanger
                ? 'bg-[#C2412D] hover:bg-[#A63523]'
                : 'bg-[#4C6B8A] hover:bg-[#3D5873]'
            }`}
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
