import { isApiBaseConfigured, getAccessToken } from "./api";
import type { LearningModule, LearningTrack, Unit } from "./learning-data";

type ListEnvelope<T> = { next: string | null; previous: string | null; results: T[] };

export type ApiLevel = { id: string; track_id: string; order: number; name: string; duration_weeks: number };
export type ApiTrack = {
  id: string;
  slug: string;
  name: string;
  flagship_exam_code: string;
  levels?: ApiLevel[];
};
export type ApiModule = { id: string; level_id: string; order: number; week_number: number; title: string };
export type ApiUnitSummary = {
  id: string;
  module_id: string;
  order: number;
  type: string;
  title: string;
  locked: boolean;
  objective_codes: string[];
};
export type ApiOutline = { level: ApiLevel; modules: ApiModule[]; units: ApiUnitSummary[] };
export type ApiEnrollment = {
  id: string;
  track_id: string;
  cohort_id: string | null;
  started_at: string;
  status: string;
};

export type EnrollmentChoice = ApiEnrollment & { track_name: string; track_slug: string };

export async function loadEnrollmentChoices(): Promise<EnrollmentChoice[]> {
  const [tracks, enrollments] = await Promise.all([
    get<ListEnvelope<ApiTrack>>("/tracks?limit=100"),
    get<ListEnvelope<ApiEnrollment>>("/me/enrollments?limit=100"),
  ]);
  return enrollments.results
    .filter(enrollment => enrollment.status === "active" || enrollment.status === "paused")
    .map(enrollment => {
      const track = tracks.results.find(item => item.id === enrollment.track_id);
      return {
        ...enrollment,
        track_name: track?.name ?? "Track",
        track_slug: track?.slug ?? "",
      };
    })
    .sort((a, b) => (a.started_at < b.started_at ? 1 : -1));
}

export type EnrolledUnit = {
  unit: ApiUnitSummary;
  track: { id: string; slug: string; name: string };
  module: ApiModule;
  level: ApiLevel;
  enrollmentId: string;
};

export async function loadEnrolledUnits(type: string): Promise<EnrolledUnit[]> {
  const [tracks, enrollments] = await Promise.all([
    get<ListEnvelope<ApiTrack>>("/tracks?limit=100"),
    get<ListEnvelope<ApiEnrollment>>("/me/enrollments?limit=100"),
  ]);

  const enrolled = enrollments.results.filter(
    enrollment => enrollment.status === "active" || enrollment.status === "paused",
  );
  const found: EnrolledUnit[] = [];

  for (const enrollment of enrolled) {
    const summary = tracks.results.find(track => track.id === enrollment.track_id);
    if (!summary) continue;
    const track = await get<ApiTrack>(`/tracks/${encodeURIComponent(summary.slug)}`).catch(
      () => null,
    );
    if (!track) continue;
    const levels = [...(track.levels ?? [])].sort((a, b) => a.order - b.order);
    const outlines = await Promise.all(
      levels.map(level =>
        get<ApiOutline>(`/levels/${level.id}/outline`)
          .then(outline => ({ level, outline }))
          .catch(() => null),
      ),
    );
    for (const entry of outlines) {
      if (!entry) continue;
      const modules = [...entry.outline.modules].sort((a, b) => a.order - b.order);
      for (const unit of entry.outline.units) {
        if (unit.type !== type || unit.locked) continue;
        const module = modules.find(item => item.id === unit.module_id);
        if (!module) continue;
        found.push({
          unit,
          track: { id: track.id, slug: track.slug, name: track.name },
          module,
          level: entry.level,
          enrollmentId: enrollment.id,
        });
      }
    }
  }

  return found;
}
export type ApiResume = {
  enrollment_id: string;
  unit_id: string | null;
  unit_version_id: string | null;
  position: string;
  track_percent: number;
  level_percent: number;
  module_percent: number;
};

export type PathUnit = Unit & { id: string; objectives: string[] };
export type PathModule = LearningModule & { id: string; levelId: string; levelName: string; week?: number };
export type PathTrack = Omit<LearningTrack, "modules"> & {
  id: string;
  modules: PathModule[];
  levels: Array<{ id: string; name: string; progress: number }>;
  enrollmentId?: string;
  resume?: ApiResume | null;
  source: "api";
};

const CACHE_PREFIX = "cohort_path_v1_";
const memoryCache = new Map<string, PathTrack>();

async function get<T>(path: string): Promise<T> {
  const { apiRequest } = await import("./api");
  return apiRequest<T>(path);
}

