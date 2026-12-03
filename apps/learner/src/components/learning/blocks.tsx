"use client";
import * as React from "react";
import { PlayCircle } from "lucide-react";
import { Button, Callout, CodeBlock, useT } from "@cohort/ui";
import type { Block } from "@cohort/api-client";

/** Stable anchor id for a lesson heading, shared with the "On this page" list. */
export const headingId = (text: string) => "h-" + text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Inline formatting: **bold** and `code`. Content is rendered as React nodes, never raw HTML (§9.1). */
export function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") ? (
          <strong key={i}>{p.slice(2, -2)}</strong>
        ) : p.startsWith("`") && p.endsWith("`") ? (
          <code key={i}>{p.slice(1, -1)}</code>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        ),
      )}
    </>
  );
}

function TextBlock({ text }: { text: string }) {
  const lines = text.split("\n");
  if (lines.every((l) => /^\d+\.\s/.test(l)))
    return (
      <ol>
        {lines.map((l, i) => (
          <li key={i}>
            <Inline text={l.replace(/^\d+\.\s/, "")} />
          </li>
        ))}
      </ol>
    );
  if (lines.every((l) => /^[-*]\s/.test(l)))
    return (
      <ul>
        {lines.map((l, i) => (
          <li key={i}>
            <Inline text={l.replace(/^[-*]\s/, "")} />
          </li>
        ))}
      </ul>
    );
  return (
    <>
      {lines.filter(Boolean).map((l, i) => (
        <p key={i}>
          <Inline text={l} />
        </p>
      ))}
    </>
  );
}

function VideoBlock({ block }: { block: Extract<Block, { type: "video" }> }) {
  const t = useT();
  const [load, setLoad] = React.useState(false);
  return (
    <figure className="my-4 flex flex-col gap-2 rounded-card bg-surface-raised p-3 shadow-card">
      <figcaption className="text-small font-medium">{t("lesson.videoTitle", { n: block.minutes, mb: block.size_mb })}</figcaption>
      {block.src ? (
        load ? (
          // Never autoplays; 360p source preferred on slow connections (§21.3).
          <video controls preload="none" className="w-full rounded-input" src={block.src}>
            {block.captions && <track kind="captions" src={block.captions} srcLang="en" label="English" default />}
          </video>
        ) : (
          <div data-thumbnail>
            <Button variant="secondary" icon={<PlayCircle className="h-4 w-4" aria-hidden />} onClick={() => setLoad(true)}>
              {t("lesson.videoPlay")}
            </Button>
          </div>
        )
      ) : (
        <p className="text-small text-fg-muted">{t("lesson.videoUnavailable")}</p>
      )}
      <details open={!block.src}>
        <summary className="min-h-touch cursor-pointer py-2 text-small font-medium">{t("lesson.transcript")}</summary>
        <p className="text-small text-fg-muted">{block.transcript}</p>
      </details>
    </figure>
  );
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="prose-lesson">
      {blocks.map((b, i) => {
        switch (b.type) {
          case "heading":
            return b.level === 2 ? <h2 key={i} id={headingId(b.text)} className="scroll-mt-24">{b.text}</h2> : <h3 key={i} id={headingId(b.text)} className="scroll-mt-24">{b.text}</h3>;
          case "text":
            return <TextBlock key={i} text={b.text} />;
          case "code":
            return <CodeBlock key={i} code={b.code} language={b.language} />;
          case "callout":
            return (
              <Callout key={i} kind={b.kind} title={b.title}>
                <Inline text={b.text} />
              </Callout>
            );
          case "image":
            return (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={b.src} alt={b.alt} width={b.width} height={b.height} loading="lazy" decoding="async" className="my-4 h-auto max-w-full rounded-card" />
            );
          case "diagram":
            return (
              // Rendered as an image so diagram markup can never run scripts.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                data-essential
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(b.svg)}`}
                alt={b.alt}
                className="my-4 w-full rounded-card bg-white p-3"
              />
            );
          case "video":
            return <VideoBlock key={i} block={b} />;
          default:
            return null;
        }
      })}
    </div>
  );
}
