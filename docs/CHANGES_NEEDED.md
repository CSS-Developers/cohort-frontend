# Changes still needed

**From:** Maurus · **Date:** 17 November 2026 · **For:** Kekeli, Manfred, Nana Yaw, Johnson, Martin and the product lead

This is everything that still has to change before Cohort Learn can launch, as of the end of the frontend review and the first round of fixes. Each item says who it's for, why (with the spec or plan section), how to fix it and how to check it. Owners follow the plan's team table; change them if the work has moved.

Background reading: `docs/BACKEND_INTEGRATION.md` (how the frontend talks to `cohort-backend`) and `docs/HANDOVER.md`.

**Priority:** **P0** blocks launch or a core flow · **P1** spec requirement not met · **P2** hardening or quality · **P3** polish.

---

## Already done in this round

So nobody repeats it. All in the frontend repo (three local commits, not pushed yet):

- Content Security Policy on both apps; framing blocked; HSTS in production; camera allowed for the proctored exam's webcam check (it was blocked for every page).
- Production builds refuse to include the demo mock unless `ALLOW_MOCK_BUILD=true`, and real-API builds no longer ship the mock as a file.
- PostCSS advisories patched with a pnpm override; `pnpm audit` is clean.
- Production build re-run: every page is under the 250 KB first-load limit (largest 180 KB). `pnpm --filter @cohort/learner check:size` enforces it.
- Track map is a winding path again; one filled primary button per screen on Billing and sign-up; sign-up and log-in check every field; staff sign-in with authenticator codes; admin areas connected to the backend.

---

## P0: blockers

| # | Change | Owner | Why | How to fix | How to check |
|---|---|---|---|---|---|
| 1 | Allow the `Idempotency-Key` and `X-Setup-Token` headers in CORS | Manfred | Browsers block exam submit, project submit, payment intents, certificate reissue and a staff member's first two-factor setup (§4.4, §13.1) | `CORS_ALLOW_HEADERS = (*default_headers, "idempotency-key", "x-setup-token")` from `corsheaders.defaults` | A preflight `OPTIONS` from the app's origin lists both headers; submitting a mock exam from the browser succeeds |
| 2 | Add the staff app's origin to `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` in every environment | Manfred | The staff app can't call the API otherwise | Environment settings only | Staff sign-in works on staging |
| 3 | Get the frontend into the team's repo through a reviewed pull request | Maurus, Kekeli | §22.2: short-lived feature branches, pull requests into `main`, `main` always deployable; no direct pushes to `main`. Frontend and UX/UI work is approved by Kekeli (plan) | Once Kekeli confirms the repo (see Decisions), push the three local commits to a feature branch and open a pull request with a description, screenshots of UI changes and the security checklist ticked. §22.2 also requires passing CI and one approving review: set up CI first (Q1), or agree with Kekeli to review this first pull request without it | The pull request is approved and merged, and staging deploys from `main` |
| 4 | Build the payment endpoints: `GET /payments/plans`, `GET /payments/{id}`, `GET /me/payments`, and return the intent ID from `POST /payments/intents` | Manfred | Nobody can pay; the Billing screen hides payments until these exist (§8.1) | Endpoints as in the planned contract; the intent call returns `job_id` only today | Pay with MoMo in the app on staging (Paystack test mode) |
| 5 | Link quiz and exam units to their blueprints, add `GET /exams/{id}` with a title | Kekeli, Nana Yaw | A quiz unit can't open its quiz (§4) | Add `blueprint_id` to quiz/exam `UnitOutput`; add the single-exam endpoint | Open a quiz unit on staging and take the quiz |

---

## Backend

### Planned endpoints the screens need (P1)

| Endpoint | Owner | Spec | Screen waiting on it |
|---|---|---|---|
| `POST /me/data-export`, `DELETE /me` | Manfred | §15.4: "Learners can download their data and request account deletion from settings" | Settings → Your data (shows "contact support" until then) |
| `POST /me/onboarding` | Nana Yaw | §19.1 | Onboarding (recommends from the catalogue in the browser for now) |
| `GET /units/{id}/submissions` | Manfred | §19.1 | Code workspace previous attempts (hidden). Hints are live: `POST /units/{id}/hints/{n}`, with `hint_count` and `revealed_hints` on the unit |
| `POST /labs/sessions/{id}/check`, `/terminal-token` | Manfred | §3.3 | Lab "Check my work" and the terminal |
| `GET /me/attempts` | Kekeli | §4.4 | Exam lobby (attempts used, resume) |
| `GET /mentor/stats` | Nana Yaw | §19.2 | Mentor "My stats" |
| `GET /me/dashboard` | Nana Yaw | §19.1 | Home (would replace several calls) |

