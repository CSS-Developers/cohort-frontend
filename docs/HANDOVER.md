# Handover notes (Maurus → team)

## Johnson: design system and shared screens

> **Takeover, November 2026.** Maurus built the learner screens the plan gave Johnson, so the whole learner flow can be reviewed end to end. Johnson, please review them rather than rebuild them. They still need Kekeli's UI approval before merge. What was built:
>
> | Plan item | Route or file |
> |---|---|
> | M01 landing (server-rendered, works with JavaScript off) | `/welcome`, `/legal` |
> | M01 sign up, log in, reset password (phone OTP or email, demo OTP `123456`) | `app/(auth)/*`, `components/auth/fields.tsx` |
> | M01 onboarding: Kobi introduces itself, then goal, experience, weekly hours, recommended plan and cohort, and the rules (free while active, pauses, proctoring, integrity) | `/onboarding` |
> | M01 settings: profile, notification channels (essential ones locked on), theme, language, data saver, Kobi quiet mode, leaderboard and portfolio opt-in, two-factor login, data export, account deletion, sign out (clears data on the device) | `/settings` (`/preferences` now redirects here) |
> | M03 access banner, billing, pause tokens, comeback, mobile money and card payments (amounts in pesewas, confirmed by polling the server) | `components/access/access-banner.tsx`, `/billing` |
> | M05 quizzes, mock exams and the certification exam: lobby, ID check, webcam and full-screen checks, exam room with server timer, flagging, review and submit, results by domain | `components/assessment/*`, `/exams/[blueprintId]`, quiz and mock units |
> | M06 readiness dashboard and home summary card | `/readiness`, `components/readiness/summary.tsx` |
> | M08 badges, XP history, streaks, opt-in leaderboard, certificates, celebrations | `/achievements`, `/achievements/leaderboard`, `/achievements/certificates`, `components/gamification/celebration.tsx` |
> | M08 public certificate check and public portfolio | `/verify`, `/verify/[publicId]`, `/u/[handle]` |
> | M10 module discussions, replies, "mark as helpful" | `/community/m/[moduleId]`, `/community/t/[threadId]` |
> | Notification bell | `components/shell/notification-bell.tsx` |
>
> Kobi never appears on payment screens or inside the certification exam room (§20.3).

- `packages/ui` holds **placeholder** versions of the §18.4 components (Button, Card, Chip, Field, Input, Tabs, Dialog, DataTable, ProgressBar, Skeleton, EmptyState, ErrorState, OfflineBanner, CodeBlock, Callout, StatTile, Kobi, SpeechBubble, Drawer, Tooltip, Toast, Avatar, Accordion). Still missing: Combobox, file upload, resizable split pane and shared charts. Page titles, the hero and big numbers use the type tokens in `packages/ui/tailwind-preset.js` (`text-title`, `text-hero`, `text-stat`, `text-stat-lg`), not raw `text-[..]` sizes. When you replace them with the shadcn/ui-based versions, keep the names and props, and every screen will pick them up.
- Tokens live in `packages/ui/src/tokens.css`. **Brand colours are placeholders** until you drop in the official Cohort hex values (§24, item 2). Secondary is set to Kobi's yellow `#FFD127`.
- **Visual direction: neobrutalist, kept inside §17–§18.** Needs Kekeli's UI approval before merge.
  - What it uses: 2px ink outlines (new `--border-strong` token, Tailwind `ink`), flat colour blocks, a paper dot grid on browsing screens only (`.bg-dots`), uppercase semibold buttons, and yellow highlight chips (new `--brand-on-secondary` for text on yellow).
  - What it deliberately leaves out: offset "hard" shadows (§18.3 allows one subtle shadow, for menus and dialogs only), square corners (radii stay 6/10/999px), heavier or display fonts (Inter at 400/500/600 only), and a light-first workspace (dark stays the workspace default, §17.1). Any of these needs a spec change from the product lead first.
  - Light theme values moved from the spec defaults, which §18.1 allows: cream surfaces; success `#166534`, warning `#92400E`, danger `#B91C1C`, placeholder primary `#1D4ED8`. Every text pair was re-checked: lowest light pair 4.74:1, lowest dark pair 5.14:1. Dark theme surfaces are unchanged from the spec.
  - `buttonClasses(variant, size)` gives links the exact Button look, so link-buttons can't drift from it (§17.3 #6). Chips are now 6px, as §18.3 says, not pills. `Button size="sm"` is 44px tall on phones (§21.2).
  - The Monaco editor theme is built from the tokens at runtime (`components/workspace/code-editor.tsx`), so the editor uses `surface-sunken` like §18.1 says.
