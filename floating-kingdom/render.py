#!/usr/bin/env python3
"""Renders the floating-kingdom POV short.

8 seconds, 1080x1920 (9:16), 30 fps, stylised 3D-animation look: a first-person
camera looks down at two rounded hands lifting off a mossy stone balcony, the
camera tilts up smoothly, and a magical kingdom of floating islands appears in a
bright turquoise sky: cottages with glowing lanterns, twisted trees with pink and
teal leaves, waterfalls dissolving into upward-drifting droplets, wooden airships
with glowing sails, golden dust motes, god-rays and warm golden-hour light.

Art is painted once into parallax layers (PIL at 2x supersampling), then every
frame composites the layers with a tilt-up camera, additive glow emitters,
drifting particles and warm colour grading, and pipes raw RGB into ffmpeg.

    python3 floating-kingdom/render.py --stills   # 4 key stills + soundtrack
    python3 floating-kingdom/render.py --full     # the MP4
"""
import argparse
import math
import multiprocessing
import os
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import audio as audio_mod  # noqa: E402

FPS = 30
DURATION = 8.0
N_FRAMES = int(round(FPS * DURATION))
FW, FH = 1080, 1920
SCROLL = 980.0   # camera tilt travel for parallax 1.0
XOFF = 48        # horizontal art margin so parallax drift never shows a gap
SS = 2           # supersampling for painted art
LWc, LHc = 135, 240
CACHE = {}

SKY_HAZE = (176, 232, 240)
GOLD = (1.0, 0.88, 0.60)
PAL = dict(
    grass_d=(52, 140, 96), grass_m=(96, 190, 108), grass_l=(150, 224, 120), grass_hi=(214, 250, 172),
    teal_d=(40, 148, 152), teal_m=(72, 196, 178), teal_l=(150, 240, 216),
    rock_d=(74, 60, 108), rock_m=(112, 92, 142), rock_l=(152, 130, 170), rock_hi=(196, 176, 214),
    wall=(250, 234, 208), wall_s=(214, 186, 158), wall_hi=(255, 246, 228),
    roof_coral=(240, 112, 96), roof_teal=(72, 176, 190), roof_gold=(246, 190, 92), roof_plum=(168, 110, 196),
    trunk_m=(146, 102, 76), trunk_d=(104, 70, 56),
    leaf_pink_l=(255, 178, 208), leaf_pink_m=(244, 128, 178), leaf_pink_d=(196, 84, 150),
    leaf_teal_l=(150, 240, 216), leaf_teal_m=(72, 200, 186), leaf_teal_d=(36, 140, 150),
    water=(206, 246, 252), water_hi=(255, 255, 255), door=(122, 80, 56), door_l=(164, 114, 80),
    win=(255, 226, 138), win_glow=(255, 200, 104),
    stone_l=(186, 180, 200), stone_m=(140, 134, 162), stone_d=(96, 92, 122),
    moss_l=(150, 214, 118), moss_m=(96, 176, 104), moss_d=(62, 138, 90),
    flower_a=(255, 170, 200), flower_b=(255, 232, 150), flower_c=(190, 170, 255),
    skin=(244, 198, 162), skin_s=(212, 156, 124), skin_hi=(255, 228, 202), blush=(246, 158, 140),
    sleeve=(84, 176, 180), sleeve_t=(255, 240, 214),
    wood=(156, 104, 68), wood_d=(104, 68, 46), wood_l=(196, 146, 100),
    sail=(255, 240, 204), sail_g=(255, 208, 120), sail_hi=(255, 252, 236),
)
ROOFS = ["roof_coral", "roof_teal", "roof_gold", "roof_plum"]


# --------------------------------------------------------------------------- helpers
def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def ss(e0, e1, x):
    return float(smoothstep(e0, e1, x))


def mix(a, b, k):
    return tuple(a[i] * (1.0 - k) + b[i] * k for i in range(3))


def A(c, a=1.0):
    return (int(max(0.0, min(255.0, c[0]))), int(max(0.0, min(255.0, c[1]))),
            int(max(0.0, min(255.0, c[2]))), int(max(0.0, min(1.0, a)) * 255))


def c_of(key, haze=0.0):
    c = PAL[key]
    return c if haze <= 0.0 else mix(c, SKY_HAZE, haze)


def a_of(key, haze=0.0, a=1.0):
    return A(c_of(key, haze), a)


def shade(c, k, dark=(52, 36, 74)):
    return mix(c, dark, k)


def resize_f(a, w, h):
    return np.asarray(Image.fromarray(np.ascontiguousarray(a, dtype=np.float32), mode="F")
                      .resize((w, h), Image.BICUBIC), dtype=np.float32)


def add_gauss(img, cx, cy, radius, color, strength):
    h, w = img.shape[:2]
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
    img[ay0:ay1, ax0:ax1] += (np.outer(gy, gx) * strength)[..., None] * np.asarray(color, np.float32)


class Pen:
    """ImageDraw wrapper: draws in art coordinates at a supersampled scale."""

    def __init__(self, d, ss_=SS, xoff=XOFF):
        self.d = d
        self.s = ss_
        self.xo = xoff

    def _p(self, x, y):
        return ((x + self.xo) * self.s, y * self.s)

    def ellipse(self, cx, cy, rx, ry, fill):
        x, y = self._p(cx, cy)
        self.d.ellipse([x - rx * self.s, y - ry * self.s, x + rx * self.s, y + ry * self.s], fill=fill)

    def circle(self, cx, cy, r, fill):
        self.ellipse(cx, cy, r, r, fill)

    def poly(self, pts, fill):
        self.d.polygon([self._p(x, y) for x, y in pts], fill=fill)

    def rrect(self, x0, y0, x1, y1, rad, fill):
        if x1 - x0 < 1.0 or y1 - y0 < 1.0:
            return
        rad = max(0.0, min(rad, (x1 - x0) * 0.5 - 0.2, (y1 - y0) * 0.5 - 0.2))
        p0 = self._p(x0, y0)
        p1 = self._p(x1, y1)
        self.d.rounded_rectangle([p0[0], p0[1], p1[0], p1[1]], radius=rad * self.s, fill=fill)

    def rect(self, x0, y0, x1, y1, fill):
        self.rrect(x0, y0, x1, y1, 0.0, fill)

    def line(self, pts, fill, width):
        self.d.line([self._p(x, y) for x, y in pts], fill=fill,
                    width=max(1, int(round(width * self.s))), joint="curve")

    def glow(self, cx, cy, r, c, strength=0.5, steps=7):
        for i in range(steps):
            f = 1.0 - i / steps
            a = int(120.0 * strength * (f ** 1.8))
            if a > 0:
                self.circle(cx, cy, r * f, A(c, a / 255.0))


