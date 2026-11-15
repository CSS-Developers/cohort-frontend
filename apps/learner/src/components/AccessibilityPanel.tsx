"use client";

import { usePreferences, type TextSize } from "./PreferencesProvider";
import InstallApp from "./InstallApp";
import { AlertTriangle, Check, Clock } from "./Icons";

const textSizes: Array<{ value: TextSize; label: string; note: string }> = [
  { value: "default", label: "Default", note: "100%" },
  { value: "large", label: "Large", note: "150%" },
  { value: "larger", label: "Largest", note: "200%" },
];

const keyboardFacts = [
  "Every control is reachable with Tab, in reading order.",
  "The editor keeps Tab for indentation. Press Escape, then Tab, to leave it.",
  "Focus is always visible, and there are no keyboard traps.",
  "Videos are never autoplayed and every one has a transcript.",
];

export default function AccessibilityPanel() {
  const { dataSaver, setDataSaver, textSize, setTextSize, animations, setAnimations, reducedMotion } =
    usePreferences();

  return (
    <div className="a11y-panel">
      <div className="settings-choice">
        <div>
          <strong id="text-size-label">Text size</strong>
          <small>
            Scales the whole interface up to 200% without breaking the layout. Your browser zoom
            still works on top of this.
          </small>
        </div>
        <div className="segmented-control" role="group" aria-labelledby="text-size-label">
          {textSizes.map(option => (
            <button
              key={option.value}
              className={textSize === option.value ? "is-selected" : ""}
              aria-pressed={textSize === option.value}
              onClick={() => setTextSize(option.value)}
              title={option.note}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="settings-choice">
        <div>
          <strong id="data-saver-label">Data saver</strong>
          <small>
            Videos wait for a tap before they load, and estimates are shown first. Nothing is
            silently downloaded over mobile data.
          </small>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={dataSaver}
          aria-labelledby="data-saver-label"
          className={`switch ${dataSaver ? "is-on" : ""}`}
          onClick={() => setDataSaver(!dataSaver)}
        >
          <span aria-hidden="true" />
          <em>{dataSaver ? "On" : "Off"}</em>
        </button>
      </div>

      <div className="settings-choice">
        <div>
          <strong id="motion-label">Animations</strong>
          <small>
            {reducedMotion
              ? "Your device asks for reduced motion, so animation is already held back regardless of this switch."
              : "Turn this off to remove transitions and movement across the app."}
          </small>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={animations && !reducedMotion}
          aria-labelledby="motion-label"
          className={`switch ${animations && !reducedMotion ? "is-on" : ""}`}
          onClick={() => setAnimations(!animations)}
          disabled={reducedMotion}
        >
          <span aria-hidden="true" />
          <em>{reducedMotion ? "Reduced" : animations ? "On" : "Off"}</em>
        </button>
      </div>

      {dataSaver ? (
        <p className="account-note is-warning">
          <AlertTriangle /> Data saver is on. Videos show an estimate and load only when you ask.
        </p>
      ) : null}

      <div className="settings-subsection">
        <span className="mono-label">INSTALL</span>
        <h3>Use it like an app</h3>
        <InstallApp />
      </div>

      <div className="settings-subsection">
        <span className="mono-label">KEYBOARD AND SCREEN READERS</span>
        <h3>Built to WCAG 2.2 AA</h3>
        <ul className="a11y-facts">
          {keyboardFacts.map(fact => (
            <li key={fact}>
              <Check /> {fact}
            </li>
          ))}
          <li>
            <Clock /> Contrast is checked on every text colour pair, at 4.5:1 for body copy.
          </li>
        </ul>
        <p className="account-note">
          <Check /> Charts and diagrams carry a text alternative, and the practice workspace labels
          every quick key for a screen reader.
        </p>
      </div>
    </div>
  );
}
