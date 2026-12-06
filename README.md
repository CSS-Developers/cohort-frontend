# Cohort Learn: frontend (Maurus's stream)

This repository contains the frontend part of the Cohort Learn implementation plan that belongs to Maurus:

- the app shells
- the learning path
- the code workspace
- labs
- projects and the mentor app
- the admin app
- the CMS screens
- the learner screens first planned for Johnson (landing, sign-up, onboarding, settings, billing, exams, readiness, achievements, certificates, community), taken over in November 2026; see `docs/HANDOVER.md`

Every screen runs against an **in-browser mock API** that follows the same rules the Django API will enforce. The team can review and test the screens now. When an endpoint goes live, it replaces the mock without screen changes.

> Spec references such as §3.2 point to *Cohort Learn: Product & Engineering Spec* (7 Nov 2026). M-numbers are the plan's modules.

## Run it

```bash
pnpm install
cp apps/learner/.env.example apps/learner/.env.local
cp apps/admin/.env.example apps/admin/.env.local
pnpm dev            # learner on :3000, staff (mentor/admin/CMS) on :3001
```

Before merging, run `pnpm typecheck && pnpm lint && pnpm build`. All three pass.

To switch to the real API, set `NEXT_PUBLIC_API_MOCK=false` and point `NEXT_PUBLIC_API_BASE` at Django. Builds with the mock turned off never load the mock code. The backend needs its feature flags turned on and some published content first; `docs/BACKEND_INTEGRATION.md` has the steps, what's connected and the open gaps.

The API types are generated from the backend's OpenAPI schema: `pnpm --filter @cohort/api-client fetch:api` pulls the latest schema from the backend's CI and regenerates them.

## Error reporting

Both apps report errors to Sentry when a DSN is set, and send nothing when it is empty (local runs, CI, demo builds).

| Variable | When | What |
|---|---|---|
| `NEXT_PUBLIC_SENTRY_DSN` | build | Browser DSN. Its host is added to the Content Security Policy's `connect-src`. |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | build | `staging`, `production`; default `dev` |
| `NEXT_PUBLIC_SENTRY_RELEASE` | build | Optional, for example the git commit |
| `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` | build | 0 to 1; default 0 (no performance tracing) |
| `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE`, `SENTRY_TRACES_SAMPLE_RATE` | run | The Next.js server's own errors; each falls back to the public value |

The SDK loads in its own chunk after the page starts, so first-load JavaScript is unchanged. It collects no user details, cookies, headers, query strings, bodies or local variables, has no session replay, and cuts query strings and fragments from every URL (reset links and payment references carry secrets). Code is in `src/lib/sentry.ts`, `src/instrumentation.ts` and `src/instrumentation-client.ts` of each app. Source maps are not uploaded yet, so browser stack traces are minified.

## Layout

```
apps/learner         Next.js PWA: home, track map, module page, lessons, code workspace, labs, projects
apps/admin           Next.js staff app: mentor queue/review/stats, 10 admin areas, CMS
packages/ui          Design tokens, Tailwind preset, §18.4 components, Kobi placeholder, i18n
packages/api-client  Typed client for every endpoint + mock API (packages/api-client/src/mock)
packages/config      Shared tsconfig
tools/smoke          Browser smoke tests (Python Playwright) used to verify this work
docs/HANDOVER.md     What other team members need from this code, and what's still open
docs/BACKEND_INTEGRATION.md  How the frontend talks to cohort-backend, and the gaps to close
docs/CHANGES_NEEDED.md   Everything still to change before launch, by owner and priority
```

## Demo tools

In the learner app, open **Settings → Demo tools** to find the mock-only switches:

- unlock every unit
- simulate a code-runner outage
- simulate a full lab queue
- short exam timers (3 minutes)
- set the access state (active, at risk, paused, lapsed, comeback, paid)
- issue a sample certificate
- reset demo progress

Sign in with phone `0241234567` and code `123456`. Mobile money numbers ending in `0000` are declined. Demo progress is stored in the browser's localStorage.

## What's built

