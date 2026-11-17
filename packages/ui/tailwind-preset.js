/** Shared Tailwind preset: maps design tokens (§18) to utility classes. */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  theme: {
    screens: { xs: "360px", sm: "640px", md: "768px", lg: "1024px", xl: "1440px" },
    extend: {
      colors: {
        brand: {
          primary: token("brand-primary"),
          "primary-hover": token("brand-primary-hover"),
          secondary: token("brand-secondary"),
          tint: token("brand-tint"),
          on: token("brand-on-primary"),
          "on-secondary": token("brand-on-secondary"),
        },
        /** Neobrutalist ink outline (border-strong token): cards, buttons, inputs. */
        ink: token("border-strong"),
        surface: {
          base: token("surface-base"),
          raised: token("surface-raised"),
          sunken: token("surface-sunken"),
        },
        border: { DEFAULT: token("border-default") },
        fg: { DEFAULT: token("text-primary"), muted: token("text-secondary") },
        status: {
          success: token("status-success"),
          warning: token("status-warning"),
          danger: token("status-danger"),
          info: token("status-info"),
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "ui-monospace", "monospace"],
      },
      fontSize: {
        display: ["32px", { lineHeight: "40px", fontWeight: "600" }],
        h1: ["24px", { lineHeight: "32px", fontWeight: "600" }],
        h2: ["20px", { lineHeight: "28px", fontWeight: "600" }],
        h3: ["16px", { lineHeight: "24px", fontWeight: "600" }],
        body: ["16px", { lineHeight: "26px" }],
        small: ["14px", { lineHeight: "20px" }],
        caption: ["12px", { lineHeight: "16px" }],
        code: ["14px", { lineHeight: "22px" }],
      },
      borderRadius: { input: "6px", card: "10px", pill: "999px" },
      maxWidth: { content: "1200px", reading: "720px" },
      minHeight: { touch: "44px" },
      minWidth: { touch: "44px" },
      transitionDuration: { DEFAULT: "150ms" },
      boxShadow: { overlay: "0 8px 24px rgb(0 0 0 / 0.12)" },
    },
  },
};
