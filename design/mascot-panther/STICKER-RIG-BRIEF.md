# Brief for Codex: cut the approved sticker poses into animatable layers (cutout animation)

The owner prefers the detailed sticker art (`hello.png`, `thinking.png`, ... in this folder, 1024x1024 RGBA, transparent background, light outline) over a simplified vector. We want the **sticker art itself** to move: tail sways, head tilts, waving arm waves, cheering arms pump, eyes blink, props bob. The app will animate it with CSS transforms, cutout-style (like Spine / Rive / After Effects puppet layers). Your job is to split each pose into layers.

## Do these three poses first: `hello`, `thinking`, `well-done`

For each pose write a folder `sticker-rig/<pose>/` containing:

1. **Full-canvas layers**, each a 1024x1024 RGBA PNG in the same coordinate space as the source, so stacking them in order with no offsets reproduces `<pose>.png` exactly (pixel-identical where nothing moves):
   - `tail.png`: the tail only.
   - `body.png`: everything else that does not move separately (legs, sneakers, torso, hoodie, backpack, any arm that stays put, and held props that move with the body such as the book).
   - `head.png`: head with ears, face, whiskers, the hood edge that belongs to the head if any. Pivot at the neck.
   - `arm-*.png`: each arm that should move on its own in this pose (hello: the waving arm `arm-wave.png`; well-done: `arm-l.png` and `arm-r.png`, both raised; thinking: the paw on the chin `arm-chin.png` may stay in `body.png` if cutting it would look wrong; say which you chose).
   - `prop.png` (only if the pose has a free-floating prop such as the "?" in thinking, or sparkles): the prop alone.
   - `blink.png`: the eyes drawn **closed** (curved lid lines in the same style, filled with the face colour so the open eyes are fully hidden), positioned exactly over the eyes, transparent elsewhere. It must sit on top of `head.png` and move with the head.
2. **Fill what is hidden**: where a moving part covers something (body behind the head, torso behind the waving arm, hip behind the tail), the layer underneath must be painted in plausibly in the same style, a few pixels past every edge, so rotating a part by up to ±15° never reveals a hole or a transparent gap. Keep the light sticker outline around the **outer silhouette** of the composite only: no outline seams across the joint where a part meets the body (overlap the joint so it reads as one character).
3. `rig.json`:
   ```json
   { "pose": "hello", "size": 1024,
     "layers": [ {"name": "tail", "file": "tail.png", "pivot": [x, y]}, {"name": "body", ...}, ... ],
     "notes": "..." }
   ```
   Layers listed back to front. `pivot` is the joint in source pixels: tail root, neck, shoulder, prop centre. `blink.png` has the same pivot as the head and is listed right after it with `"follows": "head"`.
4. `check.png`: the composite of all layers (blink hidden) next to the source, plus a third panel with the head rotated 10°, the moving arm(s) rotated 15° and the tail rotated 12°, so seams and holes are visible. Make this with Python/Pillow.

Use Pillow to cut and composite, and your image generation/editing to paint in hidden areas and to draw `blink.png`, matching the existing linework, colours and shading exactly. Do not redraw or restyle the character: the visible pixels must stay the owner's approved art.

Write `sticker-rig/NOTES.md`: per pose, what you cut, pivots, what you painted in, and anything that looks wrong. Only write inside `sticker-rig/`. Do not run the app or install packages (Pillow and numpy are fine if already installed).
