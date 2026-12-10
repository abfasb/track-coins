import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createStore } from '../lib/store';
import { DEFAULT_CATEGORIES, STARTER_EXPENSES, STARTER_MONTH_ID } from '../lib/constants';
import { monthKey } from '../lib/format';

const EMPTY = { expenses: [], months: [], categories: [], settings: {} };

const newId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

function buildSeed() {
  const now = Date.now();
  const categories = DEFAULT_CATEGORIES.map((c, i) => ({
    id: newId(),
    name: c.name,
    color: c.color,
    isDefault: true,
    order: i,
    createdAt: now,
  }));
  const byName = Object.fromEntries(categories.map((c) => [c.name, c.id]));
  const expenses = STARTER_EXPENSES.map((e, i) => ({
    id: newId(),
    title: e.title,
    amount: e.amount,
    categoryId: byName[e.category],
    month: STARTER_MONTH_ID,
    createdAt: now - i * 60000,
  }));
  const months = [
    { id: STARTER_MONTH_ID, startingSalary: 42754, extraIncome: 0, createdAt: now },
  ];
  return { categories, months, expenses };
}

export function useBudget(uid) {
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeMonth, setActiveMonthState] = useState(() => monthKey(new Date()));

  const storeRef = useRef(null);
  const dataRef = useRef(EMPTY);
  dataRef.current = data;

  const arrived = useRef({ expenses: false, months: false, categories: false, settings: false });
  const didSeed = useRef(false);
  const didInitMonth = useRef(false);

  /* ---------------- subscription ---------------- */
  useEffect(() => {
    const store = createStore(uid);
    storeRef.current = store;

    arrived.current = { expenses: false, months: false, categories: false, settings: false };
    didSeed.current = false;
    didInitMonth.current = false;

    setLoading(true);
    setError(null);
    setData(EMPTY);

    const check = () => {
      const a = arrived.current;
      if (a.expenses && a.months && a.categories && a.settings) setLoading(false);
    };

    const unsub = store.subscribe({
      expenses: (expenses) => {
        arrived.current.expenses = true;
        setData((d) => ({ ...d, expenses }));
        check();
      },
      months: (months) => {
        arrived.current.months = true;
        setData((d) => ({ ...d, months }));
        check();
      },
      categories: (categories) => {
        arrived.current.categories = true;
        setData((d) => ({ ...d, categories }));
        check();
      },
      settings: (settings) => {
        arrived.current.settings = true;
        setData((d) => ({ ...d, settings }));
        check();
      },
      error: (err) => {
        console.error('[budget]', err);
        setError(err);
        setLoading(false);
      },
    });

    return () => unsub();
  }, [uid]);

  /* ---------------- first-run seeding + active month ---------------- */
  useEffect(() => {
    if (loading) return;
    const store = storeRef.current;
    if (!store) return;

    if (!didInitMonth.current) {
      didInitMonth.current = true;
      const saved = dataRef.current.settings.activeMonth;
      if (saved) setActiveMonthState(saved);
    }

    if (!didSeed.current) {
      didSeed.current = true;
      const current = dataRef.current;
      if (!current.settings.seeded) {
        const isEmpty =
          !current.categories.length && !current.expenses.length && !current.months.length;
        if (isEmpty) {
          store.seed(buildSeed());
          setActiveMonthState(STARTER_MONTH_ID);
        } else {
          store.saveSettings({ seeded: true });
        }
      }
    }
  }, [loading]);

  /* ---------------- derived ---------------- */
  const catMap = useMemo(() => {
    const map = {};
    data.categories.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [data.categories]);

  const monthRecord = useMemo(
    () =>
      data.months.find((m) => m.id === activeMonth) || {
        id: activeMonth,
        startingSalary: 0,
        extraIncome: 0,
      },
    [data.months, activeMonth],
  );

  const startingSalary = Number(monthRecord.startingSalary) || 0;
  const extraIncome = Number(monthRecord.extraIncome) || 0;
  const pool = startingSalary + extraIncome;

  const monthExpenses = useMemo(
    () => data.expenses.filter((e) => e.month === activeMonth),
    [data.expenses, activeMonth],
  );

  const totalDeducted = useMemo(
    () => monthExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [monthExpenses],
  );

  const remaining = pool - totalDeducted;
  const pctUsed = pool > 0 ? (totalDeducted / pool) * 100 : 0;
  const pctRemaining = pool > 0 ? (remaining / pool) * 100 : 0;

  const catTotals = useMemo(() => {
    return data.categories
      .map((c) => {
        const items = monthExpenses.filter((e) => e.categoryId === c.id);
        const total = items.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
        return {
          ...c,
          count: items.length,
          total,
          share: pool > 0 ? (total / pool) * 100 : 0,
        };
      })
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  }, [data.categories, monthExpenses, pool]);

  /* ---------------- actions ---------------- */
  const setActiveMonth = useCallback((month) => {
    setActiveMonthState(month);
    storeRef.current?.saveSettings({ activeMonth: month });
  }, []);

  const actions = useMemo(
    () => ({
      addExpense: (payload) => storeRef.current?.addExpense(payload),
      addExpenses: (items) => storeRef.current?.addExpenses(items),
      updateExpense: (id, patch) => storeRef.current?.updateExpense(id, patch),
      deleteExpense: (id) => storeRef.current?.deleteExpense(id),
      saveMonth: (id, patch) => storeRef.current?.saveMonth(id, patch),
      addCategory: (payload) => storeRef.current?.addCategory(payload),
      updateCategory: (id, patch) => storeRef.current?.updateCategory(id, patch),
      deleteCategory: (id) => storeRef.current?.deleteCategory(id),
      saveSettings: (patch) => storeRef.current?.saveSettings(patch),
      wipe: () => storeRef.current?.wipe(),
    }),
    [],
  );

  return {
    ...data,
    loading,
    error,
    activeMonth,
    setActiveMonth,
    monthRecord,
    startingSalary,
    extraIncome,
    pool,
    monthExpenses,
    totalDeducted,
    remaining,
    pctUsed,
    pctRemaining,
    catTotals,
    catMap,
    ...actions,
    storeKind: storeRef.current?.kind ?? 'local',
  };
}