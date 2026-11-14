import PublicShell from "../../../../components/PublicShell";
import ModuleView from "../../../../components/ModuleView";
import { learningTracks } from "../../../../lib/learning-data";
export function generateStaticParams() { return learningTracks.flatMap(track => track.modules.map(module => ({ track: track.slug, module: module.slug }))); }
export default async function ModulePage({ params }: { params: Promise<{ track: string; module: string }> }) { const values = await params; const track = learningTracks.find(item => item.slug === values.track) ?? null; const module = track?.modules.find(item => item.slug === values.module) ?? null; return <PublicShell><ModuleView trackSlug={values.track} moduleSlug={values.module} fallback={module} fallbackTrack={track} /></PublicShell>; }
