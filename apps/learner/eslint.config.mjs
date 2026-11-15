import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "next-env.d.ts", "public/sw.js"]),
  {
    rules: {
      // Session-dependent pages are deliberately opened with a full document
      // request instead of a client transition, so <a href> is correct here.
      "@next/next/no-html-link-for-pages": "off",
      // Prose uses typographic apostrophes in JSX text.
      "react/no-unescaped-entities": "off",
      // Labels such as "ACCOUNT // SETTINGS" are literal copy, not comments.
      "react/jsx-no-comment-textnodes": "off",
      // `module` is the domain word for a learning module, not the CommonJS global.
      "@next/next/no-assign-module-variable": "off",
      // Theme, preferences and offline state are hydrated from localStorage in
      // an effect; that is the intended external-store sync.
      "react-hooks/set-state-in-effect": "off",
      // The React Compiler rules below misread async event handlers that build
      // timestamps, and reject memoisation the code relies on. Kept off until
      // the codebase is migrated to the compiler.
      "react-hooks/purity": "off",
      "react-hooks/preserve-manual-memoization": "off",
      // Missing deps stay visible in review, without failing the build.
      "react-hooks/exhaustive-deps": "warn",
    },
  },
]);
