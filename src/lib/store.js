import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';

const LOCAL_KEY = 'peso-ledger:data:v1';

const newId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

/* ------------------------------------------------------------------ */
/*  Firestore adapter                                                  */
/* ------------------------------------------------------------------ */

function createFirestoreStore(uid) {
  const expensesRef = collection(db, 'users', uid, 'expenses');
  const monthsRef = collection(db, 'users', uid, 'months');
  const categoriesRef = collection(db, 'users', uid, 'categories');
  const settingsRef = doc(db, 'users', uid, 'settings', 'app');

  const toArray = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  return {
    kind: 'firebase',

    subscribe({ expenses, months, categories, settings, error }) {
      const onError = (e) => error && error(e);
      const unsubs = [
        onSnapshot(expensesRef, (s) => expenses(toArray(s)), onError),
        onSnapshot(monthsRef, (s) => months(toArray(s)), onError),
        onSnapshot(categoriesRef, (s) => categories(toArray(s)), onError),
        onSnapshot(settingsRef, (s) => settings(s.exists() ? s.data() : {}), onError),
      ];
      return () => unsubs.forEach((u) => u());
    },

    addExpense(data) {
      return addDoc(expensesRef, { ...data, createdAt: Date.now() });
    },
    addExpenses(items) {
      if (!items.length) return Promise.resolve();
      const batch = writeBatch(db);
      const now = Date.now();
      items.forEach((item, i) => {
        batch.set(doc(expensesRef), { ...item, createdAt: now - i });
      });
      return batch.commit();
    },
    updateExpense(id, patch) {
      return updateDoc(doc(expensesRef, id), patch);
    },
    deleteExpense(id) {
      return deleteDoc(doc(expensesRef, id));
    },
    deleteExpenses(ids) {
      if (!ids.length) return Promise.resolve();
      const batch = writeBatch(db);
      ids.forEach((id) => batch.delete(doc(expensesRef, id)));
      return batch.commit();
    },

    saveMonth(id, data) {
      return setDoc(doc(monthsRef, id), data, { merge: true });
    },
    deleteMonth(id) {
      return deleteDoc(doc(monthsRef, id));
    },

    addCategory(data) {
      return addDoc(categoriesRef, { ...data, createdAt: Date.now() });
    },
    updateCategory(id, patch) {
      return updateDoc(doc(categoriesRef, id), patch);
    },
    deleteCategory(id) {
      return deleteDoc(doc(categoriesRef, id));
    },

    saveSettings(patch) {
      return setDoc(settingsRef, patch, { merge: true });
    },

    seed({ categories, months, expenses }) {
      const batch = writeBatch(db);
      categories.forEach((c) => batch.set(doc(categoriesRef, c.id), c));
      months.forEach((m) => batch.set(doc(monthsRef, m.id), m));
      expenses.forEach((e) => batch.set(doc(expensesRef, e.id), e));
      batch.set(
        settingsRef,
        {
          seeded: true,
          activeMonth: months[0]?.id ?? null,
          hideEmptyCategories: true,
          defaultSalary: months[0]?.startingSalary ?? 0,
        },
        { merge: true },
      );
      return batch.commit();
    },

    async wipe() {
      const snapshots = await Promise.all([
        new Promise((res) => onSnapshot(expensesRef, res)),
        new Promise((res) => onSnapshot(monthsRef, res)),
        new Promise((res) => onSnapshot(categoriesRef, res)),
      ]);
      const jobs = [];
      snapshots.forEach((snap) =>
        snap.docs.forEach((d) => jobs.push(deleteDoc(d.ref))),
      );
      await Promise.all(jobs);
      await setDoc(settingsRef, { seeded: true, activeMonth: null }, { merge: true });
    },
  };
}

/* ------------------------------------------------------------------ */
/*  localStorage adapter (offline / no-config fallback)                */
/* ------------------------------------------------------------------ */

function createLocalStore() {
  const blank = () => ({ expenses: [], months: {}, categories: [], settings: {} });

  const read = () => {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (!raw) return blank();
      const parsed = JSON.parse(raw);
      return {
        expenses: parsed.expenses || [],
        months: parsed.months || {},
        categories: parsed.categories || [],
        settings: parsed.settings || {},
      };
    } catch {
      return blank();
    }
  };

  let state = read();
  const subs = new Set();

  const persist = () => {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(state));
    } catch {
      /* quota — ignore */
    }
  };

  const snapshot = () => ({
    expenses: state.expenses,
    months: Object.entries(state.months).map(([id, v]) => ({ id, ...v })),
    categories: state.categories,
    settings: state.settings,
  });

  const emit = () => {
    persist();
    const snap = snapshot();
    subs.forEach((fn) => fn(snap));
  };

  return {
    kind: 'local',

    subscribe({ expenses, months, categories, settings }) {
      const fire = (snap) => {
        const s = snap || snapshot();
        expenses(s.expenses);
        months(s.months);
        categories(s.categories);
        settings(s.settings);
      };
      subs.add(fire);
      fire();
      return () => subs.delete(fire);
    },

    addExpense(data) {
      state.expenses = [{ id: newId(), ...data, createdAt: Date.now() }, ...state.expenses];
      emit();
    },
    addExpenses(items) {
      if (!items.length) return;
      const now = Date.now();
      state.expenses = [
        ...items.map((item, i) => ({ id: newId(), ...item, createdAt: now - i })),
        ...state.expenses,
      ];
      emit();
    },
    updateExpense(id, patch) {
      state.expenses = state.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e));
      emit();
    },
    deleteExpense(id) {
      state.expenses = state.expenses.filter((e) => e.id !== id);
      emit();
    },
    deleteExpenses(ids) {
      const set = new Set(ids);
      state.expenses = state.expenses.filter((e) => !set.has(e.id));
      emit();
    },

    saveMonth(id, data) {
      state.months = { ...state.months, [id]: { ...(state.months[id] || {}), ...data } };
      emit();
    },
    deleteMonth(id) {
      const next = { ...state.months };
      delete next[id];
      state.months = next;
      emit();
    },

    addCategory(data) {
      state.categories = [
        ...state.categories,
        { id: newId(), ...data, createdAt: Date.now() },
      ];
      emit();
    },
    updateCategory(id, patch) {
      state.categories = state.categories.map((c) => (c.id === id ? { ...c, ...patch } : c));
      emit();
    },
    deleteCategory(id) {
      state.categories = state.categories.filter((c) => c.id !== id);
      emit();
    },

    saveSettings(patch) {
      state.settings = { ...state.settings, ...patch };
      emit();
    },

    seed({ categories, months, expenses }) {
      state.categories = [...state.categories, ...categories];
      months.forEach((m) => {
        state.months = { ...state.months, [m.id]: m };
      });
      state.expenses = [...expenses, ...state.expenses];
      state.settings = {
        ...state.settings,
        seeded: true,
        activeMonth: months[0]?.id ?? null,
        hideEmptyCategories: true,
        defaultSalary: months[0]?.startingSalary ?? 0,
      };
      emit();
    },

    wipe() {
      state = { ...blank(), settings: { seeded: true, activeMonth: null } };
      emit();
    },
  };
}

export function createStore(uid) {
  return isFirebaseConfigured && uid ? createFirestoreStore(uid) : createLocalStore();
}