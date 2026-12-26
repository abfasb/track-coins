import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft, ChevronRight, Plus, MoreHorizontal, Moon, Sun, Settings as Cog,
  Download, RotateCcw, Cloud, CloudOff, CornerDownLeft, X, Check, Pencil,
  Trash2, ListFilter, Mail, LogOut, TriangleAlert, Monitor, Tags, Database, User,
  Smartphone, PiggyBank
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import {
  getAuth, onAuthStateChanged, signInAnonymously, signOut,
  EmailAuthProvider, linkWithCredential,
} from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, addDoc, updateDoc, deleteDoc, onSnapshot, writeBatch, setDoc,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const FIREBASE_ON = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
let fbAuth = null;
let fbDb = null;

if (FIREBASE_ON) {
  const fbApp = initializeApp(firebaseConfig);
  fbAuth = getAuth(fbApp);
  fbDb = initializeFirestore(fbApp, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   CONSTANTS & HELPERS
   ═══════════════════════════════════════════════════════════════════════ */

const DEFAULT_CATEGORIES = [
  { name: 'Housing & Rent', color: '#78716C' },
  { name: 'Bills & Utilities', color: '#64748B' },
  { name: 'Debt & Loans', color: '#A8A29E' },
  { name: 'Food & Groceries', color: '#7C9082' },
  { name: 'Dining & Takeout', color: '#A98F6B' },
  { name: 'Transport & Fuel', color: '#6E7E8F' },
  { name: 'Health & Fitness', color: '#7E8C7A' },
  { name: 'Personal Care', color: '#9C8F86' },
  { name: 'Shopping & Apparel', color: '#8A8F98' },
  { name: 'Gifts & Family', color: '#A8837E' },
  { name: 'Travel & Leisure', color: '#6F8F8A' },
  { name: 'Savings & Buffer', color: '#0F7350' },
  { name: 'Subscriptions & Software', color: '#7C7F8C' },
  { name: 'Other', color: '#A5A093' },
];

const RECURRING = ['Housing & Rent', 'Bills & Utilities', 'Subscriptions & Software', 'Debt & Loans'];

const SWATCHES = [
  '#78716C', '#64748B', '#A8A29E', '#7C9082', '#A98F6B', '#6E7E8F',
  '#7E8C7A', '#9C8F86', '#8A8F98', '#A8837E', '#6F8F8A', '#0F7350',
  '#7C7F8C', '#A5A093', '#B42318',
];

const UNCAT = { id: '__none__', name: 'Uncategorized', color: '#A5A093' };

/* Savings accent — matches the "Savings & Buffer" category green */
const SAVINGS_COLOR = '#0F7350';

const cx = (...a) => a.filter(Boolean).join(' ');
const makeId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function monthKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  return monthKey(new Date(y, m - 1 + delta, 1));
}
function monthLabel(key) {
  if (!key) return '';
  const [y, m] = key.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

const NUM_FMT = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 2 });

function formatPeso(n) {
  const v = Number(n) || 0;
  const sign = v < 0 ? '−' : '';
  return `${sign}₱${NUM_FMT.format(Math.abs(v))}`;
}
function parseAmt(input) {
  const cleaned = String(input ?? '').replace(/[^0-9.]/g, '');
  if (!cleaned) return 0;
  const parts = cleaned.split('.');
  const normalized = parts.length > 1 ? `${parts[0]}.${parts.slice(1).join('')}` : parts[0];
  const n = parseFloat(normalized);
  return Number.isFinite(n) ? n : 0;
}
function formatDate(ts) {
  const d = new Date(ts || Date.now());
  return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
}

const LOCAL_KEY = 'peso-ledger:v2';

function createLocalStore() {
  let state = (() => {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      return raw ? JSON.parse(raw) : { expenses: [], months: {}, categories: [], settings: {} };
    } catch {
      return { expenses: [], months: {}, categories: [], settings: {} };
    }
  })();

  const subs = new Set();
  const persist = () => { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(state)); } catch {} };
  const snap = () => ({
    expenses: state.expenses,
    months: Object.entries(state.months).map(([id, v]) => ({ id, ...v })),
    categories: state.categories,
    settings: state.settings,
  });
  const emit = () => { persist(); const s = snap(); subs.forEach((fn) => fn(s)); };

  return {
    kind: 'local',
    subscribe(handlers) {
      const fire = (s) => {
        handlers.expenses?.(s.expenses);
        handlers.months?.(s.months);
        handlers.categories?.(s.categories);
        handlers.settings?.(s.settings);
      };
      fire(snap());
      subs.add(fire);
      return () => subs.delete(fire);
    },
    addExpense(data) { state.expenses = [{ id: makeId(), ...data, createdAt: Date.now() }, ...state.expenses]; emit(); },
    addExpenses(items) {
      const now = Date.now();
      state.expenses = [...items.map((it, i) => ({ id: makeId(), ...it, createdAt: now - i })), ...state.expenses];
      emit();
    },
    updateExpense(id, patch) { state.expenses = state.expenses.map((e) => e.id === id ? { ...e, ...patch } : e); emit(); },
    deleteExpense(id) { state.expenses = state.expenses.filter((e) => e.id !== id); emit(); },
    deleteExpenses(ids) { const s = new Set(ids); state.expenses = state.expenses.filter((e) => !s.has(e.id)); emit(); },
    saveMonth(id, data) { state.months = { ...state.months, [id]: { ...(state.months[id] || {}), ...data } }; emit(); },
    addCategory(data) { state.categories = [...state.categories, { id: makeId(), ...data, createdAt: Date.now() }]; emit(); },
    updateCategory(id, patch) { state.categories = state.categories.map((c) => c.id === id ? { ...c, ...patch } : c); emit(); },
    deleteCategory(id) { state.categories = state.categories.filter((c) => c.id !== id); emit(); },
    saveSettings(patch) { state.settings = { ...state.settings, ...patch }; emit(); },
    seed({ categories, months }) {
      state.categories = [...state.categories, ...categories];
      months.forEach((m) => { state.months = { ...state.months, [m.id]: m }; });
      state.settings = { ...state.settings, seeded: true, activeMonth: months[0]?.id ?? null };
      emit();
    },
    wipe() { state = { expenses: [], months: {}, categories: [], settings: { seeded: true, activeMonth: null } }; emit(); },
  };
}

function createFirebaseStore(uid) {
  const exRef = collection(fbDb, 'users', uid, 'expenses');
  const moRef = collection(fbDb, 'users', uid, 'months');
  const caRef = collection(fbDb, 'users', uid, 'categories');
  const stRef = doc(fbDb, 'users', uid, 'settings', 'app');
  const toArr = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));

  return {
    kind: 'firebase',
    subscribe(handlers) {
      const onErr = (name) => (err) => {
        console.error(`[firebase:${name}]`, err);
        handlers.error?.(name, err);
      };
      const unsubs = [
        onSnapshot(exRef, (s) => handlers.expenses?.(toArr(s)), onErr('expenses')),
        onSnapshot(moRef, (s) => handlers.months?.(toArr(s)), onErr('months')),
        onSnapshot(caRef, (s) => handlers.categories?.(toArr(s)), onErr('categories')),
        onSnapshot(stRef, (s) => handlers.settings?.(s.exists() ? s.data() : {}), onErr('settings')),
      ];
      return () => unsubs.forEach((u) => u());
    },
    addExpense(data) { return addDoc(exRef, { ...data, createdAt: Date.now() }); },
    addExpenses(items) {
      if (!items.length) return Promise.resolve();
      const b = writeBatch(fbDb);
      const now = Date.now();
      items.forEach((it, i) => b.set(doc(exRef), { ...it, createdAt: now - i }));
      return b.commit();
    },
    updateExpense(id, patch) { return updateDoc(doc(exRef, id), patch); },
    deleteExpense(id) { return deleteDoc(doc(exRef, id)); },
    deleteExpenses(ids) {
      if (!ids.length) return Promise.resolve();
      const b = writeBatch(fbDb);
      ids.forEach((id) => b.delete(doc(exRef, id)));
      return b.commit();
    },
    saveMonth(id, data) { return setDoc(doc(moRef, id), data, { merge: true }); },
    addCategory(data) { return addDoc(caRef, { ...data, createdAt: Date.now() }); },
    updateCategory(id, patch) { return updateDoc(doc(caRef, id), patch); },
    deleteCategory(id) { return deleteDoc(doc(caRef, id)); },
    saveSettings(patch) { return setDoc(stRef, patch, { merge: true }); },
    seed({ categories, months }) {
      const b = writeBatch(fbDb);
      categories.forEach((c) => b.set(doc(caRef, c.id), c));
      months.forEach((m) => b.set(doc(moRef, m.id), m));
      b.set(stRef, { seeded: true, activeMonth: months[0]?.id ?? null }, { merge: true });
      return b.commit();
    },
    async wipe() {
      const snaps = await Promise.all([
        new Promise((r) => onSnapshot(exRef, r)),
        new Promise((r) => onSnapshot(moRef, r)),
        new Promise((r) => onSnapshot(caRef, r)),
      ]);
      const jobs = [];
      snaps.forEach((s) => s.docs.forEach((d) => jobs.push(deleteDoc(d.ref))));
      await Promise.all(jobs);
      await setDoc(stRef, { seeded: true, activeMonth: null }, { merge: true });
    },
  };
}

const createStore = (uid) => (FIREBASE_ON && uid ? createFirebaseStore(uid) : createLocalStore());

function useAuth() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!FIREBASE_ON);

  useEffect(() => {
    if (!FIREBASE_ON) return undefined;
    let cancelled = false;
    const unsub = onAuthStateChanged(fbAuth, async (next) => {
      if (cancelled) return;
      if (next) { setUser(next); setReady(true); return; }
      try { await signInAnonymously(fbAuth); }
      catch (err) { console.error('[auth]', err); setReady(true); }
    });
    return () => { cancelled = true; unsub(); };
  }, []);

  const linkEmail = useCallback(async (email, password) => {
    if (!fbAuth?.currentUser) throw new Error('No active session.');
    await linkWithCredential(fbAuth.currentUser, EmailAuthProvider.credential(email, password));
  }, []);
  const signOutNow = useCallback(() => (FIREBASE_ON ? signOut(fbAuth) : Promise.resolve()), []);

  return { user, ready, linkEmail, signOutNow, mode: FIREBASE_ON && user ? 'firebase' : 'local' };
}

