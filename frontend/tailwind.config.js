/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'impact-bg': '#050816',
        'impact-card': '#0f172a',
        'impact-border': '#1f2937',
        'impact-accent': '#22c55e',
      },
    },
  },
  plugins: [],
}

