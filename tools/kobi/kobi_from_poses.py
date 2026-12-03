"""Build the app's Kobi files from the 1024px transparent pose PNGs (design/mascot-panther/).

Each pose is trimmed to its content, centred on a square canvas with a little padding and bottom
alignment (so grounded poses stand on the same line), then saved as WebP at 128/256/512 px.
The head-only avatar is saved at 32/64/96 px, and the PWA icons are rebuilt from it on a cobalt tile.

Usage: python tools/kobi/kobi_from_poses.py design/mascot-panther apps/learner/public
Needs Pillow.
"""
import sys
from pathlib import Path

from PIL import Image

POSES = ["hello", "hint", "well-done", "nest-complete", "concerned", "resting", "focused", "streak", "coding", "thinking", "ready"]
# App icon tile: Build Mode cobalt (#3B5BDB).
TILE = (59, 91, 219, 255)


def square(im: Image.Image, pad: float = 0.04, bottom: bool = True) -> Image.Image:
    im = im.crop(im.getbbox())
    side = int(max(im.size) * (1 + 2 * pad))
    out = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    x = (side - im.width) // 2
    y = side - im.height - int(side * pad) if bottom else (side - im.height) // 2
    out.alpha_composite(im, (x, y))
    return out


def main(src: Path, public: Path) -> None:
    kobi = public / "kobi"
    kobi.mkdir(parents=True, exist_ok=True)
    for name in POSES:
        sq = square(Image.open(src / f"{name}.png").convert("RGBA"))
        for w in (128, 256, 512):
            sq.resize((w, w), Image.LANCZOS).save(kobi / f"{name}-{w}.webp", "WEBP", quality=88, method=6)
        print("pose", name, (kobi / f"{name}-128.webp").stat().st_size, "bytes at 128px")
    head = square(Image.open(src / "avatar.png").convert("RGBA"), pad=0.02, bottom=False)
    for w in (32, 64, 96):
        head.resize((w, w), Image.LANCZOS).save(kobi / f"avatar-{w}.webp", "WEBP", quality=90, method=6)
    # PWA and favicon: Kobi's head on a cobalt tile (maskable gets extra safe-zone padding).
    icons = public / "icons"
    for size, name, inset in ((64, "favicon-64.png", 0.08), (192, "icon-192.png", 0.1), (512, "icon-512.png", 0.1), (512, "icon-maskable-512.png", 0.22)):
        canvas = Image.new("RGBA", (size, size), TILE)
        h = int(size * (1 - 2 * inset))
        canvas.alpha_composite(head.resize((h, h), Image.LANCZOS), ((size - h) // 2, (size - h) // 2))
        canvas.convert("RGB").save(icons / name)
    print("avatar and icons done")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
