#!/usr/bin/env python3
"""Synthesises the 8-second floating-kingdom score.

Bright, weightless fantasy ambience: warm C-major pads (Cadd9 | Fmaj7 | Am7 | Cadd9),
a sparkling harp arpeggio, high bell chimes, a soft airy riser timed to the
camera tilt-up, and a gentle sub swell for the reveal. All numpy, no samples.
"""
import math
import wave

import numpy as np

SR = 44100
DURATION = 8.0
DETUNE = 0.995
BAR = 2.0
TILT_AT = 2.1


def hz(midi):
    return 440.0 * (2.0 ** ((midi - 69) / 12.0))


def _smooth(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3.0 - 2.0 * x)


def pluck(freq, dur, vel, bright=1.0):
    """Short-decay harp-like pluck."""
    n = int(dur * SR)
    tt = np.arange(n, dtype=np.float64) / SR
    sig = np.zeros(n)
    for k, amp, dec in ((1, 1.0, 0.55), (2, 0.42 * bright, 0.34), (3, 0.20 * bright, 0.22),
                        (4, 0.10 * bright, 0.15), (5, 0.05 * bright, 0.10)):
        f = freq * k
        if f > SR * 0.45:
            continue
        sig += amp * np.exp(-tt / dec) * np.sin(2 * np.pi * f * tt)
    return sig * _smooth(tt / 0.004) * (1.0 - _smooth((tt - dur + 0.08) / 0.08)) * vel


def bell(freq, dur, vel):
    n = int(dur * SR)
    tt = np.arange(n, dtype=np.float64) / SR
    sig = np.zeros(n)
    for det in (-0.0015, 0.0015):
        f = freq * (1.0 + det)
        sig += np.sin(2 * np.pi * f * tt + 0.4 * np.sin(2 * np.pi * f * 3.01 * tt)) * 1.0
        sig += 0.35 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt / 0.4)
    return sig * np.exp(-tt / 0.9) * _smooth(tt / 0.003) * vel * 0.5


def pad(freqs, dur, vel, bright=1.0):
    n = int(dur * SR)
    tt = np.arange(n, dtype=np.float64) / SR
    out = np.zeros((n, 2))
    for ch, dets in ((0, (-0.0050, 0.0012, 0.0030)), (1, (0.0050, -0.0012, -0.0030))):
        acc = np.zeros(n)
        for f in freqs:
            for d in dets:
                ff = f * (1.0 + d) * DETUNE
                acc += np.sin(2 * np.pi * ff * tt)
                acc += 0.30 * bright * np.sin(2 * np.pi * 2 * ff * tt + 1.0 + ch)
                acc += 0.10 * bright * np.sin(2 * np.pi * 3 * ff * tt + 2.1)
        out[:, ch] = acc
    env = _smooth(tt / 0.7) * _smooth((dur - tt) / 0.9)
    trem = 0.88 + 0.12 * np.sin(2 * np.pi * 0.17 * tt)
    return out * (env * trem * vel)[:, None]


def _mix(buf, sig, at, pan=0.0):
    i0 = int(round(at * SR))
    if i0 >= len(buf):
        return
    if sig.ndim == 1:
        gl = 0.5 * (1.0 - pan) + 0.35
        gr = 0.5 * (1.0 + pan) + 0.35
        sig = np.stack([sig * min(gl, 1.0), sig * min(gr, 1.0)], axis=1)
    i1 = min(len(buf), i0 + len(sig))
    buf[i0:i1] += sig[: i1 - i0]


def _reverb_ir(rng, length=2.8, decay=1.15):
    n = int(length * SR)
    tt = np.arange(n) / SR
    env = np.exp(-tt / decay) * (1.0 - np.exp(-tt / 0.012))
    ir = rng.standard_normal((n, 2)) * env[:, None]
    body = np.cumsum(ir, axis=0)
    body /= np.max(np.abs(body)) + 1e-9
    ir = 0.85 * body + 0.15 * ir
    ir /= np.sqrt(np.sum(ir ** 2, axis=0, keepdims=True)) + 1e-9
    return ir


def _convolve(x, h):
    n = len(x) + len(h) - 1
    nfft = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, nfft) * np.fft.rfft(h, nfft), nfft)[: len(x)]


def _fft_filter(x, gain_fn):
    n = len(x)
    f = np.fft.rfftfreq(n, 1.0 / SR)
    g = gain_fn(f)
    if x.ndim == 1:
        return np.fft.irfft(np.fft.rfft(x) * g, n)
    out = np.empty_like(x)
    for c in range(x.shape[1]):
        out[:, c] = np.fft.irfft(np.fft.rfft(x[:, c]) * g, n)
    return out


