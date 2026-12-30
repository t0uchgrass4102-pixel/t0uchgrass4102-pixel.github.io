#!/usr/bin/env python3
"""Score + sound effects for the 40-second "Iron Boots" story short.

Reuses the synth primitives in audio.py (pads, plucks, bells, reverb) and layers
per-beat sections over the six scenes: bright wonder, a warning build, driving
action, an urgent rescue run, and a golden C-major triumph. Sound effects are
synthesised too: whooshes, thunder, chain clanks, impact booms and chirps.
"""
import math
import wave
from pathlib import Path

import numpy as np

import audio as fk

SR = fk.SR
DURATION = 40.0


def _smooth(x):
    return fk._smooth(x)


def _ff(x, fn):
    return fk._fft_filter(x, fn)


def _boom(dry, rng, at, dur=1.2, gain=0.8, f0=120.0, f1=36.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t / (dur * 0.25))
    ph = 2 * np.pi * np.cumsum(f) / SR
    sig = np.sin(ph) * np.exp(-t / (dur * 0.35)) * gain
    noise = _ff(rng.standard_normal(n), lambda fr: (fr / (fr + 120.0)) * (1800.0 / (fr + 1800.0)) * 3.0)
    noise = noise * np.exp(-t / 0.12) * 0.6 * gain
    fk._mix(dry, np.stack([sig + noise, sig + np.roll(noise, 23)], axis=1), at, 0.0)


def _whoosh(dry, rng, at, dur, gain=0.4, rise=0.6, fc=2600.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = _ff(rng.standard_normal(n), lambda f: (f / (f + 300.0)) * (fc / (f + fc)) * 3.0)
    env = _smooth(t / max(0.05, dur * rise)) * (1.0 - _smooth((t - dur * rise) / max(0.05, dur * (1.0 - rise))))
    sig = noise * env * gain
    fk._mix(dry, np.stack([sig, np.roll(sig, 41)], axis=1), at, 0.0)


def _thunder(dry, rng, at, dur=2.6, gain=0.7):
    n = int(dur * SR)
    t = np.arange(n) / SR
    nz = _ff(rng.standard_normal(n), lambda f: 3.0 / (1.0 + (f / 180.0) ** 2))
    env = (1.0 - np.exp(-t / 0.02)) * np.exp(-t / (dur * 0.35)) * (0.75 + 0.25 * np.sin(2 * np.pi * 2.3 * t + 1.0))
    sig = nz * env * gain
    clap = _ff(rng.standard_normal(n), lambda f: (f / (f + 700.0)) * (5000.0 / (f + 5000.0)) * 3.0)
    clap = clap * np.exp(-t / 0.05) * 0.35 * gain
    fk._mix(dry, np.stack([sig + clap, np.roll(sig, 89) + np.roll(clap, 13)], axis=1), at, 0.0)


def _clank(dry, rng, at, gain=0.55, f=520.0, pan=0.0):
    n = int(1.1 * SR)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for r, a, d in ((1.0, 1.0, 0.35), (2.76, 0.6, 0.22), (5.40, 0.35, 0.14), (8.93, 0.2, 0.09)):
        sig += a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / d)
    burst = _ff(rng.standard_normal(n), lambda fr: (fr / (fr + 900.0)) * (7000.0 / (fr + 7000.0)) * 3.0)
    burst = burst * np.exp(-t / 0.03)
    sig = (sig * 0.5 + burst * 0.6) * _smooth(t / 0.002) * gain
    fk._mix(dry, sig, at, pan)


def _chirp(dry, rng, at, dur=1.6, f0=380.0, f1=1500.0, gain=0.25):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = f0 * (f1 / f0) ** (t / dur)
    ph = 2 * np.pi * np.cumsum(f) / SR
    sig = (np.sin(ph) * 0.5 + np.sin(2 * ph) * 0.15) * (np.sin(np.pi * t / dur) ** 1.5) * gain
    fk._mix(dry, sig, at, 0.2)


def _sfx(dry, rng):
    _chirp(dry, rng, 1.03, 1.8, 320.0, 1700.0, 0.20)
    _whoosh(dry, rng, 0.9, 2.6, 0.35, 0.55, 3200.0)
    _whoosh(dry, rng, 11.2, 2.4, 0.22, 0.85, 1400.0)
    _thunder(dry, rng, 13.4, 2.4, 0.55)
    _thunder(dry, rng, 15.9, 2.6, 0.65)
    _boom(dry, rng, 17.42, 1.5, 0.95, 130.0, 34.0)
    _whoosh(dry, rng, 17.3, 0.9, 0.50, 0.25, 2600.0)
    for k, tm in enumerate((17.55, 18.3, 19.1, 20.6, 21.4, 22.2, 23.0)):
        _clank(dry, rng, tm, 0.50, 420.0 + 90.0 * (k % 3), pan=(-0.4 if k % 2 else 0.4))
    _whoosh(dry, rng, 17.8, 5.6, 0.30, 0.6, 1800.0)
    _boom(dry, rng, 24.05, 1.2, 0.60, 110.0, 38.0)
    _whoosh(dry, rng, 24.1, 4.2, 0.42, 0.7, 3000.0)
    _whoosh(dry, rng, 25.4, 3.0, 0.35, 0.5, 3600.0)
    _clank(dry, rng, 26.15, 0.45, 880.0, 0.0)
    _whoosh(dry, rng, 31.0, 3.2, 0.40, 0.4, 4200.0)
    _boom(dry, rng, 31.32, 1.6, 0.55, 90.0, 40.0)


