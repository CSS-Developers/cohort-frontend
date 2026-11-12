type StudentAtDeskIllustrationProps = { studioGlow?: boolean };

export default function StudentAtDeskIllustration({ studioGlow = false }: StudentAtDeskIllustrationProps) {
  return (
    <svg
      viewBox="0 0 900 540"
      className="w-full h-auto select-none pointer-events-none drop-shadow-[0_18px_35px_rgba(15,23,42,0.08)]"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* Subtle Screen Glow Cast onto Student when Studio Lighting is enabled */}
        <radialGradient id="screenAmbientLight" cx="50%" cy="45%" r="45%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity={studioGlow ? '0.22' : '0.04'} />
          <stop offset="60%" stopColor="#818cf8" stopOpacity={studioGlow ? '0.08' : '0.01'} />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>

        {/* Skin Tone Gradients */}
        <linearGradient id="skinFace" x1="450" y1="85" x2="450" y2="230" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6F442B" />
          <stop offset="65%" stopColor="#5C3621" />
          <stop offset="100%" stopColor="#4A2918" />
        </linearGradient>
        <linearGradient id="skinNeck" x1="450" y1="205" x2="450" y2="265" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#422414" />
          <stop offset="100%" stopColor="#5C3621" />
        </linearGradient>
        <linearGradient id="skinHand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#683F28" />
          <stop offset="100%" stopColor="#4E2D1B" />
        </linearGradient>

        {/* Hoodie Fabric Gradients */}
        <linearGradient id="hoodieMain" x1="450" y1="230" x2="450" y2="465" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="45%" stopColor="#334155" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id="hoodieHood" x1="450" y1="210" x2="450" y2="290" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>

        {/* Wooden Desk Surface */}
        <linearGradient id="deskTop" x1="450" y1="455" x2="450" y2="482" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D4A373" />
          <stop offset="100%" stopColor="#BC8A5F" />
        </linearGradient>
        <linearGradient id="deskFront" x1="450" y1="482" x2="450" y2="520" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9C6644" />
          <stop offset="100%" stopColor="#7F5539" />
        </linearGradient>

        {/* Glasses Lens Reflection */}
        <linearGradient id="lensReflect" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.45" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.25" />
        </linearGradient>
      </defs>

      {/* Studio Floor/Desk Contact Shadow */}
      <ellipse cx="450" cy="518" rx="410" ry="12" fill="#0F172A" fillOpacity="0.08" />

      {/* Subtle Ambient Glow Backdrop Behind Student */}
      <circle cx="450" cy="270" r="240" fill="url(#screenAmbientLight)" />

      {/* ================= ergonomic chair back ================= */}
      <path
        d="M342 185C342 152 368 134 402 134H498C532 134 558 152 558 185L568 415H332L342 185Z"
        fill="#1E293B"
      />
      <path
        d="M356 190C356 164 376 148 404 148H496C524 148 544 164 544 190L552 410H348L356 190Z"
        fill="#0F172A"
      />
      {/* Chair Stitching Accent */}
      <path
        d="M372 162V390M528 162V390"
        stroke="#334155"
        strokeWidth="2"
        strokeDasharray="6 6"
      />

      {/* ================= TORSO & HOODIE ================= */}
      {/* Outer Shoulders & Sleeves */}
      <path
        d="M275 456C278 365 305 288 368 258C392 247 418 242 450 242C482 242 508 247 532 258C595 288 622 365 625 456H275Z"
        fill="url(#hoodieMain)"
      />
      {/* Left Sleeve Fold */}
      <path
        d="M275 456C278 378 298 312 342 276L354 365L336 456H275Z"
        fill="#283548"
      />
      {/* Right Sleeve Fold */}
      <path
        d="M625 456C622 378 602 312 558 276L546 365L564 456H625Z"
        fill="#283548"
      />
      {/* Hoodie Kangaroo Pocket Seam */}
      <path
        d="M376 388H524L538 455H362L376 388Z"
        fill="#273449"
        stroke="#1E293B"
        strokeWidth="2"
      />
      {/* Center Hoodie Seam */}
      <line x1="450" y1="286" x2="450" y2="455" stroke="#1E293B" strokeWidth="2" />

      {/* Hoodie Collar / Hood Bunching */}
      <path
        d="M374 246C384 226 414 218 450 218C486 218 516 226 526 246C534 263 512 288 450 288C388 288 366 263 374 246Z"
        fill="url(#hoodieHood)"
      />
      {/* Inner Collar Fold */}
      <path
        d="M394 245C408 234 428 231 450 231C472 231 492 234 506 245C494 268 472 278 450 278C428 278 406 268 394 245Z"
        fill="#334155"
      />
      {/* Hoodie Drawstrings */}
      <path
        d="M424 274C422 302 420 326 422 346"
        stroke="#CBD5E1"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <rect x="419.5" y="343" width="5" height="10" rx="2" fill="#94A3B8" />
      <path
        d="M476 274C478 302 480 326 478 346"
        stroke="#CBD5E1"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <rect x="475.5" y="343" width="5" height="10" rx="2" fill="#94A3B8" />

      {/* ================= NECK & HEAD ================= */}
      {/* Neck */}
      <path d="M423 198H477V248C477 262 423 262 423 248V198Z" fill="url(#skinNeck)" />
      {/* Chin Shadow on Neck */}
      <ellipse cx="450" cy="214" rx="26" ry="12" fill="#321A0E" fillOpacity="0.65" />

      {/* Ears */}
      <path
        d="M389 144C381 144 377 154 379 167C381 179 387 185 393 184"
        fill="#58331F"
        stroke="#3F2213"
        strokeWidth="1.5"
      />
      <path
        d="M511 144C519 144 523 154 521 167C519 179 513 185 507 184"
        fill="#58331F"
        stroke="#3F2213"
        strokeWidth="1.5"
      />

      {/* Head Base Shape */}
      <path
        d="M391 128C391 92 416 74 450 74C484 74 509 92 509 128V162C509 194 483 216 450 216C417 216 391 194 391 162V128Z"
        fill="url(#skinFace)"
      />

      {/* Clean Tapered Short Hair (No dreads/rasta) */}
      <path
        d="M389 134C388 112 394 86 412 75C425 67 438 65 450 65C462 65 475 67 488 75C506 86 512 112 511 134C509 118 505 104 497 98C485 91 468 90 450 90C432 90 415 91 403 98C395 104 391 118 389 134Z"
        fill="#18181B"
      />
      {/* Crisp Hairline & Fade Texture */}
      <path
        d="M401 98C416 91 434 90 450 90C466 90 484 91 499 98"
        stroke="#09090B"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Sideburns */}
      <path d="M391 124V146" stroke="#18181B" strokeWidth="4" strokeLinecap="round" />
      <path d="M509 124V146" stroke="#18181B" strokeWidth="4" strokeLinecap="round" />

      {/* Eyebrows */}
      <path
        d="M406 131C414 127 427 127 436 131"
        stroke="#18181B"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M464 131C473 127 486 127 494 131"
        stroke="#18181B"
        strokeWidth="4.2"
        strokeLinecap="round"
      />

      {/* Eyes (Focused straight ahead) */}
      {/* Left Eye */}
      <ellipse cx="422" cy="145" rx="10" ry="6.5" fill="#F8FAFC" />
      <circle cx="422" cy="145" r="4.8" fill="#27170E" />
      <circle cx="422" cy="145" r="2.2" fill="#09090B" />
      <circle cx="423.6" cy="143.4" r="1.4" fill="#FFFFFF" />
      <path d="M411 144C415 138.5 429 138.5 433 144" stroke="#2B170C" strokeWidth="2" strokeLinecap="round" />

      {/* Right Eye */}
      <ellipse cx="478" cy="145" rx="10" ry="6.5" fill="#F8FAFC" />
      <circle cx="478" cy="145" r="4.8" fill="#27170E" />
      <circle cx="478" cy="145" r="2.2" fill="#09090B" />
      <circle cx="479.6" cy="143.4" r="1.4" fill="#FFFFFF" />
      <path d="M467 144C471 138.5 485 138.5 489 144" stroke="#2B170C" strokeWidth="2" strokeLinecap="round" />

      {/* Nose */}
      <path
        d="M450 142V166C450 169 445 171 441 169"
        stroke="#3E2112"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M438 168C442 172 458 172 462 168"
        stroke="#3E2112"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Nose Bridge Highlight */}
      <line x1="450" y1="145" x2="450" y2="162" stroke="#85563B" strokeWidth="2" strokeLinecap="round" />

      {/* Mouth & Subtle Confident Smile */}
      <path
        d="M434 186C441 183 446 184 450 185C454 184 459 183 466 186"
        stroke="#361B0E"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M433 187C441 191 459 191 467 187"
        stroke="#2B1409"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M438 192C444 195 456 195 462 192"
        stroke="#7D4E35"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* ================= STYLISH EYEGLASSES ================= */}
      <g>
        {/* Left Lens Fill */}
        <rect
          x="400"
          y="133"
          width="42"
          height="26"
          rx="7"
          fill="url(#lensReflect)"
          stroke="#0F172A"
          strokeWidth="3.5"
        />
        {/* Right Lens Fill */}
        <rect
          x="458"
          y="133"
          width="42"
          height="26"
          rx="7"
          fill="url(#lensReflect)"
          stroke="#0F172A"
          strokeWidth="3.5"
        />
        {/* Nose Bridge */}
        <path d="M442 142C446 139.5 454 139.5 458 142" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
        {/* Temple Arms */}
        <line x1="391" y1="141" x2="400" y2="142" stroke="#0F172A" strokeWidth="3.5" />
        <line x1="500" y1="142" x2="509" y2="141" stroke="#0F172A" strokeWidth="3.5" />
        {/* Subtle Specular Glint on Lenses */}
        <line x1="406" y1="138" x2="414" y2="153" stroke="#FFFFFF" strokeWidth="1.5" strokeOpacity="0.55" strokeLinecap="round" />
        <line x1="464" y1="138" x2="472" y2="153" stroke="#FFFFFF" strokeWidth="1.5" strokeOpacity="0.55" strokeLinecap="round" />
      </g>

      {/* ================= WOODEN DESK & PERIPHERALS ================= */}
      {/* Desk Surface Top */}
      <rect x="65" y="454" width="770" height="26" rx="4" fill="url(#deskTop)" />
      {/* Desk Front Edge */}
      <path d="M72 480H828V506C828 510 825 513 821 513H79C75 513 72 510 72 506V480Z" fill="url(#deskFront)" />
      {/* Desk Wood Grain Highlights */}
      <line x1="95" y1="463" x2="260" y2="463" stroke="#E6CCB2" strokeWidth="1.5" strokeOpacity="0.45" />
      <line x1="620" y1="469" x2="800" y2="469" stroke="#E6CCB2" strokeWidth="1.5" strokeOpacity="0.45" />

      {/* Large Dark Desk Mat */}
      <rect x="235" y="451" width="430" height="18" rx="6" fill="#1E293B" />
      <rect x="235" y="451" width="430" height="4" rx="2" fill="#334155" />

      {/* Left Item: Spiral / Hardcover Notebook & Pen */}
      <g transform="translate(132, 444)">
        <rect x="0" y="6" width="88" height="12" rx="2" fill="#0F172A" />
        <rect x="2" y="4" width="84" height="4" rx="1" fill="#F8FAFC" />
        <rect x="0" y="0" width="88" height="5" rx="2" fill="#334155" />
        {/* Silver Pen resting on Notebook */}
        <rect x="14" y="-3" width="54" height="3" rx="1.5" fill="#94A3B8" />
      </g>

      {/* Center Item: Custom 75% Mechanical Keyboard */}
      <g transform="translate(362, 441)">
        {/* Aluminum Case */}
        <rect x="0" y="5" width="176" height="14" rx="4" fill="#334155" />
        <rect x="2" y="3" width="172" height="5" rx="2" fill="#475569" />
        {/* Keycaps Row */}
        <g fill="#E2E8F0">
          <rect x="8" y="0" width="12" height="4" rx="1" />
          <rect x="22" y="0" width="10" height="4" rx="1" />
          <rect x="34" y="0" width="10" height="4" rx="1" />
          <rect x="46" y="0" width="10" height="4" rx="1" />
          <rect x="58" y="0" width="46" height="4" rx="1" />
          <rect x="106" y="0" width="10" height="4" rx="1" />
          <rect x="118" y="0" width="10" height="4" rx="1" />
          <rect x="130" y="0" width="10" height="4" rx="1" />
          <rect x="142" y="0" width="10" height="4" rx="1" />
        </g>
        {/* Accent Orange Esc & Enter Keys */}
        <rect x="155" y="0" width="13" height="4" rx="1" fill="#F97316" />
      </g>

      {/* Wireless Ergonomic Mouse (Left/Right side of keyboard) */}
      <g transform="translate(292, 442)">
        <path d="M0 14C0 5 8 0 18 0C28 0 36 5 36 14V16H0V14Z" fill="#0F172A" />
        <rect x="16" y="2" width="4" height="6" rx="2" fill="#38BDF8" />
      </g>

      {/* Right Item: Matte Ceramic Coffee Mug */}
      <g transform="translate(696, 412)">
        {/* Handle */}
        <path
          d="M36 10H44C49 10 52 14 52 20V28C52 34 49 38 44 38H36"
          stroke="#475569"
          strokeWidth="5"
          strokeLinecap="round"
        />
        {/* Mug Body */}
        <rect x="0" y="0" width="38" height="46" rx="5" fill="#64748B" />
        <rect x="0" y="0" width="12" height="46" rx="5" fill="#94A3B8" fillOpacity="0.3" />
        {/* Subtle Steam Wisp */}
        <path
          d="M14 -6C14 -12 20 -14 18 -20"
          stroke="#CBD5E1"
          strokeWidth="2"
          strokeLinecap="round"
          strokeOpacity="0.7"
        />
        <path
          d="M24 -4C24 -10 29 -12 27 -18"
          stroke="#CBD5E1"
          strokeWidth="2"
          strokeLinecap="round"
          strokeOpacity="0.5"
        />
      </g>

      {/* ================= HANDS RESTING ON MOUSE & KEYBOARD ================= */}
      {/* Student's Right Hand on Mouse */}
      <g transform="translate(287, 434)">
        <path
          d="M4 18C4 10 10 5 21 5C32 5 39 10 39 18L36 24H7L4 18Z"
          fill="url(#skinHand)"
        />
        <line x1="15" y1="6" x2="15" y2="17" stroke="#3B1E10" strokeWidth="1.5" />
        <line x1="25" y1="6" x2="25" y2="17" stroke="#3B1E10" strokeWidth="1.5" />
      </g>

      {/* Student's Left Hand on Keyboard */}
      <g transform="translate(492, 432)">
        <path
          d="M2 16C4 8 12 4 24 4C36 4 44 9 46 17L42 23H6L2 16Z"
          fill="url(#skinHand)"
        />
        <line x1="14" y1="5" x2="13" y2="16" stroke="#3B1E10" strokeWidth="1.5" />
        <line x1="24" y1="4" x2="24" y2="16" stroke="#3B1E10" strokeWidth="1.5" />
        <line x1="34" y1="5" x2="35" y2="16" stroke="#3B1E10" strokeWidth="1.5" />
      </g>
    </svg>
  );
}
