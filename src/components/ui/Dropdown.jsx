import { useEffect, useRef, useState } from 'react';
import { cx } from '../../lib/ui';

export default function Dropdown({ button, children, align = 'right', width = 'w-56', className = '' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={cx('relative', className)}>
      {button({ open, toggle: () => setOpen((o) => !o), close: () => setOpen(false) })}
      {open && (
        <div
          className={cx(
            'absolute z-40 mt-1.5 animate-pop rounded-xl border border-line bg-surface p-1',
            'shadow-[0_8px_24px_-16px_rgba(0,0,0,0.35)]',
            align === 'right' ? 'right-0' : 'left-0',
            width,
          )}
        >
          {children({ close: () => setOpen(false) })}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ icon: Icon, children, onClick, danger = false, active = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors duration-150',
        danger
          ? 'text-negative hover:bg-negative/10'
          : 'text-ink hover:bg-hover',
        active && 'bg-hover',
      )}
    >
      {Icon && <Icon size={14} strokeWidth={1.75} />}
      <span className="flex-1 truncate">{children}</span>
    </button>
  );
}

export function MenuSeparator() {
  return <div className="my-1 h-px bg-line" />;
}