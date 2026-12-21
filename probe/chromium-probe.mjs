import { chromium } from 'playwright';

const url = 'https://t0uchgrass4102-pixel.github.io/ai/?v=162&b=1';
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({
  viewport: { width: 1366, height: 768 },
  userAgent: 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
});
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => { if (logs.length < 60) logs.push('CONSOLE ' + m.type() + ': ' + m.text().slice(0, 300)); });
page.on('pageerror', (e) => { if (logs.length < 60) logs.push('PAGEERROR: ' + String((e && e.message) || e).slice(0, 300)); });
page.on('requestfailed', (r) => {
  if (logs.length < 60) logs.push('REQFAIL ' + r.url().slice(0, 200) + ' ' + ((r.failure() && r.failure().errorText) || ''));
});

await page.goto(url, { waitUntil: 'load', timeout: 90000 });
await page.evaluate(() => {
  try {
    localStorage.setItem('xies_rc_email', 't0uchgrass4102@gmail.com');
    localStorage.setItem('xies_rc_access', JSON.stringify({ tier: 'A', source: 'owner', label: 'Owner', at: Date.now(), expiresAt: 0 }));
    localStorage.setItem('xies_cookie_choice', 'accepted');
    localStorage.setItem('xies_cb_mode', '1');
  } catch (e) {}
});
await page.reload({ waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(1800);

const pre = await page.evaluate(() => {
  const ctrl = navigator.serviceWorker && navigator.serviceWorker.controller;
  return {
    chrome: navigator.userAgent,
    swCtrl: !!ctrl,
    swCtrlUrl: ctrl ? ctrl.scriptURL : '',
    swRegs: -1,
    joinCls: (document.getElementById('joinLock') || {}).className || '',
    cbText: (document.getElementById('cbBtn') || {}).textContent || '',
    hasBg: document.body.classList.contains('has-bg'),
    startActive: !!document.querySelector('#start.active'),
    frames: document.querySelectorAll('iframe').length
  };
});
try {
  pre.swRegs = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length);
} catch (e) {}

await page.fill('#urlInput', 'https://www.youtube.com/');
await page.click('.urlform .go');
await page.waitForTimeout(4000);

const info = await page.evaluate(() => {
  const out = { href: location.href, frames: [], urlValue: (document.getElementById('urlInput') || {}).value || '', tabs: [] };
  document.querySelectorAll('.tab-title').forEach((t) => out.tabs.push(t.textContent));
  document.querySelectorAll('iframe').forEach((f, i) => {
    const o = {
      i: i,
      cls: f.className,
      sandbox: f.getAttribute('sandbox'),
      src: f.getAttribute('src'),
      srclen: (f.getAttribute('srcdoc') || '').length,
      vis: getComputedStyle(f).visibility,
      disp: getComputedStyle(f).display,
      bg: getComputedStyle(f).backgroundColor,
      rect: f.getBoundingClientRect().toJSON(),
      docUrl: null,
      title: null,
      text: null,
      cards: 0,
      ctrl: '',
      err: null
    };
    try {
      const d = f.contentDocument;
      o.docUrl = d ? d.URL : null;
      o.title = d ? d.title : null;
      o.text = d && d.body ? String(d.body.innerText || '').replace(/\s+/g, ' ').slice(0, 200) : null;
      o.cards = d ? d.querySelectorAll('.card').length : 0;
      o.ready = d ? d.readyState : null;
      try {
        const c = d && d.defaultView && d.defaultView.navigator && d.defaultView.navigator.serviceWorker && d.defaultView.navigator.serviceWorker.controller;
        o.ctrl = c ? c.scriptURL : '';
      } catch (e2) { o.ctrl = 'ERR:' + String(e2 && e2.message); }
    } catch (e) { o.err = String((e && e.message) || e); }
    out.frames.push(o);
  });
  return out;
});

await page.screenshot({ path: 'probe-shot.png', fullPage: false });

const summary = { pre, tabs: info.tabs, urlValue: info.urlValue, frames: info.frames.filter((f) => f.cls.indexOf('xies-preload') < 0), logs: logs.slice(0, 30) };
console.log('PROBE_RESULT ' + JSON.stringify(summary).slice(0, 9000));

const main = info.frames.filter((f) => f.cls.indexOf('preload') < 0 && f.cls.indexOf('frame') >= 0)[0];
const blank = !main || !main.text || main.text.length < 5;
await browser.close();
if (blank) {
  throw new Error('PROBE_BLANK ' + JSON.stringify(summary).slice(0, 8000));
}
console.log('PROBE_OK ' + JSON.stringify({ text: main.text, cards: main.cards, docUrl: main.docUrl }).slice(0, 2000));
