import { chromium } from 'playwright';

const BASE = 'https://t0uchgrass4102-pixel.github.io';
const HOME = BASE + '/ai/?v=172&b=1';
const UA = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

async function waitLive() {
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    try {
      const r = await fetch(BASE + '/version.json?t=' + Date.now(), { cache: 'no-store' });
      if (r.ok) { const j = await r.json(); if (j && String(j.version || '').indexOf('.172') > 0) return true; }
    } catch (e) {}
    await new Promise((r) => setTimeout(r, 5000));
  }
  return false;
}

const out = { live: await waitLive() };
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, userAgent: UA });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => { if (errs.length < 60) errs.push(String((e && e.message) || e).slice(0, 130)); });

async function activeFrame() {
  const el = await page.$('iframe.frame.active');
  if (!el) return null;
  const fr = await el.contentFrame();
  if (!fr) return null;
  let doc = null;
  try { doc = await fr.evaluate(() => ({ title: document.title.slice(0, 70), ready: document.readyState, text: String((document.body && document.body.innerText) || '').replace(/\s+/g, ' ').slice(0, 90), path: location.pathname.slice(0, 60) })); }
  catch (e) { doc = { err: String((e && e.message) || e).slice(0, 80) }; }
  return { url: fr.url().slice(0, 110), doc: doc };
}
async function newTab() {
  await page.evaluate(() => { const b = document.querySelector('.tab-add'); if (b) b.click(); });
  await page.waitForTimeout(300);
}
async function tapTile(name) {
  return page.evaluate((n) => {
    const t = Array.from(document.querySelectorAll('#tiles .tile')).find((x) => {
      const l = x.lastElementChild;
      return l && (l.textContent || '').trim() === n;
    });
    if (!t) return false;
    t.click();
    return true;
  }, name);
}

const tiles = ['Wikipedia', 'Bing', 'Hacker News', 'W3Schools', 'MDN', 'Roblox', 'Kick', 'Snapchat', 'Instagram', 'Discord', 'FNAF', 'FNF', 'Minecraft', 'Fortnite', 'Twitch'];
out.tiles = [];
try {
  await page.goto(HOME, { waitUntil: 'load', timeout: 90000 });
  await page.evaluate(() => {
    try {
      localStorage.setItem('xies_rc_email', 't0uchgrass4102@gmail.com');
      localStorage.setItem('xies_rc_access', JSON.stringify({ tier: 'A', source: 'owner', label: '', at: Date.now(), expiresAt: 0 }));
      localStorage.setItem('xies_cookie_choice', 'accepted');
      localStorage.setItem('xies_cb_mode', '1');
    } catch (e) {}
  });
  await page.reload({ waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(1200);
  await page.waitForTimeout(5000);

  for (const name of tiles) {
    await newTab();
    const i0 = errs.length;
    const ok = await tapTile(name);
    await page.waitForTimeout(4500);
    const st = await activeFrame();
    out.tiles.push({ name: name, tapped: ok, errs: errs.slice(i0, i0 + 5), doc: st ? st.doc : null, url: st ? st.url : '' });
  }

  // YouTube watch page
  await newTab();
  await tapTile('YouTube');
  const t0 = Date.now();
  let cards = 0;
  while (Date.now() - t0 < 12000) {
    cards = await page.evaluate(() => { try { const d = document.querySelector('iframe.frame.active').contentDocument; return d ? d.querySelectorAll('.card').length : 0; } catch (e) { return 0; } });
    if (cards > 0) break;
    await page.waitForTimeout(300);
  }
  const iYt = errs.length;
  await page.evaluate(() => { try { const d = document.querySelector('iframe.frame.active').contentDocument; const c = d.querySelector('.card'); if (c) c.click(); } catch (e) {} });
  await page.waitForTimeout(7000);
  out.ytWatch = { cards: cards, errs: errs.slice(iYt, iYt + 5), frame: await activeFrame() };
  out.ytFrames = [];
  for (const f of page.frames()) {
    const u = f.url();
    if (/youtube|embed|yt\.html/.test(u)) out.ytFrames.push(u.slice(0, 100));
  }

  // TikTok
  await newTab();
  const iTt = errs.length;
  await tapTile('TikTok');
  await page.waitForTimeout(8000);
  out.tiktok = { errs: errs.slice(iTt, iTt + 5), video: await page.evaluate(() => { try { const d = document.querySelector('iframe.frame.active').contentDocument; const v = d && d.querySelector('video'); return v ? { paused: v.paused, t: Number(v.currentTime || 0).toFixed(1) } : '(none)'; } catch (e) { return '(x)'; } }) };

  // Games hub: two games
  out.games = [];
  for (const gname of ['Temple Run 2', 'Krunker', 'Crossy Road']) {
    await newTab();
    const iG = errs.length;
    await page.evaluate(() => { const b = document.getElementById('exploreGames'); if (b) b.click(); });
    await page.waitForTimeout(500);
    await page.evaluate((n) => {
      const c = Array.from(document.querySelectorAll('#ghGrid .gh-card')).find((x) => (x.querySelector('strong') || {}).textContent === n);
      if (c) c.click();
    }, gname);
    await page.waitForTimeout(6500);
    const st = await activeFrame();
    out.games.push({ name: gname, errs: errs.slice(iG, iG + 5), doc: st ? st.doc : null, url: st ? st.url : '' });
  }

  // Movies, Music, Soundboard, Study, Quiz, AI, ReCloak panels
  await newTab();
  const iM = errs.length;
  await page.evaluate(() => { const b = document.getElementById('exploreMovies'); if (b) b.click(); });
  await page.waitForTimeout(2500);
  out.movies = { cards: await page.evaluate(() => document.querySelectorAll('#mhScroll .mh-card').length), errs: errs.slice(iM, iM + 3) };
  await page.evaluate(() => { const b = document.getElementById('moviesClose'); if (b) b.click(); });

  const iMu = errs.length;
  await page.evaluate(() => { const b = document.getElementById('exploreMusic'); if (b) b.click(); });
  await page.waitForTimeout(4000);
  out.music = await page.evaluate(() => ({ txt: String((document.getElementById('musicPanel') || {}).textContent || '').replace(/\s+/g, ' ').slice(0, 120) })).catch(() => ({}));
  out.music.errs = errs.slice(iMu, iMu + 3);

  const iSnd = errs.length;
  await page.evaluate(() => { const b = document.getElementById('exploreSound'); if (b) b.click(); });
  await page.waitForTimeout(1000);
  out.sound = { keys: await page.evaluate(() => document.querySelectorAll('#fxGrid .fx-key, #fxGrid .fx-sound, #fxGrid button').length), errs: errs.slice(iSnd, iSnd + 3) };
  await page.evaluate(() => { const b = document.getElementById('fxClose'); if (b) b.click(); });

  out.errors = errs;
  await ctx.close();
} catch (e) {
  out.error = String((e && e.stack) || e).slice(0, 400);
}
await browser.close();
console.log('XIES_HUNT ' + JSON.stringify(out).slice(0, 15000));
