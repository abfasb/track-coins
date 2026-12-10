import { useRef, useState } from 'react';
import { cx } from '../../lib/ui';
import { formatAmount, parseAmount } from '../../lib/format';

export default function MoneyInput({
  value = 0,
  onCommit,
  prefix = '₱',
  placeholder = '0',
  className = '',
  inputClassName = '',
  ariaLabel,
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');
  const cancelled = useRef(false);
  const inputRef = useRef(null);

  const commit = () => {
    if (cancelled.current) {
      cancelled.current = false;
      setFocused(false);
      return;
    }
    setFocused(false);
    const next = parseAmount(draft);
    if (next !== Number(value)) onCommit?.(next);
  };

  return (
    <div className={cx('flex items-baseline gap-0.5', className)}>
      {prefix && <span className="shrink-0 text-faint">{prefix}</span>}
      <input
        ref={inputRef}
        aria-label={ariaLabel}
        inputMode="decimal"
        value={focused ? draft : value ? formatAmount(value) : ''}
        placeholder={placeholder}
        onFocus={() => {
          setFocused(true);
          setDraft(value ? String(value) : '');
          requestAnimationFrame(() => inputRef.current?.select());
        }}
        onChange={(e) => setDraft(e.target.value.replace(/[^0-9.]/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          }
          if (e.key === 'Escape') {
            cancelled.current = true;
            e.currentTarget.blur();
          }
        }}
        className={cx(
          'num w-full min-w-0 rounded-md border border-transparent bg-transparent px-0 py-0.5',
          'transition-colors focus:border-lineStrong focus:outline-none focus:ring-2 focus:ring-ink/10',
          'placeholder:text-faint',
          inputClassName,
        )}
      />
    </div>
  );
}