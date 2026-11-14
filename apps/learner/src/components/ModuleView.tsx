"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Lock } from "./Icons";
import { loadTrackPath, readCachedPath, type PathModule, type PathTrack } from "../lib/catalogue";
import type { LearningModule, LearningTrack } from "../lib/learning-data";

type TrackLike = LearningTrack & { levels?: PathTrack["levels"] };

function findModule(track: TrackLike | null, moduleSlug: string): LearningModule | null {
  if (!track) return null;
  return track.modules.find(module => module.slug === moduleSlug) ?? null;
}

export default function ModuleView({
  trackSlug,
  moduleSlug,
  fallback,
  fallbackTrack,
}: {
  trackSlug: string;
  moduleSlug: string;
  fallback: LearningModule | null;
  fallbackTrack: TrackLike | null;
}) {
  const [live, setLive] = useState<PathTrack | null>(() => readCachedPath(trackSlug));
  const [loading, setLoading] = useState(!readCachedPath(trackSlug));

  useEffect(() => {
    if (readCachedPath(trackSlug)) return;
    let active = true;
    loadTrackPath(trackSlug)
      .then(path => {
        if (active && path) setLive(path);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [trackSlug]);

  const track = live ?? fallbackTrack;
  const module = findModule(track, moduleSlug) ?? fallback;

  if (!track || !module) {
    return (
      <main className="learning-page shell" aria-busy={loading}>
        <span className="ui-skeleton" style={{ width: 180, height: 12 }} />
        <span className="ui-skeleton" style={{ width: 380, height: 48, marginTop: 22, display: "block" }} />
        <span className="ui-skeleton" style={{ width: "100%", height: 260, marginTop: 32, display: "block" }} />
      </main>
    );
  }

  const moduleNumber = track.modules.indexOf(module) + 1;
  const levelName = "levelName" in module ? (module as PathModule).levelName : "";

  return (
    <main className="learning-page shell">
      <a className="back-link" href={`/learn/${track.slug}`}>
        <ArrowLeft /> Back to track map
      </a>
      <div className="module-hero">
        <span className="module-index">MODULE {String(moduleNumber).padStart(2, "0")}</span>
        <span className="mono-label">
          {track.code} // {module.units.length} UNITS{levelName ? ` // ${levelName.toUpperCase()}` : ""}
        </span>
        <h1>
          {module.title}
          <br />
          <span>learn by building.</span>
        </h1>
        <p>{module.summary}</p>
      </div>
      <div className="unit-detail-list">
        {module.units.map((unit, index) => {
          const href = unit.status === "locked" ? undefined : `/learn/${track.slug}/${module.slug}/${unit.slug}`;
          const description =
            unit.status === "complete"
              ? "Completed and saved to your progress."
              : unit.status === "current"
                ? "Ready when you are. Pick up where you left off."
                : unit.status === "available"
                  ? "Unlocked and ready to start."
                  : "Complete the previous unit to unlock this lesson.";
          return (
            <a className={`unit-detail unit-${unit.status}`} href={href} key={unit.slug}>
              <span className="unit-index">0{index + 1}</span>
              <div>
                <span className="mono-label">
                  {unit.kind} // {unit.minutes} MIN
                </span>
                <h2>{unit.title}</h2>
                <p>{description}</p>
                {unit.objectives && unit.objectives.length > 0 ? (
                  <span className="objective-tags">
                    {unit.objectives.slice(0, 4).map(code => (
                      <span className="objective-tag" key={code}>
                        {code}
                      </span>
                    ))}
                  </span>
                ) : null}
              </div>
              <span className="unit-state">
                {unit.status === "locked" ? <Lock /> : unit.status === "complete" ? <Check /> : <>OPEN <ArrowRight /></>}
              </span>
            </a>
          );
        })}
      </div>
    </main>
  );
}
