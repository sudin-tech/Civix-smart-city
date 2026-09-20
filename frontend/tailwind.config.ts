import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["'Source Serif 4'", "Georgia", "serif"],
      },
      colors: {
        brand: {
          50: "#eefcf3",
          100: "#d6f5e0",
          200: "#b0e9c5",
          300: "#7dd6a2",
          400: "#47bb78",
          500: "#249d5c",
          600: "#187e4b",
          700: "#14663e",
          800: "#125134",
          900: "#0f442c",
          950: "#08261a",
        },
        accent: {
          50: "#eff6f8",
          100: "#d9ecf0",
          200: "#b7d9e2",
          300: "#87becd",
          400: "#519ab0",
          500: "#367e95",
          600: "#2e667e",
          700: "#2a5468",
          800: "#284757",
          900: "#253d4a",
          950: "#142631",
        },
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 40, 28, 0.06), 0 1px 3px rgba(15, 40, 28, 0.04)",
        lift: "0 6px 16px -4px rgba(15, 40, 28, 0.14)",
      },
    },
  },
  plugins: [],
} satisfies Config;