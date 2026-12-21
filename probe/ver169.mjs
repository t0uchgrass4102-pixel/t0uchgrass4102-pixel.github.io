import { chromium } from 'playwright';

const BASE = 'https://t0uchgrass4102-pixel.github.io';
const HOME = BASE + '/ai/?v=169&b=1';
const UA = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

async function waitLive() {
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    try {
      const r = await fetch(BASE + '/version.json?t=' + Date.now(), { cache: 'no-store' });
      if (r.ok) {
        const j = await r.json();
        if (j && String(j.version || '').indexOf('.169') > 0) return true;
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
page.on('pageerror', (e) => { if (errs.length < 20) errs.push(String((e && e.message) || e).slice(0, 160)); });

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
    return { src: (f.getAttribute('src') || '').slice(0, 130), probe: f.getAttribute('data-probe') || '', cls: f.className };
  });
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
async function waitText(re, timeout) {
  const t0 = Date.now();
  let last = null;
  while (Date.now() - t0 < timeout) {
    last = await activeFrameDoc();
    if (last && last.text && re.test(last.text)) return { ms: Date.now() - t0, doc: last };
    await page.waitForTimeout(80);
  }
  return { ms: -1, doc: last };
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
    const list = Array.from(document.querySelectorAll('iframe.xies-preload-frame'));
    list.forEach((f, i) => { if (!f.getAttribute('data-probe')) f.setAttribute('data-probe', 'p' + i); });
    return list.length;
  });

  // 1. Tap Roblox straight from the preloaded home: does it stay loaded (no reload)?
  out.robloxAdopt = await (async () => {
    const r = {};
    r.tapped = await tapTile('Roblox');
    const w = await waitText(/About Us Jobs|Roblox/, 15000);
    r.ms = w.ms;
    r.attrs = await activeFrameAttrs();
    r.doc = w.doc;
    return r;
  })();

  // 2. An error page from the first server: does Xies move on to the next server?
  let hits = 0;
  await ctx.route(/xies\.t0uchgrass-4102\.workers\.dev\/p\/https:\/\/example\.com\//, async (route) => {
    hits++;
    if (hits <= 1) {
      await route.fulfill({ status: 502, contentType: 'text/plain', body: 'Bad gateway: test error page' });
      return;
    }
    await route.continue();
  });
  out.errorRetry = await (async () => {
    const r = {};
    await newTab();
    r.tapped = await tapTile('Example');
    const w = await waitText(/Example Domain|documentation examples/, 14000);
    r.ms = w.ms;
    r.attrs = await activeFrameAttrs();
    r.doc = w.doc;
    r.hits = hits;
    return r;
  })();
  await ctx.unroute(/xies\.t0uchgrass-4102\.workers\.dev\/p\/https:\/\/example\.com\//);

  // 3. YouTube hub guide: History
  out.ytHistory = await (async () => {
    const r = {};
    await newTab();
    await tapTile('YouTube');
    const t0 = Date.now();
    let cards = 0;
    while (Date.now() - t0 < 12000) {
      cards = await page.evaluate(() => { try { const d = document.querySelector('iframe.frame.active').contentDocument; return d ? d.querySelectorAll('.card').length : 0; } catch (e) { return 0; } });
      if (cards > 0) break;
      await page.waitForTimeout(250);
    }
    r.cards = cards;
    await page.evaluate(() => { try { const d = document.querySelector('iframe.frame.active').contentDocument; const b = d.querySelector('#side .nv[data-u$="/feed/history"]'); if (b) b.click(); } catch (e) {} });
    await page.waitForTimeout(7000);
    r.attrs = await activeFrameAttrs();
    r.doc = await activeFrameDoc();
    return r;
  })();

  // 4. Raw endpoints in another page: /p/ vs /game vs /page
  const raw = await ctx.newPage();
  out.raw = {};
  for (const [name, url] of [
    ['p_poki', 'https://xies.t0uchgrass-4102.workers.dev/p/https://poki.com/en/g/subway-surfers'],
    ['game_poki', 'https://xies.t0uchgrass-4102.workers.dev/game?url=https://poki.com/en/g/subway-surfers'],
    ['p_yt_history', 'https://xies.t0uchgrass-4102.workers.dev/p/https://www.youtube.com/feed/history']
  ]) {
    try {
      await raw.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {});
      await raw.waitForTimeout(7000);
      out.raw[name] = await raw.evaluate(() => ({ title: document.title, text: String((document.body && document.body.innerText) || '').replace(/\s+/g, ' ').slice(0, 180), url: location.href.slice(0, 110) })).catch(() => ({ err: 'x' }));
    } catch (e) { out.raw[name] = { err: String((e && e.message) || e).slice(0, 100) }; }
  }
  await raw.close();

  out.errors = errs;
  await ctx.close();
} catch (e) {
  out.error = String((e && e.stack) || e).slice(0, 600);
}
await browser.close();
console.log('XIES_169 ' + JSON.stringify(out).slice(0, 15000));
