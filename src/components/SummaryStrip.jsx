import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import MoneyInput from './ui/MoneyInput';
import { formatAmount, formatPeso } from '../lib/format';
import { card, cx, label } from '../lib/ui';

export default function SummaryStrip({
  startingSalary,
  extraIncome,
  pool,
  totalDeducted,
  remaining,
  pctUsed,
  pctRemaining,
  onSalaryChange,
  onExtraChange,
}) {
  const [showExtra, setShowExtra] = useState(extraIncome > 0);
  const overspent = remaining < 0;
  const usedBar = Math.min(pctUsed, 100);

  return (
    <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
      {/* 1 — Starting salary */}
      <div className={cx(card, 'p-5')}>
        <div className="flex items-center justify-between gap-2">
          <span className={label}>Starting net salary</span>
          <button
            type="button"
            onClick={() => setShowExtra((v) => !v)}
            className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
          >
            {showExtra ? <Minus size={11} strokeWidth={2} /> : <Plus size={11} strokeWidth={2} />}
            Extra
          </button>
        </div>

        <MoneyInput
          value={startingSalary}
          onCommit={onSalaryChange}
          ariaLabel="Starting net salary"
          className="mt-3 text-[26px] font-semibold tracking-tight"
          inputClassName="text-[26px] font-semibold tracking-tight"
        />

        {showExtra && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-line bg-surface2 px-3 py-2">
            <span className="text-[12px] text-muted">Bonus / extra income</span>
            <MoneyInput
              value={extraIncome}
              onCommit={onExtraChange}
              ariaLabel="Extra income"
              className="w-28 justify-end text-[13px] font-medium"
              inputClassName="text-right text-[13px] font-medium"
            />
          </div>
        )}

        <p className="mt-3 text-[12px] text-muted">
          Budget pool <span className="num font-medium text-ink">{formatPeso(pool)}</span>
        </p>
      </div>

      {/* 2 — Total deducted */}
      <div className={cx(card, 'p-5')}>
        <span className={label}>Total deducted</span>

        <div className="num mt-3 text-[26px] font-semibold tracking-tight text-ink">
          {formatPeso(totalDeducted)}
        </div>

        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-line">
          <div
            className={cx('h-full rounded-full transition-[width] duration-300 ease-out', overspent ? 'bg-negative' : 'bg-ink')}
            style={{ width: `${pctUsed > 0 ? Math.max(usedBar, 2) : 0}%` }}
          />
        </div>

        <p className="mt-2 text-[12px] text-muted">
          <span className="num font-medium text-ink">{Math.round(pctUsed)}%</span> of salary used
          {overspent && <span className="text-negative"> · over budget</span>}
        </p>
      </div>

      {/* 3 — Remaining */}
      <div className={cx(card, 'p-5')}>
        <span className={label}>Remaining cash</span>

        <div
          className={cx(
            'num mt-2 text-[32px] font-semibold leading-none tracking-tight sm:text-[38px]',
            overspent ? 'text-negative' : 'text-positive',
          )}
        >
          {formatPeso(remaining)}
        </div>

        <div className="mt-4 flex items-baseline justify-between gap-2">
          <p className="text-[12px] text-muted">
            <span className="num font-medium text-ink">{Math.round(Math.abs(pctRemaining))}%</span>{' '}
            {overspent ? 'over' : 'left'} of {formatAmount(pool)}
          </p>
          <p className="num text-[12px] text-faint">
            {overspent ? '−' : ''}
            {formatPeso(Math.abs(remaining))}
          </p>
        </div>
      </div>
    </section>
  );
}