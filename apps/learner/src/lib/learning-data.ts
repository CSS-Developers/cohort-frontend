import { mockCatalogueTrack } from "./mock-catalogue";

export type Unit = { id?: string; slug: string; title: string; minutes: number; status: "complete" | "current" | "available" | "locked"; kind: string; objectives?: string[] };
export type LearningModule = { id?: string; levelId?: string; levelName?: string; week?: number; slug: string; title: string; summary: string; units: Unit[] };
export type LearningTrack = { slug: string; name: string; code: string; summary: string; progress: number; modules: LearningModule[] };

const productionTracks: LearningTrack[] = [{
  slug: "software-engineering", name: "Software Engineering", code: "SE", progress: 42,
  summary: "Build reliable web products from first commit to deployed capstone.",
  modules: [
    { slug: "web-foundations", title: "Web foundations", summary: "Understand how the browser, HTML, CSS, and JavaScript work together.", units: [
      { slug: "how-the-web-works", title: "How the web works", minutes: 12, status: "complete", kind: "Lesson" },
      { slug: "semantic-html", title: "Semantic HTML", minutes: 18, status: "complete", kind: "Lesson" },
      { slug: "first-checkpoint", title: "Checkpoint: build a profile card", minutes: 25, status: "current", kind: "Practice" },
    ] },
    { slug: "react-typescript", title: "React and TypeScript", summary: "Compose maintainable interfaces with typed components and state.", units: [
      { slug: "component-thinking", title: "Component thinking", minutes: 16, status: "locked", kind: "Lesson" },
      { slug: "typed-props", title: "Typed props and events", minutes: 20, status: "locked", kind: "Lesson" },
      { slug: "react-checkpoint", title: "Checkpoint: ship a dashboard", minutes: 35, status: "locked", kind: "Project" },
    ] },
    { slug: "apis-and-databases", title: "APIs and databases", summary: "Connect a product to reliable data and useful services.", units: [
      { slug: "http-and-json", title: "HTTP and JSON", minutes: 18, status: "locked", kind: "Lesson" },
      { slug: "data-modelling", title: "Data modelling", minutes: 24, status: "locked", kind: "Lesson" },
    ] },
  ],
}];

export const learningTracks: LearningTrack[] = [...productionTracks, mockCatalogueTrack];

export function getTrack(slug: string) { return learningTracks.find(track => track.slug === slug) ?? learningTracks[0]; }
export function getModule(track: LearningTrack, slug: string) { return track.modules.find(module => module.slug === slug) ?? track.modules[0]; }
export function getUnit(module: LearningModule, slug: string) { return module.units.find(unit => unit.slug === slug) ?? module.units[0]; }
