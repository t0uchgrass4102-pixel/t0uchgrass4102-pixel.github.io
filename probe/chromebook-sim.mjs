import { chromium } from 'playwright';

const base = 'https://t0uchgrass4102-pixel.github.io/ai/?v=163&b=1';
const UA_CHROMEBOOK = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

const browser = await chromium.launch({ headless: true });
const results = {};

async function frameReport(page) {
  const out = [];
  for (const f of page.frames()) {
    const o = { url: String(f.url()).slice(0, 140) };
    try {
      o.title = await f.evaluate(() => document.title || '').catch(() => '');
      o.text = await f.evaluate(() => String(document.body ? document.body.innerText : '').replace(/\s+/g, ' ').slice(0, 110)).catch(() => '');
      o.videos = await f.evaluate(() => Array.from(document.querySelectorAll('video')).slice(0, 2).map((v) => ({ src: (v.currentSrc || v.getAttribute('src') || '').slice(0, 90), ready: v.readyState, paused: v.paused, muted: v.muted, t: Number(v.currentTime || 0).toFixed(2) }))).catch(() => []);
    } catch (e) { o.err = String((e && e.message) || e).slice(0, 120); }
    out.push(o);
  }
  return out;
}

async function runScenario(name, blockPatterns) {
  const out = { name };
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, userAgent: UA_CHROMEBOOK });
  const page = await ctx.newPage();
  const bad = [];
  if (blockPatterns && blockPatterns.length) {
    for (const pat of blockPatterns) {
      await ctx.route(pat, (route) => route.abort('failed'));
    }
  }
  page.on('response', (r) => {
    const s = r.status();
    const u = r.url();
    if (s >= 400 && bad.length < 40 && !/favicon|gstatic/.test(u)) bad.push(s + ' ' + u.slice(0, 150));
  });
  page.on('requestfailed', (r) => {
    const u = r.url();
    if (bad.length < 40 && !/tiktokcdn|googlevideo|ytimg|googleusercontent|workers\.dev\/p\/https:\/\/fonts/.test(u)) bad.push('FAIL ' + u.slice(0, 130) + ' ' + ((r.failure() && r.failure().errorText) || ''));
  });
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
  await page.waitForTimeout(1200);

  async function nav(url, wait) {
    await page.evaluate((u) => {
      const el = document.getElementById('urlInput');
      el.value = u;
      const f = document.getElementById('urlForm');
      if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }, url);
    await page.waitForTimeout(wait);
  }

  // YouTube hub → watch page: does the YouTube embed frame really load?
  await nav('https://www.youtube.com/', 3500);
  out.ytHubCards = await page.evaluate(() => {
    try { return document.querySelector('iframe.frame').contentDocument.querySelectorAll('.card').length; } catch (e) { return 'ERR'; }
  });
  await page.evaluate(() => { try { document.querySelector('iframe.frame').contentDocument.querySelector('.card').click(); } catch (e) {} });
  await page.waitForTimeout(5000);
  out.ytWatchMain = await page.evaluate(() => {
    const f = document.querySelector('iframe.frame');
    let o = { src: (f.getAttribute('src') || '').slice(0, 100), sandbox: f.getAttribute('sandbox') };
    try {
      const d = f.contentDocument;
      const yp = d.getElementById('ytp');
      o.embedSrc = yp ? (yp.getAttribute('src') || '').slice(0, 110) : null;
    } catch (e) { o.err = e.message; }
    return o;
  });
  out.ytWatchFrames = (await frameReport(page)).filter((f) => /youtube|yt\.html|srcdoc/.test(f.url + (f.title || '')) || (f.videos && f.videos.length)).slice(0, 6);
  await page.evaluate(() => { try { document.getElementById('backBtn').click(); } catch (e) {} });
  await page.waitForTimeout(2200);

  // TikTok hub: do videos actually play (and with sound or muted)?
  await nav('https://www.tiktok.com/', 4500);
  out.ttHub = await page.evaluate(() => {
    const f = document.querySelector('iframe.frame');
    let o = {};
    try {
      const d = f.contentDocument;
      const vs = Array.from(d.querySelectorAll('video')).slice(0, 3);
      o.videos = vs.map((v) => ({ ready: v.readyState, paused: v.paused, muted: v.muted, t: Number(v.currentTime || 0).toFixed(2), src: (v.currentSrc || v.getAttribute('src') || '').slice(0, 80) }));
    } catch (e) { o.err = e.message; }
    return o;
  });

  // Roblox: does the proxied page load?
  await nav('https://www.roblox.com/', 6500);
  out.robloxMain = await page.evaluate(() => {
    const f = document.querySelector('iframe.frame');
    return { src: (f.getAttribute('src') || '').slice(0, 110), sandbox: (f.getAttribute('sandbox') || '').slice(0, 50), srclen: (f.getAttribute('srcdoc') || '').length };
  });
  out.robloxFrames = (await frameReport(page)).filter((f) => /roblox|workers\.dev\/p\//.test(f.url)).slice(0, 5);

  out.bad = bad.slice(0, 30);
  await ctx.close();
  return out;
}

try { results.normal = await runScenario('normal'); } catch (e) { results.normal = { err: String(e).slice(0, 300) }; }
try { results.noWorkers = await runScenario('no-workers-dev', ['**://*.workers.dev/**']); } catch (e) { results.noWorkers = { err: String(e).slice(0, 300) }; }

console.log('CHROMEBOOK_SIM2 ' + JSON.stringify(results).slice(0, 18000));
await browser.close();
