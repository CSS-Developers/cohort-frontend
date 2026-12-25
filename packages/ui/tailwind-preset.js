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
          lip: token("brand-primary-lip"),
          "secondary-lip": token("brand-secondary-lip"),
        },
        /** Game-feel accents (design/REDESIGN.md): streak flame, XP gem, sky tiles, answer sheets. */
        flame: { DEFAULT: token("accent-flame"), ink: token("accent-flame-ink") },
        gem: { DEFAULT: token("accent-gem"), lip: token("accent-gem-lip") },
        sky: token("accent-sky"),
        /** Accent hues (Build Mode) for data marks: level branches, bounties. */
        hue: { gold: token("hue-gold"), green: token("hue-green"), coral: token("hue-coral") },
        /** Console panels (lesson checks, test output, terminal): always dark, both themes. */
        console: { DEFAULT: token("console-bg"), line: token("console-line"), fg: token("console-fg"), muted: token("console-muted"), pass: token("console-pass"), fail: token("console-fail"), accent: token("console-accent") },
        sheet: { success: token("success-wash"), danger: token("danger-wash") },
        lip: { success: token("success-lip"), danger: token("danger-lip") },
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
        /** Caution fills (below-threshold bars); pair with status-warning text. */
        caution: token("accent-caution"),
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
        // Build Mode: Inter for reading, Bricolage Grotesque for headings (learner app), mono for data and output.
        sans: ["var(--font-sans)", "Inter Variable", "Inter", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "Inter Variable", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "ui-monospace", "monospace"],
        // Loud brand headlines on public pages only (landing, sign-in panel). Falls back to the display face.
        brand: ["var(--font-brand)", "var(--font-display)", "system-ui", "sans-serif"],
      },
      fontSize: {
        display: ["34px", { lineHeight: "40px", fontWeight: "700" }],
        h1: ["26px", { lineHeight: "32px", fontWeight: "700" }],
        h2: ["20px", { lineHeight: "28px", fontWeight: "700" }],
        h3: ["17px", { lineHeight: "24px", fontWeight: "600" }],
        body: ["16px", { lineHeight: "26px" }],
        small: ["14px", { lineHeight: "20px" }],
        caption: ["12px", { lineHeight: "16px" }],
        code: ["14px", { lineHeight: "22px" }],

        /*
         * Headline scale (audit item 14: no raw sizes in screens). Fluid between phone and desktop,
         * bold, with Build Mode's light negative tracking. Pair with font-display where the face matters.
         */
        /** Page title (h1) on every app and staff screen: 28–40px. */
        title: ["clamp(1.75rem, 3vw, 2.5rem)", { lineHeight: "1.1", letterSpacing: "-0.02em", fontWeight: "700" }],
        /** Large two-line page hero (PageHero size "lg"): 30–48px. */
        hero: ["clamp(1.875rem, 4vw, 3rem)", { lineHeight: "1.05", letterSpacing: "-0.025em", fontWeight: "700" }],
        /** Big numbers on hero stat cards and rail cards. */
        "stat-lg": ["44px", { lineHeight: "1", letterSpacing: "-0.03em", fontWeight: "700" }],
        stat: ["40px", { lineHeight: "1", letterSpacing: "-0.03em", fontWeight: "700" }],
        wordmark: ["23px", { lineHeight: "1", letterSpacing: "-0.035em", fontWeight: "700" }],
      },
      borderRadius: { input: "10px", card: "16px", tile: "12px", pill: "999px" },
      maxWidth: { content: "1280px", reading: "720px", wide: "1440px" },
      minHeight: { touch: "44px" },
      minWidth: { touch: "44px" },
      transitionDuration: { DEFAULT: "150ms" },
      // One subtle level, for menus and dialogs only (§18.3).
      boxShadow: {
        overlay: "0 16px 35px rgb(24 54 66 / 0.11)",
        // Build Mode is flat: the old Duolingo-style lips are gone. The names stay so nothing breaks;
        // "lip" and "lip-sm" are a soft lift for cards, the rest draw nothing.
        lip: "0 1px 2px rgb(12 23 32 / 0.06)",
        "lip-sm": "0 1px 2px rgb(12 23 32 / 0.06)",
        card: "0 1px 2px rgb(12 23 32 / 0.04), 0 12px 32px -18px rgb(12 23 32 / 0.18)",
        "lip-brand": "none",
        "lip-sun": "none",
        "lip-gem": "none",
        "lip-success": "none",
        "lip-danger": "none",
        "lip-node": "none",
        "lip-node-muted": "none",
      },
    },
  },
};
