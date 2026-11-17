"""Cut the Kobi pose sheets into transparent WebP poses, the avatar and the PWA icons.

Usage: python -I kobi_cut.py <sheet.png> <out_dir> <preview_dir> [<sheet2.png>]

sheet.png  : the 1536x1024 eight-pose sheet.
sheet2.png : optional 1280x640 sheet with the Hint (lightbulb) and Focused (glasses) poses;
             its poses replace the stand-ins from the first sheet.
Needs Pillow and numpy. Copy the .webp files to apps/learner/public/kobi/ and the
icon PNGs to apps/learner/public/icons/.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sheet_path, out_dir, prev_dir = map(Path, sys.argv[1:4])
sheet2_path = Path(sys.argv[4]) if len(sys.argv) > 4 else None
out_dir.mkdir(parents=True, exist_ok=True)
prev_dir.mkdir(parents=True, exist_ok=True)


def dilate(m, r):
    out = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            out |= np.roll(np.roll(m, dy, 0), dx, 1)
    return out


def cutout(path):
    """White background and pale lavender ground shadows -> transparent, with clean edges."""
    rgb = np.asarray(Image.open(path).convert("RGB")).astype(np.int16)
    H, W, _ = rgb.shape
    mn, mx = rgb.min(axis=2), rgb.max(axis=2)
    R, G, B = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    lavender_shadow = (B >= R) & (B >= G) & (mn >= 175) & ((mx - mn) <= 78)  # zz glyphs are mn<=170, kept
    bglike = ((mn > 200) & ((mx - mn) < 45)) | lavender_shadow
    # .copy(): fromarray can share read-only numpy memory, and floodfill then silently does nothing.
    mask = Image.fromarray(np.where(bglike, 255, 0).astype(np.uint8), "L").copy()
    seeds = [(x, 0) for x in range(W)] + [(x, H - 1) for x in range(W)] + [(0, y) for y in range(H)] + [(W - 1, y) for y in range(H)]
    for s in seeds:
        if mask.getpixel(s) == 255:
            ImageDraw.floodfill(mask, s, 128)
    # Also seed from clearly bluish shadow pixels, so pockets enclosed by toes and shadow are cleared.
    # Pure white (eye whites, book pages) is not bluish, so it stays.
    strict_lav = lavender_shadow & ((B - R) >= 12)
    for y, x in zip(*np.nonzero(strict_lav)):
        if mask.getpixel((int(x), int(y))) == 255:
            ImageDraw.floodfill(mask, (int(x), int(y)), 128)
    bg = np.asarray(mask) == 128

    # Edge band: colour-to-alpha against white, so anti-aliased edges leave no halo on dark screens.
    band = dilate(bg, 2) & ~bg
    alpha = np.where(bg, 0.0, 1.0)
    col = rgb.astype(np.float64)
    a_band = np.clip(((255.0 - col) / 255.0).max(axis=2), 0.0, 1.0)
    alpha = np.where(band, a_band, alpha)
    safe_a = np.where(alpha > 0.02, alpha, 1.0)[..., None]
    unmixed = np.clip(255.0 - (255.0 - col) / safe_a, 0, 255)
    col = np.where(band[..., None], unmixed, col)
    return Image.fromarray(np.dstack([col, alpha * 255.0]).round().astype(np.uint8), "RGBA")


# Rough boxes (x0, y0, x1, y1), trimmed to content below.
BOXES = {  # first sheet, 1536x1024
    "hint": (15, 30, 370, 510),          # standing, alert lines   (stand-in, replaced by sheet 2)
    "well-done": (380, 40, 815, 455),    # jumping, both wings up  -> Well done
    "focused": (760, 50, 1175, 520),     # perched on a branch     (stand-in, replaced by sheet 2)
    "nest-complete": (1140, 5, 1535, 530),  # in the woven nest   -> Nest complete
    "concerned": (20, 540, 350, 985),    # "?" puzzled             -> Concerned but kind
    "resting": (672, 600, 1034, 975),    # asleep, zz              -> Resting
    "hello": (1045, 545, 1425, 985),     # wing up, wink           -> Hello (waving)
}
# Not used: the grumpy pose (row 2, col 2). The brief says Kobi "never shames" (§20.1).
BOXES2 = {  # second sheet, 1280x640
    "hint": (40, 0, 660, 640),           # pointing up, lightbulb  -> Hint (lightbulb)
    "focused": (680, 40, 1240, 640),     # reading glasses, book   -> Focused (reading glasses)
}
# Pieces of neighbouring poses that fall inside a box (sheet coordinates), cleared before trimming.
CLEAR = {
    "well-done": [(755, 360, 815, 455)],
    "focused": [(760, 0, 822, 300), (1140, 180, 1180, 340)],
    "nest-complete": [(1140, 380, 1185, 530)],
}


def crop_pose(full, box, clear=()):
    region = full.copy()
    for rect in clear:
        region.paste((0, 0, 0, 0), rect)
    out = region.crop(box)
    # No pose has real white near its feet: clear near-white flecks left between toes.
    arr = np.asarray(out).copy()
    h = arr.shape[0]
    tail = arr[int(h * 0.85):]
    c = tail[..., :3].astype(np.int16)
    fleck = (c.min(axis=2) > 205) & ((c.max(axis=2) - c.min(axis=2)) < 40)
    tail[..., 3] = np.where(fleck, 0, tail[..., 3])
    arr[int(h * 0.85):] = tail
    return Image.fromarray(arr, "RGBA")


def trim(img, pad=8):
    a = np.asarray(img)[..., 3]
    ys, xs = np.nonzero(a > 10)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    return img.crop((max(0, x0 - pad), max(0, y0 - pad), min(img.width, x1 + pad), min(img.height, y1 + pad)))


def square_bottom(img):
    """Square canvas, content centred horizontally and sitting on the bottom edge."""
    s = max(img.width, img.height)
    canvas = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    canvas.paste(img, ((s - img.width) // 2, s - img.height), img)
    return canvas


def save_sizes(img, name, widths):
    for w in widths:
        img.resize((w, w), Image.LANCZOS).save(out_dir / f"{name}-{w}.webp", "WEBP", quality=82, method=6)
    img.resize((256, 256), Image.LANCZOS).save(prev_dir / f"{name}.png")


full = cutout(sheet_path)
poses = {name: crop_pose(full, box, CLEAR.get(name, [])) for name, box in BOXES.items()}
if sheet2_path:
    full2 = cutout(sheet2_path)
    poses.update({name: crop_pose(full2, box) for name, box in BOXES2.items()})
for name, img in poses.items():
    save_sizes(square_bottom(trim(img)), name, (128, 256, 512))

# Head-only avatar from the front-facing pose, for sizes up to 32px (readable at 24px, §20.1).
head = trim(full.crop((104, 40, 350, 300)), pad=6)
s = max(head.size)
hc = Image.new("RGBA", (s, s), (0, 0, 0, 0))
hc.paste(head, ((s - head.width) // 2, (s - head.height) // 2), head)
save_sizes(hc, "avatar", (32, 64, 96))


# PWA icons (§21.2: "its own icon (Kobi)"): head on the dark surface colour.
def icon(size, inset):
    bgc = Image.new("RGBA", (size, size), (15, 20, 32, 255))
    inner = int(size * inset)
    h = hc.resize((inner, inner), Image.LANCZOS)
    bgc.paste(h, ((size - inner) // 2, (size - inner) // 2), h)
    return bgc.convert("RGB")


icon(192, 0.78).save(out_dir / "icon-192.png", optimize=True)
icon(512, 0.78).save(out_dir / "icon-512.png", optimize=True)
icon(512, 0.60).save(out_dir / "icon-maskable-512.png", optimize=True)  # inside the 80% safe zone
icon(64, 0.84).save(out_dir / "favicon-64.png", optimize=True)

total = sum(p.stat().st_size for p in out_dir.glob("*.webp"))
print("webp files:", len(list(out_dir.glob("*.webp"))), "total KB:", round(total / 1024, 1))
