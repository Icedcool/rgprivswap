import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/levels/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Base surfaces - warmer blacks with depth
        void: "#08080c",
        background: "#0a0a0f",
        card: "#0f0f14",
        "card-hover": "#16161e",
        "surface-3": "#1e1e28",
        border: "#1e1e28",
        "border-accent": "#2a2a3a",

        // Primary accent - phosphor green (cipher)
        accent: "#00ff9d",
        "accent-hover": "#00cc7d",
        cipher: "#00ff9d",
        "cipher-dim": "#00cc7d",

        // Legacy privacy mapped to cipher
        privacy: "#00ff9d",
        "privacy-dark": "#00cc7d",

        // Signal colors
        signal: "#00d4ff",
        alert: "#ff6b35",
        error: "#ff3366",

        // Text hierarchy
        "text-primary": "#f0f0f5",
        "text-secondary": "#8888a0",
        muted: "#555566",
      },
      fontFamily: {
        sans: ["var(--font-geist)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "JetBrains Mono", "Fira Code", "monospace"],
        display: ["var(--font-geist-mono)", "monospace"],
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "privacy-glow":
          "radial-gradient(ellipse at center, rgba(0, 255, 157, 0.08) 0%, transparent 70%)",
        "cipher-glow":
          "radial-gradient(ellipse at top, rgba(0, 255, 157, 0.12) 0%, transparent 50%)",
        "grid-pattern": `
          linear-gradient(rgba(0, 255, 157, 0.03) 1px, transparent 1px),
          linear-gradient(90deg, rgba(0, 255, 157, 0.03) 1px, transparent 1px)
        `,
      },
      backgroundSize: {
        "grid": "24px 24px",
      },
      boxShadow: {
        glow: "0 0 20px rgba(0, 255, 157, 0.2)",
        "glow-privacy": "0 0 30px rgba(0, 255, 157, 0.25)",
        "glow-signal": "0 0 20px rgba(0, 212, 255, 0.2)",
        card: "0 0 0 1px rgba(0, 255, 157, 0.06), 0 20px 40px -20px rgba(0, 0, 0, 0.5)",
        "card-hover": "0 0 0 1px rgba(0, 255, 157, 0.12), 0 25px 50px -20px rgba(0, 0, 0, 0.6)",
      },
      animation: {
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        shimmer: "shimmer 2s linear infinite",
        "glow-pulse": "glow-pulse 2s ease-in-out infinite",
        "border-beam": "border-beam 3s linear infinite",
        "fade-up": "fade-up 0.5s ease-out forwards",
        typewriter: "typewriter 0.5s steps(20) forwards",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        "glow-pulse": {
          "0%, 100%": { opacity: "0.4" },
          "50%": { opacity: "0.8" },
        },
        "border-beam": {
          "0%": { backgroundPosition: "0% 50%" },
          "100%": { backgroundPosition: "200% 50%" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        typewriter: {
          "0%": { width: "0" },
          "100%": { width: "100%" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
