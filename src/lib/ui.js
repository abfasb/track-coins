export const cx = (...args) => args.filter(Boolean).join(' ');

export const btn = {
  base: 'inline-flex items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20 disabled:pointer-events-none disabled:opacity-50 select-none',
  primary: 'h-9 px-3.5 bg-accent text-accentFg hover:opacity-90',
  outline: 'h-9 px-3 border border-line bg-surface text-ink hover:bg-hover',
  ghost: 'h-9 px-2.5 text-muted hover:bg-hover hover:text-ink',
  icon: 'h-8 w-8 text-muted hover:bg-hover hover:text-ink',
  danger: 'h-9 px-3 text-negative hover:bg-negative/10',
  subtle: 'h-8 px-2 text-[13px] text-muted hover:bg-hover hover:text-ink',
};

export const input =
  'h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-faint transition-colors focus:border-lineStrong focus:outline-none focus:ring-2 focus:ring-ink/10';

export const label = 'text-[11px] font-medium uppercase tracking-[0.08em] text-muted';

export const card = 'rounded-xl border border-line bg-surface';