- Server components import from `@cohort/ui/server` (`cn`, `buttonClasses`, `translate`). It has no client code, which is how `/welcome` and `/legal` render with JavaScript off.
- **Kobi artwork** comes from the committee pose sheet. It is cut into transparent WebP files in `apps/learner/public/kobi/` (128/256/512px, about 6 KB each at 128px). There is also a head-only `avatar` for 32px and below, so Kobi stays readable at 24px (§20.1). The same head is used for the PWA icons (§21.2).
  - **Pose mapping:** hello = wing up and wink; hint = holding up a lightbulb; well-done = jumping; nest-complete = in the nest; concerned = "?"; resting = asleep; focused = reading glasses and a book. Hint and focused come from the second pose sheet; the rest come from the first.
  - **Still needed from the designer (§20.5):**
    - the vector master and SVG poses;
    - the three Lottie animations;
    - flatter shading, because §20.1 asks for "flat style, 2–3 colors plus outline".
  - **Not used:** the sheet's grumpy pose, because the brief says Kobi "never shames".
  - **How it looks and moves:**
    - The outline is drawn in CSS from the ink token, so it is dark on light screens and light on dark screens.
    - The idle loop is CSS only: breathing, a shrinking ground shadow and an occasional glance. It is on by default at 40px and above, off inside the code workspace, and off for reduced motion and data saver.
    - Kobi is gone from the staff app, including its favicon (§20.3: never on admin screens).
    - Only one Kobi speech bubble shows at a time in the workspace (§20.3).
  - To regenerate the files: `python tools/kobi/kobi_cut.py <sheet1.png> apps/learner/public/kobi <preview_dir> <sheet2.png>`. It needs Pillow and NumPy.

## Nana Yaw: contracts

> **Update, 17 Nov 2026:** the frontend is now wired to `cohort-backend` through its OpenAPI schema. `docs/BACKEND_INTEGRATION.md` is the current source: how it's connected, which screens work against the real API, and the backend gaps (planned endpoints, missing fields, two contract mismatches). The tables below are the original mock-era wish list, kept for history.

The client in `packages/api-client/src/client.ts` maps one function to one endpoint. Most are in §13.2. These were added and need to be in the OpenAPI contract:

| Endpoint | Why |
|---|---|
| `GET /me`, `PATCH /me` (`kobi_quiet`, `timezone`) | XP and streak in the top bar, Kobi quiet mode |
| `GET /me/enrollments` | Home and the resume point |
| `POST /units/:id/hints/:n` | Hints are revealed and counted on the server (XP penalty, §7.1) and never sent ahead of time |
| `GET /units/:id/draft` | Restoring autosaved code |
| `GET /units/:id/submissions` | Submission history |
| `GET /runner/health` → `{status: ok\|degraded\|down, queue_seconds}` | Outage and queue messages (§14.1) |
| `GET /labs/sessions/:id` → `LabSession` | Polling queue position and start-up, and reading `expires_at` |
| `GET /mentor/submissions/:id` → `{submission, brief}` | Review screen |
| `GET /mentor/stats` | Mentor stats |
| `GET /admin/:area` → `{rows, actions, create}` | Drives the shared admin template. The server declares which actions need a reason |
| `POST /admin/:area/:rowId/actions/:actionId` `{reason, fields}` | Every admin mutation goes through one audited path |
| `/cms/items` (GET, POST), `/cms/items/:id` (GET, PUT), `/cms/items/:id/transition`, `/cms/items/:id/run-solution`, `/cms/coverage/:exam`, `/cms/questions/import` | CMS |

