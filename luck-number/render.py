#!/usr/bin/env python3
"""Renders "Luck Number" — a 12.5 s Roblox-style blocky animated short.

Story: a teenager with a glowing red "0" above their head stands in a crowded
school hallway surrounded by popular kids with glowing green "100"s. They
sneeze — the 0 glitches and explodes into a giant golden "9999" with sparkles.
Everyone freezes. Whip-pan zoom on the shocked face, "Part 2?" at the bottom,
ending on the peak so the clip loops straight back into the opening shot.

Look: chunky box-built characters with per-face shading, bright flat lighting,
perspective checker floor, colourful locker wall, ceiling light panels, glowing
numbers, speed lines and sparkles — all drawn procedurally in PIL at 2x and
composited in numpy at 1080x1920, 60 fps.

Narration lines live in luck_voices.py (edge-tts); score and effects in
luck_audio.py.    python3 luck-number/render.py --stills | --full
"""
import argparse
import importlib.util
import json
import math
import multiprocessing
import os
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT / "floating-kingdom"))
import story_audio as sa  # noqa: E402  (mix voices under music)
import luck_audio  # noqa: E402

FPS = 60
DURATION = 12.5
N_FRAMES = int(round(FPS * DURATION))
FW, FH = 1080, 1920
SS = 2
CACHE = {}
FONT_PATH = ROOT / "floating-kingdom" / "fonts" / "Poppins-Bold.ttf"

# shot table: (start, end, name)
SHOTS = [(0.0, 2.6, "wide"), (2.6, 4.6, "close0"), (4.6, 6.4, "sneeze"),
         (6.4, 9.2, "aftermath"), (9.2, 12.5, "face")]
SNEEZE_T = 5.42
BOOM_T = 5.78

CAPTIONS = [
    (0.10, 1.50, "in this world, everyone is born with a luck number", False),
    (1.55, 2.55, "floating over their head.", False),
    (2.70, 4.05, "most kids at my school have a 100…", False),
    (4.15, 5.60, "…while i was stuck at a big fat 0", True),
    (5.90, 7.65, "everyone laughed at me — until i sneezed…", False),
    (7.95, 10.10, "…and my luck glitched to", False),
    (10.15, 11.60, "9,999", True),
    (9.80, 12.45, "Part 2?", "small"),
]


# --------------------------------------------------------------------------- helpers
def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def ss(e0, e1, x):
    return float(smoothstep(e0, e1, x))


def A(c, a=1.0):
    return (int(max(0, min(255, c[0]))), int(max(0, min(255, c[1]))), int(max(0, min(255, c[2]))),
            int(max(0.0, min(1.0, a)) * 255))


def shade(c, k=0.28):
    return tuple(c[i] * (1.0 - k) for i in range(3))


def lit(c, k=0.18):
    return tuple(c[i] + (255 - c[i]) * k for i in range(3))


def blend(arr, rgba, cx, cy, scale=1.0, alpha=1.0, angle=0.0):
    im = rgba
    if abs(angle) > 0.4:
        im = im.rotate(angle, resample=Image.BICUBIC, expand=True)
    if abs(scale - 1.0) > 1e-3:
        w = max(1, int(round(im.width * scale)))
        h = max(1, int(round(im.height * scale)))
        im = im.resize((w, h), Image.BILINEAR)
    sp = np.asarray(im, np.float32) / 255.0
    sh, sw = sp.shape[:2]
    dh, dw = arr.shape[:2]
    x0 = int(round(cx - sw / 2.0))
    y0 = int(round(cy - sh / 2.0))
    ax0, ay0 = max(0, x0), max(0, y0)
    ax1, ay1 = min(dw, x0 + sw), min(dh, y0 + sh)
    if ax1 <= ax0 or ay1 <= ay0:
        return
    s = sp[ay0 - y0:ay1 - y0, ax0 - x0:ax1 - x0]
    a = s[..., 3:4] * alpha
    arr[ay0:ay1, ax0:ax1] = arr[ay0:ay1, ax0:ax1] * (1.0 - a) + s[..., :3] * a


def add_gauss(arr, cx, cy, radius, color, strength):
    h, w = arr.shape[:2]
    r = int(radius * 2.7) + 1
    x0, y0 = int(cx) - r, int(cy) - r
    x1, y1 = x0 + 2 * r + 1, y0 + 2 * r + 1
    if x1 <= 0 or y1 <= 0 or x0 >= w or y0 >= h or strength == 0.0:
        return
    ax0, ay0 = max(x0, 0), max(y0, 0)
    ax1, ay1 = min(x1, w), min(y1, h)
    xs = np.arange(ax0, ax1, dtype=np.float32)
    ys = np.arange(ay0, ay1, dtype=np.float32)
    gx = np.exp(-((xs - cx) / radius) ** 2)
    gy = np.exp(-((ys - cy) / radius) ** 2)
    arr[ay0:ay1, ax0:ax1] += (np.outer(gy, gx) * strength)[..., None] * np.asarray(color, np.float32)


