import type { KobiPose } from "../lib/kobi";
import { kobiPoseLabels } from "../lib/kobi";

type KobiProps = {
  pose?: KobiPose;
  size?: number;
  decorative?: boolean;
  alt?: string;
  className?: string;
};

export default function Kobi({
  pose = "hello",
  size = 64,
  decorative = true,
  alt,
  className = "",
}: KobiProps) {
  const label = alt ?? kobiPoseLabels[pose];

  return (
    <svg
      className={`kobi is-${pose} ${className}`.trim()}
      viewBox="0 0 96 96"
      width={size}
      height={size}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : label}
      focusable="false"
    >
      {!decorative ? <title>{label}</title> : null}

      {/* tail */}
      <path
        d="M29 66 13 58l5 9-9 2 18 8z"
        fill="#C9902F"
        stroke="#33241A"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* body */}
      <ellipse
        cx="48"
        cy="60"
        rx="27"
        ry="24"
        fill="#F2B94B"
        stroke="#33241A"
        strokeWidth="2.4"
      />

      {/* head */}
      <circle
        cx="62"
        cy="38"
        r="19"
        fill="#F2B94B"
        stroke="#33241A"
        strokeWidth="2.4"
      />

      {/* crest */}
      <path
        d="M54 21q2-8 6-3 2-7 6-1 4-4 5 4"
        fill="none"
        stroke="#33241A"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* face mask */}
      <ellipse cx="70" cy="40" rx="10" ry="10" fill="#33241A" />

      {/* beak */}
      <path
        d="M79 43l12 4-12 6z"
        fill="#C9653A"
        stroke="#33241A"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* eye */}
      {pose === "resting" ? (
        <path
          d="M71 38q4 4 8 0"
          fill="none"
          stroke="#FFF6E3"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      ) : (
        <>
          <circle cx="73" cy="37" r="3.4" fill="#FFF6E3" />
          <circle cx="74" cy="37" r="1.7" fill="#33241A" />
        </>
      )}

      {/* wing */}
      {pose === "hello" || pose === "well-done" ? (
        <path
          d="M45 61q-17-12-10-31 12 7 14 24z"
          fill="#D99A2B"
          stroke="#33241A"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      ) : (
        <ellipse
          cx="44"
          cy="62"
          rx="13"
          ry="15"
          fill="#D99A2B"
          stroke="#33241A"
          strokeWidth="2.4"
          transform="rotate(-12 44 62)"
        />
      )}

      {/* belly */}
      <path d="M38 68q10 7 20 0" fill="none" stroke="#D99A2B" strokeWidth="2.2" strokeLinecap="round" />

      {/* feet */}
      <path
        d="M42 82v7m-4 0h8M55 82v7m-4 0h8"
        fill="none"
        stroke="#33241A"
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {pose === "hello" ? (
        <>
          <path
            d="M30 25q-3-5 0-10M25 31q-6-2-9-7"
            fill="none"
            stroke="#C9902F"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="21" cy="16" r="2.2" fill="#08A7B5" />
        </>
      ) : null}

      {pose === "well-done" ? (
        <>
          <path
            d="M67 60q17-10 13-29-12 8-15 24z"
            fill="#D99A2B"
            stroke="#33241A"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect x="16" y="30" width="6" height="3" rx="1" fill="#08A7B5" transform="rotate(-24 19 31)" />
          <circle cx="31" cy="15" r="2.6" fill="#E66C64" />
          <rect x="76" y="14" width="6" height="3" rx="1" fill="#8171CF" transform="rotate(18 79 15)" />
          <circle cx="87" cy="29" r="2.4" fill="#08A7B5" />
        </>
      ) : null}

      {pose === "hint" ? (
        <>
          <circle cx="20" cy="20" r="8" fill="#FFF6E3" stroke="#33241A" strokeWidth="2.4" />
          <path d="M20 28v4" stroke="#33241A" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M17 22l3 4 3-4" fill="none" stroke="#C9902F" strokeWidth="2" strokeLinecap="round" />
          <path d="M9 12l-4-3M31 12l4-3M20 6V2" stroke="#C9902F" strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : null}

      {pose === "nest-complete" ? (
        <>
          <path
            d="M18 77q30 17 58 0-4 13-29 13T18 77z"
            fill="#8A5A33"
            stroke="#33241A"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M24 82q24 10 46 0M28 87q20 6 38 0"
            fill="none"
            stroke="#B98252"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      ) : null}

      {pose === "concerned" ? (
        <>
          <path d="M68 31l9-3" stroke="#33241A" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M84 57q4 4 4 8" fill="none" stroke="#08A7B5" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="88" cy="70" r="2" fill="#08A7B5" />
        </>
      ) : null}

      {pose === "resting" ? (
        <path
          d="M79 26l6 0-5 6 6 0M88 16l4 0-4 4 4 0"
          fill="none"
          stroke="#6B7C86"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}

      {pose === "focused" ? (
        <>
          <circle cx="73" cy="38" r="7" fill="none" stroke="#33241A" strokeWidth="2.4" />
          <path d="M80 39h5" stroke="#33241A" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M70 33l3-2" stroke="#FFF6E3" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : null}
    </svg>
  );
}