function useTheme() {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('peso-ledger:theme') || 'system'; } catch { return 'system'; }
  });

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches);
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    try { localStorage.setItem('peso-ledger:theme', theme); } catch {}
    if (theme !== 'system') return undefined;
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);

  const toggle = useCallback(() => setTheme((cur) => {
    const isDark = cur === 'dark' || (cur === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    return isDark ? 'light' : 'dark';
  }), []);

  return { theme, setTheme, toggle };
}

function useToasts() {
  const [toasts, setToasts] = useState([]);
  const ref = useRef(0);
  const dismiss = useCallback((id) => setToasts((l) => l.filter((t) => t.id !== id)), []);
  const push = useCallback((t) => {
    ref.current += 1;
    const id = ref.current;
    setToasts((l) => [...l, { id, ...t }]);
    setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), t.duration ?? 4200);
  }, []);
  return { toasts, push, dismiss };
}

function usePWA() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) {
      setIsInstalled(true);
    }
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const triggerInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  return { installPrompt, isInstalled, triggerInstall };
}

function useBudget(uid) {
  const [state, setState] = useState({ expenses: [], months: [], categories: [], settings: {} });
  const [loading, setLoading] = useState(true);
  const [activeMonth, setActiveMonthState] = useState(() => monthKey());
  const storeRef = useRef(null);
  const arrived = useRef({ e: false, m: false, c: false, s: false });
  const seeded = useRef(false);
  const initMonth = useRef(false);

  useEffect(() => {
    const store = createStore(uid);
    storeRef.current = store;
    arrived.current = { e: false, m: false, c: false, s: false };
    seeded.current = false;
    initMonth.current = false;
    setLoading(true);
    setState({ expenses: [], months: [], categories: [], settings: {} });

    const check = () => {
      const a = arrived.current;
      if (a.e && a.m && a.c && a.s) setLoading(false);
    };

    const unsub = store.subscribe({
      expenses: (expenses) => { arrived.current.e = true; setState((s) => ({ ...s, expenses })); check(); },
      months: (months) => { arrived.current.m = true; setState((s) => ({ ...s, months })); check(); },
      categories: (categories) => { arrived.current.c = true; setState((s) => ({ ...s, categories })); check(); },
      settings: (settings) => { arrived.current.s = true; setState((s) => ({ ...s, settings })); check(); },
      error: (name) => {
        if (name === 'expenses') arrived.current.e = true;
        if (name === 'months') arrived.current.m = true;
        if (name === 'categories') arrived.current.c = true;
        if (name === 'settings') arrived.current.s = true;
        check();
      }
    });
    return () => unsub();
  }, [uid]);

  useEffect(() => {
    if (loading) return;
    const store = storeRef.current;
    if (!store) return;

    if (!initMonth.current) {
      initMonth.current = true;
      if (state.settings.activeMonth) setActiveMonthState(state.settings.activeMonth);
    }

    if (!seeded.current) {
      seeded.current = true;
      if (!state.settings.seeded) {
        const empty = !state.categories.length && !state.expenses.length && !state.months.length;
        if (empty) {
          const now = Date.now();
          const categories = DEFAULT_CATEGORIES.map((c, i) => ({
            id: makeId(), name: c.name, color: c.color, isDefault: true, order: i, createdAt: now,
          }));
          const current = monthKey();
          const months = [{ id: current, startingSalary: 0, extraIncome: 0, savingsDeduction: 0, createdAt: now }];
          Promise.resolve(store.seed({ categories, months })).catch((err) => console.error('Seed failed:', err));
          setActiveMonthState(current);
        } else {
          Promise.resolve(store.saveSettings({ seeded: true })).catch(console.error);
        }
      }
    }
  }, [loading, state]);

  const catMap = useMemo(
    () => Object.fromEntries(state.categories.map((c) => [c.id, c])),
    [state.categories],
  );
  const monthRecord = useMemo(
    () => state.months.find((m) => m.id === activeMonth) || { id: activeMonth, startingSalary: 0, extraIncome: 0, savingsDeduction: 0 },
    [state.months, activeMonth],
  );
  const startingSalary = Number(monthRecord.startingSalary) || 0;
  const extraIncome = Number(monthRecord.extraIncome) || 0;
  const savingsDeduction = Number(monthRecord.savingsDeduction) || 0;
  const pool = startingSalary + extraIncome;

  const monthExpenses = useMemo(
    () => state.expenses.filter((e) => e.month === activeMonth),
    [state.expenses, activeMonth],
  );
  const totalDeducted = useMemo(
    () => monthExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0),
    [monthExpenses],
  );
  const remaining = pool - savingsDeduction - totalDeducted;

  /* Percentage breakdown — savings + expenses + remaining = 100% */
  const pctExpenses = pool > 0 ? (totalDeducted / pool) * 100 : (totalDeducted > 0 ? 100 : 0);
  const pctSavings = pool > 0 ? (savingsDeduction / pool) * 100 : (savingsDeduction > 0 ? 100 : 0);
  const pctRemaining = 100 - pctExpenses - pctSavings; // can be negative when overspent

  const catTotals = useMemo(
    () => state.categories
      .map((c) => {
        const items = monthExpenses.filter((e) => e.categoryId === c.id);
        const total = items.reduce((s, e) => s + (Number(e.amount) || 0), 0);
        return { ...c, count: items.length, total, share: pool > 0 ? (total / pool) * 100 : 0 };
      })
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)),
    [state.categories, monthExpenses, pool],
  );

  /* ── Savings aggregation (cumulative across all months, never resets) ── */
  const savingsTotal = useMemo(
    () => state.months.reduce((s, m) => s + (Number(m.savingsDeduction) || 0), 0),
    [state.months],
  );

  const savingsHistory = useMemo(
    () => state.months
      .filter((m) => (Number(m.savingsDeduction) || 0) > 0)
      .sort((a, b) => a.id.localeCompare(b.id)) // oldest → newest
      .map((m) => {
        const mPool = (Number(m.startingSalary) || 0) + (Number(m.extraIncome) || 0);
        const amt = Number(m.savingsDeduction) || 0;
        return {
          ...m,
          savingsAmount: amt,
          pool: mPool,
          pct: mPool > 0 ? (amt / mPool) * 100 : 0,
        };
      }),
    [state.months],
  );

  const setActiveMonth = useCallback((m) => {
    setActiveMonthState(m);
    Promise.resolve(storeRef.current?.saveSettings({ activeMonth: m })).catch(console.error);
  }, []);

  const actions = useMemo(() => ({
    addExpense: (d) => Promise.resolve(storeRef.current?.addExpense(d)).catch(console.error),
    addExpenses: (items) => Promise.resolve(storeRef.current?.addExpenses(items)).catch(console.error),
    updateExpense: (id, p) => Promise.resolve(storeRef.current?.updateExpense(id, p)).catch(console.error),
    deleteExpense: (id) => Promise.resolve(storeRef.current?.deleteExpense(id)).catch(console.error),
    deleteExpenses: (ids) => Promise.resolve(storeRef.current?.deleteExpenses(ids)).catch(console.error),
    saveMonth: (id, p) => Promise.resolve(storeRef.current?.saveMonth(id, p)).catch(console.error),
    addCategory: (d) => Promise.resolve(storeRef.current?.addCategory(d)).catch(console.error),
    updateCategory: (id, p) => Promise.resolve(storeRef.current?.updateCategory(id, p)).catch(console.error),
    deleteCategory: (id) => Promise.resolve(storeRef.current?.deleteCategory(id)).catch(console.error),
    saveSettings: (p) => Promise.resolve(storeRef.current?.saveSettings(p)).catch(console.error),
    wipe: () => Promise.resolve(storeRef.current?.wipe()).catch(console.error),
  }), []);

  return {
    ...state,
    loading,
    activeMonth, setActiveMonth,
    startingSalary, extraIncome, savingsDeduction, pool,
    monthExpenses, totalDeducted, remaining,
    pctExpenses, pctSavings, pctRemaining,
    catTotals, catMap,
    savingsTotal, savingsHistory,
    monthRecord,
    ...actions,
    storeKind: storeRef.current?.kind ?? 'local',
  };
}

const btnBase = 'inline-flex items-center justify-center gap-1.5 rounded-lg text-[13px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20 disabled:pointer-events-none disabled:opacity-40 select-none';
const btnPrimary = 'h-9 px-3.5 bg-accent text-accent-fg hover:opacity-90 active:scale-[0.98] shadow-sm';
const btnOutline = 'h-9 px-3 border border-line bg-surface text-ink hover:bg-hover active:scale-[0.98] shadow-sm';
const btnGhost = 'h-9 px-2.5 text-muted hover:bg-hover hover:text-ink';
const btnIcon = 'h-8 w-8 text-muted hover:bg-hover hover:text-ink rounded-lg';
const inputBase = 'h-9 w-full rounded-lg border border-line bg-surface px-3 text-[13px] text-ink placeholder:text-faint transition-colors focus:border-lineStrong focus:outline-none focus:ring-2 focus:ring-ink/10';

function Modal({ open, onClose, title, description, children, footer, width = 'max-w-xl' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6 overflow-hidden">
      <div
        className="absolute inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-sm animate-[rowIn_160ms_ease]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={cx(
          'relative flex max-h-[90vh] w-full flex-col rounded-t-2xl border border-line bg-surface shadow-2xl sm:rounded-2xl',
          width,
        )}
        style={{ animation: 'modalIn 220ms cubic-bezier(0.16,1,0.3,1)' }}
      >
        {(title || description) && (
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 sm:px-6 py-4 sm:py-5">
            <div>
              <h2 className="text-[16px] font-semibold tracking-tight">{title}</h2>
              {description && <p className="mt-1 text-[12px] text-muted">{description}</p>}
            </div>
            <button type="button" onClick={onClose} className={cx(btnBase, btnIcon, '-mr-2 -mt-1')} aria-label="Close">
              <X size={16} strokeWidth={2} />
            </button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-line px-5 sm:px-6 py-4">{footer}</div>
        )}
      </div>
    </div>,
    document.body
  );
}

