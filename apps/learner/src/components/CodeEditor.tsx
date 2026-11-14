"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import { cpp } from "@codemirror/lang-cpp";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { sql } from "@codemirror/lang-sql";
import { oneDark } from "@codemirror/theme-one-dark";
import { useTheme } from "./ThemeProvider";

const CodeMirror = dynamic(() => import("@uiw/react-codemirror"), {
  ssr: false,
  loading: () => (
    <div className="code-editor-loading" aria-hidden="true">
      Loading editor…
    </div>
  ),
});

const languageExtensions = {
  javascript: () => [javascript({ jsx: true, typescript: true })],
  python: () => [python()],
  sql: () => [sql()],
  html_css: () => [html()],
  cpp: () => [cpp()],
  bash: () => [],
} as const;

export type EditorLanguage = keyof typeof languageExtensions;

export default function CodeEditor({
  value,
  language,
  onChange,
  label,
}: {
  value: string;
  language: string;
  onChange: (next: string) => void;
  label: string;
}) {
  const { resolved } = useTheme();
  const extensions = useMemo(() => {
    const factory = languageExtensions[language as EditorLanguage];
    return factory ? [...factory()] : [];
  }, [language]);

  return (
    <div className="code-editor" data-language={language}>
      <CodeMirror
        value={value}
        height="360px"
        theme={resolved === "dark" ? oneDark : "light"}
        extensions={extensions}
        onChange={onChange}
        aria-label={label}
        basicSetup={{
          lineNumbers: true,
          highlightActiveLine: true,
          bracketMatching: true,
          autocompletion: true,
          foldGutter: false,
        }}
      />
    </div>
  );
}
