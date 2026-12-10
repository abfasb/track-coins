import { useMemo } from 'react';
import { MoreHorizontal, Plus, Pencil, Trash2 } from 'lucide-react';
import Dropdown, { MenuItem } from './ui/Dropdown';
import { formatAmount, formatPeso } from '../lib/format';
import { btn, cx, label } from '../lib/ui';

export default function CategoryBreakdown({
  catTotals,
  hideEmpty,
  onToggleHideEmpty,
  onFilter,
  activeFilter,
  onAddCategory,
  onEditCategory,
  onDeleteCategory,
  pool,
}) {
  const rows = useMemo(
    () => (hideEmpty ? catTotals.filter((c) => c.count > 0 || c.total > 0) : catTotals),
    [catTotals, hideEmpty],
  );

  const max = Math.max(1, ...rows.map((r) => r.total));

  return (
    <section className="rounded-xl border border-line bg-surface">
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-[13px] font-semibold tracking-tight">Categories</h2>
          <span className="num rounded-md bg-surface2 px-1.5 py-0.5 text-[11px] text-muted">
            {rows.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleHideEmpty}
            className={cx(btn.base, btn.subtle)}
          >
            {hideEmpty ? 'Show all' : 'Hide ₱0'}
          </button>
          <button
            type="button"
            onClick={onAddCategory}
            className={cx(btn.base, btn.subtle)}
            aria-label="Add category"
          >
            <Plus size={13} strokeWidth={2} />
            Add
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="px-4 py-10 text-center">
          <p className="text-[13px] font-medium text-ink">Nothing to break down yet</p>
          <p className="mt-1 text-[12px] text-muted">Log an expense to see category totals.</p>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((category) => {
            const active = activeFilter === category.id;
            const isCustom = !category.isDefault;
            return (
              <li key={category.id} className="group relative flex items-center">
                <button
                  type="button"
                  onClick={() => onFilter(active ? 'all' : category.id)}
                  className={cx(
                    'min-w-0 flex-1 px-4 py-3 text-left transition-colors duration-150',
                    active ? 'bg-hover' : 'hover:bg-hover/60',
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ background: category.color }}
                      />
                      <span className="truncate text-[13px] text-ink">{category.name}</span>
                      {category.count > 0 && (
                        <span className="num shrink-0 rounded-md bg-surface2 px-1.5 py-0.5 text-[10px] text-muted">
                          {category.count}
                        </span>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="num text-[13px] font-medium text-ink">
                        {formatPeso(category.total)}
                      </div>
                      <div className="num text-[11px] text-muted">
                        {pool > 0 ? `${Math.round(category.share)}% of salary` : '—'}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full bg-ink transition-[width] duration-300 ease-out"
                      style={{ width: `${(category.total / max) * 100}%` }}
                    />
                  </div>
                </button>

                {isCustom && (
                  <div className="absolute right-1 top-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    <Dropdown
                      width="w-40"
                      button={({ toggle }) => (
                        <button
                          type="button"
                          onClick={toggle}
                          className="grid h-6 w-6 place-items-center rounded-md text-faint transition-colors hover:bg-surface hover:text-ink"
                          aria-label={`Manage ${category.name}`}
                        >
                          <MoreHorizontal size={13} strokeWidth={1.75} />
                        </button>
                      )}
                    >
                      {({ close }) => (
                        <>
                          <MenuItem
                            icon={Pencil}
                            onClick={() => {
                              close();
                              onEditCategory(category);
                            }}
                          >
                            Rename
                          </MenuItem>
                          <MenuItem
                            danger
                            icon={Trash2}
                            onClick={() => {
                              close();
                              onDeleteCategory(category);
                            }}
                          >
                            Delete
                          </MenuItem>
                        </>
                      )}
                    </Dropdown>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex items-center justify-between border-t border-line px-4 py-2.5">
        <span className={label}>Total</span>
        <span className="num text-[12px] font-medium text-ink">
          {formatAmount(rows.reduce((s, r) => s + r.total, 0))}
        </span>
      </div>
    </section>
  );
}