class Pen:
    def __init__(self, d, s=SS):
        self.d = d
        self.s = s

    def _p(self, x, y):
        return (x * self.s, y * self.s)

    def rect(self, x0, y0, x1, y1, fill):
        self.rrect(x0, y0, x1, y1, 0.0, fill)

    def rrect(self, x0, y0, x1, y1, rad, fill):
        if x1 <= x0 or y1 <= y0:
            return
        rad = max(0.0, min(rad, (x1 - x0) * 0.5 - 0.1, (y1 - y0) * 0.5 - 0.1))
        p0 = self._p(x0, y0)
        p1 = self._p(x1, y1)
        self.d.rounded_rectangle([p0[0], p0[1], p1[0], p1[1]], radius=rad * self.s, fill=fill)

    def poly(self, pts, fill):
        self.d.polygon([self._p(x, y) for x, y in pts], fill=fill)

    def circle(self, cx, cy, r, fill):
        self.ellipse(cx, cy, r, r, fill)

    def ellipse(self, cx, cy, rx, ry, fill):
        x, y = self._p(cx, cy)
        self.d.ellipse([x - rx * self.s, y - ry * self.s, x + rx * self.s, y + ry * self.s], fill=fill)

    def line(self, pts, fill, width):
        self.d.line([self._p(x, y) for x, y in pts], fill=fill,
                    width=max(1, int(round(width * self.s))), joint="curve")

    def glow(self, cx, cy, r, c, strength=0.5, steps=7):
        for i in range(steps):
            f = 1.0 - i / steps
            a = int(120.0 * strength * (f ** 1.8))
            if a > 0:
                self.circle(cx, cy, r * f, A(c, a / 255.0))


def make_sprite(w, h, fn, ss_=SS):
    img = Image.new("RGBA", (int(w * ss_), int(h * ss_)), (0, 0, 0, 0))
    d = ImageDraw.Draw(img, "RGBA")
    fn(Pen(d, ss_), w, h)
    return img.resize((int(w), int(h)), Image.LANCZOS)


