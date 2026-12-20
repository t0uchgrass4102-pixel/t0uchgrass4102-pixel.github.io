// Xies Server for free Node hosts (Render, Oracle Cloud Always Free, Deno Deploy).
// Same endpoints as server/worker.js:
//   GET /health -> { ok: true }
//   GET /fetch?url=... | /api?url=... | /json?url=...  raw fetch with CORS
//   GET /page?url=... | /game?url=...                   HTML with <base> + click bridge
//   GET/POST /people, /accounts, /blacklist, /rejoin    shared JSON lists
//
// Run: npm start (PORT defaults to 8080). Deploy this folder on Render as a Web Service,
// or run `node server/node-server.mjs` on an Oracle Cloud free VM.
import http from 'node:http';

const PORT = Number(process.env.PORT) || 8080;
const TIMEOUT_MS = 15000;
const memory = new Map();

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Range, Accept, If-None-Match',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Content-Type, Accept-Ranges'
};

function json(res, data, status = 200) {
  res.writeHead(status || 200, Object.assign({}, CORS, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  }));
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; if (raw.length > 512 * 1024) req.destroy(); });
    req.on('end', () => resolve(raw));
    req.on('error', () => resolve(''));
  });
}

function storeGet(key, fallback) {
  if (!memory.has(key)) return fallback;
  try { return JSON.parse(memory.get(key)); } catch (e) { return fallback; }
}

function storeSet(key, value) {
  memory.set(key, JSON.stringify(value));
}

function targetFrom(here) {
  let raw = String(here.searchParams.get('url') || '').trim();
  if (!raw) {
    const e = here.searchParams.get('e') || '';
    if (e) {
      try {
        let s = e.replace(/-/g, '+').replace(/_/g, '/');
        while (s.length % 4) s += '=';
        raw = decodeURIComponent(escape(Buffer.from(s, 'base64').toString('binary')));
      } catch (err) { raw = ''; }
    }
  }
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u;
  } catch (e) {
    return null;
  }
}

const BRIDGE = '<script>(function(){' +
  'function abs(h){try{return new URL(h,document.baseURI).href}catch(e){return null}}' +
  'document.addEventListener("click",function(e){' +
  'var el=e.target;while(el&&el.nodeType!==1)el=el.parentElement;' +
  'var a=el&&el.closest?el.closest("a"):null;if(!a)return;' +
  'var h=a.getAttribute("href");' +
  'if(!h||h.charAt(0)==="#"||/^javascript:/i.test(h))return;' +
  'var u=abs(h);if(!u||!/^https?:/i.test(u))return;' +
  'e.preventDefault();parent.postMessage({source:"xies",type:"navigate",url:u},"*");' +
  '},true);' +
  '})();<\/script>';

