/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#070709',
          900: '#0c0c0f',
          850: '#111116',
          800: '#17171d',
          700: '#22222b',
          600: '#2e2e3a',
        },
        gold: {
          100: '#fdf6dc',
          200: '#fae8a8',
          300: '#f4d36c',
          400: '#eab83a',
          500: '#d4af37',
          600: '#b38b1d',
          700: '#8a6914',
        },
      },
      fontFamily: {
        display: ['Cinzel', 'serif'],
        sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        gold: '0 0 25px rgba(212, 175, 55, 0.14)',
        'gold-sm': '0 0 12px rgba(212, 175, 55, 0.12)',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseGold: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(212, 175, 55, 0.25)' },
          '50%': { boxShadow: '0 0 0 6px rgba(212, 175, 55, 0)' },
        },
      },
      animation: {
        'fade-up': 'fadeUp 0.35s ease-out forwards',
        'pulse-gold': 'pulseGold 2.4s infinite',
      },
    },
  },
  plugins: [],
};
