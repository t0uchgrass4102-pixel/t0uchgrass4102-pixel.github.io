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
page.on('pageerror', (e) => { if (errs.length < 30) errs.push(String((e && (e.stack || e.message)) || e).slice(0, 240)); });

async function activeFrameDoc() {
  const el = await page.$('iframe.frame.active');
  if (!el) return { err: 'no active frame' };
  const fr = await el.contentFrame();
  if (!fr) return { err: 'no content frame' };
  try { return await fr.evaluate(() => ({ title: document.title, ready: document.readyState, text: String((document.body && document.body.innerText) || '').replace(/\s+/g, ' ').slice(0, 200) })); }
  catch (e) { return { err: String((e && e.message) || e).slice(0, 100) }; }
}
async function activeFrameAttrs() {
  return page.evaluate(() => {
    const f = document.querySelector('iframe.frame.active');
    if (!f) return { err: 'no active frame' };
    return { src: (f.getAttribute('src') || '').slice(0, 120), srcdoc: (f.getAttribute('srcdoc') || '').length, probe: f.getAttribute('data-probe') || '', cls: f.className };
  });
}
async function tabsInfo() {
  return page.evaluate(() => Array.from(document.querySelectorAll('.tab-title')).map((t) => (t.textContent || '').trim()));
}
async function newTab() {
  await page.evaluate(() => { const b = document.querySelector('.tab-add'); if (b) b.click(); });
  await page.waitForTimeout(400);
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
    last = await activeFrameDoc();
    if (last && last.text && !/^Loading/.test(last.text) && last.text.length > 2) return { ms: Date.now() - t0, doc: last };
    await page.waitForTimeout(300);
  }
  return { ms: -1, doc: last };
}
async function checkTile(name) {
  await newTab();
  const r = { name: name };
  r.tapped = await tapTile(name);
  if (!r.tapped) return r;
  const w = await waitLoaded(18000);
  r.loadMs = w.ms;
  r.attrs = await activeFrameAttrs();
  r.doc = w.doc;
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

  await page.waitForTimeout(6000);
  out.preloadN = await page.evaluate(() => {
    const host = document.getElementById('xiesPreloadHost');
    const list = host ? Array.from(host.querySelectorAll('iframe')) : [];
    list.forEach((f, i) => { if (!f.getAttribute('data-probe')) f.setAttribute('data-probe', 'p' + i); });
    return list.length;
  });

  // Tap Roblox straight from the preloaded home
  out.robloxFromHome = await (async () => {
    const r = {};
    r.tapped = await tapTile('Roblox');
    const w = await waitLoaded(15000);
    r.loadMs = w.ms;
    r.attrs = await activeFrameAttrs();
    r.doc = w.doc;
    r.tabs = await tabsInfo();
    return r;
  })();

  // Tap FNF (preloaded) from home after back
  await page.evaluate(() => { const b = document.getElementById('homeBtn'); if (b) b.click(); });
  await page.waitForTimeout(1200);
  out.fnfFromHome = await (async () => {
    const r = {};
    r.tapped = await tapTile('FNF');
    const w = await waitLoaded(15000);
    r.loadMs = w.ms;
    r.attrs = await activeFrameAttrs();
    r.doc = w.doc;
    return r;
  })();

  // Fresh tabs: Example, Wikipedia, Bing, Hacker News, W3Schools, MDN
  out.tiles = [];
  for (const name of ['Example', 'Wikipedia', 'Bing', 'Hacker News', 'W3Schools', 'MDN']) {
    out.tiles.push(await checkTile(name));
  }

  // YouTube
  out.yt = await (async () => {
    const r = {};
    await newTab();
    r.tapped = await tapTile('YouTube');
    const t0 = Date.now();
    let cards = 0;
    while (Date.now() - t0 < 15000) {
      cards = await page.evaluate(() => { try { const d = document.querySelector('iframe.frame.active').contentDocument; return d ? d.querySelectorAll('.card').length : 0; } catch (e) { return 0; } });
      if (cards > 0) break;
      await page.waitForTimeout(300);
    }
    r.cardsMs = Date.now() - t0;
    r.cards = cards;
    r.cards0 = await page.evaluate(() => { try { const d = document.querySelector('iframe.frame.active').contentDocument; const c = d.querySelector('.card'); return c ? (c.querySelector('.vt strong') || {}).textContent || '' : ''; } catch (e) { return ''; } });
    r.cards1 = await page.evaluate(() => { try { const d = document.querySelector('iframe.frame.active').contentDocument; const c = d.querySelectorAll('.card')[1]; return c ? (c.querySelector('.vt strong') || {}).textContent || '' : ''; } catch (e) { return ''; } });
    await page.evaluate(() => { try { const d = document.querySelector('iframe.frame.active').contentDocument; const c = d.querySelector('.card'); if (c) c.click(); } catch (e) {} });
    r.watchMs = await waitLoaded(15000);
    r.watchAttrs = await activeFrameAttrs();
    r.embed = await page.evaluate(() => {
      try {
        const f = document.querySelector('iframe.frame.active');
        const d = f.contentDocument;
        const y = d && d.getElementById('ytframe');
        return y ? (y.getAttribute('src') || '').slice(0, 130) : '(none)';
      } catch (e) { return '(x)'; }
    });
    r.tabs = await tabsInfo();
    return r;
  })();

  // TikTok
  out.tiktok = await (async () => {
    const r = {};
    await newTab();
    r.tapped = await tapTile('TikTok');
    const t0 = Date.now();
    let cards = 0;
    while (Date.now() - t0 < 16000) {
      cards = await page.evaluate(() => { try { const d = document.querySelector('iframe.frame.active').contentDocument; return d ? d.querySelectorAll('.card').length : 0; } catch (e) { return 0; } });
      if (cards > 0) break;
      await page.waitForTimeout(400);
    }
    r.cardsMs = Date.now() - t0;
    r.cards = cards;
    await page.waitForTimeout(4500);
    r.video = await page.evaluate(() => {
      try {
        const d = document.querySelector('iframe.frame.active').contentDocument;
        const vs = d ? Array.from(d.querySelectorAll('video')) : [];
        const v = vs[0];
        return v ? { paused: v.paused, muted: v.muted, ready: v.readyState, t: Number(v.currentTime || 0).toFixed(1), src: (v.currentSrc || v.getAttribute('src') || '').slice(0, 80) } : '(no video)';
      } catch (e) { return '(x)'; }
    });
    return r;
  })();

  // Games hub + Subway Surfers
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
    const w = await waitLoaded(15000);
    await page.waitForTimeout(3000);
    r.loadMs = w.ms;
    r.attrs = await activeFrameAttrs();
    r.doc = await activeFrameDoc();
    r.tabs = await tabsInfo();
    return r;
  })();

  // Switch pause: go to TikTok tab, check video, switch away, check paused
  out.switchPause = await (async () => {
    const r = {};
    const list = await tabsInfo();
    const tt = list.findIndex((t) => /tiktok/i.test(t));
    const others = list.findIndex((t, i) => i !== tt && /example domain/i.test(t));
    if (tt >= 0 && others >= 0) {
      await page.evaluate((i) => { const ts = document.querySelectorAll('.tab-title'); if (ts[i]) ts[i].click(); }, tt);
      await page.waitForTimeout(1800);
      await page.evaluate(() => { const f = document.querySelector('iframe.frame.active'); if (f) f.setAttribute('data-tt', '1'); });
      r.before = await page.evaluate(() => { try { return Array.from(document.querySelector('iframe[data-tt="1"]').contentDocument.querySelectorAll('video')).slice(0, 1).map((v) => ({ paused: v.paused, t: Number(v.currentTime || 0).toFixed(1) })); } catch (e) { return '(x)'; } });
      await page.evaluate((i) => { const ts = document.querySelectorAll('.tab-title'); if (ts[i]) ts[i].click(); }, others);
      await page.waitForTimeout(1500);
      r.after = await page.evaluate(() => { try { return Array.from(document.querySelector('iframe[data-tt="1"]').contentDocument.querySelectorAll('video')).slice(0, 1).map((v) => ({ paused: v.paused, t: Number(v.currentTime || 0).toFixed(1) })); } catch (e) { return '(x)'; } });
    }
    return r;
  })();

  out.errors = errs;
  await ctx.close();
} catch (e) {
  out.error = String((e && e.stack) || e).slice(0, 600);
}
await browser.close();
console.log('XIES_ALL3 ' + JSON.stringify(out).slice(0, 16000));
