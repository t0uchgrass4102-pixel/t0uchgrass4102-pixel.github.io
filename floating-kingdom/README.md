# Floating Kingdom — first-person POV short

An 8-second 1080x1920 30 fps shot in a stylised 3D-animation look: the camera looks down at two
rounded hands lifting off a mossy stone balcony, then tilts up to reveal a kingdom of floating
islands in a bright turquoise sky — cottages with glowing lanterns, twisted trees with pink and
teal leaves, waterfalls dissolving into upward-drifting droplets, wooden airships with glowing
sails, golden dust motes, god-rays and warm golden-hour light.

- `render.py` paints parallax layers once (PIL at 2x), then composites the tilt-up camera, glow
  emitters, airships and drifting particles per frame and pipes them into ffmpeg.
- `audio.py` synthesises the matching 8-second fantasy ambience (pads, harp arpeggio, bells, airy
  riser timed to the tilt-up, sub swell) — no samples.
- `prompt.txt` is the original prompt; `metadata/` has a suggested caption.
- `story.py` renders the 40-second six-scene "Iron Boots" story short with pop-up captions;
  `story_voices.py` generates a spoken line per character with edge-tts (Narrator, Leo, Maya,
  Warden — each a different neural voice, auto-fitted to its time slot, mixed under the score by
  `story_audio.py`).

`python3 floating-kingdom/render.py --stills` writes four key stills plus the soundtrack;
`--full` renders `out/floating-kingdom.mp4` (1080x1920, 30 fps, 8.0 s, 240 frames).
On GitHub Actions the workflow `.github/workflows/floating-kingdom-render.yml` runs it: pushes touching `floating-kingdom/**` render previews, and a commit with `[render]` in the message (or a manual run with mode `full`) renders the MP4 and verifies it with ffprobe.
