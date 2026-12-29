#!/usr/bin/env python3
"""Synthesises the ambient score for the hopecore short.

Slowed-and-reverbed piano and warm synth pads in D major, 66.7 BPM (3.6 s per bar),
building from a quiet arpeggio to a full swell that peaks at 0:10 and resolves at 0:18.
Everything is generated with numpy; no samples or external assets.
"""
import math
import wave

import numpy as np

SR = 44100
DURATION = 18.0
DETUNE = 0.985  # ~-26 cents: the "slowed" feel without changing tempo
BAR = 3.6
PEAK_AT = 10.0


def hz(midi):
    return 440.0 * (2.0 ** ((midi - 69) / 12.0))


def _smooth(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3.0 - 2.0 * x)


def piano(freq, dur, vel):
    """Soft felt piano: inharmonic partials, long decay, slow attack."""
    n = int((dur + 0.6) * SR)
    tt = np.arange(n, dtype=np.float64) / SR
    sig = np.zeros(n)
    for k, amp, dec in ((1, 1.0, 1.9), (2, 0.40, 1.1), (3, 0.15, 0.65), (4, 0.06, 0.42), (5, 0.025, 0.3)):
        f = freq * k * (1.0 + 0.00035 * k * k)
        if f > SR * 0.45:
            continue
        sig += amp * np.exp(-tt / dec) * np.sin(2 * np.pi * f * tt + 0.25 * np.sin(2 * np.pi * f * 0.5 * tt))
    att = _smooth(tt / 0.008)
    rel = 1.0 - _smooth((tt - dur) / 0.6)
    return sig * att * rel * vel


def pad(freqs, dur, vel, bright=1.0):
    """Warm detuned pad, decorrelated left/right for width."""
    n = int(dur * SR)
    tt = np.arange(n, dtype=np.float64) / SR
    out = np.zeros((n, 2))
    for ch, dets in ((0, (-0.0052, 0.0011, 0.0028)), (1, (0.0052, -0.0011, -0.0028))):
        acc = np.zeros(n)
        for f in freqs:
            for d in dets:
                ff = f * (1.0 + d) * DETUNE
                acc += np.sin(2 * np.pi * ff * tt)
                acc += 0.32 * bright * np.sin(2 * np.pi * 2 * ff * tt + 1.1 + ch)
                acc += 0.10 * bright * np.sin(2 * np.pi * 3 * ff * tt + 2.0)
        out[:, ch] = acc
    env = _smooth(tt / 1.25) * _smooth((dur - tt) / 1.5)
    trem = 0.86 + 0.14 * np.sin(2 * np.pi * 0.11 * tt)
    return out * (env * trem * vel)[:, None]


def _mix(buf, sig, at):
    i0 = int(round(at * SR))
    if i0 >= len(buf):
        return
    if sig.ndim == 1:
        sig = np.stack([sig, sig], axis=1)
    i1 = min(len(buf), i0 + len(sig))
    buf[i0:i1] += sig[: i1 - i0]


def _reverb_ir(rng, length=3.4, decay=1.45):
    n = int(length * SR)
    tt = np.arange(n) / SR
    env = np.exp(-tt / decay) * (1.0 - np.exp(-tt / 0.015))
    ir = rng.standard_normal((n, 2)) * env[:, None]
    # darken the tail: mix a cumsum-integrated copy with a little raw noise
    body = np.cumsum(ir, axis=0)
    body /= np.max(np.abs(body)) + 1e-9
    ir = 0.86 * body + 0.14 * ir
    ir /= np.sqrt(np.sum(ir ** 2, axis=0, keepdims=True)) + 1e-9
    return ir


def _convolve(x, h):
    n = len(x) + len(h) - 1
    nfft = 1 << (n - 1).bit_length()
    y = np.fft.irfft(np.fft.rfft(x, nfft) * np.fft.rfft(h, nfft), nfft)
    return y[: len(x)]


def _lowpass(x, cutoff=9000.0):
    n = len(x)
    f = np.fft.rfftfreq(n, 1.0 / SR)
    gain = 1.0 / np.sqrt(1.0 + (f / cutoff) ** 4)
    if x.ndim == 1:
        return np.fft.irfft(np.fft.rfft(x) * gain, n)
    out = np.empty_like(x)
    for c in range(x.shape[1]):
        out[:, c] = np.fft.irfft(np.fft.rfft(x[:, c]) * gain, n)
    return out


