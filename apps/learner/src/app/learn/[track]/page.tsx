import PublicShell from "../../../components/PublicShell";
import LearningPathView from "../../../components/LearningPathView";
import { learningTracks } from "../../../lib/learning-data";
export function generateStaticParams() { return learningTracks.map(track => ({ track: track.slug })); }
export default async function TrackMap({ params }: { params: Promise<{ track: string }> }) { const { track } = await params; const known = learningTracks.find(item => item.slug === track) ?? null; return <PublicShell><LearningPathView trackSlug={track} fallback={known} /></PublicShell>; }
