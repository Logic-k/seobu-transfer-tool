/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#eef2f7',
          100: '#dce4ef',
          600: '#27497a',
          700: '#1f3b64',
          800: '#193052',
          900: '#1B365D',
        },
        busan: {
          50: '#eef5fc',
          100: '#d7e7f8',
          500: '#005bb5',
          600: '#004EA2',
          700: '#003e82',
        },
      },
    },
  },
  plugins: [],
};
