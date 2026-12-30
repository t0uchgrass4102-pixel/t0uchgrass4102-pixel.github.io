#!/usr/bin/env python3
"""Narrator voice lines for "Star Catcher" via edge-tts (keyless neural voices).

One warm storyteller voice narrates every beat; each line is auto-fitted to its
time slot. Exits 0 with an empty manifest if the service is unreachable.
"""
import argparse
import json
import shutil
import subprocess
import sys

sys.path.insert(0, str(__import__("pathlib").Path(__file__).resolve().parent))
import story_voices as sv  # noqa: E402

VOICE_CFG = {"NARRATOR": ("en-US-AndrewNeural", -2, -4)}
FALLBACK = {"NARRATOR": "en-US-ChristopherNeural"}
LINES = [
    ("n1", "NARRATOR", 0.35, 2.35, "Every night, a star falls out of the sky."),
    ("n1b", "NARRATOR", 2.60, 5.20, "And nobody has ever caught one."),
    ("n2", "NARRATOR", 6.20, 8.80, "Until tonight."),
    ("n3", "NARRATOR", 9.30, 11.80, "But a star isn't meant to live in your hands."),
    ("n4", "NARRATOR", 12.10, 14.70, "It missed the sky."),
    ("n5", "NARRATOR", 15.30, 18.20, "So he climbed to the highest island in the world,"),
    ("n6", "NARRATOR", 18.55, 20.80, "and opened his hands."),
    ("n7", "NARRATOR", 21.30, 23.30, "It didn't fall again."),
    ("n8", "NARRATOR", 24.00, 26.40, "It bloomed."),
    ("n9", "NARRATOR", 27.40, 30.20, "Now every star up there is his."),
    ("n10", "NARRATOR", 30.70, 33.10, "Which one would you keep?"),
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(__import__("pathlib").Path(__file__).resolve().parent / "out" / "voices2"))
    args = ap.parse_args()
    sv.VOICE_CFG = VOICE_CFG
    sv.FALLBACK = FALLBACK
    sv.LINES = LINES
    from pathlib import Path

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.wav"):
        old.unlink()
    manifest = []
    for lid, speaker, t0, t1, text in LINES:
        wav = sv.synth_line(out, lid, speaker, t0, t1, text)
        if wav is None:
            print(f"[voices] FAILED {lid} ({speaker})")
            continue
        dur = sv._dur(wav)
        manifest.append(dict(id=lid, speaker=speaker, t0=t0, t1=t1, file=wav.name, dur=round(dur, 2)))
        print(f"[voices] {lid} {speaker:8s} {dur:.2f}s / slot {t1 - t0:.2f}s -> {wav.name}")
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1), encoding="utf-8")
    print(f"[voices] {len(manifest)}/{len(LINES)} lines ready -> {out / 'manifest.json'}")


if __name__ == "__main__":
    main()
