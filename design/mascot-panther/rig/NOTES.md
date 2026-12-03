# Kobi rig notes

The layered rig is in `kobi-rig.svg`. The preview page is drafted in `preview.html`; the four inline previews use the same viewBox and state changes are intended to be expressed only through `display` attributes.

## Moving-part pivots

- `tail`: 132 338
- `leg-l`: 181 350
- `leg-r`: 237 350
- `body`: 200 275
- `arm-l`: 145 245
- `arm-r`: 255 245
- `arm-r-wave`: 255 245
- `arm-l-up`: 145 245
- `arm-r-up`: 255 245
- `head`: 200 190
- `ear-l`: 119 115
- `ear-r`: 281 115
- `face`: 200 190
- `eyes`: 200 145
- `eye-l`: 169 137
- `eye-r`: 231 137
- `pupil-l`: no pivot (circle, not a moving-part group)
- `pupil-r`: no pivot (circle, not a moving-part group)
- `lid-l`: 168 105
- `lid-r`: 232 105
- `eyes-happy`: 200 140
- `brows`: 200 110
- `mouth-smile`: 200 191
- `mouth-small`: 200 190
- `mouth-o`: 200 193
- `mouth-wide`: 200 190

## Revision v2

- Reworked `ear-l` and `ear-r` into rounded triangular cat ears; narrowed the face at the cheeks and added cheek-fluff points.
- Added three `#C9D2E3` whisker dots per side.
- Moved `arm-l-up` and `arm-r-up` after `head` and raised the fists outward to the cheer pose.
- Made worried brows visible in `#C9D2E3` with 6px strokes.
- Rebuilt blink lids to cover the full eye ellipse with a 4px lower lash line.
- Replaced the chest mark with a white open-ring `C`.
- Thickened and reshaped the tail into a smoother S-curve with a curl that peeks farther viewer-left.

No moving-part pivots changed; all existing `data-pivot` values are preserved.

`preview.png` was not rendered because no browser or SVG rasterizer is installed in the workspace.
