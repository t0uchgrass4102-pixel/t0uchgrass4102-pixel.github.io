import { chromium } from 'playwright';

const BASE = 'https://t0uchgrass4102-pixel.github.io';
const HOME = BASE + '/ai/?v=170&b=1';
const UA = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

async function waitLive() {
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    try {
      const r = await fetch(BASE + '/version.json?t=' + Date.now(), { cache: 'no-store' });
      if (r.ok) {
        const j = await r.json();
        if (j && String(j.version || '').indexOf('.170') > 0) return true;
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

  // Open Developer tools
  await page.evaluate(() => { const b = document.getElementById('settingsBtn'); if (b) b.click(); });
  await page.waitForTimeout(500);
  await page.evaluate(() => { const b = document.getElementById('devToolsBtn'); if (b) b.click(); });
  await page.waitForTimeout(700);
  out.devOpen = await page.evaluate(() => ({
    panel: !!document.querySelector('#devPanel.show'),
    cmd: !!document.getElementById('devCmd'),
    flash: !!document.getElementById('devFlashText'),
    confetti: !!document.getElementById('devConfetti'),
    note: (document.getElementById('devCmdNote') || {}).textContent || ''
  }));

  // Command: status
  out.status = await page.evaluate(() => {
    const el = document.getElementById('devCmd');
    el.value = 'status';
    document.getElementById('devCmdRun').click();
    return document.getElementById('devCmdNote').textContent;
  });
  await page.waitForTimeout(300);
  out.status2 = await page.evaluate(() => document.getElementById('devCmdNote').textContent);

  // Command: help
  out.help = await page.evaluate(() => {
    const el = document.getElementById('devCmd');
    el.value = 'help';
    document.getElementById('devCmdRun').click();
    return document.getElementById('devCmdNote').textContent;
  });

  // Command: confetti (instant)
  out.confetti = await page.evaluate(() => {
    const el = document.getElementById('devCmd');
    el.value = 'confetti';
    document.getElementById('devCmdRun').click();
    return { has: !!document.getElementById('xiesConfetti'), note: document.getElementById('devCmdNote').textContent };
  });
  await page.waitForTimeout(300);
  out.confettiNote = await page.evaluate(() => document.getElementById('devCmdNote').textContent);

  // Command: msg everyone (instant banner)
  out.msg = await page.evaluate(() => {
    const el = document.getElementById('devCmd');
    el.value = 'msg everyone hello from the probe';
    document.getElementById('devCmdRun').click();
    const b = document.getElementById('xiesMsgBanner');
    return { has: !!b, text: b ? b.textContent : '', note: document.getElementById('devCmdNote').textContent };
  });
  await page.waitForTimeout(1200);
  out.msgSent = await page.evaluate(() => ({
    banner: !!document.getElementById('xiesMsgBanner'),
    sent: document.getElementById('devSent') ? document.getElementById('devSent').textContent.slice(0, 160) : ''
  }));

  // Flash button (instant overlay)
  out.flash = await page.evaluate(() => {
    document.getElementById('devFlashText').value = 'Flash test — hi Xies';
    document.getElementById('devFlashSend').click();
    const f = document.getElementById('xiesFlash');
    return { has: !!f, text: f ? f.textContent : '', note: document.getElementById('devCmdNote').textContent };
  });

  // Worker module: /p/ keeps the site's own path
  try {
    const mod = await import('../server/worker.js');
    const res = await mod.default.fetch(new Request('https://xies.test/p/https://example.com/'));
    const html = await res.text();
    out.worker = { status: res.status, len: html.length, toPath: html.includes('function toPath'), replace: html.includes('history.replaceState(history.state'), pathPatch: html.includes('arguments[2]=toPath(u)') };
  } catch (e) { out.worker = { err: String((e && e.message) || e).slice(0, 160) }; }

  // Browser run of the worker page: does the path become the site's own path?
  try {
    const mod2 = await import('../server/worker.js');
    await ctx.route('https://xies.test/**', async (route) => {
      const req = route.request();
      const rt = req.resourceType();
      if (rt === 'image' || rt === 'font' || rt === 'media') { await route.fulfill({ status: 204, body: '' }); return; }
      try {
        const r = await mod2.default.fetch(new Request(req.url(), { method: req.method(), headers: req.headers() }));
        const buf = Buffer.from(await r.arrayBuffer());
        const h = {};
        r.headers.forEach((v, k) => { h[k] = v; });
        await route.fulfill({ status: r.status, headers: h, body: buf });
      } catch (e) { await route.fulfill({ status: 502, body: '' }); }
    });
    const p2 = await ctx.newPage();
    await p2.goto('https://xies.test/p/https://en.wikipedia.org/wiki/Main_Page', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {});
    await p2.waitForTimeout(5000);
    out.pathTest = await p2.evaluate(() => ({ path: location.pathname, title: document.title.slice(0, 80), text: String((document.body && document.body.innerText) || '').replace(/\s+/g, ' ').slice(0, 100) })).catch((e) => ({ err: String((e && e.message) || e).slice(0, 100) }));
    await p2.close();
  } catch (e) { out.pathTest = { err: String((e && e.message) || e).slice(0, 160) }; }

  out.errors = errs;
  await ctx.close();
} catch (e) {
  out.error = String((e && e.stack) || e).slice(0, 600);
}
await browser.close();
console.log('XIES_170 ' + JSON.stringify(out).slice(0, 15000));
