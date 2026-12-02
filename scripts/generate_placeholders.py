#!/usr/bin/env python3
"""Generate clean geometric placeholders for HWH work slots. No typography, not real work."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "assets/placeholders"
OUT.mkdir(parents=True, exist_ok=True)
W, H = 1600, 1200
PALETTES = {
    "illo-jingjing":  ((231,239,232), (31,92,72), (247,243,234)),
    "illo-juese":     ((242,214,214), (196,106,74), (247,243,234)),
    "brand-yiting":   ((241,232,216), (31,92,72), (247,243,234)),
    "brand-proposal": ((247,243,234), (196,106,74), (241,232,216)),
    "poster-tennis":  ((20,18,16), (231,239,232), (31,92,72)),
    "poster-series":  ((196,106,74), (241,232,216), (20,18,16)),
}

def ring(d, cx, cy, r, color, w=18):
    d.ellipse((cx-r, cy-r, cx+r, cy+r), outline=color, width=w)
    d.ellipse((cx-r*0.45, cy-r*0.45, cx+r*0.45, cy+r*0.45), fill=color)

def make(bg, accent, paper, variant):
    im = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(im)
    if variant == 0:
        d.rectangle((0, 0, 36, H), fill=accent)
        d.rectangle((0, H-36, W, H), fill=accent)
        d.rounded_rectangle((180, 260, 620, 980), radius=28, outline=accent, width=10)
        d.rounded_rectangle((250, 620, 400, 980), radius=12, fill=paper, outline=accent, width=8)
        ring(d, 1240, 860, 140, accent, 16)
    else:
        d.rectangle((W-36, 0, W, H), fill=accent)
        d.rounded_rectangle((120, 120, W-120, H-120), radius=48, outline=accent, width=12)
        d.polygon([(900, 220), (1380, 420), (1380, 980), (900, 780)], fill=paper)
        ring(d, 420, 420, 160, accent, 18)
        d.ellipse((200, 700, 520, 1020), outline=accent, width=12)
    return im

if __name__ == "__main__":
    for name, cols in PALETTES.items():
        for var, suffix in ((0, "a"), (1, "b")):
            dest = OUT / f"{name}-{suffix}.jpg"
            make(*cols, var).save(dest, "JPEG", quality=90, optimize=True)
            print(dest)
