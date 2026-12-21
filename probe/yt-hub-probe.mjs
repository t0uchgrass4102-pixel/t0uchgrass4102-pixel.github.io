import { chromium } from 'playwright';

const HOME = 'https://t0uchgrass4102-pixel.github.io/ai/?v=168&b=1';
const BASE = 'https://t0uchgrass4102-pixel.github.io';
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

const live = await waitLive();
const browser = await chromium.launch({ headless: true });
const out = { live };
try {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, userAgent: UA });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => { if (errs.length < 12) errs.push(String((e && e.message) || e).slice(0, 180)); });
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
  await page.waitForTimeout(1000);

  out.script = await page.evaluate(() => {
    const s = Array.from(document.querySelectorAll('script[src]')).map((x) => x.getAttribute('src')).filter((u) => /app\.js/.test(u));
    return s.join(',');
  });
  out.ver = await page.evaluate(() => {
    const v = document.getElementById('versionPill') || document.querySelector('.ver-pill');
    return v ? v.textContent : '';
  });

  await page.evaluate(() => {
    const el = document.getElementById('urlInput');
    el.value = 'https://www.youtube.com/';
    const f = document.getElementById('urlForm');
    if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  });

  const t0 = Date.now();
  let cards = 0;
  while (Date.now() - t0 < 15000) {
    cards = await page.evaluate(() => {
      try {
        const d = document.querySelector('iframe.frame').contentDocument;
        return d ? d.querySelectorAll('.card').length : 0;
      } catch (e) { return 0; }
    });
    if (cards > 0) break;
    await page.waitForTimeout(300);
  }
  out.cardsMs = Date.now() - t0;
  out.cards = cards;

  out.hub = await page.evaluate(() => {
    const d = document.querySelector('iframe.frame').contentDocument;
    if (!d) return { err: 'no doc' };
    const q = (s) => d.querySelector(s);
    const navs = Array.from(d.querySelectorAll('#side .nv')).map((b) => ({ lb: (b.querySelector('.lb') || {}).textContent || '', u: b.getAttribute('data-u') || '', on: b.classList.contains('on') }));
    const chips = Array.from(d.querySelectorAll('#chips .cp')).map((b) => ({ t: b.textContent, q: b.getAttribute('data-q'), on: b.classList.contains('on') }));
    const hds = Array.from(d.querySelectorAll('#side .hd')).map((b) => ({ t: (b.querySelector('.lb') || {}).textContent || '', tg: b.getAttribute('data-tg'), ex: b.getAttribute('aria-expanded') }));
    const c0 = d.querySelector('.card');
    return {
      light: d.body.classList.contains('light'),
      title: d.title,
      top: { menu: !!q('#menu'), logo: !!q('.logo'), input: !!q('#q'), search: !!q('.sgo'), mic: !!q('#mic'), create: !!q('#createBtn'), bell: !!q('#bellBtn'), av: !!q('#avBtn') },
      navs: navs,
      hds: hds,
      chips: chips.map((c) => c.t),
      chipOn: (chips.filter((c) => c.on)[0] || {}).t || '',
      moreHidden: q('#gMore') ? q('#gMore').hidden : null,
      cards: d.querySelectorAll('.card').length,
      lazy: Array.from(d.querySelectorAll('.card img')).filter((i) => i.getAttribute('loading') === 'lazy').length,
      c0: c0 ? { u: c0.getAttribute('data-u'), t: ((c0.querySelector('.vt strong') || {}).textContent || '').slice(0, 60), meta: Array.from(c0.querySelectorAll('.vt span')).map((s) => s.textContent).join(' | '), dur: ((c0.querySelector('.dur') || {}).textContent || '') } : null,
      badMeta: Array.from(d.querySelectorAll('.card')).map((c) => Array.from(c.querySelectorAll('.vt span')).map((s) => s.textContent).join(' | ')).filter((t) => /(^|\D)-1(\D|$)/.test(t)).length,
      cardsH: Math.max.apply(null, Array.from(d.querySelectorAll('.card')).map((c) => Math.round(c.getBoundingClientRect().height)).concat([0])),
      sideW: Math.round((q('#side') || { getBoundingClientRect: () => ({ width: 0 }) }).getBoundingClientRect().width)
    };
  });

  out.more = await page.evaluate(() => {
    const d = document.querySelector('iframe.frame').contentDocument;
    const b = d.querySelector('[data-tg="gMore"]');
    if (!b) return { err: 'no more btn' };
    b.click();
    const g = d.getElementById('gMore');
    const open = g && !g.hidden;
    const items = g ? Array.from(g.querySelectorAll('.nv')).map((x) => (x.querySelector('.lb') || {}).textContent) : [];
    return { open: open, items: items, ex: b.getAttribute('aria-expanded') };
  });

  const t1 = Date.now();
  await page.evaluate(() => {
    const d = document.querySelector('iframe.frame').contentDocument;
    const b = d.querySelector('#chips .cp[data-q="Gaming"]');
    if (b) b.click();
  });
  let chipState = null;
  while (Date.now() - t1 < 16000) {
    chipState = await page.evaluate(() => {
      try {
        const d = document.querySelector('iframe.frame').contentDocument;
        if (!d) return null;
        return {
          url: (document.getElementById('urlInput') || {}).value || '',
          rhead: ((d.querySelector('.rhead') || {}).textContent || ''),
          on: ((d.querySelector('#chips .cp.on') || {}).textContent || ''),
          cards: d.querySelectorAll('.card').length
        };
      } catch (e) { return null; }
    });
    if (chipState && chipState.on === 'Gaming' && chipState.cards > 0) break;
    await page.waitForTimeout(400);
  }
  out.chipGaming = chipState;
  out.chipMs = Date.now() - t1;

  await page.evaluate(() => {
    const d = document.querySelector('iframe.frame').contentDocument;
    const b = d.querySelector('#side .nv[data-u="https://www.youtube.com/shorts"]');
    if (b) b.click();
  });
  await page.waitForTimeout(1500);
  out.shortsNav = await page.evaluate(() => (document.getElementById('urlInput') || {}).value || '');

  out.errors = errs;
  await ctx.close();
} catch (e) {
  out.error = String((e && e.stack) || e).slice(0, 600);
}
await browser.close();
console.log('YT_HUB_PROBE ' + JSON.stringify(out).slice(0, 9000));