function MoneyInput({ value, onCommit, className, inputClassName, ariaLabel }) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');
  const cancel = useRef(false);
  const ref = useRef(null);

  const commit = () => {
    setFocused(false);
    if (cancel.current) { cancel.current = false; return; }
    const n = parseAmt(draft);
    if (n !== Number(value)) onCommit?.(n);
  };

  return (
    <div className={cx('flex items-baseline min-w-0', className)}>
      <span className="mr-1 text-[0.65em] font-medium text-faint">₱</span>
      <input
        ref={ref}
        aria-label={ariaLabel}
        inputMode="decimal"
        value={focused ? draft : value ? NUM_FMT.format(value) : ''}
        placeholder="0"
        onFocus={() => {
          setFocused(true);
          setDraft(value ? String(value) : '');
          requestAnimationFrame(() => ref.current?.select());
        }}
        onChange={(e) => setDraft(e.target.value.replace(/[^0-9.]/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
          if (e.key === 'Escape') { cancel.current = true; e.currentTarget.blur(); }
        }}
        className={cx(
          'num w-full min-w-0 border-b border-transparent bg-transparent pb-0.5 text-ink transition-colors',
          'placeholder:text-faint focus:border-lineStrong focus:outline-none',
          inputClassName,
        )}
      />
    </div>
  );
}

function Dropdown({ trigger, children, align = 'right', width = 'w-56' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o), close: () => setOpen(false) })}
      {open && (
        <div
          className={cx(
            'absolute z-50 mt-1.5 rounded-xl border border-line bg-surface p-1 shadow-xl max-w-[calc(100vw-2rem)]',
            align === 'right' ? 'right-0' : 'left-0',
            width,
          )}
          style={{ animation: 'rowIn 140ms ease' }}
        >
          {children({ close: () => setOpen(false) })}
        </div>
      )}
    </div>
  );
}

function MenuItem({ icon: Icon, children, onClick, danger = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors',
        danger ? 'text-negative hover:bg-negative/10' : 'text-ink hover:bg-hover',
      )}
    >
      {Icon && <Icon size={14} strokeWidth={2} className={danger ? 'text-negative' : 'text-muted'} />}
      <span className="flex-1 truncate min-w-0">{children}</span>
    </button>
  );
}

function CategorySelect({ categories, value, onChange, onCreate, className }) {
  const selected = categories.find((c) => c.id === value) || UNCAT;
  return (
    <Dropdown
      align="left"
      width="w-64"
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          className={cx(
            'flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-left text-[13px] transition-colors',
            'hover:bg-hover focus:border-lineStrong focus:outline-none focus:ring-2 focus:ring-ink/10 min-w-0',
            className,
          )}
        >
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: selected.color }} />
          <span className="flex-1 truncate text-ink font-medium min-w-0">{selected.name}</span>
          <ChevronRight size={12} strokeWidth={2} className="shrink-0 text-faint" />
        </button>
      )}
    >
      {({ close }) => (
        <>
          <div className="max-h-64 overflow-y-auto">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => { onChange(cat.id); close(); }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-ink hover:bg-hover"
              >
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: cat.color }} />
                <span className="flex-1 truncate min-w-0">{cat.name}</span>
                {cat.id === value && <Check size={14} strokeWidth={2.5} className="text-positive shrink-0" />}
              </button>
            ))}
          </div>
          <div className="mt-1 border-t border-line pt-1">
            <button
              type="button"
              onClick={() => { close(); onCreate?.(); }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-muted hover:bg-hover hover:text-ink"
            >
              <Plus size={14} strokeWidth={2} className="shrink-0" /> New category
            </button>
          </div>
        </>
      )}
    </Dropdown>
  );
}

function TopBar({ month, onMonthChange, onNewMonth, onMenuOpen, onSettings, onToggleTheme, theme, onSavings }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-8">
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="grid h-8 w-8 place-items-center rounded-xl bg-accent text-[14px] font-bold text-accent-fg shadow-sm">
            ₱
          </div>
          <span className="hidden text-[13px] font-semibold uppercase tracking-[0.14em] text-ink md:block">
            Peso Ledger
          </span>
        </div>

        <div className="flex items-center rounded-xl border border-line bg-surface shadow-sm shrink-0">
          <button
            type="button"
            onClick={() => onMonthChange(shiftMonth(month, -1))}
            className="grid h-8 w-8 sm:h-9 sm:w-9 place-items-center rounded-l-xl text-muted transition-colors hover:bg-hover hover:text-ink"
            aria-label="Previous month"
          >
            <ChevronLeft size={16} strokeWidth={2} />
          </button>
          <div className="num min-w-[100px] sm:min-w-[130px] px-1 text-center text-[12px] sm:text-[13px] font-semibold tracking-tight">
            {monthLabel(month)}
          </div>
          <button
            type="button"
            onClick={() => onMonthChange(shiftMonth(month, 1))}
            className="grid h-8 w-8 sm:h-9 sm:w-9 place-items-center rounded-r-xl text-muted transition-colors hover:bg-hover hover:text-ink"
            aria-label="Next month"
          >
            <ChevronRight size={16} strokeWidth={2} />
          </button>
        </div>

        <div className="flex items-center justify-end gap-0.5 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onNewMonth}
            className="hidden h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-[13px] font-medium text-ink shadow-sm transition-colors hover:bg-hover md:inline-flex"
          >
            <Plus size={14} strokeWidth={2} /> New month
          </button>
          <button
            type="button"
            onClick={onNewMonth}
            className={cx(btnBase, btnIcon, 'md:hidden h-8 w-8')}
            aria-label="New month"
          >
            <Plus size={18} strokeWidth={2} />
          </button>

          <Dropdown
            width="w-52"
            trigger={({ toggle }) => (
              <button type="button" onClick={toggle} className={cx(btnBase, btnIcon, 'h-8 w-8')} aria-label="Actions">
                <MoreHorizontal size={18} strokeWidth={2} />
              </button>
            )}
          >
            {({ close }) => (
              <>
                <MenuItem icon={Download} onClick={() => { close(); onMenuOpen('csv'); }}>Export CSV</MenuItem>
                <MenuItem icon={Download} onClick={() => { close(); onMenuOpen('json'); }}>Export JSON</MenuItem>
                <div className="my-1 h-px bg-line" />
                <MenuItem danger icon={RotateCcw} onClick={() => { close(); onMenuOpen('reset'); }}>
                  Reset this month
                </MenuItem>
              </>
            )}
          </Dropdown>

          <div className="mx-0.5 h-5 w-px bg-line hidden sm:block" />

          <button type="button" onClick={onSavings} className={cx(btnBase, btnIcon, 'h-8 w-8')} aria-label="Savings">
            <PiggyBank size={16} strokeWidth={2} />
          </button>

          <button type="button" onClick={onToggleTheme} className={cx(btnBase, btnIcon, 'h-8 w-8')} aria-label="Toggle theme">
            {theme === 'dark' ? <Sun size={16} strokeWidth={2} /> : <Moon size={16} strokeWidth={2} />}
          </button>

          <button type="button" onClick={onSettings} className={cx(btnBase, btnIcon, 'h-8 w-8')} aria-label="Settings">
            <Cog size={16} strokeWidth={2} />
          </button>
        </div>
      </div>
    </header>
  );
}

