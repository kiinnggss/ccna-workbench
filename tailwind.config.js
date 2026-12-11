/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        rack: {
          950: '#070A0E',
          900: '#0B0F14',
          850: '#121821',
          800: '#18212E',
          700: '#243142',
        },
        slateink: {
          50: '#EDF2F7',
          200: '#CBD5E1',
          400: '#9FB0C3',
          500: '#8395AA',
        },
        signal: {
          DEFAULT: '#2563EB',
          hover: '#1D4ED8',
          cyan: '#38BDF8',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
