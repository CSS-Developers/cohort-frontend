"use client";

import dynamic from "next/dynamic";
import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import type { ReactCodeMirrorRef } from "@uiw/react-codemirror";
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

export type CodeEditorHandle = {
  insert: (text: string) => void;
  focus: () => void;
};

type CodeEditorProps = {
  value: string;
  language: string;
  onChange: (next: string) => void;
  label: string;
};

const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(function CodeEditor(
  { value, language, onChange, label },
  ref,
) {
  const { resolved } = useTheme();
  const editor = useRef<ReactCodeMirrorRef>(null);
  const extensions = useMemo(() => {
    const factory = languageExtensions[language as EditorLanguage];
    return factory ? [...factory()] : [];
  }, [language]);

  useImperativeHandle(
    ref,
    () => ({
      insert(text: string) {
        const view = editor.current?.view;
        if (!view) return;
        const { from, to } = view.state.selection.main;
        view.dispatch({
          changes: { from, to, insert: text },
          selection: { anchor: from + text.length },
        });
        view.focus();
      },
      focus() {
        editor.current?.view?.focus();
      },
    }),
    [],
  );

  return (
    <div className="code-editor" data-language={language}>
      <CodeMirror
        ref={editor}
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
});

export default CodeEditor;
