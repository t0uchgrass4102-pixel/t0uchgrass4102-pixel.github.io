import { chromium } from 'playwright';

const base = 'https://t0uchgrass4102-pixel.github.io/ai/?v=166&b=1';
const UA = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, userAgent: UA });
const page = await ctx.newPage();
const out = { steps: [] };
const errs = [];
page.on('pageerror', (e) => { if (errs.length < 12) errs.push(String((e && e.message) || e).slice(0, 140)); });

await page.goto(base, { waitUntil: 'load', timeout: 60000 }).catch(() => {});
await page.evaluate(() => {
  try {
    localStorage.setItem('xies_rc_email', 't0uchgrass4102@gmail.com');
    localStorage.setItem('xies_rc_access', JSON.stringify({ tier: 'A', source: 'owner', label: '', at: Date.now(), expiresAt: 0 }));
    localStorage.setItem('xies_cookie_choice', 'accepted');
    localStorage.setItem('xies_cb_mode', '1');
  } catch (e) {}
});
await page.reload({ waitUntil: 'load', timeout: 60000 }).catch(() => {});
await page.waitForTimeout(1000);

async function submit(url) {
  await page.evaluate((u) => {
    const el = document.getElementById('urlInput');
    el.value = u;
    const f = document.getElementById('urlForm');
    if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  }, url);
}
async function waitFor(fn, arg, timeout) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try {
      const v = await page.evaluate(fn, arg);
      if (v) return { ms: Date.now() - t0, value: v };
    } catch (e) {}
    await page.waitForTimeout(120);
  }
  return { ms: -1, value: null };
}
const sameDoc = async (fn) => page.evaluate((src) => { const d = document.querySelector('iframe.frame').contentDocument; return new Function('d', src)(d); }, fn);

// ===== 1. YouTube: get on YouTube =====
await submit('https://www.youtube.com/');
out.steps.push({ step: 'youtube hub', ...(await waitFor(() => { try { const d = document.querySelector('iframe.frame').contentDocument; const n = d.querySelectorAll('.card').length; return n > 0 ? n : 0; } catch (e) { return 0; } }, null, 9000)) });

