# Xies Server

One free server for Xies. It makes Xies faster (your own relay instead of busy public ones) and it is the server for every game/app in Xies: Fortnite, Roblox, FNAF, FNF, Minecraft, Newgrounds and any other site.

It is a single Cloudflare Worker. The free plan is more than enough for school use.

## Deploy it (about 2 minutes, no computer needed)

1. Go to https://dash.cloudflare.com and sign in (or sign up free).
2. Open **Workers & Pages** → **Create** → **Create Worker**.
3. Name it `xies-server` and tap **Deploy**.
4. Tap **Edit code**, delete everything, paste the whole `server/worker.js` file from this project, then tap **Deploy**.
5. Open the Worker's page and copy its address, like `https://xies-server.your-name.workers.dev`.
6. Open Xies → **Settings** → **Xies Server**, paste that address, tap **Save**, then reload Xies.

If you use the command line instead:

```
cd server
npx wrangler deploy
```

## What it does

- `/health` — shows `{ "ok": true }`.
- `/fetch?url=...` — Xies loads pages, search pages, JSON and images through your server.
- `/page?url=...` — Xies loads games and apps in a full iframe through your server, with links kept inside Xies.
- `/game?url=...` — same as `/page`, kept for game links. Game pages are stored in Cloudflare's cache for a day so the same game opens instantly again; using the cache this way is the "sacrificial" part — it fills the server cache to make every game faster.
- `/people` — stores the email access list from Developer tools so joined devices can share it when a server is set.
- `/accounts` — stores the emails of people who accepted cookies, marked as Developer or Normal, so Developer tools can show them.
- `/blacklist` — stores blacklisted emails so a blocked email cannot join on any device until the owner unblacklists it.
- `/rejoin` — stores one-time re-entry codes created when an email is unblacklisted; the email needs its new code to join again.

Without a server, Xies still works with free public relays and the free video search APIs. With the server, pages, search, games and movies load faster and games run as real pages instead of a search fallback.

## Fix Xies

If something breaks, open Xies → **Fix Xies**. You can reload, clear the page cache, turn the server off, reset search to Bing, and save a website fix report. The report copies as plain text and stays on the device.
