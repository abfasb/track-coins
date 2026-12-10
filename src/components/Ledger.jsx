import { useMemo } from 'react';
import { ArrowUpDown, ListFilter } from 'lucide-react';
import ExpenseRow from './ExpenseRow';
import { cx } from '../lib/ui';
import { UNCATEGORIZED } from '../lib/constants';

const SORTS = [
  { id: 'newest', label: 'Newest first' },
  { id: 'amount', label: 'Highest amount' },
  { id: 'category', label: 'Category' },
];

export default function Ledger({
  expenses,
  categories,
  catMap,
  filter,
  onFilterChange,
  sort,
  onSortChange,
  onUpdate,
  onDelete,
}) {
  const presentCategories = useMemo(() => {
    const ids = new Set(expenses.map((e) => e.categoryId));
    return categories.filter((c) => ids.has(c.id));
  }, [expenses, categories]);

  const rows = useMemo(() => {
    const base = filter === 'all' ? expenses : expenses.filter((e) => e.categoryId === filter);
    const copy = [...base];
    if (sort === 'amount') {
      copy.sort((a, b) => b.amount - a.amount);
    } else if (sort === 'category') {
      copy.sort((a, b) => {
        const an = catMap[a.categoryId]?.name || UNCATEGORIZED.name;
        const bn = catMap[b.categoryId]?.name || UNCATEGORIZED.name;
        return an.localeCompare(bn) || b.amount - a.amount;
      });
    } else {
      copy.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
    return copy;
  }, [expenses, filter, sort, catMap]);

  return (
    <section className="rounded-xl border border-line bg-surface">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-[13px] font-semibold tracking-tight">Deductions</h2>
          <span className="num rounded-md bg-surface2 px-1.5 py-0.5 text-[11px] text-muted">
            {expenses.length}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {SORTS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => onSortChange(option.id)}
              className={cx(
                'rounded-md px-2 py-1 text-[11px] font-medium transition-colors duration-150',
                sort === option.id
                  ? 'bg-ink text-bg'
                  : 'text-muted hover:bg-hover hover:text-ink',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter pills */}
      <div className="no-scrollbar overflow-x-auto border-b border-line px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onFilterChange('all')}
            className={cx(
              'shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors duration-150',
              filter === 'all'
                ? 'border-transparent bg-ink text-bg'
                : 'border-line text-muted hover:bg-hover hover:text-ink',
            )}
          >
            All
          </button>
          {presentCategories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => onFilterChange(category.id)}
              className={cx(
                'flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors duration-150',
                filter === category.id
                  ? 'border-transparent bg-ink text-bg'
                  : 'border-line text-muted hover:bg-hover hover:text-ink',
              )}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: category.color }} />
              {category.name}
            </button>
          ))}
        </div>
      </div>

      {/* Rows */}
      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
          <ListFilter size={20} strokeWidth={1.5} className="text-faint" />
          <p className="text-[13px] font-medium text-ink">No deductions here</p>
          <p className="max-w-[260px] text-[12px] text-muted">
            {filter === 'all'
              ? 'Add your first expense using the bar above.'
              : 'Nothing logged under this category for this month.'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((expense) => (
            <ExpenseRow
              key={expense.id}
              expense={expense}
              category={catMap[expense.categoryId]}
              categories={categories}
              onUpdate={onUpdate}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}
    </section>
  );
}