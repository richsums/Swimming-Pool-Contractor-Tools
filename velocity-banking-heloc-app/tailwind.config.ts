import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: 'media',
  theme: {
    extend: {
      colors: {
        surface: { light: '#fcfcfb', dark: '#1a1a19' },
        page: { light: '#f9f9f7', dark: '#0d0d0d' },
      },
    },
  },
  plugins: [],
};

export default config;
