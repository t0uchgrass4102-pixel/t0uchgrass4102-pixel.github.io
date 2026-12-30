#!/usr/bin/env python3
"""Score + narration mix for "In This World (Part 2)" (25.6 s).

Warm D-major piano and pads that follow the six scenes and swell into the
closing line ("maybe we really are going to make it in this world"), plus soft
air and a sub lift. Narration clips (edge-tts, one calm voice) are mixed under
the music with ducking via story_audio._mix_voices.
"""
import importlib.util
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT / "hopecore"))
sys.path.insert(0, str(ROOT / "floating-kingdom"))
_sp = importlib.util.spec_from_file_location("hc_audio", ROOT / "hopecore" / "audio.py")
fk = importlib.util.module_from_spec(_sp)
_sp.loader.exec_module(fk)
import story_audio as sa  # _mix_voices / _read_wav  # noqa: E402

SR = fk.SR
DURATION = 25.6


def synthesise(duration=DURATION, verbose=True, voices=None):
    rng = np.random.default_rng(9009)
    n = int(round(duration * SR))
    tt = np.arange(n) / SR
    dry = np.zeros((n, 2))
    hz = fk.hz

    def mix(sig, at, pan=0.0):
        if sig.ndim == 1 and abs(pan) > 1e-3:
            gl = min(1.0, 0.5 * (1.0 - pan) + 0.35)
            gr = min(1.0, 0.5 * (1.0 + pan) + 0.35)
            sig = np.stack([sig * gl, sig * gr], axis=1)
        fk._mix(dry, sig, at)

    # pads following the scene table: D | Bm7 | Gmaj7 | A | Bm | G | D(add9)
    chords = [
        (0.0, (50, 57, 62, 66, 73), 0.20),
        (5.0, (47, 54, 57, 62, 69), 0.20),
        (8.4, (43, 55, 59, 62, 66), 0.21),
        (11.8, (45, 52, 57, 61, 64, 71), 0.22),
        (15.2, (47, 54, 57, 62, 66), 0.23),
        (18.6, (43, 55, 59, 62, 67), 0.23),
        (21.8, (50, 57, 62, 66, 69, 74), 0.27),
    ]
    for i, (start, notes, vel) in enumerate(chords):
        dur = min((chords[i + 1][0] - start if i + 1 < len(chords) else duration - start) + 1.6, duration - start)
        mix(fk.pad([hz(m) for m in notes], dur, vel, 1.2 if i >= 4 else 1.0), start)
        mix(fk.piano(hz(notes[0] - 12), 3.4, 0.16 + vel * 0.35), start)

    # soft piano phrases on the scene beats
    melody = [
        (0.5, 74, 0.45), (1.4, 69, 0.38), (2.3, 78, 0.42), (3.2, 74, 0.38),
        (5.3, 71, 0.42), (6.2, 69, 0.38), (7.1, 66, 0.36),
        (8.7, 74, 0.44), (9.6, 71, 0.40), (10.5, 78, 0.46),
        (12.1, 73, 0.42), (13.0, 69, 0.40), (13.9, 76, 0.46),
        (15.5, 71, 0.44), (16.4, 74, 0.46), (17.3, 78, 0.50),
        (18.9, 79, 0.48), (19.8, 74, 0.44), (20.7, 71, 0.44),
        (22.0, 74, 0.74), (22.35, 78, 0.66), (22.7, 81, 0.62), (23.4, 86, 0.56),
        (24.1, 78, 0.44), (24.9, 74, 0.36),
    ]
    for start, midi, vel in melody:
        if start < duration - 0.2:
            mix(fk.piano(hz(midi), 3.0, vel * 0.30), start, pan=(-0.25 if midi % 2 else 0.25))

    # air + sub swell into the closing line
    air = fk._lowpass(rng.standard_normal(n), 2400.0)
    swell = fk._smooth((tt - 19.6) / 2.6) * np.exp(-np.maximum(0.0, tt - 23.2) / 1.8) * 0.10 + 0.028
    dry[:, 0] += air * swell
    dry[:, 1] += np.roll(air, 173) * swell * 0.94
    sub_env = fk._smooth((tt - 20.6) / 2.2) * (1.0 - 0.55 * fk._smooth((tt - 24.4) / 1.2))
    dry += (np.sin(2 * np.pi * hz(38) * tt) * sub_env * 0.15)[:, None]

    ir = fk._reverb_ir(rng, 3.2, 1.4)
    wet = np.stack([fk._convolve(dry[:, c], ir[:, c]) for c in range(2)], axis=1)
    out = 0.46 * dry + 0.58 * wet
    out = fk._lowpass(out, 9200.0)
    out = np.tanh(out * 1.22) / 1.22
    fade = fk._smooth(tt / 0.3) * fk._smooth((duration - tt) / 0.7)
    out *= fade[:, None]
    out *= 0.88 / (np.max(np.abs(out)) + 1e-9)

    if verbose:
        rms = float(np.sqrt(np.mean(out ** 2)))
        i0, i1 = int(22.0 * SR), int(24.4 * SR)
        rms_close = float(np.sqrt(np.mean(out[i0:i1] ** 2)))
        print(f"[audio] {duration:.1f}s stereo {SR}Hz | peak {np.max(np.abs(out)):.3f} | rms {rms:.4f} | "
              f"rms@closing {rms_close:.4f} ({20 * np.log10(rms_close / (rms + 1e-9)):+.1f} dB vs avg)")
    if voices:
        out = sa._mix_voices(out, voices, verbose)
    return out


def write_wav(path, mix):
    sa.write_wav(path, mix)


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "in-this-world/out/itw2_soundtrack.wav"
    write_wav(out, synthesise())
    print("wrote", out)
