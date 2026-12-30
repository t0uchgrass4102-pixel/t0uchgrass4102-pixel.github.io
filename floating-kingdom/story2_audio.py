#!/usr/bin/env python3
"""Score + sound effects for "Star Catcher" (34 s).

Reuses the synth primitives in audio.py and the effects in story_audio.py:
 0-9   wonder: Dmaj7 | Bm7 | Gmaj7 pads, music-box plucks, a falling-star chirp
 9-15  sad: Bm7 | G | Em7, sparse descending notes
 15-21 hope: G | A | Bm rising pads and harp arpeggio, wind
 21-27 bloom: Bm | G | A | D swell, bell cascade, boom, shimmer
 27-34 warm resolve: D | A | Bm | G | D with music box and bells
"""
import numpy as np

import audio as fk
import story_audio as sa

SR = fk.SR
DURATION = 34.0


def _sfx(dry, rng):
    sa._chirp(dry, rng, 0.05, 0.95, 1500.0, 380.0, 0.16)          # star falling
    sa._whoosh(dry, rng, 0.05, 1.1, 0.26, 0.75, 3000.0)
    sa._clank(dry, rng, 0.93, 0.30, 1560.0, 0.0)                  # tiny catch chime
    for i, tm in enumerate((1.6, 2.9, 4.2, 5.6, 7.1, 8.3)):
        sa._clank(dry, rng, tm, 0.10, 2100.0 + 260.0 * (i % 3), pan=(-0.4 if i % 2 else 0.4))
    sa._chirp(dry, rng, 10.6, 1.6, 620.0, 300.0, 0.10)             # star dimming
    sa._chirp(dry, rng, 13.2, 1.4, 520.0, 260.0, 0.08)
    sa._whoosh(dry, rng, 15.2, 3.4, 0.24, 0.8, 1600.0)             # climb wind
    sa._whoosh(dry, rng, 18.6, 2.4, 0.20, 0.6, 2200.0)
    sa._boom(dry, rng, 23.45, 1.6, 0.70, 110.0, 38.0)              # bloom hit
    sa._whoosh(dry, rng, 23.3, 2.2, 0.34, 0.3, 4200.0)
    for i, tm in enumerate((23.6, 23.85, 24.1, 24.4, 24.75, 25.1, 25.5, 25.9)):
        sa._clank(dry, rng, tm, 0.10, 1700.0 + 220.0 * i, pan=(-0.5 if i % 2 else 0.5))
    for tm in (27.1, 29.0, 31.2):
        sa._clank(dry, rng, tm, 0.06, 2400.0, pan=0.3)