### Missing fields (P1 unless marked)

| Change | Owner | Why |
|---|---|---|
| Store guardian consent (name, contact, consent) and birth year with the account | Manfred | §15.4: under-18s need consent. The form asks; the answer is lost today. Confirm the policy with a legal adviser (§24 item 10) |
| Store school or occupation (P2) | Manfred | §19.1 sign-up asks for it |
| Per-unit progress status and time estimate in the level outline | Nana Yaw | §19.1 track map and module page. The frontend infers completion from the lock order, which can't show partly done units |
| Track summary, open or coming-soon status, and per-level progress | Nana Yaw | §19.1 landing and track map |
| Say which lesson check was wrong in `LESSON_CHECKS_INCORRECT` (P2) | Nana Yaw | §17.3 #4: specific, kind feedback |
| `GET /me/portfolio` | Nana Yaw | Settings can't show the portfolio switch without reading the current state |
| Badge catalogue (still-to-earn) and earned dates | Nana Yaw | §19.1 achievements: "badges earned and locked" |
| Leaderboard top 10; a non-null weekly XP (P2) | Nana Yaw | §19.1 leaderboard |
| Rendered title and text for in-app notifications | Manfred | The app receives template keys and raw data |
| Notification preferences per message type (P2) | Manfred | §8.2 |
| Return the certificate PDF's signed link as JSON, or allow the app's origin on the storage bucket | Nana Yaw | Today's 302 redirect only works if storage allows browser downloads |
| Fix the OpenAPI schema for `POST /auth/2fa/confirm` (P2): it returns `backup_codes` but the schema says no body | Manfred | Generated types are wrong; the frontend works around it |

### Admin lists (P1)

The admin screens can act on these but can't list them, so staff have to paste IDs.

| List | Owner |
|---|---|
| Enrollments with access state | Kekeli |
| Cohorts (create, edit, move learners) | Kekeli |
| ID check evidence (photo and selfie) | Kekeli |
| Certificates | Nana Yaw |
| Mentors | Nana Yaw |
| Payments and refunds, sponsor grants | Manfred |
| XP and badge rules | Nana Yaw |
| Support error log | Manfred |

### Deployment settings (P0 for launch)

- Every backend feature is behind a django-waffle flag that is **off by default**. List the flags to switch on per environment (the learner set is in `docs/BACKEND_INTEGRATION.md`). Owner: Manfred.
- Content has to be published through the CMS (author, independent reviewer, publish) before learners see anything. `seed_catalogue` creates drafts only. Owner: Nana Yaw.
- The learner and staff apps share one refresh cookie on the same API host, so signing in to one signs the other into the same account. Give each app its own cookie path, or serve each app's API calls from its own subdomain (P2). Owner: Manfred.

---

## Frontend

| # | Change | Owner | Priority | Why | How to fix |
|---|---|---|---|---|---|
| F1 | Connect the CMS screens to the backend's lesson, practice, lab and question builders | Maurus | P1 | Done: CMS screens use the real builders (needs backend `/cms/catalogue`) | Revision-based drafts, review, approve, publish, as in `cohort-backend` README |
| F2 | Remove `'unsafe-inline'` from the script policy | Maurus, Kekeli | P2 | §15.3 CSP. Next.js needs inline scripts unless each request gets a nonce | Add middleware that sets a per-request nonce. This makes pages dynamic, so measure the speed cost first |
| F3 | Render lessons on the server as HTML | Maurus | P1 | §21.3: "lessons rendered on the server as HTML". Lessons are built in the browser today | Server component for the lesson body; keep check questions and the workspace as client components |
| F4 | Server-render the public certificate check and portfolio | Maurus | P2 | Speed and link previews (§5.2, §19.1) | Fetch on the server with the public endpoints |
| F5 | Offline lesson copies: keep them per user and expire them | Maurus | P2 | They stay on shared phones if someone closes the tab without signing out (§15.4) | Key the cache by user ID; clear it after 7 days or on a 401 |
| F6 | Only follow notification links that point inside the app | Maurus | P2 | A bad link in a notification could send learners to another site | Accept relative paths only |
| F7 | Show the domain and an "external" marker on links in admin tables | Maurus | P2 | Learner-supplied links are a phishing risk for staff | Render the hostname next to the link |
| F8 | Lab terminal colours from the design tokens | Maurus | P3 | §18: "Nobody writes raw hex codes in components" | Build the xterm theme from CSS variables, like the code editor does |
| F9 | Move API error messages in the Django adapter into the translation file | Maurus | P3 | §21.4: all text in translation files | Return error codes; translate in the screens |
| F10 | Placeholders in the staff app's forms | Maurus | P3 | Same as the learner app | |
| F11 | Navigation styled on CodeSignal Learn's | Maurus | P2 | Requested in review | Waiting for screenshots of their logged-in navigation |
| F12 | Storybook and the missing shared components: Tooltip, Toast, Avatar, Combobox, Accordion, Drawer, resizable split pane | Johnson | P1 | §18.4 and the plan | Build in `packages/ui`, document in Storybook |
| F13 | Review the screens Maurus built in the takeover | Johnson | P1 | The plan assigns them to Johnson | List in `docs/HANDOVER.md` |