The takeover screens use the endpoints below. Some may already be in §13.2; please add whichever aren't.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/otp/send`, `POST /auth/otp/verify`, `POST /auth/signup`, `POST /auth/login` (with `otp` when two-factor is on), `POST /auth/logout`, `POST /auth/password-reset` |
| Account | `PATCH /me` (now also name, occupation, phone, `leaderboard_opt_in`, `portfolio_opt_in`), `GET /me/export`, `POST /me/delete`, `POST` and `DELETE /me/two-factor`, `POST /me/onboarding` (returns the recommendation and cohorts), `POST /enrollments` |
| Notifications | `GET /me/notifications`, `POST /me/notifications/read`, `GET` and `PUT /me/notification-preferences` |
| Access and payments | `GET /me/access`, `POST /me/access/pause`, `POST /me/access/resume`, `POST /me/access/comeback`, `GET /plans`, `POST /payments/intents` (with `Idempotency-Key`), `GET /payments/:reference`, `GET /me/payments` |
| Exams | `GET /exams/:id`, `GET` and `POST /exams/:id/id-check`, `POST /exams/:id/attempts`, `GET /attempts/:id`, `GET` and `PUT /attempts/:id/items/:n`, `POST /attempts/:id/submit` (with `Idempotency-Key`), `GET /attempts/:id/result`, `POST /attempts/:id/proctor-events` |
| Readiness | `GET /me/readiness/:exam`, `POST /me/official-results` |
| Gamification | `GET /me/xp`, `GET /me/badges`, `GET /me/streak`, `GET /cohorts/:id/leaderboard` |
| Certificates and portfolio | `GET /me/certificates`, `GET /verify/:publicId` (public), `GET /certificates/:id/pdf`, `GET /portfolio/:handle` (public) |
| Community | `GET` and `POST /modules/:id/threads`, `GET /threads/:id`, `POST /threads/:id/replies`, `POST /posts/:id/helpful` |

`ExamInfo.question_count` counts every question the learner sees, unscored trial questions included. `AttemptResult.unscored_count` tells the results screen how many were left out of the review.

The response shapes are the types in `packages/api-client/src/types.ts`. Once the drf-spectacular schema exists, generate the types from it and keep the function names.

The mock (`packages/api-client/src/mock/server.ts`) enforces these rules. Please make the server match:

- `UNIT_LOCKED` for locked units
- lesson completion only after `reached_end` with correct check answers
- `REASON_REQUIRED`
- `SECOND_REVIEWER_REQUIRED`
- `SOLUTION_NOT_VERIFIED`
- `ORIGINAL_NOT_CONFIRMED`
- the rubric pass rule
- `REPO_NOT_PUBLIC` and `REPO_NO_README`
- `Idempotency-Key` on submit
- access states and their moves (§6): at risk after 5 quiet days, lapsed after 14, pause tokens (2 per level, up to 14 days each), one comeback challenge; only finished work counts as activity, not logging in
- payments: whole pesewas; access changes only after the server confirms the payment; the MoMo network comes from the number's prefix; the intent response never includes internal fields
- exams: questions drawn per domain weight (largest remainder); trial questions unscored; question and option order shuffled per attempt; `ID_CHECK_REQUIRED` before a proctored exam; attempt limits and the 72-hour cooldown; time runs out on the server and the attempt submits itself; more than 3 proctoring flags puts the result under review
- certification results never include the per-question review
- the readiness gate is computed on the server: every level project approved, two mocks at 85% or more at least 7 days apart, every domain at 75% or more on the latest mock
- XP comes from the ledger only; badges stay earned once earned; "mark as helpful" gives at most 3 awards a day
- the leaderboard is opt-in; when it's off, only the learner sees their own rank
- essential notifications (access warnings, payment receipts) can't be turned off

Error responses use the §13.1 shape, with `details.field` when a specific form field is wrong.

## Manfred: runner and labs

- **Terminal WebSocket.** The client connects to `terminal_url?token=<one_time_token>`. It sends raw keystrokes as text frames, plus `{"type":"resize","cols","rows"}` JSON on resize. It accepts text or binary output (`components/labs/terminal.tsx`).
- **Server Run (Bash and C++).** `POST /units/:id/run` returns `RunResult`: `{status, stdout, stderr, tests: TestResult[]}`.
- **Submit.** `POST /units/:id/submit` returns `202 {id}`. The client then polls `GET /submissions/:id` every second. While `status` is `queued`, set `queue_seconds` so learners see "In queue, about N seconds".
- **Self-hosted runtimes.** Pyodide, sql.js and Monaco are copied into `public/vendor` by `apps/learner/scripts/copy-vendor.mjs`, and served with long cache headers (≈14 MB each for Pyodide and Monaco, loaded only on workspace screens).

