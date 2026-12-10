const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function monthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(key) {
  if (!key) return '';
  const [y, m] = key.split('-').map(Number);
  if (!y || !m) return key;
  return `${MONTHS[m - 1]} ${y}`;
}

export function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  return monthKey(new Date(y, m - 1 + delta, 1));
}

const numberFormatter = new Intl.NumberFormat('en-PH', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatAmount(value, opts = {}) {
  const n = Number(value) || 0;
  const decimals = opts.decimals ?? (Number.isInteger(n) ? 0 : 2);
  return new Intl.NumberFormat('en-PH', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: Math.max(decimals, 2),
  }).format(n);
}

export function formatPeso(value, opts = {}) {
  const n = Number(value) || 0;
  const sign = n < 0 ? '-' : '';
  return `${sign}₱${formatAmount(Math.abs(n), opts)}`;
}

export function parseAmount(input) {
  if (typeof input === 'number') return Number.isFinite(input) ? input : 0;
  const cleaned = String(input ?? '').replace(/[^0-9.]/g, '');
  if (!cleaned) return 0;
  const parts = cleaned.split('.');
  const normalized = parts.length > 1 ? `${parts[0]}.${parts.slice(1).join('')}` : parts[0];
  const n = parseFloat(normalized);
  return Number.isFinite(n) ? n : 0;
}

export function formatDate(ts) {
  const d = new Date(ts || Date.now());
  return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
}

export function formatDateLong(ts) {
  const d = new Date(ts || Date.now());
  return d.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function pct(value) {
  const n = Number(value) || 0;
  return `${Math.round(n)}%`;
}

export { numberFormatter };