import PublicShell from "../../../components/PublicShell";

const tracks: Record<string, { name: string; code: string; summary: string; modules: string[] }> = {
  "software-engineering": { name: "Software Engineering", code: "SE", summary: "Build reliable web products from first commit to deployed capstone.", modules: ["Web foundations", "React and TypeScript", "APIs and databases", "Production capstone"] },
  "cloud-devops": { name: "Cloud & DevOps", code: "CD", summary: "Ship and operate resilient services with modern cloud workflows.", modules: ["Linux and networking", "Containers and CI/CD", "Cloud infrastructure", "Operations project"] },
  cybersecurity: { name: "Cybersecurity", code: "CY", summary: "Develop practical defensive skills through guided labs and incident scenarios.", modules: ["Security foundations", "Threat detection", "Web application security", "Blue-team capstone"] },
  "data-analytics": { name: "Data Analytics", code: "DA", summary: "Turn messy datasets into decisions with reproducible analysis.", modules: ["SQL and data modelling", "Python analysis", "Dashboards and storytelling", "Analytics capstone"] },
  "demo-moonberry-workshop": { name: "Demo only: Moonberry Workshop", code: "DEMO", summary: "A fictional catalogue seeded by cohort-backend for local development and UI testing.", modules: ["Demo level: Paper Moon"] },
};

export function generateStaticParams() { return Object.keys(tracks).map(slug => ({ slug })); }

export default async function PathDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const track = tracks[slug] ?? tracks["software-engineering"];
  return <PublicShell><main className="simple-page shell"><span className="mono-label">TRACK // {track.code}</span><h1>{track.name}<br/><span>built for practice.</span></h1><p>{track.summary} Every module pairs concise instruction with a lab, review checkpoint, and portfolio evidence.</p><div className="simple-cards">{track.modules.map((module, index) => <article key={module}><span className="mono-label">MODULE // 0{index + 1}</span><h2>{module}</h2><p>Hands-on work reviewed against a clear technical rubric.</p></article>)}</div><a className="ui-button ui-button--primary" href="/signup">Start placement assessment ↗</a></main></PublicShell>;
}
