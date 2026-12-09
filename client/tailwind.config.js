/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#EEF3FA',
          100: '#D6E2F3',
          500: '#1F4E8C',
          700: '#13315C',
          900: '#0B2545',
        },
        teal: {
          500: '#13A89E',
          600: '#0E8A81',
        },
      },
    },
  },
  plugins: [],
};
