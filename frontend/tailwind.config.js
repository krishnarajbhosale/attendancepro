/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#1E2A5E',
          dark: '#141D42',
        },
        brand: {
          red: '#D9232A',
        },
        surface: '#FFFFFF',
        app: {
          bg: '#F5F6FA',
          border: '#E3E6EF',
        },
        ink: {
          DEFAULT: '#1A1F36',
          muted: '#6B7280',
        },
        primary: {
          50: '#EEF0F8',
          100: '#DDE1F0',
          500: '#1E2A5E',
          600: '#1E2A5E',
          700: '#141D42',
        },
        success: '#1F8A4C',
        danger: '#D9232A',
        warning: '#C97A00',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Archivo', 'Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        table: ['13px', { lineHeight: '1.4' }],
        body: ['14px', { lineHeight: '1.5' }],
        section: ['16px', { lineHeight: '1.4' }],
        page: ['22px', { lineHeight: '1.3' }],
      },
      borderRadius: {
        card: '8px',
        control: '6px',
      },
      boxShadow: {
        card: '0 1px 3px rgba(20, 29, 66, 0.08)',
      },
    },
  },
  plugins: [],
};
