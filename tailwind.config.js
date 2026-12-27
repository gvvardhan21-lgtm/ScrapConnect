/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#073B32',
        'deep-forest': '#183D35',
        champagne: '#DCC49A',
        paper: '#F7F5EF',
        cream: '#F0EBDD',
        ink: '#26332C',
        muted: '#737D76',
        border: '#E5E3D9',
      },
      boxShadow: {
        card: '0 16px 48px rgba(7, 59, 50, 0.08)',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
