/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'] },
      colors: { navy: { 800: '#16213a', 900: '#0f172a', 950: '#0a1020' } },
      keyframes: { 'slide-in': { from: { opacity: 0, transform: 'translateY(-8px)' }, to: { opacity: 1, transform: 'none' } } },
      animation: { 'slide-in': 'slide-in .18s ease-out' },
    },
  },
  plugins: [],
};
