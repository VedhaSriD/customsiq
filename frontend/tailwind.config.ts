import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        sand: {
          DEFAULT: 'var(--sand)',
          50: 'var(--sand-50)',
          200: 'var(--sand-200)',
        },
        espresso: {
          DEFAULT: 'var(--espresso)',
          700: 'var(--espresso-700)',
          300: 'var(--espresso-300)',
        },
        flare: {
          DEFAULT: 'var(--flare)',
          600: 'var(--flare-600)',
        },
      },
      fontFamily: {
        sans: [
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
        serif: ['Georgia', '"Times New Roman"', 'Times', 'serif'],
      },
    },
  },
  plugins: [],
};

export default config;
