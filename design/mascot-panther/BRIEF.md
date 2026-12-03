# Brief for Codex: recreate the Cohort panther mascot

Cohort Learn teaches tech skills (cybersecurity, Python, SQL, web) to students aged 12 to 25, mostly on phones. The mascot appears all over the app, like Duo in Duolingo: empty screens, errors, loading, celebrations, streaks, the learning path.

The owner drew a concept sheet for a new mascot: a **black panther cub in a blue hoodie**. It is in `../mascot/` (the only image file in that folder). Study it closely. Your job is to **recreate this character properly as a clean, consistent pose set**. Keep the character recognisably the same: same species, face, big eyes, friendly grin with small fangs, hoodie, long curled tail, blue paw pads. Do not invent a different character.

## What to fix compared to the concept sheet
1. **One consistent model.** Same head size, eye shape, ear shape, body proportions and outfit in every pose. In the sheet some poses wear a hoodie with a backpack and others a T-shirt: use the **hoodie in every pose**, no backpack except in `hello`.
2. **Works in dark mode.** The app's dark background is `#0B0E14`. A pure-black panther disappears on it. Use a very dark navy body (`#1B2131`), slightly lighter navy for muzzle/inner ears/belly (`#2A3146`), and a **2px-equivalent light rim/outline `#C9D2E3`** around the whole silhouette (or a soft light edge highlight), so it reads on both white and `#0B0E14`.
3. **Brand colour.** Hoodie in cobalt `#3B5BDB` with a slightly darker shade `#2F4AC0` for folds. Paw pads `#7C93FF`. Accent yellow `#FFC233` for sparkles/stars/props only.
4. **Logo on the chest:** a small simple white mark, the "C" from the concept sheet simplified to a flat white C shape. Same size and position in every pose where the chest is visible.
5. **No Ghanaian/kente decoration, no scarf.**
6. Flat illustration style: flat fills plus at most one shade per colour, clean outlines. No gradients, no 3D render look, no texture. Same line weight in every pose.
7. Personality: friendly, encouraging, a little cheeky, **never angry or shaming** (the "Studying / Focused" face in the sheet looks grumpy: make it calm and concentrated instead).
8. Readable at 48 px: strong silhouette, big eyes.

## Deliverables (put everything in THIS folder: `design/mascot-panther/`)
Use your image generation tool. Each pose is one **1024x1024 PNG with a transparent background**, the full character centred, nothing cropped, no text, no labels, no background shapes or blobs (props are fine):

| File | Pose (from the sheet where it exists) |
|---|---|
| `hello.png` | Welcome: standing, waving one paw, holding a yellow book, backpack on (the big hero pose) |
| `hint.png` | Pointing one paw up with a small yellow lightbulb above, bright idea face |
| `well-done.png` | Success: both fists up, cheering, eyes happy-closed, small yellow burst lines |
| `nest-complete.png` | Achievement: holding a yellow star trophy, small yellow laurel sprigs |
| `concerned.png` | Error: worried but kind, small sweat drop, looking at a laptop with a warning sign (not scared, not sad) |
| `resting.png` | Rest: curled up asleep, small "z z" shapes |
| `focused.png` | Studying: sitting, writing in an open book, calm concentrated face |
| `streak.png` | Holding a small orange-yellow flame in both paws, proud smile |
| `coding.png` | Loading: sitting typing on a dark laptop, content smile |
| `thinking.png` | Empty: paw on chin, looking up, small yellow "?" |
| `ready.png` | All good: thumbs up, wink, small yellow sparkle |
| `avatar.png` | Head only, front facing, friendly smile, centred (used at 24 to 96 px) |

Also:
- `pose-sheet.png`: every pose on one sheet, on a **split background (left half white, right half `#0B0E14`)** so both light and dark mode can be checked.
- `NOTES.md`: the exact hex colours you used and anything you could not do.

## Transparency
Image generators often fake transparency. Generate each pose on a flat pure green `#00FF00` background, then key it out with a soft matte and despill, and check that all four corners are fully transparent and that no green fringe is left on the outline. (This worked well for the last mascot set.) Keep scratch files in `.imagegen-tmp/` inside this folder.

Do not edit any file outside `design/mascot-panther/`. Do not run the app or install packages.
