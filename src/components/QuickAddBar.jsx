import { useState } from 'react';
import { CornerDownLeft } from 'lucide-react';
import CategorySelect from './CategorySelect';
import { parseAmount } from '../lib/format';
import { btn, cx } from '../lib/ui';

export default function QuickAddBar({ categories, defaultCategoryId, onAdd, onCreateCategory }) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState(defaultCategoryId || categories[0]?.id || '');
  const [error, setError] = useState('');

  const reset = () => {
    setTitle('');
    setAmount('');
    setError('');
  };

  const submit = (e) => {
    e.preventDefault();
    const parsed = parseAmount(amount);
    if (!title.trim()) {
      setError('Add a short description.');
      return;
    }
    if (parsed <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    onAdd({ title: title.trim(), amount: parsed, categoryId });
    reset();
  };

  return (
    <form
      onSubmit={submit}
      className="mt-3 rounded-xl border border-line bg-surface p-2"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (error) setError('');
          }}
          placeholder="What did you spend on?"
          className="h-10 min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-3 text-[13px] text-ink placeholder:text-faint transition-colors focus:border-lineStrong focus:outline-none focus:ring-2 focus:ring-ink/10"
          aria-label="Expense description"
        />

        <div className="flex items-center gap-2">
          <div className="flex h-10 flex-1 items-center rounded-lg border border-line bg-surface px-3 sm:w-32 sm:flex-none">
            <span className="text-[13px] text-muted">₱</span>
            <input
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value.replace(/[^0-9.]/g, ''));
                if (error) setError('');
              }}
              inputMode="decimal"
              placeholder="0.00"
              className="num w-full min-w-0 bg-transparent pl-1.5 text-[13px] text-ink placeholder:text-faint focus:outline-none"
              aria-label="Amount"
            />
          </div>

          <CategorySelect
            categories={categories}
            value={categoryId}
            onChange={setCategoryId}
            onCreate={onCreateCategory}
            className="flex-1 sm:w-52 sm:flex-none"
          />
        </div>

        <button
          type="submit"
          className={cx(btn.base, btn.primary, 'h-10 shrink-0 px-4')}
        >
          Deduct
          <CornerDownLeft size={13} strokeWidth={2} className="hidden sm:block" />
        </button>
      </div>

      {error && <p className="px-3 pb-1 pt-1.5 text-[12px] text-negative">{error}</p>}
    </form>
  );
}