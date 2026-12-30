#!/usr/bin/env python3
"""Narrator lines for "In This World (Part 2)" via edge-tts (keyless voices).

A calm, soft female narrator reads one line per caption beat; each clip is
auto-fitted to its slot. Exits 0 with an empty manifest if unreachable.
"""
import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "floating-kingdom"))
import story_voices as sv  # noqa: E402

VOICE_CFG = {"NARRATOR": ("en-US-AvaNeural", 0, -8)}
FALLBACK = {"NARRATOR": "en-US-EmmaNeural"}
LINES = [
    ("n1", "NARRATOR", 0.45, 2.35, "In this world, there are"),
    ("n2", "NARRATOR", 2.60, 4.80, "sunrises you almost missed."),
    ("n3", "NARRATOR", 5.20, 8.15, "Rain on a window you're safe behind."),
    ("n4", "NARRATOR", 8.60, 11.55, "Fields where the fireflies come out just for you."),
    ("n5", "NARRATOR", 12.00, 14.95, "Night trains carrying people home to someone."),
    ("n6", "NARRATOR", 15.40, 18.35, "Fires that only exist because someone stayed."),
    ("n7", "NARRATOR", 18.80, 21.55, "And mornings that keep coming back."),
    ("n8", "NARRATOR", 22.00, 24.40, "Maybe we really are going to make it in this world."),
    ("n9", "NARRATOR", 24.55, 26.25, "Follow for part two."),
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
