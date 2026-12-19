# Save v27 (before the big next update)

This is a copy of Xies as it was at v27, saved so the main Xies can be reverted if the next update is not good.

Saved files:

- `index.html` — main Xies page from v27
- `ai-index.html` — copy of `ai/index.html` from v27
- `app.js` — copy of `ai/app.js` from v27
- `version.json` — version 2026-12-19.27
- `index.svg` — SVG wrapper pointing at v27

The big next update is kept separate in `next/index.html` and is not connected to the main Xies yet. To revert the main Xies to this save, copy these files back to `index.html`, `ai/index.html`, `ai/app.js`, `version.json` and `ai/index.svg` and push. The save point is also git commit `7ffcf74` (Add AI thinking strength and time limit settings).
