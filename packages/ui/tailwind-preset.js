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
        /** Hairline for cards, panels and dividers (border-strong token). */
        ink: token("border-strong"),
        /** Outline that identifies form controls, >= 3:1 (WCAG 1.4.11). */
        control: token("border-control"),
        /** Dark "continue learning" band and its text (branch A's look). */
        inverse: {
          DEFAULT: token("surface-inverse"),
          fg: token("text-on-inverse"),
          muted: token("text-on-inverse-muted"),
          label: token("label-on-inverse"),
          action: token("inverse-action"),
          "on-action": token("on-inverse-action"),
        },
        /** Amber status words ("AT RISK"), AA on light and dark surfaces. */
        amber: token("accent-amber"),
        /** Pale teal panels and selected states. */
        wash: token("brand-wash"),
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
      // One subtle level, for menus and dialogs only (§18.3).
      boxShadow: { overlay: "0 16px 35px rgb(24 54 66 / 0.11)" },
    },
  },
};
