#!/usr/bin/env python3
"""Renders the 40-second story short "Iron Boots" (floating-island world).

Six beats, 9:16, 30 fps, 1080x1920, drawn in the same stylised 3D-animation look
as floating-kingdom/render.py (whose world art, layers and helpers are reused):

  0-5s   The World Rule      a townsman loses an iron boot and shoots into the clouds
  5-11s  The Protagonist     Leo stays stuck to the ground while others float past
  11-17s The Warning         Maya warns Leo as storm clouds roll in
  17-24s The Ambush          the Warden slams chained fists down; townsfolk drift up
  24-31s The Rescue          Maya drifts past the cloud layer; Leo grabs her hand
  31-40s The Plot Twist      Leo glows gold and pulls everyone back down

On-screen bold pop-up captions carry the narrator and dialogue lines, with a
speaker label colour per character, kept inside the safe zone. story_audio.py
builds the matching score and sound effects.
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
sys.path.insert(0, str(HERE))
_spec = importlib.util.spec_from_file_location("fk", HERE / "render.py")
fk = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(fk)
import audio as fk_audio  # noqa: E402
import story_audio  # noqa: E402

FPS = 30
DURATION = 40.0
N_FRAMES = int(round(FPS * DURATION))
FW, FH = fk.FW, fk.FH
SCENE_STARTS = [0.0, 5.0, 11.0, 17.0, 24.0, 31.0, 40.0]
CACHE = {}
SS = 2
SPEAKER_COLOR = {"MAYA": (255, 216, 84), "LEO": (132, 190, 255), "WARDEN": (190, 136, 255)}
CAPTIONS = [
    (0.25, 2.55, "", "In this world, there is no gravity—"),
    (2.75, 4.95, "", "and if you take off your iron boots, you float away forever."),
    (5.25, 7.75, "", "Everyone learns to float-walk by age ten..."),
    (7.95, 10.85, "", "...except Leo, who is cursed to stay stuck to the ground."),
    (11.15, 14.20, "MAYA", "Leo, don't go near the island edge! The Warden is hunting unchained floaters today!"),
    (14.35, 16.95, "LEO", "I'm not scared of him, Maya. Nothing can pull me off the ground anyway."),
    (17.20, 20.10, "", "Until the Warden attacked the island—and shattered everyone's iron anchors."),
    (20.35, 23.70, "WARDEN", "Rise into the void, little islanders!"),
    (24.20, 27.15, "MAYA", "Leo, help! My boots broke—I'm drifting past the cloud layer!"),
    (27.40, 30.70, "LEO", "Hold on! I've got you!"),
    (31.25, 34.15, "", "Leo realized he wasn't cursed at all—"),
    (34.35, 39.20, "", "...he was the only person strong enough to pull his whole world back down."),
]


# --------------------------------------------------------------------------- small helpers
def ss(e0, e1, x):
    return fk.ss(e0, e1, x)


def blend_sprite(arr, rgba, cx, cy, scale=1.0, alpha=1.0, angle=0.0):
    im = rgba
    if abs(angle) > 0.3:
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


def ring_fx(arr, cx, cy, radius, width, color, strength):
    A_ = fk.CACHE["A"]
    dx = (A_["nx"] - cx / FW) * (FW / FH)
    dy = A_["ny"] - cy / FH
    r = np.sqrt(dx * dx + dy * dy)
    band = np.exp(-((r - radius / FH) / (width / FH)) ** 2)
    field = fk.resize_f(np.ascontiguousarray(band.astype(np.float32)), FW, FH)
    arr += (field * strength)[..., None] * np.asarray(color, np.float32)


def chain_fx(arr, x0, y0, x1, y1, sag, t, color, strength=0.5, n=22, size=7.0):
    for i in range(n):
        u = i / (n - 1.0)
        x = x0 + (x1 - x0) * u
        y = y0 + (y1 - y0) * u + sag * math.sin(math.pi * u)
        pulse = 0.6 + 0.4 * math.sin(t * 7.0 - u * 9.0)
        fk.add_gauss(arr, x, y, size * (0.8 + 0.3 * pulse), color, strength * pulse)


def wind_fx(arr, t, strength=0.5, n=64, color=(0.86, 0.92, 1.0)):
    st = CACHE["B"]["wind"]
    span = FH + 300.0
    for i in range(n):
        y = (st["y0"][i] - t * st["spd"][i]) % span - 150.0
        x = (st["x0"][i] + 0.10 * y) % FW
        ln = st["ln"][i]
        a = st["al"][i] * strength
        for k in range(5):
            fk.add_gauss(arr, x - 0.10 * ln * k / 4.0, y + ln * k / 4.0, 2.2, color, a * (1.0 - k / 5.0))


# --------------------------------------------------------------------------- characters
def _arm(pen, sx, sy, ang_deg, side, length, r, base, shade_c, hand_c):
    rad = math.radians(ang_deg)
    hx = sx + side * math.sin(rad) * length
    hy = sy + math.cos(rad) * length
    pen.line([(sx, sy), (hx, hy)], fk.A(shade_c, 0.98), r * 2 + 3)
    pen.line([(sx, sy), (hx, hy)], fk.A(base, 0.99), r * 2)
    pen.circle(hx, hy, r * 1.14, fk.A(hand_c, 0.99))
    pen.circle(hx - r * 0.30, hy - r * 0.34, r * 0.42, fk.A((255, 255, 255), 0.28))


def _eyes(pen, hx, hy, iris, happy=False):
    for ox in (-19, 19):
        pen.circle(hx + ox, hy + 2, 9.0, fk.A((255, 255, 255), 0.96))
        pen.circle(hx + ox + (2 if ox > 0 else -2), hy + 3, 5.6, fk.A(iris, 0.99))
        pen.circle(hx + ox + (3 if ox > 0 else -1), hy + 2, 2.4, fk.A((28, 22, 36), 0.95))
        pen.circle(hx + ox - 2, hy, 1.8, fk.A((255, 255, 255), 0.85))


def _draw_leo(pen, cx, fy, pose):
    skin, sk_s = (244, 198, 162), (212, 156, 124)
    hair = (78, 52, 38)
    tunic, tunic_d = (72, 126, 196), (48, 92, 156)
    patch, pants = (210, 160, 104), (92, 86, 112)
    iron, iron_d, gold = (130, 134, 156), (92, 96, 120), (226, 190, 100)
    for side in (-1, 1):
        lx = cx + side * 26
        pen.rrect(lx - 18, fy - 178, lx + 18, fy - 70, 16, fk.A(pants, 0.99))
        pen.rrect(lx - 27, fy - 94, lx + 27, fy - 4, 18, fk.A(iron_d, 0.99))
        pen.rrect(lx - 23, fy - 90, lx + 23, fy - 8, 15, fk.A(iron, 0.99))
        pen.rrect(lx - 23, fy - 56, lx + 23, fy - 44, 4, fk.A(gold, 0.95))
        pen.rrect(lx - 8, fy - 50, lx + 8, fy - 40, 3, fk.A(gold, 0.98))
        pen.rrect(lx - 20, fy - 30, lx - 5, fy - 14, 5, fk.A((235, 238, 248), 0.5))
    pen.rrect(cx - 64, fy - 332, cx + 64, fy - 158, 34, fk.A(tunic_d, 0.99))
    pen.rrect(cx - 58, fy - 328, cx + 58, fy - 162, 30, fk.A(tunic, 0.99))
    pen.rrect(cx - 52, fy - 320, cx - 10, fy - 232, 24, fk.A((126, 178, 232), 0.55))
    pen.rrect(cx + 26, fy - 322, cx + 58, fy - 166, 22, fk.A(tunic_d, 0.55))
    pen.rrect(cx - 40, fy - 264, cx - 2, fy - 222, 6, fk.A(patch, 0.95))
    for k in range(3):
        pen.line([(cx - 37, fy - 256 + k * 12), (cx - 5, fy - 255 + k * 12)], fk.A(tunic_d, 0.9), 2.4)
    pen.rect(cx - 58, fy - 206, cx + 58, fy - 180, fk.A((92, 62, 44), 0.98))
    pen.rrect(cx - 12, fy - 210, cx + 12, fy - 176, 5, fk.A(gold, 0.98))
    arm_cfg = {"stand": (20, 20), "stuck": (24, 24), "reach": (168, 26), "hero": (126, 138)}[pose]
    for side, a in ((-1, arm_cfg[0]), (1, arm_cfg[1])):
        _arm(pen, cx + side * 52, fy - 302, a, side, 86, 17, tunic, tunic_d, skin)
    hx, hy = cx, fy - 390
    pen.circle(hx, hy, 56, fk.A(sk_s, 0.99))
    pen.circle(hx, hy, 52, fk.A(skin, 0.99))
    pen.circle(hx - 18, hy - 14, 26, fk.A((255, 232, 208), 0.55))
    for (ox, oy, r) in ((-30, -36, 26), (2, -46, 28), (30, -34, 24), (-42, -12, 18), (44, -10, 16),
                        (0, -30, 30), (-18, -52, 16), (22, -54, 14)):
        pen.circle(hx + ox, hy + oy, r, fk.A(hair, 0.98))
    _eyes(pen, hx, hy, (70, 164, 92))
    pen.line([(hx - 31, hy - 12), (hx - 9, hy - 16)], fk.A(hair, 0.95), 5)
    pen.line([(hx + 31, hy - 12), (hx + 9, hy - 16)], fk.A(hair, 0.95), 5)
    if pose in ("stand", "stuck"):
        pen.line([(hx - 11, hy + 27), (hx, hy + 22), (hx + 11, hy + 27)], fk.A((150, 84, 78), 0.95), 4)
    else:
        pen.line([(hx - 12, hy + 22), (hx, hy + 28), (hx + 12, hy + 22)], fk.A((150, 84, 78), 0.95), 4)
    pen.circle(hx - 34, hy + 16, 7, fk.A((246, 150, 138), 0.4))
    pen.circle(hx + 34, hy + 16, 7, fk.A((246, 150, 138), 0.4))


def _draw_maya(pen, cx, fy, pose):
    skin, sk_s = (248, 208, 180), (220, 170, 140)
    cloak, cloak_d, cloak_l = (250, 206, 72), (220, 160, 44), (255, 228, 130)
    boot = (150, 104, 72)
    brass, glass = (224, 180, 84), (150, 220, 232)
    copper, copper_d = (198, 98, 54), (150, 68, 40)
    for side in (-1, 1):
        lx = cx + side * 22
        pen.rrect(lx - 14, fy - 152, lx + 14, fy - 56, 12, fk.A((110, 96, 110), 0.99))
        pen.rrect(lx - 20, fy - 74, lx + 20, fy - 4, 14, fk.A(boot, 0.99))
    pen.circle(cx, fy - 352, 74, fk.A(cloak_d, 0.99))
    pen.poly([(cx - 56, fy - 330), (cx + 56, fy - 330), (cx + 104, fy - 140), (cx + 80, fy - 96),
              (cx - 80, fy - 96), (cx - 104, fy - 140)], fk.A(cloak_d, 0.99))
    pen.poly([(cx - 50, fy - 326), (cx + 50, fy - 326), (cx + 92, fy - 142), (cx + 70, fy - 108),
              (cx - 70, fy - 108), (cx - 92, fy - 142)], fk.A(cloak, 0.99))
    pen.poly([(cx - 46, fy - 318), (cx - 10, fy - 318), (cx - 30, fy - 140), (cx - 72, fy - 142)], fk.A(cloak_l, 0.6))
    pen.poly([(cx + 30, fy - 326), (cx + 50, fy - 326), (cx + 88, fy - 142), (cx + 62, fy - 112)], fk.A(cloak_d, 0.4))
    pen.circle(cx, fy - 322, 12, fk.A(brass, 0.98))
    pen.circle(cx - 3, fy - 325, 5, fk.A((255, 240, 190), 0.8))
    arm_cfg = {"hover": (102, 106), "reach": (28, 172), "flail": (156, 160), "stand": (16, 16)}[pose]
    for side, a in ((-1, arm_cfg[0]), (1, arm_cfg[1])):
        _arm(pen, cx + side * 48, fy - 298, a, side, 84, 16, cloak, cloak_d, skin)
    hx, hy = cx, fy - 386
    pen.circle(hx, hy, 54, fk.A(sk_s, 0.99))
    pen.circle(hx, hy, 50, fk.A(skin, 0.99))
    pen.circle(hx - 16, hy - 12, 24, fk.A((255, 238, 216), 0.55))
    pen.ellipse(hx, hy - 26, 54, 36, fk.A(copper, 0.98))
    pen.circle(hx - 44, hy - 8, 20, fk.A(copper, 0.98))
    pen.circle(hx + 44, hy - 8, 20, fk.A(copper_d, 0.98))
    for k in range(7):
        pen.circle(hx + 52 + k * 3.2, hy + 26 + k * 25, 15 - k * 0.8, fk.A(copper if k % 2 == 0 else copper_d, 0.98))
    pen.circle(hx + 70, hy + 194, 8, fk.A(cloak, 0.95))
    pen.rect(hx - 52, hy - 48, hx + 52, hy - 32, fk.A((96, 70, 54), 0.95))
    for ox in (-24, 24):
        pen.circle(hx + ox, hy - 40, 21, fk.A(brass, 0.99))
        pen.circle(hx + ox, hy - 40, 14, fk.A(glass, 0.97))
        pen.circle(hx + ox - 5, hy - 45, 5, fk.A((255, 255, 255), 0.7))
    pen.line([(hx - 6, hy - 40), (hx + 6, hy - 40)], fk.A(brass, 0.99), 6)
    _eyes(pen, hx, hy, (86, 62, 48))
    pen.line([(hx - 28, hy - 14), (hx - 8, hy - 18)], fk.A(copper_d, 0.95), 4.5)
    pen.line([(hx + 28, hy - 14), (hx + 8, hy - 18)], fk.A(copper_d, 0.95), 4.5)
    if pose == "flail":
        pen.ellipse(hx, hy + 28, 12, 15, fk.A((132, 64, 66), 0.96))
    else:
        pen.line([(hx - 12, hy + 24), (hx, hy + 30), (hx + 12, hy + 24)], fk.A((150, 84, 78), 0.95), 4)
    pen.circle(hx - 32, hy + 14, 7, fk.A((246, 150, 138), 0.4))
    pen.circle(hx + 32, hy + 14, 7, fk.A((246, 150, 138), 0.4))


def _draw_warden(pen, cx, fy, pose):
    coat, coat_d, coat_l = (60, 42, 100), (42, 30, 74), (92, 66, 146)
    mask, mask_s = (240, 238, 230), (198, 194, 212)
    glow, iron, iron_l = (176, 126, 255), (74, 70, 98), (120, 116, 152)
    pts = [(cx - 96, fy - 300), (cx + 96, fy - 300), (cx + 128, fy - 40)]
    for k in range(7):
        px = cx + 128 - k * (256.0 / 7.0)
        pts.append((px - 14, fy - (12 if k % 2 else 46)))
        pts.append((px - 30, fy - 4))
    pts.append((cx - 128, fy - 40))
    pen.poly(pts, fk.A(coat_d, 0.99))
    pen.poly([(cx - 88, fy - 296), (cx + 88, fy - 296), (cx + 112, fy - 62), (cx - 112, fy - 62)], fk.A(coat, 0.98))
    pen.poly([(cx - 84, fy - 292), (cx - 24, fy - 292), (cx - 52, fy - 64), (cx - 108, fy - 64)], fk.A(coat_l, 0.5))
    pen.rrect(cx - 92, fy - 470, cx + 92, fy - 292, 34, fk.A(coat_d, 0.99))
    pen.rrect(cx - 86, fy - 466, cx + 86, fy - 296, 30, fk.A(coat, 0.99))
    pen.rrect(cx + 30, fy - 462, cx + 84, fy - 300, 26, fk.A(coat_d, 0.55))
    pen.poly([(cx - 70, fy - 452), (cx, fy - 424), (cx + 70, fy - 452), (cx + 52, fy - 486), (cx - 52, fy - 486)],
             fk.A(coat_l, 0.95))
    arm_cfg = {"slam": (34, 34), "loom": (150, 148), "point": (120, 30)}[pose]
    for side, a in ((-1, arm_cfg[0]), (1, arm_cfg[1])):
        sx, sy = cx + side * 84, fy - 430
        rad = math.radians(a)
        hx2 = sx + side * math.sin(rad) * 132
        hy2 = sy + math.cos(rad) * 132
        pen.line([(sx, sy), (hx2, hy2)], fk.A(coat_d, 0.98), 51)
        pen.line([(sx, sy), (hx2, hy2)], fk.A(coat, 0.99), 46)
        for k in range(7):
            u = 0.18 + 0.72 * k / 6.0
            px = sx + (hx2 - sx) * u
            py = sy + (hy2 - sy) * u + 6 * math.sin(k * 1.7)
            pen.circle(px, py, 9.5, fk.A(glow, 0.55))
            pen.circle(px, py, 5.6, fk.A((228, 206, 255), 0.92))
        pen.circle(hx2, hy2, 27, fk.A((44, 32, 70), 0.99))
        pen.circle(hx2 - 8, hy2 - 9, 8, fk.A((110, 94, 150), 0.5))
    hx, hy = cx, fy - 548
    pen.ellipse(hx, hy - 10, 74, 70, fk.A(coat_d, 0.99))
    pen.ellipse(hx, hy, 58, 74, fk.A(mask_s, 0.99))
    pen.ellipse(hx, hy, 53, 69, fk.A(mask, 0.99))
    pen.line([(hx - 34, hy - 50), (hx - 16, hy - 20), (hx - 30, hy + 6), (hx - 12, hy + 30)], fk.A(mask_s, 0.95), 3.2)
    pen.line([(hx + 30, hy - 44), (hx + 16, hy - 18), (hx + 34, hy + 8)], fk.A(mask_s, 0.95), 3.0)
    pen.line([(hx + 30, hy + 34), (hx + 16, hy + 50)], fk.A(mask_s, 0.9), 2.6)
    for ox in (-22, 22):
        pen.ellipse(hx + ox, hy - 6, 15, 19, fk.A((26, 16, 44), 0.98))
        pen.circle(hx + ox, hy - 4, 6.5, fk.A(glow, 0.95))
        pen.circle(hx + ox - 2, hy - 6, 2.5, fk.A((255, 255, 255), 0.7))
    pen.rrect(hx - 16, hy + 34, hx + 16, hy + 42, 4, fk.A((30, 20, 48), 0.9))


def _draw_town(pen, cx, fy, pose, shirt, hair, one_boot=False):
    skin, sk_s = (244, 204, 168), (212, 160, 130)
    pants, iron, iron_d, gold = (72, 78, 104), (130, 134, 156), (92, 96, 120), (226, 190, 100)
    for side in (-1, 1):
        lx = cx + side * 24
        pen.rrect(lx - 16, fy - 192, lx + 16, fy - 70, 14, fk.A(pants, 0.99))
        has_boot = (side == -1) if one_boot else True
        if has_boot:
            pen.rrect(lx - 25, fy - 94, lx + 25, fy - 4, 17, fk.A(iron_d, 0.99))
            pen.rrect(lx - 21, fy - 90, lx + 21, fy - 8, 14, fk.A(iron, 0.99))
            pen.rrect(lx - 21, fy - 56, lx + 21, fy - 44, 4, fk.A(gold, 0.95))
        else:
            pen.circle(lx, fy - 8, 17, fk.A(skin, 0.99))
            pen.circle(lx - 5, fy - 13, 6, fk.A((255, 236, 214), 0.5))
    pen.rrect(cx - 60, fy - 342, cx + 60, fy - 176, 30, fk.A((212, 212, 226), 0.99))
    pen.rrect(cx - 54, fy - 338, cx + 54, fy - 180, 26, fk.A(shirt, 0.99))
    pen.rrect(cx + 24, fy - 332, cx + 54, fy - 184, 20, fk.A((200, 200, 216), 0.55))
    arm_cfg = {"flail": (156, 164), "hover": (98, 100), "stand": (20, 20)}[pose]
    for side, a in ((-1, arm_cfg[0]), (1, arm_cfg[1])):
        _arm(pen, cx + side * 46, fy - 312, a, side, 82, 15, shirt, (200, 200, 216), skin)
    hx, hy = cx, fy - 396
    pen.circle(hx, hy, 52, fk.A(sk_s, 0.99))
    pen.circle(hx, hy, 48, fk.A(skin, 0.99))
    pen.circle(hx - 16, hy - 12, 22, fk.A((255, 236, 214), 0.5))
    pen.ellipse(hx, hy - 30, 46, 28, fk.A(hair, 0.98))
    for ox in (-17, 17):
        pen.circle(hx + ox, hy + 2, 8.0, fk.A((255, 255, 255), 0.95))
        pen.circle(hx + ox + 2, hy + 3, 4.8, fk.A((60, 48, 44), 0.99))
    if pose == "flail":
        pen.ellipse(hx, hy + 27, 10, 12, fk.A((132, 66, 68), 0.95))
    else:
        pen.line([(hx - 10, hy + 26), (hx, hy + 22), (hx + 10, hy + 26)], fk.A((150, 84, 78), 0.95), 3.5)


def _person(kind, pose, **kw):
    if kind == "warden":
        w, h = 460, 680
    else:
        w, h = 280, 540

    def fn(pen, _w, _h):
        cx, fy = w / 2.0, h - 24.0
        if kind == "leo":
            _draw_leo(pen, cx, fy, pose)
        elif kind == "maya":
            _draw_maya(pen, cx, fy, pose)
        elif kind == "warden":
            _draw_warden(pen, cx, fy, pose)
        else:
            _draw_town(pen, cx, fy, pose, kw.get("shirt", (240, 240, 244)), kw.get("hair", (84, 60, 44)),
                       kw.get("one_boot", False))
    return fk.make_sprite(w, h, fn)


def _make_plaza(rng):
    Wp, Hp = 1160, 560

    def fn(pen, w, h):
        st_l, st_m, st_d = fk.PAL["stone_l"], fk.PAL["stone_m"], fk.PAL["stone_d"]
        cx, top = w / 2.0, 150.0
        pen.ellipse(cx, top, w * 0.52, 130, fk.A(st_d, 0.98))
        pen.ellipse(cx, top - 10, w * 0.50, 122, fk.A(st_m, 0.99))
        pen.ellipse(cx, top - 18, w * 0.46, 108, fk.A(st_l, 0.95))
        # cobbles
        for row in range(6):
            yy = top - 90 + row * 34
            n = 12 - row
            for j in range(n):
                xx = cx + (j - (n - 1) / 2.0) * (w * 0.80 / n) * 1.05
                pen.rrect(xx - 22, yy - 11, xx + 22, yy + 11, 8, fk.A(st_m if (row + j) % 2 else st_l, 0.85))
        pen.rrect(cx - w * 0.47, top + 78, cx + w * 0.47, h + 10, 40, fk.A(st_m, 0.99))
        pen.rrect(cx - w * 0.45, top + 66, cx + w * 0.45, top + 96, 26, fk.A(st_l, 0.45))
        for i in range(5):
            pen.rect(cx - w * 0.49, top + 140 + i * 84, cx + w * 0.49, top + 146 + i * 84, fk.A(st_d, 0.5))
        for _ in range(16):
            mx = float(rng.uniform(60, w - 60))
            my = float(rng.uniform(top + 40, h - 20))
            pen.circle(mx, my, float(rng.uniform(6, 18)), fk.a_of("moss_m", 0.0, 0.75))
        for _ in range(8):
            pen.circle(float(rng.uniform(60, w - 60)), float(rng.uniform(top - 30, top + 60)),
                       float(rng.uniform(2.5, 5.0)),
                       fk.a_of(str(rng.choice(["flower_a", "flower_b", "flower_c"])), 0.0, 0.92))
    return fk.make_sprite(Wp, Hp, fn)


def _make_storm(rng):
    Ws, Hs = 1300, 760

    def fn(pen, w, h):
        for _ in range(34):
            cx = float(rng.uniform(80, w - 80))
            cy = float(rng.uniform(60, h - 180))
            rr = float(rng.uniform(70, 170))
            base = float(rng.uniform(0.25, 0.75))
            for k in range(4):
                col = fk.mix((42, 34, 78), (86, 70, 132), k * 0.28 + base * 0.2)
                pen.circle(cx + rng.uniform(-40, 40), cy + rng.uniform(-30, 30), rr * (1.0 - 0.2 * k), fk.A(col, 0.34))
        for _ in range(12):
            pen.circle(float(rng.uniform(120, w - 120)), float(rng.uniform(160, h - 220)),
                       float(rng.uniform(30, 80)), fk.A((176, 156, 226), 0.10))
    return fk.make_sprite(Ws, Hs, fn)


def _load_font(size, bold=True):
    cands = [HERE / "fonts" / "Poppins-Bold.ttf",
             HERE.parent / "hopecore" / "fonts" / "EBGaramond.ttf",
             Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")]
    for p in cands:
        if p.exists():
            return ImageFont.truetype(str(p), size)
    return ImageFont.load_default()


def _wrap(text, font, probe, max_w):
    words = text.split()
    lines, cur = [], ""
    for word in words:
        trial = (cur + " " + word).strip()
        if probe.textlength(trial, font=font) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def _build_captions():
    font = _load_font(50)
    label_font = _load_font(34)
    probe = ImageDraw.Draw(Image.new("RGB", (8, 8)))
    max_w = int(FW * 0.78)
    out = []
    for t0, t1, speaker, text in CAPTIONS:
        lines = _wrap(text, font, probe, max_w)
        img = Image.new("RGBA", (FW, FH), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        line_h = int(font.size * 1.38)
        cy = int(FH * 0.60)
        y = cy - (line_h * len(lines)) // 2
        for line in lines:
            d.text((FW // 2, y), line, font=font, anchor="mm", fill=(255, 252, 244, 255),
                   stroke_width=6, stroke_fill=(26, 18, 44, 240))
            y += line_h
        if speaker:
            col = SPEAKER_COLOR.get(speaker, (255, 255, 255))
            d.text((FW // 2, cy - (line_h * len(lines)) // 2 - 44), speaker, font=label_font, anchor="mm",
                   fill=(col[0], col[1], col[2], 255), stroke_width=5, stroke_fill=(26, 18, 44, 240))
        a = np.asarray(img, np.float32) / 255.0
        rows = np.where(a[..., 3].max(axis=1) > 0.004)[0]
        y0 = max(0, int(rows.min()) - 80)
        y1 = min(FH, int(rows.max()) + 80)
        yy = np.arange(y0, y1, dtype=np.float32)
        band = (fk.smoothstep(y0, y0 + 80, yy) * fk.smoothstep(y1, y1 - 80, yy)).astype(np.float32)
        out.append((t0, t1, y0, y1, np.ascontiguousarray(a[y0:y1]), band[:, None, None]))
    return out


# --------------------------------------------------------------------------- assets
def build():
    if "B" in CACHE:
        return CACHE["B"]
    fk.build_assets()
    rng = np.random.default_rng(4242)
    B = {}
    B["leo_stand"] = _person("leo", "stand")
    B["leo_stuck"] = _person("leo", "stuck")
    B["leo_reach"] = _person("leo", "reach")
    B["leo_hero"] = _person("leo", "hero")
    B["maya_hover"] = _person("maya", "hover")
    B["maya_reach"] = _person("maya", "reach")
    B["maya_flail"] = _person("maya", "flail")
    B["warden_slam"] = _person("warden", "slam")
    B["warden_loom"] = _person("warden", "loom")
    B["town_flail"] = _person("town", "flail", shirt=(242, 242, 246), hair=(84, 60, 44), one_boot=True)
    B["town_hover"] = _person("town", "hover", shirt=(246, 236, 214), hair=(120, 76, 48))
    B["town_b"] = _person("town", "flail", shirt=(208, 226, 246), hair=(58, 44, 40))
    B["plaza"] = _make_plaza(rng)
    B["storm"] = _make_storm(rng)
    B["caps"] = _build_captions()
    n = 64
    B["wind"] = dict(
        x0=rng.uniform(0, FW, n).astype(np.float32), y0=rng.uniform(0, FH + 300, n).astype(np.float32),
        ln=rng.uniform(70, 190, n).astype(np.float32), spd=rng.uniform(900, 1700, n).astype(np.float32),
        al=rng.uniform(0.05, 0.14, n).astype(np.float32),
    )
    CACHE["B"] = B
    return B


# --------------------------------------------------------------------------- world + camera
def scene_of(t):
    for i in range(6):
        if t < SCENE_STARTS[i + 1]:
            return i, t - SCENE_STARTS[i]
    return 5, t - SCENE_STARTS[5]


def scene_cam(si, tl, t):
    if si == 0:
        return dict(cx=0.5, cy=0.5, zoom=1.02, storm=0.0, gold=0.25, pan_x=10.0 * math.sin(t * 0.3), pan_y=0.0)
    if si == 1:
        return dict(cx=0.44, cy=0.62, zoom=1.72, storm=0.0, gold=0.15, pan_x=8.0 * math.sin(t * 0.3), pan_y=0.0)
    if si == 2:
        k = ss(0.0, 4.6, tl)
        return dict(cx=0.50, cy=0.48, zoom=1.80 - 0.10 * k, storm=0.78 * k, gold=0.0,
                    pan_x=6.0 * math.sin(t * 0.4), pan_y=0.0)
    if si == 3:
        return dict(cx=0.48 + 0.03 * math.sin(tl * 0.9), cy=0.52, zoom=1.32, storm=0.85, gold=0.0,
                    pan_x=8.0 * math.sin(t * 0.5), pan_y=0.0)
    if si == 4:
        k = ss(0.0, 6.5, tl)
        return dict(cx=0.50, cy=0.50, zoom=1.32, storm=0.85, gold=0.0,
                    pan_x=6.0 * math.sin(t * 0.5), pan_y=230.0 - 620.0 * k)
    part = ss(0.0, 2.8, tl)
    return dict(cx=0.50, cy=0.50, zoom=1.02 + 0.05 * part, storm=0.85 * (1.0 - part), gold=0.20 + 0.62 * part,
                pan_x=10.0 * math.sin(t * 0.3), pan_y=-30.0 * (1.0 - part))


def compose_bg(t, cam):
    A_ = fk.CACHE["A"]
    k = cam["storm"]
    arr = A_["sky"].copy()
    sun_x = A_["sun_art"][0] + 24.0 * math.sin(t * 0.2)
    sun_y = A_["sun_art"][1] + cam["pan_y"] * 0.28
    dx = (A_["nx"] - sun_x / FW) * (FW / FH)
    dy = A_["ny"] - sun_y / FH
    R = np.sqrt(dx * dx + dy * dy)
    TH = np.arctan2(dy, dx)
    ang = TH * 10.0 + 0.6 * np.sin(TH * 5.0 + t * 0.22) + t * 0.08
    rays = ((0.5 + 0.5 * np.sin(ang)) ** 4) * np.exp(-R / 0.5) * fk.smoothstep(0.03, 0.14, R)
    core = np.exp(-(R / 0.052) ** 2) * 1.10 + np.exp(-(R / 0.19) ** 2) * 0.40
    field = fk.resize_f(np.ascontiguousarray(core + rays * 0.40), FW, FH)
    gain = (1.0 - 0.62 * k) * (1.0 + 0.35 * cam["gold"])
    arr += field[..., None] * (np.asarray(fk.GOLD, np.float32) * gain)
    base = Image.fromarray((np.clip(arr, 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8))
    for layer in A_["back"] + A_["front"]:
        p = layer["p"]
        ox = 12.0 * math.sin(t * 0.21) * p + cam["pan_x"] * p
        oy = 10.0 * math.sin(t * 0.37 + 0.6) * p + cam["pan_y"] * p + 16.0 * p
        fk.paste_tl(base, layer["rgb"], layer["mask"], -fk.XOFF + ox, oy, 1.0)
    z = cam["zoom"]
    if z > 1.001 or abs(cam["cx"] - 0.5) > 0.001 or abs(cam["cy"] - 0.5) > 0.001:
        w, h = FW / z, FH / z
        l = min(max(0.0, cam["cx"] * FW - w / 2.0), FW - w)
        tp = min(max(0.0, cam["cy"] * FH - h / 2.0), FH - h)
        base = base.resize((FW, FH), Image.BICUBIC, box=(l, tp, l + w, tp + h))
    arr = np.asarray(base, np.float32) / 255.0
    if k > 0.001:
        arr = arr * (1.0 - k * np.asarray([0.50, 0.50, 0.27], np.float32)) + k * np.asarray([0.05, 0.04, 0.12], np.float32)
    g = cam["gold"]
    if g > 0.001:
        arr = arr * (1.0 + g * np.asarray([0.08, 0.04, -0.02], np.float32)) + g * 0.03 * np.asarray([1.0, 0.85, 0.6], np.float32)
    return arr


# --------------------------------------------------------------------------- scene actors & fx
def sc_rule(arr, tl, t, B):
    rise = ss(0.7, 4.7, tl) ** 1.55
    x = FW * (0.42 + 0.09 * math.sin(tl * 1.5))
    y = FH * (0.67 - 0.80 * rise)
    wind_fx(arr, t, 0.45 * rise + 0.05, n=40)
    blend_sprite(arr, B["town_flail"], x, y, scale=0.78 + 0.30 * rise,
                 angle=16.0 * math.sin(t * 5.2), alpha=1.0)
    return arr


def sc_flaw(arr, tl, t, B):
    blend_sprite(arr, B["plaza"], FW * 0.5, FH * 0.861, scale=1.0)
    for i, (ph, sp, yy, sc) in enumerate(((0.0, 0.34, 0.28, 0.52), (0.37, 0.42, 0.17, 0.42),
                                          (0.71, 0.30, 0.37, 0.46))):
        x = FW * (0.14 + 0.72 * ((ph + t * sp) % 1.0))
        y = FH * (yy + 0.035 * math.sin(t * 1.3 + i * 2.1))
        ang = 26.0 * math.sin(t * 1.9 + i * 2.4)
        blend_sprite(arr, B["town_hover"], x, y, scale=sc, alpha=0.95, angle=ang)
    hop = 0.0
    for (h0, dur) in ((1.1, 0.5), (2.6, 0.5), (4.0, 0.5), (5.2, 0.5)):
        if h0 <= tl < h0 + dur:
            hop = math.sin(math.pi * (tl - h0) / dur) * 12.0
    wob = 3.0 * math.sin(t * 8.0)
    blend_sprite(arr, B["leo_stuck"], FW * 0.40 + wob, FH * 0.599 - hop, scale=1.32,
                 angle=2.2 * math.sin(t * 6.0))
    return arr


def sc_warning(arr, tl, t, B):
    blend_sprite(arr, B["leo_stand"], FW * 0.35, FH * 0.545 + 6.0 * math.sin(t * 1.1), scale=1.56,
                 angle=-2.0 * math.sin(t * 1.1))
    blend_sprite(arr, B["maya_hover"], FW * 0.655 + 8.0 * math.sin(t * 0.9), FH * (0.455 + 0.014 * math.sin(t * 1.6)),
                 scale=1.52, angle=4.0 * math.sin(t * 1.2))
    for ft in (2.4, 4.9):
        dt = tl - ft
        if 0.0 <= dt < 0.42:
            fl = math.exp(-dt / 0.09)
            arr += (fl * 0.42 * np.asarray([0.80, 0.78, 1.0], np.float32))
    return arr


def sc_ambush(arr, tl, t, B):
    imp = tl - 0.45
    if imp >= 0.0:
        sh = math.exp(-imp / 0.32) * 15.0
        if sh > 0.5:
            arr = np.roll(arr, (int(round(sh * 0.7 * math.sin(t * 41.0))), int(round(sh * math.sin(t * 35.0)))), axis=(0, 1))
    wy = FH * 0.495 + 20.0 * math.sin(t * 1.2)
    blend_sprite(arr, B["warden_slam"], FW * 0.31, wy, scale=1.12)
    if 0.0 <= imp < 2.6:
        r = 70.0 + imp * 760.0
        a = max(0.0, 1.0 - imp / 2.6) ** 1.5
        ring_fx(arr, FW * 0.31, FH * 0.70, r, 26.0, (0.72, 0.52, 1.0), 0.85 * a)
        if imp < 0.9:
            ring_fx(arr, FW * 0.31, FH * 0.70, r * 0.62, 18.0, (1.0, 0.94, 0.84), 0.6 * (1.0 - imp / 0.9))
    if imp >= 0.0:
        fl = math.exp(-imp / 0.22)
        if fl > 0.02:
            fk.add_gauss(arr, FW * 0.31, FH * 0.66, 230.0, (0.84, 0.70, 1.0), 0.85 * fl)
    chain_fx(arr, FW * 0.223, FH * 0.50, FW * 0.27, FH * 0.715, 34.0, t, (0.70, 0.50, 1.0), 0.55)
    chain_fx(arr, FW * 0.397, FH * 0.50, FW * 0.355, FH * 0.73, 46.0, t + 1.7, (0.70, 0.50, 1.0), 0.55)
    for i in range(8):
        st = 0.75 + i * 0.15
        u = (tl - st) / 5.0
        if u <= 0.0:
            continue
        u = min(u, 1.15)
        x = FW * (0.36 + 0.54 * ((i * 0.37 + 0.1) % 1.0)) + 24.0 * math.sin(t * 1.6 + i * 1.3)
        y = FH * (0.84 - 0.96 * (u ** 1.3))
        sp = B["town_b"] if i % 2 else B["town_flail"]
        blend_sprite(arr, sp, x, y, scale=0.56 + 0.10 * (i % 3), alpha=0.97,
                     angle=26.0 * math.sin(t * 2.2 + i * 1.7) * min(1.0, u * 2.2))
    return arr


def sc_rescue(arr, tl, t, B):
    blend_sprite(arr, B["plaza"], FW * 0.5, FH * 0.99, scale=1.25)
    up = ss(0.15, 6.6, tl)
    wind_fx(arr, t, 0.95, n=64)
    mx = FW * (0.55 + 0.018 * math.sin(t * 1.1))
    my = FH * (0.70 - 0.36 * up)
    blend_sprite(arr, B["maya_reach"], mx, my, scale=1.02, angle=7.0 * math.sin(t * 1.5))
    if tl > 1.1:
        k = ss(1.1, 2.0, tl)
        ly = FH * (0.775 - 0.095 * k) + 7.0 * math.sin(t * 1.9)
        blend_sprite(arr, B["leo_reach"], FW * 0.42, ly, scale=1.0, angle=-9.0 * k)
        if k > 0.55:
            tw = 0.6 + 0.4 * math.sin(t * 9.0)
            fk.add_gauss(arr, FW * 0.50, FH * (my / FH + 0.115), 22.0, (1.0, 0.90, 0.60), 0.45 * tw * k)
            chain_fx(arr, FW * 0.50, FH * (my / FH + 0.10), FW * 0.50, FH * (ly / FH - 0.03), 10.0, t,
                     (1.0, 0.86, 0.50), 0.30, n=12, size=6.0)
    return arr


def sc_twist(arr, tl, t, B):
    part = ss(0.0, 2.8, tl)
    blend_sprite(arr, B["plaza"], FW * 0.5, FH * 0.93, scale=1.12)
    fk.add_gauss(arr, FW * 0.25, FH * 0.655, 190.0, (1.0, 0.86, 0.46), (0.42 + 0.14 * math.sin(t * 2.8)) * part)
    if part < 1.0:
        fk.add_gauss(arr, FW * 0.52, FH * 0.26, 260.0 + 420.0 * part, (1.0, 0.92, 0.66), 0.5 * (1.0 - part))
    hand = (FW * 0.356, FH * 0.62)
    followers = (("maya_hover", 0.00, 0.0, 0.78), ("town_hover", -0.15, 0.45, 0.60), ("town_hover", 0.14, 0.75, 0.60),
                 ("town_hover", -0.07, 1.05, 0.56), ("town_hover", 0.19, 1.30, 0.54))
    for i, (kind, off, dly, sc) in enumerate(followers):
        k = ss(0.9 + dly, 4.3 + dly, tl)
        fx_ = FW * (0.46 + off) + 10.0 * math.sin(t * 1.3 + i * 1.2)
        fy_ = FH * (0.13 + 0.335 * k) + 9.0 * math.sin(t * 1.7 + i * 1.4)
        chain_fx(arr, hand[0], hand[1], fx_, fy_ + FH * 0.055, 16.0, t + i * 0.4, (1.0, 0.84, 0.45), 0.38, n=16, size=6.0)
        blend_sprite(arr, B[kind], fx_, fy_, scale=sc, angle=9.0 * math.sin(t * 1.5 + i))
    blend_sprite(arr, B["leo_hero"], FW * 0.24, FH * 0.69 + 6.0 * math.sin(t * 1.2), scale=1.14)
    return arr


SCENE_FX = [sc_rule, sc_flaw, sc_warning, sc_ambush, sc_rescue, sc_twist]


def apply_captions(arr, t):
    for (t0, t1, y0, y1, o, band) in CACHE["B"]["caps"]:
        if t < t0 or t > t1:
            continue
        a = ss(0.0, 0.16, t - t0) * ss(0.0, 0.16, t1 - t)
        if a <= 0.0:
            continue
        seg = arr[y0:y1]
        seg *= (1.0 - 0.44 * a * band)
        oa = o[..., 3:4] * a
        seg[:] = seg * (1.0 - oa) + o[..., :3] * oa
    return arr


def render_frame(f):
    t = f / FPS
    si, tl = scene_of(t)
    B = CACHE["B"]
    A_ = fk.CACHE["A"]
    cam = scene_cam(si, tl, t)
    arr = compose_bg(t, cam)
    arr = SCENE_FX[si](arr, tl, t, B)
    # drifting dust and sparkles tinted to the mood
    motes = A_["motes"]
    vis = 1.0 - 0.7 * cam["storm"]
    for i in range(0, motes["n"], 2):
        x = (float(motes["x0"][i]) + float(motes["sway"][i]) * math.sin(t * 0.6 + float(motes["ph"][i]))) % FW
        y = (float(motes["y0"][i]) - float(motes["rise"][i]) * t) % FH
        edge = ss(0.0, 70.0, y) * ss(float(FH), float(FH) - 70.0, y)
        if edge <= 0.0:
            continue
        tw = 0.6 + 0.4 * math.sin(t * float(motes["rate"][i]) + float(motes["ph"][i]) * 1.7)
        fk.add_gauss(arr, x, y, float(motes["r"][i]), motes["col"][0], float(motes["b"][i]) * max(0.0, tw) * edge * vis)
    arr *= A_["vig"][..., None]
    fade = ss(0.0, 0.5, t) * ss(0.0, 0.85, DURATION - t)
    arr *= fade
    arr = apply_captions(arr, t)
    np.clip(arr, 0.0, 1.0, out=arr)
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
    keys = [("story1-rule", 2.6), ("story2-flaw", 8.4), ("story3-warning", 13.0),
            ("story4-ambush", 18.6), ("story5-rescue", 27.6), ("story6-twist", 35.5)]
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
        "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p",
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
    if voices:
        print(f"[voices] {len(voices)} spoken lines found in {vdir}")
    else:
        print("[voices] none found; rendering music + captions only")

    wav_path = out_dir / "story_soundtrack.wav"
    story_audio.write_wav(wav_path, story_audio.synthesise(voices=voices or None))
    print(f"[audio] wrote {wav_path}")

    if args.full:
        render_video(out_dir / "iron-boots-story.mp4", wav_path, args.workers)
    if args.stills or not args.full:
        render_stills(out_dir)


if __name__ == "__main__":
    main()
