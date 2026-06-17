/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        primary: {
          DEFAULT: "#F97316",
          dark: "#78350F",
          light: "#FDBA74",
          50: "#FFF7ED",
          100: "#FFEDD5",
          200: "#FED7AA",
          300: "#FDBA74",
          400: "#FB923C",
          500: "#F97316",
          600: "#EA580C",
          700: "#C2410C",
          800: "#9A3412",
          900: "#78350F",
        },
        cream: "#FFFBEB",
        warm: "#FEF3C7",
        emerald: {
          DEFAULT: "#059669",
          light: "#34D399",
          dark: "#047857",
        },
      },
      fontFamily: {
        heading: ["Nunito", "sans-serif"],
        body: ["DM Sans", "sans-serif"],
      },
      borderRadius: {
        xl: "12px",
      },
      boxShadow: {
        warm: "0 2px 8px rgba(120, 53, 15, 0.08)",
        "warm-lg": "0 4px 16px rgba(120, 53, 15, 0.12)",
      },
    },
  },
  plugins: [],
};
