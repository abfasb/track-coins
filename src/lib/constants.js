export const STARTER_MONTH_ID = '2026-12';

export const DEFAULT_SALARY = 42754;

export const DEFAULT_CATEGORIES = [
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
  { name: 'Savings & Buffer', color: '#059669' },
  { name: 'Subscriptions & Software', color: '#7C7F8C' },
  { name: 'Other', color: '#9CA3AF' },
];

export const STARTER_EXPENSES = [
  { title: 'Debt Payment', amount: 4935, category: 'Debt & Loans' },
  { title: 'Bills, Internet & Utilities', amount: 4500, category: 'Bills & Utilities' },
  { title: 'Groceries & Meals', amount: 4685, category: 'Food & Groceries' },
  { title: 'Shopping & Holiday Gifts', amount: 5050, category: 'Shopping & Apparel' },
  { title: 'Travel, Gym & Other', amount: 6575, category: 'Travel & Leisure' },
];

/** Categories treated as recurring when copying a month forward. */
export const RECURRING_CATEGORIES = [
  'Housing & Rent',
  'Bills & Utilities',
  'Subscriptions & Software',
  'Debt & Loans',
];

/** Muted, neutral swatches only — no purple/indigo/neon. */
export const SWATCHES = [
  '#78716C', '#64748B', '#A8A29E', '#7C9082', '#A98F6B', '#6E7E8F',
  '#7E8C7A', '#9C8F86', '#8A8F98', '#A8837E', '#6F8F8A', '#059669',
  '#7C7F8C', '#9CA3AF', '#DC2626',
];

export const UNCATEGORIZED = { id: '__none__', name: 'Uncategorized', color: '#9CA3AF' };