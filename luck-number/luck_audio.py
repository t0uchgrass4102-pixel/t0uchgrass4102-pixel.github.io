#!/usr/bin/env python3
"""Score + effects + narration mix for "Luck Number" (12.5 s, 60 fps short).

A quiet lo-fi beat bed (Am7-F-C-G pads, soft kick/hat/snare at 90 BPM, low in
the mix), then the story effects: sneeze build-up riser, record scratch on the
sneeze, deep boom + gold "ding" on the 9999 explosion, crowd-gasp swell and a
shower of sparkle chimes. Narration is mixed on top with music ducking.
"""
import importlib.util
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT / "floating-kingdom"))
_sp = importlib.util.spec_from_file_location("hc_audio", ROOT / "hopecore" / "audio.py")
fk = importlib.util.module_from_spec(_sp)
_sp.loader.exec_module(fk)
import story_audio as sa  # noqa: E402

SR = fk.SR
DURATION = 12.5
SNEEZE_T = 5.42
BOOM_T = 5.78


def _fft_filter(x, fn):
    nn = len(x)
    f = np.fft.rfftfreq(nn, 1.0 / SR)
    return np.fft.irfft(np.fft.rfft(x) * fn(f), nn)


def _kick(rng, gain=1.0):
    n = int(0.22 * SR)
    t = np.arange(n) / SR
    f = 44.0 + 70.0 * np.exp(-t / 0.03)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t / 0.09) * gain


def _hat(rng, gain=1.0):
    n = int(0.05 * SR)
    t = np.arange(n) / SR
    nz = rng.standard_normal(n)
    nz = np.diff(nz, prepend=0.0)
    return nz * np.exp(-t / 0.014) * 0.25 * gain


def _snare(rng, gain=1.0):
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    nz = rng.standard_normal(n) * np.exp(-t / 0.045)
    nz = fk._lowpass(nz, 5200.0)
    body = np.sin(2 * np.pi * 190.0 * t) * np.exp(-t / 0.04)
    return (nz * 0.6 + body * 0.5) * 0.5 * gain


def _scratch(rng, dur=0.34):
    n = int(dur * SR)
    t = np.arange(n) / SR
    nz = rng.standard_normal(n)
    f = 1800.0 * np.exp(-t / 0.11) + 180.0
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = np.sin(ph) * 0.8 + 0.4 * np.sign(np.sin(ph * 0.5))
    env = (1.0 - t / dur) ** 0.6
    return (nz * 0.5 * env + tone * 0.55 * env)


