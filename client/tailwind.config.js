/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#F5F0FF',
          100: '#ede9fe',
          200: '#ddd6fe',
          300: '#c4b5fd',
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#7c3aed',
          700: '#6D28D9', // Primary purple
          800: '#5B21B6', // Deep purple
          900: '#4c1d95',
          950: '#17133A', // Dark text
        },
        lavender: '#F5F0FF',
        primaryPurple: '#6D28D9',
        deepPurple: '#5B21B6',
        darkText: '#17133A',
        surface: {
          bg: '#F8F7FC',
          card: '#FFFFFF',
          subtle: '#F5F0FF',
          border: '#E8E3F5',
        },
        editorial: {
          paper: '#FAF9F6',
          stone: '#F3F1EC',
          ink: '#141625',
          muted: '#52566B',
          border: '#E6E3DC',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        serif: ['Newsreader', 'Georgia', 'Cambria', 'Times New Roman', 'serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        'soft-sm': '0 2px 8px -2px rgba(91, 33, 182, 0.06)',
        'soft': '0 8px 24px -4px rgba(91, 33, 182, 0.08)',
        'soft-lg': '0 16px 36px -6px rgba(91, 33, 182, 0.12)',
        'soft-xl': '0 24px 48px -8px rgba(91, 33, 182, 0.16)',
      },
      animation: {
        'float-slow': 'float 6s ease-in-out infinite',
        'float-medium': 'float 4s ease-in-out infinite',
        'pulse-subtle': 'pulseSubtle 3s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        pulseSubtle: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.85' },
        }
      }
    },
  },
  plugins: [],
}
