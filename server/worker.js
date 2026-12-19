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

export default {
  async fetch(request) {
    const here = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors() });
    }

    if (here.pathname === '/' || here.pathname === '/health') {
      return json({
        ok: true,
        name: 'Xies Server',
        endpoints: ['/fetch?url=', '/api?url=', '/page?url=', '/game?url=', '/people', '/accounts', '/blacklist', '/rejoin']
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
