"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "./Icons";

export function DataSaverToggle() {
  const [enabled, setEnabled] = useState(false);
  return <button className={`data-saver ${enabled ? "is-on" : ""}`} onClick={() => setEnabled(!enabled)} aria-pressed={enabled}><span>{enabled ? "ON" : "OFF"}</span> Data saver</button>;
}

export function CheckQuestion() {
  const [selected, setSelected] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const correct = selected === "structure";
  return <section className="lesson-check"><span className="mono-label">CHECK YOUR UNDERSTANDING</span><h2>Which choice gives a page the clearest structure?</h2><div className="check-options">{[["structure", "Use headings and landmarks"], ["style", "Add more visual effects"], ["speed", "Remove all text"]].map(([value, label]) => <label key={value} className={selected === value ? "is-selected" : ""}><input type="radio" name="check" value={value} checked={selected === value} onChange={event => { setSelected(event.target.value); setSubmitted(false); }} />{label}</label>)}</div><button className="ui-button ui-button--primary" disabled={!selected} onClick={() => setSubmitted(true)}>Check answer</button>{submitted && <p className={correct ? "check-feedback is-correct" : "check-feedback is-wrong"}>{correct ? "Correct. Semantic structure helps people and assistive technology navigate." : "Not quite. Revisit the section on semantic structure and try again."}</p>}</section>;
}

export function LessonActions({ previous, next }: { previous?: string; next?: string }) {
  return <div className="lesson-actions"><a className="ui-button ui-button--secondary" href={previous ?? "#"} aria-disabled={!previous}><ArrowLeft /> Previous</a><button className="ui-button ui-button--primary" onClick={() => window.location.href = next ?? "/dashboard"}>{next ? <>Mark complete & continue <ArrowRight /></> : <>Finish lesson <Check /></>}</button></div>;
}
