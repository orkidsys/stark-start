/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        furtim: {
          50: "#f0f0ff",
          100: "#e0e0ff",
          200: "#c7c7fe",
          300: "#a4a4fc",
          400: "#8181f7",
          500: "#6366f1",
          600: "#4f46e5",
          700: "#4338ca",
          800: "#3730a3",
          900: "#312e81",
          950: "#1a1a2e",
        },
      },
    },
  },
  plugins: [],
};
