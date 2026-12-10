/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--c-bg) / <alpha-value>)',
        surface: 'rgb(var(--c-surface) / <alpha-value>)',
        surface2: 'rgb(var(--c-surface2) / <alpha-value>)',
        line: 'rgb(var(--c-line) / <alpha-value>)',
        lineStrong: 'rgb(var(--c-line-strong) / <alpha-value>)',
        ink: 'rgb(var(--c-ink) / <alpha-value>)',
        muted: 'rgb(var(--c-muted) / <alpha-value>)',
        faint: 'rgb(var(--c-faint) / <alpha-value>)',
        positive: 'rgb(var(--c-positive) / <alpha-value>)',
        negative: 'rgb(var(--c-negative) / <alpha-value>)',
        accent: 'rgb(var(--c-accent) / <alpha-value>)',
        accentFg: 'rgb(var(--c-accent-fg) / <alpha-value>)',
        hover: 'rgb(var(--c-hover) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      keyframes: {
        pop: {
          from: { opacity: 0, transform: 'translateY(6px) scale(0.99)' },
          to: { opacity: 1, transform: 'translateY(0) scale(1)' },
        },
        fade: { from: { opacity: 0 }, to: { opacity: 1 } },
        slideUp: {
          from: { opacity: 0, transform: 'translateY(8px)' },
          to: { opacity: 1, transform: 'translateY(0)' },
        },
      },
      animation: {
        pop: 'pop 160ms cubic-bezier(0.16,1,0.3,1)',
        fade: 'fade 150ms ease',
        slideUp: 'slideUp 180ms cubic-bezier(0.16,1,0.3,1)',
      },
    },
  },
  plugins: [],
};