def synthesise(duration=DURATION, verbose=True):
    rng = np.random.default_rng(707)
    n = int(round(duration * SR))
    tt = np.arange(n) / SR
    dry = np.zeros((n, 2))

    # --- pads: Dmaj7 | Bm7 | Gmaj7 | A(add9) | D(add9) -------------------------
    chords = [
        (0.0 * BAR, (50, 57, 62, 66, 73), 0.20),
        (1.0 * BAR, (47, 54, 57, 62, 69), 0.22),
        (2.0 * BAR, (43, 55, 59, 62, 66), 0.25),
        (3.0 * BAR, (45, 52, 57, 61, 64, 71), 0.32),
        (4.0 * BAR, (50, 57, 62, 66, 69, 76), 0.30),
    ]
    for start, notes, vel in chords:
        bright = 1.0 if start < 2.0 * BAR else 1.35
        seg = pad([hz(m) * DETUNE for m in notes], min(BAR + 1.3, duration - start), vel, bright)
        seg[:, 0] *= 0.9 + 0.1 * (start < 3 * BAR)
        _mix(dry, seg, start)

    # --- sub bass, swelling through the 0:10 peak -----------------------------
    sub_env = _smooth((tt - 7.6) / 2.2) * (0.35 + 0.65 * np.exp(-np.maximum(0.0, tt - PEAK_AT) / 3.2))
    sub = np.sin(2 * np.pi * hz(38) * DETUNE * tt) * sub_env * 0.17
    dry += sub[:, None]

    # --- piano: quiet arpeggio -> lift -> 0:10 peak -> resolve -----------------
    melody = [
        (0.45, 74, 0.50), (1.25, 69, 0.42), (2.05, 73, 0.48), (2.95, 66, 0.40),
        (3.70, 71, 0.50), (4.55, 69, 0.42), (5.40, 66, 0.44), (6.20, 62, 0.38),
        (7.25, 71, 0.52), (8.15, 74, 0.56), (8.95, 78, 0.64), (9.70, 81, 0.74),
        (10.02, 74, 0.86), (10.05, 78, 0.80), (10.10, 69, 0.78), (10.15, 62, 0.72),
        (10.95, 76, 0.62), (11.80, 73, 0.56), (12.70, 69, 0.50), (13.50, 71, 0.50),
        (14.40, 74, 0.58), (15.20, 69, 0.44), (16.00, 66, 0.38), (16.90, 62, 0.32),
    ]
    for start, midi, vel in melody:
        if start >= duration:
            continue
        _mix(dry, piano(hz(midi) * DETUNE, 3.2, vel * 0.30), start)

    # low octave roots on each bar
    for start, _notes, vel in chords:
        root = _notes[0] - 12
        _mix(dry, piano(hz(root) * DETUNE, 3.6, 0.22 + vel * 0.5), start)

    # --- 0:10 swell: airy riser + soft cymbal-like noise wash -----------------
    riser_env = np.where(tt < PEAK_AT, _smooth((tt - (PEAK_AT - 2.1)) / 2.1) ** 2.2, 0.0)
    riser_env *= np.where(tt >= PEAK_AT, np.exp(-(tt - PEAK_AT) / 0.45), 1.0)
    noise = rng.standard_normal(n)
    noise = _lowpass(noise, 5200.0)
    noise = noise - _lowpass(noise, 900.0)  # band-ish air
    wash = noise * riser_env * 0.16
    dry[:, 0] += wash
    dry[:, 1] += np.roll(wash, 37) * 0.94

    boom_env = _smooth((tt - (PEAK_AT - 0.06)) / 0.05) * np.exp(-np.maximum(0.0, tt - PEAK_AT) / 1.1)
    boom = np.sin(2 * np.pi * hz(38) * DETUNE * 2 * tt) * boom_env * 0.22
    dry += boom[:, None]

    # soft air bed under the whole piece
    bed = _lowpass(rng.standard_normal(n), 1800.0) * (0.4 + 0.6 * sub_env) * 0.028
    dry[:, 0] += bed
    dry[:, 1] += np.roll(bed, 211)

    # --- reverb + "reverbed" master ------------------------------------------
    ir = _reverb_ir(rng)
    wet = np.stack([_convolve(dry[:, c], ir[:, c]) for c in range(2)], axis=1)
    mix = 0.45 * dry + 0.62 * wet
    mix = _lowpass(mix, 8200.0)
    mix = np.tanh(mix * 1.25) / 1.25

    fade = _smooth(tt / 0.45) * _smooth((duration - tt) / 1.4)
    mix *= fade[:, None]
    peak = np.max(np.abs(mix)) + 1e-9
    mix *= 0.90 / peak

    if verbose:
        rms = float(np.sqrt(np.mean(mix ** 2)))
        # loudness proxy around the peak point
        i0, i1 = int((PEAK_AT - 1.0) * SR), int((PEAK_AT + 1.0) * SR)
        rms_peak = float(np.sqrt(np.mean(mix[i0:i1] ** 2)))
        print(f"[audio] {duration:.1f}s stereo {SR}Hz | peak {np.max(np.abs(mix)):.3f} | "
              f"rms {rms:.4f} | rms@0:10 {rms_peak:.4f} ({20 * math.log10(rms_peak / (rms + 1e-9)):+.1f} dB vs avg)")
    return mix


def write_wav(path, mix):
    pcm = np.clip(mix, -1.0, 1.0)
    pcm = (pcm * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


if __name__ == "__main__":
    import sys

    out = sys.argv[1] if len(sys.argv) > 1 else "hopecore/out/soundtrack.wav"
    write_wav(out, synthesise())
    print("wrote", out)
