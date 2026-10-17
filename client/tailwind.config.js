/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      // Asegurar consistencia de espaciado cross-browser
      spacing: {
        'safe-bottom': 'env(safe-area-inset-bottom)',
        'safe-top': 'env(safe-area-inset-top)',
      },
      // Prefijos de navegador para propiedades experimentales
      screens: {
        'xs': '475px',
      },
    },
  },
  plugins: [],
}
