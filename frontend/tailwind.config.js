/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Primary brand: Deep Forest Green (#0C3B35)
        forest: {
          50: "#EEF6F4",
          100: "#D5EAE5",
          200: "#AED4CB",
          300: "#7BB5A9",
          400: "#499485",
          500: "#147D70",
          600: "#11665B",
          700: "#0E5249",
          800: "#0C3B35",
          900: "#092D29",
          950: "#061E1B",
        },
        // Remap semantic navy tokens to deep forest / charcoal so every page shares one luxury palette
        navy: {
          50: "#F4F6F5",
          100: "#E4E9E6",
          200: "#CBD3CE",
          600: "#505E58",
          700: "#243A34",
          800: "#142923",
          900: "#17251F",
          950: "#0C1814",
        },
        // Secondary brand: Teal (#147D70)
        tealaccent: {
          50: "#EEF7F5",
          100: "#D1EBE6",
          200: "#A3D7CD",
          500: "#188E7F",
          600: "#147D70",
          700: "#0C3B35",
        },
        // Accent: Warm Amber (#D6A64B)
        amberaccent: {
          50: "#FCF6EA",
          100: "#F6E7C8",
          200: "#ECD094",
          400: "#DFB664",
          500: "#D6A64B",
          600: "#BC8C34",
          700: "#966D24",
        },
        // Warm Ivory canvas & subtle warm grey borders
        sand: {
          50: "#F7F5EF",
          100: "#EFECE3",
          200: "#E4DFD2",
          300: "#D5CEC0",
        },
        charcoal: "#17251F",
        mutedslate: "#68746F",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        display: ["Manrope", "Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(12, 59, 53, 0.04), 0 4px 16px -4px rgba(12, 59, 53, 0.07)",
        elevated: "0 8px 30px -8px rgba(12, 59, 53, 0.14)",
        glow: "0 0 0 3px rgba(20, 125, 112, 0.16)",
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
    },
  },
  plugins: [],
};
