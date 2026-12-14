import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#060d1b",
          900: "#0a1428",
          800: "#0e1b35",
          700: "#132446",
          600: "#1b3260",
          500: "#2a4580",
        },
        line: "#1d2f55",
        signal: { DEFAULT: "#22d3ee", strong: "#06b6d4", blue: "#3b82f6" },
        risk: { low: "#34d399", medium: "#fbbf24", high: "#fb7185" },
      },
      fontFamily: {
        sans: ['"Segoe UI"', "Inter", "system-ui", "-apple-system", "Roboto", "Helvetica Neue", "Arial", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
      keyframes: {
        shimmer: { "100%": { transform: "translateX(100%)" } },
        rise: { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "translateY(0)" } },
      },
      animation: { rise: "rise .25s ease-out" },
    },
  },
  plugins: [],
};

export default config;
