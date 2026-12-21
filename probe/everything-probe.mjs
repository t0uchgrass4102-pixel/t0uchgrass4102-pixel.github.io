import { chromium } from 'playwright';

const BASE = 'https://t0uchgrass4102-pixel.github.io';
const HOME = BASE + '/ai/?v=168&b=1';
const UA = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

async function waitLive() {
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    try {
      const r = await fetch(BASE + '/version.json?t=' + Date.now(), { cache: 'no-store' });
      if (r.ok) {
        const j = await r.json();
        if (j && String(j.version || '').indexOf('.168') > 0) return true;
      }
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
const netFails = [];
page.on('pageerror', (e) => { if (errs.length < 40) errs.push(String((e && e.message) || e).slice(0, 160)); });
page.on('requestfailed', (r) => {
  const u = r.url();
  if (netFails.length < 40 && !/fonts|favicon|gstatic|googleusercontent|tiktokcdn|googlevideo|ytimg|doubleclick|google-analytics|pagead/.test(u)) {
    netFails.push((u || '').slice(0, 120) + ' ' + ((r.failure() && r.failure().errorText) || ''));
  }
});

async function frameInfo() {
  return page.evaluate(() => {
    const f = document.querySelector('iframe.frame');
    if (!f) return { err: 'no frame' };
    const o = { src: (f.getAttribute('src') || '').slice(0, 120), srcdoc: (f.getAttribute('srcdoc') || '').length, probe: f.getAttribute('data-probe') || '', cls: f.className };
    try {
      const d = f.contentDocument;
      if (d) { o.t = d.title || ''; o.ready = d.readyState; o.x = String((d.body && d.body.innerText) || '').replace(/\s+/g, ' ').slice(0, 160); }
      else o.x = '(cross-origin)';
    } catch (e) { o.x = '(x)'; }
    return o;
  });
}
async function frameDoc() {
  const el = await page.$('iframe.frame');
  if (!el) return null;
  const fr = await el.contentFrame();
  if (!fr) return null;
  try { return await fr.evaluate(() => ({ title: document.title, ready: document.readyState, text: String((document.body && document.body.innerText) || '').replace(/\s+/g, ' ').slice(0, 170) })); }
  catch (e) { return { err: String((e && e.message) || e).slice(0, 100) }; }
}
async function newTab() {
  await page.evaluate(() => { const b = document.querySelector('.tab-add'); if (b) b.click(); });
  await page.waitForTimeout(350);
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
async function waitLoaded(timeout) {
  const t0 = Date.now();
  let last = null;
  while (Date.now() - t0 < timeout) {
    last = await frameDoc();
    if (last && last.text && !/^Loading/.test(last.text) && last.text.length > 2) return { ms: Date.now() - t0, doc: last };
    await page.waitForTimeout(300);
  }
  return { ms: -1, doc: last };
}
async function checkTile(name, preWait) {
  await newTab();
  const r = { name: name };
  r.tapped = await tapTile(name);
  if (!r.tapped) return r;
  if (preWait) await page.waitForTimeout(preWait);
  const w = await waitLoaded(18000);
  r.loadMs = w.ms;
  r.url = await page.evaluate(() => (document.getElementById('urlInput') || {}).value || '');
  r.frame = await frameInfo();
  r.doc = w.doc;
  r.bars = await page.evaluate(() => ({ loading: document.querySelectorAll('.tile.loading').length, done: document.querySelectorAll('.tile.done').length }));
  return r;
}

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

  // Let the home screen preload the tiles
  await page.waitForTimeout(6000);
  out.preload = await page.evaluate(() => {
    const host = document.getElementById('xiesPreloadHost');
    const list = host ? Array.from(host.querySelectorAll('iframe')) : [];
    list.forEach((f, i) => { if (!f.getAttribute('data-probe')) f.setAttribute('data-probe', 'p' + i); });
    return { n: list.length, srcs: list.map((f) => (f.getAttribute('src') || '').slice(0, 100)), bars: { loading: document.querySelectorAll('.tile.loading').length, done: document.querySelectorAll('.tile.done').length } };
  });

  // Tap Example straight from the preloaded home
  out.exampleFromHome = await (async () => {
    const r = {};
    r.tapped = await tapTile('Example');
    const w = await waitLoaded(15000);
    r.loadMs = w.ms;
    r.url = await page.evaluate(() => (document.getElementById('urlInput') || {}).value || '');
    r.frame = await frameInfo();
    r.doc = w.doc;
    return r;
  })();

  out.tiles = [];
  for (const name of ['Wikipedia', 'Bing', 'Hacker News', 'W3Schools', 'MDN']) {
    out.tiles.push(await checkTile(name, 0));
  }

  out.roblox = await checkTile('Roblox', 400);

  // YouTube: hub then watch
  out.yt = await (async () => {
    const r = {};
    await newTab();
    r.tapped = await tapTile('YouTube');
    const t0 = Date.now();
    let cards = 0;
    while (Date.now() - t0 < 15000) {
      cards = await page.evaluate(() => { try { const d = document.querySelector('iframe.frame').contentDocument; return d ? d.querySelectorAll('.card').length : 0; } catch (e) { return 0; } });
      if (cards > 0) break;
      await page.waitForTimeout(300);
    }
    r.cardsMs = Date.now() - t0;
    r.cards = cards;
    r.url = await page.evaluate(() => (document.getElementById('urlInput') || {}).value || '');
    await page.evaluate(() => { try { const d = document.querySelector('iframe.frame').contentDocument; const c = d.querySelector('.card'); if (c) c.click(); } catch (e) {} });
    await page.waitForTimeout(5000);
    r.watchUrl = await page.evaluate(() => (document.getElementById('urlInput') || {}).value || '');
    r.watch = await frameInfo();
    r.watchDoc = await frameDoc();
    r.embed = await page.evaluate(() => {
      try {
        const f = document.querySelector('iframe.frame');
        const d = f.contentDocument;
        const y = d && d.getElementById('ytframe');
        return y ? (y.getAttribute('src') || '').slice(0, 130) : '(none)';
      } catch (e) { return '(x)'; }
    });
    return r;
  })();

  // TikTok hub
  out.tiktok = await (async () => {
    const r = {};
    await newTab();
    r.tapped = await tapTile('TikTok');
    const t0 = Date.now();
    let cards = 0;
    while (Date.now() - t0 < 16000) {
      cards = await page.evaluate(() => { try { const d = document.querySelector('iframe.frame').contentDocument; return d ? d.querySelectorAll('.card').length : 0; } catch (e) { return 0; } });
      if (cards > 0) break;
      await page.waitForTimeout(400);
    }
    r.cardsMs = Date.now() - t0;
    r.cards = cards;
    await page.waitForTimeout(4500);
    r.video = await page.evaluate(() => {
      try {
        const d = document.querySelector('iframe.frame').contentDocument;
        const vs = d ? Array.from(d.querySelectorAll('video')) : [];
        const v = vs[0];
        return v ? { paused: v.paused, muted: v.muted, ready: v.readyState, t: Number(v.currentTime || 0).toFixed(1), src: (v.currentSrc || v.getAttribute('src') || '').slice(0, 80) } : '(no video)';
      } catch (e) { return '(x)'; }
    });
    return r;
  })();

  // Games hub + a real game
  out.games = await (async () => {
    const r = {};
    await newTab();
    await page.evaluate(() => { const b = document.getElementById('exploreGames'); if (b) b.click(); });
    await page.waitForTimeout(600);
    r.cards = await page.evaluate(() => document.querySelectorAll('#ghGrid .gh-card').length);
    await page.evaluate(() => {
      const c = Array.from(document.querySelectorAll('#ghGrid .gh-card')).find((x) => (x.querySelector('strong') || {}).textContent === 'Subway Surfers');
      if (c) c.click();
    });
    await page.waitForTimeout(1200);
    const w = await waitLoaded(15000);
    r.loadMs = w.ms;
    r.url = await page.evaluate(() => (document.getElementById('urlInput') || {}).value || '');
    r.frame = await frameInfo();
    r.doc = w.doc;
    return r;
  })();

  // Soundboard + effects
  await newTab();
  await page.evaluate(() => { const b = document.getElementById('exploreSound'); if (b) b.click(); });
  await page.waitForTimeout(700);
  out.sound = await page.evaluate(() => {
    const p = document.getElementById('fxPanel');
    return { open: !!p && /show|open/.test(p.className), cls: p ? p.className : '', keys: document.querySelectorAll('#fxGrid .fx-key, #fxGrid button').length };
  });
  await page.evaluate(() => { const b = document.getElementById('fxClose'); if (b) b.click(); });
  await page.evaluate(() => { const b = document.getElementById('exploreEffects'); if (b) b.click(); });
  await page.waitForTimeout(700);
  out.effects = await page.evaluate(() => {
    const p = document.getElementById('fxPanel');
    return { open: !!p && /show|open/.test(p.className), keys: document.querySelectorAll('#fxGrid .fx-key, #fxGrid button').length };
  });
  if (await page.evaluate(() => { const p = document.getElementById('fxPanel'); return !!p && /show|open/.test(p.className); })) {
    await page.evaluate(() => { const b = document.getElementById('fxClose'); if (b) b.click(); });
  }

  // Tab switch pauses the old tab's video
  out.switchPause = await (async () => {
    const r = {};
    const tabsBefore = await page.evaluate(() => Array.from(document.querySelectorAll('.tab-title')).map((t) => t.textContent.trim()));
    r.tabs = tabsBefore;
    const idx = tabsBefore.findIndex((t) => /tiktok/i.test(t));
    const ytIdx = tabsBefore.findIndex((t) => /^YouTube$/i.test(t));
    if (idx >= 0 && ytIdx >= 0) {
      await page.evaluate((i) => { const ts = document.querySelectorAll('.tab-title'); if (ts[i]) ts[i].click(); }, idx);
      await page.waitForTimeout(1500);
      r.tt = await page.evaluate(() => { try { const vs = Array.from(document.querySelector('iframe.frame').contentDocument.querySelectorAll('video')); return vs.slice(0, 2).map((v) => ({ paused: v.paused, t: Number(v.currentTime || 0).toFixed(1) })); } catch (e) { return '(x)'; } });
      await page.evaluate((i) => { const ts = document.querySelectorAll('.tab-title'); if (ts[i]) ts[i].click(); }, ytIdx);
      await page.waitForTimeout(1500);
      r.ttAfter = await page.evaluate(() => { try { const vs = Array.from(document.querySelector('iframe.frame').contentDocument.querySelectorAll('video')); return vs.slice(0, 2).map((v) => ({ paused: v.paused, t: Number(v.currentTime || 0).toFixed(1) })); } catch (e) { return '(x)'; } });
    }
    return r;
  })();

  out.errors = errs;
  out.netFails = netFails.slice(0, 30);
  await ctx.close();
} catch (e) {
  out.error = String((e && e.stack) || e).slice(0, 600);
}
await browser.close();
console.log('XIES_ALL2 ' + JSON.stringify(out).slice(0, 16000));