def paste_tl(base, rgb, mask, x, y, alpha=1.0):
    x = int(round(x))
    y = int(round(y))
    sw, sh = rgb.size
    dw, dh = base.size
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(dw, x + sw), min(dh, y + sh)
    if x1 <= x0 or y1 <= y0:
        return
    if x0 != x or y0 != y or x1 - x0 != sw or y1 - y0 != sh:
        sx0, sy0 = x0 - x, y0 - y
        box = (sx0, sy0, sx0 + (x1 - x0), sy0 + (y1 - y0))
        rgb = rgb.crop(box)
        mask = mask.crop(box)
    if alpha < 0.999:
        mask = mask.point(lambda v: int(v * alpha))
    base.paste(rgb, (x0, y0), mask)


def paste_center(base, rgba, cx, cy, scale=1.0, alpha=1.0, angle=0.0):
    im = rgba
    if abs(angle) > 0.3:
        im = im.rotate(angle, resample=Image.BICUBIC, expand=True)
    if abs(scale - 1.0) > 1e-3:
        w = max(1, int(round(im.width * scale)))
        h = max(1, int(round(im.height * scale)))
        im = im.resize((w, h), Image.BILINEAR)
    paste_tl(base, im.convert("RGB"), im.getchannel("A"),
             cx - im.width / 2.0, cy - im.height / 2.0, alpha)


