import { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import CategorySelect from './CategorySelect';
import { formatAmount, formatDateLong, parseAmount } from '../lib/format';
import { cx } from '../lib/ui';
import { UNCATEGORIZED } from '../lib/constants';

export default function ExpenseRow({ expense, category, categories, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(expense.title);
  const [amount, setAmount] = useState(String(expense.amount));
  const [categoryId, setCategoryId] = useState(expense.categoryId);

  const cat = category || UNCATEGORIZED;

  const startEditing = () => {
    setTitle(expense.title);
    setAmount(String(expense.amount));
    setCategoryId(expense.categoryId);
    setEditing(true);
  };

  const save = () => {
    const nextTitle = title.trim();
    const nextAmount = parseAmount(amount);
    if (!nextTitle || nextAmount <= 0) return;
    onUpdate(expense.id, { title: nextTitle, amount: nextAmount, categoryId });
    setEditing(false);
  };

  if (editing) {
    return (
      <li className="bg-surface2 px-4 py-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-[13px] text-ink focus:border-lineStrong focus:outline-none focus:ring-2 focus:ring-ink/10"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter') save();
              if (e.key === 'Escape') setEditing(false);
            }}
            aria-label="Expense title"
          />
          <div className="flex items-center gap-2">
            <div className="flex h-9 items-center rounded-lg border border-line bg-surface px-3">
              <span className="text-[13px] text-muted">₱</span>
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                inputMode="decimal"
                className="num w-24 bg-transparent pl-1.5 text-[13px] text-ink focus:outline-none"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') save();
                  if (e.key === 'Escape') setEditing(false);
                }}
                aria-label="Expense amount"
              />
            </div>
            <CategorySelect
              categories={categories}
              value={categoryId}
              onChange={setCategoryId}
              className="w-44"
            />
            <button
              type="button"
              onClick={save}
              className="grid h-9 w-9 place-items-center rounded-lg bg-accent text-accentFg transition-opacity hover:opacity-90"
              aria-label="Save changes"
            >
              <Check size={15} strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted transition-colors hover:bg-hover hover:text-ink"
              aria-label="Cancel"
            >
              <X size={15} strokeWidth={2} />
            </button>
          </div>
        </div>
      </li>
    );
  }

  return (
    <li className="group flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-hover/60">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: cat.color }} />

      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-ink">{expense.title}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
          <span className="truncate">{cat.name}</span>
          <span className="text-faint">·</span>
          <span className="num shrink-0">{formatDateLong(expense.createdAt)}</span>
        </p>
      </div>

      <span className="num shrink-0 text-[13px] font-medium text-ink">
        −₱{formatAmount(expense.amount)}
      </span>

      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity duration-150 focus-within:opacity-100 group-hover:opacity-100">
        <button
          type="button"
          onClick={startEditing}
          className="grid h-7 w-7 place-items-center rounded-md text-faint transition-colors hover:bg-hover hover:text-ink"
          aria-label={`Edit ${expense.title}`}
        >
          <Pencil size={13} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={() => onDelete(expense)}
          className={cx(
            'grid h-7 w-7 place-items-center rounded-md text-faint transition-colors',
            'hover:bg-negative/10 hover:text-negative',
          )}
          aria-label={`Delete ${expense.title}`}
        >
          <X size={14} strokeWidth={2} />
        </button>
      </div>
    </li>
  );
}