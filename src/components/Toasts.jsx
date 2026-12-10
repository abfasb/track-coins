import { X } from 'lucide-react';

export default function Toasts({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex w-full max-w-sm animate-slideUp items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5"
        >
          <p className="min-w-0 flex-1 truncate text-[12px] text-ink">{toast.message}</p>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action.onClick();
                onDismiss(toast.id);
              }}
              className="shrink-0 rounded-md px-1.5 py-0.5 text-[12px] font-medium text-ink transition-colors hover:bg-hover"
            >
              {toast.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-faint transition-colors hover:bg-hover hover:text-ink"
            aria-label="Dismiss"
          >
            <X size={12} strokeWidth={2} />
          </button>
        </div>
      ))}
    </div>
  );
}