import { chromium } from 'playwright';

const BASE = 'https://t0uchgrass4102-pixel.github.io';
const HOME = BASE + '/ai/?v=171&b=1';
const UA = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

async function waitLive() {
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    try {
      const r = await fetch(BASE + '/version.json?t=' + Date.now(), { cache: 'no-store' });
      if (r.ok) { const j = await r.json(); if (j && String(j.version || '').indexOf('.171') > 0) return true; }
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
page.on('pageerror', (e) => { if (errs.length < 20) errs.push(String((e && e.message) || e).slice(0, 140)); });

async function activeFrame() {
  const el = await page.$('iframe.frame.active');
  if (!el) return null;
  const fr = await el.contentFrame();
  if (!fr) return null;
  let doc = null;
  try { doc = await fr.evaluate(() => ({ title: document.title, ready: document.readyState, text: String((document.body && document.body.innerText) || '').replace(/\s+/g, ' ').slice(0, 160), path: location.pathname.slice(0, 80) })); }
  catch (e) { doc = { err: String((e && e.message) || e).slice(0, 100) }; }
  return { url: fr.url().slice(0, 130), doc: doc };
}
async function activeAttrs() {
  return page.evaluate(() => {
    const f = document.querySelector('iframe.frame.active');
    if (!f) return { err: 'no active frame' };
    return { src: (f.getAttribute('src') || '').slice(0, 120), probe: f.getAttribute('data-probe') || '' };
  });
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
async function waitForText(re, timeout) {
  const t0 = Date.now();
  let last = null;
  while (Date.now() - t0 < timeout) {
    last = await activeFrame();
    if (last && last.doc && last.doc.text && re.test(last.doc.text)) return { ms: Date.now() - t0, frame: last };
    await page.waitForTimeout(300);
  }
  return { ms: -1, frame: last };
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

  out.home = await page.evaluate(() => ({
    version: (document.querySelector('.ver-pill, #versionPill') || {}).textContent || '',
    tiles: document.querySelectorAll('#tiles .tile').length,
    cb: !!document.getElementById('cb-defense')
  }));

  await page.waitForTimeout(6000);
  out.preload = await page.evaluate(() => {
    const list = Array.from(document.querySelectorAll('iframe.xies-preload-frame'));
    list.forEach((f, i) => { f.setAttribute('data-probe', 'p' + i); });
    return { n: list.length, barsLoading: document.querySelectorAll('.tile.loading').length };
  });

  // 1. Preloaded tap: Roblox
  out.roblox = await (async () => {
    const r = {};
    r.tapped = await tapTile('Roblox');
    const w = await waitForText(/Roblox/, 15000);
    r.ms = w.ms;
    r.attrs = await activeAttrs();
    r.doc = w.frame ? w.frame.doc : null;
    return r;
  })();

  // 2. Example tile (fresh tab)
  out.example = await (async () => {
    const r = {};
    await newTab();
    r.tapped = await tapTile('Example');
    const w = await waitForText(/Example Domain/, 12000);
    r.ms = w.ms;
    r.doc = w.frame ? w.frame.doc : null;
    return r;
  })();

  // 3. YouTube hub + History guide through the new server
  out.yt = await (async () => {
    const r = {};
    await newTab();
    r.tapped = await tapTile('YouTube');
    const t0 = Date.now();
    let cards = 0;
    while (Date.now() - t0 < 12000) {
      cards = await page.evaluate(() => { try { const d = document.querySelector('iframe.frame.active').contentDocument; return d ? d.querySelectorAll('.card').length : 0; } catch (e) { return 0; } });
      if (cards > 0) break;
      await page.waitForTimeout(300);
    }
    r.cards = cards;
    r.cardsMs = Date.now() - t0;
    await page.evaluate(() => { try { const d = document.querySelector('iframe.frame.active').contentDocument; const b = d.querySelector('#side .nv[data-u$="/feed/history"]'); if (b) b.click(); } catch (e) {} });
    await page.waitForTimeout(7000);
    r.history = await activeFrame();
    return r;
  })();

  // 4. TikTok hub + video
  out.tiktok = await (async () => {
    const r = {};
    await newTab();
    r.tapped = await tapTile('TikTok');
    const t0 = Date.now();
    let cards = 0;
    while (Date.now() - t0 < 14000) {
      cards = await page.evaluate(() => { try { const d = document.querySelector('iframe.frame.active').contentDocument; return d ? d.querySelectorAll('.card').length : 0; } catch (e) { return 0; } });
      if (cards > 0) break;
      await page.waitForTimeout(400);
    }
    r.cards = cards;
    r.cardsMs = Date.now() - t0;
    await page.waitForTimeout(4000);
    r.video = await page.evaluate(() => {
      try {
        const d = document.querySelector('iframe.frame.active').contentDocument;
        const v = d ? d.querySelector('video') : null;
        return v ? { paused: v.paused, muted: v.muted, t: Number(v.currentTime || 0).toFixed(1) } : '(no video)';
      } catch (e) { return '(x)'; }
    });
    return r;
  })();

  // 5. Games hub + Subway Surfers through the new server
  out.game = await (async () => {
    const r = {};
    await newTab();
    await page.evaluate(() => { const b = document.getElementById('exploreGames'); if (b) b.click(); });
    await page.waitForTimeout(600);
    r.cards = await page.evaluate(() => document.querySelectorAll('#ghGrid .gh-card').length);
    await page.evaluate(() => {
      const c = Array.from(document.querySelectorAll('#ghGrid .gh-card')).find((x) => (x.querySelector('strong') || {}).textContent === 'Subway Surfers');
      if (c) c.click();
    });
    const w = await waitForText(/Subway Surfers|404 not found/, 15000);
    r.ms = w.ms;
    r.frame = w.frame;
    return r;
  })();

  // 6. Twitch tile (old "p - Twitch" bug)
  out.twitch = await (async () => {
    const r = {};
    await newTab();
    r.tapped = await tapTile('Twitch');
    await page.waitForTimeout(8000);
    r.frame = await activeFrame();
    return r;
  })();

  // 7. Developer tools: status, instant message, flash, confetti
  await newTab();
  await page.evaluate(() => { const b = document.getElementById('settingsBtn'); if (b) b.click(); });
  await page.waitForTimeout(400);
  await page.evaluate(() => { const b = document.getElementById('devToolsBtn'); if (b) b.click(); });
  await page.waitForTimeout(600);
  out.dev = await page.evaluate(() => {
    const el = document.getElementById('devCmd');
    el.value = 'status';
    document.getElementById('devCmdRun').click();
    return { open: !!document.querySelector('#devPanel.show'), status: document.getElementById('devCmdNote').textContent };
  });
  out.msg = await page.evaluate(() => {
    const el = document.getElementById('devCmd');
    el.value = 'msg everyone chrome sim';
    document.getElementById('devCmdRun').click();
    const b = document.getElementById('xiesMsgBanner');
    return { banner: b ? b.textContent : '' };
  });
  out.flash = await page.evaluate(() => {
    document.getElementById('devFlashText').value = 'Chromebook sim';
    document.getElementById('devFlashSend').click();
    const f = document.getElementById('xiesFlash');
    return { flash: f ? f.textContent : '' };
  });
  out.errors = errs;
  await ctx.close();
} catch (e) {
  out.error = String((e && e.stack) || e).slice(0, 500);
}
await browser.close();
console.log('XIES_CB_SIM ' + JSON.stringify(out).slice(0, 14000));
