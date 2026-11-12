import "./LeadershipCards.css";

const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 19L19 5M8 5h11v11" />
  </svg>
);

const NetworkIcon = () => (
  <svg viewBox="0 0 80 80" aria-hidden="true">
    <circle cx="12" cy="10" r="6" /><circle cx="68" cy="10" r="6" /><circle cx="40" cy="40" r="6" />
    <circle cx="12" cy="70" r="6" /><circle cx="68" cy="70" r="6" />
    <path d="M18 10h44M16 15l19 21M64 15L45 36M16 65l19-21M64 65L45 44M12 16v48M68 16v48" />
  </svg>
);

const DiamondIcon = () => (
  <svg viewBox="0 0 80 80" aria-hidden="true">
    <circle cx="40" cy="8" r="6" /><circle cx="8" cy="40" r="6" />
    <circle cx="72" cy="40" r="6" /><circle cx="40" cy="72" r="6" />
    <path d="M36 13Q38 38 13 38M44 13Q42 38 67 38M13 42Q38 42 36 67M67 42Q42 42 44 67" />
  </svg>
);

const TriangleIcon = () => (
  <svg viewBox="0 0 80 80" aria-hidden="true">
    <circle cx="40" cy="8" r="6" /><circle cx="8" cy="70" r="6" />
    <circle cx="72" cy="70" r="6" /><circle cx="40" cy="48" r="6" />
    <path d="M36 13Q8 34 8 64M44 13Q72 34 72 64M14 70h52M40 14v28M35 52L12 66M45 52l23 14" />
  </svg>
);

const CARDS = [
  {
    id: "web",
    title: "Build for the web",
    description: "Learn to design and build digital experiences people love to use.",
    variant: "c1",
    arrow: "bottom",
    glow: "g1",
    icon: <NetworkIcon />,
  },
  {
    id: "data",
    title: "Think with data",
    description: "Turn messy questions into clear insights, decisions, and action.",
    variant: "c2",
    arrow: "top",
    iconFirst: true,
    icon: <DiamondIcon />,
  },
  {
    id: "leadership",
    title: "Lead what’s next",
    description: "Build the confidence and skills to make meaningful things happen.",
    variant: "c3",
    arrow: "bottom",
    glow: "g3",
    icon: <TriangleIcon />,
  },
];

function LeadershipCard({ title, description, icon, variant, arrow, glow, iconFirst }) {
  return (
    <div className="lc-card-wrap">
      <article className={`lc-card lc-${variant}`}>
        {iconFirst ? (
          <>
            {icon}
            <div className="lc-text">
              <h2>{title}</h2>
              <p>{description}</p>
            </div>
          </>
        ) : (
          <>
            <h2>{title}</h2>
            <p>{description}</p>
            {icon}
          </>
        )}
      </article>
      <a
        className={`lc-btn lc-${arrow}${glow ? ` lc-${glow}` : ""}`}
        href={`/paths/${title.toLowerCase().replaceAll(" ", "-")}`}
        aria-label={`Open ${title}`}
      >
        <Arrow />
      </a>
    </div>
  );
}

export default function LeadershipCards() {
  return (
    <div className="lc-root">
      <div className="lc-cards">
        {CARDS.map((card) => <LeadershipCard key={card.id} {...card} />)}
      </div>
    </div>
  );
}
