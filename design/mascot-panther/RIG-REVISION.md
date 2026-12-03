# Revision for rig/kobi-rig.svg (v1 review in rig/review-v1.png: top row on white, bottom on #0B0E14; states default, wave, cheer, worried, blink)

Keep the file, ids, pivots, palette and flat style. Fix these, editing only files in `rig/`:

1. **It reads as a bear, not a panther.** Make `ear-l`/`ear-r` triangular cat ears with softly rounded tips that point up and slightly out (like pose-sheet.png), not round discs. Narrow the head slightly at the cheeks and add a small cat-like cheek fluff point on each side of the face outline. Add three short whisker dots per side on the muzzle (`#C9D2E3`, r≈2.5). Keep the big head proportion.
2. **Cheer arms are hidden behind the head.** `arm-l-up` and `arm-r-up` must read clearly: raise them out to the sides in a V (fists at about x≈95 and x≈305, y≈170, outside the head silhouette), and move those two groups to be drawn after `head` so they are in front.
3. **Brows are invisible.** Draw `brows` in `#C9D2E3`, stroke 6, tilted up in the middle for a worried look.
4. **Blink lids** cover the eye fully when scaled to 1 but must stay within the eye ellipse: shape each lid as the top half-to-full of the eye ellipse (same rx/ry), fill `#1B2131`, with a 4px `#C9D2E3` lash line along its lower edge.
5. **Logo:** replace the arrow/house mark on the chest with a bold white "C" (an open ring, stroke 10, opening to the right), centred at about 200 272, radius 13.
6. Give the tail a thicker, smoother S-curve ending in a curl, and make it peek out on the viewer's left more (it is currently half hidden by the leg).

Then re-render: write `rig/preview.png` if you can, otherwise skip it. Update `rig/NOTES.md` (pivots that changed, anything you could not do).
