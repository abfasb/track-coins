import { useState } from 'react';
import {
  Download,
  LogOut,
  Mail,
  Monitor,
  Moon,
  Plus,
  Sun,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import Modal from './ui/Modal';
import { btn, cx, input, label } from '../lib/ui';
import { formatPeso } from '../lib/format';

function Section({ title, description, children }) {
  return (
    <div className="border-b border-line py-5 first:pt-0 last:border-b-0 last:pb-0">
      <h3 className="text-[13px] font-semibold tracking-tight text-ink">{title}</h3>
      {description && <p className="mt-0.5 text-[12px] text-muted">{description}</p>}
      <div className="mt-3.5">{children}</div>
    </div>
  );
}

const THEMES = [
  { id: 'system', label: 'System', icon: Monitor },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
];

export default function SettingsModal({
  open,
  onClose,
  settings,
  onSaveSettings,
  categories,
  onAddCategory,
  onDeleteCategory,
  onExportCSV,
  onExportJSON,
  onResetMonth,
  onWipe,
  theme,
  setTheme,
  user,
  mode,
  linkEmail,
  signOutNow,
  startingSalary,
  onSalaryChange,
  push,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const hideEmpty = settings.hideEmptyCategories ?? true;

  const handleLink = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      await linkEmail(email.trim(), password);
      setEmail('');
      setPassword('');
      push?.({ message: 'Account linked — your data now syncs.' });
    } catch (err) {
      setAuthError(err?.message?.replace('Firebase: ', '') || 'Could not link account.');
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Settings"
      description="Preferences are saved with your ledger."
      width="max-w-xl"
    >
      <Section title="Appearance" description="Dark mode follows your system by default.">
        <div className="inline-flex rounded-lg border border-line p-0.5">
          {THEMES.map((option) => {
            const Icon = option.icon;
            const active = theme === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setTheme(option.id)}
                className={cx(
                  'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors duration-150',
                  active ? 'bg-ink text-bg' : 'text-muted hover:text-ink',
                )}
              >
                <Icon size={13} strokeWidth={1.75} />
                {option.label}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Budget behaviour">
        <div className="space-y-3">
          <label className="flex cursor-pointer items-center justify-between gap-4">
            <span>
              <span className="block text-[13px] text-ink">Hide categories with ₱0</span>
              <span className="block text-[11px] text-muted">
                Keep the breakdown card focused on what actually moved.
              </span>
            </span>
            <input
              type="checkbox"
              checked={hideEmpty}
              onChange={(e) => onSaveSettings({ hideEmptyCategories: e.target.checked })}
              className="h-4 w-4 shrink-0 accent-ink"
            />
          </label>

          <div className="flex items-center justify-between gap-4">
            <span>
              <span className="block text-[13px] text-ink">Salary for new months</span>
              <span className="block text-[11px] text-muted">
                Used as the default when you create a month.
              </span>
            </span>
            <span className="num text-[13px] font-medium text-ink">{formatPeso(startingSalary)}</span>
          </div>
        </div>
      </Section>

      <Section
        title="Categories"
        description="Custom categories can be renamed or removed at any time."
      >
        <div className="space-y-1.5">
          {categories.map((category) => (
            <div
              key={category.id}
              className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-1.5"
            >
              <span className="h-2 w-2 rounded-full" style={{ background: category.color }} />
              <span className="flex-1 truncate text-[12px] text-ink">{category.name}</span>
              {category.isDefault ? (
                <span className="text-[10px] uppercase tracking-wide text-faint">Default</span>
              ) : (
                <button
                  type="button"
                  onClick={() => onDeleteCategory(category)}
                  className="grid h-6 w-6 place-items-center rounded-md text-faint transition-colors hover:bg-negative/10 hover:text-negative"
                  aria-label={`Delete ${category.name}`}
                >
                  <Trash2 size={12} strokeWidth={1.75} />
                </button>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={onAddCategory}
          className={cx(btn.base, btn.outline, 'mt-2.5 w-full')}
        >
          <Plus size={14} strokeWidth={2} />
          New category
        </button>
      </Section>

      <Section title="Data">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onExportCSV} className={cx(btn.base, btn.outline)}>
            <Download size={14} strokeWidth={1.75} />
            Export CSV
          </button>
          <button type="button" onClick={onExportJSON} className={cx(btn.base, btn.outline)}>
            <Download size={14} strokeWidth={1.75} />
            Export JSON
          </button>
        </div>
        <button
          type="button"
          onClick={onResetMonth}
          className={cx(btn.base, btn.outline, 'mt-2 w-full')}
        >
          Reset current month
        </button>

        {!confirmWipe ? (
          <button
            type="button"
            onClick={() => setConfirmWipe(true)}
            className={cx(btn.base, btn.danger, 'mt-2 w-full justify-start')}
          >
            <Trash2 size={14} strokeWidth={1.75} />
            Delete all data
          </button>
        ) : (
          <div className="mt-2 rounded-lg border border-negative/30 bg-negative/5 p-3">
            <p className="flex items-center gap-1.5 text-[12px] font-medium text-negative">
              <TriangleAlert size={13} strokeWidth={2} />
              This permanently removes every month, expense and category.
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onWipe();
                  setConfirmWipe(false);
                }}
                className="h-8 rounded-lg bg-negative px-3 text-[12px] font-medium text-white transition-opacity hover:opacity-90"
              >
                Yes, delete everything
              </button>
              <button
                type="button"
                onClick={() => setConfirmWipe(false)}
                className="h-8 rounded-lg px-3 text-[12px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </Section>

      <Section
        title="Account & sync"
        description={
          mode === 'firebase'
            ? 'Your ledger is synced to Firebase in real time.'
            : 'Firebase is not configured — data lives in this browser only.'
        }
      >
        <div className="rounded-lg border border-line bg-surface2 px-3 py-2.5">
          <div className="flex items-center justify-between gap-3">
            <span className={label}>Status</span>
            <span className="text-[12px] font-medium text-ink">
              {!user ? 'Local device' : user.isAnonymous ? 'Guest session' : user.email}
            </span>
          </div>
          {user?.uid && (
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <span className={label}>User ID</span>
              <span className="num truncate text-[11px] text-muted">{user.uid}</span>
            </div>
          )}
        </div>

        {mode === 'firebase' && user?.isAnonymous && (
          <form onSubmit={handleLink} className="mt-3 space-y-2">
            <p className="text-[11px] text-muted">
              Link an email to keep this ledger on every device you sign in from.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Mail
                  size={13}
                  strokeWidth={1.75}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@email.com"
                  className={cx(input, 'pl-8')}
                />
              </div>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className={cx(input, 'sm:w-36')}
              />
              <button
                type="submit"
                disabled={authBusy}
                className={cx(btn.base, btn.primary, 'h-9 shrink-0')}
              >
                {authBusy ? 'Linking…' : 'Link'}
              </button>
            </div>
            {authError && <p className="text-[11px] text-negative">{authError}</p>}
          </form>
        )}

        {mode === 'firebase' && user && (
          <button
            type="button"
            onClick={signOutNow}
            className={cx(btn.base, btn.outline, 'mt-3 w-full justify-start')}
          >
            <LogOut size={14} strokeWidth={1.75} />
            Sign out
          </button>
        )}
      </Section>
    </Modal>
  );
}