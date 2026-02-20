/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'SF Pro Display',
          'Segoe UI',
          'sans-serif',
        ],
      },
      colors: {
        // iOS-inspired palette
        primary:   { DEFAULT: '#007AFF', light: '#3395FF', dark: '#0055B3' },
        surface:   { DEFAULT: '#FFFFFF', raised: '#F2F2F7', sunken: '#E5E5EA' },
        label:     { primary: '#1C1C1E', secondary: '#3A3A3C', tertiary: '#636366', quaternary: '#8E8E93' },
        separator: '#C6C6C8',
        fill:      { primary: '#787880', secondary: '#787880', tertiary: '#767680', quaternary: '#747480' },

        // Post type colors
        strike:    { DEFAULT: '#FF3B30', light: '#FFF1F0', border: '#FFCDD0' },
        civic:     { DEFAULT: '#FF9500', light: '#FFF8EE', border: '#FFDC9E' },
        event:     { DEFAULT: '#34C759', light: '#F0FDF4', border: '#BBF7D0' },
        political: { DEFAULT: '#AF52DE', light: '#FDF4FF', border: '#E9D5FF' },
        general:   { DEFAULT: '#007AFF', light: '#EFF6FF', border: '#BFDBFE' },

        // Status
        success: '#34C759',
        warning: '#FF9500',
        danger:  '#FF3B30',
        info:    '#007AFF',
      },
      borderRadius: {
        '2xl': '16px',
        '3xl': '24px',
        '4xl': '32px',
      },
      boxShadow: {
        'card':   '0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)',
        'card-md':'0 4px 12px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.04)',
        'card-lg':'0 8px 24px rgba(0,0,0,0.10), 0 4px 8px rgba(0,0,0,0.04)',
        'modal':  '0 20px 60px rgba(0,0,0,0.20)',
      },
      animation: {
        'fade-in':    'fadeIn 0.2s ease-out',
        'slide-up':   'slideUp 0.3s ease-out',
        'slide-down': 'slideDown 0.3s ease-out',
        'scale-in':   'scaleIn 0.2s ease-out',
        'pulse-dot':  'pulseDot 2s cubic-bezier(0.4,0,0.6,1) infinite',
      },
      keyframes: {
        fadeIn:    { from: { opacity: '0' },                          to: { opacity: '1' } },
        slideUp:   { from: { opacity: '0', transform: 'translateY(16px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        slideDown: { from: { opacity: '0', transform: 'translateY(-16px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        scaleIn:   { from: { opacity: '0', transform: 'scale(0.95)' }, to: { opacity: '1', transform: 'scale(1)' } },
        pulseDot:  { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.4' } },
      },
    },
  },
  plugins: [],
}
