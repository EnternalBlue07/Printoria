/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        printora: {
          bg: '#101114',
          surface: '#191B20',
          card: '#202229',
          text: '#F6F5F2',
          muted: '#A4A5AD',
          orange: '#FF7138',
          cream: '#E9E3D9',
          border: 'rgba(255,255,255,0.10)',
        },
      },
      fontFamily: {
        sans: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'Manrope', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 36px -12px rgba(255, 113, 56, 0.4)',
        card: '0 20px 50px -24px rgba(0, 0, 0, 0.7)',
      },
    },
  },
  plugins: [],
};
