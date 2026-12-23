import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  text: string;
}

interface ToastHostProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastHost({ toasts, onDismiss }: ToastHostProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed z-[70] top-4 left-4 right-4 sm:top-auto sm:bottom-6 sm:left-auto sm:right-6 flex flex-col gap-2 pointer-events-none sm:w-full sm:max-w-sm"
      aria-live="polite"
      aria-atomic="true"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? AlertCircle
              : Info;
        const tone =
          toast.type === 'success'
            ? 'bg-[#1E5741] text-white'
            : toast.type === 'error'
              ? 'bg-[#992F20] text-white'
              : 'bg-[#2C4359] text-white';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-2xl px-4 py-3 shadow-xl animate-enter ${tone}`}
            role="status"
          >
            <Icon className="h-5 w-5 shrink-0 mt-0.5 opacity-95" />
            <p className="text-sm leading-snug flex-1 min-w-0 break-words">{toast.text}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="min-h-[32px] min-w-[32px] -my-1 -mr-1.5 rounded-full flex items-center justify-center hover:bg-white/15 transition-colors shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
