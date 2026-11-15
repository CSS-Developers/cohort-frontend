import { apiRequest } from "./api";

type ListEnvelope<T> = { next: string | null; previous: string | null; results: T[] };

type ApiTrackSummary = {
  id: string;
  slug: string;
  name: string;
  flagship_exam_code?: string;
  levels?: ApiLevel[];
};

type ApiLevel = { id: string; track_id: string; order: number; name: string };

type ApiModule = { id: string; level_id: string; order: number; week_number: number; title: string };

type ApiUnitSummary = {
  id: string;
  module_id: string;
  order: number;
  type: string;
  title: string;
  locked: boolean;
  objective_codes: string[];
};

type ApiOutline = { modules: ApiModule[]; units: ApiUnitSummary[] };

type ApiEnrollment = { id: string; track_id: string; status: string };

export type LabType = "terminal" | "sql";

export type LabSummary = {
  unitId: string;
  title: string;
  trackSlug: string;
  trackName: string;
  moduleSlug: string;
  moduleTitle: string;
  enrollmentId: string;
  objectives: string[];
  labType: LabType;
  minutes: number;
};

export function inferLabType(...hints: Array<string | undefined>): LabType {
  const text = hints.filter(Boolean).join(" ").toLowerCase();
  if (/\bsql\b|postgres|database|psql/.test(text)) return "sql";
  return "terminal";
}

export function labHref(lab: LabSummary): string {
  const query = new URLSearchParams({
    track: lab.trackSlug,
    module: lab.moduleSlug,
    enrollment: lab.enrollmentId,
    type: lab.labType,
  });
  return `/labs/${lab.unitId}?${query.toString()}`;
}

export async function loadLabs(): Promise<LabSummary[]> {
  const [tracks, enrollments] = await Promise.all([
    apiRequest<ListEnvelope<ApiTrackSummary>>("/tracks?limit=100"),
    apiRequest<ListEnvelope<ApiEnrollment>>("/me/enrollments?limit=100"),
  ]);

  const enrolled = enrollments.results.filter(
    enrollment => enrollment.status === "active" || enrollment.status === "paused",
  );
  const labs: LabSummary[] = [];

  for (const enrollment of enrolled) {
    const summary = tracks.results.find(track => track.id === enrollment.track_id);
    if (!summary) continue;
    const track = await apiRequest<ApiTrackSummary>(
      `/tracks/${encodeURIComponent(summary.slug)}`,
    ).catch(() => null);
    if (!track) continue;
    const levels = [...(track.levels ?? [])].sort((a, b) => a.order - b.order);
    const outlines = await Promise.all(
      levels.map(level =>
        apiRequest<ApiOutline>(`/levels/${level.id}/outline`).catch(() => null),
      ),
    );
    for (const outline of outlines) {
      if (!outline) continue;
      const modules = [...outline.modules].sort((a, b) => a.order - b.order);
      for (const unit of outline.units) {
        if (unit.type !== "lab" || unit.locked) continue;
        const module = modules.find(entry => entry.id === unit.module_id);
        if (!module) continue;
        labs.push({
          unitId: unit.id,
          title: unit.title,
          trackSlug: track.slug,
          trackName: track.name,
          moduleSlug: module.id,
          moduleTitle: module.title,
          enrollmentId: enrollment.id,
          objectives: unit.objective_codes ?? [],
          labType: inferLabType(unit.title),
          minutes: 45,
        });
      }
    }
  }

  return labs.sort(
    (a, b) =>
      a.trackName.localeCompare(b.trackName) ||
      a.moduleTitle.localeCompare(b.moduleTitle) ||
      a.title.localeCompare(b.title),
  );
}

export const demoLabs: Array<LabSummary & { instructions: string }> = [
  {
    unitId: "demo-linux-basics",
    title: "Linux basics: find your way around",
    trackSlug: "software-engineering",
    trackName: "Software engineering",
    moduleSlug: "web-foundations",
    moduleTitle: "Web foundations",
    enrollmentId: "demo",
    objectives: ["SY0-701 2.3"],
    labType: "terminal",
    minutes: 45,
    instructions:
      "You are in a fresh Ubuntu container with no internet. Use the terminal to look around, then create a file called proof.txt in your home directory so the checker can verify your end state.",
  },
  {
    unitId: "demo-sql-joins",
    title: "SQL: join students to their modules",
    trackSlug: "software-engineering",
    trackName: "Software engineering",
    moduleSlug: "apis-and-databases",
    moduleTitle: "APIs and databases",
    enrollmentId: "demo",
    objectives: ["SY0-701 3.1"],
    labType: "sql",
    minutes: 45,
    instructions:
      "A Postgres sandbox is pre-loaded with a small school database. Inspect the tables, then write a query that lists each student beside the title of their module.",
  },
];

export function demoInstructions(unitId: string): string {
  return demoLabs.find(lab => lab.unitId === unitId)?.instructions ?? demoLabs[0].instructions;
}

export type TerminalState = { files: string[]; tables: string[] };

