import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-plus-jakarta)", "Plus Jakarta Sans", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        // Brand — Instagram-rose, restrained single accent (not rainbow SaaS)
        brand: {
          50:  "#FDF2F6",
          100: "#FCE7F0",
          200: "#F9CFE1",
          300: "#F4A8C4",
          400: "#EC74A2",
          500: "#D62976",   // Primary accent — IG rose
          600: "#C22665",   // Action
          700: "#A31D54",
          800: "#7E1641",
          900: "#57102E",
          950: "#350A1D",
        },
        // Warm paper / ink neutrals — premium editorial base
        paper: "#FAF7F2",
        ink: {
          DEFAULT: "#1C1917",
          soft: "#44403C",
          muted: "#6F665D",
          faint: "#7E746A",
        },
        sand: {
          50:  "#FAF7F2",
          100: "#F4EFE8",
          200: "#E9E0D3",
          300: "#D9CDB9",
        },
        // Accent — kept subtle for Instagram brand nods
        accent: {
          pink:   "#D62976",
          violet: "#6D28D9",
          cyan:   "#0E7490",
          emerald:"#0B7A55",
        },
        // Semantic surface tokens — warm stone
        surface: {
          0:   "#FFFFFF",
          50:  "#FAF7F2",
          100: "#F3EDE3",
          200: "#E3D6C0",
          300: "#CDBFA5",
          400: "#7E746A",
          500: "#6F665D",
          600: "#57534E",
          700: "#44403C",
          800: "#292524",
          900: "#1C1917",
          950: "#0C0A09",
        },
        // Legacy ig.* aliases — kept so any unchanged code still compiles
        ig: {
          pink:   "#EC4899",
          purple: "#7C3AED",
          orange: "#F77737",
          yellow: "#FCAF45",
        },
      },
      backgroundImage: {
        // Rose primary; gradient reserved for large panels + tiny IG moments
        "brand-gradient":  "linear-gradient(135deg, #D62976 0%, #962FBF 100%)",
        "brand-gradient-hover": "linear-gradient(135deg, #C22665 0%, #7E22CE 100%)",
        "brand-radial":    "radial-gradient(circle at top right, rgba(214,41,118,0.07), transparent 55%), radial-gradient(circle at bottom left, rgba(28,25,23,0.05), transparent 50%)",
        // Subtle gradient for backgrounds / hero
        "brand-surface":   "linear-gradient(180deg, #FDF2F6 0%, #FAF7F2 100%)",
        // Legacy alias — keeps old bg-ig-gradient references working
        "ig-gradient":     "linear-gradient(45deg, #FEDA75 0%, #FA7E1E 22%, #D62976 55%, #962FBF 80%, #4F5BD5 100%)",
        "ig-glow":         "radial-gradient(circle, rgba(214,41,118,0.10) 0%, rgba(214,41,118,0.04) 50%, transparent 70%)",
      },
      boxShadow: {
        "brand-sm":  "0 1px 2px rgba(28,25,23,0.10)",
        "brand-md":  "0 2px 8px rgba(28,25,23,0.10)",
        "brand-lg":  "0 12px 28px -8px rgba(28,25,23,0.22)",
        "glow-brand": "0 0 0 rgba(0,0,0,0)",
        "glow-emerald": "0 0 25px rgba(14,159,110,0.14)",
        "card":      "0 1px 2px rgba(28,25,23,0.05)",
        "card-hover":"0 10px 26px -10px rgba(28,25,23,0.16)",
        "elevated":  "0 20px 40px -16px rgba(28,25,23,0.20)",
      },
      borderRadius: {
        "xl":  "12px",
        "2xl": "16px",
        "3xl": "22px",
      },
    },
  },
  plugins: [],
};

export default config;