function Hero({
  month, startingSalary, extraIncome, savingsDeduction, pool,
  totalDeducted, remaining, pctExpenses, pctSavings, pctRemaining,
  savingsTotal,
  onSalaryChange, onExtraChange, onSavingsChange, onOpenSavings,
}) {
  const overspent = remaining < 0;
  const absPct = Math.abs(pctRemaining);
  const savingsW = Math.min(100, Math.max(0, pctSavings));
  const expensesW = Math.min(100 - savingsW, Math.max(0, pctExpenses));
  const hasPool = pool > 0;

  return (
    <section className="border-b border-line bg-surface/30">
      <div className="mx-auto max-w-6xl px-5 pb-12 pt-10 sm:px-8 sm:pb-16 sm:pt-14 overflow-hidden">
        <div className="grid items-end gap-10 lg:grid-cols-[1fr_auto] lg:gap-16">
          {/* Left — hero number */}
          <div className="min-w-0">
            <div className="mb-4 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.2em] text-muted">
              <span className={cx('h-2 w-2 rounded-full shadow-sm', overspent ? 'bg-negative' : 'bg-positive')} />
              <span>Remaining cash</span>
              <span className="h-px flex-1 bg-line hidden sm:block" />
              <span className="num font-medium tracking-widest text-faint hidden sm:block">{monthLabel(month)}</span>
            </div>

            <div
              key={remaining}
              className={cx(
                'num truncate font-semibold leading-[0.9] tracking-[-0.04em]',
                'text-[clamp(56px,12vw,120px)]',
                overspent ? 'text-negative' : 'text-ink',
              )}
              style={{ animation: 'heroIn 300ms cubic-bezier(0.16,1,0.3,1)' }}
            >
              {formatPeso(remaining)}
            </div>

            {hasPool ? (
              <div className="mt-5 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[13px] text-muted">
                <span className={cx('num font-semibold', overspent ? 'text-negative' : 'text-ink')}>
                  {Math.round(absPct)}%
                </span>
                <span>{overspent ? 'over budget of' : 'left from'} {formatPeso(pool)}</span>
                <span className="text-faint">·</span>
                <span className="num font-medium">{Math.round(pctSavings)}% saved</span>
                <span className="text-faint">·</span>
                <span className="num font-medium">{Math.round(pctExpenses)}% spent</span>
              </div>
            ) : (
              <div className="mt-5 text-[13px] text-muted">
                Set a starting salary to see your breakdown.
              </div>
            )}

            {/* Savings pill */}
            <button
              type="button"
              onClick={onOpenSavings}
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[12px] font-semibold text-muted hover:bg-hover hover:text-ink transition-colors shadow-sm"
            >
              <span className="h-2 w-2 rounded-full" style={{ background: SAVINGS_COLOR }} />
              <PiggyBank size={12} strokeWidth={2} />
              <span className="num">{formatPeso(savingsTotal)} saved</span>
              <ChevronRight size={12} strokeWidth={2} className="text-faint" />
            </button>
          </div>

          {/* Right — 4 stat inputs */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:w-[420px] lg:grid-cols-1 lg:gap-6">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted mb-1.5">
                Starting salary
              </div>
              <MoneyInput
                value={startingSalary}
                onCommit={onSalaryChange}
                ariaLabel="Starting salary"
                className="text-[22px] font-semibold tracking-tight"
                inputClassName="text-[22px] font-semibold tracking-tight"
              />
            </div>

            <div className="border-t border-line pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6 lg:border-t lg:border-l-0 lg:pt-4 lg:pl-0">
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted mb-1.5">
                Extra income
              </div>
              <MoneyInput
                value={extraIncome}
                onCommit={onExtraChange}
                ariaLabel="Extra income"
                className="text-[18px] font-medium tracking-tight"
                inputClassName="text-[18px] font-medium tracking-tight"
              />
            </div>

            <div className="border-t border-line pt-4 lg:border-t lg:pt-4">
              <div className="flex items-center justify-between mb-1.5">
                <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">
                  Savings
                </div>
                <button
                  type="button"
                  onClick={onOpenSavings}
                  className="flex items-center gap-1 text-[10px] font-semibold text-muted hover:text-ink transition-colors"
                >
                  <PiggyBank size={11} strokeWidth={2} /> View
                </button>
              </div>
              <MoneyInput
                value={savingsDeduction}
                onCommit={onSavingsChange}
                ariaLabel="Savings deduction"
                className="text-[18px] font-medium tracking-tight"
                inputClassName="text-[18px] font-medium tracking-tight"
              />
              <div className="mt-1 text-[10px] font-medium text-muted">
                {hasPool && <>~{Math.round(pctSavings)}% of salary · </>}
                <span className="num">{formatPeso(savingsTotal)}</span> total
              </div>
            </div>

            <div className="border-t border-line pt-4 sm:border-l sm:pl-6 lg:border-t lg:border-l-0 lg:pt-4 lg:pl-0">
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted mb-1.5">
                Total deducted
              </div>
              <div className="num text-[18px] font-medium tracking-tight text-ink mt-1">
                {formatPeso(totalDeducted)}
              </div>
            </div>
          </div>
        </div>

        {/* Stacked progress bar */}
        <div className="mt-10">
          <div className="h-2 w-full overflow-hidden rounded-full bg-line shadow-inner flex">
            {savingsW > 0 && (
              <div
                className="h-full transition-all duration-700 ease-out"
                style={{ width: `${savingsW}%`, background: SAVINGS_COLOR }}
              />
            )}
            <div
              className={cx(
                'h-full transition-all duration-700 ease-out',
                overspent ? 'bg-negative' : 'bg-ink',
              )}
              style={{ width: `${expensesW}%` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 text-[12px] text-muted font-medium flex-wrap">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: SAVINGS_COLOR }} />
                <span className="num">
                  <span className="font-bold text-ink">{Math.round(pctSavings)}%</span> saved
                </span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className={cx('h-2 w-2 rounded-full', overspent ? 'bg-negative' : 'bg-ink')} />
                <span className="num">
                  <span className={cx('font-bold', overspent ? 'text-negative' : 'text-ink')}>
                    {Math.round(pctExpenses)}%
                  </span> spent
                </span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-line" />
                <span className="num">
                  <span className={cx('font-bold', overspent ? 'text-negative' : 'text-muted')}>
                    {Math.round(Math.abs(pctRemaining))}%
                  </span> {overspent ? 'over' : 'left'}
                </span>
              </span>
            </div>
            <span className="num hidden sm:inline">{formatPeso(totalDeducted)}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function QuickAdd({ categories, defaultCategoryId, onAdd, onCreateCategory }) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState(defaultCategoryId || categories[0]?.id || '');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!categoryId || !categories.some((c) => c.id === categoryId)) {
      setCategoryId(defaultCategoryId || categories[0]?.id || '');
    }
  }, [categories, defaultCategoryId, categoryId]);

  const submit = (e) => {
    e.preventDefault();
    const n = parseAmt(amount);
    if (!title.trim()) return setError('Add a short description.');
    if (n <= 0) return setError('Enter an amount greater than zero.');
    onAdd({ title: title.trim(), amount: n, categoryId });
    setTitle('');
    setAmount('');
    setError('');
  };

  return (
    <section className="border-b border-line bg-surface shadow-sm relative z-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <form onSubmit={submit} className="py-4">
          <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-muted">
            <CornerDownLeft size={12} strokeWidth={2.5} />
            New deduction
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              value={title}
              onChange={(e) => { setTitle(e.target.value); setError(''); }}
              placeholder="What did you spend on?"
              className="h-14 min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 py-2 text-[15px] font-medium text-ink placeholder:text-faint placeholder:font-normal transition-colors focus:border-lineStrong focus:outline-none focus:ring-2 focus:ring-ink/10 shadow-sm"
              aria-label="Description"
            />
            <div className="flex flex-col sm:flex-row items-stretch gap-2.5 w-full sm:w-auto">
              <div className="flex h-12 w-full sm:w-36 items-center rounded-xl border border-line bg-surface px-4 shadow-sm shrink-0">
                <span className="text-[14px] font-medium text-muted mr-1">₱</span>
                <input
                  value={amount}
                  onChange={(e) => { setAmount(e.target.value.replace(/[^0-9.]/g, '')); setError(''); }}
                  inputMode="decimal"
                  placeholder="0.00"
                  className="num w-full min-w-0 bg-transparent text-[15px] font-medium text-ink placeholder:text-faint placeholder:font-normal focus:outline-none"
                  aria-label="Amount"
                />
              </div>
              <CategorySelect
                categories={categories}
                value={categoryId}
                onChange={setCategoryId}
                onCreate={onCreateCategory}
                className="h-12 w-full sm:w-48 rounded-xl shrink-0"
              />
              <button
                type="submit"
                className={cx(btnBase, btnPrimary, 'h-12 w-full sm:w-auto shrink-0 px-6 rounded-xl text-[15px]')}
              >
                Deduct
              </button>
            </div>
          </div>
          {error && <p className="mt-2.5 text-[12px] font-medium text-negative">{error}</p>}
        </form>
      </div>
    </section>
  );
}

function ExpenseRow({ expense, category, categories, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(expense.title);
  const [amount, setAmount] = useState(String(expense.amount));
  const [categoryId, setCategoryId] = useState(expense.categoryId);
  const cat = category || UNCAT;

  const start = () => {
    setTitle(expense.title);
    setAmount(String(expense.amount));
    setCategoryId(expense.categoryId);
    setEditing(true);
  };

  const save = () => {
    const t = title.trim();
    const n = parseAmt(amount);
    if (!t || n <= 0) return;
    onUpdate(expense.id, { title: t, amount: n, categoryId });
    setEditing(false);
  };

  if (editing) {
    return (
      <li className="bg-surface2 px-3 sm:px-4 py-3 sm:py-4 rounded-xl shadow-inner border border-lineStrong">
        <div className="flex flex-col gap-2.5">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-[14px] font-medium text-ink focus:border-lineStrong focus:outline-none focus:ring-2 focus:ring-ink/10 shadow-sm"
            autoFocus
            onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false); }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex h-10 flex-1 min-w-[100px] items-center rounded-lg border border-line bg-surface px-3 shadow-sm">
              <span className="text-[13px] font-medium text-muted mr-1">₱</span>
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                inputMode="decimal"
                className="num w-full bg-transparent text-[14px] font-medium text-ink focus:outline-none"
                onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false); }}
              />
            </div>
            <CategorySelect categories={categories} value={categoryId} onChange={setCategoryId} className="h-10 flex-1 min-w-[120px]" />
            <div className="flex items-center gap-2 ml-auto shrink-0">
              <button
                type="button"
                onClick={save}
                className="grid h-10 w-10 place-items-center rounded-lg bg-accent text-accent-fg hover:opacity-90 shadow-sm"
                aria-label="Save"
              >
                <Check size={16} strokeWidth={2.5} />
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="grid h-10 w-10 place-items-center rounded-lg border border-line bg-surface text-muted hover:bg-hover hover:text-ink shadow-sm"
                aria-label="Cancel"
              >
                <X size={16} strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>
      </li>
    );
  }

  return (
    <li className="group relative flex items-center gap-3 sm:gap-4 py-3 sm:py-4 pl-4 sm:pl-5 pr-3 sm:pr-4 transition-colors hover:bg-hover/40">
      <span
        className="absolute inset-y-2 left-0 w-1 rounded-r-md opacity-80 transition-opacity group-hover:opacity-100"
        style={{ background: cat.color }}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold text-ink">{expense.title}</p>
        <p className="mt-1 flex items-center gap-2 text-[11px] font-medium text-muted min-w-0">
          <span className="truncate">{cat.name}</span>
          <span className="text-faint">·</span>
          <span className="num shrink-0">{formatDate(expense.createdAt)}</span>
        </p>
      </div>
      <span className="num shrink-0 text-[14px] font-semibold text-ink">
        −{formatPeso(expense.amount)}
      </span>
      <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        <button
          type="button"
          onClick={start}
          className="grid h-8 w-8 place-items-center rounded-lg text-faint hover:bg-surface hover:text-ink shadow-sm"
          aria-label="Edit"
        >
          <Pencil size={14} strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={() => onDelete(expense)}
          className="grid h-8 w-8 place-items-center rounded-lg text-faint hover:bg-negative/10 hover:text-negative shadow-sm"
          aria-label="Delete"
        >
          <Trash2 size={14} strokeWidth={2} />
        </button>
      </div>
    </li>
  );
}

