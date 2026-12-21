import { chromium } from 'playwright';

const base = 'https://t0uchgrass4102-pixel.github.io/ai/?v=166&b=1';
const PHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const CHROMEBOOK_UA = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

async function waitFor(page, fn, arg, timeout) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try {
      const v = await page.evaluate(fn, arg);
      if (v) return { ms: Date.now() - t0, value: v };
    } catch (e) {}
    await page.waitForTimeout(120);
  }
  return { ms: -1, value: null };
}

async function submit(page, url) {
  await page.evaluate((u) => {
    const el = document.getElementById('urlInput');
    el.value = u;
    const f = document.getElementById('urlForm');
    if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  }, url);
}

async function run(browser, name, viewport, ua, chromebook) {
  const out = { name };
  const ctx = await browser.newContext({ viewport, userAgent: ua });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => { if (errs.length < 10) errs.push(String((e && e.message) || e).slice(0, 140)); });
  await page.goto(base, { waitUntil: 'load', timeout: 60000 }).catch(() => {});
  await page.evaluate((cb) => {
    try {
      localStorage.setItem('xies_rc_email', 't0uchgrass4102@gmail.com');
      localStorage.setItem('xies_rc_access', JSON.stringify({ tier: 'A', source: 'owner', label: '', at: Date.now(), expiresAt: 0 }));
      localStorage.setItem('xies_cookie_choice', 'accepted');
      if (cb) localStorage.setItem('xies_cb_mode', '1'); else localStorage.removeItem('xies_cb_mode');
    } catch (e) {}
  }, chromebook);
  await page.reload({ waitUntil: 'load', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(900);

  // 1. YouTube hub: how long until the trending cards show
  await submit(page, 'https://www.youtube.com/');
  out.youtubeHub = await waitFor(page, () => {
    try {
      const d = document.querySelector('iframe.frame').contentDocument;
      const n = d.querySelectorAll('.card').length;
      return n > 0 ? n : 0;
    } catch (e) { return 0; }
  }, null, 10000);

  // 2. TikTok For You: how long until the cards show
  await submit(page, 'https://www.tiktok.com/');
  out.tiktokHub = await waitFor(page, () => {
    try {
      const d = document.querySelector('iframe.frame').contentDocument;
      const n = d.querySelectorAll('.card').length;
      return n > 0 ? n : 0;
    } catch (e) { return 0; }
  }, null, 12000);

  // 3. Roblox: how long until the proxied page is asked for
  await submit(page, 'https://www.roblox.com/');
  out.roblox = await waitFor(page, () => {
    const f = document.querySelector('iframe.frame');
    const s = f.getAttribute('src') || '';
    return s.indexOf('/p/https://www.roblox.com') >= 0 ? s.slice(0, 60) : '';
  }, null, 12000);

  // 4. Super AI panel: title, Super level and the Super option
  await page.evaluate(() => { try { document.getElementById('aiBtn').click(); } catch (e) {} });
  await page.waitForTimeout(500);
  out.superAI = await page.evaluate(() => {
    const sel = document.getElementById('aiStrengthQuick');
    const titles = [];
    let t = null;
    try { t = document.querySelector('iframe.frame').contentDocument; } catch (e) {}
    if (t) {
      const st = t.getElementById('ytw');
      if (st && st.textContent) titles.push('ytw');
    }
    const aiTitle = document.getElementById('aiTitle');
    return {
      title: aiTitle ? aiTitle.textContent : '',
      foot: (document.getElementById('aiFoot') || {}).textContent || '',
      selected: sel ? sel.value : '',
      hasSuper: sel ? !!sel.querySelector('option[value="super"]') : false
    };
  });
  await page.evaluate(() => { try { document.getElementById('aiClose').click(); } catch (e) {} });
  out.errors = errs;
  await ctx.close();
  return out;
}

const browser = await chromium.launch({ headless: true });
const results = {};
try {
  results.phone = await run(browser, 'phone', { width: 390, height: 844 }, PHONE_UA, false);
} catch (e) { results.phone = { error: String(e).slice(0, 300) }; }
try {
  results.chromebook = await run(browser, 'chromebook', { width: 1366, height: 768 }, CHROMEBOOK_UA, true);
} catch (e) { results.chromebook = { error: String(e).slice(0, 300) }; }
const dYT = (results.chromebook.youtubeHub || {}).ms - (results.phone.youtubeHub || {}).ms;
const dTT = (results.chromebook.tiktokHub || {}).ms - (results.phone.tiktokHub || {}).ms;
results.compare = { youtubeDiffMs: dYT, tiktokDiffMs: dTT };
console.log('XIES_SIM ' + JSON.stringify(results).slice(0, 8000));
await browser.close();
