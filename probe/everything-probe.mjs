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
async function urlState() {
  return page.evaluate(() => ({
    url: (document.getElementById('urlInput') || {}).value || '',
    activeTab: ((document.querySelector('.tab-title.active') || {}).textContent || '').trim(),
    tabs: Array.from(document.querySelectorAll('.tab-title')).map((t) => (t.textContent || '').trim()).slice(0, 8),
    progress: (document.getElementById('progress') || {}).className || ''
  }));
}
async function newTab() {
  await page.evaluate(() => { const b = document.querySelector('.tab-add'); if (b) b.click(); });
  await page.waitForTimeout(400);
}
async function tapTile(name) {
  return page.evaluate((n) => {
    const t = Array.from(document.querySelectorAll('#tiles .tile')).find((x) => x.textContent.trim() === n);
    if (!t) return false;
    t.click();
    return true;
  }, name);
}
async function waitState(timeout) {
  const t0 = Date.now();
  let last = null;
  while (Date.now() - t0 < timeout) {
    last = await page.evaluate(() => {
      const f = document.querySelector('iframe.frame');
      return { active: (document.querySelector('.tab-title.active') || {}).textContent || '', progress: (document.getElementById('progress') || {}).className || '' };
    });
    if (last.progress.indexOf('on') < 0) return Date.now() - t0;
    await page.waitForTimeout(250);
  }
  return -1;
}
async function checkTile(name, waitMs) {
  await newTab();
  const r = { name: name };
  r.tapped = await tapTile(name);
  if (!r.tapped) return r;
  if (waitMs) await page.waitForTimeout(waitMs);
  r.waitDoneMs = await waitState(12000);
  r.url = await page.evaluate(() => (document.getElementById('urlInput') || {}).value || '');
  r.frame = await frameInfo();
  r.doc = await frameDoc();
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

  out.script = await page.evaluate(() => Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src')).filter((u) => /app\.js/.test(u)).join(','));
  out.home = await page.evaluate(() => ({
    tiles: Array.from(document.querySelectorAll('#tiles .tile')).map((t) => t.textContent.trim()),
    cb: !!document.getElementById('cb-defense'),
    cbTxt: (document.getElementById('cbBtn') || {}).textContent || ''
  }));

  const pre = await (async () => {
    const t0 = Date.now();
    while (Date.now() - t0 < 8000) {
      const n = await page.evaluate(() => document.querySelectorAll('#xiesPreloadHost iframe').length);
      if (n > 0) return Date.now() - t0;
      await page.waitForTimeout(200);
    }
    return -1;
  })();
  out.preloadAppearMs = pre;
  await page.waitForTimeout(5000);
  out.preload = await page.evaluate(() => {
    const host = document.getElementById('xiesPreloadHost');
    const list = host ? Array.from(host.querySelectorAll('iframe')) : [];
    list.forEach((f, i) => { if (!f.getAttribute('data-probe')) f.setAttribute('data-probe', 'p' + i); });
    return {
      n: list.length,
      srcs: list.map((f) => (f.getAttribute('src') || '').slice(0, 120)),
      bars: { loading: document.querySelectorAll('.tile.loading').length, done: document.querySelectorAll('.tile.done').length }
    };
  });
  out.preloadDocs = [];
  for (const h of await page.$$('#xiesPreloadHost iframe')) {
    const fr = await h.contentFrame();
    try {
      out.preloadDocs.push(await fr.evaluate(() => ({ t: document.title || '', r: document.readyState, x: String((document.body && document.body.innerText) || '').replace(/\s+/g, ' ').slice(0, 90) })));
    } catch (e) { out.preloadDocs.push({ err: String((e && e.message) || e).slice(0, 80) }); }
  }

  // Tap the first quick link straight from home (preloaded)
  out.exampleFromHome = await (async () => {
    const r = {};
    r.tapped = await tapTile('Example');
    r.waitDoneMs = await waitState(12000);
    r.url = await page.evaluate(() => (document.getElementById('urlInput') || {}).value || '');
    r.frame = await frameInfo();
    r.doc = await frameDoc();
    return r;
  })();

  out.tiles = [];
  for (const name of ['Wikipedia', 'Bing', 'Hacker News', 'W3Schools', 'MDN']) {
    out.tiles.push(await checkTile(name, 1200));
  }

  out.roblox = await checkTile('Roblox', 2500);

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
    r.watchWaitMs = await waitState(15000);
    await page.waitForTimeout(2500);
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
    await page.waitForTimeout(3500);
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
    r.list = await page.evaluate(() => ({
      open: !!document.querySelector('#gamesPanel.show'),
      cards: document.querySelectorAll('#ghGrid .gh-card').length,
      names: Array.from(document.querySelectorAll('#ghGrid .gh-card strong')).slice(0, 40).map((s) => s.textContent)
    }));
    await page.evaluate(() => {
      const c = Array.from(document.querySelectorAll('#ghGrid .gh-card')).find((x) => (x.querySelector('strong') || {}).textContent === 'Subway Surfers');
      if (c) c.click();
    });
    await page.waitForTimeout(2500);
    r.openWaitMs = await waitState(12000);
    r.url = await page.evaluate(() => (document.getElementById('urlInput') || {}).value || '');
    r.frame = await frameInfo();
    r.doc = await frameDoc();
    return r;
  })();

  // Movies, Music, Soundboard, Study, Quiz, Super AI, ReCloak, Looper
  out.panels = [];
  await newTab();
  for (const id of ['exploreMovies', 'exploreMusic', 'exploreSound', 'exploreEffects', 'studyBtn', 'quizBtn', 'aiBtn', 'exploreRecloak', 'exploreLooper']) {
    await page.evaluate((i) => { const b = document.getElementById(i); if (b) b.click(); }, id);
    await page.waitForTimeout(900);
    const st = await page.evaluate(() => {
      const vis = Array.from(document.querySelectorAll('section, div.settings')).filter((p) => /show|open/.test(p.className) && p.getAttribute('aria-hidden') !== 'true' && !p.hidden).map((p) => (p.id || p.className || p.tagName).toString().slice(0, 40));
      return {
        open: vis.slice(0, 8),
        cards: document.querySelectorAll('#mhScroll .mh-card').length,
        rows: document.querySelectorAll('#mhRows .mh-card').length,
        musicBtns: document.querySelectorAll('[id^="mu" i] button, .mu-row, #musicPanel button').length,
        soundBtns: document.body.querySelectorAll('button.sound-key').length,
        aiTitle: (document.getElementById('aiTitle') || {}).textContent || '',
        studyTime: (document.getElementById('studyTime') || {}).textContent || '',
        quizOpen: !!document.querySelector('#quizPanel:not([aria-hidden="true"])')
      };
    });
    out.panels.push({ id: id, st: st });
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(300);
  }

  // Study timer start/pause/reset
  await page.evaluate(() => { const b = document.getElementById('studyBtn'); if (b) b.click(); });
  await page.waitForTimeout(500);
  await page.evaluate(() => { const b = document.getElementById('studyStart'); if (b) b.click(); });
  await page.waitForTimeout(1500);
  out.studyRunning = await page.evaluate(() => (document.getElementById('studyTime') || {}).textContent || '');
  await page.evaluate(() => { const b = document.getElementById('studyReset'); if (b) b.click(); });
  await page.waitForTimeout(400);
  out.studyReset = await page.evaluate(() => (document.getElementById('studyTime') || {}).textContent || '');
  await page.keyboard.press('Escape').catch(() => {});

  // Tab switch pauses the old tab's video
  out.switchPause = await (async () => {
    const r = {};
    const tabsBefore = await page.evaluate(() => Array.from(document.querySelectorAll('.tab-title')).map((t) => t.textContent.trim()));
    r.tabs = tabsBefore.length;
    const idx = tabsBefore.findIndex((t) => /tiktok/i.test(t));
    const ytIdx = tabsBefore.findIndex((t) => /youtube/i.test(t) && t.length < 10);
    if (idx >= 0 && ytIdx >= 0) {
      await page.evaluate((i) => { const ts = document.querySelectorAll('.tab-title'); if (ts[i]) ts[i].click(); }, idx);
      await page.waitForTimeout(1200);
      r.tt = await page.evaluate(() => { try { const vs = Array.from(document.querySelector('iframe.frame').contentDocument.querySelectorAll('video')); return vs.slice(0, 2).map((v) => ({ paused: v.paused, t: Number(v.currentTime || 0).toFixed(1) })); } catch (e) { return '(x)'; } });
      await page.evaluate((i) => { const ts = document.querySelectorAll('.tab-title'); if (ts[i]) ts[i].click(); }, ytIdx);
      await page.waitForTimeout(1200);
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
console.log('XIES_ALL ' + JSON.stringify(out).slice(0, 16000));
