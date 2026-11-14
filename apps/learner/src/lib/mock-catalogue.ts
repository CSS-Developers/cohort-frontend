import type { LearningTrack } from "./learning-data";

export type MockContentBlock =
  | { type: "heading" | "text"; text: string }
  | { type: "code"; language: string; text: string };

export type MockLessonContent = {
  blocks: MockContentBlock[];
  checkQuestions: Array<{ id: string; prompt: string; options: string[] }>;
};

export const mockLessonContent: Record<string, MockLessonContent> = {
  moonberry: {
    blocks: [
      { type: "heading", text: "Demo lesson: Moonberry" },
      { type: "text", text: "Fictional demo label: Moonberry. Not real curriculum." },
      { type: "code", language: "html", text: "<article aria-label=\"Moonberry card\">\n  <h1>Moonberry</h1>\n</article>" },
    ],
    checkQuestions: [{ id: "demo-label", prompt: "Which label appears in this demo?", options: ["Moonberry", "Imaginary Teacup"] }],
  },
  "paper-comet": {
    blocks: [
      { type: "heading", text: "Demo lesson: Paper Comet" },
      { type: "text", text: "Fictional demo label: Paper Comet. Not real curriculum." },
    ],
    checkQuestions: [{ id: "demo-label", prompt: "Which label appears in this demo?", options: ["Paper Comet", "Imaginary Teacup"] }],
  },
  "cloud-pebble": {
    blocks: [
      { type: "heading", text: "Demo lesson: Cloud Pebble" },
      { type: "text", text: "Fictional demo label: Cloud Pebble. Not real curriculum." },
    ],
    checkQuestions: [{ id: "demo-label", prompt: "Which label appears in this demo?", options: ["Cloud Pebble", "Imaginary Teacup"] }],
  },
};

export const mockCatalogueTrack: LearningTrack = {
  slug: "demo-moonberry-workshop",
  name: "Demo only: Moonberry Workshop",
  code: "DEMO",
  progress: 33,
  summary: "A fictional catalogue seeded by cohort-backend for local development and UI testing.",
  modules: [{
    slug: "paper-moon",
    title: "Demo level: Paper Moon",
    summary: "Three short fictional lessons for testing catalogue, lesson, and progress states.",
    units: [
      { slug: "moonberry", title: "Demo lesson: Moonberry", minutes: 8, status: "complete", kind: "Lesson" },
      { slug: "paper-comet", title: "Demo lesson: Paper Comet", minutes: 8, status: "current", kind: "Lesson" },
      { slug: "cloud-pebble", title: "Demo lesson: Cloud Pebble", minutes: 8, status: "locked", kind: "Lesson" },
    ],
  }],
};
