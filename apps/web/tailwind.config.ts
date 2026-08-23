import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        slate: {
          750: "#243147",
          850: "#151e2e",
          950: "#080c14",
        },
        ig: {
          pink: "#E1306C",
          purple: "#833AB4",
          orange: "#F77737",
          yellow: "#FCAF45",
        },
      },
      backgroundImage: {
        "ig-gradient": "linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)",
        "ig-glow": "radial-gradient(circle, rgba(225,48,108,0.15) 0%, rgba(131,58,180,0.1) 50%, transparent 70%)",
      },
    },
  },
  plugins: [],
};
export default config;