def text_sprite(text, size, fill=(255, 255, 255), stroke=(22, 18, 32), stroke_w=9):
    font = ImageFont.truetype(str(FONT_PATH), size * 2)
    tmp = ImageDraw.Draw(Image.new("RGBA", (8, 8), (0, 0, 0, 0)))
    tw = int(tmp.textlength(text, font=font)) + stroke_w * 4 + 24
    th = int(size * 2 * 1.35) + stroke_w * 4 + 24
    img = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.text((tw // 2, th // 2), text, font=font, anchor="mm", fill=fill + (255,),
           stroke_width=stroke_w * 2, stroke_fill=stroke + (255,))
    return img.resize((tw // 2, th // 2), Image.LANCZOS)


# --------------------------------------------------------------------------- hallway background
def _make_hallway():
    Wb, Hb = FW, FH

    def fn(pen, w, h):
        # back wall
        pen.rect(0, 0, w, h, A((226, 236, 252), 1.0))
        pen.rect(0, 0.105 * h, w, 0.13 * h, A((196, 210, 236), 1.0))
        pen.rect(0, 0.63 * h, w, 0.655 * h, A((190, 206, 234), 1.0))
        # ceiling
        pen.rect(0, 0, w, 0.105 * h, A((246, 249, 255), 1.0))
        for i in range(3):
            lx = (0.14 + i * 0.29) * w
            pen.rrect(lx, 0.022 * h, lx + 0.2 * w, 0.078 * h, 10, A((255, 255, 246), 1.0))
            pen.rrect(lx + 6, 0.03 * h, lx + 0.2 * w - 6, 0.07 * h, 8, A((255, 252, 224), 0.9))
        # floor: perspective checker tiles
        vy = 0.655 * h
        rows = 7
        for r in range(rows):
            t0 = (r / rows) ** 1.65
            t1 = ((r + 1) / rows) ** 1.65
            y0 = vy + (h - vy) * t0
            y1 = vy + (h - vy) * t1
            ncol = 7
            for c in range(ncol):
                xa = -0.2 * w + (w * 1.4) * (c / ncol) + (0.2 * w * t0)
                xb = -0.2 * w + (w * 1.4) * ((c + 1) / ncol) + (0.2 * w * t0)
                xa2 = -0.2 * w + (w * 1.4) * (c / ncol) + (0.2 * w * t1)
                xb2 = -0.2 * w + (w * 1.4) * ((c + 1) / ncol) + (0.2 * w * t1)
                col = (244, 246, 252) if (r + c) % 2 == 0 else (212, 218, 236)
                pen.poly([(xa, y0), (xb, y0), (xb2, y1), (xa2, y1)], A(col, 1.0))
        # locker bank on the back wall
        cols = [(59, 130, 246), (239, 68, 68), (34, 197, 94), (245, 158, 11),
                (168, 85, 247), (34, 197, 94), (239, 68, 68), (59, 130, 246)]
        lw = 0.098 * w
        for i, col in enumerate(cols):
            x0 = 0.03 * w + i * (lw + 0.012 * w)
            y0 = 0.20 * h
            y1 = 0.615 * h
            pen.rrect(x0, y0, x0 + lw, y1, 10, A(shade(col, 0.35), 1.0))
            pen.rrect(x0 + 4, y0 + 4, x0 + lw - 4, y1 - 4, 8, A(col, 1.0))
            pen.rrect(x0 + 4, y0 + 4, x0 + lw * 0.35, y1 - 4, 8, A(lit(col, 0.25), 0.55))
            for k in range(4):
                pen.rrect(x0 + lw * 0.22, y0 + 0.022 * h + k * 12, x0 + lw * 0.78, y0 + 0.022 * h + k * 12 + 5, 2,
                          A(shade(col, 0.5), 0.85))
            pen.rrect(x0 + lw * 0.70, y0 + 0.165 * h, x0 + lw * 0.82, y0 + 0.195 * h, 3, A((240, 244, 252), 0.95))
        # door between lockers (centre) and banner above
        pen.rrect(0.415 * w, 0.29 * h, 0.585 * w, 0.655 * h, 12, A((30, 64, 120), 1.0))
        pen.rrect(0.425 * w, 0.30 * h, 0.575 * w, 0.645 * h, 10, A((64, 128, 214), 1.0))
        pen.rrect(0.47 * w, 0.34 * h, 0.53 * w, 0.42 * h, 8, A((176, 214, 255), 0.9))
        pen.circle(0.56 * w, 0.48 * h, 9, A((250, 220, 120), 1.0))
        pen.rrect(0.37 * w, 0.145 * h, 0.63 * w, 0.215 * h, 14, A((222, 60, 60), 1.0))
        pen.rrect(0.378 * w, 0.152 * h, 0.622 * w, 0.208 * h, 10, A((250, 84, 70), 1.0))
        star = []
        for k in range(10):
            rr = 15 if k % 2 == 0 else 7
            aa = -math.pi / 2 + k * math.pi / 5
            star.append((0.5 * w + rr * 1.6 * math.cos(aa), 0.18 * h + rr * math.sin(aa)))
        pen.poly(star, A((255, 226, 96), 1.0))
        pen.circle(0.42 * w, 0.18 * h, 9, A((255, 226, 96), 0.95))
        pen.circle(0.58 * w, 0.18 * h, 9, A((255, 226, 96), 0.95))
        # wall highlights and soft corner shading
        for i in range(5):
            pen.rect(0, 0, w, 0.02 * h, A((255, 255, 255), 0.0))
        pen.rect(0, 0.63 * h, w, 0.64 * h, A((150, 168, 204), 0.8))
    return make_sprite(Wb, Hb, fn)


# --------------------------------------------------------------------------- blocky characters
def _make_kid(shirt, hair, pose="down", hair_style="messy", glasses=False, shoes=(44, 44, 56),
              pants=(52, 64, 110), sparkle_eyes=False, hoodie=False):
    Wk, Hk = 260, 470

    def fn(pen, w, h):
        cx = w / 2.0
        fy = h - 14.0
        skin = (255, 214, 16)
        skin_d = (214, 168, 10)
        # legs
        for side in (-1, 1):
            lx0 = cx + side * 8
            lx1 = cx + side * 46
            x0, x1 = min(lx0, lx1), max(lx0, lx1)
            pen.rrect(x0, fy - 150, x1, fy - 8, 6, A(shade(pants, 0.34), 0.98))
            pen.rrect(x0 + 3, fy - 150, x1 - 8, fy - 10, 5, A(pants, 0.99))
            pen.rrect(x0, fy - 26, x1 + 4, fy, 8, A(shoes, 0.99))
            pen.rrect(x0, fy - 26, x1 + 4, fy - 14, 4, A(lit(shoes, 0.18), 0.6))
        # torso
        pen.rrect(cx - 54, fy - 322, cx + 54, fy - 146, 10, A(shade(shirt, 0.36), 0.99))
        pen.rrect(cx - 50, fy - 318, cx + 50, fy - 150, 8, A(shirt, 0.99))
        pen.rrect(cx - 48, fy - 316, cx - 20, fy - 152, 8, A(lit(shirt, 0.22), 0.55))
        pen.rrect(cx + 26, fy - 316, cx + 50, fy - 152, 8, A(shade(shirt, 0.28), 0.55))
        if hoodie:
            pen.rrect(cx - 26, fy - 214, cx + 26, fy - 168, 8, A(shade(shirt, 0.18), 0.9))
            pen.line([(cx - 12, fy - 300), (cx - 12, fy - 252)], A((250, 250, 250), 0.95), 4)
            pen.line([(cx + 12, fy - 300), (cx + 12, fy - 252)], A((250, 250, 250), 0.95), 4)
        # arms by pose
        def arm(side, x_in, y_in, x_out, y_out):
            x0, x1 = sorted((x_in, x_out))
            y0, y1 = sorted((y_in, y_out))
            pad = 20 if abs(x_out - x_in) < abs(y_out - y_in) else 0
            pen.rrect(min(x0, x0), y0, x1 + 40, y1, 9, A(shade(shirt, 0.36), 0.98))
            pen.rrect(x0 + 3, y0 + 3, x1 + 34, y1 - 3, 8, A(shirt, 0.99))
            hx = x_in + (x_out - x_in) * 0.85
            hy = y_in + (y_out - y_in) * 0.85
            pen.rrect(hx - 16, hy - 8, hx + 24, hy + 32, 8, A(skin_d, 0.98))
            pen.rrect(hx - 12, hy - 6, hx + 20, hy + 26, 7, A(skin, 0.99))
            _ = pad
        if pose == "down":
            arm(-1, cx - 84, fy - 312, cx - 84, fy - 190)
            arm(1, cx + 44, fy - 312, cx + 44, fy - 190)
        elif pose == "laugh":
            arm(-1, cx - 88, fy - 310, cx - 70, fy - 208)
            arm(1, cx + 66, fy - 310, cx + 48, fy - 208)
        elif pose == "point":
            pen.rrect(cx + 40, fy - 316, cx + 150, fy - 268, 9, A(shade(shirt, 0.36), 0.98))
            pen.rrect(cx + 43, fy - 313, cx + 146, fy - 271, 8, A(shirt, 0.99))
            pen.rrect(cx + 138, fy - 314, cx + 176, fy - 266, 9, A(skin, 0.99))
            arm(-1, cx - 84, fy - 312, cx - 84, fy - 190)
        elif pose == "shock":
            arm(-1, cx - 96, fy - 318, cx - 118, fy - 404)
            arm(1, cx + 58, fy - 318, cx + 76, fy - 404)
        elif pose == "sneeze":
            arm(-1, cx - 72, fy - 312, cx - 56, fy - 222)
            arm(1, cx + 30, fy - 312, cx + 16, fy - 222)
        # head block (tilted slightly when sneezing)
        hdx = 10 if pose == "sneeze" else 0
        hy0 = fy - 452
        hy1 = fy - 324
        pen.rrect(cx - 64 + hdx, hy0 + 4, cx + 64 + hdx, hy1 + 4, 12, A(skin_d, 0.99))
        pen.rrect(cx - 60 + hdx, hy0, cx + 60 + hdx, hy1, 10, A(skin, 0.99))
        pen.rrect(cx - 58 + hdx, hy0 + 2, cx - 14 + hdx, hy0 + 40, 8, A(lit(skin, 0.45), 0.7))
        # hair
        if hair_style == "messy":
            for (ox, oy, ww, hh) in ((-58, -16, 44, 26), (-36, -28, 52, 26), (-4, -32, 48, 24),
                                     (26, -26, 44, 24), (50, -14, 30, 26), (-64, 6, 18, 34), (58, 6, 16, 30)):
                pen.rrect(cx + hdx + ox, hy0 + oy, cx + hdx + ox + ww, hy0 + oy + hh, 8, A(hair, 0.99))
        elif hair_style == "spiky":
            for i in range(5):
                bx = cx + hdx - 58 + i * 26
                pen.poly([(bx, hy0 + 4), (bx + 26, hy0 + 4), (bx + 13, hy0 - 30)], A(hair, 0.99))
            pen.rrect(cx + hdx - 62, hy0 - 4, cx + hdx + 62, hy0 + 18, 8, A(hair, 0.99))
        elif hair_style == "bob":
            pen.rrect(cx + hdx - 66, hy0 - 6, cx + hdx + 66, hy0 + 30, 14, A(hair, 0.99))
            pen.rrect(cx + hdx - 70, hy0 + 8, cx + hdx - 50, hy1 + 14, 10, A(hair, 0.99))
            pen.rrect(cx + hdx + 50, hy0 + 8, cx + hdx + 70, hy1 + 14, 10, A(hair, 0.99))
        elif hair_style == "cap":
            pen.rrect(cx + hdx - 64, hy0 - 12, cx + hdx + 64, hy0 + 26, 14, A(hair, 0.99))
            pen.rrect(cx + hdx + 30, hy0 + 14, cx + hdx + 92, hy0 + 34, 8, A(shade(hair, 0.25), 0.99))
        # face
        ey = hy0 + 78
        if glasses:
            pen.rrect(cx + hdx - 52, ey - 18, cx + hdx + 52, ey + 18, 6, A((32, 32, 44), 0.96))
            for sx in (-26, 26):
                pen.rrect(cx + hdx + sx - 20, ey - 12, cx + hdx + sx + 20, ey + 12, 5, A((120, 190, 255), 0.9))
        if pose == "sneeze":
            for sx in (-24, 24):
                pen.line([(cx + hdx + sx - 12, ey + 2), (cx + hdx + sx + 12, ey - 2)], A((26, 22, 30), 0.98), 7)
            pen.ellipse(cx + hdx, ey + 52, 16, 20, A((40, 24, 30), 0.97))
        else:
            for sx in (-24, 24):
                if sparkle_eyes:
                    pen.circle(cx + hdx + sx, ey, 16, A((255, 255, 255), 0.99))
                    pen.circle(cx + hdx + sx + 2, ey + 2, 9, A((40, 30, 40), 0.99))
                    pen.circle(cx + hdx + sx - 5, ey - 6, 5, A((255, 255, 255), 1.0))
                    pen.circle(cx + hdx + sx + 8, ey + 6, 3, A((255, 255, 255), 0.95))
                else:
                    pen.rrect(cx + hdx + sx - 10, ey - 12, cx + hdx + sx + 10, ey + 12, 6, A((26, 22, 30), 0.98))
                    pen.circle(cx + hdx + sx - 4, ey - 6, 4, A((255, 255, 255), 0.95))
            if pose in ("shock",):
                pen.ellipse(cx + hdx, ey + 52, 20, 16, A((40, 24, 30), 0.97))
            elif pose == "laugh":
                pen.poly([(cx + hdx - 26, ey + 34), (cx + hdx + 26, ey + 34), (cx + hdx + 18, ey + 62),
                          (cx + hdx - 18, ey + 62)], A((40, 24, 30), 0.96))
            elif pose == "point":
                pen.line([(cx + hdx - 16, ey + 44), (cx + hdx, ey + 52), (cx + hdx + 16, ey + 40)],
                         A((40, 24, 30), 0.95), 7)
            else:
                pen.line([(cx + hdx - 16, ey + 50), (cx + hdx, ey + 42), (cx + hdx + 16, ey + 50)],
                         A((40, 24, 30), 0.95), 7)
        # brows
        if pose in ("point", "laugh"):
            pen.line([(cx + hdx - 40, ey - 30), (cx + hdx - 12, ey - 24)], A((26, 22, 30), 0.95), 6)
            pen.line([(cx + hdx + 40, ey - 30), (cx + hdx + 12, ey - 24)], A((26, 22, 30), 0.95), 6)
        else:
            pen.line([(cx + hdx - 40, ey - 34), (cx + hdx - 12, ey - 30)], A((26, 22, 30), 0.95), 6)
            pen.line([(cx + hdx + 40, ey - 34), (cx + hdx + 12, ey - 30)], A((26, 22, 30), 0.95), 6)

    return make_sprite(Wk, Hk, fn)


def _make_banana():
    def fn(pen, w, h):
        pts = []
        for k in range(11):
            a = math.pi * (0.12 + 0.76 * k / 10.0)
            pts.append((w * 0.5 + (w * 0.46) * math.cos(a), h * 0.30 + (h * 0.72) * math.sin(a)))
        for k in range(10, -1, -1):
            a = math.pi * (0.12 + 0.76 * k / 10.0)
            pts.append((w * 0.5 + (w * 0.34) * math.cos(a), h * 0.44 + (h * 0.58) * math.sin(a)))
        pen.poly(pts, A((250, 214, 40), 1.0))
        pen.poly([(p[0] + 6, p[1] - 6) for p in pts[1:12]], A((255, 240, 120), 0.7))
        pen.rrect(w * 0.84, h * 0.13, w * 0.94, h * 0.24, 5, A((96, 70, 40), 0.98))
    return make_sprite(120, 150, fn)


# --------------------------------------------------------------------------- captions
def _wrap(text, font, probe, max_w):
    words = text.split()
    lines, cur = [], ""
    for wd in words:
        tr = (cur + " " + wd).strip()
        if probe.textlength(tr, font=font) <= max_w or not cur:
            cur = tr
        else:
            lines.append(cur)
            cur = wd
    if cur:
        lines.append(cur)
    return lines


def _build_captions():
    probe = ImageDraw.Draw(Image.new("RGB", (8, 8)))
    out = []
    for t0, t1, text, accent in CAPTIONS:
        small = accent == "small"
        size = 44 if small else (64 if accent else 56)
        font = ImageFont.truetype(str(FONT_PATH), size)
        lines = _wrap(text, font, probe, int(FW * 0.84))
        img = Image.new("RGBA", (FW, FH), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        line_h = int(size * 1.22)
        cy = int(FH * (0.815 if small else 0.205))
        y = cy - (line_h * len(lines)) // 2
        fill = (255, 232, 84, 255) if accent is True else ((255, 255, 255, 255) if small else (255, 255, 255, 255))
        for line in lines:
            d.text((FW // 2, y), line, font=font, anchor="mm", fill=fill,
                   stroke_width=8 if not small else 6, stroke_fill=(16, 12, 26, 255))
            y += line_h
        a = np.asarray(img, np.float32) / 255.0
        rows = np.where(a[..., 3].max(axis=1) > 0.004)[0]
        y0 = max(0, int(rows.min()) - 60)
        y1 = min(FH, int(rows.max()) + 60)
        out.append((t0, t1, y0, y1, np.ascontiguousarray(a[y0:y1])))
    return out


# --------------------------------------------------------------------------- assets
def build():
    if "B" in CACHE:
        return CACHE["B"]
    B = {}
    B["hall"] = _make_hallway()
    B["me_norm"] = _make_kid((232, 64, 52), (92, 58, 36), "down", hoodie=True)
    B["me_nerv"] = _make_kid((232, 64, 52), (92, 58, 36), "down", hoodie=True)
    B["me_sneeze"] = _make_kid((232, 64, 52), (92, 58, 36), "sneeze", hoodie=True)
    B["me_shock"] = _make_kid((232, 64, 52), (92, 58, 36), "shock", hoodie=True)
    B["me_wow"] = _make_kid((232, 64, 52), (92, 58, 36), "shock", hoodie=True, sparkle_eyes=True)
    B["kid_point"] = _make_kid((64, 196, 126), (250, 212, 70), "point", "spiky")
    B["kid_laugh"] = _make_kid((72, 150, 246), (40, 40, 56), "laugh", "bob")
    B["kid_cap"] = _make_kid((236, 110, 200), (226, 60, 70), "shock", "cap", glasses=True)
    B["kid_banana"] = _make_kid((250, 170, 60), (120, 70, 40), "down", "spiky")
    B["banana"] = _make_banana()
    B["n0"] = text_sprite("0", 120, fill=(255, 255, 255), stroke=(90, 10, 16), stroke_w=10)
    B["n100"] = text_sprite("100", 92, fill=(255, 255, 255), stroke=(10, 80, 34), stroke_w=9)
    B["n9999"] = text_sprite("9999", 190, fill=(255, 222, 70), stroke=(96, 54, 6), stroke_w=12)
    B["achoo"] = text_sprite("ACHOO!", 108, fill=(255, 255, 255), stroke=(190, 30, 30), stroke_w=10)
    B["sweat"] = make_sprite(36, 52, lambda pen, w, h: (
        pen.poly([(w * 0.5, 2), (w * 0.9, h * 0.62), (w * 0.1, h * 0.62)], A((150, 224, 255), 1.0)),
        pen.circle(w * 0.5, h * 0.66, w * 0.40, A((150, 224, 255), 1.0)),
        pen.circle(w * 0.38, h * 0.58, w * 0.14, A((255, 255, 255), 0.85))), ss_=2)
    B["caps"] = _build_captions()
    rng = np.random.default_rng(1212)
    n = 90
    B["spark"] = dict(
        a=rng.uniform(0, 6.283, n).astype(np.float32),
        v=rng.uniform(260, 1300, n).astype(np.float32),
        sz=rng.uniform(3.0, 9.0, n).astype(np.float32),
        ph=rng.uniform(0, 6.283, n).astype(np.float32),
        c=rng.integers(0, 2, n),
    )
    B["cols"] = np.asarray([(1.0, 0.86, 0.42), (1.0, 0.96, 0.78)], np.float32)
    CACHE["B"] = B
    return B


# --------------------------------------------------------------------------- frame
def shot_of(t):
    for i, (t0, t1, name) in enumerate(SHOTS):
        if t < t1:
            return i, name, t - t0, t1 - t0
    return len(SHOTS) - 1, SHOTS[-1][2], t - SHOTS[-1][0], SHOTS[-1][1] - SHOTS[-1][0]


def camera(shot, u, t):
    """Returns zoom, centre x/y, shake x/y for the current shot."""
    sh_x = 0.0
    sh_y = 0.0
    if shot == 0:
        z, cx, cy = 1.0 + 0.035 * ss(0, 2.6, u), 0.50, 0.50
    elif shot == 1:
        k = ss(0, 2.0, u)
        z, cx, cy = 1.42 + 0.10 * k, 0.435, 0.455
    elif shot == 2:
        k = ss(0, 1.8, u)
        z, cx, cy = 1.30 + 0.08 * k, 0.44, 0.47
    elif shot == 3:
        k = ss(0, 2.8, u)
        z, cx, cy = 1.08 + 0.14 * k, 0.50, 0.50
    else:
        k = ss(0, 1.4, u)
        z, cx, cy = 1.50 + 0.18 * k, 0.435, 0.50
    dt = t - BOOM_T
    if dt >= 0:
        amp = math.exp(-dt / 0.30) * 30.0 + 2.0
        sh_x = amp * math.sin(t * 61.0)
        sh_y = amp * math.cos(t * 53.0 + 0.7)
    return z, cx, cy, sh_x, sh_y


def render_frame(f):
    t = f / FPS
    B = CACHE["B"]
    shot, name, u, span = shot_of(t)
    zoom, cx, cy, shx, shy = camera(shot, u, t)
    # background crop-resize (cheap camera)
    w = FW / zoom
    h = FH / zoom
    l = min(max(0.0, cx * FW - w / 2.0), FW - w)
    tp = min(max(0.0, cy * FH - h / 2.0), FH - h)
    bg = B["hall"].resize((FW, FH), Image.BILINEAR, box=(l, tp, l + w, tp + h)).convert("RGB")
    arr = np.asarray(bg, np.float32) / 255.0

    def P(wx, wy):   # world -> screen
        return ((wx - cx * FW) * zoom + FW / 2.0 + shx, (wy - cy * FH) * zoom + FH / 2.0 + shy)

    def draw(rgba, wx, wy, scale=1.0, alpha=1.0, angle=0.0):
        x, y = P(wx, wy)
        blend(arr, rgba, x, y, scale * zoom, alpha, angle)

    def num(kind, sprite, wx, wy, scale, glow_col, glow_k=1.0, wobble=0.0):
        sc = scale * zoom * (1.0 + wobble)
        x, y = P(wx, wy)
        draw(sprite, wx, wy, scale * (1.0 + wobble), 1.0)
        add_gauss(arr, x, y, 86.0 * sc, glow_col, 0.55 * glow_k)

    # ---- actors per shot (world coords: 1080x1920)
    me_x, me_y = 430.0, 1420.0
    kids = [(760.0, 1330.0, 1.22, "kid_point"), (196.0, 1150.0, 0.86, "kid_laugh"),
            (920.0, 1170.0, 0.86, "kid_cap")]
    crowd = [(332.0, 1180.0, 0.70, "kid_laugh"), (600.0, 1195.0, 0.66, "kid_point")]
    if shot == 0:
        # laughing kids pointing at the start (mid-action hook)
        for i, (kx, ky, ks, sp) in enumerate(crowd):
            draw(B[sp], kx, ky + 4.0 * math.sin(t * 3.0 + i), ks, 0.95)
        for i, (kx, ky, ks, sp) in enumerate(kids):
            bob = 10.0 * abs(math.sin(t * 5.0 + i * 1.3))
            draw(B[sp], kx, ky - bob, ks)
            num("100", B["n100"], kx, ky - 470 * ks + 60 * ks - bob, ks * 0.62, (0.20, 0.95, 0.42),
                0.9 + 0.1 * math.sin(t * 6.0 + i), 0.03 * math.sin(t * 7.0 + i))
        # banana easter egg, front right corner
        draw(B["kid_banana"], 1028.0, 1352.0, 0.80)
        draw(B["banana"], 1070.0, 1212.0, 1.05, 1.0, 18.0)
        draw(B["me_norm"], me_x, me_y + 5.0 * math.sin(t * 2.2), 0.98, 1.0, 1.5 * math.sin(t * 1.8))
        num("0", B["n0"], me_x, me_y - 482, 0.95, (1.0, 0.22, 0.20), 0.95 + 0.25 * math.sin(t * 4.0))
    elif shot == 1:
        # close on the red 0 and the nervous kid
        for i, (kx, ky, ks, sp) in enumerate(kids):
            draw(B[sp], kx, ky, ks * 1.05)
            num("100", B["n100"], kx, ky - 425 * ks + 20, ks * 0.62, (0.20, 0.95, 0.42), 0.85)
        jit = 2.5 * math.sin(t * 38.0)
        draw(B["me_nerv"], me_x + jit, me_y, 1.0)
        num("0", B["n0"], me_x, me_y - 484, 1.05 + 0.04 * math.sin(t * 9.0), (1.0, 0.22, 0.20),
            0.95 + 0.30 * math.sin(t * 6.0), 0.02 * math.sin(t * 11.0))
        sy_ = (u * 300.0) % 90.0
        draw(B["sweat"], me_x + 74.0, me_y - 400.0 + sy_, 0.9, 1.0 - 0.5 * (sy_ / 90.0))
    elif shot == 2:
        # sneeze build-up -> ACHOO -> glitch -> explosion
        for i, (kx, ky, ks, sp) in enumerate(crowd):
            draw(B[sp], kx, ky, ks, 0.95)
        for i, (kx, ky, ks, sp) in enumerate(kids):
            draw(B[sp], kx, ky, ks)
            num("100", B["n100"], kx, ky - 470 * ks + 60 * ks, ks * 0.62, (0.20, 0.95, 0.42), 0.85)
        build = ss(0.0, SNEEZE_T - 4.6, u)
        if t < SNEEZE_T:
            draw(B["me_nerv"], me_x, me_y - 10.0 * build, 0.98, 1.0, -3.0 * build)
            num("0", B["n0"], me_x, me_y - 472 + 10 * build, 0.9 + 0.05 * build, (1.0, 0.22, 0.20),
                0.9 + 0.4 * build, 0.03 * build * math.sin(u * 26.0))
        elif t < BOOM_T:
            k = (t - SNEEZE_T) / (BOOM_T - SNEEZE_T)
            draw(B["me_sneeze"], me_x, me_y - 6.0, 1.0, 1.0, -6.0 * math.sin(math.pi * k))
            num("0", B["n0"], me_x, me_y - 472, 0.95 + 0.10 * k, (1.0, 0.30, 0.24),
                1.1 + 0.8 * k, 0.12 * k * math.sin(u * 48.0))
        else:
            draw(B["me_wow"], me_x, me_y, 1.0)
            dt = t - BOOM_T
            flash = math.exp(-dt / 0.22)
            add_gauss(arr, *P(me_x, me_y - 470), 520.0 * zoom, (1.0, 0.86, 0.42), 1.3 * flash + 0.35)
            # expanding rings
            for k, (rr0, sp, col, st) in enumerate(((90, 1500, (1.0, 0.88, 0.5), 0.9), (60, 950, (1.0, 0.72, 0.28), 0.7))):
                rad = (rr0 + dt * sp) * zoom
                if rad < 1700:
                    gx, gy = P(me_x, me_y - 440)
                    yy, xx = np.mgrid[0:FH:4, 0:FW:4].astype(np.float32)
                    d = np.sqrt((xx - gx) ** 2 + (yy - gy) ** 2)
                    ring = np.exp(-((d - rad) / (30.0 * zoom)) ** 2) * max(0.0, st - dt * 0.5)
                    r4 = np.stack([ring, ring, ring], axis=-1)[..., 0]
                    for c in range(3):
                        up = np.repeat(np.repeat(r4, 4, axis=0), 4, axis=1)
                        arr[..., c] += up[:FH, :FW] * col[c]
    elif shot == 3:
        # everyone frozen and staring; the golden 9999 hangs over the kid
        for i, (kx, ky, ks, sp) in enumerate(crowd):
            draw(B[sp], kx, ky, ks, 0.95)
        for i, (kx, ky, ks, sp) in enumerate(kids):
            sp2 = "kid_cap" if i == 2 else ("kid_laugh" if i == 0 else "kid_point")
            draw(B[sp2], kx, ky, ks * 1.06)
            num("100", B["n100"], kx, ky - 470 * ks + 60 * ks - 8.0, ks * 0.60, (0.20, 0.95, 0.42),
                0.55 + 0.2 * math.sin(t * 7.0 + i), -0.02)
        draw(B["kid_banana"], 1028.0, 1352.0, 0.80)
        draw(B["banana"], 1070.0, 1212.0, 1.05, 1.0, 18.0)
        draw(B["me_wow"], me_x, me_y)
        pop = 1.0 + 0.55 * math.exp(-u / 0.16)
        num("9999", B["n9999"], me_x + 10.0, me_y - 560.0, 0.86 * pop, (1.0, 0.80, 0.30),
            1.25 + 0.25 * math.sin(t * 5.0), 0.015 * math.sin(t * 9.0))
    else:
        # whip-pan zoom onto the shocked face
        draw(B["me_wow"], me_x, me_y, 1.02)
        num("9999", B["n9999"], me_x + 6.0, me_y - 590.0, 0.80, (1.0, 0.80, 0.30),
            1.2 + 0.2 * math.sin(t * 5.0))

    # ---- gold sparkles after the explosion
    if t >= BOOM_T:
        dt = t - BOOM_T
        sp = B["spark"]
        bx, by = me_x, me_y - 470.0
        for i in range(len(sp["a"])):
            r = sp["v"][i] * (1.0 - math.exp(-dt * 2.2)) / 2.2
            ang = float(sp["a"][i])
            x = bx + math.cos(ang) * r
            y = by + math.sin(ang) * r * 0.9 + 240.0 * dt * dt
            tw = 0.55 + 0.45 * math.sin(t * 9.0 + float(sp["ph"][i]) * 3.0)
            a = max(0.0, 1.0 - dt / 4.2) * tw
            if a <= 0.02:
                continue
            sx_, sy_ = P(x, y)
            if -20 < sx_ < FW + 20 and -20 < sy_ < FH + 20:
                add_gauss(arr, sx_, sy_, float(sp["sz"][i]) * zoom, B["cols"][int(sp["c"][i])], 0.85 * a)

    # ---- ACHOO pop
    if SNEEZE_T <= t < BOOM_T + 0.35:
        k = (t - SNEEZE_T) / 0.35
        sc = 0.6 + 0.55 * min(k, 1.0)
        x, y = P(me_x + 150.0, me_y - 560.0)
        blend(arr, B["achoo"], x, y, sc * zoom, min(1.0, k * 4.0) * (1.0 - max(0.0, (t - BOOM_T) / 0.35)),
              12.0 * math.sin(t * 30.0) * 0.3)

    # ---- whip-pan blur at the start of the face shot
    if shot == 4 and u < 0.26:
        k = 1.0 - u / 0.26
        for sft in (1, 2, 3, 4, 5):
            arr += np.roll(arr, int(k * sft * 46.0), axis=1) * (0.5 / sft) * k

    # ---- captions (pop-up bold with outline), plus "Part 2?"
    for t0, t1, y0, y1, o in B["caps"]:
        if t < t0 or t > t1:
            continue
        a = ss(0.0, 0.10, t - t0) * ss(0.0, 0.10, t1 - t)
        if a <= 0.0:
            continue
        seg = arr[y0:y1]
        oa = o[..., 3:4] * a
        seg[:] = seg * (1.0 - oa) + o[..., :3] * oa

    arr = np.clip(arr, 0.0, 1.0)
    return (arr * 255.0 + 0.5).astype(np.uint8).tobytes()


def _worker_frame(f):
    return render_frame(f)


def frame_array(f):
    return np.frombuffer(render_frame(f), np.uint8).reshape(FH, FW, 3)


# --------------------------------------------------------------------------- entry points
def render_stills(out_dir, max_side=960):
    build()
    prev = Path(out_dir) / "preview"
    prev.mkdir(parents=True, exist_ok=True)
    keys = [("luck1-hall", 1.2), ("luck2-zero", 3.6), ("luck3-sneeze", 5.45),
            ("luck4-boom", 5.95), ("luck5-frozen", 7.8), ("luck6-face", 10.9)]
    for name, t in keys:
        f = int(round(t * FPS))
        t0 = time.time()
        im = Image.fromarray(frame_array(f))
        im.thumbnail((max_side, max_side * 16 // 9), Image.LANCZOS)
        im.save(prev / f"{name}.jpg", quality=88)
        print(f"[still] {name}.jpg  t={t:.2f}s  frame={f}  {time.time() - t0:.2f}s")
    print("[stills] done")


def render_video(out_path, wav_path, workers):
    build()
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error", "-stats",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{FW}x{FH}", "-r", str(FPS), "-i", "-",
        "-i", str(wav_path),
        "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-pix_fmt", "yuv420p",
        "-profile:v", "high", "-level", "4.2", "-x264-params", "keyint=120:min-keyint=30:ref=4",
        "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-shortest", "-movflags", "+faststart", str(out_path),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    ctx = multiprocessing.get_context("fork")
    pool = ctx.Pool(workers)
    t0 = time.time()
    done = 0
    try:
        for data in pool.imap(_worker_frame, range(N_FRAMES), chunksize=4):
            proc.stdin.write(data)
            done += 1
            if done % 120 == 0:
                el = time.time() - t0
                print(f"[render] {done}/{N_FRAMES} frames  {el:.0f}s elapsed  "
                      f"eta {el / done * (N_FRAMES - done):.0f}s", flush=True)
    finally:
        pool.close()
        pool.join()
        try:
            proc.stdin.close()
        except Exception:
            pass
    rc = proc.wait()
    if rc != 0:
        raise SystemExit(f"ffmpeg failed with code {rc}")
    print(f"[render] wrote {out_path} ({Path(out_path).stat().st_size / 1e6:.1f} MB) in {time.time() - t0:.0f}s")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--full", action="store_true")
    ap.add_argument("--stills", action="store_true")
    ap.add_argument("--out", default=str(HERE / "out"))
    ap.add_argument("--workers", type=int, default=max(1, os.cpu_count() or 2))
    args = ap.parse_args()
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    voices = []
    vdir = out_dir / "voices"
    manifest = vdir / "manifest.json"
    if manifest.exists():
        try:
            voices = json.loads(manifest.read_text(encoding="utf-8"))
            for v in voices:
                v["_dir"] = str(vdir)
        except Exception as exc:
            print("[voices] could not read manifest:", exc)
            voices = []
    print(f"[voices] {len(voices)} spoken lines found" if voices else "[voices] none; narration off")

    wav_path = out_dir / "luck_soundtrack.wav"
    luck_audio.write_wav(wav_path, luck_audio.synthesise(voices=voices or None))
    print(f"[audio] wrote {wav_path}")

    if args.full:
        render_video(out_dir / "luck-number.mp4", wav_path, args.workers)
    render_stills(out_dir)


if __name__ == "__main__":
    main()