## Kekeli: security and review

- **Backend integration (Nov 2026).** The transport runs one token refresh at a time (per tab and across tabs) because the API revokes every session when a rotated refresh token is replayed. The API's CORS settings don't allow the `Idempotency-Key` header yet, which blocks exam submit, project submit and payments from the browser; see `docs/BACKEND_INTEGRATION.md`.

- **Exam integrity in the browser.** The certification room blocks copy, paste and right-click, asks for full screen, and reports tab switches and full-screen exits as flags. A webcam snapshot is sent every 60 seconds and on tab switch. This is only a deterrent: the server must count flags, store snapshots privately for 30 days and hold results for review (§4.5).
- **ID check.** The learner uploads an ID photo and a selfie. The mock approves them after 3 seconds; the real approval queue belongs in the admin app and isn't built yet.
- **Sign out** clears the query cache, unsent offline completions, saved code drafts and the service worker's user caches on that device.

- **CSP (M14).** The learner app needs:
  - `worker-src 'self' blob:`, because the runners are Blob workers
  - `script-src 'self' 'wasm-unsafe-eval'`, plus `'unsafe-eval'` for Pyodide
  - `frame-src` for the JupyterLite origin
  - `connect-src` for the API and lab WebSocket origins

  Learner HTML previews use `sandbox="allow-scripts"` without `allow-same-origin`. Only baseline security headers are set today (`next.config.ts`).
- **Learner code in the browser.** It runs in Web Workers, with network APIs removed before learner code starts and a 5-second wall-clock kill. This applies to Run only. Submit is always graded on the server.
- Lesson diagrams (SVG) are rendered as `<img>` data URLs, so content can never run script.
- Admin, CMS and mentor screens are **UI only**. Every permission must be enforced by the API. The staff app sets `X-Frame-Options: DENY` and `noindex`.

## Martin: QA

- `tools/smoke/*.py` are the Python Playwright scripts used to verify this work: learner flows, admin flows, offline, and axe. Each takes a few minutes. Port what you want into the TypeScript Playwright suite.
- The mock-only switches under learner **Settings → Demo tools** let you test outage, queue, locked-unit, access-state and short-timer cases without infrastructure, and issue a sample certificate.
- Demo account: phone `0241234567` (Abena Ofori), code `123456`. Mobile money numbers ending in `0000` are declined, so the failed-payment path can be tested.
- The smoke scripts and the axe run predate the takeover screens. They need extending to cover sign-up, onboarding, billing, the exam flows and settings.

## Open items in this stream

> The full, owner-by-owner list of remaining work is in `docs/CHANGES_NEEDED.md`.

- **Coordinate the takeover with Johnson** (who keeps the design system and the shadcn/ui swap) and get Kekeli's UI approval.
- **Public pages.** `/verify/[publicId]` and `/u/[handle]` are client-rendered against the mock. With the real API they should be server-rendered for speed and link previews.
- **Certificate PDF and QR code** are server work. The mock returns `501 PDF_SERVER_ONLY`.
- **Admin screens for the new flows** are built and connected (ID checks, flagged results, official results, hiding discussion posts). What's missing is backend lists; see `docs/CHANGES_NEEDED.md`.
- **Testimonials** are left off the landing page on purpose until there are real pilot learners (§23).

- **Offline.** In mock mode the mock lives in the browser, so lessons "work" offline. With the real API, the service worker caches `/api/v1/units/:id` responses for the current module. Re-test this once the endpoints are live.
- **Notebook labs.** These load the JupyterLite URL from `NEXT_PUBLIC_JUPYTERLITE_URL`. A self-hosted JupyterLite build with the course notebooks is still needed (Data Science and AI/ML tracks).
- **Question builder.** It fully covers single choice, multiple select and fill in the blank. Ordering, matching, code, PBQ and scenario items have their stem and options here, but need type-specific builders once Kekeli's exam engine (M05) defines their schemas.
- **Mentor queue in mock mode.** The learner and staff apps run on different ports, so their mock data is separate. A project submitted in the learner app won't appear in the mentor queue until the real API is connected.
- Real-device checks on 2–3 GB Android phones and TalkBack/NVDA passes (M14, Saturday) are still to do. The automated axe checks pass.
