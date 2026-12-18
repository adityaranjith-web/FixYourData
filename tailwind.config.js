/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0d0a07',
        soot: '#16110c',
        bark: '#241a12',
        wood: '#33251a',
        timber: '#4a3524',
        parchment: '#e8dbbd',
        vellum: '#d4c199',
        sepia: '#2b2016',
        faded: '#6b5a43',
        candle: '#f0a948',
        ember: '#d06a2c',
        blood: '#9a2f25',
        wax: '#b23a2c',
        moss: '#7d9450',
        bone: '#ece2c9',
        ghost: '#a7b3c2',
      },
      fontFamily: {
        display: ['"IM Fell English SC"', 'Georgia', 'serif'],
        fell: ['"IM Fell English"', 'Georgia', 'serif'],
        type: ['"Special Elite"', '"Courier New"', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
