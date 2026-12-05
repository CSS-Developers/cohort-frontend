# Backend integration (frontend ↔ `cohort-backend`)

The frontend talks to the Django API in [`CSS-Developers/cohort-backend`](https://github.com/CSS-Developers/cohort-backend) when `NEXT_PUBLIC_API_MOCK=false`. The in-browser mock is still there for demos and for screens whose endpoints aren't built yet.

## How it fits together

| Piece | Where | What it does |
|---|---|---|
| Contract | `packages/api-client/openapi/openapi.yaml` | Copy of the backend's validated schema from its CI (`openapi` artifact). |
| Wire types | `packages/api-client/src/generated/schema.ts` | Generated from the contract with `openapi-typescript`. Never edit by hand. |
| Adapter | `packages/api-client/src/django.ts` | Same function names the screens already call. Each one calls the real endpoint and converts the response into the view types in `types.ts`. |
| Transport | `packages/api-client/src/transport.ts` | `/api/v1`, bearer token in memory, refresh cookie, error envelope, multipart uploads. |
| Capabilities | `api.capabilities` | Tells screens which features the connected API supports, so they hide a control rather than show one that can't work. |

To pick up backend changes:

```bash
pnpm --filter @cohort/api-client fetch:api   # downloads openapi.yaml from the backend's latest green CI run on main, then regenerates types
pnpm typecheck                               # any contract change that breaks the adapter shows up here
```

`fetch:api` needs the GitHub CLI, logged in with read access to the backend repo. `gen:api` alone regenerates types from the copy already in the repo.

## Running against the backend locally

1. In the backend repo: `cp .env.example .env`, then start the stack. The code runner (Judge0) needs a cgroup v1 host; for frontend work set `JUDGE0_FAKE_RUNNER=true`.
2. **Turn the features on.** Every backend feature is behind a django-waffle flag or switch that is **off by default**, and a disabled feature answers 404. The learner app needs:
   - flags (for everyone): `learning_catalogue`, `learning_enrollment`, `learning_lessons`, `learning_progress`, `learning_projects`, `learning_project_reviews`
   - switches: `gamification_xp`, `gamification_streaks`, `gamification_badges`, `gamification_leaderboards`, `gamification_kobi`, `certificates`, `portfolios`, `community`
3. **Publish some content.** `seed_catalogue` creates a draft track with unpublished lessons and no answer keys, so it doesn't show in the catalogue. Content has to go through the CMS (author → independent approver → publish) or a dev-only script. `docs/dev/backend-dev-setup.py` turns on the flags above and publishes a small fictional track with a cohort:
   `docker compose exec -T api python manage.py shell < path/to/backend-dev-setup.py`
4. In `apps/learner/.env.local`: `NEXT_PUBLIC_API_MOCK=false` and `NEXT_PUBLIC_API_BASE=http://localhost:8000`. The learner app must run on an origin listed in the backend's `CORS_ALLOWED_ORIGINS` (default `http://localhost:3000`), because the refresh endpoint checks `Origin`.
5. Sign-up codes go to Mailpit at http://localhost:8025.

## Auth, as the backend does it

- **Sign-up:** contact and password create a *pending* account, and the backend sends the code itself. The code activates the account, then the app logs in and saves the learner's name with `PATCH /auth/me`. The sign-up screen now asks for contact, profile and terms first and the code last, in both mock and real mode.
- **Passwords:** at least 10 characters (backend rule). The mock now uses the same minimum.
- **Two-factor:** an authenticator app (TOTP with a QR code), not SMS. Login returns `mfa_required` + `mfa_token`; the adapter keeps the token and the login screen asks for the 6-digit code. Turning it on shows 10 single-use backup codes once. Turning it off needs the password and a current code.
- **Refresh tokens rotate, with reuse detection:** replaying a spent token revokes every session the user has. The transport therefore runs one refresh at a time, per tab and across tabs (Web Locks).

## What's connected

| Screen | Status |
|---|---|
| Sign-up, log in (with two-factor), reset password, log out | Connected |
| Settings: name, time zone, Kobi quiet mode, leaderboard opt-in, notification channels, two-factor | Connected |
| Onboarding and enrollment | Connected. The recommendation is worked out in the browser from the published catalogue, because `POST /me/onboarding` is still planned |
| Home, track map, level outline, lessons with check questions, lesson completion, resume | Connected, with the progress gaps below |
| Access banner, pause, resume, comeback | Connected |
| Code workspace: drafts, run on server, submit and poll | Connected (polls `run-results` and `submit-results`) |
| Projects: submit and history | Connected, including repository-check messages |
| Exams: start or resume, items, save answers, flag, submit, results, proctoring events, ID check upload | Connected for blueprints listed by `GET /exams` (see gaps) |
| Readiness, official result upload | Connected |
| XP, XP history, badges, streak, leaderboard | Connected, with the gaps below |
| Certificates: list, public verification, PDF | Connected (PDF depends on storage CORS, see gaps) |
| Public portfolio | Connected |
| Module discussions, replies, "mark as helpful" | Connected |
| Notifications: list, mark read | Connected, with the gap below |
| Labs: start, status, end | Connected; terminal and checks are planned in the backend |
| Mentor queue and review | Connected |
| Billing (plans, paying, history) | Connected. Plans come from `GET /payments/plans` (admins set them in the Plan table). Paying creates an intent (its `job_id` is the intent ID), mobile money is charged with `POST /payments/intents/{id}/mobile-money` and asks for a one-time code when the network wants one, a card shows the link to Paystack's page once `GET /payments/intents/{id}` has it, and the page polls that until the verified webhook marks it paid. History is `GET /me/payments`. Needs the backend's `Idempotency-Key` CORS header, and a payment started in another tab can't be followed after a reload |
| Staff sign-in | Connected: password, then an authenticator code (or a backup code). First-time two-factor setup with the setup token is built, but blocked by CORS (see gaps) |
| Admin areas | Connected. See "Admin areas" below |
| CMS | Connected (needs backend PR #67 for `/cms/catalogue`). See "CMS" below |

## CMS

`packages/api-client/src/django-cms.ts` maps the one content editor onto the backend's four builders (`/cms/units`, `/cms/practice-tasks`, `/cms/labs`, `/cms/questions`). Behind the `learning_authoring` flag, for verified authors with staff two-factor.

- **Ids** carry the builder: `lesson.<uuid>`, `question.<uuid>`. Saves and workflow steps send the exact `revision` (lessons, tasks, labs) or `version_id` (questions) last read.
- **New content** belongs to a unit (lessons, tasks, labs) or a track (questions), picked from `GET /cms/catalogue`. The builders only accept complete content, so nothing is sent until the first save (`new.<kind>.<unit or track id>`); a unit that already has a draft opens it.
- **Write-only fields.** Check answers, solutions, hidden tests, lab scripts and question answer keys are never returned. The editor shows them empty and says so; leaving them empty keeps the saved value, filling them in replaces it. Changing the text of a check question's correct option needs the answer picked again.
- **Workflow.** Draft → review → independent approval → publish. "Back to draft" re-saves unchanged (lessons, tasks, labs) or uses the question bank's own transition route (questions; needs that route's staff role). Question statuses: `in_review` with the current version approved shows as Approved; piloting, live and retired show as Published.
- **Objective tags** are written `SY0-701 4.1`; a bare `4.1` means the track's own exam.
- **Not available yet in the backend:** running the reference solution and publishing practice tasks or labs (503 until runner and lab validation exist; the screens say so). Matching questions have no backend type. Question type, exam, domain and objective are fixed after creation. Heading levels, callout kinds and inline SVG diagrams have no field in the backend's block format and are dropped. Author and reviewer names aren't returned, so those columns show a dash.
- **CSV import** uses the backend's columns (the template on the page matches them; demo mode keeps its simpler format). The file is all or nothing: any row error imports nothing and lists every problem.
- Wire fields added by backend PR #67 are typed in `django-cms.ts` until `openapi.yaml` is refreshed.

## Admin areas

The staff app keeps one shared table-and-form template (§9.3). `packages/api-client/src/django-admin.ts` tells it which backend list fills each table and which route each action calls. The backend doesn't declare actions, so they're defined there, with a reason wherever the backend requires one. Every change shows up in the audit log.

| Area | Backend | What staff can do |
|---|---|---|
| Users | `/admin/users` | Search; add or remove a role; send a password reset; deactivate. The detail panel shows the person's learning progress (with enrollment IDs) and the messages sent to them |
| Access | `/admin/access/*`, `/admin/freeze-periods` | Change an enrollment's access state, grant a pause token, schedule a freeze period. There's no enrollment list, so these take an enrollment ID |
| Exams | `/admin/attempts/*`, `/admin/exam-windows` | Flagged attempts: release, invalidate, give extra time; proctoring events in the detail panel; schedule an exam window |
| ID checks (new) | `/admin/identity-checks` | Approve or reject |
| Official results (new) | `/admin/official-results` | Verify or reject, with a link to the score report |
| Certificates | `/admin/certificates/{id}/revoke`, `/reissue` | Revoke or reissue by certificate ID (no list yet) |
| Payments | `/admin/reports/revenue` | Revenue report only; payment records and refunds are planned |
| Mentors | `/admin/projects/*`, `/admin/mentors/{id}/capacity` | Project review queue: assign a mentor, resolve a disagreement; set a mentor's capacity |
| Gamification | `/admin/challenges`, `/admin/threads/{id}/hide` | Create a team challenge; hide a discussion post. XP and badge rules can't be edited yet |
| Reports (new) | `/admin/reports/*` | Cohort health, drop-off, content quality, exam calibration, mentor performance, revenue |
| Audit log | `/admin/audit-log` | Every admin action, with actor and target shown as emails; each record's detail panel shows its own trail |
| Cohorts, Support | none yet | Say so on the page |

To run the staff app against a local backend, add its origin to the backend's `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` (for example `http://localhost:3000,http://localhost:3001`); both are environment settings. Note that on one host the two apps share the API's refresh cookie, so signing in to one signs the other browser tab into the same account; the staff app shows "This account has no staff role" with a switch-account link when a learner session is active.

## Gaps to raise with the backend team

Each of these is a difference between what the screens need (spec section in brackets) and what the backend contract offers today.

**Planned endpoints the screens need**
- `POST /me/onboarding` (§19.1), `POST /me/data-export` and `DELETE /me` (§15.4 data rights), `POST /units/{id}/hints/{n}` (§7.1), `GET /units/{id}/submissions`, `POST /labs/sessions/{id}/check` and `/terminal-token` (§3.3), `GET /me/attempts`, `GET /mentor/stats`, `GET /me/dashboard`.

**Missing fields**
- Level outline units have no progress status (§19.1). The adapter infers it from the lock rule (a unit unlocks only when every earlier unit is complete), which is exact for curriculum order but can't show progress on units that are unlocked yet unfinished out of order. Unit minutes aren't in the API either.
- Track list and detail have no summary, open/coming-soon status or per-level progress.
- Quiz and exam units don't link to their blueprint, so a quiz unit can't open its quiz. `GET /exams` has no title and there is no `GET /exams/{id}` (§4).
- Lesson completion with a wrong answer returns `LESSON_CHECKS_INCORRECT` without saying which check was wrong.
- `/auth/me` has no occupation, birth year or guardian consent. Guardian consent for under-18s is required by §15.4; the app still asks for it but the backend doesn't store it.
- No way to read your own portfolio settings (only `PUT /me/portfolio`, which replaces project selections), so Settings can't show the portfolio switch.
- Badges list only earned badges, without earned dates or a catalogue of badges still to earn.
- The leaderboard returns the learner and up to two neighbours, not a top 10, and `/me/xp.weekly_total` can be `null`.
- In-app notifications return a template key and raw context, not the rendered title and text.
- Notification preferences are one switch per channel; the settings screen offers per-message-type choices (§8.2).
- Community posts have no author display name (deliberate privacy choice; the UI shows "A learner").

**Cross-origin (CORS)**
- The API's CORS allowed headers don't include `Idempotency-Key` or `X-Setup-Token`, so browsers block every request that sends them: exam submit, project submit, payment intents, certificate reissue, and a staff member's first two-factor setup. Fix on the backend: `CORS_ALLOW_HEADERS = (*default_headers, "idempotency-key", "x-setup-token")` (from `corsheaders.defaults`). Checked with a preflight request against the local stack. A same-origin reverse proxy in front of the apps would also avoid it.
- The staff app's origin has to be added to `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` in each environment.

**Admin lists the screens need**
- Enrollments with their access state (the Access area can only act by enrollment ID), certificates, cohorts, payments and refunds, mentors, XP and badge rules, and the support error log. Cohorts, payments, mentors, badges and XP rules are already "planned" in the contract.
- ID check evidence (`GET /admin/identity-checks/{id}/evidence` is planned), so reviewers can see the photo and selfie.

**Contract mismatches**
- `POST /auth/2fa/confirm` returns `{"backup_codes": [...]}` but the schema says the 200 response has no body.
- `GET /certificates/{id}/pdf` redirects (302) to a signed storage URL. A browser app sending a bearer token can only follow that if the storage bucket allows CORS; returning the signed URL as JSON would be simpler for the SPA.

## Verified locally (17 Nov 2026)

Backend at `main` (commit `25da242`) in Docker, with the flags above and the dev setup script; learner app on :3000 with `NEXT_PUBLIC_API_MOCK=false`; driven in headless Chrome.

| Flow | Result |
|---|---|
| Sign up by email: pending account, code from Mailpit, verify, log in, name saved | Works |
| Session survives a full page reload (refresh cookie) | Works. Each reload makes one expected 401 on `/auth/me` before refreshing |
| Onboarding recommendation from the catalogue, enrollment in the demo cohort | Works |
| Home: resume point, track, cohort, readiness card, notification count | Works |
| Track map and module page, with inferred completed / in progress / locked | Works |
| Lesson: wrong answer shows "Not quite", right answer completes it | Works; the backend then awards 10 XP and a 1-day streak through its worker |
| Billing: access state and pause tokens; payments hidden with a notice | Works |
| Billing against a local backend with its fake payment provider: plans from the server, history with plan names, mobile money up to the one-time code, card up to the Paystack link (4 Dec 2026) | Works. A paid result needs a real webhook, so it was not seen |
| Leaderboard: opted out, then opted in (backend pseudonym shown) | Works |
| Settings: authenticator QR code from the backend | Works (code entry not tested: needs a real authenticator) |
| Module discussion: ask a question | Works |
| Staff sign-in with an authenticator code | Works (test admin with a known authenticator secret) |
| Admin: users list, a learner's progress and messages, add then remove a role with a reason | Works; both changes appear in the audit log with the reason |
| Admin: grant a pause token through Access | Works; recorded in the audit log |
| Admin: exams queue, ID checks, official results, mentors queue, reports, audit log | Load from the API (the queues were empty in the test data) |
| Admin: cohorts, support | Show that the API doesn't have them yet |
| Exams, code runner, projects, labs, certificates, mentor review | **Not run against the backend yet.** They need seeded question banks and blueprints, a runner, project units and mentor accounts. The adapter compiles against the generated types for all of them |

Mock mode was re-checked after these changes (sign-up in the new order, with the demo code).