| Plan item | Where | Notes |
|---|---|---|
| M00 learner shell, routing, PWA, translations, TanStack Query | `apps/learner/src/app`, `components/shell`, `public/sw.js`, `messages/en.json` | Phone bottom nav, desktop side nav, focus shell for learning screens, offline banner, data saver, theme, skip link |
| M00 mentor and admin shells | `apps/admin/src/components/staff-shell.tsx` | One staff app with Mentor / Admin / Content sections |
| M02 home, track map, module page, lesson, resume, offline | `app/(main)`, `components/learning` | One primary **Continue** button. Track map with completed/current/locked nodes and nest progress. Server-checked lesson completion. Current module cached offline. Completions queued while offline |
| M04 code workspace | `components/workspace`, `src/runners` | 40/60 split with results below; three tabs and a symbol toolbar on phones. Monaco is lazy-loaded and self-hosted, with a textarea fallback. **Run** works in the browser for Python (Pyodide), SQL (sql.js), JavaScript (Web Worker) and HTML (sandboxed iframe preview); Bash and C++ run on the server. **Submit** is graded on the server. Hidden tests show pass/fail only. Up to 3 hints, revealed through Kobi. Reset, submission history, and autosave every 10 s, on every run and to localStorage. Queue and outage states. Plain-English error explanations |
| M07 labs | `components/labs` | xterm.js terminal (WebSocket and one-time token in production), JupyterLite iframe, timer with 10-minute warning, **Check my work**, reset, end, queue position, data estimate shown before starting |
| M09 projects and mentor app | `components/projects`, `apps/admin/src/app/mentor` | Project form with validation, word limit and status timeline. Mentor queue (oldest first, over-5-day flag, second-review flag), rubric review with a live pass-rule check, mentor stats |
| M13 admin screens | `apps/admin/src/components/admin-template.tsx` | One table-and-form template for all ten §9.3 areas: search, sort, bulk actions, detail panel with an always-visible audit trail. A reason is required where §2 demands one |
| M13 CMS screens | `apps/admin/src/app/admin/content` | Block editor, task builder (tests, hints, limits, **run solution against tests**), lab builder, question builder, review workflow, coverage report, CSV import |
| M01 landing, auth, onboarding, settings *(takeover)* | `app/welcome`, `app/legal`, `app/(auth)`, `app/onboarding`, `app/(main)/settings` | Landing works without JavaScript. Phone OTP or email sign-up. Kobi introduces itself, then goal, experience, hours, plan and the rules |
| M03 access and billing *(takeover)* | `components/access`, `app/(main)/billing` | Access banner, pause tokens, comeback, mobile money and card, payment history |
| M05 assessments *(takeover)* | `components/assessment`, `app/(focus)/exams` | Quizzes, mock exams, proctored certification exam with ID, webcam and full-screen checks, server timer, results by domain |
| M06, M08, M10 *(takeover)* | `app/(main)/readiness`, `app/(main)/achievements`, `app/verify`, `app/u`, `app/(main)/community` | Readiness gate, badges, XP, streaks, opt-in leaderboard, certificates, public verification and portfolio, module discussions |

## Verified

| Check | Result |
|---|---|
| Type-check, lint and production build | Pass for both apps (production build re-run 17 Nov 2026 with the real API selected) |
| Learner app shell size | Re-measured on 17 Nov 2026 with a real-API production build: 103 kB shared; heaviest pages are the workspace (180 kB) and exam room (162 kB) in Next's figures. The target is under 250 kB (§15.1). After `next build`, run `pnpm --filter @cohort/learner check:size` (fails above 250 kB; it also counts route-group layouts, so it reads a little higher than Next's table). Real-API builds leave the in-browser mock out entirely, and a production build refuses to include it unless `ALLOW_MOCK_BUILD=true` |
| Smoke flows (`tools/smoke`) | All pass:<br>• lesson with wrong, then right, answers<br>• Python Run, hint and Submit (3/3, including hidden tests)<br>• SQL Run and Submit<br>• SQL lab check<br>• project rejected as private, then accepted<br>• phone workspace<br>• mentor approval<br>• admin access move needing a reason<br>• certificate revoke appearing in the audit log<br>• CMS second-reviewer rule<br>• question originality rule<br>• CSV import with row errors<br>• coverage report<br>• offline lesson and offline fallback |
| axe (WCAG 2.2 AA) on 13 core screens, light and dark | 0 serious or critical violations (before the takeover; the new screens haven't had an axe run yet) |
| Real backend (`cohort-backend` main, in Docker) | Learner: sign-up, login session, onboarding and enrollment, home, track map, lessons, XP and streak, billing access, leaderboard, two-factor setup and discussions work. Staff: sign-in with an authenticator code and the admin areas work. Exams, code runner, projects, labs and mentor review are wired but not yet run against it; the CMS isn't connected yet. Details: `docs/BACKEND_INTEGRATION.md` |
| Takeover screens | Every new route compiles and returns 200 with no dev-server errors. Each screen was checked by screenshot on desktop; landing, onboarding and the bell also on phone, and home and settings also in dark |
