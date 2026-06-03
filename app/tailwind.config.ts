import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#f5f3ec",
        surface: "#ffffff",
        "surface-2": "#f9f7f0",
        ink: "#14201a",
        "ink-2": "#2a3a31",
        muted: "#5f6b62",
        "muted-2": "#8a9087",
        line: "#dfd9c8",
        "line-2": "#ece7d6",
        accent: "#1f5230",
        "accent-soft": "#e3eee4",
        "accent-ink": "#143820",
        gold: "#b3892b",
        "gold-soft": "#f3ead3",
        good: "#2f6b3d",
        "good-soft": "#e3eee4",
        bad: "#a03e2a",
        "bad-soft": "#f4e2dc",
        warn: "#8a6a17",
        "warn-soft": "#f3ead3",
      },
      fontFamily: {
        serif: ["Source Serif Pro", "Charter", "Georgia", "serif"],
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
        mono: ["ui-monospace", "SF Mono", "Menlo", "Consolas", "monospace"],
      },
      borderRadius: {
        DEFAULT: "12px",
        sm: "6px",
      },
    },
  },
  plugins: [],
};

export default config;
