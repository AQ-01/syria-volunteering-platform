import type { Config } from 'tailwindcss';

/** Mapped to Syrian Design System tokens in src/styles/design-tokens.css (see DESIGN_TOKENS.md). */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        syria: {
          forest: { DEFAULT: 'var(--syria-forest-main)', light: 'var(--syria-forest-light)', dark: 'var(--syria-forest-dark)' },
          gold: { DEFAULT: 'var(--syria-wheat-main)', muted: 'var(--syria-wheat-muted)', cream: 'var(--syria-wheat-cream)' },
          umber: { DEFAULT: 'var(--syria-umber-base)', deep: 'var(--syria-umber-deep)' },
          flag: { green: 'var(--syria-flag-green)', red: 'var(--syria-flag-red-star)', black: '#141414' },
          canvas: 'var(--syria-surface-canvas)',
          card: 'var(--syria-surface-card)',
          border: 'var(--syria-border)',
          ink: 'var(--syria-text-primary)',
          'ink-2': 'var(--syria-text-secondary)',
        },
      },
      fontFamily: {
        sans: ['var(--font-syria-arabic)', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: { syria: 'var(--radius-md)', 'syria-lg': 'var(--radius-lg)', 'syria-sm': 'var(--radius-sm)' },
      boxShadow: { syria: 'var(--shadow-card)', 'syria-lg': 'var(--shadow-raised)' },
      spacing: { gutter: 'var(--space-gutter)' },
    },
  },
  plugins: [],
};
export default config;
