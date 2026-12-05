/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#020618',
          900: '#02060f',
          850: '#0b1226',
          800: '#101a33',
          700: '#182744',
          600: '#22355c',
        },
        swift: {
          300: '#6db5ff',
          400: '#3b9eff',
          500: '#1e7cd5',
          600: '#0a5fb0',
        },
      },
      fontFamily: {
        sans: ['Oxanium', 'system-ui', 'sans-serif'],
        display: ['Oxanium', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};
