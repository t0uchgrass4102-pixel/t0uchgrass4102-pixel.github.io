#!/usr/bin/env python3
"""Renders the "Make It in This World" hopecore short.

18 seconds, 1080x1920 (9:16), 60 fps. Four procedurally drawn cinematic scenes
(golden-hour forest, twilight shoreline, rainy neon street, shooting star over a
mountain ridge) with a handheld film look, crossfaded to the beat, and lowercase
serif text inside the TikTok / Shorts safe zone. Frames are piped straight into
ffmpeg with the synthesised score from audio.py.

    python3 hopecore/render.py --stills   # 4 preview JPEGs + soundtrack stats
    python3 hopecore/render.py --full     # the MP4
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
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
import audio as audio_mod  # noqa: E402

FPS = 60
DURATION = 18.0
N_FRAMES = int(round(FPS * DURATION))
SCENE_LEN = 4.5
N_SCENES = 4
XFADE = 0.32

FW, FH = 1080, 1920  # delivery size
W, H = 540, 960      # half-res working canvas for the scenes

PX, PY = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
NX = (PX / (W - 1)).astype(np.float32)
NY = (PY / (H - 1)).astype(np.float32)

LNW, LNH = 180, 320
_LNX, _LNY = np.meshgrid(np.linspace(0.0, 1.0, LNW, dtype=np.float32),
                         np.linspace(0.0, 1.0, LNH, dtype=np.float32))

CACHE = {}


# --------------------------------------------------------------------------- helpers
def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def ss(e0, e1, x):
    return float(smoothstep(e0, e1, x))


def _f_img(a):
    return Image.fromarray(np.ascontiguousarray(a, dtype=np.float32), mode="F")


def resize_f(a, w, h):
    return np.asarray(_f_img(a).resize((w, h), Image.BICUBIC), dtype=np.float32)


def noise(w, h, nx, ny, rng):
    g = rng.random((ny, nx)).astype(np.float32)
    return np.asarray(Image.fromarray(g, mode="F").resize((w, h), Image.BICUBIC), dtype=np.float32)


def add_gauss(img, cx, cy, radius, color, strength):
    h, w = img.shape[:2]
    r = int(radius * 2.7) + 1
    x0, y0 = int(cx) - r, int(cy) - r
    x1, y1 = x0 + 2 * r + 1, y0 + 2 * r + 1
    if x1 <= 0 or y1 <= 0 or x0 >= w or y0 >= h:
        return
    ax0, ay0 = max(x0, 0), max(y0, 0)
    ax1, ay1 = min(x1, w), min(y1, h)
    xs = np.arange(ax0, ax1, dtype=np.float32)
    ys = np.arange(ay0, ay1, dtype=np.float32)
    gx = np.exp(-((xs - cx) / radius) ** 2)
    gy = np.exp(-((ys - cy) / radius) ** 2)
    img[ay0:ay1, ax0:ax1] += (np.outer(gy, gx) * strength)[..., None] * np.asarray(color, np.float32)


def shift_xy(a, dx, dy):
    if dx == 0 and dy == 0:
        return a
    h, w = a.shape[:2]
    ys = np.clip(np.arange(h) + dy, 0, h - 1)
    xs = np.clip(np.arange(w) + dx, 0, w - 1)
    return a[ys][:, xs]


# --------------------------------------------------------------------------- scene 1: forest
def _init_forest():
    rng = np.random.default_rng(1101)
    top = np.array([1.02, 0.74, 0.40], np.float32)
    bot = np.array([0.20, 0.185, 0.095], np.float32)
    g = smoothstep(0.0, 1.0, NY)[..., None]
    base = top * (1.0 - g) + bot * g
    sx, sy = 0.63 * W, 0.28 * H
    R = np.sqrt((PX - sx) ** 2 + (PY - sy) ** 2) / H
    TH = np.arctan2(PY - sy, PX - sx)
    base = base * (0.50 + 0.80 * np.exp(-(R / 0.42) ** 2))[..., None]
    base *= (1.0 - 0.52 * smoothstep(0.76, 1.0, NY))[..., None]

    mask = np.zeros((H, W), np.float32)
    for depth, width, occ, count in ((0.0, 7, 0.42, 7), (0.5, 13, 0.78, 6), (1.0, 24, 0.96, 4)):
        for _ in range(count):
            cx = rng.uniform(-0.04, 1.04) * W
            wpx = width * rng.uniform(0.6, 1.5)
            lean = rng.uniform(-0.05, 0.05) * W
            ph = rng.uniform(0.0, 6.28)
            wob = wpx * (0.44 * np.sin(NY * 3.1 + ph) + 0.20 * np.sin(NY * 8.3 + ph * 2.0))
            taper = 0.72 + 0.55 * NY
            dx = np.abs(PX - (cx + lean * (NY - 0.5) + wob))
            ww = wpx * taper
            soft = max(1.0, wpx * (0.14 + 0.10 * depth))
            m = (0.5 - 0.5 * np.tanh((dx - ww) / soft)).astype(np.float32)
            mask = np.maximum(mask, m * occ)
    canopy = np.clip(noise(W, H, 5, 7, rng) * 1.4 - 0.35, 0.0, 1.0) * smoothstep(0.28, 0.0, NY) * 0.62
    mask = np.clip(np.maximum(mask, canopy), 0.0, 1.0)

    # soft foliage clumps hanging in the haze: breaks up the vertical trunks
    frng = np.random.default_rng(1102)
    foliage = np.zeros((H, W, 3), np.float32)
    for _ in range(74):
        add_gauss(foliage, frng.uniform(0.0, 1.0) * W, frng.uniform(0.0, 0.60) * H,
                  frng.uniform(26.0, 88.0), (1.0, 1.0, 1.0), frng.uniform(0.25, 0.90))
    foliage = np.clip(foliage, 0.0, 1.0) * (0.60 + 0.40 * NY)[..., None]
    foliage_col = (np.array([0.070, 0.064, 0.030], np.float32)
                   + np.exp(-(R / 0.50) ** 2)[..., None] * np.array([0.50, 0.34, 0.13], np.float32))

    trunk_col = np.array([0.055, 0.045, 0.030], np.float32)
    rim = np.exp(-(R / 0.30) ** 2)[..., None] * np.array([0.62, 0.38, 0.15], np.float32)
    trunk = trunk_col + rim

    fog = np.clip((noise(W, H, 4, 7, rng) - 0.30) * 1.5, 0.0, 1.0)

    n_m = 230
    motes = np.stack([
        rng.uniform(0, W, n_m), rng.uniform(0, H, n_m), rng.uniform(1.4, 5.0, n_m),
        rng.uniform(0.006, 0.040, n_m), rng.uniform(0, 6.28, n_m), rng.uniform(0.18, 0.55, n_m),
    ], axis=1).astype(np.float32)
    n_b = 26
    bokeh = np.stack([
        rng.uniform(0, W, n_b), rng.uniform(0, H, n_b), rng.uniform(9, 22, n_b),
        rng.uniform(0, 6.28, n_b), rng.uniform(0.03, 0.075, n_b),
    ], axis=1).astype(np.float32)
    return dict(base=base, mask=mask, trunk=trunk, fog=fog, R=R, TH=TH, motes=motes, bokeh=bokeh,
                foliage=foliage, foliage_col=foliage_col)


def scene_forest(u, t):
    c = CACHE.get("forest")
    if c is None:
        c = _init_forest()
        CACHE["forest"] = c
    img = c["base"].copy()
    R, TH = c["R"], c["TH"]

    ang = TH * 11.0 + 0.8 * np.sin(TH * 4.0 + t * 0.28) + t * 0.20
    rays = (0.5 + 0.5 * np.sin(ang)) ** 3
    rays *= np.exp(-R / 0.55) * smoothstep(0.015, 0.09, R)
    img += (rays * 0.42)[..., None] * np.array([1.0, 0.74, 0.40], np.float32)

    sun = np.exp(-(R / 0.055) ** 2) * 1.05 + np.exp(-(R / 0.18) ** 2) * 0.30
    img += sun[..., None] * np.array([1.0, 0.88, 0.62], np.float32)

    fog = np.roll(c["fog"], shift=(int(-t * 5.0) % H, int(t * 11.0) % W), axis=(0, 1))
    img += (fog * (0.30 + 0.35 * NY) * 0.30)[..., None] * np.array([1.0, 0.70, 0.36], np.float32)

    fm = c["foliage"] * 0.80
    img = img * (1.0 - fm) + c["foliage_col"] * fm

    m = c["mask"][..., None]
    img = img * (1.0 - m) + c["trunk"] * m

    for i in range(len(c["motes"])):
        x0, y0, r, sp, ph, br = c["motes"][i]
        cx = (x0 + 14.0 * math.sin(t * 0.55 + ph) + 9.0 * u) % W
        cy = (y0 - sp * t * H) % H
        tw = 0.65 + 0.35 * math.sin(t * 1.7 + ph * 2.3)
        add_gauss(img, cx, cy, r, (1.0, 0.84, 0.55), br * tw * 0.55)
    for i in range(len(c["bokeh"])):
        x0, y0, r, ph, br = c["bokeh"][i]
        cx = (x0 + 22.0 * math.sin(t * 0.31 + ph)) % W
        cy = (y0 - 6.0 * t + 9.0 * math.sin(t * 0.23 + ph)) % H
        add_gauss(img, cx, cy, r, (1.0, 0.80, 0.50), br)
    return img


# --------------------------------------------------------------------------- scene 2: ocean
def _init_ocean():
    rng = np.random.default_rng(2202)
    c_top = np.array([0.030, 0.055, 0.185], np.float32)
    c_mid = np.array([0.310, 0.175, 0.350], np.float32)
    c_hor = np.array([0.980, 0.520, 0.250], np.float32)
    hor = 0.60
    ty = np.clip(NY / hor, 0.0, 1.0)
    a = smoothstep(0.0, 0.80, ty)[..., None]
    b = smoothstep(0.58, 1.0, ty)[..., None]
    sky = c_top * (1.0 - a) + c_mid * a
    sky = sky * (1.0 - b) + c_hor * b
    hd = np.sqrt((PX - 0.5 * W) ** 2 + (PY - hor * H) ** 2) / H
    return dict(sky=sky, hd=hd, hor=hor, sand=0.88,
                c1=noise(W, H, 3, 11, rng), c2=noise(W, H, 6, 20, rng), wn=noise(W, H, 8, 26, rng))


def scene_ocean(u, t):
    c = CACHE.get("ocean")
    if c is None:
        c = _init_ocean()
        CACHE["ocean"] = c
    hor, sy = c["hor"], c["sand"]
    hd = c["hd"]

    glow = np.exp(-(hd / 0.11) ** 2) * 1.55 + np.exp(-(hd / 0.34) ** 2) * 0.42
    sky = c["sky"] + glow[..., None] * np.array([1.0, 0.60, 0.28], np.float32)
    sky += (np.exp(-(hd / 0.030) ** 2) * 0.95)[..., None] * np.array([1.0, 0.86, 0.62], np.float32)

    n = (np.roll(c["c1"], shift=(0, int(t * 7) % W), axis=1) * 0.62
         + np.roll(c["c2"], shift=(0, int(t * 13) % W), axis=1) * 0.38)
    band = smoothstep(hor, hor - 0.34, NY) * smoothstep(0.03, 0.20, NY)
    cm = smoothstep(0.48, 0.78, n) * band * 0.70
    lit = np.exp(-(hd / 0.42) ** 2)[..., None]
    ccol = (np.array([0.075, 0.065, 0.155], np.float32) * (1.0 - lit)
            + np.array([0.90, 0.42, 0.25], np.float32) * lit)
    sky = sky * (1.0 - cm[..., None]) + ccol * cm[..., None]

    dd = np.clip((NY - hor) / (sy - hor), 0.0005, 1.0)
    persp = 1.0 / (dd + 0.055)
    wob = np.roll(c["wn"], shift=(0, int(t * 5) % W), axis=1)
    phase = persp * 4.4 + t * 1.9 + wob * 1.6
    wave = (np.sin(phase + (NX - 0.5) * (2.4 * dd + 0.8)) * 0.72
            + np.sin(phase * 2.07 + 1.3) * 0.28)
    wr = np.clip(0.5 + 0.5 * wave, 0.0, 1.0)
    w = np.exp(-dd * 2.7)[..., None]
    oc = (np.array([0.030, 0.065, 0.110], np.float32) * (1.0 - w)
          + np.array([0.62, 0.35, 0.27], np.float32) * w)
    oc = oc * (0.66 + 0.60 * (wr ** 1.6))[..., None]

    path = np.exp(-((NX - 0.5) / (0.022 + 0.30 * dd)) ** 2)
    glit = path * wr ** 6 * (1.0 - 0.5 * dd) * 1.9
    oc += glit[..., None] * np.array([1.0, 0.74, 0.44], np.float32)

    foam = np.zeros((H, W), np.float32)
    for k in range(3):
        ph = (t * 0.16 + k / 3.0) % 1.0
        df = 0.10 + 0.88 * (ph ** 1.8)
        width = 0.012 + 0.050 * df
        line = np.exp(-((dd - df) / width) ** 2)
        brk = 0.55 + 0.45 * np.sin(NX * 17.0 + k * 5.3 + wob * 9.0 + t * 0.5)
        foam += line * brk * (0.80 - 0.45 * df)
    foam = np.clip(foam, 0.0, 1.0)
    oc += foam[..., None] * np.array([0.90, 0.88, 0.90], np.float32) * 0.75

    s = np.clip((NY - sy) / (1.0 - sy), 0.0, 1.0)
    sand = np.zeros((H, W, 3), np.float32) + np.array([0.085, 0.070, 0.085], np.float32)
    refl_w = np.exp(-((NX - 0.5) ** 2) / 0.055)
    sand += (refl_w * np.exp(-s * 1.5) * 0.72)[..., None] * np.array([1.0, 0.56, 0.31], np.float32)
    sand += (np.exp(-((NY - sy) / 0.007) ** 2) * 0.65)[..., None] * np.array([1.0, 0.74, 0.48], np.float32)

    w_o = smoothstep(hor - 0.004, hor + 0.004, NY) * (1.0 - smoothstep(sy - 0.004, sy + 0.004, NY))
    w_s = smoothstep(sy - 0.004, sy + 0.004, NY)
    w_k = np.clip(1.0 - w_o - w_s, 0.0, 1.0)
    img = sky * w_k[..., None] + oc * w_o[..., None] + sand * w_s[..., None]

    haze = np.exp(-((NY - hor) / 0.045) ** 2) * 0.35
    img += haze[..., None] * np.array([1.0, 0.60, 0.34], np.float32)
    return img


# --------------------------------------------------------------------------- scene 3: rainy city
_CITY_SIGNS = [
    # cx, cy, half-width, half-height, colour, flicker rate, secondary rate, phase
    (0.20, 0.40, 0.028, 0.070, (1.0, 0.20, 0.62), 3.1, 11.0, 0.3),
    (0.80, 0.36, 0.026, 0.080, (0.20, 0.86, 1.0), 2.4, 9.0, 1.7),
    (0.52, 0.50, 0.105, 0.015, (1.0, 0.62, 0.22), 1.9, 7.0, 2.6),
    (0.33, 0.28, 0.052, 0.020, (1.0, 0.26, 0.22), 2.7, 12.0, 4.1),
    (0.66, 0.23, 0.040, 0.012, (0.25, 0.90, 1.0), 2.2, 8.0, 5.3),
    (0.13, 0.555, 0.050, 0.014, (0.30, 1.0, 0.62), 2.9, 10.0, 0.9),
    (0.89, 0.56, 0.042, 0.030, (1.0, 0.25, 0.55), 2.1, 9.5, 3.4),
    (0.23, 0.575, 0.082, 0.020, (1.0, 0.70, 0.36), 1.4, 5.0, 1.2),
    (0.74, 0.585, 0.095, 0.020, (1.0, 0.66, 0.34), 1.3, 4.6, 2.9),
    (0.52, 0.15, 0.085, 0.013, (1.0, 0.30, 0.60), 2.6, 10.5, 5.9),
]
_CITY_LAMPS = [
    (0.42, 0.345, 0.045, (1.0, 0.66, 0.32)),
    (0.63, 0.40, 0.042, (1.0, 0.62, 0.30)),
    (0.08, 0.46, 0.050, (1.0, 0.70, 0.38)),
    (0.95, 0.44, 0.048, (1.0, 0.64, 0.34)),
]


def _init_city():
    rng = np.random.default_rng(3303)
    y_st = 0.615

    def blocky(h_range, w_range):
        col = np.zeros(W, np.float32)
        x = 0
        while x < W:
            bw = int(rng.integers(w_range[0], w_range[1]))
            col[x:x + bw] = rng.uniform(*h_range)
            x += bw
        return col

    hf = blocky((0.06, 0.34), (36, 76))
    hn = blocky((0.16, 0.60), (48, 100))
    far_mask = ((NY < y_st) & (NY > (y_st - hf[None, :]))).astype(np.float32)
    near_mask = ((NY < y_st) & (NY > (y_st - hn[None, :]))).astype(np.float32)

    gy = np.arange(H, dtype=np.int32)[:, None]
    gx = np.arange(W, dtype=np.int32)[None, :]
    cell = ((gy % 18) < 10) & ((gx % 14) < 6)
    lit_small = (rng.random((H // 18 + 1, W // 14 + 1)) < 0.34).astype(np.float32)
    lit_up = np.kron(lit_small, np.ones((18, 14), np.float32))[:H, :W]
    brt = np.kron(rng.uniform(0.45, 1.0, lit_small.shape).astype(np.float32), np.ones((18, 14), np.float32))[:H, :W]
    win = (cell & (lit_up > 0.5) & (far_mask > 0.5) & (near_mask < 0.5)).astype(np.float32) * brt

    g = smoothstep(0.0, y_st, NY)[..., None]
    base = (np.array([0.050, 0.055, 0.098], np.float32) * (1.0 - g)
            + np.array([0.130, 0.105, 0.150], np.float32) * g)
    base = base * (1.0 - far_mask[..., None]) + np.array([0.088, 0.095, 0.138], np.float32) * far_mask[..., None]
    base = base * (1.0 - near_mask[..., None]) + np.array([0.038, 0.042, 0.062], np.float32) * near_mask[..., None]
    rim_far = np.clip(far_mask - np.roll(far_mask, 4, axis=0), 0.0, 1.0)
    rim_near = np.clip(near_mask - np.roll(near_mask, 4, axis=0), 0.0, 1.0)
    base += (rim_far * 0.35)[..., None] * np.array([0.30, 0.38, 0.62], np.float32)
    base += (rim_near * 0.30)[..., None] * np.array([0.22, 0.30, 0.52], np.float32)
    base += (win * 1.10)[..., None] * np.array([1.0, 0.70, 0.36], np.float32)
    road_w = smoothstep(y_st - 0.004, y_st + 0.004, NY)
    base = base * (1.0 - road_w[..., None]) + np.array([0.024, 0.028, 0.042], np.float32) * road_w[..., None]

    signs = []
    for cx, cy, sx, sy, col, f1, f2, ph in _CITY_SIGNS:
        dx = np.abs(NX - cx) / sx
        dy = np.abs(NY - cy) / sy
        core = smoothstep(1.0, 0.74, np.maximum(dx, dy))
        if sy > sx:
            seg = 0.55 + 0.45 * smoothstep(-0.25, 0.25, np.sin(NY * 250.0 + ph * 3.0))
        else:
            seg = 0.55 + 0.45 * smoothstep(-0.25, 0.25, np.sin(NX * 230.0 + ph * 3.0))
        halo = np.exp(-(dx ** 2 + dy ** 2) * 0.45)
        arr = ((core * seg * 1.15 + halo * 0.40)[..., None] * np.asarray(col, np.float32)).astype(np.float32)
        signs.append((arr, f1, f2, ph))
    lamps = []
    for cx, cy, r, col in _CITY_LAMPS:
        d2 = ((NX - cx) / r) ** 2 + ((NY - cy) / r) ** 2
        arr = ((np.exp(-d2 * 4.5) * 1.20 + np.exp(-d2 * 0.38) * 0.55)[..., None]
               * np.asarray(col, np.float32)).astype(np.float32)
        lamps.append(arr)
    return dict(base=base, y_st=y_st, road_w=road_w, signs=signs, lamps=lamps,
                mist=np.clip(noise(W, H, 4, 7, rng) - 0.40, 0.0, 1.0))


def _city_emissive(t):
    c = CACHE["city"]
    emis = np.zeros((H, W, 3), np.float32)
    for arr, f1, f2, ph in c["signs"]:
        fl = 0.80 + 0.20 * math.sin(t * f1 + ph) * (0.55 + 0.45 * math.sin(t * f2 + ph * 2.1))
        emis += arr * np.float32(fl)
    for arr in c["lamps"]:
        emis += arr
    return emis


def _road_reflection(emis, t, y_st):
    rows_y = 2.0 * y_st - NY
    fy = np.clip(rows_y * (H - 1), 0.0, H - 1.001)
    ry = fy.astype(np.int32)
    wy = (fy - ry)[..., None]
    depth = np.clip((NY - y_st) / (1.0 - y_st), 0.0, 1.0)
    jitter = (0.0055 * np.sin(NY * 70.0 + t * 3.6)
              + 0.0030 * np.sin(NY * 150.0 - t * 5.5 + NX * 12.0))
    fx = np.clip((NX + jitter * (0.3 + depth * 1.4)) * (W - 1), 0.0, W - 1.001)
    cx0 = fx.astype(np.int32)
    wx = (fx - cx0)[..., None]
    a = emis[ry, cx0]
    b = emis[ry, cx0 + 1]
    c_ = emis[ry + 1, cx0]
    d = emis[ry + 1, cx0 + 1]
    refl = (a * (1.0 - wx) + b * wx) * (1.0 - wy) + (c_ * (1.0 - wx) + d * wx) * wy
    refl = refl * (0.70 * (1.0 - 0.70 * depth))[:, :, None]
    smear = refl.copy()
    for k in (1, 2, 4, 8, 14):
        smear += np.roll(refl, shift=k, axis=0) * (0.55 / (1.0 + k))
    horiz = smear.copy()
    wsum = 1.0
    for k in (1, 2, 4, 8):
        wk = 0.6 / (1.0 + k)
        horiz += (np.roll(smear, shift=k, axis=1) + np.roll(smear, shift=-k, axis=1)) * wk
        wsum += 2.0 * wk
    horiz /= wsum
    return (0.45 * smear + 0.55 * horiz).astype(np.float32)


def scene_city(u, t):
    c = CACHE.get("city")
    if c is None:
        c = _init_city()
        CACHE["city"] = c
    emis = _city_emissive(t)
    img = c["base"].copy()
    occ = smoothstep(c["y_st"] + 0.050, c["y_st"], NY)
    img += emis * occ[..., None]
    refl = _road_reflection(emis, t, c["y_st"])
    img += refl * c["road_w"][..., None]
    mist = np.roll(c["mist"], shift=(int(-t * 4.0) % H, int(t * 8.0) % W), axis=(0, 1))
    img += (mist * 0.04)[..., None] * np.array([0.55, 0.65, 0.95], np.float32)
    sheen = smoothstep(c["y_st"], c["y_st"] + 0.05, NY) * 0.05
    img += sheen[..., None] * np.array([0.45, 0.52, 0.85], np.float32)
    return img


# --------------------------------------------------------------------------- scene 4: peaks
def _ridge(base_y, amp, seed, detail=0.012):
    rng = np.random.default_rng(9100 + seed)

    def smooth1d(n_pts, kernel_w, passes):
        r = rng.random(n_pts).astype(np.float32)
        r = np.interp(np.linspace(0.0, n_pts - 1.0, W), np.arange(float(n_pts)), r).astype(np.float32)
        kernel = np.ones(kernel_w, np.float32) / kernel_w
        pad = kernel_w // 2
        for _ in range(passes):
            r = np.convolve(np.pad(r, pad, mode="edge"), kernel, mode="valid")
        return r

    r = smooth1d(48, 11, 2)
    r = (r - r.min()) / (r.max() - r.min() + 1e-6)
    r = r ** 1.12
    d = smooth1d(170, 5, 1) - 0.5
    return (base_y + (r - 0.5) * amp + d * detail).astype(np.float32)


def _init_peaks():
    rng = np.random.default_rng(4404)
    g = smoothstep(0.0, 0.80, NY)[..., None]
    sky = (np.array([0.010, 0.016, 0.050], np.float32) * (1.0 - g)
           + np.array([0.060, 0.080, 0.150], np.float32) * g)
    ang = math.radians(26.0)
    s = (NX - 0.30) * math.cos(ang) + (NY - 0.10) * math.sin(ang)
    band = np.exp(-((s - 0.28) / 0.17) ** 2)
    neb = np.clip(0.66 * noise(W, H, 4, 6, rng) + 0.34 * noise(W, H, 9, 14, rng), 0.0, 1.0)
    dust = np.clip(neb * 1.8 - 0.55, 0.0, 1.0)
    warm = np.clip(neb * 2.2 - 1.0, 0.0, 1.0)[..., None]
    mw_col = (np.array([0.30, 0.28, 0.52], np.float32) * (1.0 - warm)
              + np.array([0.55, 0.36, 0.30], np.float32) * warm)
    sky = sky + (band * dust)[..., None] * mw_col * 0.82
    sky = sky * (1.0 - 0.5 * band * np.clip(1.15 - neb * 1.9, 0.0, 1.0))[..., None]
    return dict(sky=sky, r_far=_ridge(0.630, 0.090, 1), r_near=_ridge(0.720, 0.115, 2))


def scene_peaks(u, t):
    c = CACHE.get("peaks")
    if c is None:
        c = _init_peaks()
        CACHE["peaks"] = c
    img = c["sky"].copy()
    img += (np.exp(-((NY - 0.60) / 0.10) ** 2) * 0.20)[..., None] * np.array([0.32, 0.30, 0.42], np.float32)

    far = smoothstep(-0.003, 0.003, NY - c["r_far"][None, :])
    rim = np.exp(-((NY - c["r_far"][None, :]) / 0.011) ** 2) * 0.30
    far_col = np.array([0.040, 0.052, 0.085], np.float32) + rim[..., None] * np.array([0.45, 0.42, 0.58], np.float32)
    img = img * (1.0 - far[..., None]) + far_col * far[..., None]

    near = smoothstep(-0.003, 0.003, NY - c["r_near"][None, :])
    img = img * (1.0 - near[..., None]) + np.array([0.012, 0.016, 0.030], np.float32) * near[..., None]
    img += (smoothstep(0.78, 1.0, NY) * 0.10)[..., None] * np.array([0.22, 0.20, 0.26], np.float32)
    return img


# --------------------------------------------------------------------------- full-res extras
def _init_stars():
    rng = np.random.default_rng(4405)
    n = 2600
    x = rng.uniform(0, FW, n)
    y = rng.uniform(0, FH * 0.80, n)
    ang = math.radians(26.0)
    nb = 1000
    s_par = rng.uniform(-0.05, 0.85, nb)
    p_par = rng.normal(0.0, 0.075, nb)
    bx = (0.30 + s_par * math.cos(ang) - p_par * math.sin(ang)) * FW
    by = (0.10 + s_par * math.sin(ang) + p_par * math.cos(ang)) * FH * 0.80
    keep = (bx >= 0) & (bx < FW - 1) & (by >= 0) & (by < FH * 0.80)
    x = np.concatenate([x, bx[keep]])
    y = np.concatenate([y, by[keep]])
    n = len(x)
    m = rng.random(n) ** 2.6
    idx = (y.astype(np.int64) * FW + x.astype(np.int64)).astype(np.int64)
    big = np.argsort(m)[-60:]
    if "peaks" not in CACHE:
        CACHE["peaks"] = _init_peaks()
    r_far = CACHE["peaks"]["r_far"]
    sky_mask_half = smoothstep(0.004, -0.004, NY - r_far[None, :]).astype(np.float32)
    return dict(idx=idx, b=(0.10 + 1.05 * m).astype(np.float32),
                ph=rng.uniform(0, 6.28, n).astype(np.float32), rate=rng.uniform(0.8, 2.6, n).astype(np.float32),
                bx=x[big].astype(np.float32), by=y[big].astype(np.float32), bb=m[big].astype(np.float32),
                bph=rng.uniform(0, 6.28, len(big)).astype(np.float32),
                brate=rng.uniform(0.8, 2.4, len(big)).astype(np.float32),
                mask=resize_f(np.ascontiguousarray(sky_mask_half), FW, FH))


def _star_layer(t):
    s = CACHE.get("stars")
    if s is None:
        s = _init_stars()
        CACHE["stars"] = s
    tw = 0.68 + 0.32 * np.sin(t * s["rate"] + s["ph"])
    lum = np.bincount(s["idx"], weights=(s["b"] * tw).astype(np.float64),
                      minlength=FH * FW).astype(np.float32).reshape(FH, FW)
    layer = lum[..., None] * np.array([0.92, 0.95, 1.06], np.float32)
    for i in range(len(s["bx"])):
        twb = 0.7 + 0.3 * math.sin(t * float(s["brate"][i]) + float(s["bph"][i]))
        add_gauss(layer, float(s["bx"][i]), float(s["by"][i]), 2.4 + 2.4 * float(s["bb"][i]),
                  (0.85, 0.90, 1.0), 0.55 * float(s["bb"][i]) * twb)
    return layer


def _meteor_layer(u):
    out = None
    for u0, u1, p0, p1, bright, thick in (
        (1.15, 1.80, (0.20, 0.10), (0.68, 0.25), 1.0, 1.9),
        (3.30, 3.85, (0.62, 0.06), (0.86, 0.14), 0.5, 1.2),
    ):
        if not (u0 <= u <= u1):
            continue
        k = (u - u0) / (u1 - u0)
        e = 1.0 - (1.0 - k) ** 2
        x0, y0 = p0[0] * FW, p0[1] * FH
        x1, y1 = p1[0] * FW, p1[1] * FH
        hx, hy = x0 + (x1 - x0) * e, y0 + (y1 - y0) * e
        dx, dy = x1 - x0, y1 - y0
        ln = math.hypot(dx, dy)
        ux, uy = dx / ln, dy / ln
        tail = 170.0 if bright > 0.8 else 110.0
        fade = min(1.0, k / 0.12) * (1.0 - max(0.0, (k - 0.72) / 0.28))
        xs0 = int(max(0, min(hx, hx - ux * tail) - 14))
        xs1 = int(min(FW, max(hx, hx - ux * tail) + 14))
        ys0 = int(max(0, min(hy, hy - uy * tail) - 14))
        ys1 = int(min(FH, max(hy, hy - uy * tail) + 14))
        if xs1 <= xs0 or ys1 <= ys0:
            continue
        gy, gx = np.mgrid[ys0:ys1, xs0:xs1].astype(np.float32)
        rx, ry = gx - hx, gy - hy
        along = rx * ux + ry * uy
        perp = rx * uy - ry * ux
        tpar = np.clip(-along / tail, 0.0, 1.0)
        behind = np.exp(-(perp / thick) ** 2) * (1.0 - tpar) ** 2.6
        ahead = np.exp(-((along / (thick * 1.6)) ** 2 + (perp / thick) ** 2))
        seg = np.where(along <= 0.0, behind, ahead) * fade * bright
        head = np.exp(-((rx ** 2 + ry ** 2) / (thick * 2.6) ** 2)) * fade * bright * 1.6
        patch = (seg + head)[..., None] * np.array([1.0, 0.96, 0.88], np.float32)
        if out is None:
            out = np.zeros((FH, FW, 3), np.float32)
        out[ys0:ys1, xs0:xs1] += patch
    return out


def _init_rain():
    rng = np.random.default_rng(3304)
    n = 520
    return dict(
        x0=(rng.uniform(-0.1, 1.1, n) * FW).astype(np.float32),
        y0=(rng.uniform(0, 1, n) * (FH + 240)).astype(np.float32),
        ln=rng.uniform(24, 92, n).astype(np.float32),
        spd=rng.uniform(1400, 2500, n).astype(np.float32),
        al=rng.uniform(0.16, 0.55, n).astype(np.float32),
    )


def _rain_layer(t):
    r = CACHE.get("rain")
    if r is None:
        r = _init_rain()
        CACHE["rain"] = r
    layer = np.zeros((FH, FW), np.float32)
    span = FH + 240.0
    slant = -0.20
    for i in range(len(r["x0"])):
        hy = (float(r["y0"][i]) + float(r["spd"][i]) * t) % span - 120.0
        hx = (float(r["x0"][i]) + slant * hy) % FW
        ln = int(r["ln"][i])
        k = np.arange(ln, dtype=np.float32)
        px = hx - slant * ln + slant * k
        py = hy - ln + k
        ok = (py >= 0) & (py < FH - 1) & (px >= 1) & (px < FW - 2)
        if not ok.any():
            continue
        px, py, kk = px[ok], py[ok], k[ok]
        ix = px.astype(np.int32)
        iy = py.astype(np.int32)
        fx, fy = px - ix, py - iy
        val = r["al"][i] * (0.35 + 0.65 * kk / ln)
        np.add.at(layer, (iy, ix), val * (1 - fx) * (1 - fy))
        np.add.at(layer, (iy, ix + 1), val * fx * (1 - fy))
        np.add.at(layer, (iy + 1, ix), val * (1 - fx) * fy)
        np.add.at(layer, (iy + 1, ix + 1), val * fx * fy)
    return layer


def scene_extra(idx, u, t):
    if idx == 2:
        return _rain_layer(t)[..., None] * (np.array([0.74, 0.84, 1.0], np.float32) * 0.55)
    if idx == 3:
        stars = CACHE.get("stars")
        if stars is None:
            stars = _init_stars()
            CACHE["stars"] = stars
        out = _star_layer(t)
        met = _meteor_layer(u)
        if met is not None:
            out = out + met
        return out * stars["mask"][..., None]
    return None


# --------------------------------------------------------------------------- text + finishing
TEXT_SPECS = [
    (0.55, 4.30, "sometimes i forget how lucky i am..."),
    (5.00, 10.00, "...to just exist at the exact same time as sunsets, rain, and late-night drives."),
    (11.00, 16.60, "maybe we really are going to make it in this world."),
]
TEXT_COLOR = np.array([0.965, 0.945, 0.905], np.float32)


def _load_font(size):
    here = Path(__file__).resolve().parent
    for p in (here / "fonts" / "EBGaramond.ttf",
              Path("/usr/share/fonts/truetype/ebgaramond/EBGaramond12-Regular.ttf"),
              Path("/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf")):
        if p.exists():
            f = ImageFont.truetype(str(p), size)
            try:
                f.set_variation_by_axes([400])
            except Exception:
                try:
                    f.set_variation_by_name("Regular")
                except Exception:
                    pass
            return f
    return ImageFont.load_default()


def _wrap(text, font, draw, max_w):
    words = text.split()
    lines, cur = [], ""
    for word in words:
        trial = (cur + " " + word).strip()
        if draw.textlength(trial, font=font) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def _init_texts():
    font = _load_font(62)
    probe = ImageDraw.Draw(Image.new("L", (FW, FH), 0))
    max_w = int(FW * 0.72)
    cx = FW // 2
    cy = int(FH * 0.435)
    layers = []
    for t0, t1, text in TEXT_SPECS:
        lines = _wrap(text, font, probe, max_w)
        mask_im = Image.new("L", (FW, FH), 0)
        d = ImageDraw.Draw(mask_im)
        line_h = int(round(font.size * 1.52))
        y = cy - (line_h * len(lines)) // 2
        for line in lines:
            w = d.textlength(line, font=font)
            d.text((cx - w / 2.0, y), line, font=font, fill=255)
            y += line_h
        sh = mask_im.filter(ImageFilter.GaussianBlur(7))
        layers.append((t0, t1, np.asarray(mask_im, np.float32) / 255.0,
                       np.roll(np.asarray(sh, np.float32) / 255.0, 4, axis=0)))
    return layers


def _init_finish():
    fx = (np.arange(FW, dtype=np.float32) / (FW - 1) - 0.5)[None, :]
    fy = (np.arange(FH, dtype=np.float32) / (FH - 1) - 0.46)[:, None]
    rr = np.sqrt((fx / 0.62) ** 2 + (fy / 0.56) ** 2)
    vig = (1.0 - 0.46 * smoothstep(0.42, 1.05, rr)).astype(np.float32)
    # gentle darkening behind the text band so the overlay stays readable
    yn = (np.arange(FH, dtype=np.float32) / (FH - 1))[:, None]
    xn = (np.arange(FW, dtype=np.float32) / (FW - 1))[None, :]
    band = smoothstep(0.25, 0.37, yn) * smoothstep(0.67, 0.55, yn) * smoothstep(0.58, 0.14, np.abs(xn - 0.5))
    vig *= (1.0 - 0.24 * band).astype(np.float32)
    rng = np.random.default_rng(5505)
    grain = [rng.standard_normal((FH, FW), dtype=np.float32) for _ in range(4)]
    return vig, grain


def warmup():
    for key, fn in (("peaks", _init_peaks),):
        if key not in CACHE:
            CACHE[key] = fn()
    for key, fn in (("forest", _init_forest), ("ocean", _init_ocean), ("city", _init_city)):
        if key not in CACHE:
            CACHE[key] = fn()
    if "stars" not in CACHE:
        CACHE["stars"] = _init_stars()
    if "rain" not in CACHE:
        CACHE["rain"] = _init_rain()
    if "texts" not in CACHE:
        CACHE["texts"] = _init_texts()
    if "finish" not in CACHE:
        CACHE["finish"] = _init_finish()


def to_full(img_half, i, u):
    k = float(np.clip(u / SCENE_LEN, 0.0, 1.0))
    zoom = 1.0 + 0.045 * k ** 1.3
    cw, ch = W / zoom, H / zoom
    cx = W * 0.5 + 10.0 * math.sin(u * 0.6 + i * 1.7)
    cy = H * 0.5 - 14.0 * k + 8.0 * math.sin(u * 0.8 + i)
    l, tp = cx - cw / 2.0, cy - ch / 2.0
    r, b = l + cw, tp + ch
    if l < 0:
        r -= l
        l = 0.0
    if tp < 0:
        b -= tp
        tp = 0.0
    if r > W:
        l -= r - W
        r = float(W)
    if b > H:
        tp -= b - H
        b = float(H)
    l = max(0.0, l)
    tp = max(0.0, tp)
    out = np.empty((FH, FW, 3), np.float32)
    box = (l, tp, min(r, float(W)), min(b, float(H)))
    for c in range(3):
        im = _f_img(img_half[..., c]).resize((FW, FH), Image.BICUBIC, box=box)
        out[..., c] = np.asarray(im, np.float32)
    return out


def render_frame(f):
    t = f / FPS
    i = min(int(t / SCENE_LEN), N_SCENES - 1)
    u = t - i * SCENE_LEN
    img = SCENES[i](u, t)
    leak = 0.0
    if i < N_SCENES - 1 and u > SCENE_LEN - XFADE:
        prog = min(max((u - (SCENE_LEN - XFADE)) / XFADE, 0.0), 1.0)
        w = ss(0.0, 1.0, prog)
        nxt = SCENES[i + 1](t - (i + 1) * SCENE_LEN, t)
        img = img * (1.0 - w) + nxt * w
        leak = math.sin(math.pi * prog) ** 2
        extra = [(i, u, 1.0 - w), (i + 1, t - (i + 1) * SCENE_LEN, w)]
    else:
        extra = [(i, u, 1.0)]
    # the zoom is driven by the outgoing scene's local time
    full = to_full(img, i, u)

    dx = int(round(3.0 * math.sin(t * 7.1) + 1.8 * math.sin(t * 12.7 + 1.1) + 4.5 * math.sin(t * 0.33 + 0.4)))
    dy = int(round(2.6 * math.sin(t * 6.3 + 0.5) + 1.6 * math.sin(t * 11.1 + 2.2) + 4.0 * math.sin(t * 0.29 + 1.3)))
    full = shift_xy(full, dx, dy)

    for (idx, uu, wgt) in extra:
        ex = scene_extra(idx, uu, t)
        if ex is not None:
            full = full + ex * wgt
    if leak > 0.0:
        full = full + leak * 0.30 * np.array([1.0, 0.60, 0.32], np.float32)

    vig, grain = CACHE["finish"]
    full = full / (1.0 + 0.22 * full)
    full *= vig[..., None]
    g = grain[(f // 3) % len(grain)]
    if (f // 3) % 2:
        g = g[::-1, ::-1]
    full += g[..., None] * 0.026

    fade = ss(0.0, 0.7, t) * ss(0.0, 0.9, DURATION - t)
    full = full * fade + 0.010 * (1.0 - fade)

    for t0, t1, mask, sh in CACHE["texts"]:
        if t < t0 or t > t1:
            continue
        a = ss(0.0, 0.55, t - t0) * ss(0.0, 0.5, t1 - t)
        if a <= 0.0:
            continue
        full *= (1.0 - 0.46 * sh * a)[..., None]
        am = (mask * a)[..., None]
        full *= (1.0 - am)
        full += am * TEXT_COLOR

    np.clip(full, 0.0, 1.0, out=full)
    return (full * 255.0 + 0.5).astype(np.uint8).tobytes()


SCENES = [scene_forest, scene_ocean, scene_city, scene_peaks]


def _worker_frame(f):
    return render_frame(f)


def frame_array(f):
    return np.frombuffer(render_frame(f), np.uint8).reshape(FH, FW, 3)


def render_stills(out_dir, max_side=960):
    warmup()
    prev = Path(out_dir) / "preview"
    prev.mkdir(parents=True, exist_ok=True)
    picks = [("scene1", 2.2), ("scene2", 2.2), ("scene3", 2.2), ("scene4", 1.45)]
    times = [(name, local + i * SCENE_LEN) for i, (name, local) in enumerate(picks)]
    times.append(("transition-1-2", 4.5))
    for name, t in times:
        f = int(round(t * FPS))
        t0 = time.time()
        arr = frame_array(f)
        im = Image.fromarray(arr)
        im.thumbnail((max_side, max_side * 16 // 9), Image.LANCZOS)
        im.save(prev / f"{name}.jpg", quality=88)
        print(f"[still] {name}.jpg  t={t:.2f}s  frame={f}  {time.time() - t0:.2f}s")
    print("[stills] done")


def render_video(out_path, wav_path, workers):
    warmup()
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error", "-stats",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{FW}x{FH}", "-r", str(FPS), "-i", "-",
        "-i", str(wav_path),
        "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p",
        "-profile:v", "high", "-level", "4.2",
        "-x264-params", "keyint=120:min-keyint=30:ref=4",
        "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
        "-c:a", "aac", "-b:a", "256k", "-ar", "48000",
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
    here = Path(__file__).resolve().parent
    ap = argparse.ArgumentParser()
    ap.add_argument("--full", action="store_true", help="render the MP4")
    ap.add_argument("--stills", action="store_true", help="render preview stills + soundtrack only")
    ap.add_argument("--out", default=str(here / "out"))
    ap.add_argument("--workers", type=int, default=max(1, os.cpu_count() or 2))
    args = ap.parse_args()
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    wav_path = out_dir / "soundtrack.wav"
    mix = audio_mod.synthesise()
    audio_mod.write_wav(wav_path, mix)
    print(f"[audio] wrote {wav_path}")

    if args.full:
        render_video(out_dir / "make-it-in-this-world.mp4", wav_path, args.workers)
    if args.stills or not args.full:
        render_stills(out_dir)


if __name__ == "__main__":
    main()
