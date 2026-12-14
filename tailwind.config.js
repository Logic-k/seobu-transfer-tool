/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f4fa',
          100: '#dce5f2',
          600: '#1e4279',
          700: '#16325c',
          800: '#102647',
          900: '#0a1930',
        },
        busan: {
          50: '#eff6ff',
          100: '#dbeafe',
          500: '#1d6ce0',
          600: '#1557bd',
          700: '#124699',
        },
      },
    },
  },
  plugins: [],
};
