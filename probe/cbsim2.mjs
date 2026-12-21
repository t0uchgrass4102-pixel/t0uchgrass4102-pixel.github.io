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
page.on('pageerror', (e) => { if (errs.length < 30) errs.push(String((e && e.message) || e).slice(0, 140)); });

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
  await page.waitForTimeout(1500);

  out.css = await page.evaluate(() => {
    const st = document.getElementById('cb-defense');
    const t = st ? st.textContent : '';
    return {
      has: !!st,
      iter: t.includes('animation-iteration-count:1'),
      noCv: t.indexOf('content-visibility') < 0,
      barStill: t.includes('.tile.loading .tile-bar i{animation:none'),
      progStill: t.includes('.progress.on::before{animation:none')
    };
  });

  await page.waitForTimeout(6500);
  out.preloadN = await page.evaluate(() => document.querySelectorAll('iframe.xies-preload-frame').length);
  out.preloadFnaf = await page.evaluate(() => {
    const l = Array.from(document.querySelectorAll('iframe.xies-preload-frame')).map((f) => (f.getAttribute('src') || '').slice(-40));
    return l;
  });

  // YouTube hub (light) + History
  await page.evaluate(() => { const b = document.querySelector('.tab-add'); if (b) b.click(); });
  await page.waitForTimeout(350);
  await page.evaluate(() => {
    const t = Array.from(document.querySelectorAll('#tiles .tile')).find((x) => (x.lastElementChild.textContent || '').trim() === 'YouTube');
    if (t) t.click();
  });
  const t0 = Date.now();
  let cards = 0;
  while (Date.now() - t0 < 12000) {
    cards = await page.evaluate(() => { try { const d = document.querySelector('iframe.frame.active').contentDocument; return d ? d.querySelectorAll('.card').length : 0; } catch (e) { return 0; } });
    if (cards > 0) break;
    await page.waitForTimeout(300);
  }
  out.ytCards = cards;
  out.ytLight = await page.evaluate(() => {
    try { const d = document.querySelector('iframe.frame.active').contentDocument; return { light: d.body.classList.contains('light'), cv: d.body.innerHTML.indexOf('content-visibility') >= 0 }; } catch (e) { return '(x)'; }
  });

  // Twitch tile through the server (was: window.__tcfapi is not a function)
  const beforeTw = errs.length;
  await page.evaluate(() => { const b = document.querySelector('.tab-add'); if (b) b.click(); });
  await page.waitForTimeout(350);
  await page.evaluate(() => {
    const t = Array.from(document.querySelectorAll('#tiles .tile')).find((x) => (x.lastElementChild.textContent || '').trim() === 'Twitch');
    if (t) t.click();
  });
  await page.waitForTimeout(9000);
  out.twitchErrs = errs.slice(beforeTw);
  out.twitch = await page.evaluate(() => {
    const f = document.querySelector('iframe.frame.active');
    return { src: f ? (f.getAttribute('src') || '').slice(0, 80) : '', title: (document.getElementById('urlInput') || {}).value || '' };
  });

  out.errors = errs;
  await ctx.close();
} catch (e) {
  out.error = String((e && e.stack) || e).slice(0, 500);
}
await browser.close();
console.log('XIES_172 ' + JSON.stringify(out).slice(0, 12000));