---

## Quality and DevOps

| # | Change | Owner | Priority | Why |
|---|---|---|---|---|
| Q1 | CI on every pull request: type-check, lint, production build, `check:size`, `pnpm audit`, Playwright with axe | Manfred, Martin | P1 | §22.2. Nothing runs automatically today |
| Q2 | Playwright tests for the seven key journeys, against staging | Martin | P1 | Plan: "All seven journeys pass in Playwright on staging" |
| Q3 | Unit tests next to the code (developers write their own) | Everyone | P1 | Plan |
| Q4 | Sentry on both frontend apps | Manfred, Maurus | P1 | §22.3 |
| Q5 | Seed test data on staging: question bank and blueprints, a code task, a project unit, a lab, mentor accounts, a flagged attempt, an ID check | Nana Yaw, Kekeli | P1 | Exams, code runner, projects, labs, certificates and mentor review haven't been run against the real backend yet |
| Q6 | Accessibility: 200% text size on every screen, TalkBack and NVDA passes | Martin | P1 | §21.1. The new compact layouts haven't been tested at 200% |
| Q7 | Real-device checks on 2–3 GB Android phones | Martin | P1 | §21.2 |
| Q8 | Load tests with k6: 1,500 concurrent users, and 500 starting a certification exam in one minute | Manfred | P1 | §15.1 |
| Q9 | Penetration test of staging and a responsible-disclosure page | Kekeli | P1 | §15.3 |
| Q10 | Self-hosted JupyterLite with the course notebooks | Manfred | P2 | Notebook labs point at the public demo today |
| Q11 | Dependency scanning (Dependabot or Renovate) and secret scanning in CI | Manfred | P2 | §15.3 |

---

## Decisions needed

| Decision | Who decides | Spec |
|---|---|---|
| Which repo the frontend goes into. §22.2 and the plan describe one monorepo holding `apps/learner`, `apps/admin` and `apps/api`; the backend was built as a separate repo (`CSS-Developers/cohort-backend`), whose README names a `cohort-frontend` repo | Kekeli | §22.2, plan (Monday: monorepo) |
| Official Cohort brand colours and font (the blues and yellow are placeholders) | Product lead | §24 item 2 |
| Guardian consent policy for under-18s | Product lead with a legal adviser | §24 item 10 |
| Approve the neobrutalist look and the layout changes: Readiness in tabs, Settings by section, compact track map and badges | Kekeli | Plan: UX/UI approval |
| Kobi final artwork: vector master, SVG poses, three Lottie animations | Product lead, designer | §20.5 |
| Testimonials on the landing page after the 200-learner pilot | Product lead | §19.1, §23 |

---

## Local setup notes

- **`pnpm dev` fails** on machines where pnpm only runs through corepack (Turbo can't find `pnpm`). Run `corepack enable` once from an administrator terminal, or start each app on its own: `corepack pnpm --filter @cohort/learner dev` and `corepack pnpm --filter @cohort/admin dev`.
- **Demo mode** (`NEXT_PUBLIC_API_MOCK=true`): phone `0241234567`, code `123456`; MoMo numbers ending `0000` are declined. Settings → Demo tools can reset progress, replay onboarding and change the access state.
- **Real backend locally:** follow `docs/BACKEND_INTEGRATION.md`. `docs/dev/` has the compose override, a Dockerfile for networks that block plain-HTTP Debian mirrors, and scripts that switch on the flags, publish a demo track and create a test admin. The admin script uses a public test secret: local use only.
- **Production environment variables:** `NEXT_PUBLIC_API_MOCK=false`, `NEXT_PUBLIC_API_BASE`, `NEXT_PUBLIC_JUPYTERLITE_URL`, `NEXT_PUBLIC_STORAGE_ORIGIN` if signed files come from another host, and optionally `NEXT_PUBLIC_SENTRY_DSN` for error reporting (see README, Error reporting). The Content Security Policy is built from these, so a wrong value blocks that service.
