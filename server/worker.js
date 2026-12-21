// Xies Server — one free Cloudflare Worker that works as the server for Xies.
// Endpoints:
//   GET /health              -> { ok: true }
//   GET /fetch?url=...       -> raw page/JSON/image/audio through the server, with CORS
//   GET /api?url=...         -> same as /fetch
//   GET /page?url=...        -> HTML with <base> and the Xies click bridge for iframes (games/apps)
//
// Deploy: Cloudflare dashboard -> Workers & Pages -> Create -> Worker -> paste this file ->
// Deploy -> copy https://<your-worker>.<your-name>.workers.dev -> Xies Settings -> Xies Server.
//
// Game pages use the server's cache as a sacrifice for loading speed: /page (and /game) are
// cached for a day in Cloudflare's cache, so the same game opens fast again even if the
// original site is slow.

const ALLOW_METHODS = 'GET, HEAD, POST, OPTIONS';
const FETCH_TIMEOUT_MS = 15000;
const PAGE_CACHE_SECONDS = 86400;

// Game pages stay in the cache for a day (like /page and /game); every other page stays for a
// minute, so opening it again is instant instead of fetching the whole site again.
const HTML_CACHE_SECONDS = 60;
const GAME_HOSTS = ['poki.com', 'crazygames.com', 'coolmathgames.com', 'friv.com', 'y8.com', 'miniclip.com',
  'silvergames.com', 'blooket.com', 'gimkit.com', 'kahoot.it', 'chess.com', 'krunker.io', '1v1.lol',
  'shellshock.io', 'slither.io', 'agar.io', 'diep.io', 'skribbl.io', 'newgrounds.com'];

function cors(extra) {
  return Object.assign({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': ALLOW_METHODS,
    'Access-Control-Allow-Headers': 'Content-Type, Range, Accept, If-None-Match',
    'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Content-Type, Accept-Ranges'
  }, extra || {});
}

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: cors({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    })
  });
}

function targetFrom(request) {
  const here = new URL(request.url);
  let raw = String(here.searchParams.get('url') || '').trim();
  if (!raw) {
    const e = here.searchParams.get('e') || '';
    if (e) {
      try {
        let s = e.replace(/-/g, '+').replace(/_/g, '/');
        while (s.length % 4) s += '=';
        raw = decodeURIComponent(escape(atob(s)));
      } catch (err) { raw = ''; }
    }
  }
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
  try {
    const target = new URL(raw);
    if (target.protocol !== 'http:' && target.protocol !== 'https:') return null;
    return target;
  } catch (e) {
    return null;
  }
}

function bridgeScript() {
  return '<script>(function(){' +
    'function abs(h){try{return new URL(h,document.baseURI).href}catch(e){return null}}' +
    'document.addEventListener("click",function(e){' +
    'var el=e.target;while(el&&el.nodeType!==1)el=el.parentElement;' +
    'var a=el&&el.closest?el.closest("a"):null;if(!a)return;' +
    'var h=a.getAttribute("href");' +
    'if(!h||h.charAt(0)==="#"||/^javascript:/i.test(h))return;' +
    'var u=abs(h);if(!u||!/^https?:/i.test(u))return;' +
    'e.preventDefault();parent.postMessage({source:"xies",type:"navigate",url:u},"*");' +
    '},true);' +
    'document.addEventListener("submit",function(e){' +
    'var f=e.target;if(!f||!f.getAttribute)return;' +
    'var m=(f.getAttribute("method")||"get").toLowerCase();if(m!=="get")return;' +
    'e.preventDefault();' +
    'try{var u=new URL(abs(f.getAttribute("action")||"")||document.baseURI);' +
    'if(!/^https?:/i.test(u.href))return;u.search="";' +
    'new FormData(f).forEach(function(v,k){if(typeof v==="string")u.searchParams.append(k,v)});' +
    'parent.postMessage({source:"xies",type:"navigate",url:u.href},"*")}catch(err){}' +
    '},true);' +
    '})();<\/script>';
}

