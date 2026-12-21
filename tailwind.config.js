/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: {
          50: '#FFFFFF',
          100: '#F7F7F3',
          200: '#EFEFEA',
          300: '#E4E5DD',
        },
        ink: {
          900: '#161A17',
          700: '#3D4540',
          500: '#5F6862',
          400: '#768079',
        },
        pine: {
          DEFAULT: '#0C6E52',
          hover: '#085740',
          deep: '#084D38',
          soft: '#E7F5EF',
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
