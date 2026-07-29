/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // Dynamic theming: these map to CSS variables set at runtime from the
      // clinic's `theme` JSON (see context/ThemeContext.jsx). Tailwind classes
      // like `bg-brand-primary` therefore recolor per tenant with no rebuild.
      colors: {
        brand: {
          primary: 'var(--brand-primary)',
          secondary: 'var(--brand-secondary)',
          accent: 'var(--brand-accent)',
        },
      },
    },
  },
  plugins: [],
};