const SORTS = [
  { id: 'newest', label: 'Newest' },
  { id: 'amount', label: 'Highest' },
  { id: 'category', label: 'Category' },
];

function Ledger({ expenses, categories, catMap, filter, onFilterChange, sort, onSortChange, onUpdate, onDelete }) {
  const present = useMemo(() => {
    const ids = new Set(expenses.map((e) => e.categoryId));
    return categories.filter((c) => ids.has(c.id));
  }, [expenses, categories]);

  const rows = useMemo(() => {
    const base = filter === 'all' ? expenses : expenses.filter((e) => e.categoryId === filter);
    const copy = [...base];
    if (sort === 'amount') copy.sort((a, b) => b.amount - a.amount);
    else if (sort === 'category') copy.sort((a, b) => {
      const an = catMap[a.categoryId]?.name || UNCAT.name;
      const bn = catMap[b.categoryId]?.name || UNCAT.name;
      return an.localeCompare(bn) || b.amount - a.amount;
    });
    else copy.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return copy;
  }, [expenses, filter, sort, catMap]);

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-line px-4 sm:px-5 py-4 bg-surface/50">
        <div className="flex items-center justify-between sm:justify-start gap-2.5">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[15px] font-semibold tracking-tight">Deductions</h2>
            <span className="num rounded-md bg-surface2 border border-line px-2 py-0.5 text-[11px] font-bold text-muted">
              {expenses.length}
            </span>
          </div>
        </div>
        <div className="flex items-center bg-surface2 p-1 rounded-lg border border-line overflow-x-auto no-scrollbar shrink-0">
          {SORTS.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => onSortChange(o.id)}
              className={cx(
                'rounded-md px-3 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap',
                sort === o.id ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink',
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div className="no-scrollbar overflow-x-auto border-b border-line px-4 sm:px-5 py-3 bg-surface/30">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onFilterChange('all')}
            className={cx(
              'shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors',
              filter === 'all'
                ? 'border-transparent bg-ink text-bg shadow-sm'
                : 'border-line bg-surface text-muted hover:bg-hover hover:text-ink',
            )}
          >
            All
          </button>
          {present.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onFilterChange(c.id)}
              className={cx(
                'flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors',
                filter === c.id
                  ? 'border-transparent bg-ink text-bg shadow-sm'
                  : 'border-line bg-surface text-muted hover:bg-hover hover:text-ink',
              )}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 px-6 py-20 text-center">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-surface2 text-faint mb-2">
            <ListFilter size={20} strokeWidth={2} />
          </div>
          <p className="text-[14px] font-semibold text-ink">No deductions yet</p>
          <p className="max-w-[260px] text-[12px] font-medium text-muted">
            {filter === 'all'
              ? 'Add your first expense from the bar above to get started.'
              : 'Nothing logged in this category.'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((e) => (
            <ExpenseRow
              key={e.id}
              expense={e}
              category={catMap[e.categoryId]}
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

function Categories({
  catTotals, hideEmpty, onToggleHideEmpty, filter, onFilter, pool,
  onAdd, onEdit, onDelete,
}) {
  const rows = useMemo(
    () => (hideEmpty ? catTotals.filter((c) => c.count > 0 || c.total > 0) : catTotals),
    [catTotals, hideEmpty],
  );
  const max = Math.max(1, ...rows.map((r) => r.total));
  const sum = rows.reduce((s, r) => s + r.total, 0);

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line px-4 sm:px-5 py-4 bg-surface/50">
        <div className="flex items-center justify-between sm:justify-start gap-2.5">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[15px] font-semibold tracking-tight">Categories</h2>
            <span className="num rounded-md bg-surface2 border border-line px-2 py-0.5 text-[11px] font-bold text-muted">
              {rows.length}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleHideEmpty}
            className="rounded-lg px-3 py-1.5 text-[11px] font-semibold text-muted transition-colors hover:bg-hover hover:text-ink whitespace-nowrap"
          >
            {hideEmpty ? 'Show all' : 'Hide ₱0'}
          </button>
          <button
            type="button"
            onClick={onAdd}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-muted transition-colors hover:bg-hover hover:text-ink whitespace-nowrap"
          >
            <Plus size={12} strokeWidth={2.5} /> Add
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="px-5 py-16 text-center">
          <p className="text-[14px] font-semibold text-ink">Nothing yet</p>
          <p className="mt-1 text-[12px] font-medium text-muted">Log an expense to see the breakdown.</p>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((c) => {
            const active = filter === c.id;
            const isCustom = !c.isDefault;
            return (
              <li key={c.id} className="group relative flex items-center">
                <button
                  type="button"
                  onClick={() => onFilter(active ? 'all' : c.id)}
                  className={cx(
                    'min-w-0 flex-1 px-4 sm:px-5 py-4 text-left transition-colors',
                    active ? 'bg-hover' : 'hover:bg-hover/40',
                  )}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: c.color }} />
                      <span className="truncate text-[13px] font-medium text-ink min-w-0">{c.name}</span>
                      {c.count > 0 && (
                        <span className="num shrink-0 rounded-md bg-surface2 border border-line px-1.5 text-[10px] font-bold text-muted">
                          {c.count}
                        </span>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="num text-[13px] font-semibold text-ink">{formatPeso(c.total)}</div>
                      {pool > 0 && (
                        <div className="num text-[10px] font-bold text-muted">{Math.round(c.share)}%</div>
                      )}
                    </div>
                  </div>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-line shadow-inner">
                    <div
                      className="h-full rounded-full transition-all duration-700 ease-out"
                      style={{
                        width: `${(c.total / max) * 100}%`,
                        background: c.total > 0 ? c.color : 'transparent',
                      }}
                    />
                  </div>
                </button>
                {isCustom && (
                  <div className="absolute right-2 top-2 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    <Dropdown
                      width="w-36"
                      trigger={({ toggle }) => (
                        <button
                          type="button"
                          onClick={toggle}
                          className="grid h-7 w-7 place-items-center rounded-md text-faint hover:bg-surface hover:text-ink shadow-sm border border-transparent hover:border-line"
                          aria-label="Manage"
                        >
                          <MoreHorizontal size={14} strokeWidth={2} />
                        </button>
                      )}
                    >
                      {({ close }) => (
                        <>
                          <MenuItem icon={Pencil} onClick={() => { close(); onEdit(c); }}>Rename</MenuItem>
                          <MenuItem danger icon={Trash2} onClick={() => { close(); onDelete(c); }}>Delete</MenuItem>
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

      <div className="flex items-baseline justify-between border-t border-line px-4 sm:px-5 py-3 bg-surface/50">
        <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Total Deducted</span>
        <span className="num text-[13px] font-semibold text-ink">{formatPeso(sum)}</span>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   SAVINGS MODAL
   ═══════════════════════════════════════════════════════════════════════ */

function SavingsModal({
  open, onClose,
  savingsTotal, savingsDeduction, savingsHistory,
  activeMonth, pool, pctSavings, onDeductionChange,
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setFocused(false);
    setDraft(savingsDeduction ? String(savingsDeduction) : '');
  }, [open, savingsDeduction]);

  const commit = () => {
    setFocused(false);
    const n = parseAmt(draft);
    if (n !== savingsDeduction) onDeductionChange(n);
  };

  const quickPicks = [10, 15, 20, 25];
  const applyPct = (pct) => {
    const amount = Math.round((pool * pct) / 100);
    onDeductionChange(amount);
    setDraft(String(amount));
  };

  const maxAmt = Math.max(1, ...savingsHistory.map((m) => m.savingsAmount || 0));
  const avgPct = savingsHistory.length > 0
    ? savingsHistory.reduce((s, m) => s + (m.pct || 0), 0) / savingsHistory.length
    : 0;
  const avgAmt = savingsHistory.length > 0 ? savingsTotal / savingsHistory.length : 0;
  const hasPool = pool > 0;

  /* newest first for list */
  const listRows = useMemo(() => [...savingsHistory].reverse(), [savingsHistory]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Savings vault"
      description="Cumulative across all months — never resets."
      width="max-w-2xl"
    >
      <div className="p-5 sm:p-6 space-y-6">
        {/* Big total card */}
        <div className="rounded-2xl border border-line bg-surface2/60 p-5 sm:p-6 relative overflow-hidden">
          <div
            className="absolute -top-12 -right-12 h-32 w-32 rounded-full opacity-[0.06]"
            style={{ background: SAVINGS_COLOR }}
          />
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-muted mb-2 relative">
            <PiggyBank size={14} strokeWidth={2.5} style={{ color: SAVINGS_COLOR }} />
            Total savings
          </div>
          <div
            key={savingsTotal}
            className="num text-[clamp(36px,8vw,56px)] font-semibold leading-none tracking-[-0.04em] text-ink relative"
            style={{ animation: 'heroIn 300ms cubic-bezier(0.16,1,0.3,1)' }}
          >
            {formatPeso(savingsTotal)}
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[13px] text-muted relative">
            {hasPool && (
              <>
                <span className="num font-semibold text-ink">{Math.round(pctSavings)}%</span>
                <span>of this month's salary</span>
                <span className="text-faint">·</span>
              </>
            )}
            <span className="num">{savingsHistory.length}</span>
            <span>month{savingsHistory.length !== 1 ? 's' : ''} of saving</span>
          </div>
        </div>

        {/* This month's deduction */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">
              This month's deduction
            </label>
            <span className="num text-[11px] font-medium text-muted">{monthLabel(activeMonth)}</span>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch gap-2">
            <div className="flex h-12 flex-1 items-center rounded-xl border border-line bg-surface px-4 shadow-sm min-w-0">
              <span className="text-[15px] font-medium text-muted mr-1">₱</span>
              <input
                ref={inputRef}
                value={focused ? draft : (savingsDeduction ? NUM_FMT.format(savingsDeduction) : '')}
                onFocus={() => {
                  setFocused(true);
                  setDraft(savingsDeduction ? String(savingsDeduction) : '');
                  requestAnimationFrame(() => inputRef.current?.select());
                }}
                onChange={(e) => setDraft(e.target.value.replace(/[^0-9.]/g, ''))}
                onBlur={commit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
                }}
                inputMode="decimal"
                placeholder="0"
                className="num w-full min-w-0 bg-transparent text-[18px] font-semibold text-ink focus:outline-none placeholder:text-faint"
                aria-label="Savings deduction"
              />
            </div>
            <div className="flex gap-1.5 shrink-0 flex-wrap">
              {quickPicks.map((p) => {
                const active = hasPool && Math.round(pctSavings) === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => applyPct(p)}
                    disabled={!hasPool}
                    className={cx(
                      'h-12 px-3 sm:px-3.5 rounded-xl border text-[12px] font-bold transition-colors',
                      active
                        ? 'border-transparent bg-ink text-bg'
                        : 'border-line bg-surface text-muted hover:bg-hover hover:text-ink',
                      !hasPool && 'opacity-40 pointer-events-none',
                    )}
                  >
                    {p}%
                  </button>
                );
              })}
            </div>
          </div>
          <p className="mt-2 text-[11px] text-muted">
            {hasPool
              ? <>Deducted from this month's pool of {formatPeso(pool)} · {Math.round(pctSavings)}% saved</>
              : 'Set a starting salary first to enable percentage picks.'}
          </p>
        </div>

        {/* History */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[13px] font-semibold text-ink">History</h3>
            <span className="num text-[11px] font-medium text-muted">
              {savingsHistory.length} deposit{savingsHistory.length !== 1 ? 's' : ''}
            </span>
          </div>
          {listRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line px-4 py-10 text-center">
              <PiggyBank size={24} strokeWidth={1.8} className="mx-auto text-faint mb-2" />
              <p className="text-[13px] font-medium text-muted">No savings yet.</p>
              <p className="text-[11px] text-faint mt-1">Set a deduction above to start your vault.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {listRows.map((m) => {
                const amt = m.savingsAmount || 0;
                const w = maxAmt > 0 ? (amt / maxAmt) * 100 : 0;
                const isCurrent = m.id === activeMonth;
                return (
                  <li
                    key={m.id}
                    className={cx(
                      'rounded-xl border px-4 py-3 shadow-sm',
                      isCurrent ? 'border-lineStrong bg-surface2/60' : 'border-line bg-surface',
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[13px] font-semibold text-ink truncate">
                          {monthLabel(m.id)}
                        </span>
                        {isCurrent && (
                          <span
                            className="shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                            style={{ background: SAVINGS_COLOR, color: '#fff' }}
                          >
                            Current
                          </span>
                        )}
                      </div>
                      <div className="flex items-baseline gap-2 shrink-0">
                        <span className="num text-[13px] font-semibold text-ink">{formatPeso(amt)}</span>
                        <span className="num text-[11px] font-bold text-muted w-10 text-right">
                          {Math.round(m.pct)}%
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${w}%`, background: SAVINGS_COLOR }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer stats */}
        {savingsHistory.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-line bg-surface px-4 py-3">
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted mb-1">
                Monthly average
              </div>
              <div className="num text-[15px] font-semibold text-ink">{formatPeso(avgAmt)}</div>
              <div className="num text-[10px] font-medium text-muted mt-0.5">
                ~{Math.round(avgPct)}% of salary
              </div>
            </div>
            <div className="rounded-xl border border-line bg-surface px-4 py-3">
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted mb-1">
                Total deposited
              </div>
              <div className="num text-[15px] font-semibold text-ink">{formatPeso(savingsTotal)}</div>
              <div className="text-[10px] font-medium text-muted mt-0.5">
                across {savingsHistory.length} month{savingsHistory.length !== 1 ? 's' : ''}
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   SETTINGS + OTHER MODALS
   ═══════════════════════════════════════════════════════════════════════ */

function SettingsModal({
  open, onClose, settings, onSave, categories, onAddCategory, onDeleteCategory,
  onExportCSV, onExportJSON, onReset, onWipe, theme, setTheme,
  user, mode, linkEmail, signOutNow, push,
  installPrompt, isInstalled, triggerInstall
}) {
  const [activeTab, setActiveTab] = useState('general');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authErr, setAuthErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const hideEmpty = settings.hideEmptyCategories ?? true;
  const THEMES = [
    { id: 'system', label: 'System', icon: Monitor },
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
  ];

  const link = async (e) => {
    e.preventDefault();
    setAuthErr('');
    setBusy(true);
    try {
      await linkEmail(email.trim(), password);
      setEmail(''); setPassword('');
      push?.({ message: 'Account linked — syncing across devices.' });
    } catch (err) {
      setAuthErr((err?.message || '').replace('Firebase: ', '') || 'Could not link account.');
    } finally { setBusy(false); }
  };

  const TABS = [
    { id: 'general', label: 'General', icon: Cog },
    { id: 'categories', label: 'Categories', icon: Tags },
    { id: 'data', label: 'Data', icon: Database },
    { id: 'account', label: 'Account', icon: User },
  ];

  return (
    <Modal open={open} onClose={onClose} title="Settings" description="Manage your ledger preferences." width="max-w-3xl">
      <div className="flex flex-col sm:flex-row min-h-[400px] w-full overflow-hidden">
        <div className="w-full border-b border-line bg-surface2/50 p-3 sm:w-48 sm:border-b-0 sm:border-r overflow-x-auto no-scrollbar shrink-0">
          <nav className="flex flex-row sm:flex-col gap-1">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={cx(
                    'flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors shrink-0',
                    active ? 'bg-ink text-bg shadow-sm' : 'text-muted hover:bg-hover hover:text-ink'
                  )}
                >
                  <Icon size={15} strokeWidth={2} /> {t.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex-1 p-5 sm:p-8 space-y-8 overflow-y-auto overflow-x-hidden max-h-[60vh] sm:max-h-[70vh] w-full min-w-0">
          {activeTab === 'general' && (
            <>
              {!isInstalled && installPrompt && (
                <div className="rounded-xl border border-positive/30 bg-positive/5 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-[14px] font-semibold text-ink flex items-center gap-2">
                      <Smartphone size={16} className="text-positive" /> Install Peso Ledger
                    </h3>
                    <p className="text-[12px] text-muted mt-1">Install the app on your device for offline access and a native feel.</p>
                  </div>
                  <button onClick={triggerInstall} className={cx(btnBase, btnPrimary, 'shrink-0 w-full sm:w-auto')}>
                    Install
                  </button>
                </div>
              )}

              <div>
                <h3 className="text-[14px] font-semibold text-ink">Appearance</h3>
                <p className="text-[12px] text-muted mb-3">Choose how Peso Ledger looks on this device.</p>
                <div className="inline-flex rounded-xl border border-line bg-surface p-1 shadow-sm overflow-x-auto no-scrollbar max-w-full">
                  {THEMES.map((o) => {
                    const Icon = o.icon;
                    const active = theme === o.id;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setTheme(o.id)}
                        className={cx(
                          'flex items-center gap-2 rounded-lg px-3 sm:px-4 py-2 text-[12px] font-semibold transition-all shrink-0',
                          active ? 'bg-surface2 text-ink shadow-sm border border-line' : 'text-muted hover:text-ink border border-transparent',
                        )}
                      >
                        <Icon size={14} strokeWidth={2} /> {o.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-6 border-t border-line">
                <h3 className="text-[14px] font-semibold text-ink">Budget Settings</h3>
                <p className="text-[12px] text-muted mb-4">Fine-tune how the ledger behaves.</p>
                <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-line p-4 hover:bg-hover/50 transition-colors">
                  <div className="min-w-0">
                    <span className="block text-[13px] font-semibold text-ink">Hide ₱0 categories</span>
                    <span className="block text-[12px] text-muted mt-0.5">Keep your breakdown clean by only showing categories with expenses.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={hideEmpty}
                    onChange={(e) => onSave({ hideEmptyCategories: e.target.checked })}
                    className="mt-1 h-4 w-4 shrink-0 accent-ink rounded cursor-pointer"
                  />
                </label>
              </div>
            </>
          )}

          {activeTab === 'categories' && (
            <div className="min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-[14px] font-semibold text-ink">Categories</h3>
                  <p className="text-[12px] text-muted">Default categories can't be deleted.</p>
                </div>
                <button type="button" onClick={onAddCategory} className={cx(btnBase, btnPrimary, 'h-8 text-[12px] shrink-0 w-full sm:w-auto')}>
                  <Plus size={14} strokeWidth={2} /> New
                </button>
              </div>
              <div className="space-y-2">
                {categories.map((c) => (
                  <div key={c.id} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2 shadow-sm min-w-0">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                    <span className="flex-1 truncate text-[13px] font-medium text-ink min-w-0">{c.name}</span>
                    {c.isDefault ? (
                      <span className="text-[10px] shrink-0 font-bold uppercase tracking-wider text-faint bg-surface2 px-2 py-0.5 rounded border border-line">Default</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(c)}
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-faint hover:bg-negative/10 hover:text-negative transition-colors"
                        aria-label="Delete"
                      >
                        <Trash2 size={14} strokeWidth={2} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'data' && (
            <div>
              <h3 className="text-[14px] font-semibold text-ink">Data Management</h3>
              <p className="text-[12px] text-muted mb-4">Export your ledger or clear your data.</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                <button type="button" onClick={onExportCSV} className={cx(btnBase, btnOutline, 'h-10')}>
                  <Download size={14} strokeWidth={2} /> Export CSV
                </button>
                <button type="button" onClick={onExportJSON} className={cx(btnBase, btnOutline, 'h-10')}>
                  <Download size={14} strokeWidth={2} /> Export JSON
                </button>
              </div>

              <div className="border-t border-line pt-6">
                <h4 className="text-[13px] font-semibold text-ink mb-2">Danger Zone</h4>
                <button type="button" onClick={onReset} className={cx(btnBase, btnOutline, 'w-full justify-start text-negative border-negative/20 hover:bg-negative/5 mb-2 h-10')}>
                  <RotateCcw size={14} strokeWidth={2} /> Reset current month
                </button>

                {!confirmWipe ? (
                  <button
                    type="button"
                    onClick={() => setConfirmWipe(true)}
                    className="flex h-10 w-full items-center justify-start gap-2 rounded-lg px-3 text-[13px] font-medium text-negative hover:bg-negative/10 transition-colors"
                  >
                    <Trash2 size={14} strokeWidth={2} /> Delete all data permanently
                  </button>
                ) : (
                  <div className="rounded-xl border border-negative/30 bg-negative/5 p-4 mt-2">
                    <p className="flex items-center gap-2 text-[13px] font-semibold text-negative">
                      <TriangleAlert size={16} strokeWidth={2} /> Are you absolutely sure?
                    </p>
                    <p className="text-[12px] text-negative/80 mt-1 mb-3">This will delete all months, expenses, savings, and custom categories. This cannot be undone.</p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button
                        type="button"
                        onClick={() => { onWipe(); setConfirmWipe(false); }}
                        className="h-9 rounded-lg bg-negative px-3 text-[12px] font-semibold text-white hover:opacity-90 shadow-sm flex-1"
                      >
                        Yes, delete everything
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmWipe(false)}
                        className="h-9 rounded-lg px-3 text-[12px] font-semibold text-muted hover:bg-hover hover:text-ink flex-1"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'account' && (
            <div>
              <h3 className="text-[14px] font-semibold text-ink">Account & Sync</h3>
              <p className="text-[12px] text-muted mb-4">
                {mode === 'firebase' ? 'Synced to Firebase in real time.' : 'Firebase not configured — data lives in this browser.'}
              </p>

              <div className="rounded-xl border border-line bg-surface2 px-4 py-3 mb-6 shadow-sm">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Status</span>
                  <span className="flex items-center gap-2 text-[13px] font-semibold text-ink truncate min-w-0">
                    {mode === 'firebase' ? <Cloud size={14} strokeWidth={2} className="text-positive shrink-0" /> : <CloudOff size={14} strokeWidth={2} className="text-muted shrink-0" />}
                    <span className="truncate">{!user ? 'Local device' : user.isAnonymous ? 'Guest Session' : user.email}</span>
                  </span>
                </div>
              </div>

              {mode === 'firebase' && user?.isAnonymous && (
                <form onSubmit={link} className="space-y-3">
                  <p className="text-[12px] font-medium text-muted">Link an email to sync this ledger across devices.</p>
                  <div className="flex flex-col gap-2">
                    <div className="relative w-full">
                      <Mail size={14} strokeWidth={2} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
                      <input
                        type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@email.com" className={cx(inputBase, 'pl-9 h-10')}
                      />
                    </div>
                    <input
                      type="password" required minLength={6} value={password}
                      onChange={(e) => setPassword(e.target.value)} placeholder="Password"
                      className={cx(inputBase, 'w-full h-10')}
                    />
                    <button type="submit" disabled={busy} className={cx(btnBase, btnPrimary, 'shrink-0 h-10 w-full')}>
                      {busy ? 'Linking…' : 'Link Account'}
                    </button>
                  </div>
                  {authErr && <p className="text-[12px] font-medium text-negative">{authErr}</p>}
                </form>
              )}

              {mode === 'firebase' && user && !user.isAnonymous && (
                <button type="button" onClick={signOutNow} className={cx(btnBase, btnOutline, 'w-full justify-start text-negative border-negative/20 hover:bg-negative/5 h-10')}>
                  <LogOut size={14} strokeWidth={2} /> Sign out
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

function NewMonthModal({ open, onClose, activeMonth, pool, expenses, catMap, onCreate }) {
  const suggested = useMemo(() => shiftMonth(activeMonth, 1), [activeMonth]);
  const [month, setMonth] = useState(suggested);
  const [salary, setSalary] = useState(String(pool || 0));
  const [mode, setMode] = useState('none');

  useEffect(() => {
    if (!open) return;
    setMonth(suggested);
    setSalary(String(pool || 0));
    setMode('none');
  }, [open, suggested, pool]);

  const recurringCount = useMemo(
    () => expenses.filter((e) => RECURRING.includes(catMap[e.categoryId]?.name)).length,
    [expenses, catMap],
  );

  const submit = (e) => {
    e.preventDefault();
    if (!month) return;
    let items = [];
    if (mode === 'all') items = expenses.map((e) => ({ title: e.title, amount: e.amount, categoryId: e.categoryId, month }));
    else if (mode === 'recurring') {
      items = expenses
        .filter((e) => RECURRING.includes(catMap[e.categoryId]?.name))
        .map((e) => ({ title: e.title, amount: e.amount, categoryId: e.categoryId, month }));
    }
    onCreate({ month, startingSalary: parseAmt(salary), items });
  };

  const opts = [
    { id: 'none', title: 'Start empty', hint: 'Just the salary.' },
    { id: 'recurring', title: 'Copy recurring bills', hint: `${recurringCount} items`, disabled: recurringCount === 0 },
    { id: 'all', title: 'Copy everything', hint: `${expenses.length} items`, disabled: expenses.length === 0 },
  ];

  return (
    <Modal open={open} onClose={onClose} title="New month" description="Categories carry over automatically." width="max-w-md">
      <form id="new-month-form" onSubmit={submit} className="p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted">Month</label>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className={cx(inputBase, 'num h-11')} />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted">Salary (₱)</label>
            <input
              value={salary}
              onChange={(e) => setSalary(e.target.value.replace(/[^0-9.]/g, ''))}
              inputMode="decimal"
              className={cx(inputBase, 'num h-11')}
            />
          </div>
        </div>

        <div>
          <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-muted">Carry over</label>
          <div className="space-y-2">
            {opts.map((o) => (
              <button
                key={o.id}
                type="button"
                disabled={o.disabled}
                onClick={() => setMode(o.id)}
                className={cx(
                  'flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left transition-all',
                  mode === o.id ? 'border-ink/40 bg-hover shadow-sm' : 'border-line bg-surface hover:bg-hover/50',
                  o.disabled && 'pointer-events-none opacity-40',
                )}
              >
                <span className={cx(
                  'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border',
                  mode === o.id ? 'border-ink bg-ink' : 'border-lineStrong',
                )}>
                  {mode === o.id && <span className="h-1.5 w-1.5 rounded-full bg-bg" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-ink">{o.title}</span>
                  <span className="block text-[11px] font-medium text-muted mt-0.5">{o.hint}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </form>

      <div className="flex flex-col sm:flex-row items-center justify-end gap-2 border-t border-line px-5 sm:px-6 py-4 bg-surface2/50 rounded-b-2xl">
        <button type="button" onClick={onClose} className={cx(btnBase, btnOutline, 'w-full sm:w-auto h-10')}>Cancel</button>
        <button type="submit" form="new-month-form" className={cx(btnBase, btnPrimary, 'w-full sm:w-auto h-10')}>
          Create {monthLabel(month || activeMonth)}
        </button>
      </div>
    </Modal>
  );
}

function CategoryModal({ open, mode, category, onClose, onSubmit }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(SWATCHES[0]);

  useEffect(() => {
    if (!open) return;
    setName(category?.name || '');
    setColor(category?.color || SWATCHES[0]);
  }, [open, category]);

  const submit = (e) => {
    e.preventDefault();
    const t = name.trim();
    if (!t) return;
    onSubmit({ name: t, color });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'edit' ? 'Rename category' : 'New category'}
      description={mode === 'edit' ? 'Updates the label everywhere.' : 'Short name, muted tag colour.'}
      width="max-w-sm"
    >
      <form id="cat-form" onSubmit={submit} className="p-5 sm:p-6 space-y-5">
        <div>
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted">Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Pet care"
            autoFocus
            maxLength={32}
            className={cx(inputBase, 'h-11 text-[15px]')}
          />
        </div>
        <div>
          <span className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-muted">Tag colour</span>
          <div className="flex flex-wrap gap-2">
            {SWATCHES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setColor(s)}
                aria-label={`Colour ${s}`}
                className={cx(
                  'h-8 w-8 rounded-full transition-transform shadow-sm',
                  color === s ? 'ring-2 ring-ink ring-offset-2 ring-offset-surface scale-110' : 'hover:scale-110',
                )}
                style={{ background: s }}
              />
            ))}
          </div>
        </div>
      </form>

      <div className="flex flex-col sm:flex-row items-center justify-end gap-2 border-t border-line px-5 sm:px-6 py-4 bg-surface2/50 rounded-b-2xl">
        <button type="button" onClick={onClose} className={cx(btnBase, btnOutline, 'w-full sm:w-auto h-10')}>Cancel</button>
        <button type="submit" form="cat-form" className={cx(btnBase, btnPrimary, 'w-full sm:w-auto h-10')}>
          {mode === 'edit' ? 'Save' : 'Create'}
        </button>
      </div>
    </Modal>
  );
}

function Toasts({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[200] flex flex-col items-center gap-2.5 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 shadow-xl"
          style={{ animation: 'toastIn 200ms cubic-bezier(0.16,1,0.3,1)' }}
        >
          <p className="min-w-0 flex-1 text-[13px] font-medium text-ink">{t.message}</p>
          {t.action && (
            <button
              type="button"
              onClick={() => { t.action.onClick(); onDismiss(t.id); }}
              className="shrink-0 rounded-lg bg-surface2 border border-line px-2 py-1 text-[12px] font-semibold text-ink hover:bg-hover transition-colors shadow-sm"
            >
              {t.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-faint hover:bg-hover hover:text-ink transition-colors"
            aria-label="Dismiss"
          >
            <X size={14} strokeWidth={2.5} />
          </button>
        </div>
      ))}
    </div>,
    document.body
  );
}

function download(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportCSV({ month, expenses, catMap, pool, savingsDeduction }) {
  const head = ['Date', 'Item', 'Category', 'Amount (PHP)'];
  const cell = (v) => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
  const rows = [...expenses].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).map((e) => [
    new Date(e.createdAt || Date.now()).toISOString().slice(0, 10),
    cell(e.title),
    cell(catMap[e.categoryId]?.name || 'Uncategorized'),
    Number(e.amount || 0).toFixed(2),
  ]);
  const total = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const savings = Number(savingsDeduction || 0);
  const footer = [
    [],
    ['', '', 'Starting pool', Number(pool || 0).toFixed(2)],
    ['', '', 'Savings deduction', savings.toFixed(2)],
    ['', '', 'Total deducted', total.toFixed(2)],
    ['', '', 'Remaining', (Number(pool || 0) - savings - total).toFixed(2)],
  ];
  const csv = [head, ...rows, ...footer].map((r) => r.join(',')).join('\n');
  download(`peso-ledger-${month}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8;');
}

function exportJSON({ month, expenses, categories, record, savingsTotal }) {
  download(
    `peso-ledger-${month}.json`,
    JSON.stringify({ exportedAt: new Date().toISOString(), month, record, categories, expenses, savingsTotal }, null, 2),
    'application/json',
  );
}

export default function App() {
  const auth = useAuth();
  const budget = useBudget(auth.ready ? auth.user?.uid ?? null : null);
  const { theme, setTheme, toggle } = useTheme();
  const toast = useToasts();
  const pwa = usePWA();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newMonthOpen, setNewMonthOpen] = useState(false);
  const [savingsOpen, setSavingsOpen] = useState(false);
  const [catDialog, setCatDialog] = useState(null);
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('newest');

  useEffect(() => { setFilter('all'); }, [budget.activeMonth]);
  useEffect(() => {
    if (filter === 'all') return;
    if (!budget.monthExpenses.some((e) => e.categoryId === filter)) setFilter('all');
  }, [budget.monthExpenses, filter]);

  const defaultCatId = useMemo(
    () => budget.categories[budget.categories.length - 1]?.id ?? '',
    [budget.categories],
  );

  const handleAdd = (payload) => {
    budget.addExpense({ ...payload, month: budget.activeMonth });
    toast.push({ message: `Deducted ${formatPeso(payload.amount)} · ${payload.title}` });
  };
  const handleUpdate = (id, patch) => { budget.updateExpense(id, patch); toast.push({ message: 'Entry updated' }); };
  const handleDelete = (e) => {
    budget.deleteExpense(e.id);
    toast.push({
      message: `Removed “${e.title}”`,
      action: {
        label: 'Undo',
        onClick: () => budget.addExpense({ title: e.title, amount: e.amount, categoryId: e.categoryId, month: e.month }),
      },
    });
  };
  const handleCatSubmit = ({ name, color }) => {
    if (!catDialog) return;
    if (catDialog.mode === 'edit' && catDialog.category) {
      budget.updateCategory(catDialog.category.id, { name, color });
      toast.push({ message: 'Category renamed' });
    } else {
      budget.addCategory({ name, color, isDefault: false });
      catDialog.onDone?.();
      toast.push({ message: `“${name}” created` });
    }
    setCatDialog(null);
  };
  const handleCatDelete = (c) => {
    if (budget.expenses.some((e) => e.categoryId === c.id)) {
      toast.push({ message: 'Reassign its entries before deleting.' });
      return;
    }
    budget.deleteCategory(c.id);
    toast.push({ message: `“${c.name}” deleted` });
  };
  const handleExportCSV = () => {
    exportCSV({
      month: budget.activeMonth,
      expenses: budget.monthExpenses,
      catMap: budget.catMap,
      pool: budget.pool,
      savingsDeduction: budget.savingsDeduction,
    });
    toast.push({ message: 'CSV exported' });
  };
  const handleExportJSON = () => {
    exportJSON({
      month: budget.activeMonth,
      expenses: budget.monthExpenses,
      categories: budget.categories,
      record: budget.monthRecord,
      savingsTotal: budget.savingsTotal,
    });
    toast.push({ message: 'JSON exported' });
  };
  const handleReset = () => {
    if (!budget.monthExpenses.length) return toast.push({ message: 'Already empty.' });
    budget.deleteExpenses(budget.monthExpenses.map((e) => e.id));
    toast.push({ message: `${monthLabel(budget.activeMonth)} cleared` });
  };
  const handleWipe = () => {
    budget.wipe();
    setSettingsOpen(false);
    toast.push({ message: 'All data deleted' });
  };
  const handleMenu = (kind) => {
    if (kind === 'csv') handleExportCSV();
    else if (kind === 'json') handleExportJSON();
    else if (kind === 'reset') handleReset();
  };
  const handleCreateMonth = ({ month, startingSalary, items }) => {
    budget.saveMonth(month, { startingSalary, extraIncome: 0, savingsDeduction: 0 });
    if (items.length) budget.addExpenses(items);
    budget.setActiveMonth(month);
    setNewMonthOpen(false);
    setFilter('all');
    toast.push({ message: `${monthLabel(month)} created${items.length ? ` · ${items.length} items` : ''}` });
  };

  const handleSavingsChange = (v) => {
    budget.saveMonth(budget.activeMonth, { savingsDeduction: v });
  };

  if (!auth.ready || budget.loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-bg">
        <div className="flex flex-col items-center gap-4">
          <div className="grid h-10 w-10 animate-pulse place-items-center rounded-xl bg-accent text-[16px] font-bold text-accent-fg shadow-lg">
            ₱
          </div>
          <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-muted">Loading</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg text-ink font-sans overflow-x-hidden">
      <TopBar
        month={budget.activeMonth}
        onMonthChange={budget.setActiveMonth}
        onNewMonth={() => setNewMonthOpen(true)}
        onMenuOpen={handleMenu}
        onSettings={() => setSettingsOpen(true)}
        onToggleTheme={toggle}
        theme={theme}
        onSavings={() => setSavingsOpen(true)}
      />

      <Hero
        month={budget.activeMonth}
        startingSalary={budget.startingSalary}
        extraIncome={budget.extraIncome}
        savingsDeduction={budget.savingsDeduction}
        pool={budget.pool}
        totalDeducted={budget.totalDeducted}
        remaining={budget.remaining}
        pctExpenses={budget.pctExpenses}
        pctSavings={budget.pctSavings}
        pctRemaining={budget.pctRemaining}
        savingsTotal={budget.savingsTotal}
        onSalaryChange={(v) => budget.saveMonth(budget.activeMonth, { startingSalary: v })}
        onExtraChange={(v) => budget.saveMonth(budget.activeMonth, { extraIncome: v })}
        onSavingsChange={handleSavingsChange}
        onOpenSavings={() => setSavingsOpen(true)}
      />

      <QuickAdd
        categories={budget.categories}
        defaultCategoryId={defaultCatId}
        onAdd={handleAdd}
        onCreateCategory={() => setCatDialog({ mode: 'create' })}
      />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-10">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.75fr_1fr] lg:gap-8">
          <Ledger
            expenses={budget.monthExpenses}
            categories={budget.categories}
            catMap={budget.catMap}
            filter={filter}
            onFilterChange={setFilter}
            sort={sort}
            onSortChange={setSort}
            onUpdate={handleUpdate}
            onDelete={handleDelete}
          />
          <Categories
            catTotals={budget.catTotals}
            hideEmpty={budget.settings.hideEmptyCategories ?? true}
            onToggleHideEmpty={() => budget.saveSettings({ hideEmptyCategories: !(budget.settings.hideEmptyCategories ?? true) })}
            filter={filter}
            onFilter={setFilter}
            pool={budget.pool}
            onAdd={() => setCatDialog({ mode: 'create' })}
            onEdit={(c) => setCatDialog({ mode: 'edit', category: c })}
            onDelete={handleCatDelete}
          />
        </div>

        <p className="mt-12 flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-faint">
          {auth.mode === 'firebase' ? <Cloud size={12} strokeWidth={2.5} /> : <CloudOff size={12} strokeWidth={2.5} />}
          {auth.mode === 'firebase' ? 'Synced with Firebase' : 'Saved locally on this device'}
        </p>
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={budget.settings}
        onSave={budget.saveSettings}
        categories={budget.categories}
        onAddCategory={() => setCatDialog({ mode: 'create' })}
        onDeleteCategory={handleCatDelete}
        onExportCSV={handleExportCSV}
        onExportJSON={handleExportJSON}
        onReset={handleReset}
        onWipe={handleWipe}
        theme={theme}
        setTheme={setTheme}
        user={auth.user}
        mode={auth.mode}
        linkEmail={auth.linkEmail}
        signOutNow={auth.signOutNow}
        push={toast.push}
        installPrompt={pwa.installPrompt}
        isInstalled={pwa.isInstalled}
        triggerInstall={pwa.triggerInstall}
      />

      <SavingsModal
        open={savingsOpen}
        onClose={() => setSavingsOpen(false)}
        savingsTotal={budget.savingsTotal}
        savingsDeduction={budget.savingsDeduction}
        savingsHistory={budget.savingsHistory}
        activeMonth={budget.activeMonth}
        pool={budget.pool}
        pctSavings={budget.pctSavings}
        onDeductionChange={handleSavingsChange}
      />

      <NewMonthModal
        open={newMonthOpen}
        onClose={() => setNewMonthOpen(false)}
        activeMonth={budget.activeMonth}
        pool={budget.pool}
        expenses={budget.monthExpenses}
        catMap={budget.catMap}
        onCreate={handleCreateMonth}
      />

      <CategoryModal
        open={Boolean(catDialog)}
        mode={catDialog?.mode || 'create'}
        category={catDialog?.category}
        onClose={() => setCatDialog(null)}
        onSubmit={handleCatSubmit}
      />

      <Toasts toasts={toast.toasts} onDismiss={toast.dismiss} />
    </div>
  );
}