def make_layer(p, h_art, fn):
    h = int(round(h_art))
    img = Image.new("RGBA", ((FW + 2 * XOFF) * SS, h * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(img, "RGBA")
    em = fn(Pen(d, SS, XOFF), h) or []
    img = img.resize((FW + 2 * XOFF, h), Image.LANCZOS)
    return dict(p=p, rgb=img.convert("RGB"), mask=img.getchannel("A"), em=em, h=h)


def make_sprite(w, h, fn):
    img = Image.new("RGBA", (int(w * SS), int(h * SS)), (0, 0, 0, 0))
    d = ImageDraw.Draw(img, "RGBA")
    fn(Pen(d, SS, 0), w, h)
    return img.resize((int(w), int(h)), Image.LANCZOS)


# --------------------------------------------------------------------------- painted pieces
def draw_cloud(pen, cx, cy, w, h, rng, alpha=13, puffs=8):
    for _ in range(puffs):
        ox = rng.uniform(-0.42, 0.42) * w
        oy = rng.uniform(-0.26, 0.26) * h
        rr = rng.uniform(0.20, 0.42) * w * (1.0 - 0.45 * abs(ox) / w)
        nx, ny = cx + ox, cy + oy
        for k in (1.0, 0.62, 0.34):
            pen.ellipse(nx, ny, rr * k, rr * k * (h / w) * 1.5, A((255, 252, 246), alpha * k / 255.0 * 2.4))
        pen.ellipse(nx, ny + rr * 0.30, rr * 0.7, rr * 0.28, A((255, 214, 196), alpha * 1.1 / 255.0))


def draw_rock_tip(pen, x, y, s, rng, haze=0.0):
    c_m = c_of("rock_m", haze)
    pts = [(x - s, y), (x - s * rng.uniform(0.3, 0.8), y + s * rng.uniform(0.8, 1.3)),
           (x + s * rng.uniform(0.0, 0.4), y + s * rng.uniform(1.8, 2.6)),
           (x + s * rng.uniform(0.6, 1.0), y + s * rng.uniform(0.8, 1.2)), (x + s, y),
           (x + s * 0.4, y - s * 0.35), (x - s * 0.4, y - s * 0.35)]
    pen.poly(pts, a_of("rock_d", haze))
    pen.poly([(x - s * 0.8, y), (x + s * 0.1, y + s * 2.0), (x + s * 0.4, y - s * 0.3)], A(c_m, 0.55))


def draw_tree(pen, x, y, s, rng, kind, haze=0.0):
    kp = "pink" if kind == "pink" else "teal"
    trunk_m = c_of("trunk_m", haze)
    trunk_d = c_of("trunk_d", haze)
    ang = float(rng.uniform(-0.25, 0.25))
    pts = [(x, y)]
    tx, ty = x, y
    for i in range(4):
        ang += float(rng.uniform(-0.5, 0.5))
        step = s * (1.15 - 0.16 * i)
        tx += math.sin(ang) * step
        ty -= math.cos(ang) * step
        pts.append((tx, ty))
    for i in range(4):
        wd = s * (0.30 - 0.05 * i) * 2.0
        pen.line([pts[i], pts[i + 1]], A(trunk_d, 0.95), wd + 2.5)
        pen.line([pts[i], pts[i + 1]], A(trunk_m, 0.95), wd)
    top = pts[-1]
    bases = [(top[0], top[1]), (pts[-2][0] + s * 0.9, pts[-2][1] + s * 0.35),
             (pts[-2][0] - s * 0.95, pts[-2][1] + s * 0.5)]
    ld, lm, ll = c_of(f"leaf_{kp}_d", haze), c_of(f"leaf_{kp}_m", haze), c_of(f"leaf_{kp}_l", haze)
    for (bx, by) in bases:
        for _ in range(5):
            pen.circle(bx + rng.uniform(-0.75, 0.75) * s, by + rng.uniform(-0.55, 0.55) * s,
                       rng.uniform(0.55, 1.0) * s, A(ld, 0.94))
        for _ in range(4):
            rr = rng.uniform(0.42, 0.78) * s
            pen.circle(bx + rng.uniform(-0.6, 0.5) * s - 0.10 * s, by + rng.uniform(-0.55, 0.25) * s - 0.12 * s,
                       rr, A(lm, 0.92))
        for _ in range(3):
            rr = rng.uniform(0.24, 0.46) * s
            pen.circle(bx + rng.uniform(-0.55, 0.2) * s - 0.22 * s, by + rng.uniform(-0.6, 0.0) * s - 0.26 * s,
                       rr, A(ll, 0.9))
    for _ in range(5):
        bx, by = bases[int(rng.integers(0, len(bases)))]
        pen.circle(bx + rng.uniform(-1.1, 1.1) * s, by + rng.uniform(-0.9, 0.5) * s,
                   max(1.6, 0.14 * s), A((255, 250, 214), 0.85))


def draw_cottage(pen, x, y, s, rng, em, haze=0.0):
    """x, y: centre of the ground line; s: half wall width."""
    w = 1.7 * s
    h = 1.45 * s
    roof = c_of(str(rng.choice(ROOFS)), haze)
    roof_d = shade(roof, 0.34)
    roof_l = shade(roof, -0.0)
    roof_l = mix(roof, (255, 252, 240), 0.34)
    wall = c_of("wall", haze)
    wall_s = c_of("wall_s", haze)
    # body
    pen.rrect(x - w * 0.55, y - h - 2, x + w * 0.55, y + 3, 0.4 * s, A(wall_s, 0.97))
    pen.rrect(x - w * 0.52, y - h, x + w * 0.52, y, 0.36 * s, A(wall, 0.98))
    pen.rrect(x + w * 0.10, y - h + 0.22 * s, x + w * 0.52, y - 0.06 * s, 0.3 * s, A(wall_s, 0.5))
    pen.rrect(x - w * 0.50, y - h + 0.14 * s, x - w * 0.12, y - 0.18 * s, 0.26 * s, A(c_of("wall_hi", haze), 0.6))
    # roof
    eave_y = y - h * 0.88
    apex_y = y - h - 1.35 * s
    pen.poly([(x - w * 0.72, eave_y + 0.2 * s), (x - w * 0.30, eave_y - 0.22 * s), (x, apex_y),
              (x + w * 0.30, eave_y - 0.22 * s), (x + w * 0.72, eave_y + 0.2 * s),
              (x + w * 0.56, eave_y + 0.34 * s), (x - w * 0.56, eave_y + 0.34 * s)], A(roof_d, 0.97))
    pen.poly([(x - w * 0.66, eave_y + 0.14 * s), (x - w * 0.27, eave_y - 0.24 * s), (x, apex_y + 0.06 * s),
              (x - w * 0.06, eave_y + 0.14 * s)], A(roof_l, 0.95))
    pen.line([(x - w * 0.72, eave_y + 0.2 * s), (x - w * 0.30, eave_y - 0.22 * s), (x, apex_y),
              (x + w * 0.30, eave_y - 0.22 * s), (x + w * 0.72, eave_y + 0.2 * s)], A(roof_d, 0.9), max(1.5, 0.09 * s))
    for _ in range(6):
        pen.circle(x + rng.uniform(-0.55, 0.55) * w, eave_y - rng.uniform(0.1, 0.9) * s, max(1.2, 0.075 * s),
                   A(roof_d, 0.7))
    pen.circle(x, apex_y + 0.06 * s, max(1.6, 0.13 * s), A(c_of("roof_gold", haze), 0.95))
    # chimney
    cx0 = x + w * 0.30
    pen.rrect(cx0 - 0.16 * s, apex_y + 0.55 * s, cx0 + 0.16 * s, eave_y - 0.25 * s, 0.06 * s,
              A(c_of("stone_m", haze), 0.95))
    for i in range(3):
        pen.circle(cx0 + (i - 1) * 0.22 * s, apex_y + 0.28 * s - i * 0.34 * s, (0.20 + 0.07 * i) * s,
                   A((255, 246, 236), 0.20 - 0.05 * i))
    # door
    pen.circle(x - w * 0.16, y - 0.44 * s, 0.36 * s, A(c_of("door_l", haze), 0.97))
    pen.rrect(x - w * 0.16 - 0.36 * s, y - 0.46 * s, x - w * 0.16 + 0.36 * s, y + 2, 0.12 * s,
              A(c_of("door", haze), 0.97))
    pen.circle(x - w * 0.16 + 0.18 * s, y - 0.30 * s, max(1.2, 0.06 * s), A(c_of("roof_gold", haze), 0.95))
    # glowing window
    wx, wy = x + w * 0.22, y - h * 0.52
    pen.glow(wx, wy, 0.78 * s, c_of("win_glow", haze), 0.55)
    pen.rrect(wx - 0.26 * s, wy - 0.30 * s, wx + 0.26 * s, wy + 0.28 * s, 0.12 * s,
              A(c_of("win", haze), 0.98))
    pen.line([(wx, wy - 0.28 * s), (wx, wy + 0.26 * s)], A(c_of("wall_s", haze), 0.9), max(1.0, 0.05 * s))
    pen.line([(wx - 0.25 * s, wy), (wx + 0.25 * s, wy)], A(c_of("wall_s", haze), 0.9), max(1.0, 0.05 * s))
    em.append(dict(kind="glow", x=wx, y=wy, r=0.46 * s, color=(1.0, 0.82, 0.48), strength=0.42,
                   rate=float(rng.uniform(1.1, 2.4)), phase=float(rng.uniform(0.0, 6.28))))
    # flower box under the window
    pen.rrect(wx - 0.30 * s, wy + 0.28 * s, wx + 0.30 * s, wy + 0.42 * s, 0.05 * s, A(c_of("trunk_m", haze), 0.9))
    for i in range(3):
        pen.circle(wx + (i - 1) * 0.19 * s, wy + 0.24 * s, max(1.2, 0.09 * s),
                   A(c_of(str(rng.choice(["flower_a", "flower_b", "flower_c"])), haze), 0.95))


def draw_lantern(pen, x, y, s, rng, em, haze=0.0):
    pen.line([(x, y), (x, y - 1.5 * s)], A(c_of("trunk_d", haze), 0.95), max(1.5, 0.14 * s))
    pen.glow(x, y - 1.75 * s, 1.25 * s, c_of("win_glow", haze), 0.7)
    pen.circle(x, y - 1.75 * s, 0.34 * s, A((255, 240, 176), 0.98))
    em.append(dict(kind="glow", x=x, y=y - 1.75 * s, r=max(3.0, 0.75 * s), color=(1.0, 0.84, 0.52),
                   strength=0.62, rate=float(rng.uniform(1.4, 3.0)), phase=float(rng.uniform(0.0, 6.28))))


def draw_waterfall(pen, x, y0, length, w0, rng, em, haze=0.0):
    segs = 9
    for i in range(segs):
        t0 = i / segs
        t1 = (i + 1) / segs
        wd = w0 * (1.0 - 0.5 * t0)
        pen.rrect(x - wd, y0 + length * t0, x + wd, y0 + length * t1 + 3, wd * 0.6, a_of("water", haze, 0.30))
        pen.rrect(x - wd * 0.42, y0 + length * t0, x + wd * 0.42, y0 + length * t1 + 3, wd * 0.4,
                  a_of("water_hi", haze, 0.26))
    pen.glow(x, y0 + length * 0.45, w0 * 2.4, c_of("water", haze), 0.35)
    for _ in range(6):
        pen.circle(x + rng.uniform(-w0, w0), y0 + length * 0.97 + rng.uniform(-10, 12),
                   w0 * rng.uniform(0.45, 0.85), a_of("water_hi", haze, 0.26))
    em.append(dict(kind="flow", x=x, y=y0 + length, span=length * 1.2, speed=float(rng.uniform(70.0, 115.0)),
                   count=10, spread=w0 * 1.5, r=max(1.4, w0 * 0.20), color=(0.80, 0.96, 1.0),
                   strength=0.72, phase=float(rng.random())))


def draw_island(pen, cx, top_y, w, rng, em, haze=0.0, trees=2, cottages=1, waterfall=False, foil=0.0):
    th = w * 0.30
    cy = top_y + th * 0.5
    rock_h = w * float(rng.uniform(0.55, 0.85))
    tip = (cx + float(rng.uniform(-0.12, 0.12)) * w, cy + th * 0.35 + rock_h)
    left = (cx - w * 0.46, cy + th * 0.18)
    right = (cx + w * 0.46, cy + th * 0.18)
    body = [left,
            (cx - w * 0.40, cy + rock_h * 0.30 + float(rng.uniform(-0.08, 0.08)) * rock_h),
            (cx - w * 0.24, cy + rock_h * 0.70 + float(rng.uniform(-0.08, 0.08)) * rock_h),
            tip,
            (cx + w * 0.22, cy + rock_h * 0.66 + float(rng.uniform(-0.08, 0.08)) * rock_h),
            (cx + w * 0.38, cy + rock_h * 0.28 + float(rng.uniform(-0.08, 0.08)) * rock_h),
            right, (cx + w * 0.22, cy), (cx - w * 0.22, cy)]
    pen.poly(body, a_of("rock_m", haze, 0.98))
    pen.poly([(cx - w * 0.30, cy + th * 0.15), (cx - w * 0.16, cy + rock_h * 0.60), tip,
              (cx + w * 0.02, cy + rock_h * 0.72), (cx + w * 0.08, cy + th * 0.15)], a_of("rock_d", haze, 0.85))
    pen.poly([left, (cx - w * 0.26, cy + rock_h * 0.55), (cx - w * 0.05, cy + th * 0.30),
              (cx - w * 0.10, cy + th * 0.05)], a_of("rock_l", haze, 0.55))
    pen.poly([(cx - w * 0.44, cy + 0.02 * th), (cx - w * 0.20, cy - 0.10 * th), (cx + w * 0.30, cy - 0.10 * th),
              (cx + w * 0.42, cy + 0.04 * th), (cx + w * 0.2, cy + 0.34 * th), (cx - w * 0.2, cy + 0.3 * th)],
             a_of("rock_hi", haze, 0.30))
    for _ in range(3):
        pen.line([(cx + rng.uniform(-0.3, 0.3) * w, cy + rock_h * 0.12),
                  (tip[0] + rng.uniform(-0.1, 0.1) * w, tip[1] - rng.uniform(0.05, 0.25) * rock_h)],
                 a_of("rock_d", haze, 0.35), max(1.0, w * 0.012))
    for _ in range(2):
        draw_rock_tip(pen, cx + float(rng.uniform(-0.5, 0.5)) * w, tip[1] + float(rng.uniform(0.05, 0.5)) * rock_h,
                      w * float(rng.uniform(0.03, 0.07)), rng, haze)

    # grassy cap
    pen.ellipse(cx, cy + th * 0.06, w * 0.50, th * 0.50, a_of("grass_d", haze, 0.98))
    pen.ellipse(cx - w * 0.01, cy - th * 0.03, w * 0.46, th * 0.43, a_of("grass_m", haze, 0.97))
    pen.ellipse(cx - w * 0.09, cy - th * 0.14, w * 0.30, th * 0.25, a_of("grass_l", haze, 0.85))
    pen.ellipse(cx - w * 0.17, cy - th * 0.24, w * 0.14, th * 0.11, a_of("grass_hi", haze, 0.7))
    # hanging grass along the rim
    for _ in range(int(w * 0.10)):
        gx = cx + float(rng.uniform(-0.45, 0.45)) * w
        gy = cy + th * (0.36 - 0.55 * abs(gx - cx) / (0.5 * w))
        pen.circle(gx, gy, max(2.0, w * float(rng.uniform(0.012, 0.030))), a_of("grass_d", haze, 0.85))

    if foil > 0.0:
        for _ in range(3):
            pen.circle(cx + float(rng.uniform(-0.36, 0.36)) * w, cy - th * 0.22,
                       max(1.8, w * 0.018), a_of(str(rng.choice(["flower_a", "flower_b", "teal_l"])), haze, 0.85))

    # structures on the plateau
    slots = [(-0.26, 0.0), (0.02, 0.06), (0.27, -0.04), (-0.05, -0.06), (0.36, 0.02), (-0.38, -0.02)]
    order = list(range(len(slots)))
    rng.shuffle(order)
    used = []
    for i in range(min(trees, len(slots))):
        sx, sy = slots[order[i]]
        used.append(order[i])
        ts = max(5.0, min(w * 0.095, 26.0)) * float(rng.uniform(0.85, 1.2))
        draw_tree(pen, cx + sx * w, cy + sy * th - th * 0.05, ts, rng, "pink" if rng.random() < 0.5 else "teal", haze)
    for i in range(min(cottages, len(slots))):
        idx = (i + trees) % len(slots)
        while idx in used:
            idx = (idx + 1) % len(slots)
        used.append(idx)
        sx, sy = slots[idx]
        cs = max(7.0, min(w * 0.085, 22.0)) * float(rng.uniform(0.85, 1.15))
        draw_cottage(pen, cx + sx * w, cy + sy * th + 0.02 * th, cs, rng, em, haze)
    if cottages > 0:
        for _ in range(max(1, cottages)):
            draw_lantern(pen, cx + float(rng.uniform(-0.40, 0.40)) * w, cy - th * 0.04,
                         max(4.5, min(w * 0.055, 15.0)), rng, em, haze)
    if waterfall:
        side = -1.0 if rng.random() < 0.5 else 1.0
        wx = cx + side * w * float(rng.uniform(0.30, 0.40))
        if wx < 26.0 or wx > FW - 26.0:
            side = -side
            wx = cx + side * w * float(rng.uniform(0.30, 0.40))
        if 26.0 <= wx <= FW - 26.0:
            draw_waterfall(pen, wx, cy + th * 0.20, rock_h * 1.05 + 60.0 + w * 0.22, max(4.5, w * 0.034),
                           rng, em, haze)


# --------------------------------------------------------------------------- layer builders
def _build_clouds(rng):
    h = FH + SCROLL * 0.24 + 30
    em = []

    def fn(pen, hh):
        # high wisps in the sky
        for i in range(9):
            draw_cloud(pen, float(rng.uniform(40, FW - 40)), float(rng.uniform(60, 760)),
                       float(rng.uniform(240, 520)), float(rng.uniform(90, 170)), rng, alpha=10, puffs=7)
        # sea of clouds below the horizon
        for i in range(12):
            draw_cloud(pen, float(rng.uniform(-60, FW + 60)), float(rng.uniform(1380, hh - 40)),
                       float(rng.uniform(320, 700)), float(rng.uniform(130, 240)), rng, alpha=15, puffs=9)
        return em
    return make_layer(0.24, h, fn)


def _build_islands_far(rng):
    h = FH + SCROLL * 0.48 + 30

    def fn(pen, hh):
        em = []
        for i in range(22):
            w = float(rng.uniform(38, 100))
            draw_island(pen, float(rng.uniform(-20, FW + 20)), float(rng.uniform(90, 1760)), w, rng, em,
                        haze=0.55, trees=2, cottages=0, waterfall=(i % 4 == 0), foil=0.0)
        for i in range(18):
            w = float(rng.uniform(32, 88))
            draw_island(pen, float(rng.uniform(-20, FW + 20)), float(rng.uniform(1900, hh - 130)), w, rng, em,
                        haze=0.66, trees=1, cottages=0, waterfall=(i % 5 == 0), foil=0.0)
        return em
    return make_layer(0.48, h, fn)


def _build_islands_mid(rng):
    h = FH + SCROLL * 0.90 + 30

    def fn(pen, hh):
        em = []
        anchors = [
            (230, 1250, 380), (800, 870, 330), (560, 570, 215), (150, 650, 225), (930, 430, 190),
            (470, 1020, 165), (120, 1620, 235), (900, 1570, 250), (640, 1350, 140), (980, 1130, 120),
            (300, 850, 115), (60, 310, 160), (760, 1190, 125), (380, 390, 105), (1010, 770, 100),
            (240, 1730, 110),
        ]
        for i, (cx, ty, w) in enumerate(anchors):
            draw_island(pen, float(cx), float(ty), float(w), rng, em, haze=0.0,
                        trees=1 + (1 if w > 170 else 0) + (1 if w > 260 else 0),
                        cottages=1 if w > 110 else 0,
                        waterfall=(i % 3 == 0 and w > 140), foil=1.0 if w > 140 else 0.0)
        # small islands threading between the big ones
        for i in range(14):
            w = float(rng.uniform(58, 118))
            draw_island(pen, float(rng.uniform(30, FW - 30)), float(rng.uniform(140, 1800)), w, rng, em,
                        haze=0.14, trees=1, cottages=(1 if (i % 3 == 0 and w > 88) else 0),
                        waterfall=(i % 4 == 0), foil=0.0)
        # scattered below the vista: seen while looking down
        for i in range(16):
            w = float(rng.uniform(66, 185))
            draw_island(pen, float(rng.uniform(20, FW - 20)), float(rng.uniform(1960, hh - 140)), w, rng, em,
                        haze=0.40, trees=1 + (1 if w > 130 else 0),
                        cottages=1 if (i % 2 == 0 and w > 105) else 0,
                        waterfall=(i % 3 == 0), foil=1.0 if w > 125 else 0.0)
        return em
    return make_layer(0.90, h, fn)


def _build_islands_near(rng):
    h = FH + SCROLL * 1.22 + 30

    def fn(pen, hh):
        em = []
        # big foreground foliage framing the vista corners
        for (bx, by, s, kind) in ((64, 1905, 120, "pink"), (1012, 1845, 130, "teal"),
                                  (30, 2330, 105, "teal"), (1040, 2470, 110, "pink")):
            draw_tree(pen, float(bx), float(by), s * 0.62, rng, kind, haze=0.0)
        for (cx, ty, w) in ((150, 2210, 210), (930, 2360, 230)):
            draw_island(pen, float(cx), float(ty), float(w), rng, em, haze=0.08, trees=1, cottages=0)
        return em
    return make_layer(1.22, h, fn)


def _build_ledge(rng):
    h = FH + SCROLL * 1.72 + 30

    def fn(pen, hh):
        em = []
        y_top = 2540.0
        # ledge top surface
        pen.poly([(-60, y_top + 44), (FW + 60, y_top + 44), (FW + 60, y_top + 118), (-60, y_top + 118)],
                 a_of("stone_l", 0.0, 0.97))
        pen.poly([(-60, y_top), (FW + 60, y_top), (FW + 60, y_top + 52), (-60, y_top + 52)],
                 a_of("stone_m", 0.0, 0.98))
        pen.rect(-60, y_top + 38, FW + 60, y_top + 50, a_of("stone_l", 0.0, 0.55))
        # front face down past the bottom of the frame
        pen.rect(-60, y_top + 112, FW + 60, hh + 10, a_of("stone_m", 0.0, 0.99))
        pen.rect(-60, y_top + 112, FW + 60, y_top + 168, a_of("stone_l", 0.0, 0.35))
        for i in range(8):
            yy = y_top + 190 + i * 128
            pen.rect(-60, yy, FW + 60, yy + 8, a_of("stone_d", 0.0, 0.45))
            for j in range(7):
                xx = -40 + j * 180 + (90 if i % 2 else 0)
                pen.rect(xx, yy - 120, xx + 8, yy, a_of("stone_d", 0.0, 0.40))
        # darker toward the bottom
        for i in range(5):
            pen.rect(-60, y_top + 300 + i * 170, FW + 60, hh + 10, A((40, 32, 66), 0.10))
        # moss in irregular clusters along the ledge and spilling over the edge
        for _ in range(16):
            bx = float(rng.uniform(-20, FW + 20))
            by = y_top + float(rng.uniform(0, 96))
            for _ in range(4):
                mx = bx + float(rng.uniform(-34, 34))
                my = by + float(rng.uniform(-14, 18))
                rr = float(rng.uniform(5, 17))
                c = str(rng.choice(["moss_l", "moss_m", "moss_m", "moss_d"]))
                pen.circle(mx, my, rr, a_of(c, 0.0, 0.78))
        for _ in range(14):
            mx = float(rng.uniform(-20, FW + 20))
            my = y_top + float(rng.uniform(118, 220))
            pen.circle(mx, my, float(rng.uniform(5, 14)), a_of("moss_d", 0.0, 0.70))
        # carved vine relief on the face
        for k in range(4):
            bx = 120 + k * 250
            pts = [(bx + 40 * math.sin(i * 0.9 + k), y_top + 190 + i * 34) for i in range(12)]
            pen.line(pts, a_of("stone_d", 0.0, 0.45), 7.0)
            for (px, py) in pts[2::3]:
                pen.circle(px + 18, py, 9.0, a_of("moss_m", 0.0, 0.55))
        # small flowers and glowing buds on the moss
        for _ in range(22):
            fx = float(rng.uniform(10, FW - 10))
            fy = y_top + float(rng.uniform(-4, 80))
            c = str(rng.choice(["flower_a", "flower_b", "flower_c", "win"]))
            pen.circle(fx, fy, float(rng.uniform(2.2, 4.6)), a_of(c, 0.0, 0.95))
            if rng.random() < 0.35:
                em.append(dict(kind="glow", x=fx, y=fy, r=7.0, color=(1.0, 0.86, 0.66), strength=0.32,
                               rate=float(rng.uniform(1.2, 2.8)), phase=float(rng.uniform(0.0, 6.28))))
        # loose pebbles hovering just above the ledge
        for _ in range(12):
            px = float(rng.uniform(60, FW - 60))
            py = y_top - float(rng.uniform(60, 260))
            pr = float(rng.uniform(5, 14))
            pen.ellipse(px, py, pr, pr * 0.8, a_of("rock_m", 0.0, 0.85))
            pen.ellipse(px - pr * 0.3, py - pr * 0.3, pr * 0.4, pr * 0.3, a_of("rock_hi", 0.0, 0.6))
        return em
    return make_layer(1.72, h, fn)


# --------------------------------------------------------------------------- sprites
def _make_hand(mirror, rng):
    W_, H_ = 184, 268

    def fn(pen, w, h):
        skin, sk_s, hi = PAL["skin"], PAL["skin_s"], PAL["skin_hi"]
        # sleeve cuff
        pen.rrect(48, 214, 136, 272, 26, a_of("sleeve", 0.0, 0.98))
        pen.rrect(48, 214, 136, 232, 12, a_of("sleeve_t", 0.0, 0.92))
        pen.circle(92, 248, 7, a_of("sleeve_t", 0.0, 0.75))
        # palm with rim shading
        pen.rrect(39, 119, 137, 223, 40, A(sk_s, 0.98))
        pen.rrect(42, 122, 134, 220, 37, A(skin, 0.99))
        pen.rrect(98, 128, 132, 218, 28, A(sk_s, 0.38))
        pen.rrect(48, 126, 84, 194, 24, A(hi, 0.55))
        pen.rect(46, 138, 130, 150, A(sk_s, 0.22))
        # fingers, gently fanned and tapered with rounded tips
        for cx, ln, tilt in ((60, 52, -4.0), (82, 66, -1.0), (104, 62, 2.0), (124, 46, 4.0)):
            top = 128 - ln
            tipx = cx + tilt
            x_lo, x_hi = min(cx, tipx), max(cx, tipx)
            pen.rrect(x_lo - 11, top - 2, x_hi + 11, 142, 11, A(sk_s, 0.98))
            pen.rrect(x_lo - 7.5, top + 1.5, x_hi + 7.5, 142, 8, A(skin, 0.99))
            pen.rrect(tipx - 4.0, top + 7, tipx + 1.5, 128, 4, A(hi, 0.50))
            pen.circle(tipx, top + 11, 3.6, A(PAL["blush"], 0.28))
            pen.circle(cx, 132, 5.0, A(PAL["blush"], 0.16))
        # thumb
        pen.line([(128, 182), (154, 146)], A(sk_s, 0.98), 25)
        pen.line([(128, 182), (154, 146)], A(skin, 0.99), 19)
        pen.line([(124, 176), (149, 143)], A(hi, 0.42), 7)
        pen.circle(154, 144, 12.5, A(skin, 0.99))
        pen.circle(122, 184, 16.0, A(skin, 0.99))
        pen.circle(156, 140, 4.5, A(hi, 0.55))
    img = Image.new("RGBA", (W_ * SS, H_ * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(img, "RGBA")
    fn(Pen(d, SS, 0), W_, H_)
    img = img.resize((W_, H_), Image.LANCZOS)
    if mirror:
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    return img


def _make_airship(rng):
    Ws, Hs = 360, 250

    def fn(pen, w, h):
        # baked sail halo
        pen.glow(214, 96, 92, PAL["sail_g"], 0.5)
        # back sail
        pen.poly([(150, 54), (98, 74), (92, 140), (150, 146)], a_of("wood_d", 0.0, 0.9))
        pen.poly([(150, 60), (102, 78), (96, 138), (150, 142)], A(mix(PAL["sail"], (255, 200, 130), 0.35), 0.92))
        # mast
        pen.rrect(146, 26, 160, 152, 7, A(PAL["wood_d"], 0.98))
        pen.rrect(148, 28, 155, 150, 4, A(PAL["wood_l"], 0.85))
        pen.circle(153, 24, 8, A(PAL["win"], 0.95))
        pen.glow(153, 24, 26, PAL["win"], 0.6)
        # main glowing sail
        pen.poly([(158, 34), (250, 62), (262, 134), (158, 146)], A(PAL["sail_g"], 0.55))
        pen.poly([(160, 40), (244, 66), (254, 130), (160, 138)], A(PAL["sail"], 0.97))
        pen.poly([(164, 48), (224, 68), (230, 122), (164, 130)], A(PAL["sail_g"], 0.42))
        pen.poly([(168, 58), (206, 72), (208, 114), (168, 122)], A(PAL["sail_hi"], 0.80))
        pen.line([(160, 40), (244, 66), (254, 130), (160, 138)], A(PAL["sail_g"], 0.95), 3.0)
        # rigging
        pen.line([(152, 30), (60, 128)], a_of("wood_d", 0.0, 0.6), 1.6)
        pen.line([(152, 30), (292, 126)], a_of("wood_d", 0.0, 0.6), 1.6)
        pen.line([(152, 30), (232, 160)], a_of("wood_d", 0.0, 0.5), 1.4)
        # hull
        pen.poly([(46, 128), (70, 122), (290, 122), (314, 130), (300, 164), (250, 184), (110, 186),
                  (62, 166)], A(PAL["wood_d"], 0.98))
        pen.poly([(52, 130), (290, 130), (294, 142), (252, 172), (112, 174), (64, 150)], A(PAL["wood"], 0.98))
        pen.poly([(60, 132), (284, 132), (282, 140), (70, 140)], A(PAL["wood_l"], 0.85))
        pen.poly([(66, 150), (96, 170), (120, 172), (96, 152)], A(PAL["wood_l"], 0.45))
        pen.rrect(38, 120, 80, 136, 8, A(PAL["wood"], 0.98))
        pen.rrect(280, 120, 320, 136, 8, A(PAL["wood"], 0.98))
        pen.poly([(120, 180), (150, 180), (140, 210), (122, 202)], A(PAL["wood_d"], 0.95))
        # porthole lanterns
        for i, px in enumerate((116, 160, 204, 248)):
            pen.glow(px, 150, 20, PAL["win_glow"], 0.7)
            pen.circle(px, 150, 7.5, A((255, 240, 176), 0.98))
        # ropes / hanging lantern at the bow
        pen.line([(44, 130), (44, 158)], a_of("wood_d", 0.0, 0.8), 2.0)
        pen.glow(44, 168, 22, PAL["win_glow"], 0.7)
        pen.circle(44, 168, 7.0, A((255, 240, 176), 0.98))
        # magic wake sparkles
        for _ in range(8):
            pen.circle(60 - rng.uniform(0, 40), 170 + rng.uniform(-16, 24), rng.uniform(2.0, 5.0),
                       A((206, 246, 252), 0.6))
    return make_sprite(Ws, Hs, fn)


# --------------------------------------------------------------------------- asset assembly
def build_assets():
    if "A" in CACHE:
        return CACHE["A"]
    A_ = {}
    rng = np.random.default_rng(7701)

    ys = np.linspace(0.0, 1.0, FH, dtype=np.float32)
    stops = [(0.0, (0.07, 0.47, 0.72)), (0.24, (0.20, 0.68, 0.84)), (0.46, (0.50, 0.86, 0.90)),
             (0.66, (0.86, 0.95, 0.89)), (0.84, (1.00, 0.90, 0.78)), (1.0, (1.00, 0.84, 0.72))]
    xs = [p for p, _ in stops]
    cols = np.stack([np.interp(ys, xs, [c[k] for _, c in stops]) for k in range(3)], axis=1).astype(np.float32)
    A_["sky"] = np.ascontiguousarray(np.repeat(cols[:, None, :], FW, axis=1))
    gx = (np.arange(LWc, dtype=np.float32) + 0.5) / LWc
    gy = (np.arange(LHc, dtype=np.float32) + 0.5) / LHc
    A_["nx"], A_["ny"] = np.meshgrid(gx, gy)
    A_["sun_art"] = (218.0, 430.0)

    fx = (np.arange(FW, dtype=np.float32) / (FW - 1) - 0.5)[None, :]
    fy = (np.arange(FH, dtype=np.float32) / (FH - 1) - 0.5)[:, None]
    rr = np.sqrt((fx / 0.62) ** 2 + (fy / 0.58) ** 2)
    A_["vig"] = (1.0 - 0.22 * smoothstep(0.48, 1.12, rr)).astype(np.float32)
    lx = np.exp(-(((np.arange(FW, dtype=np.float32) / FW) / 0.55) ** 2))
    ly = np.exp(-(((np.arange(FH, dtype=np.float32) / FH) / 0.42) ** 2))
    A_["leak"] = (lx[None, :] * ly[:, None]).astype(np.float32)

    # painted layers, back to front
    clouds = _build_clouds(rng)
    far = _build_islands_far(rng)
    mid = _build_islands_mid(rng)
    near = _build_islands_near(rng)
    ledge = _build_ledge(rng)
    A_["back"] = [clouds, far, mid]
    A_["front"] = [near, ledge]

    ship_big = _make_airship(rng)
    sb_rgb, sb_mask = ship_big.convert("RGB"), ship_big.getchannel("A")
    sm_w, sm_h = 220, 152
    small = ship_big.resize((sm_w, sm_h), Image.LANCZOS)
    A_["airships"] = [
        dict(rgb=sb_rgb, mask=sb_mask, w=360, h=250, p=0.90, x0=-220.0, x1=1300.0, y=690.0,
             t0=1.9, t1=9.5, bob=13.0, rate=0.85, ph=0.4, scale=1.0, gx=24.0, gy=-46.0, gr=34.0),
        dict(rgb=small.convert("RGB"), mask=small.getchannel("A"), w=sm_w, h=sm_h, p=0.66, x0=1330.0, x1=-260.0,
             y=360.0, t0=0.0, t1=10.0, bob=9.0, rate=0.70, ph=2.1, scale=1.0, gx=14.0, gy=-28.0, gr=22.0),
        dict(rgb=small.convert("RGB"), mask=small.getchannel("A"), w=sm_w, h=sm_h, p=0.90, x0=1250.0, x1=-220.0,
             y=2260.0, t0=0.2, t1=9.0, bob=10.0, rate=0.72, ph=4.0, scale=1.0, gx=14.0, gy=-28.0, gr=22.0),
    ]

    A_["hands"] = dict(
        p=1.72,
        sprites=[
            dict(rgba=_make_hand(False, rng), x=384.0, y=2544.0, rot0=-8.0, dx=-34.0, scale=1.24),
            dict(rgba=_make_hand(True, rng), x=696.0, y=2544.0, rot0=8.0, dx=34.0, scale=1.24),
        ],
    )

    # particles (screen space, drifting upward)
    def pset(n, r_lo, r_hi, rise_lo, rise_hi, sway_lo, sway_hi, b_lo, b_hi, col_list):
        return dict(
            n=n,
            x0=rng.uniform(0, FW, n).astype(np.float32), y0=rng.uniform(0, FH, n).astype(np.float32),
            r=rng.uniform(r_lo, r_hi, n).astype(np.float32),
            rise=rng.uniform(rise_lo, rise_hi, n).astype(np.float32),
            sway=rng.uniform(sway_lo, sway_hi, n).astype(np.float32),
            b=rng.uniform(b_lo, b_hi, n).astype(np.float32),
            ph=rng.uniform(0, 6.28, n).astype(np.float32),
            rate=rng.uniform(0.8, 2.6, n).astype(np.float32),
            col=np.asarray(col_list, np.float32),
        )
    A_["motes"] = pset(120, 1.6, 5.2, 12, 44, 8, 26, 0.22, 0.62, [(1.0, 0.86, 0.55)])
    A_["sparkles"] = pset(80, 1.1, 2.8, 26, 78, 5, 18, 0.25, 0.7, [(0.82, 0.97, 1.0)])
    A_["petals"] = pset(30, 3.4, 8.0, 22, 58, 16, 44, 0.20, 0.46,
                        [(1.0, 0.62, 0.78), (0.55, 0.92, 0.86), (1.0, 0.78, 0.62)])
    A_["bokeh"] = pset(14, 14.0, 34.0, 6, 20, 10, 30, 0.035, 0.085, [(1.0, 0.93, 0.80)])
    CACHE["A"] = A_
    return A_


# --------------------------------------------------------------------------- frame compositor
def _emitters(arr, em, ox, oy, t, k):
    for e in em:
        if e["kind"] == "glow":
            x = e["x"] + ox
            y = e["y"] + oy
            if -70 < x < FW + 70 and -70 < y < FH + 70:
                tw = 0.72 + 0.28 * math.sin(t * e["rate"] + e["phase"])
                add_gauss(arr, x, y, e["r"], e["color"], e["strength"] * tw * k)
        else:
            span = e["span"]
            for i in range(e["count"]):
                ph = e["phase"] + i / e["count"]
                frac = (t * e["speed"] / span + ph) % 1.0
                x = e["x"] + ox + e["spread"] * math.sin(ph * 21.0) + 6.0 * math.sin(t * 1.7 + ph * 9.0)
                y = e["y"] + oy - frac * span
                if -20 < x < FW + 20 and -20 < y < FH + 20:
                    a = (1.0 - frac) * (0.55 + 0.45 * math.sin(t * 3.0 + ph * 17.0))
                    add_gauss(arr, x, y, e["r"], e["color"], e["strength"] * max(0.0, a) * k)


def _layer_alpha(name, layer, s):
    if name == "near":
        return ss(0.55, 0.97, s)
    return 1.0


def render_frame(f):
    t = f / FPS
    A_ = CACHE["A"]
    s = ss(0.85, 3.30, t)
    drift = max(0.0, t - 3.30)
    bob_x = 9.0 * math.sin(t * 0.52 + 1.1)
    bob_y = 10.0 * math.sin(t * 0.74 + 0.4) + 2.0 * math.sin(t * 2.3)
    sx_drift = 16.0 * math.sin(drift * 0.32)
    creep = 20.0 * drift

    # sky + sun + god rays
    arr = A_["sky"].copy()
    sun_x = A_["sun_art"][0] + 30.0 * math.sin(t * 0.21)
    sun_y = A_["sun_art"][1] - (1.0 - s) * SCROLL * 0.26
    dx = (A_["nx"] - sun_x / FW) * (FW / FH)
    dy = A_["ny"] - sun_y / FH
    R = np.sqrt(dx * dx + dy * dy)
    TH = np.arctan2(dy, dx)
    ang = TH * 10.0 + 0.6 * np.sin(TH * 5.0 + t * 0.25) + t * 0.10
    rays = ((0.5 + 0.5 * np.sin(ang)) ** 4) * np.exp(-R / 0.50) * smoothstep(0.03, 0.14, R)
    core = np.exp(-(R / 0.052) ** 2) * 1.10 + np.exp(-(R / 0.19) ** 2) * 0.40
    field = resize_f(np.ascontiguousarray(core + rays * 0.40), FW, FH)
    arr += field[..., None] * np.asarray(GOLD, np.float32)

    base = Image.fromarray((np.clip(arr, 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8))
    active = []

    for layer in A_["back"]:
        p = layer["p"]
        ox = sx_drift * p + bob_x
        oy = -(1.0 - s) * SCROLL * p + bob_y + creep * p
        paste_tl(base, layer["rgb"], layer["mask"], -XOFF + ox, oy, 1.0)
        active.append((layer["em"], ox, oy, 1.0))

    # airships glide between the islands
    ship_glow = []
    for sh in A_["airships"]:
        u = (t - sh["t0"]) / (sh["t1"] - sh["t0"])
        if u < -0.05 or u > 1.05:
            continue
        ax = sh["x0"] + (sh["x1"] - sh["x0"]) * u
        ay = sh["y"] + sh["bob"] * math.sin(t * sh["rate"] + sh["ph"])
        ox = 10.0 * math.sin(t * 0.6 + sh["ph"]) + sx_drift * sh["p"] + bob_x
        oy = -(1.0 - s) * SCROLL * sh["p"] + bob_y + creep * sh["p"]
        paste_tl(base, sh["rgb"], sh["mask"], ax - sh["w"] / 2.0 + ox, ay - sh["h"] / 2.0 + oy, 1.0)
        ship_glow.append((ax + sh["gx"] + ox, ay + sh["gy"] + oy, sh["gr"], 0.34 + 0.10 * math.sin(t * 1.3 + sh["ph"])))

    for layer in A_["front"]:
        k = _layer_alpha("near" if layer is A_["front"][0] else "ledge", layer, s)
        if k <= 0.004:
            continue
        p = layer["p"]
        ox = sx_drift * p + bob_x
        oy = -(1.0 - s) * SCROLL * p + bob_y + creep * p
        paste_tl(base, layer["rgb"], layer["mask"], -XOFF + ox, oy, k)
        active.append((layer["em"], ox, oy, k))

    # first-person hands lifting off the balcony
    lift = ss(0.55, 1.65, t) * 320.0
    hand_alpha = 1.0 - ss(225.0, 318.0, lift)
    if hand_alpha > 0.01:
        H_ = A_["hands"]
        p = H_["p"]
        ox = sx_drift * p + bob_x
        oy = -(1.0 - s) * SCROLL * p + bob_y + creep * p
        k = lift / 320.0
        for hs in H_["sprites"]:
            paste_center(base, hs["rgba"], hs["x"] + ox + hs["dx"] * k, hs["y"] + oy - lift,
                         scale=hs["scale"] * (1.0 - 0.04 * k), alpha=hand_alpha, angle=hs["rot0"] * k)

    arr = np.asarray(base, np.float32) / 255.0
    for em, ox, oy, k in active:
        _emitters(arr, em, ox, oy, t, k)
    for gx_, gy_, gr_, gs_ in ship_glow:
        add_gauss(arr, gx_, gy_, gr_, (1.0, 0.85, 0.52), gs_)

    # drifting particles
    for ps in (A_["bokeh"], A_["motes"], A_["sparkles"], A_["petals"]):
        for i in range(ps["n"]):
            x = (float(ps["x0"][i]) + float(ps["sway"][i]) * math.sin(t * 0.6 + float(ps["ph"][i]))) % FW
            y = (float(ps["y0"][i]) - float(ps["rise"][i]) * t) % FH
            edge = ss(0.0, 70.0, y) * ss(float(FH), float(FH) - 70.0, y)
            if edge <= 0.0:
                continue
            tw = 0.62 + 0.38 * math.sin(t * float(ps["rate"][i]) + float(ps["ph"][i]) * 1.7)
            add_gauss(arr, x, y, float(ps["r"][i]), ps["col"][i % len(ps["col"])],
                      float(ps["b"][i]) * max(0.0, tw) * edge)

    # colour grade: soft highlight rolloff, gentle saturation, vignette, warm leak
    arr = arr / (1.0 + 0.08 * arr)
    lum = arr.mean(axis=2, keepdims=True)
    arr = lum + (arr - lum) * 1.18
    arr *= A_["vig"][..., None]
    arr += A_["leak"][..., None] * 0.10 * np.asarray([1.0, 0.88, 0.62], np.float32)

    fade = ss(0.0, 0.5, t)
    warm_white = np.asarray([1.0, 0.96, 0.90], np.float32) * 0.94
    arr = arr * fade + warm_white * (1.0 - fade)

    np.clip(arr, 0.0, 1.0, out=arr)
    return (arr * 255.0 + 0.5).astype(np.uint8).tobytes()


def _worker_frame(f):
    return render_frame(f)


def frame_array(f):
    return np.frombuffer(render_frame(f), np.uint8).reshape(FH, FW, 3)


# --------------------------------------------------------------------------- entry points
def render_stills(out_dir, max_side=960):
    build_assets()
    prev = Path(out_dir) / "preview"
    prev.mkdir(parents=True, exist_ok=True)
    for name, t in (("key1-balcony", 0.35), ("key2-tilt", 2.15), ("key3-reveal", 4.30), ("key4-vista", 6.90)):
        f = int(round(t * FPS))
        t0 = time.time()
        im = Image.fromarray(frame_array(f))
        im.thumbnail((max_side, max_side * 16 // 9), Image.LANCZOS)
        im.save(prev / f"{name}.jpg", quality=88)
        print(f"[still] {name}.jpg  t={t:.2f}s  frame={f}  {time.time() - t0:.2f}s")
    print("[stills] done")


def render_video(out_path, wav_path, workers):
    build_assets()
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error", "-stats",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{FW}x{FH}", "-r", str(FPS), "-i", "-",
        "-i", str(wav_path),
        "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-pix_fmt", "yuv420p",
        "-profile:v", "high", "-level", "4.2", "-x264-params", "keyint=60:min-keyint=15:ref=4",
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
        for data in pool.imap(_worker_frame, range(N_FRAMES), chunksize=2):
            proc.stdin.write(data)
            done += 1
            if done % 30 == 0:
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
    here = Path(__file__).resolve().parent
    ap = argparse.ArgumentParser()
    ap.add_argument("--full", action="store_true")
    ap.add_argument("--stills", action="store_true")
    ap.add_argument("--out", default=str(here / "out"))
    ap.add_argument("--workers", type=int, default=max(1, os.cpu_count() or 2))
    args = ap.parse_args()
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    wav_path = out_dir / "soundtrack.wav"
    audio_mod.write_wav(wav_path, audio_mod.synthesise())
    print(f"[audio] wrote {wav_path}")

    if args.full:
        render_video(out_dir / "floating-kingdom.mp4", wav_path, args.workers)
    if args.stills or not args.full:
        render_stills(out_dir)


if __name__ == "__main__":
    main()