export function initialTerminalState(labType: LabType): TerminalState {
  return labType === "sql"
    ? { files: [], tables: ["students", "modules", "enrollments"] }
    : { files: ["README.md"], tables: [] };
}

export function runDemoCommand(
  labType: LabType,
  state: TerminalState,
  raw: string,
): { output: string; state: TerminalState; clear?: boolean } {
  const line = raw.trim();
  if (!line) return { output: "", state };

  if (labType === "sql") {
    const command = line.toLowerCase();
    if (command === "help" || line === "\\?") {
      return {
        output:
          "\\dt              list tables\n\\d students       describe a table\nselect * from students;\nselect * from modules;\n\\q                quit",
        state,
      };
    }
    if (line === "\\dt" || command === "\\dt") {
      return {
        output:
          "          List of relations\n Schema |    Name     | Type  |  Owner\n--------+-------------+-------+---------\n public | enrollments | table | learner\n public | modules     | table | learner\n public | students    | table | learner\n(3 rows)",
        state,
      };
    }
    if (/^\\d\s+students/.test(command)) {
      return {
        output:
          "        Table \"public.students\"\n  Column   |  Type   | Collation | Nullable | Default\n-----------+---------+-----------+----------+---------\n id        | integer |           | not null |\n name      | text    |           | not null |\n cohort    | text    |           |          |\n(3 rows)",
        state,
      };
    }
    if (/select\s+\*\s+from\s+students/.test(command)) {
      return {
        output:
          " id |   name    | cohort\n----+-----------+---------\n  1 | Ama Mensah | 2026-A\n  2 | Kofi Boateng | 2026-A\n  3 | Efua Owusu | 2026-B\n(3 rows)",
        state,
      };
    }
    if (/select\s+\*\s+from\s+modules/.test(command)) {
      return {
        output:
          " id |         title          | week\n----+------------------------+------\n  1 | Web foundations        |    1\n  2 | APIs and databases     |    4\n  3 | Testing and delivery   |    6\n(3 rows)",
        state,
      };
    }
    if (/join/.test(command)) {
      return {
        output:
          "   name     |         title\n------------+------------------------\n Ama Mensah | Web foundations\n Kofi Boateng | APIs and databases\n Efua Owusu | Testing and delivery\n(3 rows)",
        state,
      };
    }
    if (command === "\\q" || command === "exit") {
      return { output: "The sandbox stays open while your session runs.", state };
    }
    return {
      output: "The demo sandbox only answers a few queries. Try \\dt, \\d students or a SELECT.",
      state,
    };
  }

  const [command, ...args] = line.split(/\s+/);
  switch (command) {
    case "help":
      return {
        output:
          "Try: pwd, ls, cat README.md, whoami, touch proof.txt, rm proof.txt, clear, echo <text>",
        state,
      };
    case "pwd":
      return { output: "/home/learner", state };
    case "whoami":
      return { output: "learner", state };
    case "ls": {
      return { output: state.files.slice().sort().join("  "), state };
    }
    case "cat": {
      const target = args[0];
      if (target === "README.md") {
        return {
          output:
            "Lab sandbox\n-----------\nThis container has no internet.\nCreate proof.txt when you have explored the filesystem.",
          state,
        };
      }
      if (target && state.files.includes(target)) {
        return { output: `(empty file) ${target}`, state };
      }
      return { output: `cat: ${target ?? ""}: No such file or directory`, state };
    }
    case "touch": {
      const target = args[0];
      if (!target) return { output: "touch: missing file operand", state };
      const files = state.files.includes(target) ? state.files : [...state.files, target];
      return { output: "", state: { ...state, files } };
    }
    case "rm": {
      const target = args[0];
      if (!target || !state.files.includes(target)) {
        return { output: `rm: cannot remove '${target ?? ""}': No such file or directory`, state };
      }
      return { output: "", state: { ...state, files: state.files.filter(file => file !== target) } };
    }
    case "echo":
      return { output: args.join(" "), state };
    case "clear":
      return { output: "", state, clear: true };
    default:
      return { output: `${command}: command not found. Type help for a few ideas.`, state };
  }
}

export function demoCheck(
  labType: LabType,
  state: TerminalState,
): { passed: boolean; message: string } {
  if (labType === "sql") {
    return {
      passed: true,
      message:
        "Demo checker: in a live lab this verifies your query result against the expected rows.",
    };
  }
  const passed = state.files.includes("proof.txt");
  return passed
    ? { passed: true, message: "proof.txt exists in /home/learner. The checker passes." }
    : {
        passed: false,
        message: "The checker looked for proof.txt in /home/learner and did not find it.",
      };
}

function baseUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "");
  return configured ? configured : null;
}

export function terminalSocketUrl(sessionId: string, token: string): string | null {
  const configured = baseUrl();
  if (!configured) return null;
  try {
    const url = new URL(configured);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    return `${url.origin}/ws/labs/sessions/${sessionId}/terminal?token=${encodeURIComponent(token)}`;
  } catch {
    return null;
  }
}
