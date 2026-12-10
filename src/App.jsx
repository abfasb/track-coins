import { useEffect, useMemo, useState } from 'react';
import Header from './components/Header';
import SummaryStrip from './components/SummaryStrip';
import QuickAddBar from './components/QuickAddBar';
import Ledger from './components/Ledger';
import CategoryBreakdown from './components/CategoryBreakdown';
import SettingsModal from './components/SettingsModal';
import NewMonthDialog from './components/NewMonthDialog';
import CategoryDialog from './components/CategoryDialog';
import Toasts from './components/Toasts';

import { useAuth } from './hooks/useAuth';
import { useBudget } from './hooks/useBudget';
import { useTheme } from './hooks/useTheme';
import { useToasts } from './hooks/useToasts';

import { exportCSV, exportJSON } from './lib/exporters';
import { formatPeso, monthLabel, shiftMonth } from './lib/format';

export default function App() {
  const { user, ready, linkEmail, signOutNow, mode } = useAuth();
  const budget = useBudget(ready ? user?.uid ?? null : null);
  const { theme, setTheme, toggle } = useTheme();
  const { toasts, push, dismiss } = useToasts();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newMonthOpen, setNewMonthOpen] = useState(false);
  const [categoryDialog, setCategoryDialog] = useState(null);
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('newest');

  /* Reset the ledger filter when the month changes. */
  useEffect(() => {
    setFilter('all');
  }, [budget.activeMonth]);

  /* Drop a stale filter if its category disappeared. */
  useEffect(() => {
    if (filter === 'all') return;
    const stillThere = budget.monthExpenses.some((e) => e.categoryId === filter);
    if (!stillThere) setFilter('all');
  }, [budget.monthExpenses, filter]);

  const defaultCategoryId = useMemo(
    () => budget.categories[budget.categories.length - 1]?.id ?? '',
    [budget.categories],
  );

  /* ----------------------------- handlers ----------------------------- */

  const handleSalaryChange = (value) => {
    budget.saveMonth(budget.activeMonth, { startingSalary: value });
  };

  const handleExtraChange = (value) => {
    budget.saveMonth(budget.activeMonth, { extraIncome: value });
  };

  const handleAddExpense = (payload) => {
    budget.addExpense({ ...payload, month: budget.activeMonth });
    push({ message: `Deducted ${formatPeso(payload.amount)} · ${payload.title}` });
  };

  const handleUpdateExpense = (id, patch) => {
    budget.updateExpense(id, patch);
    push({ message: 'Entry updated' });
  };

  const handleDeleteExpense = (expense) => {
    budget.deleteExpense(expense.id);
    push({
      message: `Removed “${expense.title}”`,
      action: {
        label: 'Undo',
        onClick: () =>
          budget.addExpense({
            title: expense.title,
            amount: expense.amount,
            categoryId: expense.categoryId,
            month: expense.month,
          }),
      },
    });
  };

  const openCreateCategory = (onDone) => {
    setCategoryDialog({ mode: 'create', onDone });
  };

  const handleCategorySubmit = ({ name, color }) => {
    const dialog = categoryDialog;
    if (!dialog) return;

    if (dialog.mode === 'edit' && dialog.category) {
      budget.updateCategory(dialog.category.id, { name, color });
      push({ message: 'Category renamed' });
    } else {
      budget.addCategory({ name, color, isDefault: false });
      dialog.onDone?.();
      push({ message: `Category “${name}” created` });
    }
    setCategoryDialog(null);
  };

  const handleDeleteCategory = (category) => {
    const used = budget.expenses.some((e) => e.categoryId === category.id);
    if (used) {
      push({ message: 'Reassign or delete its entries before removing this category.' });
      return;
    }
    budget.deleteCategory(category.id);
    push({ message: `Category “${category.name}” deleted` });
  };

  const handleExportCSV = () => {
    exportCSV({
      month: budget.activeMonth,
      expenses: budget.monthExpenses,
      catMap: budget.catMap,
      startingSalary: budget.pool,
    });
    push({ message: 'CSV exported' });
  };

  const handleExportJSON = () => {
    exportJSON({
      month: budget.activeMonth,
      expenses: budget.monthExpenses,
      categories: budget.categories,
      monthRecord: budget.monthRecord,
    });
    push({ message: 'JSON exported' });
  };

  const handleResetMonth = () => {
    const count = budget.monthExpenses.length;
    if (!count) {
      push({ message: 'This month is already empty.' });
      return;
    }
    budget.monthExpenses.forEach((e) => budget.deleteExpense(e.id));
    push({ message: `${monthLabel(budget.activeMonth)} cleared (${count} entries)` });
  };

  const handleWipe = () => {
    budget.wipe();
    setSettingsOpen(false);
    push({ message: 'All data deleted' });
  };

  const handleCreateMonth = ({ month, startingSalary, items }) => {
    budget.saveMonth(month, { startingSalary, extraIncome: 0 });
    if (items.length) budget.addExpenses(items);
    budget.setActiveMonth(month);
    setNewMonthOpen(false);
    setFilter('all');
    push({
      message: `${monthLabel(month)} created${items.length ? ` with ${items.length} items` : ''}`,
    });
  };

  /* ------------------------------ render ------------------------------ */

  if (!ready || budget.loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-bg">
        <div className="flex flex-col items-center gap-3">
          <div className="grid h-9 w-9 animate-pulse place-items-center rounded-lg bg-accent text-[15px] font-semibold text-accentFg">
            ₱
          </div>
          <p className="text-[12px] text-muted">Loading your ledger…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg pb-16">
      <Header
        month={budget.activeMonth}
        onMonthChange={budget.setActiveMonth}
        onNewMonth={() => setNewMonthOpen(true)}
        onExportCSV={handleExportCSV}
        onExportJSON={handleExportJSON}
        onResetMonth={handleResetMonth}
        onOpenSettings={() => setSettingsOpen(true)}
        theme={theme}
        onToggleTheme={toggle}
        mode={mode}
      />

      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="pt-5">
          <div className="flex items-baseline justify-between gap-3">
            <h1 className="text-[19px] font-semibold tracking-tight">
              {monthLabel(budget.activeMonth)}
            </h1>
            <p className="text-[12px] text-muted">
              {budget.monthExpenses.length} entr{budget.monthExpenses.length === 1 ? 'y' : 'ies'} logged
            </p>
          </div>

          <div className="mt-4">
            <SummaryStrip
              startingSalary={budget.startingSalary}
              extraIncome={budget.extraIncome}
              pool={budget.pool}
              totalDeducted={budget.totalDeducted}
              remaining={budget.remaining}
              pctUsed={budget.pctUsed}
              pctRemaining={budget.pctRemaining}
              onSalaryChange={handleSalaryChange}
              onExtraChange={handleExtraChange}
            />
          </div>

          <QuickAddBar
            categories={budget.categories}
            defaultCategoryId={defaultCategoryId}
            onAdd={handleAddExpense}
            onCreateCategory={() => openCreateCategory()}
          />

          <div className="mt-3 grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
            <Ledger
              expenses={budget.monthExpenses}
              categories={budget.categories}
              catMap={budget.catMap}
              filter={filter}
              onFilterChange={setFilter}
              sort={sort}
              onSortChange={setSort}
              onUpdate={handleUpdateExpense}
              onDelete={handleDeleteExpense}
            />

            <CategoryBreakdown
              catTotals={budget.catTotals}
              hideEmpty={budget.settings.hideEmptyCategories ?? true}
              onToggleHideEmpty={() =>
                budget.saveSettings({
                  hideEmptyCategories: !(budget.settings.hideEmptyCategories ?? true),
                })
              }
              activeFilter={filter}
              onFilter={setFilter}
              onAddCategory={() => openCreateCategory()}
              onEditCategory={(category) =>
                setCategoryDialog({ mode: 'edit', category })
              }
              onDeleteCategory={handleDeleteCategory}
              pool={budget.pool}
            />
          </div>

          <p className="mt-6 text-center text-[11px] text-faint">
            {mode === 'firebase' ? 'Synced with Firebase · ' : 'Saved on this device · '}
            Press <kbd className="rounded border border-line px-1 py-0.5 text-[10px]">Enter</kbd> to
            deduct instantly
          </p>
        </div>
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={budget.settings}
        onSaveSettings={budget.saveSettings}
        categories={budget.categories}
        onAddCategory={() => openCreateCategory()}
        onDeleteCategory={handleDeleteCategory}
        onExportCSV={handleExportCSV}
        onExportJSON={handleExportJSON}
        onResetMonth={handleResetMonth}
        onWipe={handleWipe}
        theme={theme}
        setTheme={setTheme}
        user={user}
        mode={mode}
        linkEmail={linkEmail}
        signOutNow={signOutNow}
        startingSalary={budget.startingSalary}
        onSalaryChange={handleSalaryChange}
        push={push}
      />

      <NewMonthDialog
        open={newMonthOpen}
        onClose={() => setNewMonthOpen(false)}
        activeMonth={budget.activeMonth}
        previousSalary={budget.pool}
        previousExpenses={budget.monthExpenses}
        catMap={budget.catMap}
        onCreate={handleCreateMonth}
      />

      <CategoryDialog
        open={Boolean(categoryDialog)}
        mode={categoryDialog?.mode || 'create'}
        category={categoryDialog?.category}
        onClose={() => setCategoryDialog(null)}
        onSubmit={handleCategorySubmit}
      />

      <Toasts toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}