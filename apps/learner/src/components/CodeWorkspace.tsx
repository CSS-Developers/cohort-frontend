"use client";

import { useState } from "react";
import { Check } from "./Icons";

type WorkspaceTab = "task" | "code" | "output";

const starterCode = `<main class="profile-card">
  <h1>Your name</h1>
  <p>Your role</p>
</main>`;

export default function CodeWorkspace() {
  const [code, setCode] = useState(starterCode);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("task");
  const [result, setResult] = useState<"idle" | "passed" | "submitted">("idle");
  const [hintCount, setHintCount] = useState(0);

  function runCode() {
    setResult("passed");
    setActiveTab("output");
  }

  function submitCode() {
    setResult("submitted");
    setActiveTab("output");
  }

  return (
    <section className="code-workspace" aria-label="Practice workspace">
      <div className="workspace-tabs" role="tablist" aria-label="Workspace panels">
        {(["task", "code", "output"] as WorkspaceTab[]).map(tab => (
          <button
            key={tab}
            className={activeTab === tab ? "is-active" : ""}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => setActiveTab(tab)}
          >
            {tab === "task" ? "Task" : tab === "code" ? "Code" : "Output"}
          </button>
        ))}
      </div>
      <div className="workspace-panels">
        <article className={`workspace-task ${activeTab === "task" ? "is-mobile-active" : ""}`}>
          <span className="mono-label">PRACTICE // 01</span>
          <h2>Build a profile card</h2>
          <p>Use semantic HTML to create a card with a name, role, and short introduction.</p>
          <div className="workspace-callout">
            <span className="mono-label">REQUIREMENTS</span>
            <ul>
              <li>Use one main heading.</li>
              <li>Use a paragraph for the role.</li>
              <li>Keep the card inside a main landmark.</li>
            </ul>
          </div>
          <button className="text-button" type="button" onClick={() => setHintCount(Math.min(3, hintCount + 1))} disabled={hintCount === 3}>
            {hintCount === 0 ? "Reveal a hint" : `Hint ${hintCount}/3 revealed`}
          </button>
          {hintCount > 0 && <p className="workspace-hint">Start with <code>&lt;main&gt;</code>, then place the card heading and supporting text inside it.</p>}
        </article>
        <article className={`workspace-editor ${activeTab === "code" ? "is-mobile-active" : ""}`}>
          <div className="workspace-toolbar">
            <span className="mono-label">HTML</span>
            <button type="button" className="text-button" onClick={() => setCode(starterCode)}>Reset starter code</button>
          </div>
          <label className="sr-only" htmlFor="practice-code">Practice code</label>
          <textarea id="practice-code" spellCheck={false} value={code} onChange={event => setCode(event.target.value)} />
          <div className="workspace-actions">
            <button type="button" className="ui-button ui-button--secondary" onClick={runCode}>Run sample</button>
            <button type="button" className="ui-button ui-button--primary" onClick={submitCode}>Submit solution</button>
          </div>
        </article>
        <article className={`workspace-output ${activeTab === "output" ? "is-mobile-active" : ""}`}>
          <span className="mono-label">TEST RESULTS</span>
          {result === "idle" && <p className="workspace-empty">Run your code to see sample results.</p>}
          {result !== "idle" && <div className="workspace-result"><Check /><div><strong>{result === "submitted" ? "Solution submitted" : "Sample tests passed"}</strong><p>{result === "submitted" ? "Your attempt is ready for review by the learning service." : "3 of 3 visible tests passed in 42ms."}</p></div></div>}
        </article>
      </div>
    </section>
  );
}