function injectPage(html, target) {
  html = html
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?\s*content-security-policy\s*["']?[^>]*>/gi, '')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?\s*refresh\s*["']?[^>]*>/gi, '')
    .replace(/\s+integrity\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/<base\b[^>]*>/gi, '');
  const base = '<base href="' + target.href.replace(/"/g, '&quot;') + '">';
  const inject = base + bridgeScript();
  if (/<head\b[^>]*>/i.test(html)) {
    return html.replace(/<head\b[^>]*>/i, (m) => m + inject);
  }
  if (/<html\b[^>]*>/i.test(html)) {
    return html.replace(/<html\b[^>]*>/i, (m) => m + '<head>' + inject + '</head>');
  }
  return '<!DOCTYPE html><html><head>' + inject + '</head><body>' + html + '</body></html>';
}

function proxyUrl(raw, base, origin) {
  if (!raw) return raw;
  const s = String(raw).trim();
  if (!s || s.charAt(0) === '#' || /^(data|blob|javascript|mailto|tel|about):/i.test(s)) return raw;
  let abs;
  try { abs = new URL(s, base).href; } catch (e) { return raw; }
  if (!/^https?:/i.test(abs)) return raw;
  if (abs.indexOf(origin + '/p/') === 0) return abs.slice(origin.length);
  return '/p/' + abs;
}

function rewriteCss(css, base, origin) {
  return String(css)
    .replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (m, q, u) => (/^data:/i.test(u) ? m : 'url(' + q + proxyUrl(u, base, origin) + q + ')'))
    .replace(/@import\s+(['"])([^'"]+)\1/gi, (m, q, u) => '@import ' + q + proxyUrl(u, base, origin) + q);
}

function clientScript(base, origin) {
  const b = JSON.stringify(base).replace(/</g, '\\u003c');
  const o = JSON.stringify(origin).replace(/</g, '\\u003c');
  return '<script>(function(){' +
    'var BASE=' + b + ',ORIGIN=' + o + ';' +
    'function toProxy(u){try{if(!u)return u;var s=String(u);if(s.charAt(0)==="#")return s;if(s.indexOf(ORIGIN+"/p/")===0)return s;if(/^\\/p\\/https?:/i.test(s))return s;if(/^(data|blob|javascript|about|mailto|tel):/i.test(s))return s;var abs=new URL(s,BASE).href;if(!/^https?:/i.test(abs))return s;if(abs.indexOf(ORIGIN+"/p/")===0)return abs.slice(ORIGIN.length);return "/p/"+abs}catch(e){return u}}' +
    // Keep the site's own address path in the bar (no /p/ in front), so sites that read
    // their path (YouTube, Twitch, Poki games, Instagram) find their own page.
    'function toPath(u){try{if(!u)return u;var s=String(u);if(s.charAt(0)==="#")return s;var abs=new URL(s,BASE).href;if(!/^https?:/i.test(abs))return s;if(abs.indexOf(ORIGIN+"/p/")===0)abs=abs.slice(ORIGIN.length+3);var t=new URL(abs);return t.pathname+t.search+t.hash}catch(e){return u}}' +
    'try{history.replaceState(history.state,"",toPath(BASE))}catch(e){}' +
    'function patchProp(proto,name){try{var d=Object.getOwnPropertyDescriptor(proto,name);if(!d||!d.set||!d.configurable)return;Object.defineProperty(proto,name,{configurable:true,enumerable:d.enumerable,get:d.get,set:function(v){try{v=toProxy(v)}catch(e){}return d.set.call(this,v)}})}catch(e){}}' +
    'try{patchProp(HTMLImageElement.prototype,"src");patchProp(HTMLScriptElement.prototype,"src");patchProp(HTMLLinkElement.prototype,"href");patchProp(HTMLIFrameElement.prototype,"src");patchProp(HTMLMediaElement.prototype,"src");patchProp(HTMLSourceElement.prototype,"src");patchProp(HTMLAnchorElement.prototype,"href");patchProp(HTMLFormElement.prototype,"action")}catch(e){}' +
    'try{var sa=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){try{if(/^(src|href|action|poster|data-src)$/i.test(String(n)))v=toProxy(v)}catch(e){}return sa.call(this,n,v)}}catch(e){}' +
    'var of=window.fetch;if(of){window.fetch=function(input,init){try{if(typeof input==="string")input=toProxy(input);else if(input&&input.url){var nu=toProxy(input.url);if(nu!==input.url)input=new Request(new URL(nu,location.href).href,input)}}catch(e){}return of.call(this,input,init)}}' +
    'try{var xo=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u){try{arguments[1]=toProxy(u)}catch(e){}return xo.apply(this,arguments)}}catch(e){}' +
    'var W=window.WebSocket;if(W){var PW=function(url,protocols){try{var abs=new URL(url,BASE).href;var httpAbs=abs.replace(/^ws/i,"http");var ws=ORIGIN.replace(/^http/i,"ws")+"/p/"+httpAbs;return protocols?new W(ws,protocols):new W(ws)}catch(e){return protocols?new W(url,protocols):new W(url)}};PW.prototype=W.prototype;PW.CONNECTING=W.CONNECTING;PW.OPEN=W.OPEN;PW.CLOSING=W.CLOSING;PW.CLOSED=W.CLOSED;window.WebSocket=PW}' +
    'try{var ow=window.open;window.open=function(u){try{arguments[0]=toProxy(u)}catch(e){}return ow?ow.apply(window,arguments):null}}catch(e){}' +
    'try{var p=history.pushState;if(p)history.pushState=function(s,t,u){try{if(u)arguments[2]=toPath(u)}catch(e){}return p.apply(this,arguments)};var rp=history.replaceState;if(rp)history.replaceState=function(s,t,u){try{if(u)arguments[2]=toPath(u)}catch(e){}return rp.apply(this,arguments)}}catch(e){}' +
    // A consent shim: sites like Twitch ask for window.__tcfapi and throw when the consent
    // banner never loaded, so a quiet stub answers instead.
    'try{if(typeof window.__tcfapi!=="function"){window.__tcfapi=function(c,v,cb){try{if(typeof cb==="function")cb({gvlVersion:2,cmpStatus:1},false)}catch(e){}};window.__tcfapi.a=[];}}catch(e){}' +
    'function report(){try{parent.postMessage({source:"xies",type:"proxy-url",url:BASE,title:document.title},"*")}catch(e){}}' +
    'report();window.addEventListener("load",report);setTimeout(report,1200);setTimeout(report,3000);' +
    'document.addEventListener("click",function(){setTimeout(report,350)},true);' +
    '})();<\/script>';
}

function rewriteHtml(html, target, origin) {
  html = html
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?\s*content-security-policy\s*["']?[^>]*>/gi, '')
    .replace(/\s+integrity\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  html = html.replace(/(\s(?:src|href|action|poster|data-src|data-href|background)\s*=\s*)(["'])([^"']*)\2/gi, (m, pre, q, u) => {
    if (/^#/.test(u) || /^(javascript|data|mailto|tel):/i.test(u)) return m;
    return pre + q + proxyUrl(u, target.href, origin) + q;
  });
  html = html.replace(/(\ssrcset\s*=\s*)(["'])([^"']*)\2/gi, (m, pre, q, val) => {
    const parts = val.split(',').map((p) => {
      const t = p.trim().split(/\s+/);
      if (!t[0]) return p;
      t[0] = proxyUrl(t[0], target.href, origin);
      return t.join(' ');
    });
    return pre + q + parts.join(', ') + q;
  });
  html = html.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (m, attrs, css) => '<style' + attrs + '>' + rewriteCss(css, target.href, origin) + '</style>');
  html = html.replace(/(\sstyle\s*=\s*)(["'])([^"']*)\2/gi, (m, pre, q, css) => pre + q + rewriteCss(css, target.href, origin).replace(/"/g, '&quot;') + q);
  html = html.replace(/(<meta\b[^>]*http-equiv\s*=\s*["']?\s*refresh["']?[^>]*content\s*=\s*["'])([^"']*)(["'])/gi, (m, pre, val, post) => {
    const mm = val.match(/^(\s*[\d.]+\s*;\s*url=)(.*)$/i);
    if (!mm) return m;
    return pre + mm[1] + proxyUrl(mm[2].trim().replace(/^['"]|['"]$/g, ''), target.href, origin) + post;
  });
  const words = ['lightspeed', 'light-speed', 'linewize', 'linewise', 'qoria', 'goguardian', 'go-guardian', 'blocksi', 'securly', 'hapara', 'impero', 'contentkeeper', 'classroom-relay', 'gaggle', 'lanschool'];
  let defCss = '';
  words.forEach((w) => { defCss += '[id*="' + w + '" i],[class*="' + w + '" i],iframe[src*="' + w + '" i]{display:none!important}'; });
  defCss += '#block-page,.block-page,.blocker-overlay,.block-overlay,.screen-shade{display:none!important}';
  const inject = '<style>' + defCss + '</style>' + clientScript(target.href, origin);
  if (/<head\b[^>]*>/i.test(html)) return html.replace(/<head\b[^>]*>/i, (m) => m + inject);
  if (/<html\b[^>]*>/i.test(html)) return html.replace(/<html\b[^>]*>/i, (m) => m + '<head>' + inject + '</head>');
  return inject + html;
}

async function handleProxy(request, here) {
  const raw = here.pathname.slice(3) + here.search;
  let target;
  try { target = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw); } catch (e) { return new Response('Bad proxy URL', { status: 400 }); }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') return new Response('Bad proxy URL', { status: 400 });
  const upgrade = String(request.headers.get('Upgrade') || '').toLowerCase();
  if (upgrade === 'websocket') {
    try {
      const wh = new Headers(request.headers);
      wh.set('Host', target.host);
      return await fetch(target.href, { method: 'GET', headers: wh });
    } catch (err) {
      return new Response('WebSocket failed', { status: 502 });
    }
  }
  // Page cache: the rewritten page stays in Cloudflare's cache for a minute (a game page for a
  // day), so opening it again comes straight from the cache instead of fetching the site again.
  const cache = caches.default;
  const pageHost = target.hostname.toLowerCase().replace(/^www\./, '');
  const htmlTtl = GAME_HOSTS.some((d) => pageHost === d || pageHost.endsWith('.' + d)) ? PAGE_CACHE_SECONDS : HTML_CACHE_SECONDS;
  const pageKey = (request.method === 'GET' && !request.headers.get('Range'))
    ? new Request(here.origin + '/__page?url=' + encodeURIComponent(target.href))
    : null;
  if (pageKey) {
    try {
      const hit = await cache.match(pageKey);
      if (hit) {
        const hh = new Headers(hit.headers);
        hh.set('Access-Control-Allow-Origin', '*');
        hh.set('X-Xies-Cache', 'hit');
        return new Response(request.method === 'HEAD' ? null : hit.body, { status: hit.status, headers: hh });
      }
    } catch (e) {}
  }
  const headers = new Headers();
  headers.set('User-Agent', request.headers.get('User-Agent') || 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36');
  headers.set('Accept', request.headers.get('Accept') || 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8');
  headers.set('Accept-Language', 'en-US,en;q=0.9');
  ['Cookie', 'Range', 'If-None-Match', 'If-Modified-Since', 'Content-Type'].forEach((k) => {
    const v = request.headers.get(k);
    if (v) headers.set(k, v);
  });
  // Keep the site's own page as the referrer and the site's own origin, so a site that checks
  // where a request came from (like FNAF's game) is answered instead of "not authorized".
  const refHdr = request.headers.get('Referer');
  if (refHdr) {
    let r = refHdr;
    try { if (r.indexOf(here.origin + '/p/') === 0) r = r.slice((here.origin + '/p/').length); } catch (e) {}
    if (/^https?:\/\//i.test(r)) headers.set('Referer', r);
  }
  if (request.headers.get('Origin')) headers.set('Origin', target.origin);
  const init = { method: request.method, headers: headers, redirect: 'manual' };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    try { init.body = await request.arrayBuffer(); } catch (e) {}
  }
  let upstream;
  try {
    upstream = await fetch(target.href, init);
  } catch (err) {
    return new Response('Bad gateway: ' + String((err && err.message) || err || ''), { status: 502 });
  }
  const out = new Headers();
  out.set('Access-Control-Allow-Origin', '*');
  const ct = upstream.headers.get('content-type') || 'application/octet-stream';
  out.set('Content-Type', ct);
  ['Content-Range', 'Accept-Ranges', 'Cache-Control'].forEach((k) => {
    const v = upstream.headers.get(k);
    if (v) out.set(k, v);
  });
  const loc = upstream.headers.get('Location');
  if (loc) {
    try { out.set('Location', '/p/' + new URL(loc, target.href).href); } catch (e) {}
  }
  let cookies = [];
  try {
    if (typeof upstream.headers.getSetCookie === 'function') cookies = upstream.headers.getSetCookie();
    else if (typeof upstream.headers.getAll === 'function') cookies = upstream.headers.getAll('set-cookie');
  } catch (e) {}
  const cookiePath = '/p/' + target.origin + '/';
  cookies.forEach((c) => {
    const clean = String(c)
      .replace(/;\s*Domain=[^;]*/gi, '')
      .replace(/;\s*Path=[^;]*/gi, '; Path=' + cookiePath)
      .replace(/;\s*Secure/gi, '')
      .replace(/;\s*SameSite=[^;]*/gi, '; SameSite=Lax');
    out.append('Set-Cookie', clean);
  });
  if (upstream.status >= 300 && upstream.status < 400) {
    return new Response(null, { status: upstream.status, headers: out });
  }
  if (/text\/html|application\/xhtml\+xml/i.test(ct)) {
    const html = rewriteHtml(await upstream.text(), target, here.origin);
    out.delete('Cache-Control');
    out.set('Cache-Control', 'no-store');
    if (pageKey && upstream.ok) {
      try {
        const stored = new Response(html, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=' + htmlTtl }
        });
        await cache.put(pageKey, stored);
        out.set('X-Xies-Cache', 'stored');
      } catch (e) {}
    }
    return new Response(request.method === 'HEAD' ? null : html, { status: upstream.status, headers: out });
  }
  if (/text\/css/i.test(ct)) {
    const css = rewriteCss(await upstream.text(), target.href, here.origin);
    return new Response(request.method === 'HEAD' ? null : css, { status: upstream.status, headers: out });
  }
  return new Response(request.method === 'HEAD' ? null : upstream.body, { status: upstream.status, headers: out });
}

export default {
  async fetch(request) {
    const here = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors() });
    }

    if (here.pathname.indexOf('/p/') === 0) {
      return handleProxy(request, here);
    }

    if (here.pathname === '/' || here.pathname === '/health') {
      return json({
        ok: true,
        name: 'Xies Server',
        endpoints: ['/p/<url>', '/fetch?url=', '/api?url=', '/page?url=', '/game?url=', '/people', '/accounts', '/blacklist', '/rejoin']
      });
    }

    // Email access list shared by Developer tools (stored in Cloudflare's cache).
    if (here.pathname === '/people') {
      const cache = caches.default;
      const key = new Request(here.origin + '/__people');
      if (request.method === 'GET' || request.method === 'HEAD') {
        const hit = await cache.match(key);
        if (hit) {
          return new Response(request.method === 'HEAD' ? null : hit.body, {
            status: 200,
            headers: cors({
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'no-store'
            })
          });
        }
        return json({ emails: [] });
      }
      if (request.method === 'POST' || request.method === 'PUT') {
        let body = null;
        try { body = await request.json(); } catch (e) {
          return json({ error: 'Send JSON like {"emails":[...]}' }, 400);
        }
        const tiers = ['A', 'B', 'C', 'D'];
        const emails = Array.isArray(body && body.emails)
          ? body.emails
              .filter((p) => p && typeof p.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email))
              .slice(0, 200)
              .map((p) => ({
                email: String(p.email).toLowerCase().slice(0, 120),
                tier: tiers.indexOf(p.tier) >= 0 ? p.tier : 'A',
                expiresAt: Number(p.expiresAt) || 0,
                at: Number(p.at) || Date.now()
              }))
          : [];
        const stored = new Response(JSON.stringify({ emails: emails }), {
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=31536000'
          }
        });
        try { await cache.put(key, stored.clone()); } catch (e) {}
        return json({ ok: true, emails: emails });
      }
      return json({ error: 'Use GET or POST.' }, 405);
    }

    // Accounts that accepted cookies (Developer tools show who is a developer and who is normal).
    if (here.pathname === '/accounts') {
      const cache = caches.default;
      const key = new Request(here.origin + '/__accounts');
      if (request.method === 'GET' || request.method === 'HEAD') {
        const hit = await cache.match(key);
        if (hit) {
          return new Response(request.method === 'HEAD' ? null : hit.body, {
            status: 200,
            headers: cors({
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'no-store'
            })
          });
        }
        return json({ accounts: [] });
      }
      if (request.method === 'POST' || request.method === 'PUT') {
        let body = null;
        try { body = await request.json(); } catch (e) {
          return json({ error: 'Send JSON like {"accounts":[...]}' }, 400);
        }
        const clean = (p) => {
          if (!p || typeof p.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) return null;
          return {
            email: String(p.email).toLowerCase().slice(0, 120),
            dev: !!p.dev,
            tier: ['A', 'B', 'C', 'D'].indexOf(p.tier) >= 0 ? p.tier : '',
            source: String(p.source || '').slice(0, 20),
            acceptedAt: Number(p.acceptedAt) || Date.now()
          };
        };
        const incoming = Array.isArray(body && body.accounts) ? body.accounts.map(clean).filter(Boolean) : [];
        let existing = [];
        try {
          const hit = await cache.match(key);
          if (hit) {
            const data = await hit.json();
            if (data && Array.isArray(data.accounts)) existing = data.accounts;
          }
        } catch (e) {}
        const merged = incoming.concat(existing)
          .filter((p, i, arr) => arr.findIndex((x) => String(x.email).toLowerCase() === String(p.email).toLowerCase()) === i)
          .sort((a, b) => (Number(b.acceptedAt) || 0) - (Number(a.acceptedAt) || 0))
          .slice(0, 300);
        const stored = new Response(JSON.stringify({ accounts: merged }), {
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=31536000'
          }
        });
        try { await cache.put(key, stored.clone()); } catch (e) {}
        return json({ ok: true, accounts: merged });
      }
      return json({ error: 'Use GET or POST.' }, 405);
    }

    // Blacklisted emails: nobody on this list can join until the owner unblacklists them.
    if (here.pathname === '/blacklist') {
      const cache = caches.default;
      const key = new Request(here.origin + '/__blacklist');
      if (request.method === 'GET' || request.method === 'HEAD') {
        const hit = await cache.match(key);
        if (hit) {
          return new Response(request.method === 'HEAD' ? null : hit.body, {
            status: 200,
            headers: cors({
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'no-store'
            })
          });
        }
        return json({ emails: [] });
      }
      if (request.method === 'POST' || request.method === 'PUT') {
        let body = null;
        try { body = await request.json(); } catch (e) {
          return json({ error: 'Send JSON like {"emails":[...]}' }, 400);
        }
        const emails = Array.isArray(body && body.emails)
          ? body.emails
              .map((e) => String(e || '').trim().toLowerCase())
              .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
              .slice(0, 400)
          : [];
        const stored = new Response(JSON.stringify({ emails: emails }), {
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=31536000'
          }
        });
        try { await cache.put(key, stored.clone()); } catch (e) {}
        return json({ ok: true, emails: emails });
      }
      return json({ error: 'Use GET or POST.' }, 405);
    }

    // One-time re-entry codes for unblacklisted emails.
    if (here.pathname === '/rejoin') {
      const cache = caches.default;
      const key = new Request(here.origin + '/__rejoin');
      if (request.method === 'GET' || request.method === 'HEAD') {
        const hit = await cache.match(key);
        if (hit) {
          return new Response(request.method === 'HEAD' ? null : hit.body, {
            status: 200,
            headers: cors({
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'no-store'
            })
          });
        }
        return json({ entries: [] });
      }
      if (request.method === 'POST' || request.method === 'PUT') {
        let body = null;
        try { body = await request.json(); } catch (e) {
          return json({ error: 'Send JSON like {"entries":[...]}' }, 400);
        }
        const entries = Array.isArray(body && body.entries)
          ? body.entries
              .filter((x) => x && typeof x.email === 'string' && typeof x.code === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email))
              .slice(0, 200)
              .map((x) => ({
                email: String(x.email).toLowerCase().slice(0, 120),
                code: String(x.code).toUpperCase().slice(0, 24),
                tier: ['A', 'B', 'C', 'D'].indexOf(x.tier) >= 0 ? x.tier : 'A',
                at: Number(x.at) || Date.now()
              }))
          : [];
        const stored = new Response(JSON.stringify({ entries: entries }), {
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=31536000'
          }
        });
        try { await cache.put(key, stored.clone()); } catch (e) {}
        return json({ ok: true, entries: entries });
      }
      return json({ error: 'Use GET or POST.' }, 405);
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return json({ error: 'Use GET or HEAD.' }, 405);
    }

    let mode = '';
    if (here.pathname === '/fetch' || here.pathname === '/api' || here.pathname === '/json') mode = 'fetch';
    else if (here.pathname === '/page' || here.pathname === '/game') mode = 'page';
    else return json({ error: 'Unknown endpoint. Try /fetch?url= or /page?url=.' }, 404);

    const target = targetFrom(request);
    if (!target) return json({ error: 'Missing or bad ?url=' }, 400);

    const cache = caches.default;
    const rangeHeader = request.headers.get('Range');
    const cacheKey = (mode === 'page' && request.method === 'GET' && !rangeHeader)
      ? new Request(here.origin + '/__game?url=' + encodeURIComponent(target.href))
      : null;

    // Sacrificial game cache: serve the stored copy first so games open instantly.
    if (cacheKey) {
      try {
        const hit = await cache.match(cacheKey);
        if (hit) {
          const hitHeaders = new Headers(hit.headers);
          hitHeaders.set('Access-Control-Allow-Origin', '*');
          hitHeaders.set('X-Xies-Cache', 'hit');
          return new Response(hit.body, { status: hit.status, headers: hitHeaders });
        }
      } catch (e) {}
    }

    // Fast text cache for /fetch: scripts, JSON and pages repeat a lot (TikTok, YouTube, AI),
    // so a short copy stays in Cloudflare's edge cache and is served instantly next time.
    let fastKey = null;
    if (mode === 'fetch' && request.method === 'GET' && !rangeHeader) {
      fastKey = new Request(here.origin + '/__fast?url=' + encodeURIComponent(target.href));
      try {
        const hit = await cache.match(fastKey);
        if (hit) {
          const hh = new Headers(cors({
            'Content-Type': hit.headers.get('Content-Type') || 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=120',
            'X-Xies-Cache': 'hit'
          }));
          return new Response(hit.body, { status: hit.status, headers: hh });
        }
      } catch (e) {}
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    const headers = new Headers();
    headers.set('User-Agent', request.headers.get('User-Agent') || 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122 Safari/537.36');
    headers.set('Accept', request.headers.get('Accept') || '*/*');
    if (rangeHeader) headers.set('Range', rangeHeader);

    let upstream;
    try {
      upstream = await fetch(target.href, {
        method: 'GET',
        headers: headers,
        redirect: 'follow',
        signal: controller.signal
      });
    } catch (err) {
      clearTimeout(timer);
      return json({
        error: 'Could not fetch the site.',
        detail: String((err && err.message) || err || '')
      }, 502);
    }
    clearTimeout(timer);

    const type = upstream.headers.get('content-type') || 'application/octet-stream';
    const isHtml = /text\/html|application\/xhtml\+xml/i.test(type);

    // Store /fetch text replies (JSON, scripts, text) in the edge cache for two minutes.
    if (fastKey && upstream.ok && /^(text\/|application\/(json|javascript|xml|xhtml))/i.test(type)) {
      try {
        const text = await upstream.text();
        const respHeaders = cors({ 'Content-Type': type, 'Cache-Control': 'public, max-age=120' });
        if (text.length < 1500000) {
          try { await cache.put(fastKey, new Response(text, { status: 200, headers: respHeaders })); } catch (e) {}
          respHeaders['X-Xies-Cache'] = 'stored';
        }
        return new Response(request.method === 'HEAD' ? null : text, { status: upstream.status, headers: respHeaders });
      } catch (e) {}
    }

    if (mode === 'page' && isHtml) {
      let html = await upstream.text();
      html = injectPage(html, target);
      const out = new Headers(cors({
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=30'
      }));
      if (cacheKey && upstream.ok) {
        try {
          const stored = new Response(html, {
            status: 200,
            headers: cors({
              'Content-Type': 'text/html; charset=utf-8',
              'Cache-Control': 'public, max-age=' + PAGE_CACHE_SECONDS
            })
          });
          await cache.put(cacheKey, stored);
          out.set('X-Xies-Cache', 'stored');
        } catch (e) {}
      }
      return new Response(request.method === 'HEAD' ? null : html, {
        status: upstream.status,
        headers: out
      });
    }

    const out = new Headers(cors());
    out.set('Content-Type', type);
    out.set('Cache-Control', mode === 'fetch' ? 'public, max-age=90' : 'public, max-age=30');
    const length = upstream.headers.get('content-length');
    if (length) out.set('Content-Length', length);
    const contentRange = upstream.headers.get('content-range');
    if (contentRange) out.set('Content-Range', contentRange);
    const acceptRanges = upstream.headers.get('accept-ranges');
    if (acceptRanges) out.set('Accept-Ranges', acceptRanges);

    return new Response(request.method === 'HEAD' ? null : upstream.body, {
      status: upstream.status,
      headers: out
    });
  }
};
