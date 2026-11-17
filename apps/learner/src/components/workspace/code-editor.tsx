"use client";
import * as React from "react";
import dynamic from "next/dynamic";
import type { OnMount } from "@monaco-editor/react";
import { Skeleton, useT } from "@cohort/ui";
import type { Language } from "@cohort/api-client";

const monacoLang: Record<Language, string> = {
  python: "python",
  javascript: "javascript",
  sql: "sql",
  bash: "shell",
  html: "html",
  cpp: "cpp",
};

type MonacoEditor = Parameters<OnMount>[0];
type MonacoApi = Parameters<OnMount>[1];

/**
 * Monaco theme built from the design tokens, so the editor matches the rest of the
 * workspace (§18.1: editor gutter uses surface-sunken). Tokens are read from the editor's
 * own container, so the workspace's dark/light choice applies. No hex codes live here.
 */
function defineTokenTheme(monaco: MonacoApi, el: HTMLElement | null): string {
  if (!el) return "vs-dark";
  const css = getComputedStyle(el);
  const channels = (v: string) => css.getPropertyValue(`--${v}`).trim().split(/\s+/).map(Number);
  const hex = (v: string) => "#" + channels(v).map((n) => n.toString(16).padStart(2, "0")).join("");
  const [r = 0, g = 0, b = 0] = channels("surface-sunken");
  const isDark = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.5;
  const name = isDark ? "cohort-dark" : "cohort-light";
  monaco.editor.defineTheme(name, {
    base: isDark ? "vs-dark" : "vs",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": hex("surface-sunken"),
      "editorGutter.background": hex("surface-sunken"),
      "editor.foreground": hex("text-primary"),
      "editorLineNumber.foreground": hex("text-secondary"),
      "editorLineNumber.activeForeground": hex("text-primary"),
      "editor.lineHighlightBackground": hex("surface-raised"),
      "editor.lineHighlightBorder": hex("surface-raised"),
      "editorCursor.foreground": hex("brand-primary"),
      "editor.selectionBackground": hex("brand-primary") + "4D",
      "editorIndentGuide.background1": hex("border-default"),
      "editorWidget.background": hex("surface-raised"),
      "editorWidget.border": hex("border-strong"),
    },
  });
  return name;
}

// Monaco is lazy-loaded only on workspace screens (§15.1, §21.3).
const Monaco = dynamic(
  async () => {
    const mod = await import("@monaco-editor/react");
    const vs = process.env.NEXT_PUBLIC_MONACO_VS_URL ?? "/vendor/monaco/vs";
    if (vs) mod.loader.config({ paths: { vs } });
    return mod.default;
  },
  { ssr: false, loading: () => <Skeleton className="h-full w-full rounded-none" /> },
);

export interface EditorHandle {
  insert: (text: string) => void;
  focus: () => void;
}

/**
 * Monaco wrapper (§18.4 "Editor panel"). Falls back to a plain textarea when Monaco
 * can't be downloaded, so a poor connection never blocks practice.
 */
export const CodeEditor = React.forwardRef<
  EditorHandle,
  {
    language: Language;
    value: string;
    onChange: (v: string) => void;
    dark: boolean;
    fontSize: number;
    onEscapeTab?: () => void;
    label: string;
  }
>(function CodeEditor({ language, value, onChange, dark, fontSize, onEscapeTab, label }, ref) {
  const t = useT();
  const editorRef = React.useRef<MonacoEditor | null>(null);
  const textRef = React.useRef<HTMLTextAreaElement>(null);
  const [fallback, setFallback] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const hostRef = React.useRef<HTMLDivElement>(null);
  const monacoRef = React.useRef<MonacoApi | null>(null);
  const [themeName, setThemeName] = React.useState(dark ? "vs-dark" : "light");
  const [focused, setFocused] = React.useState(false);

  // Re-theme when the workspace theme or the site theme changes.
  React.useEffect(() => {
    const apply = () => {
      const m = monacoRef.current;
      if (!m) return;
      const name = defineTokenTheme(m, hostRef.current);
      m.editor.setTheme(name);
      setThemeName(name);
    };
    apply();
    const mo = new MutationObserver(apply);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, [dark]);

  // If Monaco hasn't mounted after 12 s (slow or blocked CDN), switch to the light editor.
  React.useEffect(() => {
    if (mounted) return;
    const id = setTimeout(() => setFallback(true), 12_000);
    return () => clearTimeout(id);
  }, [mounted]);

  React.useImperativeHandle(ref, () => ({
    insert: (text: string) => {
      const ed = editorRef.current;
      if (ed && !fallback) {
        ed.focus();
        ed.trigger("toolbar", "type", { text });
        return;
      }
      const ta = textRef.current;
      if (!ta) return;
      const { selectionStart: s, selectionEnd: e } = ta;
      const next = ta.value.slice(0, s) + text + ta.value.slice(e);
      onChange(next);
      requestAnimationFrame(() => {
        ta.focus();
        ta.selectionStart = ta.selectionEnd = s + text.length;
      });
    },
    focus: () => (editorRef.current ?? textRef.current)?.focus(),
  }));

  const onMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    setMounted(true);
    editor.onDidFocusEditorText(() => setFocused(true));
    editor.onDidBlurEditorText(() => setFocused(false));
    // Keyboard exit (§21.1): Escape, then Tab, leaves the editor.
    let escaped = false;
    editor.onKeyDown((e) => {
      if (e.keyCode === monaco.KeyCode.Escape) {
        escaped = true;
        return;
      }
      if (e.keyCode === monaco.KeyCode.Tab && escaped) {
        e.preventDefault();
        e.stopPropagation();
        escaped = false;
        onEscapeTab?.();
        return;
      }
      escaped = false;
    });
  };

  if (fallback) {
    return (
      <textarea
        ref={textRef}
        aria-label={label}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Tab" && !e.shiftKey) {
            e.preventDefault();
            const ta = e.currentTarget;
            const s = ta.selectionStart;
            onChange(ta.value.slice(0, s) + "    " + ta.value.slice(ta.selectionEnd));
            requestAnimationFrame(() => (ta.selectionStart = ta.selectionEnd = s + 4));
          }
        }}
        className="h-full w-full resize-none bg-surface-sunken p-3 font-mono text-fg outline-none"
        style={{ fontSize }}
      />
    );
  }

  return (
    <div ref={hostRef} className="relative h-full w-full" role="group" aria-label={`${label}. ${t("workspace.editorEscape")}`}>
      {/* §21.1: the keyboard exit must be shown on screen, not only announced. */}
      {focused && (
        <span aria-hidden className="pointer-events-none absolute bottom-2 right-3 z-10 rounded-input border-[1.5px] border-ink bg-surface-raised px-2 py-0.5 text-caption font-semibold text-fg">
          {t("workspace.editorEscape")}
        </span>
      )}
      <Monaco
        language={monacoLang[language]}
        value={value}
        onChange={(v) => onChange(v ?? "")}
        beforeMount={(m) => {
          monacoRef.current = m;
          setThemeName(defineTokenTheme(m, hostRef.current));
        }}
        onMount={onMount}
        theme={themeName}
        options={{
          fontSize,
          fontFamily: "'JetBrains Mono', ui-monospace, monospace",
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 4,
          wordWrap: "on",
          lineNumbersMinChars: 3,
          padding: { top: 12 },
          ariaLabel: label,
          accessibilitySupport: "auto",
        }}
      />
    </div>
  );
});
