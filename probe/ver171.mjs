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
page.on('pageerror', (e) => { if (errs.length < 10) errs.push(String((e && e.message) || e).slice(0, 140)); });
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
  await page.evaluate(() => { const b = document.getElementById('settingsBtn'); if (b) b.click(); });
  await page.waitForTimeout(400);
  await page.evaluate(() => { const b = document.getElementById('devToolsBtn'); if (b) b.click(); });
  await page.waitForTimeout(600);
  out.msg = await page.evaluate(() => {
    const el = document.getElementById('devCmd');
    el.value = 'msg everyone hi 171';
    document.getElementById('devCmdRun').click();
    const b = document.getElementById('xiesMsgBanner');
    return { banner: b ? b.textContent : '', note: document.getElementById('devCmdNote').textContent };
  });
  await page.waitForTimeout(2500);
  out.after = await page.evaluate(() => ({
    note: document.getElementById('devCmdNote').textContent,
    sent: document.getElementById('devSent') ? document.getElementById('devSent').textContent.slice(0, 140) : ''
  }));
  out.errors = errs;
  await ctx.close();
} catch (e) { out.error = String((e && e.stack) || e).slice(0, 400); }
await browser.close();
console.log('XIES_171 ' + JSON.stringify(out).slice(0, 6000));
