/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      fontFamily: { display: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'], sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'] },
      colors: { accent: { DEFAULT: '#6C5CE7', dark: '#5646d6', light: '#9b8cff' } },
      keyframes: { up: { from: { opacity: 0, transform: 'translateY(10px)' }, to: { opacity: 1, transform: 'none' } }, sheet: { from: { transform: 'translateY(100%)' }, to: { transform: 'none' } }, drawer: { from: { transform: 'translateX(-100%)' }, to: { transform: 'none' } }, fade: { from: { opacity: 0 }, to: { opacity: 1 } } },
      animation: { up: 'up .35s ease-out both', sheet: 'sheet .28s cubic-bezier(.2,.8,.2,1)', drawer: 'drawer .28s cubic-bezier(.2,.8,.2,1)', fade: 'fade .2s ease-out' },
    },
  },
  plugins: [],
};
