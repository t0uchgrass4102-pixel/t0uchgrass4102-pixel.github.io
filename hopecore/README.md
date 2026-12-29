# Make It in This World — hopecore short

A self-contained renderer for an 18-second 1080x1920 60fps "make it in this world" short:
four procedurally drawn cinematic scenes (forest golden hour, twilight shoreline, rainy neon
street, shooting star over a mountain ridge), a synthesised slowed-and-reverbed piano/pad score
that swells at 0:10, and lower-case serif text overlays inside the TikTok/Shorts safe zone.

- `render.py` draws the frames and pipes them to ffmpeg; `--stills` renders four preview JPEGs and the audio only, `--full` renders the MP4.
- `audio.py` synthesises the soundtrack (no samples, no external assets).
- `metadata/` holds the ready-to-paste TikTok and YouTube Shorts posting package.
- `out/` receives the finished video and the preview stills.

Rendered on GitHub Actions by `.github/workflows/hopecore-render.yml` (push to `hopecore/**` renders previews; add `[render]` to the commit message or dispatch the workflow with mode `full` to render the MP4).
