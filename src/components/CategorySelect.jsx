import { Check, ChevronDown, Plus } from 'lucide-react';
import Dropdown from './ui/Dropdown';
import { cx } from '../lib/ui';
import { UNCATEGORIZED } from '../lib/constants';

export default function CategorySelect({ categories, value, onChange, onCreate, className = '' }) {
  const selected = categories.find((c) => c.id === value) || UNCATEGORIZED;

  return (
    <Dropdown
      className={className}
      align="left"
      width="w-64"
      button={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          className="flex h-10 w-full items-center gap-2 rounded-lg border border-line bg-surface px-3 text-left text-[13px] transition-colors hover:bg-hover focus:border-lineStrong focus:outline-none focus:ring-2 focus:ring-ink/10"
        >
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: selected.color }} />
          <span className="flex-1 truncate text-ink">{selected.name}</span>
          <ChevronDown size={14} strokeWidth={1.75} className="shrink-0 text-faint" />
        </button>
      )}
    >
      {({ close }) => (
        <>
          <div className="max-h-64 overflow-y-auto">
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => {
                  onChange(category.id);
                  close();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] text-ink transition-colors hover:bg-hover"
              >
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: category.color }} />
                <span className="flex-1 truncate">{category.name}</span>
                {category.id === value && <Check size={14} strokeWidth={2} className="text-positive" />}
              </button>
            ))}
          </div>
          <div className="mt-1 border-t border-line pt-1">
            <button
              type="button"
              onClick={() => {
                close();
                onCreate?.();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] text-muted transition-colors hover:bg-hover hover:text-ink"
            >
              <Plus size={14} strokeWidth={2} />
              New category
            </button>
          </div>
        </>
      )}
    </Dropdown>
  );
}