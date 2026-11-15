"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "./Icons";
import { usePreferences } from "./PreferencesProvider";

export function DataSaverToggle() {
  const { dataSaver, setDataSaver } = usePreferences();
  return (
    <button className={`data-saver ${dataSaver ? "is-on" : ""}`} onClick={() => setDataSaver(!dataSaver)} aria-pressed={dataSaver}>
      <span>{dataSaver ? "ON" : "OFF"}</span> Data saver
    </button>
  );
}

export function CheckQuestion({ question }: { question?: { prompt: string; options: string[] } } = {}) {
  const [selected, setSelected] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const correct = selected === "structure";
  const options = question?.options ?? ["Use headings and landmarks", "Add more visual effects", "Remove all text"];
  const correctValue = question ? question.options[0] : "Use headings and landmarks";
  const isCorrect = selected === correctValue;
  return <section className="lesson-check"><span className="mono-label">CHECK YOUR UNDERSTANDING</span><h2>{question?.prompt ?? "Which choice gives a page the clearest structure?"}</h2><div className="check-options">{options.map(label => <label key={label} className={selected === label ? "is-selected" : ""}><input type="radio" name="check" value={label} checked={selected === label} onChange={event => { setSelected(event.target.value); setSubmitted(false); }} />{label}</label>)}</div><button className="ui-button ui-button--primary" disabled={!selected} onClick={() => setSubmitted(true)}>Check answer</button>{submitted && <p className={isCorrect ? "check-feedback is-correct" : "check-feedback is-wrong"}>{isCorrect ? "Correct. Keep going." : "Not quite. Revisit the lesson and try again."}</p>}</section>;
}

export function LessonActions({ previous, next }: { previous?: string; next?: string }) {
  return <div className="lesson-actions"><a className="ui-button ui-button--secondary" href={previous ?? "#"} aria-disabled={!previous}><ArrowLeft /> Previous</a><button className="ui-button ui-button--primary" onClick={() => window.location.href = next ?? "/dashboard"}>{next ? <>Mark complete & continue <ArrowRight /></> : <>Finish lesson <Check /></>}</button></div>;
}
