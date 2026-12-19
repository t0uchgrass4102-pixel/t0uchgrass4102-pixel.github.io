// Xies Server — one free Cloudflare Worker that works as the server for Xies.
// Endpoints:
//   GET /health              -> { ok: true }
//   GET /fetch?url=...       -> raw page/JSON/image/audio through the server, with CORS
//   GET /api?url=...         -> same as /fetch
//   GET /page?url=...        -> HTML with <base> and the Xies click bridge for iframes (games/apps)
//
// Deploy: Cloudflare dashboard -> Workers & Pages -> Create -> Worker -> paste this file ->
// Deploy -> copy https://<your-worker>.<your-name>.workers.dev -> Xies Settings -> Xies Server.

const ALLOW_METHODS = 'GET, HEAD, OPTIONS';
const FETCH_TIMEOUT_MS = 15000;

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
        endpoints: ['/fetch?url=', '/api?url=', '/page?url=']
      });
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return json({ error: 'Use GET or HEAD.' }, 405);
    }

    let mode = '';
    if (here.pathname === '/fetch' || here.pathname === '/api' || here.pathname === '/json') mode = 'fetch';
    else if (here.pathname === '/page') mode = 'page';
    else return json({ error: 'Unknown endpoint. Try /fetch?url= or /page?url=.' }, 404);

    const target = targetFrom(request);
    if (!target) return json({ error: 'Missing or bad ?url=' }, 400);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    const headers = new Headers();
    headers.set('User-Agent', request.headers.get('User-Agent') || 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122 Safari/537.36');
    headers.set('Accept', request.headers.get('Accept') || '*/*');
    const range = request.headers.get('Range');
    if (range) headers.set('Range', range);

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
