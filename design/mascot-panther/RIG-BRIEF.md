# Brief for Codex: a layered, animatable SVG of the Cohort panther (Kobi)

Context: `pose-sheet.png` and the pose PNGs in this folder are the approved character (black panther cub, cobalt hoodie with a white C logo, light outline, blue paw pads, long curled tail). The app now needs the **same character as a clean vector rig** that code can animate, in the style of CodeSignal's mascot Cosmo: **very simple flat shapes, few details, big head on a small body (about 45% of the height is head), thick clean outline, no texture, no gradients.** Simpler than the PNGs: drop fur tufts, whisker clutter and fold detail; keep the face, ears, hoodie, logo, paws, sneakers and tail.

## Deliverable 1: `rig/kobi-rig.svg`
- Hand-written SVG, `viewBox="0 0 400 480"`, character standing, front-facing, centred, feet on y≈470.
- Flat fills only. Colours: body `#1B2131`, muzzle/inner ear `#2A3146`, outline `#C9D2E3` (stroke 6, round joins, drawn as a stroke on the outer silhouette shapes), hoodie `#3B5BDB`, hoodie shade `#2F4AC0`, paw pads `#7C93FF`, eye white `#FFFFFF`, pupil `#0B0E14`, mouth `#E2536B`, tongue `#FF8FA3`, sneaker white `#F4F6FB` with cobalt `#3B5BDB` accents.
- **Every moving part is its own `<g>` with exactly these ids**, drawn back to front, and each with a `data-pivot="x y"` attribute giving its rotation point in viewBox units:
  - `tail` (pivot where it meets the body)
  - `leg-l`, `leg-r` (with sneakers)
  - `body` (hoodie torso + logo; no arms)
  - `arm-l` (character's right, viewer's left, hanging down, pivot at shoulder)
  - `arm-r` (viewer's right, pivot at shoulder) and a second version `arm-r-wave` (raised, paw open showing the blue pad), hidden with `display="none"`
  - `arm-l-up`, `arm-r-up` (both raised fists for cheering), hidden
  - `head` (pivot at neck) containing:
    - `ear-l`, `ear-r` (pivots at their bases)
    - `face` (head shape, muzzle, nose)
    - `eyes` containing `eye-l`, `eye-r` (white + pupil, pupils as their own `pupil-l`, `pupil-r` circles so they can move), and `lid-l`, `lid-r` (body-coloured shapes covering each eye, scaled to 0 height by default via `transform="scale(1 0)"` about the eye's top, used for blinking)
    - `eyes-happy` (two upward arcs, for happy-closed eyes), hidden
    - `brows` (two small arcs), hidden by default
    - mouths, only `mouth-smile` visible by default: `mouth-smile` (open grin with two small fangs and a tongue), `mouth-small` (closed smile), `mouth-o` (small worried "o"), `mouth-wide` (big cheer), the others hidden.
- No `<style>`, no CSS classes, no scripts, no external references, no filters. Valid SVG that renders in a browser.

## Deliverable 2: `rig/preview.html`
A plain HTML page that inlines `kobi-rig.svg` four times side by side on a split white / `#0B0E14` background, showing: default; waving (`arm-r-wave` shown, `arm-r` hidden); cheering (both `-up` arms + `eyes-happy` + `mouth-wide`); worried (`mouth-o` + `brows`). Only `display` attributes change between them.

## Deliverable 3: `rig/preview.png`
A screenshot of that page if you can render one; otherwise skip it and say so in `rig/NOTES.md`.

## Deliverable 4: `rig/NOTES.md`
List every id with its pivot, and anything you could not do.

Do not edit any file outside `design/mascot-panther/rig/`. Do not run the app or install packages.
