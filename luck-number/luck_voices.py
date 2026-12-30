#!/usr/bin/env python3
"""Narrator voice for "Luck Number" via edge-tts (keyless neural voices).

Fast-paced storyteller (en-US-BrianNeural, sped up slightly, as the viral short
story channels use), one clip per beat, auto-fitted to its slot.
"""
import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "floating-kingdom"))
import story_voices as sv  # noqa: E402

VOICE_CFG = {"NARRATOR": ("en-US-BrianNeural", 0, 8)}
FALLBACK = {"NARRATOR": "en-US-AndrewNeural"}
LINES = [
    ("v1", "NARRATOR", 0.05, 2.55,
     "In this world, everyone is born with a luck number floating over their head."),
    ("v2", "NARRATOR", 2.70, 4.05, "Most kids at my school have a hundred,"),
    ("v3", "NARRATOR", 4.15, 5.60, "while I was stuck at a big fat zero."),
    ("v4", "NARRATOR", 5.90, 7.65, "Everyone laughed at me, until one day I sneezed,"),
    ("v5", "NARRATOR", 7.95, 10.90,
     "and my luck glitched to nine thousand, nine hundred, and ninety-nine."),
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(HERE / "out" / "voices"))
    args = ap.parse_args()
    sv.VOICE_CFG = VOICE_CFG
    sv.FALLBACK = FALLBACK
    sv.LINES = LINES
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.wav"):
        old.unlink()
    manifest = []
    for lid, speaker, t0, t1, text in LINES:
        wav = sv.synth_line(out, lid, speaker, t0, t1, text)
        if wav is None:
            print(f"[voices] FAILED {lid}")
            continue
        dur = sv._dur(wav)
        manifest.append(dict(id=lid, speaker=speaker, t0=t0, t1=t1, file=wav.name, dur=round(dur, 2)))
        print(f"[voices] {lid} {speaker:8s} {dur:.2f}s / slot {t1 - t0:.2f}s -> {wav.name}")
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1), encoding="utf-8")
    print(f"[voices] {len(manifest)}/{len(LINES)} lines ready")


if __name__ == "__main__":
    main()
