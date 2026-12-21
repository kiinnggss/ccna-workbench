/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        carbon: {
          950: '#0B0B0D',
          900: '#111113',
          850: '#161619',
          800: '#1C1C20',
          750: '#232328',
          700: '#2C2C33',
        },
        chalk: {
          50: '#F4F4F6',
          200: '#D4D4D8',
          400: '#9A9AA2',
          500: '#7C7C85',
        },
        cobalt: {
          DEFAULT: '#246BFD',
          hover: '#1B5CE6',
          soft: 'rgba(36, 107, 253, 0.16)',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