// ===== 2. YouTube: tap a video and watch it =====
await sameDoc('d.querySelector(".card").click(); return true;');
await waitFor(() => { const f = document.querySelector('iframe.frame'); return (f.getAttribute('src') || '').indexOf('/ai/yt.html') >= 0 ? 'yt' : ''; }, null, 6000);
let ytFrame = null;
for (let i = 0; i < 25 && !ytFrame; i++) {
  ytFrame = page.frames().find((f) => /youtube\.com\/embed\//.test(f.url()));
  if (!ytFrame) await page.waitForTimeout(300);
}
if (ytFrame) {
  let clicked = false;
  try { await ytFrame.locator('button.ytp-large-play-button').click({ timeout: 4000 }); clicked = true; } catch (e) {}
  await page.waitForTimeout(3500);
  let play = null;
  try {
    play = await ytFrame.evaluate(() => {
      const v = document.querySelector('video');
      return v ? { paused: v.paused, t: Number(v.currentTime || 0).toFixed(2), muted: v.muted, ready: v.readyState, err: (document.querySelector('.ytp-error') || {}).textContent || '' } : { none: true, text: String(document.body.innerText || '').slice(0, 110) };
    });
  } catch (e) { play = { err: e.message }; }
  if (play && play.paused) {
    try {
      await ytFrame.evaluate(() => { const v = document.querySelector('video'); if (v) { v.muted = true; v.play().catch(() => {}); } });
      let t = { t: '0.00', paused: true };
      for (let i = 0; i < 40; i++) {
        await page.waitForTimeout(300);
        try {
          t = await ytFrame.evaluate(() => { const v = document.querySelector('video'); return v ? { paused: v.paused, t: Number(v.currentTime || 0).toFixed(2), ready: v.readyState } : { none: true }; });
        } catch (e) {}
        if (t && !t.paused && Number(t.t) > 0.3) break;
      }
      play.afterMuted = t;
    } catch (e) {}
  }
  out.youtube = { embed: ytFrame.url().slice(0, 110), clicked: clicked, play: play, cbWhileOnYouTube: await page.evaluate(() => (document.getElementById('cbBtn') || {}).textContent || '') };
} else {
  out.youtube = { embed: null, body: await page.evaluate(() => { try { return String(document.querySelector('iframe.frame').contentDocument.body.innerText || '').slice(0, 100); } catch (e) { return 'ERR'; } }) };
}
await page.evaluate(() => { try { document.getElementById('backBtn').click(); } catch (e) {} });
await page.waitForTimeout(1800);

// ===== 3. TikTok: get on TikTok and scroll =====
await submit('https://www.tiktok.com/');
out.steps.push({ step: 'tiktok hub', ...(await waitFor(() => { try { const d = document.querySelector('iframe.frame').contentDocument; const n = d.querySelectorAll('.card').length; return n > 0 ? n : 0; } catch (e) { return 0; } }, null, 11000)) });
await page.waitForTimeout(2600);
const playing = () => page.evaluate(() => {
  try {
    const d = document.querySelector('iframe.frame').contentDocument;
    const vs = Array.from(d.querySelectorAll('video'));
    const idx = vs.findIndex((v) => !v.paused && Number(v.currentTime || 0) > 0.2);
    const feed = d.getElementById('feed');
    return { playing: idx, t: idx >= 0 ? Number(vs[idx].currentTime).toFixed(1) : null, scrollTop: feed ? Math.round(feed.scrollTop) : -1, h: feed ? feed.clientHeight : 0 };
  } catch (e) { return { err: e.message }; }
});
out.tiktok = { before: await playing() };
await page.evaluate(() => { const d = document.querySelector('iframe.frame').contentDocument; const f = d.getElementById('feed'); if (f) f.scrollBy(0, f.clientHeight); });
await page.waitForTimeout(2400);
out.tiktok.afterScroll1 = await playing();
await page.evaluate(() => { const d = document.querySelector('iframe.frame').contentDocument; const f = d.getElementById('feed'); if (f) f.scrollBy(0, f.clientHeight); });
await page.waitForTimeout(2400);
out.tiktok.afterScroll2 = await playing();
out.tiktok.counts = await page.evaluate(() => {
  try {
    const d = document.querySelector('iframe.frame').contentDocument;
    const c = d.querySelector('.card');
    return c ? Array.from(c.querySelectorAll('.rbtn .cnt')).map((x) => x.textContent).slice(0, 4) : null;
  } catch (e) { return null; }
});

// ===== 4. Every site on Xies =====
const sites = [
  ['Roblox', 'https://www.roblox.com/'],
  ['Kick', 'https://kick.com/'],
  ['Twitch', 'https://www.twitch.tv/'],
  ['Snapchat', 'https://www.snapchat.com/'],
  ['Instagram', 'https://www.instagram.com/'],
  ['Discord', 'https://discord.com/'],
  ['FNAF', 'https://fnaffree.io/embed/fnaf-free'],
  ['FNF', 'https://kbhgames.com/game/friday-night-funkin/embed'],
  ['Wikipedia', 'https://en.wikipedia.org/wiki/Main_Page'],
  ['Bing', 'https://www.bing.com/'],
  ['Hacker News', 'https://news.ycombinator.com/'],
  ['W3Schools', 'https://www.w3schools.com/'],
  ['MDN', 'https://developer.mozilla.org/'],
  ['Example', 'https://example.com/']
];
out.sites = {};
for (const [name, url] of sites) {
  await submit(url);
  const host = new URL(url).hostname.replace(/^www\./, '');
  const r = await waitFor((h) => {
    const f = document.querySelector('iframe.frame');
    const s = f.getAttribute('src') || '';
    const d = f.contentDocument;
    const title = d && d.title ? String(d.title) : '';
    if (s.indexOf('/p/') >= 0 && s.toLowerCase().indexOf(h.split('.')[0]) >= 0) return 'proxied';
    if (d && (title || (d.body && String(d.body.innerText || '').length > 10))) return 'srcdoc';
    return '';
  }, host, 9000);
  out.sites[name] = { ms: r.ms, mode: r.value };
  if (name === 'FNAF') {
    await page.waitForTimeout(1800);
    const ff = page.frames().find((x) => /workers\.dev\/p\/.*fnaf/i.test(x.url()));
    if (ff) {
      try { out.fnafText = await ff.evaluate(() => String(document.body ? document.body.innerText : '').replace(/\s+/g, ' ').slice(0, 160)); } catch (e) { out.fnafText = 'ERR ' + e.message; }
    }
  }
}
await page.waitForTimeout(400);
out.sites.Roblox.title = await (async () => {
  const f = page.frames().find((x) => /workers\.dev\/p\/.*roblox/.test(x.url()));
  if (!f) return null;
  try { return { title: (await f.title()).slice(0, 60), text: (await f.evaluate(() => String(document.body ? document.body.innerText : '').replace(/\s+/g, ' ').slice(0, 70))) }; } catch (e) { return { err: e.message }; }
})();

// ===== 5. Games hub: real games =====
await page.evaluate(() => { try { document.getElementById('homeBtn').click(); } catch (e) {} });
await page.waitForTimeout(700);
await page.evaluate(() => { try { document.getElementById('exploreGames').click(); } catch (e) {} });
await page.waitForTimeout(700);
out.gamesHub = await page.evaluate(() => {
  const p = document.getElementById('gamesPanel');
  const cards = document.querySelectorAll('#ghGrid .gh-card');
  const names = Array.from(cards).map((c) => (c.querySelector('strong') || {}).textContent || '').slice(0, 18);
  return { show: p ? p.className : '', count: cards.length, real: names.filter((n) => /Subway|Temple|Crossy|Stickman|Moto X3M|Basketball|Drift|8 Ball|Retro Bowl|Snow Rider|Gartic/.test(n)).length };
});
await page.evaluate(() => {
  const cards = Array.from(document.querySelectorAll('#ghGrid .gh-card'));
  const g = cards.find((c) => /Subway Surfers/.test((c.querySelector('strong') || {}).textContent || ''));
  if (g) g.click();
});
out.subway = await waitFor(() => {
  const f = document.querySelector('iframe.frame');
  const s = f.getAttribute('src') || '';
  const d = f.contentDocument;
  if (/poki/.test(s)) return 'poki via server';
  if (d && d.body && String(d.body.innerText || '').length > 20) return 'srcdoc';
  return '';
}, null, 10000);

// ===== 6. Hubs and tools =====
await page.evaluate(() => { try { document.getElementById('homeBtn').click(); } catch (e) {} });
await page.waitForTimeout(600);
await page.evaluate(() => { try { document.getElementById('exploreMovies').click(); } catch (e) {} });
await page.waitForTimeout(2500);
out.movies = await page.evaluate(() => { const p = document.getElementById('moviesPanel'); return { show: p ? p.className : '', cards: document.querySelectorAll('#moviesPanel .mh-card, #mhRows .mh-card, #moviesPanel [data-id]').length }; });
await page.evaluate(() => { try { const c = document.getElementById('moviesClose'); if (c) c.click(); } catch (e) {} });
await page.waitForTimeout(400);
await page.evaluate(() => { try { document.getElementById('exploreMusic').click(); } catch (e) {} });
await page.waitForTimeout(2200);
out.music = await page.evaluate(() => { const p = document.getElementById('musicPanel'); return { show: p ? p.className : '', items: p ? p.querySelectorAll('button').length : 0 }; });
await page.evaluate(() => { try { const c = document.getElementById('musicClose'); if (c) c.click(); } catch (e) {} });
await page.waitForTimeout(300);
await page.evaluate(() => { try { document.getElementById('soundBtn').click(); } catch (e) {} });
await page.waitForTimeout(500);
out.soundboard = await page.evaluate(() => { const p = document.getElementById('fxPanel'); return { show: p ? p.className : '', cards: document.querySelectorAll('#fxPanel button').length }; });
await page.evaluate(() => { try { document.getElementById('fxClose').click(); } catch (e) {} });
await page.waitForTimeout(300);
await page.evaluate(() => { try { document.getElementById('studyBtn').click(); } catch (e) {} });
await page.waitForTimeout(400);
await page.evaluate(() => { try { document.getElementById('studyStart').click(); } catch (e) {} });
await page.waitForTimeout(2300);
out.study = await page.evaluate(() => ({ time: (document.getElementById('studyTime') || {}).textContent || '', mode: (document.getElementById('studyMode') || {}).textContent || '' }));
await page.evaluate(() => { try { document.getElementById('studyPause').click(); document.getElementById('studyClose').click(); } catch (e) {} });

out.errors = errs;
console.log('XIES_ACTIVITIES ' + JSON.stringify(out).slice(0, 15000));
await browser.close();