def synthesise(duration=DURATION, verbose=True, voices=None):
    rng = np.random.default_rng(5151)
    n = int(round(duration * SR))
    tt = np.arange(n) / SR
    dry = np.zeros((n, 2))
    hz = fk.hz

    def mix(sig, at, pan=0.0):
        fk._mix(dry, sig, at, pan)

    # 0-9 wonder
    for start, notes, vel in ((0.0, (50, 57, 62, 66, 73), 0.18), (2.4, (47, 54, 57, 62, 69), 0.18),
                              (4.8, (43, 55, 59, 62, 66), 0.19), (7.2, (50, 57, 62, 66, 69), 0.19)):
        mix(fk.pad([hz(m) for m in notes], 2.9, vel, 1.15), start)
    box = [86, 81, 78, 74, 81, 86, 90, 86, 81, 78, 73, 78]
    for i, tm in enumerate(np.arange(0.55, 9.0, 0.72)):
        mix(fk.pluck(hz(box[i % len(box)]), 1.8, 0.085 + 0.03 * rng.random(), 1.0), float(tm),
            pan=(-0.45 if i % 2 else 0.45))
    # 9-15 sad
    for start, notes, vel in ((9.0, (47, 54, 57, 62, 66), 0.20), (11.0, (43, 50, 55, 59, 62), 0.20),
                              (13.0, (40, 47, 52, 55, 59), 0.20)):
        mix(fk.pad([hz(m) for m in notes], 2.4, vel, 0.85), start)
    for i, tm in enumerate((9.5, 10.7, 11.9, 13.1, 14.2)):
        mix(fk.pluck(hz(78 - i * 2), 2.0, 0.075, 0.9), tm, pan=0.2)
    # 15-21 hope
    for start, notes, vel in ((15.0, (43, 50, 55, 59, 62), 0.21), (16.6, (45, 52, 57, 61, 64), 0.22),
                              (18.2, (47, 54, 57, 62, 66), 0.23), (19.6, (45, 52, 57, 64), 0.25)):
        mix(fk.pad([hz(m) for m in notes], 1.9, vel, 1.0), start)
    t, idx = 15.1, 0
    while t < 21.0:
        note = [74, 76, 78, 81, 83, 86, 88, 90][int(rng.integers(0, 4)) + (2 if (idx // 4) % 2 else 0)]
        mix(fk.pluck(hz(note), 1.0, 0.075 + 0.04 * rng.random(), 1.2), t, pan=(-0.45 if idx % 2 else 0.45))
        t += 0.16
        idx += 1
    # 21-27 bloom
    for start, notes, vel in ((21.0, (47, 54, 59, 62, 66), 0.24), (22.4, (43, 50, 55, 59, 67), 0.25),
                              (23.8, (45, 52, 57, 61, 64, 69), 0.27), (25.4, (50, 57, 62, 66, 69, 74), 0.26)):
        mix(fk.pad([hz(m) for m in notes], 2.2, vel, 1.35), start)
    for i, tm in enumerate(np.arange(23.55, 26.6, 0.17)):
        note = [69, 74, 78, 81, 86, 90, 93, 98][min(i, 7)]
        mix(fk.pluck(hz(note), 1.4, 0.10 + 0.03 * rng.random(), 1.4), float(tm), pan=(-0.5 if i % 2 else 0.5))
    for i, tm in enumerate((23.5, 24.1, 24.7, 25.3, 25.9, 26.5)):
        mix(fk.bell(hz([86, 90, 93, 98, 95, 90][i]), 2.4, 0.14 + 0.03 * rng.random()), tm, pan=(-0.4 if i % 2 else 0.4))
    # 27-34 warm resolve
    for start, notes, vel in ((27.0, (50, 57, 62, 66, 69, 74), 0.23), (28.6, (49, 57, 61, 64, 69), 0.22),
                              (30.2, (47, 54, 59, 62, 66), 0.22), (31.8, (43, 50, 55, 59, 62), 0.21),
                              (33.0, (50, 57, 62, 66, 74), 0.20)):
        mix(fk.pad([hz(m) for m in notes], min(2.3, duration - start), vel, 1.15), start)
    melody = [86, 81, 78, 81, 86, 90, 86, 81, 78, 74, 78, 81, 86, 90, 86, 78]
    for i, tm in enumerate(np.arange(27.4, 33.4, 0.42)):
        mix(fk.pluck(hz(melody[i % len(melody)]), 1.7, 0.10 + 0.025 * rng.random(), 1.15), float(tm),
            pan=(-0.35 if i % 2 else 0.35))
    for i, tm in enumerate((27.6, 29.2, 30.8, 32.4, 33.4)):
        mix(fk.bell(hz([86, 90, 93, 90, 98][i]), 2.2, 0.10), tm, pan=(-0.4 if i % 2 else 0.4))

    sub_env = fk._smooth((tt - 0.2) / 1.5) * (0.65 + 0.35 * fk._smooth((tt - 22.6) / 1.4)) * (1.0 - 0.5 * fk._smooth((tt - 32.6) / 1.4))
    dry += (np.sin(2 * np.pi * hz(38) * tt) * sub_env * 0.15)[:, None]

    _sfx(dry, rng)

    ir = fk._reverb_ir(rng, 3.0, 1.25)
    wet = np.stack([fk._convolve(dry[:, c], ir[:, c]) for c in range(2)], axis=1)
    out = 0.54 * dry + 0.52 * wet
    out = fk._fft_filter(out, lambda f: 1.0 / np.sqrt(1.0 + (f / 10500.0) ** 4))
    out = np.tanh(out * 1.15) / 1.15
    fade = fk._smooth(tt / 0.25) * fk._smooth((duration - tt) / 0.45)
    out *= fade[:, None]
    out *= 0.88 / (np.max(np.abs(out)) + 1e-9)

    if verbose:
        rms = float(np.sqrt(np.mean(out ** 2)))
        i0, i1 = int(23.4 * SR), int(25.4 * SR)
        rms_hit = float(np.sqrt(np.mean(out[i0:i1] ** 2)))
        print(f"[audio] {duration:.1f}s stereo {SR}Hz | peak {np.max(np.abs(out)):.3f} | rms {rms:.4f} | "
              f"rms@bloom {rms_hit:.4f} ({20 * np.log10(rms_hit / (rms + 1e-9)):+.1f} dB vs avg)")
    if voices:
        out = sa._mix_voices(out, voices, verbose)
    return out


def write_wav(path, mix):
    sa.write_wav(path, mix)


if __name__ == "__main__":
    import sys

    out = sys.argv[1] if len(sys.argv) > 1 else "floating-kingdom/out/star_catcher_soundtrack.wav"
    write_wav(out, synthesise())
    print("wrote", out)
