/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary:       '#003366',
        'primary-lt':  '#004D99',
        accent:        '#007A8A',
        'accent-lt':   '#E0F4F7',
        critical:      '#C0392B',
        'critical-bg': '#FDEDEC',
        warning:       '#E67E22',
        'warning-bg':  '#FEF9E7',
        safe:          '#27AE60',
        'safe-bg':     '#EAFAF1',
        watch:         '#004D99',
        'watch-bg':    '#EBF5FB',
        page:          '#F7F9FC',
        border:        '#E2E8F0',
        'text-1':      '#1A2B3C',
        'text-2':      '#4A5568',
        'text-3':      '#718096',
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        card:  '0 1px 3px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.06)',
        hover: '0 4px 16px rgba(0,51,102,0.12)',
      },
      borderRadius: {
        card:  '10px',
        badge: '20px',
      },
    },
  },
  plugins: [],
}
