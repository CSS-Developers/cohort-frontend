# Design merge plan: branch A's look on branch B's app

**Status:** Maurus chose B as the codebase with A's colours (17 Nov). Step 3 is in progress on `feature/m00-design-tokens`. Kekeli's approval (frontend and UX/UI sign-off, implementation plan) is still needed before anything merges.

**Done on `feature/m00-design-tokens`:**
- **Tokens.** A's palette, with the teal darkened for AA and an input outline of at least 3:1.
- **Lines.** Every 2px outline is now a 1px hairline, and the dotted background is gone.
- **Shared components.** Sentence-case buttons, the input outline, thinner tabs and a slimmer progress bar.
- **New components.** `Eyebrow`, `Accent` and `PageHeader`, used on the learner home page.
- **Navigation.** A tinted selected state in both apps; the learner navigation can be hidden, and the choice is remembered.

**Full overhaul (18 Nov), at Maurus's request: every screen now uses A's layout, with our Kobi.**
- **Shells.** The learner shell has a sticky top bar (wordmark, XP and streak, bell, profile menu), a fixed left navigation with section labels, and a right rail that pages fill with `<PageRail>`. Both side columns can be hidden. The staff shell has the same layout without Kobi.
- **Public pages.** A's top bar and footer are on the landing page, sign-in pages, verify, legal, offline and not-found.
- **New building blocks in `packages/ui/src/layout.tsx`.** `Wordmark`, `MonoLabel`, `PageHero`, `HeroStat`, `Panel`, `PanelHeading`, `RailCard`, `PreviewNotice` and `InverseBand`.
- **Rebuilt in A's layout.** Landing page, log in, sign up, reset password, home, track map, readiness, projects, achievements, billing and settings. Screens A doesn't have were converted to the same look: module, lessons, community, verify, portfolio, legal, offline, not-found, onboarding and every staff page.
- **Improvements over A.**
  - Headlines inside the app are smaller (at most 56px, against A's 86px), so the work starts on the first screen.
  - Labels are 12px, not 10px.
  - The amber status text and the teal pass AA.
  - The phone keeps a bottom bar.
  - Kobi stays off the billing page and the staff app (§20.3).
  - There is still only one main button per screen.
- **Departure from the spec.** Main buttons are dark ink, as in A. §18.1 gives that role to brand-primary (teal). Swapping `primary` and `accent` in `packages/ui/src/styles.ts` restores the spec. Kekeli should decide.

**Note for developers.** After changing `packages/ui/tailwind-preset.js`, restart the dev servers. Node caches the preset for the life of the process, so new colour classes are not generated until a restart.

**For:** Kekeli (approver), Johnson (design tokens and component library), er-nest07 (author of branch A), Maurus (shells, path, workspace, admin, CMS).

## What this proposes

The team has two frontends for Cohort Learn:

| | Branch | Author |
|---|---|---|
| **A** | `feature-m01-code-workspace` | er-nest07 |
| **B** | `feature/m00-frontend-import` | Maurus |

This plan keeps **B as the codebase** (its features, structure, backend wiring and security work) and changes B's **look to match A**: light surfaces, hairline borders, monospace section labels, a collapsible side navigation and a right-hand info panel. It keeps **B's Kobi** as the mascot. A's tests, CI workflow and the screens that only A has also move across.

The side-by-side comparison is at <https://claude.ai/artifact/AyHjqPxtLXjxn276iDkCgR> (private until shared).

## Why this combination works

- **A's design tokens are close to the spec.** A's surface, text and status colours are the §18.1 and §18.2 defaults almost value for value, and its dark theme matches the spec exactly. B's light theme (warm paper background, black ink outlines) is further from those defaults. Moving to A's look brings B closer to §18.
- **B's tokens are already the single source of style.** Every B component reads colours from `packages/ui/src/tokens.css` through the Tailwind preset. Changing the tokens and a handful of shared components restyles most screens at once, without editing every page.
- **The mascots line up.** Both apps name the same seven poses from §20.2 (`hello`, `hint`, `well-done`, `nest-complete`, `concerned`, `resting`, `focused`). Wherever A shows its Kobi, B's artwork can go in the same place.

## What not to copy from A

A's look should be rebuilt on B's tokens and components, not copied as CSS. Some of A's styling breaks the spec or fails accessibility checks:

| In A | Problem | Do instead |
|---|---|---|
| `globals.css`: 2,093 lines with 419 raw hex values | §18: "Nobody writes raw hex codes in components" | Express every colour as a token; style with the Tailwind preset |
| Brand teal `#08A7B5` for buttons, links and headline accents | 2.91:1 on white. Fails WCAG AA (4.5:1 for text, 3:1 for large text and UI parts), which §18.1 requires | Use `#0E7A84` (5.08:1 on white) for anything readable. Keep `#22C3D1` in dark mode (8.58:1) |
| Brand amber `#E6A62C` | 2.13:1 on white, so never usable as text | Use as a fill with dark text only (8.5:1), or keep B's Kobi yellow (see tokens) |
| Headlines of 58–94px inside the app | §18.2 sets Display at 32/40 and H1 at 24/32. Pushes content below the first screen, against §17.3 rule 1 ("the work is the hero") | §18.2 sizes inside the app. A larger hero only on the public landing page, if approved |
| 10px monospace labels, 12px navigation and button text | Below §18.2's 12px caption size; hard to read on phones | Labels at 12/16 (caption), navigation and buttons at 14px or more |
| DM Mono as a third typeface, loaded from Google Fonts | §18.2 names Inter and JetBrains Mono; §18.2 asks for self-hosted fonts | JetBrains Mono for labels. B already self-hosts Inter and JetBrains Mono through `@fontsource` |
| Two filled primary buttons on the dashboard | §17.3 rule 2: one primary action per screen | One primary; the rest secondary or ghost |
| Admin, mentor and authoring pages inside the learner app | §22.2 layout; §20.3 keeps Kobi off admin screens | Keep B's separate staff app |

## Design tokens

Values for `packages/ui/src/tokens.css` (light theme). The dark theme stays as it is: B's dark values are already the §18.1 defaults, and A's are the same.

| Token | B now | A | Proposed | Notes |
|---|---|---|---|---|
| `surface-base` | `#F5F2EA` (paper) | `#F7FAFB` | `#F7FAFB` | Page background |
| `surface-raised` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` | Cards, panels |
| `surface-sunken` | `#ECE8DE` | `#EEF1F5` | `#EEF1F5` | §18.1 default |
| `border-default` | `#D9D3C4` | `#DCE5E9` | `#DCE5E9` | Hairlines |
| `border-strong` | `#111827` (ink outlines) | `#C3D2D8` | `#C3D2D8` | Removes the black outlines |
| `text-primary` | `#111827` | `#0C1720` | `#0C1720` | 17.6:1 on page |
| `text-secondary` | `#5B6474` | `#63727C` | `#63727C` | 4.74:1 on page |
| `brand-primary` | `#1D4ED8` (placeholder) | `#08A7B5` | `#0E7A84` | A's teal, darkened to pass AA |
| `brand-primary-hover` | `#1E40AF` | `#0894A0` | about 10% darker than primary | Check contrast when set |
| `brand-secondary` | `#FFD127` (Kobi yellow) | `#E6A62C` | `#FFD127` | Matches B's Kobi (§20: "weaver birds are naturally yellow"); ink text on it is 12.2:1 |
| Status colours | §18.2 | §18.2 | unchanged | |
| Radius | 6 / 10 / 999 | 6 / 10 / 999 | unchanged | §18.3 |
| Shadow | hard offset shadows | one soft menu shadow | one soft shadow for menus and dialogs only | §18.3: flat by default |

Brand colours are still placeholders: §18.1 says the committee supplies Cohort's official values. The proposal only makes the placeholders match A's look and pass AA.

Also remove B's dotted page background, and keep the dark theme as the workspace default (§17.1).

## Patterns to adopt from A

Each one is a shared component in `packages/ui`, so screens use it rather than restyling themselves.

| Pattern | Where it goes in B | Rules |
|---|---|---|
| Monospace section label (`LEARNER HOME // TUE 17 NOV`) | New `Eyebrow` primitive | JetBrains Mono, 12/16, uppercase, `text-secondary` |
| Page header: label, title, one-line intro, optional accent word | New `PageHeader` primitive | Title at H1 24/32 (Display 32/40 on home only); accent word in `brand-primary`; header stays under about 120px tall |
| Hairline cards | `Card`, `Panel` restyle | 1px `border-default`, 10px radius, no shadow |
| Buttons | `Button` restyle | Primary: `brand-primary` fill with white text. Secondary: hairline outline. Ghost: text only. 14px or larger, 40px or taller |
| Collapsible left navigation ("Hide navigation") | `AppShell` | Collapses automatically on learning screens (§17.3 rule 1); remembers the choice per learner |
| Right info panel ("Hide rail") | `AppShell`, optional per page | Only on home, readiness and achievements; hidden on learning screens and below 1280px wide |
| Top bar | `AppShell` header | Keep B's XP, streak, notifications and sign-out (§17.3 rule 3). Add A's avatar menu (name, settings, sign out) |
| Detailed preview notices | New `PreviewNotice`, beside B's global "Demo data" banner | Shown on pages where actions are simulated; says what live mode will do |
| Landing page layout | `/welcome` | A's structure (hero, code window, readiness card, tracks, method, call to action, footer) with B's Kobi and B's copy |
| Log in, sign up, reset password | `(auth)` pages | Two columns on desktop (intro left, form right); one centred column on phones. B's checks, steps and error handling stay as they are |

## What stays from B

Everything functional:
- The monorepo layout and the separate staff app, with its sign-in and mandatory two-factor.
- The typed API client: mock, Django adapter, capabilities and generated types.
- The in-browser Python, SQL and JavaScript runners.
- Form checks on every field.
- Session handling with single-flight token refresh.
- Security headers.
- The production build guard against the mock.
- The size budget check.
- The winding track map (§19.1).
- Readiness tabs.
- Settings sections.
- Every screen B has.

## Mascot

- **Keep B's Kobi.** Use its artwork in `apps/learner/public/kobi/` and its component in `packages/ui/src/mascot.tsx`. Retire A's inline SVG bird.
- **Map the poses one to one.** Both apps use the §20.2 pose names, so anywhere A uses `<Kobi pose="hint" />` becomes B's `<Mascot pose="hint" />`.
- **Choose one way of showing Kobi's lines.** A shows them as a toast in the bottom-left corner; B shows a speech bubble beside the page header. Pick one for the whole app. Either way:
  - at most one bubble on screen (§20.3)
  - respect quiet mode
  - never on admin, payment or exam-room screens
  - never covering the main button on a phone
- **Final artwork is still outstanding.** §20.5 asks for a designer's SVG poses and Lottie animations. B's current artwork is a raster set that stands in until then.

## Steps

Each step is one short-lived branch and one pull request into `main` (§22.2). Each pull request needs:
- passing CI
- one approving review
- a description with before-and-after screenshots: desktop 1366×650 and phone 390×844, light and dark
- the security checklist ticked

| # | Branch | Owner | What | Done when |
|---|---|---|---|---|
| 0 | none | Kekeli | Approve B as the base and this direction. Answer the decisions below | Decisions recorded in this file |
| 1 | `feature/m00-frontend-import` (already pushed) | Maurus | Open the pull request for B. Review it as is, or after step 2 | Merged into `main` |
| 2 | `feature/m00-ci-tests` | Maurus, er-nest07 | Bring A's Vitest setup and CI workflow into the monorepo: lint, type-check, test, build, `check:size`. Trigger on every pull request and every branch. Rewrite A's test cases where the same rules exist in B (readiness gate, Kobi event-to-pose mapping, proctoring events, translations, form checks, token refresh) | CI runs green on `main` and blocks failing pull requests |
| 3 | `feature/m00-design-tokens` | Johnson, Maurus | New token values and Tailwind preset. Remove the dotted background and ink outlines. Restyle `Button`, `Card`, `Input`, `Tabs`, `Badge`, `Callout`, `ProgressBar`. Add `Eyebrow`, `PageHeader`, `PreviewNotice`. Add a lint rule that rejects raw hex in components | Every screen screenshotted; contrast pairs pass AA; size check passes |
| 4 | `feature/m00-learner-shell` | Maurus | Collapsible navigation, optional right panel, top bar with avatar menu | Learning screens give at least 70% of the width to content (§17.3) |
| 5 | `feature/m00-staff-shell` | Maurus | Same tokens and shell pattern in the staff app; no Kobi | Staff screens screenshotted |
| 6 | One branch per screen group | Screen owners | `PageHeader` and spacing per screen: home, learn, unit, readiness, achievements, projects, community, settings, billing | Each screen still fits 1366×650 without scrolling where it did before |
| 7 | `feature/m00-public-pages` | Johnson, Maurus | Landing page in A's layout with B's Kobi; two-column log in, sign up and reset password | Phone and desktop screenshots; sign-up flow still passes end to end |
| 8 | One branch per screen | Owners from the plan | Rebuild A's extra screens on B's API client: status page, maintenance page, labs catalogue, challenges. Hide each behind `api.capabilities` until its backend endpoint exists | Each screen works on mock data and stays hidden on the real API until its endpoint exists |

Doing the tokens and shared components first (step 3) means most screens change at once and the later steps are small. Credit er-nest07 in the description of every pull request that ports A's design or code.

## Decisions needed

| Decision | Who | Proposal |
|---|---|---|
| Base codebase: A or B | Kekeli | B, with A's look (this plan) |
| Brand colours | Committee (§18.1) | Placeholders `#0E7A84` (primary) and `#FFD127` (secondary) until the official values arrive |
| Wordmark | Kekeli, Johnson | A's "COHORT //" wordmark, with B's Kobi avatar beside it |
| Landing page headline size | Kekeli | Up to 56px on the landing page only; §18.2 sizes everywhere else |
| Log-in layout | Kekeli | Two columns on desktop, centred on phones |
| How Kobi speaks | Kekeli, Johnson | A's toast or B's header bubble, not both |
| Right info panel | Kekeli | Home, readiness and achievements only |

## Risks

- **Every screen changes.** Restyling through tokens and shared components keeps edits small, but screenshot every screen in light and dark, desktop and phone, at each step.
- **Other work in progress.** Small pull requests merged quickly reduce conflicts with ongoing feature work. Announce step 3 before it merges, because it touches shared components.
- **Phones.** §17.2 requires lessons, quizzes, progress and exams to work at 360px. A's two-column layouts and the right panel must stack or hide on small screens.
- **Contrast.** Re-check every text and background pair after step 3 (§18.1), including the dark theme and status chips.