def synthesise(duration=DURATION, verbose=True):
    rng = np.random.default_rng(8808)
    n = int(round(duration * SR))
    tt = np.arange(n) / SR
    dry = np.zeros((n, 2))

    # --- pads: Cadd9 | Fmaj7 | Am7 | Cadd9 ——————————————————————————————
    chords = [
        (0.0, (48, 55, 62, 64, 67, 76), 0.20),
        (1.0 * BAR, (41, 48, 55, 57, 64, 69), 0.22),
        (2.0 * BAR, (45, 52, 55, 60, 64, 72), 0.22),
        (3.0 * BAR, (48, 55, 62, 64, 67, 72, 76), 0.25),
    ]
    for start, notes, vel in chords:
        seg = pad([hz(m) * DETUNE for m in notes], min(BAR + 0.9, duration - start), vel, 1.2)
        _mix(dry, seg, start)

    # --- sparkling harp arpeggio on a C pentatonic scale ——————————————————
    scale = [72, 74, 76, 79, 81, 84, 86, 88, 91]
    t = 0.28
    step = 0.155
    idx = 0
    while t < duration - 0.7:
        note = scale[int(rng.integers(0, 4)) + (3 if (idx // 4) % 2 else 0)]
        vel = 0.085 + 0.05 * rng.random()
        _mix(dry, pluck(hz(note) * DETUNE, 1.5, vel, 1.2), t, pan=(-0.45 if idx % 2 else 0.45))
        if idx % 8 == 3:
            _mix(dry, pluck(hz(note - 12) * DETUNE, 2.2, vel * 0.8, 1.0), t + 0.02, pan=0.0)
        t += step
        idx += 1

    # --- high bell chimes ——————————————————————————————————————————————
    for i, tm in enumerate((1.15, 1.95, 2.75, 3.55, 4.35, 5.15, 5.95, 6.75)):
        note = int(rng.choice([84, 88, 91, 93, 96, 98]))
        _mix(dry, bell(hz(note) * DETUNE, 2.4, 0.12 + 0.05 * rng.random()),
             tm, pan=(-0.5 if i % 2 else 0.5))

    # --- airy riser timed to the camera tilt-up + soft wind bed ——————————
    riser = _smooth((tt - 0.55) / (TILT_AT - 0.55)) ** 1.8
    riser *= np.where(tt >= TILT_AT, np.exp(-(tt - TILT_AT) / 1.5), 1.0)
    noise = rng.standard_normal(n)
    air = _fft_filter(noise, lambda f: (f / (f + 500.0)) * (4200.0 / (f + 4200.0)) * 3.0)
    wet_air = air * (riser * 0.16 + 0.035)
    dry[:, 0] += wet_air
    dry[:, 1] += np.roll(wet_air, 53) * 0.94
    shimmer = _fft_filter(rng.standard_normal(n), lambda f: (f / (f + 4500.0)) ** 2 * 6.0)
    shimmer *= (0.55 + 0.45 * np.sin(2 * np.pi * 0.9 * tt)) * (0.30 + 0.70 * riser) * 0.05
    dry[:, 0] += shimmer
    dry[:, 1] += np.roll(shimmer, 97)

    # --- gentle sub swell for the reveal ——————————————————————————————
    sub_env = _smooth((tt - 0.9) / 2.6) * (1.0 - 0.55 * _smooth((tt - 6.4) / 1.6))
    sub = np.sin(2 * np.pi * hz(36) * DETUNE * tt) * sub_env * 0.15
    dry += sub[:, None]

    # --- reverb + master ————————————————————————————————————————————————
    ir = _reverb_ir(rng)
    wet = np.stack([_convolve(dry[:, c], ir[:, c]) for c in range(2)], axis=1)
    mix = 0.52 * dry + 0.58 * wet
    mix = _fft_filter(mix, lambda f: 1.0 / np.sqrt(1.0 + (f / 10500.0) ** 4))
    mix = np.tanh(mix * 1.2) / 1.2
    fade = _smooth(tt / 0.3) * _smooth((duration - tt) / 0.8)
    mix *= fade[:, None]
    mix *= 0.88 / (np.max(np.abs(mix)) + 1e-9)

    if verbose:
        rms = float(np.sqrt(np.mean(mix ** 2)))
        i0, i1 = int(2.6 * SR), int(4.0 * SR)
        rms_reveal = float(np.sqrt(np.mean(mix[i0:i1] ** 2)))
        print(f"[audio] {duration:.1f}s stereo {SR}Hz | peak {np.max(np.abs(mix)):.3f} | "
              f"rms {rms:.4f} | rms@reveal {rms_reveal:.4f} ({20 * math.log10(rms_reveal / (rms + 1e-9)):+.1f} dB vs avg)")
    return mix


def write_wav(path, mix):
    pcm = (np.clip(mix, -1.0, 1.0) * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


if __name__ == "__main__":
    import sys

    out = sys.argv[1] if len(sys.argv) > 1 else "floating-kingdom/out/soundtrack.wav"
    write_wav(out, synthesise())
    print("wrote", out)
