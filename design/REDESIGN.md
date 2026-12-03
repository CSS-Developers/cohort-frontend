# Cohort Learn redesign: "Kente Pop"

December 2026. Branch `feature/ux-teen-redesign`, built on top of `docs/m15-frontend-handover` (PRs #2 to #5).

## Why

The learner app worked: pages loaded, nothing overflowed on phones, and contrast passed. But it looked like a tool for working professionals: monospace labels such as `SEC // 01`, hairline borders, a black primary button, and copy about certification on every screen. Our learners are 12 to 25, mostly on phones. This redesign keeps every screen, rule and API call, and changes how the product looks, reads and responds to touch.

## What the research said

| Source | Finding | What we did |
|---|---|---|
| Duolingo teardowns ([Blake Crosley](https://blakecrosley.com/guides/design/duolingo), [Vmobify](https://vmobify.com/blog/how-duolingo-grew)) | The streak drives return visits. Short lessons lower the cost of starting. Mistakes get gentle feedback, never a red error screen. Buttons have a thick bottom edge and "press" when tapped. | Streak card with this week's days on home; flame in the top bar; a daily XP goal; chunky buttons with a 4px lip; green and red answer sheets that slide up with Kobi. |
| Duolingo path | One winding path of round nodes makes progress feel like a game map. | The track map is now a snake of round, pressable week nodes with a "Start" tag and Kobi beside the current week. |
| NN/g teen research, Gen Z app guides | Teens judge quickly, expect bottom navigation, light and dark mode, and little typing. | Bottom bar with big icons and an active pill; answer tiles instead of small radio buttons; dark mode kept. |
| LeetCode mobile critiques | Desktop layouts squeezed onto phones, with tiny buttons and a cramped editor. | The workspace keeps its Task / Code / Output tabs on phones, now as large pill tabs, with Run and Submit as full-size buttons. |
| Mimo, Sololearn | Tap-first exercises suit phones. | Lettered A/B/C answer tiles with a 56px minimum height. |
| Kaggle Learn | A short tutorial followed by an exercise, with progress always visible. | The lesson flow is unchanged; a thicker progress bar now sits in the focus header. |

## Design decisions

- **Type:** Nunito Variable for the learner app (rounded and friendly, still easy to read at small sizes). JetBrains Mono only for code. The staff app keeps Inter.
- **Colour:** teal stays the brand (`#0B7A85`, 5.1:1 with white). Kobi yellow `#FFC81E` marks XP and rewards, flame orange marks streaks, gem violet marks quests and leagues. Correct and wrong answers use pale green and pale red sheets with dark text. Every text pair passes WCAG AA; the lowest is teal on its wash at 4.57:1.
- **Shape:** 20px cards, 16px tiles, 12px inputs and buttons, 2px outlines. Pressable things have a solid darker "lip" (a flat offset, not a blurred shadow) and drop onto it when tapped.
- **Labels:** small bold uppercase sans in place of monospace eyebrows.
- **Motion:** short and optional: the sheet slides up, a wrong answer shakes, and the flame flickers. All of it is off under reduced motion and data saver.
- **Kobi:** stays the guide, redrawn by Codex as a flat yellow weaver bird with a dark outline and a teal and amber kente scarf (`design/mascot-codex/`). Nine poses, including the new `streak` and `coding`, plus the head used for the favicon and app icons. `tools/kobi/kobi_from_poses.py` rebuilds the WebP files.

## Screens changed

| Area | Change |
|---|---|
| Tokens, Tailwind preset, primitives (`packages/ui`) | New palette and roles, radii, lip shadows, buttons, inputs, tabs, progress bar, chips, dialogs, callouts and code blocks. All screens inherit these. |
| App shell | Streak and XP in the top bar link to achievements; the desktop sidebar uses large, bold items; the phone bottom bar has an active pill and safe-area padding. |
| Home | Kobi greeting, one big Up next card, streak week, daily XP goal (10, 20, 30 or 50, saved on the device) and quests from real badge progress. |
| Track map | Coloured level banners, a snake path with round nodes, and compact locked levels. |
| Lesson | Lettered answer tiles, a sticky Check button, and a feedback sheet with Kobi and XP. |
| Focus header | Close button, title over a thick progress bar, streak and XP. |
| Landing | New hero with a phone mock-up of a real lesson, colourful track tiles, a "feels like a game" section, and the same honest access and certificate rules. |
| Onboarding, achievements, auth, assessments | Answer tiles, pill tabs, and the mono eyebrow and tight-tracking sweep. |

Nothing here invents data. Streak days, XP, goals and quests come from `/me/streak`, `/me/xp` and `/me/badges`. The daily goal target is a local preference until the backend stores one.

## Accessibility

`python tools/ux-crawl/axe_signed_in.py` signs in and runs axe (WCAG 2.2 AA) on the landing, sign-up, home, track map, lesson, code workspace, achievements, projects and settings, in light and dark, at 390px and 1440px. Result on this branch: 0 serious or critical issues.

## How to check it

```bash
pnpm dev                                    # learner on :3000
python tools/ux-crawl/crawl.py --label after  # signs in, follows every link, phone + desktop screenshots
python tools/ux-crawl/crawl.py --only mobile --paths "/,/learn/cybersecurity,/units/u-201"
```

The crawler writes screenshots and `report.md` to `tools/ux-crawl/out/<label>/`. For each screen it reports horizontal overflow on phones, tap targets under 44px, text under 12px and console errors.

## Still to do

- Get committee sign-off on the new Kobi, then commission the vector master and Lottie files (§20.5).
- Store the daily goal on the server, so it follows the learner across devices.
- Get the official brand colours from the committee, then re-run `design/contrast.py`.