function injectPage(html, target) {
  html = html
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?\s*content-security-policy\s*["']?[^>]*>/gi, '')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?\s*refresh\s*["']?[^>]*>/gi, '')
    .replace(/\s+integrity\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/<base\b[^>]*>/gi, '');
  const inject = '<base href="' + target.href.replace(/"/g, '&quot;') + '">' + BRIDGE;
  if (/<head\b[^>]*>/i.test(html)) return html.replace(/<head\b[^>]*>/i, (m) => m + inject);
  if (/<html\b[^>]*>/i.test(html)) return html.replace(/<html\b[^>]*>/i, (m) => m + '<head>' + inject + '</head>');
  return '<!DOCTYPE html><html><head>' + inject + '</head><body>' + html + '</body></html>';
}

function cleanList(items, fields, limit) {
  return (Array.isArray(items) ? items : []).slice(0, limit).filter((p) => p && typeof p.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)).map(fields);
}

async function handle(req, res) {
  const here = new URL(req.url || '/', 'http://' + (req.headers.host || 'localhost'));
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    res.end();
    return;
  }

  if (here.pathname === '/' || here.pathname === '/health') {
    return json(res, {
      ok: true,
      name: 'Xies Server',
      endpoints: ['/fetch?url=', '/api?url=', '/page?url=', '/game?url=', '/people', '/accounts', '/blacklist', '/rejoin']
    });
  }

  const lists = { '/people': ['people', 'emails'], '/accounts': ['accounts', 'accounts'], '/blacklist': ['blacklist', 'emails'], '/rejoin': ['rejoin', 'entries'] };
  const listCfg = lists[here.pathname];
  if (listCfg) {
    const key = listCfg[0];
    const field = listCfg[1];
    if (req.method === 'GET' || req.method === 'HEAD') {
      return json(res, { [field]: storeGet(key, []) });
    }
    if (req.method === 'POST' || req.method === 'PUT') {
      let body = null;
      try { body = JSON.parse(await readBody(req)); } catch (e) { body = null; }
      if (!body) return json(res, { error: 'Send JSON.' }, 400);
      let list = [];
      if (key === 'people') {
        list = cleanList(body.emails, (p) => ({
          email: String(p.email).toLowerCase().slice(0, 120),
          tier: ['A', 'B', 'C', 'D'].indexOf(p.tier) >= 0 ? p.tier : 'A',
          expiresAt: Number(p.expiresAt) || 0,
          at: Number(p.at) || Date.now()
        }), 200);
      } else if (key === 'accounts') {
        list = cleanList(body.accounts, (p) => ({
          email: String(p.email).toLowerCase().slice(0, 120),
          dev: !!p.dev,
          tier: ['A', 'B', 'C', 'D'].indexOf(p.tier) >= 0 ? p.tier : '',
          source: String(p.source || '').slice(0, 20),
          acceptedAt: Number(p.acceptedAt) || Date.now()
        }), 300);
        const seen = new Set(list.map((p) => p.email));
        list = list.concat(storeGet(key, []).filter((p) => !seen.has(String(p.email).toLowerCase()))).slice(0, 300);
      } else if (key === 'blacklist') {
        list = (Array.isArray(body.emails) ? body.emails : []).map((e) => String(e || '').trim().toLowerCase())
          .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)).slice(0, 400);
      } else {
        list = cleanList(body.entries, (p) => ({
          email: String(p.email).toLowerCase().slice(0, 120),
          code: String(p.code || '').toUpperCase().slice(0, 24),
          tier: ['A', 'B', 'C', 'D'].indexOf(p.tier) >= 0 ? p.tier : 'A',
          at: Number(p.at) || Date.now()
        }), 200);
      }
      storeSet(key, list);
      return json(res, { ok: true, [field]: list });
    }
    return json(res, { error: 'Use GET or POST.' }, 405);
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, { error: 'Use GET or HEAD.' }, 405);

  let mode = '';
  if (here.pathname === '/fetch' || here.pathname === '/api' || here.pathname === '/json') mode = 'fetch';
  else if (here.pathname === '/page' || here.pathname === '/game') mode = 'page';
  else return json(res, { error: 'Unknown endpoint. Try /fetch?url= or /page?url=.' }, 404);

  const target = targetFrom(here);
  if (!target) return json(res, { error: 'Missing or bad ?url=' }, 400);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  const headers = { 'User-Agent': req.headers['user-agent'] || 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122 Safari/537.36', 'Accept': req.headers.accept || '*/*' };
  if (req.headers.range) headers.Range = req.headers.range;

  let upstream;
  try {
    upstream = await fetch(target.href, { method: 'GET', headers, redirect: 'follow', signal: ctrl.signal });
  } catch (err) {
    clearTimeout(timer);
    return json(res, { error: 'Could not fetch the site.', detail: String((err && err.message) || err || '') }, 502);
  }
  clearTimeout(timer);

  const type = upstream.headers.get('content-type') || 'application/octet-stream';
  const isHtml = /text\/html|application\/xhtml\+xml/i.test(type);

  if (mode === 'page' && isHtml) {
    const html = injectPage(await upstream.text(), target);
    res.writeHead(upstream.status || 200, Object.assign({}, CORS, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=30' }));
    res.end(req.method === 'HEAD' ? null : html);
    return;
  }

  const out = Object.assign({}, CORS, {
    'Content-Type': type,
    'Cache-Control': mode === 'fetch' ? 'public, max-age=90' : 'public, max-age=30'
  });
  const length = upstream.headers.get('content-length');
  if (length) out['Content-Length'] = length;
  const contentRange = upstream.headers.get('content-range');
  if (contentRange) out['Content-Range'] = contentRange;
  const acceptRanges = upstream.headers.get('accept-ranges');
  if (acceptRanges) out['Accept-Ranges'] = acceptRanges;
  res.writeHead(upstream.status || 200, out);
  if (req.method === 'HEAD') { res.end(); return; }
  const buf = Buffer.from(await upstream.arrayBuffer());
  res.end(buf);
}

http.createServer((req, res) => {
  handle(req, res).catch((err) => {
    try {
      if (!res.headersSent) json(res, { error: 'Server error', detail: String((err && err.message) || err || '') }, 500);
      else res.end();
    } catch (e) {}
  });
}).listen(PORT, '0.0.0.0', () => {
  console.log('Xies Server listening on port ' + PORT);
});
