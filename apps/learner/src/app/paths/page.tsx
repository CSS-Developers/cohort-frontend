import { ArrowUpRight } from "../../../../../packages/ui/src/components";
import { PublicPage, PublicShell } from "../../components/PublicShell";

const paths = [{ slug: "build-for-the-web", title: "Build for the web", text: "Learn to design and build digital experiences people love to use.", tag: "Frontend" }, { slug: "think-with-data", title: "Think with data", text: "Turn messy questions into clear insights, decisions, and action.", tag: "Data" }, { slug: "lead-whats-next", title: "Lead what’s next", text: "Build the confidence and skills to make meaningful things happen.", tag: "Leadership" }];

export default function PathsPage() {
  return <PublicShell active="paths"><PublicPage eyebrow="Choose your direction" title={<>Find a path<br /><em>forward.</em></>} intro="Start where you are. Build practical skills through focused lessons, meaningful practice, and projects you can be proud of."><section className="catalogue-grid shell">{paths.map((path, index) => <a className={`catalogue-card catalogue-card-${index + 1}`} href={`/paths/${path.slug}`} key={path.slug}><span className="eyebrow">{path.tag}</span><h2>{path.title}</h2><p>{path.text}</p><span className="catalogue-arrow"><ArrowUpRight /></span></a>)}</section></PublicPage></PublicShell>;
}