def _read_wav(path, max_len):
    try:
        with wave.open(str(path), "rb") as w:
            if w.getnchannels() != 2 or w.getframerate() != SR or w.getsampwidth() != 2:
                return None
            raw = w.readframes(w.getnframes())
    except Exception:
        return None
    x = np.frombuffer(raw, "<i2").astype(np.float32).reshape(-1, 2) / 32768.0
    rms = float(np.sqrt(np.mean(x ** 2))) + 1e-9
    x = np.clip(x * (0.115 / rms), -0.98, 0.98)
    f = min(int(0.01 * SR), len(x) // 2)
    if f > 1:
        x[:f] *= np.linspace(0.0, 1.0, f, dtype=np.float32)[:, None]
        x[-f:] *= np.linspace(1.0, 0.0, f, dtype=np.float32)[:, None]
    return x[:max_len]


def _echo(seg, delay=0.13, fb=0.32):
    d = int(delay * SR)
    if d >= len(seg):
        return seg
    out = seg.copy()
    out[d:] += seg[:-d] * fb
    return out


def _mix_voices(out, voices, verbose=True):
    n = len(out)
    speech = np.zeros_like(out)
    duck = np.ones(n, np.float32)
    used = 0
    for v in voices:
        path = Path(v["file"])
        if not path.is_absolute():
            path = Path(v.get("_dir", ".")) / v["file"]
        clip = _read_wav(path, n)
        if clip is None:
            print(f"[voices] missing/unreadable {path}")
            continue
        i0 = int(round(float(v["t0"]) * SR))
        if i0 >= n:
            continue
        seg = clip[: n - i0]
        if v.get("speaker") == "WARDEN":
            seg = _echo(seg, 0.14, 0.34)
            seg = seg * 1.12
        speech[i0:i0 + len(seg)] += seg
        i1 = min(n, i0 + len(seg))
        duck[max(0, i0 - int(0.05 * SR)): min(n, i1 + int(0.08 * SR))] = 0.40
        used += 1
    if used == 0:
        return out
    win = max(1, int(0.16 * SR))
    duck = np.convolve(duck, np.ones(win, np.float32) / win, mode="same").astype(np.float32)
    out = out * duck[:, None] + speech
    out *= 0.92 / (np.max(np.abs(out)) + 1e-9)
    if verbose:
        print(f"[voices] mixed {used} spoken lines under the score (music ducked to 40%)")
    return out


def synthesise(duration=DURATION, verbose=True, voices=None):
    rng = np.random.default_rng(3131)
    n = int(round(duration * SR))
    tt = np.arange(n) / SR
    dry = np.zeros((n, 2))
    hz = fk.hz

    def mix(sig, at, pan=0.0):
        fk._mix(dry, sig, at, pan)

    # 0-11s: bright wonder — C | F | C | G | C | Am
    for start, notes, vel in ((0.0, (48, 55, 62, 64, 67), 0.17), (2.0, (53, 60, 65, 69), 0.17),
                              (4.0, (48, 55, 62, 64, 67), 0.17), (6.0, (55, 62, 67, 71), 0.16),
                              (8.0, (48, 55, 62, 64, 69), 0.18), (10.0, (45, 52, 57, 60, 64), 0.20)):
        mix(fk.pad([hz(m) for m in notes], 2.4, vel, 1.15), start)
    scale = [72, 74, 76, 79, 81, 84, 86, 88]
    t, idx = 0.25, 0
    while t < 11.0:
        note = scale[int(rng.integers(0, 4)) + (3 if (idx // 4) % 2 else 0)]
        mix(fk.pluck(hz(note), 1.2, 0.075 + 0.045 * rng.random(), 1.1), t, pan=(-0.4 if idx % 2 else 0.4))
        t += 0.17
        idx += 1
    # 11-17s: warning tension — Dm | Bb | A with low pulse
    for start, notes, vel in ((11.0, (50, 57, 62, 65), 0.21), (13.0, (46, 53, 58, 62), 0.22),
                              (15.0, (45, 52, 57, 61), 0.25)):
        mix(fk.pad([hz(m) for m in notes], 2.3, vel, 0.85), start)
    for k in range(12):
        root = (38, 38, 34, 34, 33, 33)[min(k // 2, 5)]
        mix(fk.pluck(hz(root), 0.9, 0.16, 0.7), 11.0 + k * 0.5)
    # 17-24s: ambush action — Dm | Bb | Gm | A driving pulse
    for start, notes, vel in ((17.0, (50, 57, 62, 65, 69), 0.24), (19.0, (46, 53, 58, 62), 0.24),
                              (21.0, (43, 50, 55, 58), 0.25), (23.0, (45, 52, 57, 64), 0.27)):
        mix(fk.pad([hz(m) for m in notes], 2.2, vel, 0.9), start)
    for k in range(14):
        tb = 17.0 + k * 0.5
        root = (38, 38, 34, 34, 31, 31, 33)[min(k // 2, 6)]
        mix(fk.pluck(hz(root), 0.8, 0.22, 0.8), tb, pan=(-0.1 if k % 2 else 0.1))
        mix(fk.pluck(hz(root + 12), 0.5, 0.08, 1.0), tb + 0.25, pan=(0.3 if k % 2 else -0.3))
    # 24-31s: rescue urgency — F | G | Am | F | G with fast harp
    for start, notes, vel in ((24.0, (41, 48, 53, 57, 60), 0.24), (25.4, (43, 50, 55, 59, 62), 0.25),
                              (26.8, (45, 52, 57, 60, 64), 0.25), (28.2, (41, 48, 53, 57, 60), 0.26),
                              (29.6, (43, 50, 55, 59, 62), 0.28)):
        mix(fk.pad([hz(m) for m in notes], 1.9, vel, 1.0), start)
    t, idx = 24.05, 0
    while t < 31.0:
        note = scale[int(rng.integers(2, 7))] + (12 if idx % 5 == 4 else 0)
        mix(fk.pluck(hz(note), 0.9, 0.09 + 0.05 * rng.random(), 1.2), t, pan=(-0.45 if idx % 2 else 0.45))
        t += 0.125
        idx += 1
    for k in range(14):
        mix(fk.pluck(hz((41, 43)[min(k // 7, 1)] - 12), 0.7, 0.18, 0.7), 24.0 + k * 0.5)
    # 31-40s: golden triumph — C | F | C | G | C
    for start, notes, vel in ((31.0, (48, 55, 60, 64, 67, 72), 0.26), (33.0, (53, 60, 65, 69, 72), 0.24),
                              (35.0, (48, 55, 60, 64, 67, 72, 76), 0.25), (37.0, (55, 62, 67, 71, 74), 0.23),
                              (38.2, (48, 55, 60, 64, 67, 72), 0.22)):
        mix(fk.pad([hz(m) for m in notes], min(2.6, duration - start), vel, 1.35), start)
    t, idx = 31.05, 0
    while t < 39.2:
        note = [72, 76, 79, 84, 88, 91][idx % 6] if idx < 24 else [84, 88, 91][idx % 3]
        mix(fk.pluck(hz(note), 1.6, 0.12 + 0.04 * rng.random(), 1.3), t, pan=(-0.5 if idx % 2 else 0.5))
        if idx % 4 == 0:
            mix(fk.pluck(hz(note - 12), 2.2, 0.10, 1.0), t)
        t += 0.145
        idx += 1
    for i, tm in enumerate((31.3, 32.4, 33.6, 34.8, 36.0, 37.2, 38.4)):
        mix(fk.bell(hz([84, 88, 91, 96, 93, 98, 96][i]), 2.6, 0.15 + 0.04 * rng.random()), tm,
            pan=(-0.5 if i % 2 else 0.5))

    sub_env = _smooth((tt - 30.6) / 2.0) * (1.0 - 0.7 * _smooth((tt - 37.6) / 2.0))
    dry += (np.sin(2 * np.pi * 36.7 * tt) * sub_env * 0.16)[:, None]

    _sfx(dry, rng)

    ir = fk._reverb_ir(rng, 3.0, 1.2)
    wet = np.stack([fk._convolve(dry[:, c], ir[:, c]) for c in range(2)], axis=1)
    out = 0.54 * dry + 0.52 * wet
    out = fk._fft_filter(out, lambda f: 1.0 / np.sqrt(1.0 + (f / 10000.0) ** 4))
    out = np.tanh(out * 1.15) / 1.15
    fade = _smooth(tt / 0.3) * _smooth((duration - tt) / 1.1)
    out *= fade[:, None]
    out *= 0.88 / (np.max(np.abs(out)) + 1e-9)

    if verbose:
        rms = float(np.sqrt(np.mean(out ** 2)))
        i0, i1 = int(17.4 * SR), int(19.4 * SR)
        rms_hit = float(np.sqrt(np.mean(out[i0:i1] ** 2)))
        print(f"[audio] {duration:.1f}s stereo {SR}Hz | peak {np.max(np.abs(out)):.3f} | rms {rms:.4f} | "
              f"rms@ambush {rms_hit:.4f} ({20 * math.log10(rms_hit / (rms + 1e-9)):+.1f} dB vs avg)")
    if voices:
        out = _mix_voices(out, voices, verbose)
    return out


def write_wav(path, mix):
    pcm = (np.clip(mix, -1.0, 1.0) * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


if __name__ == "__main__":
    import sys

    out = sys.argv[1] if len(sys.argv) > 1 else "floating-kingdom/out/story_soundtrack.wav"
    write_wav(out, synthesise())
    print("wrote", out)
