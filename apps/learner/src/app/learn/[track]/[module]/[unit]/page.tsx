import PublicShell from "../../../../../components/PublicShell";
import LessonView from "../../../../../components/LessonView";
import { CheckQuestion } from "../../../../../components/LearningInteractions";
import CodeWorkspace from "../../../../../components/CodeWorkspace";
import { learningTracks } from "../../../../../lib/learning-data";
import { mockLessonContent } from "../../../../../lib/mock-catalogue";
export function generateStaticParams() { return learningTracks.flatMap(track => track.modules.flatMap(module => module.units.filter(unit => unit.status !== "locked").map(unit => ({ track: track.slug, module: module.slug, unit: unit.slug })))); }
export default async function LessonPage({ params }: { params: Promise<{ track: string; module: string; unit: string }> }) {
  const values = await params;
  const track = learningTracks.find(item => item.slug === values.track) ?? null;
  const module = track?.modules.find(item => item.slug === values.module) ?? null;
  const unit = module?.units.find(item => item.slug === values.unit) ?? null;
  const currentIndex = module ? module.units.findIndex(item => item.slug === values.unit) : -1;
  const previous = module && currentIndex > 0 ? `/learn/${track!.slug}/${module.slug}/${module.units[currentIndex - 1].slug}` : undefined;
  const next = module && currentIndex >= 0 && currentIndex < module.units.length - 1 && module.units[currentIndex + 1].status !== "locked" ? `/learn/${track!.slug}/${module.slug}/${module.units[currentIndex + 1].slug}` : undefined;
  const demoContent = values.track.startsWith("demo-") ? mockLessonContent[values.unit] : undefined;
  const body = unit ? <>
    {demoContent ? <>{demoContent.blocks.map((block, index) => block.type === "code" ? <pre key={index}><code>{block.text}</code></pre> : index === 0 ? <h2 key={index}>{block.text}</h2> : <p key={index}>{block.text}</p>)}</> : <><span className="mono-label">01 // THE IDEA</span><h2>Structure creates momentum.</h2><p>A good interface starts with a clear structure. Before choosing colors or adding effects, decide how the content is organized and what a learner needs to do next.</p><div className="lesson-callout"><span className="mono-label">FIELD NOTE</span><p>Semantic HTML is not extra work. It is the shortest path to a more understandable, resilient product.</p></div><h2>Build the smallest useful version.</h2><p>Start with meaningful headings, landmarks, and controls. Then test the experience without styles. If the flow still makes sense, your foundation is doing its job.</p></>}
    {unit.kind === "Practice" ? <CodeWorkspace unitId={process.env.NEXT_PUBLIC_M01_PRACTICE_UNIT_ID} /> : <CheckQuestion question={demoContent?.checkQuestions[0]} />}
  </> : null;
  return <PublicShell><LessonView trackSlug={values.track} moduleSlug={values.module} unitSlug={values.unit} fallback={unit ? { title: unit.title, kind: unit.kind, minutes: unit.minutes, body, previous, next } : null} /></PublicShell>;
}
