/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        brandNight: '#0B2447',
        brandIndigo: '#19376D',
        brandIris: '#576CBC',
        brandSky: '#A5D7E8',
        brandSand: '#F4EDDB',
      },
      fontFamily: {
        display: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 20px 60px -25px rgba(10, 21, 50, 0.8)',
      },
    },
  },
  plugins: [],
}

