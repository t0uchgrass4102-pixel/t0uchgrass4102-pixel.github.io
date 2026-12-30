#!/usr/bin/env python3
"""Renders "In This World (Part 2)" — a 25.6 s hopecore edit built to the trend.

Format taken from the popular hopecore / "in this world" edits: fast cuts every
3-4 seconds over soft, warm footage of ordinary beautiful things, centred
serif text that fades in, a calm spoken narrator line per beat, gentle piano and
pads that swell into the closing line, and a loop back to the very first frame.

Scenes (all drawn procedurally, half-res working canvas upscaled to 1080x1920):
  A  sunrise over a city rooftop (also the looping closing shot)
  B  rain running down a window, warm lamp and mug inside
  C  dusk meadow with fireflies coming out
  D  night train window passing town lights
  E  campfire with two silhouettes and rising embers
  F  morning window: curtains, sun shafts, steam, dusty light

    python3 in-this-world/render.py --stills   # key stills + soundtrack
    python3 in-this-world/render.py --full     # the MP4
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
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT / "hopecore"))
sys.path.insert(0, str(ROOT / "floating-kingdom"))
import audio as hca  # noqa: E402  (hopecore/audio.py primitives)
import story_voices as sv  # noqa: E402  (edge-tts line synth)

_sp = importlib.util.spec_from_file_location("hc", ROOT / "hopecore" / "render.py")
hc = importlib.util.module_from_spec(_sp)
_sp.loader.exec_module(hc)
import itw_audio  # noqa: E402

FPS = 30
DURATION = 26.4
N_FRAMES = int(round(FPS * DURATION))
W, H, FW, FH = hc.W, hc.H, hc.FW, hc.FH
PX, PY, NX, NY = hc.PX, hc.PY, hc.NX, hc.NY
SMOOTH = hc.smoothstep
CACHE = {}
BOUNDS = [0.0, 5.0, 8.4, 11.8, 15.2, 18.6, 21.8, 26.4]
XFADE = 0.42
TEXT_COLOR = np.array([0.972, 0.952, 0.912], np.float32)
CAPTIONS = [
    (0.45, 2.35, "in this world, there are"),
    (2.60, 4.80, "sunrises you almost missed"),
    (5.20, 8.15, "rain on a window you're safe behind"),
    (8.60, 11.55, "fields where the fireflies come out just for you"),
    (12.00, 14.95, "night trains carrying people home to someone"),
    (15.40, 18.35, "fires that only exist because someone stayed"),
    (18.80, 21.55, "and mornings that keep coming back"),
    (22.00, 24.30, "maybe we really are going to make it in this world."),
    (24.50, 26.20, "follow for part two"),
]


def ss(e0, e1, x):
    return hc.ss(e0, e1, x)


def grad(stops):
    ys = np.linspace(0.0, 1.0, H, dtype=np.float32)
    cols = np.stack([np.interp(ys, [p for p, _ in stops], [c[k] for _, c in stops]) for k in range(3)], axis=1)
    return np.ascontiguousarray(np.repeat(cols.astype(np.float32)[:, None, :], W, axis=1))


def soft(a, div=4):
    return hc.resize_f(hc.resize_f(a, max(2, W // div), max(2, H // div)), W, H)


def circle_mask(cx, cy, r, feather=1.5):
    d = np.sqrt((PX - cx) ** 2 + (PY - cy) ** 2)
    return SMOOTH(r + feather, r - feather, d).astype(np.float32)


# --------------------------------------------------------------------------- scenes
_SA = {}


def _init_a():
    rng = np.random.default_rng(1101)
    sky = grad([(0.0, (0.05, 0.07, 0.22)), (0.30, (0.26, 0.22, 0.46)), (0.55, (0.82, 0.42, 0.38)),
                (0.72, (1.00, 0.68, 0.38)), (0.86, (1.00, 0.80, 0.50)), (1.0, (0.42, 0.26, 0.28))])
    cloud = hc.noise(2 * W, H, 7, 9, rng) * 0.6 + hc.noise(2 * W, H, 15, 16, rng) * 0.4

    def skyline(seed, seg, h0, h1):
        r2 = np.random.default_rng(seed)
        col = np.zeros(W, np.float32)
        x = 0
        while x < W:
            bw = int(r2.integers(*seg))
            col[x:x + bw] = float(r2.uniform(h0, h1))
            x += bw
        return col

    sf = skyline(11, (18, 42), 0.035, 0.105)
    sn = skyline(12, (26, 70), 0.07, 0.20)
    # lit windows on the near buildings
    win = np.zeros((H, W), np.float32)
    gy = np.arange(H, dtype=np.int32)[:, None]
    gx = np.arange(W, dtype=np.int32)[None, :]
    cell = ((gy % 22) < 10) & ((gx % 16) < 6)
    lit = (rng.random((H // 22 + 1, W // 16 + 1)) < 0.30).astype(np.float32)
    lit_up = np.kron(lit, np.ones((22, 16), np.float32))[:H, :W]
    near_mask = ((NY > (0.66 - sn[None, :])) & (NY <= 0.66)).astype(np.float32)
    far_mask = ((NY > (0.66 - sf[None, :])) & (NY <= 0.66)).astype(np.float32)
    win = cell.astype(np.float32) * lit_up * (near_mask > 0.5)
    ph = rng.uniform(0, 6.28, (H, W)).astype(np.float32)
    rate = rng.uniform(0.8, 2.2, (H, W)).astype(np.float32)
    return dict(sky=sky, cloud=cloud, sf=sf, sn=sn, win=win, ph=ph, rate=rate,
                near=near_mask, far=far_mask)


def scene_a(u, t):
    if "d" not in _SA:
        _SA["d"] = _init_a()
    c = _SA["d"]
    img = c["sky"].copy()
    # the sun breathes in and out over the whole video so the clip loops cleanly
    rise = 0.5 - 0.5 * math.cos(2.0 * math.pi * t / DURATION)
    sx, sy = 0.52 * W, H * (0.71 - 0.11 * rise)
    d = np.sqrt((PX - sx) ** 2 + (PY - sy) ** 2) / H
    img += (np.exp(-(d / 0.055) ** 2) * 1.25 + np.exp(-(d / 0.26) ** 2) * 0.55)[..., None] \
        * np.asarray([1.0, 0.78, 0.46], np.float32)
    s_cl = int(t * 4.0) % W
    cl = c["cloud"][:, s_cl:s_cl + W]
    m = SMOOTH(0.52, 0.78, cl) * SMOOTH(0.08, 0.22, NY) * SMOOTH(0.64, 0.48, NY) * 0.85
    lit = np.exp(-np.clip(d, 0.0, 1.0) / 0.5)[..., None]
    ccol = np.asarray([0.16, 0.13, 0.28], np.float32) * (1.0 - lit) + np.asarray([1.0, 0.56, 0.34], np.float32) * lit
    img = img * (1.0 - m[..., None]) + ccol * m[..., None]
    # ground below the horizon hides the sun glow
    grd = SMOOTH(0.655, 0.668, NY)
    gs = SMOOTH(0.66, 0.92, NY)[..., None]
    gcol = np.asarray([0.105, 0.072, 0.105], np.float32) * (1.0 - gs) + np.asarray([0.032, 0.026, 0.052], np.float32) * gs
    img = img * (1.0 - grd[..., None]) + gcol * grd[..., None]
    # far and near skyline silhouettes with warm rim
    far = c["far"]
    img = img * (1.0 - far[..., None]) + np.asarray([0.30, 0.22, 0.34], np.float32) * far[..., None]
    near = c["near"]
    rim = np.exp(-((NY - (0.66 - c["sn"][None, :])) / 0.005) ** 2) * near * 0.55
    near_col = np.asarray([0.085, 0.075, 0.155], np.float32)[None, None, :] \
        + rim[..., None] * np.asarray([1.0, 0.62, 0.36], np.float32)
    img = img * (1.0 - near[..., None]) + near_col * near[..., None]
    tw = 0.65 + 0.35 * np.sin(t * c["rate"] + c["ph"])
    img += (c["win"] * tw * 0.9)[..., None] * np.asarray([1.0, 0.80, 0.46], np.float32)
    # rooftop ledge + railing, silhouetted against the sunset
    roof = SMOOTH(0.826, 0.836, NY)
    img = img * (1.0 - roof[..., None]) + np.asarray([0.036, 0.030, 0.060], np.float32) * roof[..., None]
    rail = (((PX % 62.0) < 9.0) & (NY > 0.752) & (NY < 0.828)).astype(np.float32)
    rail = np.maximum(rail, ((NY > 0.744) & (NY < 0.757)).astype(np.float32))
    img = img * (1.0 - 0.9 * rail[..., None]) + 0.9 * rail[..., None] * np.asarray([0.030, 0.026, 0.052], np.float32)
    return img


_SB = {}


def _init_b():
    rng = np.random.default_rng(2202)
    bok = np.zeros((H, W, 3), np.float32)
    cols = [(1.0, 0.72, 0.42), (0.45, 0.80, 1.0), (1.0, 0.48, 0.62), (1.0, 0.92, 0.82)]
    for i in range(64):
        r = rng.uniform(9, 38)
        col = cols[int(rng.integers(0, len(cols)))]
        hc.add_gauss(bok, rng.uniform(0, W), rng.uniform(0.04 * H, 0.76 * H), r, col, rng.uniform(0.18, 0.55))
    bok = np.stack([soft(np.ascontiguousarray(bok[..., k])) for k in range(3)], axis=2)
    base = np.zeros((H, W, 3), np.float32) + np.asarray([0.028, 0.038, 0.085], np.float32)
    frame = np.zeros((H, W), np.float32)
    frame = np.maximum(frame, (np.abs(PX - 0.50 * W) < 12).astype(np.float32))
    frame = np.maximum(frame, (np.abs(PY - 0.40 * H) < 9).astype(np.float32))
    frame = np.maximum(frame, ((PX < 0.055 * W) | (PX > 0.945 * W) | (PY < 0.05 * H)).astype(np.float32))
    frame = np.maximum(frame, ((PY > 0.795 * H)).astype(np.float32))
    sill = SMOOTH(0.80 * H, 0.815 * H, PY)
    # static droplets on the glass
    drops = np.zeros((H, W, 3), np.float32)
    for _ in range(90):
        hc.add_gauss(drops, rng.uniform(0.06 * W, 0.94 * W), rng.uniform(0.06 * H, 0.78 * H),
                     rng.uniform(1.2, 2.6), (1.0, 1.0, 1.0), rng.uniform(0.15, 0.4))
    drops = drops[..., 0].copy()
    return dict(bok=bok, base=base, frame=frame, sill=sill, drops=drops, rng=rng)


def scene_b(u, t):
    if "d" not in _SB:
        _SB["d"] = _init_b()
    c = _SB["d"]
    bok = np.roll(c["bok"], int((t * 9.0) % H), axis=0)
    img = c["base"] + bok * 1.15
    img += (c["drops"] * 0.16)[..., None]
    # warm lamp on the sill, bottom-left
    lx, ly = 0.19 * W, 0.70 * H
    d = np.sqrt((PX - lx) ** 2 + (PY - ly) ** 2) / H
    fl = 0.92 + 0.08 * math.sin(t * 2.3) + 0.03 * math.sin(t * 11.0)
    img += ((np.exp(-(d / 0.045) ** 2) * 1.3 + np.exp(-(d / 0.24) ** 2) * 0.42) * fl)[..., None] \
        * np.asarray([1.0, 0.72, 0.42], np.float32)
    # sill and frame
    img = img * (1.0 - c["sill"][..., None]) + c["sill"][..., None] * (np.asarray([0.16, 0.105, 0.075], np.float32)
                                                                      + (c["bok"].mean(axis=2, keepdims=True) * 0.25))
    img = img * (1.0 - c["frame"][..., None]) + c["frame"][..., None] * np.asarray([0.032, 0.028, 0.048], np.float32)
    # mug silhouette on the sill
    mug = np.maximum((np.abs(PX - 0.70 * W) < 26) & (PY > 0.725 * H) & (PY < 0.795 * H),
                     (np.abs(PX - 0.735 * W) < 10) & (PY > 0.74 * H) & (PY < 0.775 * H)).astype(np.float32)
    img = img * (1.0 - 0.9 * mug[..., None]) + 0.9 * mug[..., None] * np.asarray([0.07, 0.05, 0.06], np.float32)
    # curtains at the sides
    cur = (SMOOTH(0.115 * W, 0.07 * W, PX) + SMOOTH(0.885 * W, 0.93 * W, PX)).clip(0, 1)
    folds = 0.5 + 0.5 * np.sin(PX * 0.09 + np.sin(PY * 0.01) * 2.0)
    img = img * (1.0 - 0.82 * cur[..., None]) + 0.82 * cur[..., None] * \
        (np.asarray([0.07, 0.06, 0.10], np.float32) * (0.55 + 0.45 * folds[..., None]))
    return img


_SC = {}


def _init_c():
    rng = np.random.default_rng(3303)
    sky = grad([(0.0, (0.035, 0.045, 0.16)), (0.34, (0.14, 0.12, 0.36)), (0.56, (0.42, 0.26, 0.44)),
                (0.70, (0.86, 0.46, 0.34)), (0.76, (0.98, 0.62, 0.38)), (1.0, (0.10, 0.08, 0.16))])

    def ridge(base, amp, seed):
        r2 = np.random.default_rng(seed)
        r = np.interp(np.linspace(0, 1, W), np.linspace(0, 1, 40), r2.random(40)).astype(np.float32)
        k = np.ones(21, np.float32) / 21.0
        for _ in range(2):
            r = np.convolve(np.pad(r, 10, mode="edge"), k, mode="valid")
        r = (r - r.min()) / (r.max() - r.min() + 1e-6)
        return (base + (r - 0.5) * amp).astype(np.float32)

    r1, r2_, r3 = ridge(0.635, 0.075, 31), ridge(0.705, 0.060, 32), ridge(0.775, 0.045, 33)
    blades = np.zeros((H, W), np.float32)
    for _ in range(320):
        bx = int(rng.uniform(0, W))
        hgt = int(rng.uniform(26, 92))
        by = H - 1
        for k in range(hgt):
            xx = int(bx + k * 0.22 * math.sin(bx * 0.7))
            if 0 <= xx < W and 0 <= by - k < H:
                blades[by - k, xx] = 1.0
    return dict(sky=sky, r1=r1, r2=r2_, r3=r3, blades=blades, rng=rng)


def scene_c(u, t):
    if "d" not in _SC:
        _SC["d"] = _init_c()
    c = _SC["d"]
    img = c["sky"].copy()
    img += (np.exp(-((NY - 0.70) / 0.12) ** 2) * 0.25)[..., None] * np.asarray([1.0, 0.55, 0.30], np.float32)
    for ridg, col in ((c["r1"], (0.20, 0.15, 0.32)), (c["r2"], (0.115, 0.095, 0.21)), (c["r3"], (0.045, 0.045, 0.10))):
        m = SMOOTH(-0.002, 0.002, NY - ridg[None, :])
        img = img * (1.0 - m[..., None]) + np.asarray(col, np.float32) * m[..., None]
    img = img * (1.0 - 0.92 * c["blades"][..., None]) + 0.92 * c["blades"][..., None] * np.asarray([0.03, 0.03, 0.07], np.float32)
    return img


_SD = {}


def _init_d():
    rng = np.random.default_rng(4404)
    outside = np.zeros((H, W, 3), np.float32) + np.asarray([0.045, 0.055, 0.11], np.float32)
    outside += (SMOOTH(0.58 * H, 0.80 * H, PY) * 0.0)[..., None]
    outer = np.zeros((H, W, 3), np.float32) + np.asarray([0.020, 0.022, 0.045], np.float32)
    # distant town lights
    lights = np.zeros((H, W, 3), np.float32)
    for _ in range(70):
        col = [(1.0, 0.75, 0.42), (1.0, 0.90, 0.74), (0.55, 0.8, 1.0)][int(rng.integers(0, 3))]
        hc.add_gauss(lights, rng.uniform(0.08 * W, 0.92 * W), rng.uniform(0.56 * H, 0.64 * H),
                     rng.uniform(1.4, 3.2), col, rng.uniform(0.4, 1.0))
    ph = rng.uniform(0, 6.28, (H, W)).astype(np.float32)
    rate = rng.uniform(0.8, 2.4, (H, W)).astype(np.float32)
    # window opening mask (rounded rect) on the cabin wall
    wx0, wx1, wy0, wy1 = 0.10 * W, 0.90 * W, 0.19 * H, 0.69 * H
    rad = 0.06 * W
    dx = np.maximum(np.maximum(wx0 + rad - PX, PX - (wx1 - rad)), 0.0)
    dy = np.maximum(np.maximum(wy0 + rad - PY, PY - (wy1 - rad)), 0.0)
    d = np.sqrt(dx * dx + dy * dy) - rad
    win_mask = SMOOTH(2.0, -2.0, d)
    # cabin: wall, table, seat
    cab = np.zeros((H, W, 3), np.float32) + np.asarray([0.050, 0.042, 0.070], np.float32)
    table = (PY > 0.74 * H) & (PX > 0.52 * W)
    cab[table] = np.asarray([0.16, 0.105, 0.075], np.float32)
    cup = (((np.abs(PX - 0.74 * W) < 22) & (PY > 0.675 * H) & (PY < 0.745 * H)) |
           ((np.abs(PX - 0.795 * W) < 9) & (PY > 0.69 * H) & (PY < 0.725 * H))).astype(np.float32)
    cab = cab * (1 - 0.9 * cup[..., None]) + 0.9 * cup[..., None] * np.asarray([0.09, 0.06, 0.06], np.float32)
    return dict(outer=outer, lights=lights, ph=ph, rate=rate, win_mask=win_mask, cab=cab, rng=rng,
                box=(wx0, wx1, wy0, wy1))


def scene_d(u, t):
    if "d" not in _SD:
        _SD["d"] = _init_d()
    c = _SD["d"]
    tw = (0.60 + 0.40 * np.sin(t * c["rate"] + c["ph"]))[..., None]
    outside = c["outer"] + c["lights"] * tw
    # glass reflection: faint warm lamp from inside the carriage
    rx, ry = 0.80 * W, 0.46 * H
    d = np.sqrt((PX - rx) ** 2 + (PY - ry) ** 2) / H
    outside += (np.exp(-(d / 0.05) ** 2) * 0.35 + np.exp(-(d / 0.2) ** 2) * 0.10)[..., None] \
        * np.asarray([1.0, 0.70, 0.40], np.float32)
    img = c["cab"] * (1.0 - c["win_mask"][..., None]) + outside * c["win_mask"][..., None]
    # warm cabin light from the right
    cx, cy = 0.93 * W, 0.60 * H
    dc = np.sqrt((PX - cx) ** 2 + (PY - cy) ** 2) / H
    img += (np.exp(-(dc / 0.30) ** 2) * 0.35 * (0.9 + 0.1 * math.sin(t * 3.1)))[..., None] \
        * np.asarray([1.0, 0.66, 0.36], np.float32) * (1.0 - c["win_mask"][..., None] * 0.6)
    return img


_SE = {}


def _init_e():
    rng = np.random.default_rng(5505)
    img = grad([(0.0, (0.020, 0.028, 0.075)), (0.45, (0.055, 0.060, 0.14)), (0.72, (0.10, 0.075, 0.13)),
                (1.0, (0.035, 0.025, 0.035))])

    def cols(): return img
    return dict(base=cols(), rng=rng)


def scene_e(u, t):
    if "d" not in _SE:
        _SE["d"] = _init_e()
    c = _SE["d"]
    img = c["base"].copy()
    rng_seed = np.random.default_rng(5506)
    # a few stars in the gap of sky
    for i in range(26):
        sx_ = float(rng_seed.uniform(0.0, W))
        sy_ = float(rng_seed.uniform(0.02 * H, 0.30 * H))
        tw_ = 0.5 + 0.5 * math.sin(t * rng_seed.uniform(0.8, 2.0) + rng_seed.uniform(0, 6.28))
        hc.add_gauss(img, sx_, sy_, 1.8, (0.86, 0.90, 1.0), 0.5 * tw_)
    # dark forest frame: trunk at each side plus a canopy band along the top
    for base_x in (0.075, 0.165, 0.915):
        tx = (base_x + rng_seed.uniform(-0.012, 0.012)) * W
        tw = rng_seed.uniform(11, 19)
        m = np.abs(PX - tx) < tw
        img = img * (1.0 - 0.93 * m[..., None]) + 0.93 * m[..., None] * np.asarray([0.018, 0.018, 0.038], np.float32)
    can = SMOOTH(0.19 * H, 0.05 * H, PY) * (0.55 + 0.45 * np.sin(PX * 0.045 + 1.0))
    img = img * (1.0 - 0.88 * can[..., None]) + 0.88 * can[..., None] * np.asarray([0.022, 0.028, 0.055], np.float32)
    ground = SMOOTH(0.775 * H, 0.80 * H, PY)
    img = img * (1.0 - ground[..., None]) + ground[..., None] * np.asarray([0.042, 0.028, 0.036], np.float32)
    # two seated silhouettes flanking the fire
    for (sx, sy, r) in ((0.295 * W, 0.605 * H, 35), (0.715 * W, 0.595 * H, 38)):
        cm = circle_mask(sx, sy, r, feather=2.0)
        bm = ((np.abs(PX - sx) < r * 1.6) & (PY > sy + r * 0.5) & (PY < 0.86 * H)).astype(np.float32)
        mm = np.maximum(cm, SMOOTH(2.0, 0.0, np.abs(PX - sx) - r * 1.55) * bm)
        img = img * (1.0 - 0.97 * mm[..., None]) + 0.97 * mm[..., None] * np.asarray([0.045, 0.030, 0.044], np.float32)
    # flickering fire with a second tongue
    fl = 1.0 + 0.16 * math.sin(t * 9.0) + 0.09 * math.sin(t * 15.0 + 1.3) + 0.05 * math.sin(t * 23.0)
    fx, fy = 0.50 * W, 0.755 * H
    top = fy - (92.0 + 20.0 * math.sin(t * 8.2) + 12.0 * math.sin(t * 13.1 + 1.0)) * fl
    s = (fy - PY) / np.maximum(fy - top, 1.0)
    sc = np.clip(s, 0.0, 1.0)
    sway = 10.0 * np.sin(t * 7.0 + sc * 5.0) * sc
    wid = (0.26 + 0.74 * (1.0 - sc) ** 0.75) * 23.0 + 3.0
    flame = np.exp(-(((PX - fx + sway) / wid) ** 2)) * (0.40 + 0.60 * (1.0 - sc))
    flame *= ((PY <= fy) & (s >= 0.0) & (s <= 1.0)).astype(np.float32)
    core = np.exp(-(((PX - fx + sway * 0.4) / (wid * 0.42)) ** 2)) * np.clip(1.0 - s * 1.5, 0, 1) \
        * ((s >= 0) & (s <= 0.68)).astype(np.float32)
    tip = np.exp(-(((PX - fx - 10.0 * math.sin(t * 6.3)) / 9.0) ** 2 + ((PY - (top + 14.0)) / 26.0) ** 2))
    img += ((flame * 1.0 + tip * 0.5) * fl)[..., None] * np.asarray([1.0, 0.42, 0.12], np.float32)
    img += (core * 1.35 * fl)[..., None] * np.asarray([1.0, 0.86, 0.52], np.float32)
    d = np.sqrt((PX - fx) ** 2 + (PY - (fy - 18)) ** 2) / H
    img += ((np.exp(-(d / 0.085) ** 2) * 0.55 + np.exp(-(d / 0.24) ** 2) * 0.16) * fl)[..., None] \
        * np.asarray([1.0, 0.55, 0.24], np.float32)
    # warm pool on the ground and rim light on the two figures
    pool = np.exp(-(((PX - fx) / (0.40 * W)) ** 2 + ((PY - 0.84 * H) / (0.055 * H)) ** 2))
    img += (pool * 0.42 * fl)[..., None] * np.asarray([1.0, 0.50, 0.20], np.float32)
    return img


_SF = {}


def _init_f():
    rng = np.random.default_rng(6606)
    sky = grad([(0.0, (0.96, 0.90, 0.80)), (0.5, (0.92, 0.84, 0.69)), (1.0, (0.78, 0.62, 0.45))])
    # green garden bokeh through the glass
    bok = np.zeros((H, W, 3), np.float32)
    for _ in range(46):
        col = [(0.62, 0.78, 0.42), (0.86, 0.90, 0.60), (1.0, 0.96, 0.80)][int(rng.integers(0, 3))]
        hc.add_gauss(bok, rng.uniform(0.1 * W, 0.9 * W), rng.uniform(0.1 * H, 0.66 * H),
                     rng.uniform(12, 44), col, rng.uniform(0.2, 0.5))
    bok = np.stack([soft(np.ascontiguousarray(bok[..., k])) for k in range(3)], axis=2)
    # curtain fold shading on the left and right edges
    fold = 0.5 + 0.5 * np.sin(PX * 0.11 + np.sin(PY * 0.012) * 1.5)
    cur = (SMOOTH(0.27 * W, 0.13 * W, PX) + SMOOTH(0.88 * W, 0.96 * W, PX)).clip(0, 1)
    mull = ((np.abs(PX - 0.50 * W) < 9) | (np.abs(PY - 0.40 * H) < 8) |
            (PX < 0.055 * W) | (PX > 0.945 * W) | (PY < 0.05 * H) | (PY > 0.80 * H)).astype(np.float32)
    shaft = np.zeros((W, H), np.float32).T  # placeholder shape (H, W)
    shaft = np.zeros((H, W), np.float32)
    for k, c0 in enumerate((0.30, 0.52, 0.74)):
        band = np.exp(-((PX * 0.60 + PY * 0.40 - c0 * W) / (0.075 * W)) ** 2)
        shaft = np.maximum(shaft, band * (0.55 + 0.45 * math.sin(k * 1.7 + 0.6)))
    return dict(sky=sky, bok=bok, fold=fold, cur=cur, mull=mull, shaft=shaft, rng=rng)


def scene_f(u, t):
    if "d" not in _SF:
        _SF["d"] = _init_f()
    c = _SF["d"]
    img = c["sky"].copy() + c["bok"] * 0.40
    # soft sun shafts through the glass
    img += (c["shaft"] * 0.13 * (1.0 - (c["cur"] * 0.75)))[..., None] * np.asarray([1.0, 0.86, 0.56], np.float32)
    # curtains
    img = img * (1.0 - 0.62 * c["cur"][..., None]) + 0.62 * c["cur"][..., None] * \
        (np.asarray([1.0, 0.955, 0.86], np.float32) * (0.62 + 0.38 * c["fold"][..., None]))
    # mullions
    img = img * (1.0 - 0.85 * c["mull"][..., None]) + 0.85 * c["mull"][..., None] * np.asarray([0.96, 0.90, 0.80], np.float32)
    # sill with plant pot and mug
    sill = SMOOTH(0.795 * H, 0.81 * H, PY)
    img = img * (1.0 - sill[..., None]) + sill[..., None] * np.asarray([0.74, 0.55, 0.38], np.float32)
    pot = ((np.abs(PX - 0.18 * W) < 46) & (PY > 0.70 * H) & (PY < 0.797 * H)).astype(np.float32)
    img = img * (1.0 - pot[..., None]) + pot[..., None] * np.asarray([0.62, 0.40, 0.28], np.float32)
    for (ox, oy, rx, ry) in ((-0.05, 0.62, 0.10, 0.055), (0.05, 0.58, 0.085, 0.05), (0.0, 0.53, 0.06, 0.045)):
        lm = np.exp(-(((PX - (0.18 + ox) * W) / (rx * W)) ** 2 + ((PY - oy * H) / (ry * H)) ** 2) ** 1.4)
        img = img * (1.0 - 0.9 * lm[..., None]) + 0.9 * lm[..., None] * np.asarray([0.22, 0.42, 0.24], np.float32)
    mug = (((np.abs(PX - 0.68 * W) < 30) & (PY > 0.705 * H) & (PY < 0.797 * H)) |
           ((np.abs(PX - 0.72 * W) < 11) & (PY > 0.72 * H) & (PY < 0.765 * H))).astype(np.float32)
    img = img * (1.0 - mug[..., None]) + mug[..., None] * np.asarray([0.87, 0.80, 0.70], np.float32)
    return img


# --------------------------------------------------------------------------- full-res extras
def extras(idx, u, t):
    if idx == 0 or idx == 6:   # birds crossing the sunrise
        out = None
        for i in range(7):
            bx = FW * (1.15 - 0.115 * i) - 26.0 * t * (1.0 + 0.1 * i)
            by = FH * (0.33 + 0.045 * math.sin(i * 1.7)) - 3.0 * t
            if not (-40 < bx < FW + 40):
                continue
            if out is None:
                out = np.zeros((FH, FW, 3), np.float32)
            fl = math.sin(t * 9.0 + i * 1.3)
            for k in (-1, 0, 1):
                wing = 1 if k == 0 else 0
                for s2 in (-1, 1):
                    fk = (0.55 + 0.45 * fl) * s2
                    hc.add_gauss(out, bx + s2 * (10 + 8 * wing), by - wing * 7 * fk + abs(s2) * 0, 2.4,
                                 (0.16, 0.10, 0.12), 0.85)
                    hc.add_gauss(out, bx + s2 * 18, by - 9 * fk, 2.0, (0.16, 0.10, 0.12), 0.7)
        return out
    if idx == 1:               # rain sliding down the glass
        out = np.zeros((FH, FW, 3), np.float32)
        rng = np.random.default_rng(7001)
        n = 52
        for i in range(n):
            x0 = rng.uniform(0.07, 0.93) * FW
            spd = rng.uniform(55, 170)
            ph = rng.uniform(0, 1)
            ln = int(rng.uniform(28, 120))
            span = FH * 0.80
            y = (ph * span + spd * u) % span + FH * 0.05
            wig = 5.0 * math.sin(u * 2.0 + i)
            for k in range(0, ln, 6):
                a = (1.0 - k / ln) * 0.30
                hc.add_gauss(out, x0 + wig * (k / ln), y - k, 1.7, (0.72, 0.84, 1.0), a)
            hc.add_gauss(out, x0, y + 2, 3.0, (0.86, 0.92, 1.0), 0.45)
        return out
    if idx == 2:               # stars + fireflies
        out = np.zeros((FH, FW, 3), np.float32)
        rng = np.random.default_rng(7002)
        for _ in range(110):
            sx = rng.uniform(0, FW)
            sy = rng.uniform(0, FH * 0.55)
            tw = 0.55 + 0.45 * math.sin(t * rng.uniform(0.8, 2.4) + rng.uniform(0, 6.28))
            hc.add_gauss(out, sx, sy, rng.uniform(1.2, 2.6), (0.86, 0.90, 1.0), 0.55 * tw)
        for i in range(36):
            bx = (0.12 + 0.76 * ((i * 0.137) % 1.0)) * FW + 40 * math.sin(t * 0.5 + i * 1.9)
            by = FH * (0.62 + 0.28 * ((i * 0.371) % 1.0)) + 26 * math.sin(t * 0.8 + i * 2.3)
            pu = 0.5 + 0.5 * math.sin(t * 2.1 + i * 1.7)
            col = (0.72, 1.0, 0.50) if i % 3 else (1.0, 0.82, 0.42)
            hc.add_gauss(out, bx, by, 3.4, col, 0.85 * pu)
            hc.add_gauss(out, bx, by, 9.0, col, 0.22 * pu)
        return out
    if idx == 3:               # passing lights outside the train window
        out = np.zeros((FH, FW, 3), np.float32)
        rng = np.random.default_rng(7003)
        win = np.zeros((FH, FW), np.float32)
        win[int(0.19 * FH):int(0.69 * FH), int(0.10 * FW):int(0.90 * FW)] = 1.0
        for i in range(20):
            spd = rng.uniform(650, 1700)
            y = rng.uniform(0.22, 0.68) * FH
            x = (rng.uniform(0, 1) * FW * 1.4 - spd * t) % (FW * 1.4) - 0.2 * FW
            ln = int(rng.uniform(90, 320))
            col = [(1.0, 0.82, 0.55), (1.0, 0.95, 0.85), (1.0, 0.42, 0.30)][int(rng.integers(0, 3))]
            for k in range(0, ln, 26):
                xx = x - k
                if 0 <= xx < FW:
                    hc.add_gauss(out, xx, y, 3.2, col, 0.55 * (1.0 - k / ln))
        return out * win[..., None]
    if idx == 4:               # embers rising from the fire
        out = np.zeros((FH, FW, 3), np.float32)
        rng = np.random.default_rng(7004)
        for i in range(46):
            ph = rng.uniform(0, 1)
            spd = rng.uniform(0.10, 0.24)
            k = (ph + spd * u) % 1.0
            x = FW * 0.50 + (rng.uniform(-60, 60)) * (0.4 + k) + 26 * math.sin(t * 1.4 + i)
            y = FH * 0.72 - k * FH * 0.62
            a = (1.0 - k) * (0.55 + 0.45 * math.sin(t * 6.0 + i * 1.9))
            col = (1.0, 0.62, 0.26) if i % 3 else (1.0, 0.84, 0.46)
            hc.add_gauss(out, x, y, 2.6, col, 0.9 * max(0.0, a))
        return out
    if idx == 5:               # steam over the mug + dust motes in the light
        out = np.zeros((FH, FW, 3), np.float32)
        for k in range(16):
            ph = k / 16.0
            yy = FH * 0.705 - ph * FH * 0.20
            xx = FW * 0.68 + 26 * math.sin(ph * 7.0 + t * 1.1)
            a = math.sin(math.pi * min(max(ph, 0.0), 1.0)) * 0.5
            hc.add_gauss(out, xx, yy, 10.0 + 16 * ph, (1.0, 0.97, 0.90), 0.22 * a)
        for i in range(64):
            bx = ((i * 0.173) % 1.0) * FW + 22 * math.sin(t * 0.4 + i)
            by = ((i * 0.317) % 0.8 + 0.05) * FH - (t * 6.0 + i * 5) % (FH * 0.8)
            by = (by + FH) % FH
            tw = 0.5 + 0.5 * math.sin(t * 1.2 + i * 2.1)
            hc.add_gauss(out, bx, by, 2.2, (1.0, 0.92, 0.72), 0.35 * tw)
        return out
    return None


SCENES = [scene_a, scene_b, scene_c, scene_d, scene_e, scene_f, scene_a]


# --------------------------------------------------------------------------- text + finish
def _wrap(text, font, probe, max_w):
    words = text.split()
    lines, cur = [], ""
    for w in words:
        tr = (cur + " " + w).strip()
        if probe.textlength(tr, font=font) <= max_w or not cur:
            cur = tr
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def _init_texts():
    font = hc._load_font(58)
    probe = ImageDraw.Draw(Image.new("RGB", (8, 8)))
    out = []
    for t0, t1, text in CAPTIONS:
        lines = _wrap(text.lower(), font, probe, int(FW * 0.74))
        mask_im = Image.new("L", (FW, FH), 0)
        d = ImageDraw.Draw(mask_im)
        line_h = int(font.size * 1.5)
        cy = int(FH * 0.44)
        y = cy - (line_h * len(lines)) // 2
        for line in lines:
            w = d.textlength(line, font=font)
            d.text(((FW - w) / 2.0, y), line, font=font, fill=255)
            y += line_h
        mask = np.asarray(mask_im, np.float32) / 255.0
        # soft shadow: downsample-upsample blur
        sh = hc.resize_f(hc.resize_f(mask, FW // 8, FH // 8), FW, FH)
        sh = np.roll(sh, 5, axis=0)
        out.append((t0, t1, mask, sh))
    return out


def _init_finish():
    fx = (np.arange(FW, dtype=np.float32) / (FW - 1) - 0.5)[None, :]
    fy = (np.arange(FH, dtype=np.float32) / (FH - 1) - 0.48)[:, None]
    rr = np.sqrt((fx / 0.62) ** 2 + (fy / 0.56) ** 2)
    vig = (1.0 - 0.40 * SMOOTH(0.42, 1.08, rr)).astype(np.float32)
    yn = (np.arange(FH, dtype=np.float32) / (FH - 1))[:, None]
    xn = (np.arange(FW, dtype=np.float32) / (FW - 1))[None, :]
    band = SMOOTH(0.28, 0.38, yn) * SMOOTH(0.60, 0.50, yn) * SMOOTH(0.58, 0.14, np.abs(xn - 0.5))
    vig *= (1.0 - 0.20 * band).astype(np.float32)
    rng = np.random.default_rng(7707)
    grain = [rng.standard_normal((FH, FW), dtype=np.float32) for _ in range(4)]
    return vig, grain


def build():
    if "B" in CACHE:
        return CACHE["B"]
    CACHE["B"] = dict(texts=_init_texts(), finish=_init_finish())
    return CACHE["B"]


def render_frame(f):
    t = f / FPS
    B = CACHE["B"]
    idx = 6
    for i in range(7):
        if t < BOUNDS[i + 1]:
            idx = i
            break
    u = t - BOUNDS[idx]
    img = SCENES[idx](u, t)
    ex = extras(idx, u, t)
    if ex is not None:
        # extras are full-res: downsample to half for blending with the scene
        ex_h = np.stack([hc.resize_f(np.ascontiguousarray(ex[..., k]), W, H) for k in range(3)], axis=2)
        img = img + ex_h
    # crossfade into the next scene
    leak = 0.0
    if idx < 6 and u > (BOUNDS[idx + 1] - BOUNDS[idx]) - XFADE:
        span = BOUNDS[idx + 1] - BOUNDS[idx]
        prog = min(max((u - (span - XFADE)) / XFADE, 0.0), 1.0)
        w = ss(0.0, 1.0, prog)
        nxt = SCENES[idx + 1](t - BOUNDS[idx + 1], t)
        img = img * (1.0 - w) + nxt * w
        leak = math.sin(math.pi * prog) ** 2
    if leak > 0.0:
        img = img + leak * 0.35 * np.asarray([1.0, 0.62, 0.34], np.float32)
    full = np.empty((FH, FW, 3), np.float32)
    for k in range(3):
        full[..., k] = hc.resize_f(np.ascontiguousarray(img[..., k]), FW, FH)
    # celluloid shaping: soft highlight rolloff, gentle grain, vignette
    full = full / (1.0 + 0.10 * full)
    vig, grain = B["finish"]
    full *= vig[..., None]
    g = grain[(f // 3) % len(grain)]
    if (f // 3) % 2:
        g = g[::-1, ::-1]
    full += g[..., None] * 0.013
    # no fade in/out: the clip opens and closes on the same sunrise so it loops
    for t0, t1, mask, sh in B["texts"]:
        if t < t0 or t > t1:
            continue
        a = ss(0.0, 0.42, t - t0) * ss(0.0, 0.42, t1 - t)
        if a <= 0.0:
            continue
        dy = int(round((1.0 - ss(0.0, 0.5, t - t0)) * 14.0))
        am = (np.roll(mask, dy, axis=0) * a)[..., None]
        full *= (1.0 - 0.45 * (np.roll(sh, dy, axis=0) * a)[..., None])
        full *= (1.0 - am)
        full += am * TEXT_COLOR
    np.clip(full, 0.0, 1.0, out=full)
    return (full * 255.0 + 0.5).astype(np.uint8).tobytes()


def _worker_frame(f):
    return render_frame(f)


def frame_array(f):
    return np.frombuffer(render_frame(f), np.uint8).reshape(FH, FW, 3)


# --------------------------------------------------------------------------- entry points
def render_stills(out_dir, max_side=960):
    build()
    prev = Path(out_dir) / "preview"
    prev.mkdir(parents=True, exist_ok=True)
    keys = [("itw1-sunrise", 2.6), ("itw2-rain", 6.6), ("itw3-fireflies", 10.0),
            ("itw4-train", 13.4), ("itw5-campfire", 16.8), ("itw6-morning", 20.2), ("itw7-closing", 23.2)]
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
        "-c:v", "libx264", "-preset", "medium", "-crf", "24", "-pix_fmt", "yuv420p",
        "-profile:v", "high", "-level", "4.2", "-x264-params", "keyint=90:min-keyint=30:ref=4",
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
            if done % 90 == 0:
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

    wav_path = out_dir / "itw2_soundtrack.wav"
    itw_audio.write_wav(wav_path, itw_audio.synthesise(voices=voices or None))
    print(f"[audio] wrote {wav_path}")

    if args.full:
        render_video(out_dir / "in-this-world-2.mp4", wav_path, args.workers)
    render_stills(out_dir)


if __name__ == "__main__":
    main()
