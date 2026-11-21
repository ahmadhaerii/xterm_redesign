/** Nira X-Term — Tailwind theme mapped to CSS variables in src/styles/tokens.css (light + dark) */
const v = (n) => `var(--${n})`;
const scale = (p, keys) => Object.fromEntries(keys.map((k) => [k, v(`${p}-${k}`)]));
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        brand: { ...scale('brand', [50, 100, 200, 400, 500, 600, 700, 800, 900]), ink: v('brand-ink'), link: v('brand-link') },
        accent: { ...scale('accent', [100, 500, 600]), amber: v('amber') },
        violet: scale('violet', [500, 600]),
        ink: scale('ink', [100, 200, 300, 500, 700, 900]),
        ok: { 100: v('ok-100'), 600: v('ok-600') },
        err: { 100: v('err-100'), 600: v('err-600') },
        warn: { 100: v('warn-100'), 600: v('warn-600') },
        surface: { DEFAULT: v('surface'), 2: v('surface-2') },
        page: v('bg'),
      },
      fontFamily: { sans: ['Geist', 'Vazirmatn', 'system-ui', 'sans-serif'], mono: ['Geist Mono', 'ui-monospace', 'monospace'] },
      borderRadius: { sm: 'var(--r-sm)', md: 'var(--r-md)', lg: 'var(--r-lg)', xl: 'var(--r-xl)' },
      boxShadow: { card: 'var(--shadow-1)', float: 'var(--shadow-2)' },
    },
  },
  plugins: [],
};
