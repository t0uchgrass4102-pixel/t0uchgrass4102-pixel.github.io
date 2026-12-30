#!/usr/bin/env python3
"""Generates spoken voice lines for the Iron Boots story.

Uses edge-tts (keyless Microsoft neural voices, installed in the workflow) and
gives every character their own voice:

    NARRATOR  en-US-ChristopherNeural  deep, calm storyteller
    LEO       en-US-BrianNeural        brighter, raised pitch, teenage boy feel
    MAYA      en-US-EmmaNeural         bright, raised pitch, urgent girl
    WARDEN    en-US-GuyNeural          very low pitch, slowed, villain

Each line is synthesised, measured against its time slot, and re-synthesised at
a faster rate until it fits (up to +95%). Output: 16-bit 44.1 kHz stereo WAVs
plus manifest.json. If the service is unreachable the script exits 0 with an
empty manifest so the video still renders (music + captions only).
"""
import argparse
import json
import shutil
import subprocess
import sys
import wave
from pathlib import Path

SR = 44100
VOICE_CFG = {
    "NARRATOR": ("en-US-ChristopherNeural", -4, -6),
    "LEO": ("en-US-BrianNeural", 26, 6),
    "MAYA": ("en-US-EmmaNeural", 32, 6),
    "WARDEN": ("en-US-GuyNeural", -32, -12),
}
FALLBACK = {
    "NARRATOR": "en-US-GuyNeural",
    "LEO": "en-US-BrianNeural",
    "MAYA": "en-US-AriaNeural",
    "WARDEN": "en-US-ChristopherNeural",
}
LINES = [
    ("v1", "NARRATOR", 0.30, 4.85,
     "In this world, there is no gravity, and if you take off your iron boots, you float away forever."),
    ("v2", "NARRATOR", 5.25, 10.80,
     "Everyone learns to float-walk by age ten... except Leo, who is cursed to stay stuck to the ground."),
    ("v3", "MAYA", 11.15, 14.20,
     "Leo, don't go near the island edge! The Warden is hunting unchained floaters today!"),
    ("v4", "LEO", 14.35, 16.95,
     "I'm not scared of him, Maya. Nothing can pull me off the ground anyway."),
    ("v5", "NARRATOR", 17.20, 20.10,
     "Until the Warden attacked the island, and shattered everyone's iron anchors."),
    ("v6", "WARDEN", 20.30, 23.70,
     "Rise into the void, little islanders!"),
    ("v7", "MAYA", 24.20, 27.15,
     "Leo, help! My boots broke! I'm drifting past the cloud layer!"),
    ("v8", "LEO", 27.40, 30.70,
     "Hold on! I've got you!"),
    ("v9", "NARRATOR", 31.25, 39.10,
     "Leo realized he wasn't cursed at all. He was the only person strong enough to pull his whole world back down."),
]


def _edge(voice, rate, pitch, text, mp3):
    exe = shutil.which("edge-tts")
    base = [exe] if exe else [sys.executable, "-m", "edge_tts"]
    cmd = base + ["--voice", voice, "--rate=%+d%%" % rate, "--pitch=%+dHz" % pitch,
                  "--text", text, "--write-media", str(mp3)]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    except Exception as exc:
        print(f"[voices] edge-tts error: {exc}")
        return False
    if r.returncode != 0 or not mp3.exists() or mp3.stat().st_size < 2000:
        err = (r.stderr or r.stdout or "").strip().splitlines()
        print(f"[voices] edge-tts failed for {voice} rate={rate:+d}%: {err[-1] if err else 'no output'}")
        return False
    return True


def _to_wav(mp3, wav):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(mp3),
                    "-ar", str(SR), "-ac", "2", str(wav)], check=True)


def _dur(wav):
    with wave.open(str(wav), "rb") as w:
        return w.getnframes() / float(w.getframerate())


def synth_line(out_dir, lid, speaker, t0, t1, text):
    voice, pitch, rate = VOICE_CFG[speaker]
    mp3 = out_dir / f"{lid}.mp3"
    wav = out_dir / f"{lid}.wav"
    slot = max(0.4, t1 - t0)
    for _attempt in range(4):
        if not _edge(voice, rate, pitch, text, mp3):
            fb = FALLBACK.get(speaker)
            if fb and fb != voice and _edge(fb, rate, pitch, text, mp3):
                voice = fb
            else:
                return None
        _to_wav(mp3, wav)
        dur = _dur(wav)
        if dur <= slot + 0.06 or rate >= 95:
            break
        bump = int(round((dur / slot - 1.0) * 100))
        rate = min(95, rate + max(10, bump))
    try:
        mp3.unlink()
    except OSError:
        pass
    return wav


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(Path(__file__).resolve().parent / "out" / "voices"))
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    manifest = []
    for lid, speaker, t0, t1, text in LINES:
        wav = synth_line(out, lid, speaker, t0, t1, text)
        if wav is None:
            print(f"[voices] FAILED {lid} ({speaker})")
            continue
        dur = _dur(wav)
        manifest.append(dict(id=lid, speaker=speaker, t0=t0, t1=t1, file=wav.name, dur=round(dur, 2)))
        print(f"[voices] {lid} {speaker:8s} {dur:.2f}s / slot {t1 - t0:.2f}s -> {wav.name}")
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1), encoding="utf-8")
    print(f"[voices] {len(manifest)}/{len(LINES)} lines ready -> {out / 'manifest.json'}")


if __name__ == "__main__":
    main()
