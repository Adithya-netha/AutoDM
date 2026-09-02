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
        // Brand palette — Indigo-Violet spectrum
        brand: {
          50:  "#EEF2FF",
          100: "#E0E7FF",
          200: "#C7D2FE",
          300: "#A5B4FC",
          400: "#818CF8",
          500: "#6366F1",
          600: "#4F46E5",   // Primary CTA
          700: "#4338CA",
          800: "#3730A3",
          900: "#312E81",
          950: "#1E1B4B",
        },
        // Accent — kept subtle for Instagram brand nods
        accent: {
          pink:   "#EC4899",
          violet: "#7C3AED",
          cyan:   "#06B6D4",
          emerald:"#10B981",
        },
        // Semantic surface tokens
        surface: {
          0:   "#FFFFFF",
          50:  "#F9FAFB",
          100: "#F3F4F6",
          200: "#E5E7EB",
          300: "#D1D5DB",
          400: "#9CA3AF",
          500: "#6B7280",
          600: "#4B5563",
          700: "#374151",
          800: "#1F2937",
          900: "#111827",
          950: "#030712",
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
        // Primary brand gradient — indigo to violet
        "brand-gradient":  "linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)",
        "brand-gradient-hover": "linear-gradient(135deg, #4338CA 0%, #6D28D9 100%)",
        "brand-radial":    "radial-gradient(circle at top right, rgba(99,102,241,0.15), transparent 50%), radial-gradient(circle at bottom left, rgba(124,58,237,0.1), transparent 50%)",
        // Subtle gradient for backgrounds / hero
        "brand-surface":   "linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 100%)",
        // Legacy alias — keeps old bg-ig-gradient references working
        "ig-gradient":     "linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)",
        "ig-glow":         "radial-gradient(circle, rgba(79,70,229,0.12) 0%, rgba(124,58,237,0.08) 50%, transparent 70%)",
      },
      boxShadow: {
        "brand-sm":  "0 1px 3px rgba(79,70,229,0.12), 0 1px 2px rgba(79,70,229,0.08)",
        "brand-md":  "0 4px 6px rgba(79,70,229,0.1), 0 2px 4px rgba(79,70,229,0.06)",
        "brand-lg":  "0 10px 25px rgba(79,70,229,0.18), 0 4px 10px rgba(79,70,229,0.1)",
        "glow-brand": "0 0 30px rgba(79,70,229,0.22)",
        "glow-emerald": "0 0 25px rgba(16,185,129,0.18)",
        "card":      "0 1px 3px rgba(0,0,0,0.05), 0 1px 2px rgba(0,0,0,0.03)",
        "card-hover":"0 12px 28px -4px rgba(0,0,0,0.08), 0 4px 12px -2px rgba(0,0,0,0.04)",
        "elevated":  "0 20px 40px -10px rgba(0,0,0,0.12), 0 0 0 1px rgba(0,0,0,0.04)",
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
