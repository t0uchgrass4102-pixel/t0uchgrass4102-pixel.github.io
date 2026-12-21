import { chromium } from 'playwright';

const base = 'https://t0uchgrass4102-pixel.github.io/ai/?v=162&b=1';
const UA = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

async function frameState(page) {
  return await page.evaluate(() => {
    const list = [];
    document.querySelectorAll('iframe').forEach((f, i) => {
      if (f.className.indexOf('frame') < 0) return;
      const o = { i, cls: f.className, src: f.getAttribute('src'), srclen: (f.getAttribute('srcdoc') || '').length, sandbox: (f.getAttribute('sandbox') || '').slice(0, 40), vis: getComputedStyle(f).visibility, disp: getComputedStyle(f).display };
      try {
        const d = f.contentDocument;
        o.docUrl = d ? d.URL : null;
        o.title = d ? d.title : null;
        o.text = d && d.body ? String(d.body.innerText || '').replace(/\s+/g, ' ').slice(0, 80) : null;
        o.cards = d ? d.querySelectorAll('.card').length : 0;
        o.ready = d ? d.readyState : null;
      } catch (e) { o.err = String((e && e.message) || e); }
      list.push(o);
    });
    return { tabs: Array.from(document.querySelectorAll('.tab-title')).map((t) => t.textContent), url: (document.getElementById('urlInput') || {}).value || '', frames: list };
  });
}

async function openApp(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, userAgent: UA });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (logs.length < 25 && m.type() === 'error') logs.push('CONSOLE ' + m.text().slice(0, 200)); });
  page.on('pageerror', (e) => { if (logs.length < 25) logs.push('PAGEERROR ' + String((e && e.message) || e).slice(0, 200)); });
  await page.goto(base, { waitUntil: 'load', timeout: 90000 });
  await page.evaluate(() => {
    try {
      localStorage.setItem('xies_rc_email', 't0uchgrass4102@gmail.com');
      localStorage.setItem('xies_rc_access', JSON.stringify({ tier: 'A', source: 'owner', label: 'Owner', at: Date.now(), expiresAt: 0 }));
      localStorage.setItem('xies_cookie_choice', 'accepted');
      localStorage.setItem('xies_cb_mode', '1');
    } catch (e) {}
  });
  await page.reload({ waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(1600);
  return { ctx, page, logs };
}

async function go(page, url, waitMs) {
  await page.fill('#urlInput', url);
  await page.click('.urlform .go');
  await page.waitForTimeout(waitMs || 4000);
}

const browser = await chromium.launch({ headless: true });
const results = {};

// A: fresh tab, type youtube home
try {
  const { ctx, page, logs } = await openApp(browser);
  await go(page, 'https://www.youtube.com/', 4000);
  results.A_fresh_type = { state: await frameState(page), logs };
  await ctx.close();
} catch (e) { results.A_fresh_type = { error: String(e).slice(0, 300) }; }

// A2: fresh tab, click the YouTube quick link tile
try {
  const { ctx, page, logs } = await openApp(browser);
  await page.evaluate(() => {
    const tiles = Array.from(document.querySelectorAll('.tile'));
    const yt = tiles.find((t) => t.textContent && t.textContent.trim() === 'YouTube');
    if (yt) yt.click();
  });
  await page.waitForTimeout(4000);
  results.A2_fresh_tile = { state: await frameState(page), logs };
  await ctx.close();
} catch (e) { results.A2_fresh_tile = { error: String(e).slice(0, 300) }; }

// B: open a proxied page first (frame.src gets set), then youtube home
try {
  const { ctx, page, logs } = await openApp(browser);
  await go(page, 'https://example.com/', 3000);
  const mid = await frameState(page);
  await go(page, 'https://www.youtube.com/', 4000);
  results.B_after_example = { mid, state: await frameState(page), logs };
  await ctx.close();
} catch (e) { results.B_after_example = { error: String(e).slice(0, 300) }; }

// C: watch page first, then youtube home
try {
  const { ctx, page, logs } = await openApp(browser);
  await go(page, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 3500);
  const mid = await frameState(page);
  await go(page, 'https://www.youtube.com/', 4000);
  results.C_after_watch = { mid, state: await frameState(page), logs };
  await ctx.close();
} catch (e) { results.C_after_watch = { error: String(e).slice(0, 300) }; }

await browser.close();
console.log('PROBE2 ' + JSON.stringify(results).slice(0, 15000));
