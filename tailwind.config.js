/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#0C0E12',
          900: '#111317',
          850: '#161920',
          800: '#1C2028',
          700: '#252B36',
        },
        sand: {
          50: '#F7F4EE',
          100: '#EFE9DD',
          200: '#D9CBB3',
          300: '#BFB097',
          400: '#9A8F7D',
          500: '#776E60',
        },
        signal: {
          DEFAULT: '#2F6BFF',
          hover: '#477DFF',
          dim: 'rgba(47, 107, 255, 0.14)',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
