import { chromium } from 'playwright';

const base = 'https://t0uchgrass4102-pixel.github.io/ai/?v=163&b=1';
const UA_CHROMEBOOK = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, userAgent: UA_CHROMEBOOK });
const page = await ctx.newPage();
const reqlog = [];
const push = (s) => { if (reqlog.length < 120) reqlog.push(String(s).slice(0, 220)); };
page.on('response', (r) => {
  const u = r.url();
  if (/workers\.dev|tiktok|youtube|roblox|invidious|piped|allorigins|cors\.dev|jina/.test(u)) push(r.status() + ' ' + u);
});
page.on('requestfailed', (r) => push('FAIL ' + r.url() + ' ' + ((r.failure() && r.failure().errorText) || '')));
page.on('console', (m) => { if (m.type() === 'error') push('CONSOLE ' + m.text()); });
page.on('pageerror', (e) => push('PAGEERROR ' + String((e && e.message) || e)));

await page.goto(base, { waitUntil: 'load', timeout: 60000 }).catch(() => {});
await page.evaluate(() => {
  try {
    localStorage.setItem('xies_rc_email', 't0uchgrass4102@gmail.com');
    localStorage.setItem('xies_rc_access', JSON.stringify({ tier: 'A', source: 'owner', label: '', at: Date.now(), expiresAt: 0 }));
    localStorage.setItem('xies_cookie_choice', 'accepted');
    localStorage.setItem('xies_cb_mode', '1');
  } catch (e) {}
});
await page.reload({ waitUntil: 'load', timeout: 60000 }).catch(() => {});
await page.waitForTimeout(1500);

const out = {};
out.init = await page.evaluate(() => ({
  pill: (document.querySelector('#srvPillVer') || {}).textContent || '',
  cbText: (document.getElementById('cbBtn') || {}).textContent || '',
  htmlClass: document.documentElement.className,
  join: (document.getElementById('joinLock') || {}).className || '',
  frameSandbox: document.querySelector('iframe.frame') ? document.querySelector('iframe.frame').getAttribute('sandbox') : 'no-frame'
}));

async function nav(url, wait) {
  await page.evaluate((u) => {
    const el = document.getElementById('urlInput');
    el.value = u;
    const f = document.getElementById('urlForm');
    if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  }, url);
  await page.waitForTimeout(wait);
}

// YouTube hub then watch page
await nav('https://www.youtube.com/', 3500);
out.ytHub = await page.evaluate(() => {
  const f = document.querySelector('iframe.frame');
  const o = { cls: f.className, sandbox: f.getAttribute('sandbox'), src: f.getAttribute('src'), cards: 0, text: '' };
  try { const d = f.contentDocument; o.cards = d.querySelectorAll('.card').length; o.text = String(d.body.innerText || '').replace(/\s+/g, ' ').slice(0, 60); } catch (e) { o.err = e.message; }
  return o;
});
await page.evaluate(() => {
  const f = document.querySelector('iframe.frame');
  try {
    const d = f.contentDocument;
    const c = d.querySelector('.card');
    if (c) c.click();
  } catch (e) {}
});
await page.waitForTimeout(4500);
out.ytWatch = await page.evaluate(() => {
  const f = document.querySelector('iframe.frame');
  const o = { cls: f.className, sandbox: f.getAttribute('sandbox'), src: (f.getAttribute('src') || '').slice(0, 140), srclen: (f.getAttribute('srcdoc') || '').length };
  try {
    const d = f.contentDocument;
    o.docUrl = d.URL;
    o.title = d.title;
    const yp = d.getElementById('ytp');
    o.ytpSrc = yp ? (yp.getAttribute('src') || '').slice(0, 160) : null;
    o.ytw = (d.getElementById('ytw') || {}).href || '';
    o.bodyText = String(d.body.innerText || '').slice(0, 60);
  } catch (e) { o.err = e.message; }
  return o;
});
// leave YouTube
await page.evaluate(() => { const b = document.getElementById('backBtn'); if (b) b.click(); });
await page.waitForTimeout(2500);
out.ytBack = await page.evaluate(() => {
  const f = document.querySelector('iframe.frame');
  const o = { sandbox: f.getAttribute('sandbox'), src: f.getAttribute('src'), cards: 0, cb: (document.getElementById('cbBtn') || {}).textContent || '' };
  try { const d = f.contentDocument; o.cards = d.querySelectorAll('.card').length; } catch (e) { o.err = e.message; }
  return o;
});

// TikTok hub
await nav('https://www.tiktok.com/', 5000);
out.ttHub = await page.evaluate(() => {
  const f = document.querySelector('iframe.frame');
  const o = { sandbox: f.getAttribute('sandbox'), src: f.getAttribute('src'), srclen: (f.getAttribute('srcdoc') || '').length };
  try {
    const d = f.contentDocument;
    o.cards = d.querySelectorAll('.card').length;
    o.videos = Array.from(d.querySelectorAll('video')).slice(0, 3).map((v) => ({
      src: (v.getAttribute('src') || '').slice(0, 150),
      ready: v.readyState,
      paused: v.paused,
      t: Number(v.currentTime || 0).toFixed(2),
      err: v.error ? (v.error.message || v.error.code) : null
    }));
    o.text = String(d.body.innerText || '').replace(/\s+/g, ' ').slice(0, 50);
  } catch (e) { o.err = e.message; }
  return o;
});

// Roblox
await nav('https://www.roblox.com/', 6000);
out.roblox = await page.evaluate(() => {
  const f = document.querySelector('iframe.frame');
  const o = { cls: f.className, sandbox: (f.getAttribute('sandbox') || '').slice(0, 60), src: (f.getAttribute('src') || '').slice(0, 140), srclen: (f.getAttribute('srcdoc') || '').length };
  try { const d = f.contentDocument; o.docUrl = d.URL; o.title = d.title; o.text = String(d.body.innerText || '').replace(/\s+/g, ' ').slice(0, 80); } catch (e) { o.err = e.message; }
  return o;
});

// Server health straight from the browser
out.health = await page.evaluate(async () => {
  const res = {};
  const servers = ['https://xies.t0uchgrass-4102.workers.dev', 'https://xies-backup.t0uchgrass-4102.workers.dev'];
  for (const s of servers) {
    try {
      const r = await fetch(s + '/health', { cache: 'no-store' });
      res[s] = r.status + ' ' + String(await r.text()).slice(0, 40);
    } catch (e) { res[s] = 'ERR ' + String((e && e.message) || e); }
  }
  return res;
});

out.reqlog = reqlog.slice(-50);
console.log('CHROMEBOOK_SIM ' + JSON.stringify(out).slice(0, 17000));
await browser.close();