def synthesise(duration=DURATION, verbose=True, voices=None):
    rng = np.random.default_rng(1919)
    n = int(round(duration * SR))
    tt = np.arange(n) / SR
    bed = np.zeros((n, 2))

    def put(sig, at, pan=0.0, buf=bed):
        if sig.ndim == 1:
            gl = min(1.0, 0.5 * (1.0 - pan) + 0.35)
            gr = min(1.0, 0.5 * (1.0 + pan) + 0.35)
            sig = np.stack([sig * gl, sig * gr], axis=1)
        i0 = int(round(at * SR))
        if i0 >= len(buf):
            return
        i1 = min(len(buf), i0 + len(sig))
        buf[i0:i1] += sig[: i1 - i0]

    # lo-fi pad bed: Am7 | Fmaj7 | Cmaj7 | G — very low under the narration
    for start, notes in ((0.0, (45, 52, 55, 60, 64)), (3.125, (41, 48, 53, 57, 64)),
                         (6.25, (48, 55, 60, 64, 67)), (9.375, (43, 50, 55, 59, 62))):
        seg = fk.pad([fk.hz(m) for m in notes], min(3.1, duration - start), 0.16, 0.9)
        put(seg * 0.55, start)
    # beat at 90 BPM, quiet
    beat = 60.0 / 90.0
    steps = int(duration / (beat / 2.0)) + 1
    for k in range(steps):
        tpos = k * beat / 2.0
        if k % 4 == 0:
            put(_kick(rng, 0.55), tpos)
        if k % 4 == 2:
            put(_snare(rng, 0.30), tpos)
        put(_hat(rng, 0.22 if k % 2 == 0 else 0.12), tpos, pan=(-0.25 if k % 2 else 0.25))
    # soft sub bass on each chord
    for start, midi in ((0.0, 33), (3.125, 29), (6.25, 36), (9.375, 31)):
        seg = np.sin(2 * np.pi * fk.hz(midi) * tt[: int(3.0 * SR)]) * 0.10
        put(seg, start, buf=bed)

    # ---------------- SFX bus (no music ducking, but goes under voices) -------
    sfx = np.zeros((n, 2))
    # sneeze build-up riser 4.85 -> 5.42
    rn = int(0.57 * SR)
    rt = np.arange(rn) / SR
    riser = fk._lowpass(rng.standard_normal(rn), 3400.0) * (rt / 0.57) ** 2 * 0.5
    put(riser, 4.85, buf=sfx)
    # record scratch on the sneeze
    put(_scratch(rng) * 0.9, SNEEZE_T - 0.02, buf=sfx)
    # explosion boom
    bn = int(1.1 * SR)
    bt = np.arange(bn) / SR
    bf = 34.0 + 110.0 * np.exp(-bt / 0.09)
    bph = 2 * np.pi * np.cumsum(bf) / SR
    boom = np.sin(bph) * np.exp(-bt / 0.30) * 1.0
    bnoise = fk._lowpass(rng.standard_normal(bn), 1800.0) * np.exp(-bt / 0.16) * 0.8
    put(np.stack([boom + bnoise, boom + np.roll(bnoise, 31)], axis=1), BOOM_T, buf=sfx)
    # gold "ding" as the 9999 appears
    dn = int(1.6 * SR)
    dt_ = np.arange(dn) / SR
    ding = sum(np.sin(2 * np.pi * f * dt_) * a * np.exp(-dt_ / d)
               for f, a, d in ((1046.5, 1.0, 0.45), (1568.0, 0.6, 0.35), (2093.0, 0.4, 0.25), (2637.0, 0.25, 0.18)))
    put(ding * 0.32, BOOM_T + 0.02, pan=0.15, buf=sfx)
    # crowd gasp: filtered noise swell with wavering formant
    gn = int(1.5 * SR)
    gt = np.arange(gn) / SR
    gnz = _fft_filter(rng.standard_normal(gn), lambda f: (f / (f + 380.0)) * (1900.0 / (f + 1900.0)) * 3.0)
    genv = (np.minimum(gt / 0.10, 1.0)) * np.exp(-np.maximum(0.0, gt - 0.18) / 0.55)
    gasp = gnz * genv * (0.85 + 0.15 * np.sin(2 * np.pi * 5.2 * gt)) * 0.55
    put(np.stack([gasp, np.roll(gasp, 53)], axis=1), BOOM_T + 0.10, buf=sfx)
    # sparkle chimes shower 5.85 -> 8.6
    for i in range(16):
        tm = BOOM_T + 0.08 + i * 0.17 + rng.uniform(-0.03, 0.03)
        if tm > 9.0:
            break
        notes = [1046.5, 1174.7, 1318.5, 1568.0, 1760.0, 2093.0, 2349.3, 2637.0]
        f = notes[int(rng.integers(0, len(notes)))]
        cn = int(0.7 * SR)
        ct = np.arange(cn) / SR
        ch = np.sin(2 * np.pi * f * ct) * np.exp(-ct / 0.16) * (0.10 + 0.05 * rng.random())
        put(ch, tm, pan=rng.uniform(-0.6, 0.6), buf=sfx)

    out = bed + sfx * (0.9 + 0.4 * fk._smooth((tt - 5.4) / 0.3))[:, None]
    out = np.tanh(out * 1.2) / 1.2
    fade = fk._smooth(tt / 0.08) * fk._smooth((duration - tt) / 0.25)
    out *= fade[:, None]
    out *= 0.85 / (np.max(np.abs(out)) + 1e-9)

    if verbose:
        rms = float(np.sqrt(np.mean(out ** 2)))
        i0, i1 = int((BOOM_T - 0.2) * SR), int((BOOM_T + 1.0) * SR)
        rms_hit = float(np.sqrt(np.mean(out[i0:i1] ** 2)))
        print(f"[audio] {duration:.1f}s stereo {SR}Hz | peak {np.max(np.abs(out)):.3f} | rms {rms:.4f} | "
              f"rms@boom {rms_hit:.4f} ({20 * np.log10(rms_hit / (rms + 1e-9)):+.1f} dB vs avg)")
    if voices:
        out = sa._mix_voices(out, voices, verbose)
    return out


def write_wav(path, mix):
    sa.write_wav(path, mix)


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "luck-number/out/luck_soundtrack.wav"
    write_wav(out, synthesise())
    print("wrote", out)