const typeMeta: Record<string, { kind: string; minutes: number }> = {
  lesson: { kind: "Lesson", minutes: 15 },
  practice: { kind: "Practice", minutes: 30 },
  lab: { kind: "Lab", minutes: 45 },
  project: { kind: "Project", minutes: 60 },
  exam: { kind: "Exam", minutes: 90 },
};

export function cachePath(track: PathTrack) {
  memoryCache.set(track.slug, track);
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(`${CACHE_PREFIX}${track.slug}`, JSON.stringify(track));
  } catch {
    memoryCache.delete(track.slug);
  }
}

export function readCachedPath(slug: string): PathTrack | null {
  const memory = memoryCache.get(slug);
  if (memory) return memory;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${CACHE_PREFIX}${slug}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PathTrack;
    memoryCache.set(slug, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export async function loadTrackPath(slug: string): Promise<PathTrack | null> {
  if (!isApiBaseConfigured() || !getAccessToken()) return null;

  const track = await get<ApiTrack>(`/tracks/${encodeURIComponent(slug)}`);
  const levels = [...(track.levels ?? [])].sort((a, b) => a.order - b.order);
  if (levels.length === 0) return null;

  const enrollments = await get<ListEnvelope<ApiEnrollment>>("/me/enrollments");
  const enrollment = enrollments.results.find(item => item.track_id === track.id && item.status !== "withdrawn");

  let resume: ApiResume | null = null;
  if (enrollment) {
    resume = await get<ApiResume>(`/me/enrollments/${enrollment.id}/next`).catch(() => null);
  }

  const outlines = await Promise.all(
    levels.map(level =>
      get<ApiOutline>(`/levels/${level.id}/outline`)
        .then(outline => ({ outline, ok: true as const }))
        .catch(() => ({ outline: null, ok: false as const })),
    ),
  );

  const modules: PathModule[] = [];
  for (const [index, level] of levels.entries()) {
    const entry = outlines[index];
    if (!entry.ok || !entry.outline) continue;
    const levelModules = [...entry.outline.modules].sort((a, b) => a.order - b.order);
    for (const module of levelModules) {
      const units = entry.outline.units
        .filter(unit => unit.module_id === module.id)
        .sort((a, b) => a.order - b.order)
        .map<PathUnit>(unit => {
          const meta = typeMeta[unit.type] ?? { kind: "Lesson", minutes: 15 };
          return {
            id: unit.id,
            slug: unit.id,
            title: unit.title,
            minutes: meta.minutes,
            kind: meta.kind,
            status: unit.locked ? "locked" : resume?.unit_id === unit.id ? "current" : "available",
            objectives: unit.objective_codes ?? [],
          };
        });
      modules.push({
        id: module.id,
        slug: module.id,
        title: module.title,
        summary:
          units.length > 0
            ? `${units.length} ${units.length === 1 ? "unit" : "units"} · week ${module.week_number}`
            : "No published units yet.",
        week: module.week_number,
        levelId: level.id,
        levelName: level.name,
        units,
      });
    }
  }

  const path: PathTrack = {
    id: track.id,
    slug: track.slug,
    name: track.name,
    code: track.flagship_exam_code || track.name.slice(0, 2).toUpperCase(),
    summary: `${levels.length} ${levels.length === 1 ? "level" : "levels"} · ${modules.length} modules published`,
    progress: Math.round(resume?.track_percent ?? 0),
    modules,
    levels: levels.map(level => ({
      id: level.id,
      name: level.name,
      progress:
        moduleLevelProgress(modules, level.id) ?? (resume?.level_percent !== undefined ? Math.round(resume.level_percent) : 0),
    })),
    enrollmentId: enrollment?.id,
    resume,
    source: "api",
  };

  cachePath(path);
  return path;
}

function moduleLevelProgress(modules: PathModule[], levelId: string): number | null {
  const levelModules = modules.filter(module => module.levelId === levelId);
  const units = levelModules.flatMap(module => module.units);
  if (units.length === 0) return null;
  const done = units.filter(unit => unit.status === "complete").length;
  return Math.round((done / units.length) * 100);
}

export function nextUnitHref(track: PathTrack, resume: ApiResume | null): string | null {
  if (!resume?.unit_id) return null;
  for (const module of track.modules) {
    const unit = module.units.find(item => item.id === resume.unit_id);
    if (unit) return `/learn/${track.slug}/${module.slug}/${unit.slug}`;
  }
  return null;
}
