import { useEffect, useMemo, useState } from 'react';
import Modal from './ui/Modal';
import { btn, cx, input } from '../lib/ui';
import { monthKey, monthLabel, parseAmount, shiftMonth } from '../lib/format';
import { RECURRING_CATEGORIES } from '../lib/constants';

export default function NewMonthDialog({
  open,
  onClose,
  activeMonth,
  previousSalary,
  previousExpenses,
  catMap,
  onCreate,
}) {
  const suggested = useMemo(() => shiftMonth(activeMonth, 1), [activeMonth]);
  const [month, setMonth] = useState(suggested);
  const [salary, setSalary] = useState(String(previousSalary || 0));
  const [copyMode, setCopyMode] = useState('none');

  useEffect(() => {
    if (!open) return;
    setMonth(suggested);
    setSalary(String(previousSalary || 0));
    setCopyMode('none');
  }, [open, suggested, previousSalary]);

  const recurringCount = useMemo(
    () =>
      previousExpenses.filter((e) => RECURRING_CATEGORIES.includes(catMap[e.categoryId]?.name))
        .length,
    [previousExpenses, catMap],
  );

  const submit = (e) => {
    e.preventDefault();
    if (!month) return;

    let items = [];
    if (copyMode === 'all') {
      items = previousExpenses.map((e) => ({
        title: e.title,
        amount: e.amount,
        categoryId: e.categoryId,
        month,
      }));
    } else if (copyMode === 'recurring') {
      items = previousExpenses
        .filter((e) => RECURRING_CATEGORIES.includes(catMap[e.categoryId]?.name))
        .map((e) => ({
          title: e.title,
          amount: e.amount,
          categoryId: e.categoryId,
          month,
        }));
    }

    onCreate({
      month,
      startingSalary: parseAmount(salary),
      items,
    });
  };

  const options = [
    { id: 'none', title: 'Start empty', hint: 'Just the salary, no line items.' },
    {
      id: 'recurring',
      title: 'Copy recurring bills',
      hint: `${recurringCount} item${recurringCount === 1 ? '' : 's'} from ${monthLabel(activeMonth)}`,
      disabled: recurringCount === 0,
    },
    {
      id: 'all',
      title: 'Copy everything',
      hint: `${previousExpenses.length} item${previousExpenses.length === 1 ? '' : 's'} from ${monthLabel(activeMonth)}`,
      disabled: previousExpenses.length === 0,
    },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New month"
      description="Set up a fresh ledger. Categories carry over automatically."
      width="max-w-md"
    >
      <form id="new-month-form" onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="new-month" className="mb-1.5 block text-[12px] font-medium text-muted">
              Month
            </label>
            <input
              id="new-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className={cx(input, 'num')}
            />
          </div>
          <div>
            <label htmlFor="new-salary" className="mb-1.5 block text-[12px] font-medium text-muted">
              Starting salary (₱)
            </label>
            <input
              id="new-salary"
              value={salary}
              onChange={(e) => setSalary(e.target.value.replace(/[^0-9.]/g, ''))}
              inputMode="decimal"
              className={cx(input, 'num')}
            />
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-[12px] font-medium text-muted">Carry over</span>
          <div className="space-y-1.5">
            {options.map((option) => (
              <button
                key={option.id}
                type="button"
                disabled={option.disabled}
                onClick={() => setCopyMode(option.id)}
                className={cx(
                  'flex w-full items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors duration-150',
                  copyMode === option.id
                    ? 'border-ink/30 bg-hover'
                    : 'border-line hover:bg-hover',
                  option.disabled && 'pointer-events-none opacity-40',
                )}
              >
                <span
                  className={cx(
                    'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border',
                    copyMode === option.id ? 'border-ink bg-ink' : 'border-lineStrong',
                  )}
                >
                  {copyMode === option.id && <span className="h-1.5 w-1.5 rounded-full bg-bg" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium text-ink">{option.title}</span>
                  <span className="block text-[11px] text-muted">{option.hint}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </form>

      <div className="-mx-5 -mb-4 mt-5 flex items-center justify-end gap-2 border-t border-line px-5 py-3">
        <button type="button" onClick={onClose} className={cx(btn.base, btn.outline)}>
          Cancel
        </button>
        <button type="submit" form="new-month-form" className={cx(btn.base, btn.primary)}>
          Create {monthLabel(month || monthKey())}
        </button>
      </div>
    </Modal>
  );
}