(() => {
  'use strict';

  const PAGE_HTML = (() => {
    const clone = document.documentElement.cloneNode(true);
    let script = window.__XIES_SOURCE__ || '';
    clone.querySelectorAll('script').forEach((s) => {
      if (!script) script += s.textContent + '\n';
      s.remove();
    });
    return { html: '<!DOCTYPE html>\n' + clone.outerHTML, script: script };
  })();

  // A site script that fails a promise with a plain object is not a Xies error: settle it
  // quietly instead of letting it surface as an unhandled error in the page.
  window.addEventListener('unhandledrejection', (e) => {
    try {
      if (e && e.reason && !(e.reason instanceof Error)) e.preventDefault();
    } catch (err) {}
  });

  const PROXIES = [
    (u) => 'https://proxy.cors.dev/' + u,
    (u) => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
    (u) => 'https://api.allorigins.win/get?url=' + encodeURIComponent(u),
    (u) => 'https://cors.eu.org/' + u
  ];

  const PIPED_APIS = [
    'https://api.piped.private.coffee',
    'https://pipedapi.ducks.party'
  ];

  const INVIDIOUS_APIS = [
    'https://invidious.f5.si'
  ];

  const SERVER_KEY = 'xies_server';

  const APP_NAMES = {
    'fortnite.com': 'Fortnite',
    'roblox.com': 'Roblox',
    'scottgames.com': 'FNAF',
    'fnaffree.io': 'FNAF',
    'fivenightsatfreddysgame.io': 'FNAF',
    'minecraft.net': 'Minecraft',
    'newgrounds.com': 'Newgrounds',
    'poki.com': 'Poki',
    'crazygames.com': 'CrazyGames',
    'coolmathgames.com': 'Coolmath Games',
    'friv.com': 'Friv',
    'y8.com': 'Y8 Games',
    'miniclip.com': 'Miniclip',
    'silvergames.com': 'Silvergames',
    'blooket.com': 'Blooket',
    'gimkit.com': 'Gimkit',
    'kahoot.it': 'Kahoot',
    'chess.com': 'Chess.com',
    'krunker.io': 'Krunker',
    '1v1.lol': '1v1.LOL',
    'shellshock.io': 'Shell Shockers',
    'slither.io': 'Slither.io',
    'agar.io': 'Agar.io',
    'instagram.com': 'Instagram',
    'snapchat.com': 'Snapchat',
    'discord.com': 'Discord',
    'music.apple.com': 'Apple Music'
  };

  // Xies' own free Cloudflare servers: used first on every device, no setup needed.
  const DEFAULT_SERVERS = [
    'https://xies.t0uchgrass-4102.workers.dev',
    'https://xies-backup.t0uchgrass-4102.workers.dev'
  ];
  // Every Xies Server request carries the Xies key, so a Xies Server only answers Xies:
  // nobody else can use the free servers as their own proxy or spend their daily requests.
  const XIES_SERVER_KEY = 'xies-7c4e91a2';
  const XIES_PAGE_PATH = 'x.' + XIES_SERVER_KEY + '/';
  function xiesPageUrl(srv, url) { return srv + '/p/' + XIES_PAGE_PATH + url; }
  function xiesFetchUrl(srv, url) { return srv + '/fetch?url=' + encodeURIComponent(url) + '&k=' + XIES_SERVER_KEY; }
  function xiesIsServerUrl(u) {
    try {
      const s = typeof u === 'string' ? u : (u && u.url ? u.url : String(u && u.href ? u.href : u));
      const h = new URL(s, location.href).hostname.toLowerCase();
      return /(^|\.)t0uchgrass-4102\.workers\.dev$/.test(h);
    } catch (e) { return false; }
  }
  function xiesKeyInit(input, init) {
    if (!xiesIsServerUrl(input)) return init;
    try {
      const h = new Headers(input && input.url ? input.headers : undefined);
      if (init && init.headers) new Headers(init.headers).forEach((v, k) => h.set(k, v));
      h.set('X-Xies-Key', XIES_SERVER_KEY);
      return Object.assign({}, init || {}, { headers: h });
    } catch (e) { return init; }
  }
  function xiesOriginBase() {
    try {
      const o = String(location.origin || '');
      if (/^https?:\/\//i.test(o)) return o;
    } catch (e) {}
    return 'https://xies.org';
  }

  const GAME_HOSTS = ['fortnite.com', 'roblox.com', 'scottgames.com', 'fnaffree.io', 'fivenightsatfreddysgame.io', 'minecraft.net', 'newgrounds.com',
    'poki.com', 'crazygames.com', 'coolmathgames.com', 'friv.com', 'y8.com', 'miniclip.com', 'silvergames.com',
    'blooket.com', 'gimkit.com', 'kahoot.it', 'chess.com', 'krunker.io', '1v1.lol', 'shellshock.io',
    'slither.io', 'agar.io'];

  const QUICK_LINKS = [
    { name: 'YouTube', url: 'https://www.youtube.com/', color: '#ef4444', letter: 'Y' },
    { name: 'TikTok', url: 'https://www.tiktok.com/', color: '#ec4899', letter: 'T' },
    { name: 'Roblox', url: 'https://www.roblox.com/', color: '#e11d48', letter: 'R' },
    { name: 'Fortnite', url: 'https://www.fortnite.com/', color: '#8b5cf6', letter: 'F' },
    { name: 'Minecraft', url: 'https://www.minecraft.net/', color: '#16a34a', letter: 'M' },
    { name: 'Music', url: '', action: 'music', color: '#1db954', letter: '\u266b' },
    { name: 'Games', url: '', action: 'games', color: 'linear-gradient(135deg,#7c3aed,#ec4899)', letter: 'G' },
    { name: 'Movies', url: '', action: 'movies', color: 'linear-gradient(135deg,#db2777,#f59e0b)', letter: 'M' },
    { name: 'Soundboard', url: '', action: 'sound', color: 'linear-gradient(135deg,#0ea5e9,#22c55e)', letter: 'S' },
    { name: 'FreeMilk AI', url: '', action: 'ai', color: 'linear-gradient(135deg,#6366f1,#a855f7)', letter: 'AI' },
    { name: 'Kick', url: 'https://kick.com/', color: '#22c55e', letter: 'K' },
    { name: 'Twitch', url: 'https://www.twitch.tv/', color: '#9146ff', letter: 'T' },
    { name: 'Snapchat', url: 'https://www.snapchat.com/', color: '#facc15', letter: 'S' },
    { name: 'Instagram', url: 'https://www.instagram.com/', color: '#e1306c', letter: 'I' },
    { name: 'Discord', url: 'https://discord.com/', color: '#5865f2', letter: 'D' },
    { name: 'FNAF', url: 'https://fnaffree.io/', color: '#7c3aed', letter: 'F' },
    { name: 'FNF', url: 'https://www.crazygames.com/game/friday-night-funkin', color: '#facc15', letter: 'F' },
    { name: 'Poki', url: 'https://poki.com/', color: '#8b5cf6', letter: 'P' },
    { name: 'CrazyGames', url: 'https://www.crazygames.com/', color: '#f97316', letter: 'C' },
    { name: 'Blooket', url: 'https://www.blooket.com/', color: '#0ea5e9', letter: 'B' },
    { name: 'Gimkit', url: 'https://www.gimkit.com/', color: '#22c55e', letter: 'G' },
    { name: 'Kahoot', url: 'https://kahoot.it/', color: '#7c3aed', letter: 'K' },
    { name: 'Chess', url: 'https://www.chess.com/', color: '#64748b', letter: 'C' },
    { name: 'Slither.io', url: 'https://slither.io/', color: '#16a34a', letter: 'S' },
    { name: '1v1.LOL', url: 'https://1v1.lol/', color: '#ef4444', letter: '1' },
    { name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Main_Page', color: '#3b82f6', letter: 'W' },
    { name: 'BBC News', url: 'https://www.bbc.com/news', color: '#dc2626', letter: 'B' },
    { name: 'Gutenberg', url: 'https://www.gutenberg.org/', color: '#b45309', letter: 'G' },
    { name: 'NASA', url: 'https://www.nasa.gov/', color: '#1d4ed8', letter: 'N' },
    { name: 'GitHub', url: 'https://github.com/', color: '#334155', letter: 'G' },
    { name: 'Bing', url: 'https://www.bing.com/', color: '#f97316', letter: 'B' },
    { name: 'Hacker News', url: 'https://news.ycombinator.com/', color: '#fb923c', letter: 'H' },
    { name: 'W3Schools', url: 'https://www.w3schools.com/', color: '#22c55e', letter: 'W' },
    { name: 'MDN', url: 'https://developer.mozilla.org/', color: '#64748b', letter: 'M' },
    { name: 'Example', url: 'https://example.com/', color: '#a78bfa', letter: 'E' },
    { name: 'ElWeb', url: 'https://elweb-upfql7.freebuff.site/app#/ai', color: '#38bdf8', letter: 'E' }
  ];

  const AD_HOSTS = [
    'doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'googletagservices.com',
    'adservice.google.com', 'ads.google.com', 'amazon-adsystem.com', 'adnxs.com', 'adsrvr.org',
    'criteo.com', 'criteo.net', 'taboola.com', 'outbrain.com', 'pubmatic.com', 'rubiconproject.com',
    'openx.net', 'casalemedia.com', 'quantserve.com', 'scorecardresearch.com', 'adroll.com',
    'sharethrough.com', 'teads.tv', 'media.net', 'mgid.com', 'revcontent.com', 'yieldmo.com',
    'spotxchange.com', 'indexww.com', '33across.com', 'gumgum.com', 'districtm.io',
    'google-analytics.com', 'analytics.google.com', 'googletagmanager.com', 'hotjar.com',
    'clarity.ms', 'mixpanel.com', 'segment.io', 'amplitude.com', 'fullstory.com',
    'mouseflow.com', 'crazyegg.com'
  ];

  const AD_CSS = '.adsbygoogle,ins.adsbygoogle,' +
    '.ad,.ads,.advert,.adverts,.advertisement,.advertising,' +
    '.ad-banner,.ad-container,.ad-wrapper,.ad-slot,.ad-unit,.ad-box,.ad-block,' +
    '[id="ad"],[id="ads"],[id^="ad-"],[id^="ads-"],[id^="google_ads"],[id^="div-gpt-ad"],' +
    '[class*="advert"],[class*="adsbygoogle"],[data-ad],[data-ad-slot],[data-ad-client],' +
    'iframe[src*="doubleclick.net"],iframe[src*="googlesyndication.com"],' +
    'iframe[src*="amazon-adsystem.com"],iframe[src*="adnxs.com"],' +
    'iframe[id^="google_ads_iframe"]{display:none!important}';

  const GUEST_CSS = '[class*="signin-modal"],[class*="sign-in-modal"],' +
    '[class*="login-modal"],[class*="signup-modal"],[class*="auth-modal"],' +
    '[role="dialog"][aria-label*="sign in" i],[role="dialog"][aria-label*="log in" i]{display:none!important}';

  const ICON_PROXY = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
    '<rect width="64" height="64" rx="14" fill="#2563eb"/>' +
    '<circle cx="22" cy="22" r="6" fill="none" stroke="#fff" stroke-width="5"/>' +
    '<path d="M42 16l12 12M54 16L42 28" stroke="#fff" stroke-width="5" stroke-linecap="round"/>' +
    '</svg>'
  );

  const ICON_DOCS = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
    '<rect width="64" height="64" rx="12" fill="#1a73e8"/>' +
    '<rect x="18" y="12" width="28" height="40" rx="3" fill="#fff"/>' +
    '<rect x="23" y="21" width="18" height="3" fill="#1a73e8"/>' +
    '<rect x="23" y="29" width="18" height="3" fill="#1a73e8"/>' +
    '<rect x="23" y="37" width="12" height="3" fill="#1a73e8"/>' +
    '</svg>'
  );

  const LOADING_DOC = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' +
    'html,body{height:100%;margin:0}' +
    'body{display:grid;place-items:center;background:#0d1118;color:#7c8aa5;' +
    'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:.9rem}' +
    '</style></head><body>Loading…</body></html>';

  const tabstripEl = document.getElementById('tabstrip');
  const startEl = document.getElementById('start');
  const tilesEl = document.getElementById('tiles');
  const viewportEl = document.getElementById('viewport');
  const urlForm = document.getElementById('urlForm');
  const urlInput = document.getElementById('urlInput');
  const backBtn = document.getElementById('backBtn');
  const reloadBtn = document.getElementById('reloadBtn');
  const homeBtn = document.getElementById('homeBtn');
  const adsBtn = document.getElementById('adsBtn');
  const cloakBtn = document.getElementById('cloakBtn');
  const panicBtn = document.getElementById('panicBtn');
  const decoyEl = document.getElementById('decoy');
  const progressEl = document.getElementById('progress');
  const faviconEl = document.getElementById('favicon');
  const cookieEl = document.getElementById('cookie');
  const cookieAccept = document.getElementById('cookieAccept');
  const cookieDecline = document.getElementById('cookieDecline');
  const aiBtn = document.getElementById('aiBtn');
  const aiPanel = document.getElementById('aiPanel');
  const aiLog = document.getElementById('aiLog');
  const aiForm = document.getElementById('aiForm');
  const aiInput = document.getElementById('aiInput');
  const aiSend = document.getElementById('aiSend');
  const aiFoot = document.getElementById('aiFoot');
  const aiClear = document.getElementById('aiClear');
  const aiScreen = document.getElementById('aiScreen');
  const aiShot = document.getElementById('aiShot');
  const screenFile = document.getElementById('screenFile');
  const aiClose = document.getElementById('aiClose');
  const aiContextEl = document.getElementById('aiContext');
  const settingsBtn = document.getElementById('settingsBtn');
  const settingsPanel = document.getElementById('settingsPanel');
  const settingsClose = document.getElementById('settingsClose');
  const searchEngineSel = document.getElementById('searchEngine');
  const setAds = document.getElementById('setAds');
  const setPopups = document.getElementById('setPopups');
  const settingsHome = document.getElementById('settingsHome');
  const settingsClear = document.getElementById('settingsClear');
  const settingsSub = document.getElementById('settingsSub');
  const aboutBlankBtn = document.getElementById('aboutBlankBtn');
  const reviewBtn = document.getElementById('reviewBtn');
  const reviewPanel = document.getElementById('reviewPanel');
  const reviewClose = document.getElementById('reviewClose');
  const reviewContext = document.getElementById('reviewContext');
  const reviewGood = document.getElementById('reviewGood');
  const reviewBad = document.getElementById('reviewBad');
  const reviewText = document.getElementById('reviewText');
  const reviewSend = document.getElementById('reviewSend');
  const reviewClear = document.getElementById('reviewClear');
  const reviewList = document.getElementById('reviewList');
  const updateToast = document.getElementById('updateToast');
  const updateText = document.getElementById('updateText');
  const updateReload = document.getElementById('updateReload');
  const updateClose = document.getElementById('updateClose');
  const backgroundBtn = document.getElementById('backgroundBtn');
  const bgPanel = document.getElementById('bgPanel');
  const bgClose = document.getElementById('bgClose');
  const bgPreview = document.getElementById('bgPreview');
  const bgMonthly = document.getElementById('bgMonthly');
  const bgUpload = document.getElementById('bgUpload');
  const bgPaste = document.getElementById('bgPaste');
  const bgRandom = document.getElementById('bgRandom');
  const bgUrl = document.getElementById('bgUrl');
  const bgUrlGo = document.getElementById('bgUrlGo');
  const bgSwatches = document.getElementById('bgSwatches');
  const bgFile = document.getElementById('bgFile');
  const bgNote = document.getElementById('bgNote');
  const accessBtn = document.getElementById('accessBtn');
  const accessPanel = document.getElementById('accessPanel');
  const accessClose = document.getElementById('accessClose');
  const accessSite = document.getElementById('accessSite');
  const accessUser = document.getElementById('accessUser');
  const accessPass = document.getElementById('accessPass');
  const accessSave = document.getElementById('accessSave');
  const accessClear = document.getElementById('accessClear');
  const accessList = document.getElementById('accessList');
  const soundBtn = document.getElementById('soundBtn');
  const soundPanel = document.getElementById('soundPanel');
  const soundClose = document.getElementById('soundClose');
  const soundAdd = document.getElementById('soundAdd');
  const soundContext = document.getElementById('soundContext');
  const soundBoards = document.getElementById('soundBoards');
  const soundGrid = document.getElementById('soundGrid');
  const soundFile = document.getElementById('soundFile');
  const soundNote = document.getElementById('soundNote');
  const updatesBtn = document.getElementById('updatesBtn');
  const updatesPanel = document.getElementById('updatesPanel');
  const updatesClose = document.getElementById('updatesClose');
  const updatesList = document.getElementById('updatesList');
  const updatesReload = document.getElementById('updatesReload');
  const moviesPanel = document.getElementById('moviesPanel');
  const moviesClose = document.getElementById('moviesClose');
  const mhForm = document.getElementById('mhForm');
  const mhSearch = document.getElementById('mhSearch');
  const mhHero = document.getElementById('mhHero');
  const mhChips = document.getElementById('mhChips');
  const mhRows = document.getElementById('mhRows');
  const mhNote = document.getElementById('mhNote');
  const gamesPanel = document.getElementById('gamesPanel');
  const gamesClose = document.getElementById('gamesClose');
  const ghGrid = document.getElementById('ghGrid');
  const ghSearch = document.getElementById('ghSearch');
  const ghForm = document.getElementById('ghForm');
  const ghCount = document.getElementById('ghCount');
  const ghCloud = document.getElementById('ghCloud');
  const ghNote = document.getElementById('ghNote');
  const cleanForm = document.getElementById('cleanForm');
  const cleanInput = document.getElementById('cleanInput');
  const cleanEngine = document.getElementById('cleanEngine');
  const slashEl = document.getElementById('slash');
  let slashTimer = null;
  const exploreFreeMilk = document.getElementById('exploreFreeMilk');
  const exploreFix = document.getElementById('exploreFix');
  const aiTitle = document.getElementById('aiTitle');
  const fmSplash = document.getElementById('fmSplash');
  const fixPanel = document.getElementById('fixPanel');
  const fixBtn = document.getElementById('fixBtn');
  const fixClose = document.getElementById('fixClose');
  const fixArea = document.getElementById('fixArea');
  const fixText = document.getElementById('fixText');
  const fixSave = document.getElementById('fixSave');
  const fixCopy = document.getElementById('fixCopy');
  const fixList = document.getElementById('fixList');
  const fixNote = document.getElementById('fixNote');
  const fixReload = document.getElementById('fixReload');
  const fixCache = document.getElementById('fixCache');
  const fixServerOff = document.getElementById('fixServerOff');
  const fixResetSearch = document.getElementById('fixResetSearch');
  const fixCheckSites = document.getElementById('fixCheckSites');
  const fixAskAi = document.getElementById('fixAskAi');
  const fixSites = document.getElementById('fixSites');
  const devFbiDownload = document.getElementById('devFbiDownload');
  const devAiMaint = document.getElementById('devAiMaint');
  const serverUrl = document.getElementById('serverUrl');
  const serverSave = document.getElementById('serverSave');
  const serverNote = document.getElementById('serverNote');
  const aiStrengthSel = document.getElementById('aiStrength');
  const aiTimeSel = document.getElementById('aiTime');
  const aiStrengthQuick = document.getElementById('aiStrengthQuick');
  const aiTimeQuick = document.getElementById('aiTimeQuick');
  const aiTuneNote = document.getElementById('aiTuneNote');
  const aiScreenBar = document.getElementById('aiScreenBar');
  const aiScreenStrengthSel = document.getElementById('aiScreenStrength');
  const aiScreenTimeSel = document.getElementById('aiScreenTime');
  const aiScreenNote = document.getElementById('aiScreenNote');
  let aiScreenMode = false;

  const tabs = [];
  let activeId = null;
  let nextId = 1;
  let cloaked = false;
  let decoyOpen = false;
  let blockAds = true;

  function storageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (e) {
      // Storage can be unavailable in private mode; the UI still works.
    }
  }

  let cookieChoice = storageGet('xies_cookie_choice');
  let aiOpen = false;
  let aiBusy = false;
  let aiCooldownUntil = 0;
  let aiCooldownTimer = null;
  let aiMessages = [];
  let settingsOpen = false;
  let blockPopups = storageGet('xies_block_popups') !== '0';
  const pageCache = new Map();
  // Recently opened sites, shown as tiles on the home screen and prefetched in the background.
  const RECENT_KEY = 'xies_recent_sites';
  const RECENT_MAX = 8;
  function siteHostOf(url) {
    try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { return ''; }
  }
  function searchUrlLike(url) {
    try {
      const u = new URL(url);
      return /(^|\.)(bing|google|duckduckgo|brave|yahoo|ecosia|startpage)\./i.test(u.hostname) &&
        /\/(search|webhp|html)(\/|\?|$)/i.test(u.pathname + '/');
    } catch (e) { return false; }
  }
  function recentSites() {
    let list = [];
    try {
      const parsed = JSON.parse(storageGet(RECENT_KEY) || '[]');
      if (Array.isArray(parsed)) list = parsed;
    } catch (e) { list = []; }
    const out = [];
    const seen = {};
    list.forEach((item) => {
      const u = typeof item === 'string' ? item : String((item && item.url) || '');
      if (!/^https?:\/\//i.test(u)) return;
      const host = siteHostOf(u);
      if (!host || seen[host]) return;
      const title = item && item.title ? String(item.title).trim().slice(0, 60) : '';
      seen[host] = true;
      out.push({ url: u, host: host, title: title || host, t: (item && item.t) || 0 });
    });
    return out.slice(0, RECENT_MAX);
  }
  function recordRecentSite(url, title) {
    if (!/^https?:\/\//i.test(String(url || ''))) return;
    const host = siteHostOf(url);
    if (!host || host === location.hostname || searchUrlLike(url)) return;
    const old = recentSites();
    const prev = old.filter((s) => s.host === host)[0];
    if (prev && !title && prev.url === url) return;
    const list = old.filter((s) => s.host !== host);
    list.unshift({ url: url, host: host, title: String(title || '').trim().slice(0, 60) || host, t: Date.now() });
    try { storageSet(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX))); } catch (e) {}
    if (typeof paintRecentTiles === 'function') paintRecentTiles();
  }
  const ytCache = new Map();
  let fmMode = false;
  let fixOpen = false;
  let fixes = [];
  try {
    fixes = JSON.parse(storageGet('xies_fixes') || '[]');
    if (!Array.isArray(fixes)) fixes = [];
  } catch (e) {
    fixes = [];
  }
  let reviewOpen = false;
  let reviewType = '';
  let pendingUpdate = '';
  let bgOpen = false;
  let accessOpen = false;
  let soundOpen = false;
  let soundActive = 'memes';
  let soundCtx = null;
  let soundCustom = [];
  try {
    soundCustom = JSON.parse(storageGet('xies_sound_boards') || '[]');
    if (!Array.isArray(soundCustom)) soundCustom = [];
  } catch (e) {
    soundCustom = [];
  }
  let accessAccounts = [];
  try {
    accessAccounts = JSON.parse(storageGet('xies_access') || '[]');
    if (!Array.isArray(accessAccounts)) accessAccounts = [];
  } catch (e) {
    accessAccounts = [];
  }
  let reviews = [];
  try {
    reviews = JSON.parse(storageGet('xies_reviews') || '[]');
    if (!Array.isArray(reviews)) reviews = [];
  } catch (e) {
    reviews = [];
  }

  const decoder = document.createElement('textarea');

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function decodeEntities(s) {
    decoder.innerHTML = s;
    return decoder.value;
  }

  function safeWords(s) {
    return String(s || '').replace(/\b(fuck\w*|shit\w*|bitch\w*|asshole\w*|dick\w*|cunt\w*|slut\w*|whore\w*|piss\w*)\b/gi, '***');
  }

  function pageText(html) {
    if (!html) return '';
    return String(html)
      .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<\/(p|div|li|h[1-6]|tr|section|article|blockquote|pre)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/[ \t]+/g, ' ')
      .replace(/\n\s*\n+/g, '\n')
      .trim();
  }

  function activeTab() {
    for (const t of tabs) if (t.id === activeId) return t;
    return null;
  }

  function currentUrl(tab) {
    return tab.index >= 0 ? tab.history[tab.index] : '';
  }

  const SITE_ALIASES = {
    youtube: 'https://www.youtube.com/',
    'youtube kids': 'https://www.youtubekids.com/',
    youtubekids: 'https://www.youtubekids.com/',
    'youtube music': 'https://music.youtube.com/',
    youtubemusic: 'https://music.youtube.com/',
    watch: 'https://www.youtube.com/',
    videos: 'https://www.youtube.com/',
    google: 'https://www.google.com/',
    gmail: 'https://mail.google.com/',
    'google docs': 'https://docs.google.com/',
    'google drive': 'https://drive.google.com/',
    'google classroom': 'https://classroom.google.com/',
    'google maps': 'https://www.google.com/maps/',
    maps: 'https://www.google.com/maps/',
    translate: 'https://translate.google.com/',
    wikipedia: 'https://www.wikipedia.org/',
    wiki: 'https://www.wikipedia.org/',
    reddit: 'https://www.reddit.com/',
    tiktok: 'https://www.tiktok.com/',
    instagram: 'https://www.instagram.com/',
    insta: 'https://www.instagram.com/',
    ig: 'https://www.instagram.com/',
    snap: 'https://www.snapchat.com/',
    facebook: 'https://www.facebook.com/',
    twitter: 'https://x.com/',
    x: 'https://x.com/',
    netflix: 'https://www.netflix.com/',
    hulu: 'https://www.hulu.com/',
    disneyplus: 'https://www.disneyplus.com/',
    'disney plus': 'https://www.disneyplus.com/',
    max: 'https://www.max.com/',
    'hbo max': 'https://www.max.com/',
    primevideo: 'https://www.primevideo.com/',
    'prime video': 'https://www.primevideo.com/',
    peacock: 'https://www.peacocktv.com/',
    paramountplus: 'https://www.paramountplus.com/',
    tubi: 'https://tubitv.com/',
    pluto: 'https://pluto.tv/',
    crunchyroll: 'https://www.crunchyroll.com/',
    spotify: 'https://open.spotify.com/',
    soundcloud: 'https://soundcloud.com/',
    music: 'https://music.youtube.com/',
    amazon: 'https://www.amazon.com/',
    github: 'https://github.com/',
    roblox: 'https://www.roblox.com/',
    fortnite: 'https://www.fortnite.com/',
    minecraft: 'https://www.minecraft.net/',
    fnf: 'https://www.crazygames.com/game/friday-night-funkin',
    fnaf: 'https://fnaffree.io/',
    discord: 'https://discord.com/',
    twitch: 'https://www.twitch.tv/',
    kick: 'https://kick.com/',
    pinterest: 'https://www.pinterest.com/',
    snapchat: 'https://www.snapchat.com/',
    whatsapp: 'https://web.whatsapp.com/',
    canva: 'https://www.canva.com/',
    docs: 'https://docs.google.com/',
    drive: 'https://drive.google.com/',
    classroom: 'https://classroom.google.com/',
    bing: 'https://www.bing.com/',
    duckduckgo: 'https://duckduckgo.com/',
    ddg: 'https://duckduckgo.com/',
    khanacademy: 'https://www.khanacademy.org/',
    'khan academy': 'https://www.khanacademy.org/',
    quizlet: 'https://quizlet.com/',
    brainly: 'https://brainly.com/',
    desmos: 'https://www.desmos.com/calculator',
    wolframalpha: 'https://www.wolframalpha.com/',
    coolmathgames: 'https://www.coolmathgames.com/',
    'cool math games': 'https://www.coolmathgames.com/',
    poki: 'https://poki.com/',
    friv: 'https://www.friv.com/',
    crazygames: 'https://www.crazygames.com/',
    y8: 'https://www.y8.com/',
    blooket: 'https://www.blooket.com/',
    gimkit: 'https://www.gimkit.com/',
    kahoot: 'https://kahoot.it/',
    quizizz: 'https://quizizz.com/',
    prodigy: 'https://www.prodigygame.com/',
    agar: 'https://agar.io/',
    slither: 'https://slither.io/',
    krunker: 'https://krunker.io/',
    shellshockers: 'https://shellshock.io/',
    skribbl: 'https://skribbl.io/',
    garticphone: 'https://garticphone.com/',
    photopea: 'https://www.photopea.com/',
    archive: 'https://archive.org/',
    ao3: 'https://archiveofourown.org/',
    webtoon: 'https://www.webtoons.com/',
    imdb: 'https://www.imdb.com/',
    espn: 'https://www.espn.com/',
    weather: 'https://weather.com/',
    outlook: 'https://outlook.live.com/',
    office: 'https://www.office.com/',
    teams: 'https://teams.microsoft.com/',
    zoom: 'https://zoom.us/',
    meet: 'https://meet.google.com/',
    appstore: 'https://www.apple.com/app-store/',
    playstore: 'https://play.google.com/',
    chatgpt: 'https://chatgpt.com/',
    gemini: 'https://gemini.google.com/',
    claude: 'https://claude.ai/',
    characterai: 'https://character.ai/',
    xbox: 'https://www.xbox.com/',
    'xbox cloud': 'https://www.xbox.com/play/',
    playstation: 'https://www.playstation.com/',
    steam: 'https://store.steampowered.com/',
    epicgames: 'https://store.epicgames.com/'
  };

  const DIRECT_HOSTS = [
    'tiktok.com', 'kick.com', 'twitch.tv', 'youtube.com', 'youtubekids.com',
    'instagram.com', 'facebook.com', 'snapchat.com', 'discord.com', 'netflix.com',
    'hulu.com', 'disneyplus.com', 'max.com', 'primevideo.com', 'peacocktv.com',
    'paramountplus.com', 'tubitv.com', 'pluto.tv', 'crunchyroll.com', 'spotify.com',
    'soundcloud.com', 'reddit.com', 'pinterest.com', 'whatsapp.com', 'telegram.org',
    'roblox.com', 'canva.com', 'khanacademy.org', 'quizlet.com', 'brainly.com',
    'blooket.com', 'gimkit.com', 'kahoot.it', 'quizizz.com', 'prodigygame.com',
    'desmos.com', 'wolframalpha.com', 'photopea.com', 'x.com', 'twitter.com',
    'chatgpt.com', 'gemini.google.com', 'claude.ai', 'character.ai', 'google.com',
    'duckduckgo.com', 'search.brave.com', 'espn.com', 'imdb.com', 'weather.com',
    'outlook.live.com', 'office.com', 'teams.microsoft.com', 'zoom.us',
    'play.google.com', 'apple.com', 'archive.org', 'webtoons.com', 'archiveofourown.org'
  ];

  function searchUrlFor(query) {
    const engine = storageGet('xies_search_engine') || 'bing';
    const bases = {
      bing: 'https://www.bing.com/search?q=',
      duckduckgo: 'https://duckduckgo.com/html/?q=',
      google: 'https://www.google.com/search?q=',
      brave: 'https://search.brave.com/search?q='
    };
    return (bases[engine] || bases.bing) + encodeURIComponent(query);
  }

  function normalizeUrl(raw) {
    let s = String(raw || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    s = s.replace(/\.+$/, '');
    const key = s.toLowerCase().replace(/\s+/g, ' ');
    if (SITE_ALIASES[key]) return SITE_ALIASES[key];
    if (/\s/.test(s)) {
      return searchUrlFor(s);
    }
    if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(s)) {
      return 'https://' + s;
    }
    if (/^[a-z0-9][a-z0-9-]*$/i.test(s)) {
      return 'https://' + s + '.com/';
    }
    return searchUrlFor(s);
  }

  function extractTitle(html, url) {
    const m = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    let t = m ? decodeEntities(m[1].replace(/\s+/g, ' ').trim()) : '';
    if (!t) {
      try {
        t = new URL(url).hostname.replace(/^www\./, '');
      } catch (e) {
        t = 'Page';
      }
    }
    return t.slice(0, 60) || 'Page';
  }

  function isBlockedHost(host) {
    for (const d of AD_HOSTS) {
      if (host === d || host.endsWith('.' + d)) return true;
    }
    return false;
  }

  function isBlockedUrl(raw, base) {
    try {
      return isBlockedHost(new URL(raw, base).hostname.toLowerCase());
    } catch (e) {
      return false;
    }
  }

  function parseStartTime(raw) {
    if (!raw) return '';
    const v = String(raw).trim();
    if (/^\d+$/.test(v)) return v;
    let s = 0;
    let m = v.match(/(\d+)\s*h/i);
    if (m) s += parseInt(m[1], 10) * 3600;
    m = v.match(/(\d+)\s*m/i);
    if (m) s += parseInt(m[1], 10) * 60;
    m = v.match(/(\d+)\s*s/i);
    if (m) s += parseInt(m[1], 10);
    return s ? String(s) : '';
  }

  function parseYouTube(rawUrl) {
    let u;
    try {
      u = new URL(rawUrl);
    } catch (e) {
      return null;
    }
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    let id = '';
    if (host === 'youtu.be') {
      id = u.pathname.split('/').filter(Boolean)[0] || '';
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'music.youtube.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v') || '';
      else {
        const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/);
        if (m) id = m[1];
      }
    } else {
      return null;
    }
    id = id.replace(/[^A-Za-z0-9_-]/g, '');
    const list = (u.searchParams.get('list') || '').replace(/[^A-Za-z0-9_-]/g, '');
    if (!id && !list) return null;
    return {
      id: id,
      list: list,
      start: parseStartTime(u.searchParams.get('t') || u.searchParams.get('start') || ''),
      url: rawUrl
    };
  }

  function parseYouTubeHome(rawUrl) {
    let u;
    try { u = new URL(rawUrl); } catch (e) { return null; }
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    if (host !== 'youtube.com' && host !== 'youtu.be') return null;
    if (u.pathname === '/' || u.pathname === '') return { query: '' };
    return null;
  }

  function parseYouTubeResults(rawUrl) {
    let u;
    try { u = new URL(rawUrl); } catch (e) { return null; }
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    if (host !== 'youtube.com') return null;
    if (u.pathname !== '/results' && u.pathname !== '/results/') return null;
    const q = u.searchParams.get('search_query') || u.searchParams.get('q') || '';
    return { query: String(q).slice(0, 100) };
  }

  function fmtDur(sec) {
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s).padStart(2, '0');
  }

  function fmtViews(n) {
    if (n === null || n === undefined || n === '' || isNaN(Number(n))) return '';
    n = Number(n);
    if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B views';
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M views';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K views';
    return n + ' views';
  }

  function normVideo(it) {
    if (!it || typeof it !== 'object') return null;
    if (it.type && it.type !== 'video' && it.type !== 'stream') return null;
    let id = it.videoId || '';
    if (!id && it.url) {
      const m = String(it.url).match(/[?&]v=([A-Za-z0-9_-]{6,})/);
      if (m) id = m[1];
    }
    id = String(id || '').replace(/[^A-Za-z0-9_-]/g, '');
    if (id.length < 6) return null;
    const title = String(it.title || '').replace(/\s+/g, ' ').trim();
    if (!title) return null;
    let thumb = '';
    if (Array.isArray(it.videoThumbnails) && it.videoThumbnails.length) {
      const pick = it.videoThumbnails.find((t) => t && Number(t.width) >= 300) || it.videoThumbnails[0];
      thumb = pick && pick.url ? String(pick.url) : '';
    }
    if (!thumb && it.thumbnail) thumb = String(it.thumbnail);
    if (!thumb) thumb = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
    let views = null;
    if (typeof it.views === 'number') views = it.views;
    else if (typeof it.viewCount === 'number') views = it.viewCount;
    else if (it.views !== undefined && it.views !== null && it.views !== '' && !isNaN(Number(it.views))) views = Number(it.views);
    if (views !== null && Number(views) < 0) views = null;
    const dur = Number(it.duration || it.lengthSeconds || 0);
    const pub = it.uploadedDate || it.publishedText || '';
    return {
      id: id,
      title: title.slice(0, 120),
      author: String(it.uploaderName || it.uploader || it.author || '').slice(0, 60),
      thumb: thumb,
      duration: dur > 0 ? dur : 0,
      views: views,
      published: String(pub === null || pub === undefined ? '' : pub).slice(0, 30)
    };
  }

  async function jsonRace(urls, timeout) {
    const limit = timeout || 6000;
    const racers = urls.map((u) => {
      const ctrl = new AbortController();
      const p = new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          ctrl.abort();
          reject(new Error('Video server timed out'));
        }, limit);
        fetch(u, { signal: ctrl.signal })
          .then((res) => {
            if (!res.ok) throw new Error('Video server returned HTTP ' + res.status);
            return res.json();
          })
          .then((data) => {
            clearTimeout(timer);
            resolve({ data: data, ctrl: ctrl });
          })
          .catch((err) => {
            clearTimeout(timer);
            reject(err);
          });
      });
      return { p: p, ctrl: ctrl };
    });
    let winner = null;
    try {
      winner = await firstOf(racers.map((r) => r.p));
    } catch (e) {
      winner = null;
    }
    if (!winner) throw new Error('No video server answered.');
    racers.forEach((r) => {
      if (r.ctrl !== winner.ctrl) {
        try { r.ctrl.abort(); } catch (e) {}
      }
    });
    return winner.data;
  }

  function ytInitialDataFrom(html) {
    const text = String(html || '');
    const i = text.indexOf('ytInitialData');
    if (i < 0) return null;
    let j = i + 12;
    while (j < text.length && text.charAt(j) !== '=' && text.charAt(j) !== '{') j++;
    if (text.charAt(j) === '=') j++;
    while (j < text.length && /\s/.test(text.charAt(j))) j++;
    if (text.charAt(j) !== '{') {
      const k = text.indexOf('{', j);
      if (k < 0) return null;
      j = k;
    }
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let k = j; k < text.length; k++) {
      const c = text.charAt(k);
      if (inStr) {
        if (esc) esc = false;
        else if (c === '\\') esc = true;
        else if (c === '"') inStr = false;
        continue;
      }
      if (c === '"') { inStr = true; continue; }
      if (c === '{') depth++;
      else if (c === '}') {
        depth--;
        if (depth === 0) {
          try { return JSON.parse(text.slice(j, k + 1)); } catch (e) { return null; }
        }
      }
    }
    return null;
  }
  function ytDurSec(text) {
    const parts = String(text || '').trim().split(':').map((p) => Number(p) || 0);
    if (!parts.length || !parts[0] && parts.length === 1) return 0;
    let s = 0;
    parts.forEach((p) => { s = s * 60 + p; });
    return s;
  }
  function ytViewsNum(text) {
    const m = String(text || '').replace(/,/g, '').match(/([\d.]+)\s*([KMB])?/i);
    if (!m) return null;
    let n = Number(m[1]);
    if (!isFinite(n)) return null;
    const u = (m[2] || '').toUpperCase();
    if (u === 'K') n *= 1000;
    else if (u === 'M') n *= 1000000;
    else if (u === 'B') n *= 1000000000;
    return Math.round(n);
  }
  function ytServerSearch(q) {
    const target = q
      ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&app=desktop&persist_app=1'
      : 'https://www.youtube.com/?app=desktop&persist_app=1';
    const cands = [];
    try {
      healthyServers().slice(0, 2).forEach((s) => {
        if (cbModeOn()) cands.push(s + '/fetch?e=' + cbModeB64(target) + '&k=' + XIES_SERVER_KEY);
        cands.push(xiesFetchUrl(s, target));
      });
      healthyServers().slice(0, 1).forEach((s) => cands.push(xiesPageUrl(s, target)));
    } catch (e) {}
    cands.push('https://api.allorigins.win/raw?url=' + encodeURIComponent(target));
    cands.push('https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(target));
    if (!cands.length) return Promise.reject(new Error('No server'));
    return fetchTextCandidates(cands, (t) => !!t && t.length > 5000 && t.indexOf('ytInitialData') >= 0, 10000)
      .then((html) => {
      const data = ytInitialDataFrom(html);
      if (!data) throw new Error('No YouTube data');
      const videos = [];
      const seen = {};
      const walk = (node, depth) => {
        if (!node || typeof node !== 'object' || depth > 14 || videos.length >= 30) return;
        if (Array.isArray(node)) {
          for (let i = 0; i < node.length && videos.length < 30; i++) walk(node[i], depth + 1);
          return;
        }
        const r = node.videoRenderer || node.gridVideoRenderer || node.compactVideoRenderer;
        if (r && r.videoId) {
          const id = String(r.videoId || '').replace(/[^A-Za-z0-9_-]/g, '');
          if (id.length >= 6 && !seen[id]) {
            seen[id] = 1;
            const t = r.title || {};
            const title = t.simpleText || (t.runs && t.runs[0] && t.runs[0].text) || (r.headline && (r.headline.simpleText || (r.headline.runs && r.headline.runs[0] && r.headline.runs[0].text))) || '';
            const owner = r.ownerText || r.longBylineText || r.shortBylineText || {};
            const author = (owner.runs && owner.runs[0] && owner.runs[0].text) || owner.simpleText || '';
            const lengthText = (r.lengthText && r.lengthText.simpleText) || '';
            const thumbs = (r.thumbnail && r.thumbnail.thumbnails) || [];
            const pick = thumbs[thumbs.length - 1] || {};
            const vc = r.viewCountText || {};
            const viewsText = vc.simpleText || (vc.runs && vc.runs[0] && vc.runs[0].text) || '';
            const pub = (r.publishedTimeText && r.publishedTimeText.simpleText) || '';
            if (title) {
              videos.push({
                id: id,
                title: String(title).replace(/\s+/g, ' ').trim().slice(0, 120),
                author: String(author).slice(0, 60),
                thumb: String(pick.url || ('https://i.ytimg.com/vi/' + id + '/hqdefault.jpg')),
                duration: ytDurSec(lengthText),
                views: ytViewsNum(viewsText),
                published: String(pub).slice(0, 30)
              });
            }
          }
        }
        const keys = Object.keys(node);
        for (let i = 0; i < keys.length && videos.length < 30; i++) {
          const k = keys[i];
          if (k === 'videoRenderer' || k === 'gridVideoRenderer' || k === 'compactVideoRenderer') continue;
          const v = node[k];
          if (v && typeof v === 'object') walk(v, depth + 1);
        }
      };
      walk(data, 0);
      if (!videos.length) throw new Error('No videos');
      return videos.slice(0, 24);
    });
  }
  function firstVideos(list) {
    return new Promise((resolve, reject) => {
      let left = list.length;
      if (!left) { reject(new Error('No videos found.')); return; }
      let done = false;
      list.forEach((p) => {
        p.then((v) => {
          if (done) return;
          if (v && v.length) { done = true; resolve(v); return; }
          left--;
          if (left === 0) reject(new Error('No videos found.'));
        }).catch(() => {
          left--;
          if (left === 0 && !done) reject(new Error('No videos found.'));
        });
      });
    });
  }
  async function ytVideos(query) {
    const q = String(query || '').trim().slice(0, 100);
    const key = (q ? 'q:' : 'trend:') + q.toLowerCase();
    if (ytCache.has(key)) return ytCache.get(key);
    const srv = serverUsable();
    const urls = [];
    if (q) {
      PIPED_APIS.forEach((b) => urls.push(b + '/search?q=' + encodeURIComponent(q) + '&filter=videos'));
      INVIDIOUS_APIS.forEach((b) => urls.push(b + '/api/v1/search?q=' + encodeURIComponent(q) + '&type=video'));
    } else {
      PIPED_APIS.forEach((b) => urls.push(b + '/trending?region=US'));
      INVIDIOUS_APIS.forEach((b) => urls.push(b + '/api/v1/trending?region=US'));
    }
    if (srv) {
      const proxied = urls.slice(0, 4).map((u) => xiesFetchUrl(srv, u));
      proxied.forEach((u) => urls.push(u));
    }
    const norm = (data) => {
      const list = Array.isArray(data) ? data : (data && Array.isArray(data.items) ? data.items : []);
      const videos = [];
      const seen = {};
      list.forEach((it) => {
        const v = normVideo(it);
        if (v && !seen[v.id]) {
          seen[v.id] = 1;
          videos.push(v);
        }
      });
      return videos;
    };
    const tasks = [jsonRace(urls).then(norm), ytServerSearch(q)];
    const out = (await firstVideos(tasks)).slice(0, 24);
    if (srv) {
      out.forEach((v) => {
        if (v.thumb && /^https?:\/\//i.test(v.thumb) && v.thumb.indexOf(srv + '/p/') !== 0) v.thumb = xiesPageUrl(srv, v.thumb);
      });
    }
    ytCache.set(key, out);
    if (ytCache.size > 30) ytCache.delete(ytCache.keys().next().value);
    return out;
  }

  function ytHubAgo(s) {
    let t = String(s || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    t = t.replace(/\bseconds?\b/gi, 's').replace(/\bminutes?\b/gi, 'min').replace(/\bhours?\b/gi, 'h')
      .replace(/\bdays?\b/gi, 'd').replace(/\bweeks?\b/gi, 'wk').replace(/\bmonths?\b/gi, 'mo').replace(/\byears?\b/gi, 'yr');
    return t.replace(/(\d)\s+(s|min|h|d|wk|mo|yr)\b/g, '$1$2');
  }
  function ytHubHue(s) {
    let h = 0;
    const t = String(s || 'YouTube');
    for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 360;
    return h;
  }

  // The YouTube hub looks and works like YouTube's own home page inside Xies: the dark
  // YouTube look (guide button, logo, search bar with the mic, Create, Notifications and
  // the avatar), the left guide (Home, Shorts, Subscriptions, You, Explore, More from
  // YouTube, Report history, Settings and Help), the topic chips and the video grid.
  // Every guide button opens that page on YouTube inside Xies, every chip searches YouTube
  // right in the hub and every video plays inside Xies. On a Chromebook it stays light:
  // fewer cards, pictures only load as you scroll, and no animations or shadows.
  function ytHubDoc(opts) {
    const optsSafe = opts || {};
    const qText = String(optsSafe.query || '').trim().slice(0, 100);
    const q = escapeHtml(qText);
    const videos = Array.isArray(optsSafe.videos) ? optsSafe.videos : null;
    const failed = !!optsSafe.failed;
    let light = false;
    try { light = cbModeOn() || cbIsChromebook(); } catch (e) { light = false; }
    const list = videos ? videos.slice(0, light ? 12 : 24) : null;
    const svg = (p) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
    const ico = {
      menu: svg('<path d="M4 6.5h16M4 12h16M4 18.5h16"/>'),
      search: svg('<circle cx="11" cy="11" r="6.4"/><path d="m15.8 15.8 4.2 4.2"/>'),
      mic: svg('<rect x="9" y="3.6" width="6" height="10" rx="3"/><path d="M5.6 11.4a6.4 6.4 0 0 0 12.8 0"/><path d="M12 17.8v2.8"/>'),
      clear: svg('<path d="M6.2 6.2l11.6 11.6M17.8 6.2 6.2 17.8"/>'),
      create: svg('<rect x="2.8" y="6.4" width="12.6" height="11.2" rx="2.6"/><path d="m15.4 10.4 5.4-2.9v9l-5.4-2.9z"/><path d="M9.1 9.4v5.2M6.5 12h5.2"/>'),
      bell: svg('<path d="M6.4 16.6V11a5.6 5.6 0 0 1 11.2 0v5.6l1.7 2.1H4.7z"/><path d="M10 19.6a2 2 0 0 0 4 0"/>'),
      home: svg('<path d="M4 10.8 12 4.4l8 6.4V19a1.6 1.6 0 0 1-1.6 1.6h-3.6v-5.6H9.2v5.6H5.6A1.6 1.6 0 0 1 4 19z"/>'),
      shorts: svg('<rect x="6.4" y="3.6" width="11.2" height="16.8" rx="3.4"/><path d="m10.4 9.2 4.4 2.8-4.4 2.8z" fill="currentColor" stroke="none"/>'),
      subs: svg('<rect x="3.5" y="8" width="17" height="12" rx="2.4"/><path d="M7.4 4.8h9.2M9.8 3.2h4.4"/><path d="m10.6 11.2 4 2.4-4 2.4z" fill="currentColor" stroke="none"/>'),
      history: svg('<path d="M4.4 12a7.6 7.6 0 1 0 2.5-5.6"/><path d="M4.4 4.8v3.7h3.7"/><path d="M12 8.2v4.1l2.8 1.7"/>'),
      playlist: svg('<path d="M4 6.4h11M4 10.9h11M4 15.4h7"/><path d="m15.4 13.4 4.4 2.9-4.4 2.9z" fill="currentColor" stroke="none"/>'),
      clock: svg('<circle cx="12" cy="12" r="8"/><path d="M12 7.6V12l3 1.8"/>'),
      like: svg('<path d="M7 10.4v9.2H4.4v-9.2z"/><path d="M7 10.4 10.4 4a2 2 0 0 1 3.7 1v4h4.6a1.8 1.8 0 0 1 1.8 2.2l-1.3 6.3a2 2 0 0 1-2 1.6H7"/>'),
      down: svg('<path d="M12 4.2v10"/><path d="m7.9 10.1 4.1 4.1 4.1-4.1"/><path d="M5 19.2h14"/>'),
      live: svg('<circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none"/><path d="M8.2 8a5.6 5.6 0 0 0 0 8"/><path d="M15.8 8a5.6 5.6 0 0 1 0 8"/><path d="M5.4 5.2a9.4 9.4 0 0 0 0 13.6"/><path d="M18.6 5.2a9.4 9.4 0 0 1 0 13.6"/>'),
      gaming: svg('<path d="M7.4 8h9.2a4 4 0 0 1 3.8 5.2l-.7 2.4a2.4 2.4 0 0 1-4.3.7L14 15H10l-1.4 1.3a2.4 2.4 0 0 1-4.3-.7l-.7-2.4A4 4 0 0 1 7.4 8z"/><path d="M8 10.8v3M6.5 12.3h3"/><circle cx="15.7" cy="11.5" r=".8" fill="currentColor" stroke="none"/><circle cx="17.5" cy="13.3" r=".8" fill="currentColor" stroke="none"/>'),
      podcasts: svg('<circle cx="12" cy="8.6" r="3"/><path d="M9.4 13.2c0 2.4-1.3 4.6-1.3 4.6h7.8s-1.3-2.2-1.3-4.6"/><path d="M6.5 16.4h11"/>'),
      premium: svg('<circle cx="12" cy="12" r="8.4"/><path d="m10.4 8.8 5 3.2-5 3.2z" fill="currentColor" stroke="none"/>'),
      studio: svg('<rect x="3.2" y="5" width="17.6" height="13" rx="2.4"/><path d="m10.4 9.2 4.4 2.8-4.4 2.8z" fill="currentColor" stroke="none"/>'),
      music: svg('<circle cx="8" cy="16.8" r="2.4"/><circle cx="17.4" cy="15" r="2.4"/><path d="M10.4 16.8V6.2l9.4-2v10.8"/>'),
      kids: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="m10 8.4 5.6 3.6-5.6 3.6z" fill="currentColor" stroke="none"/>'),
      report: svg('<path d="M6 4.6v15.8"/><path d="M6 5.6h11l-2.2 3.6L17 12.8H6"/>'),
      gear: svg('<circle cx="12" cy="12" r="2.9"/><path d="M12 3.8v2.1M12 18.1v2.1M4.9 7.9l1.8 1.1M17.3 15l1.8 1.1M4.9 16.1l1.8-1.1M17.3 9l1.8-1.1"/>'),
      help: svg('<circle cx="12" cy="12" r="8.2"/><path d="M9.7 9.6a2.5 2.5 0 1 1 3.8 2.1c-.9.6-1.5 1.1-1.5 2.2"/><circle cx="12" cy="17" r=".9" fill="currentColor" stroke="none"/>'),
      chev: svg('<path d="m9.5 6.5 5.5 5.5-5.5 5.5"/>')
    };
    const navItem = (it, on) => '<button type="button" class="nv' + (on ? ' on' : '') + '" data-u="' + escapeHtml(it.u) + '"' + (on ? ' aria-current="page"' : '') + '>' + it.ic + '<span class="lb">' + it.lb + '</span></button>';
    const navGrp = (g) => '<button type="button" class="hd" data-tg="' + g.id + '" aria-expanded="' + (g.open ? 'true' : 'false') + '"><span class="lb">' + g.lb + '</span><span class="chev">' + ico.chev + '</span></button>' +
      '<div class="grp" id="' + g.id + '"' + (g.open ? '' : ' hidden') + '>' + g.items.map((it) => navItem(it, false)).join('') + '</div>';
    const topNav = [
      { ic: ico.home, lb: 'Home', u: 'https://www.youtube.com/' },
      { ic: ico.shorts, lb: 'Shorts', u: 'https://www.youtube.com/shorts' },
      { ic: ico.subs, lb: 'Subscriptions', u: 'https://www.youtube.com/feed/subscriptions' }
    ];
    const groups = [
      { id: 'gYou', lb: 'You', open: true, items: [
        { ic: ico.history, lb: 'History', u: 'https://www.youtube.com/feed/history' },
        { ic: ico.playlist, lb: 'Playlists', u: 'https://www.youtube.com/feed/playlists' },
        { ic: ico.clock, lb: 'Watch later', u: 'https://www.youtube.com/playlist?list=WL' },
        { ic: ico.like, lb: 'Liked videos', u: 'https://www.youtube.com/playlist?list=LL' },
        { ic: ico.down, lb: 'Downloads', u: 'https://www.youtube.com/feed/downloads' }
      ] },
      { id: 'gExplore', lb: 'Explore', open: true, items: [
        { ic: ico.live, lb: 'Live', u: 'https://www.youtube.com/live' },
        { ic: ico.gaming, lb: 'Gaming', u: 'https://www.youtube.com/gaming' },
        { ic: ico.podcasts, lb: 'Podcasts', u: 'https://www.youtube.com/podcasts' }
      ] },
      { id: 'gMore', lb: 'More from YouTube', open: false, items: [
        { ic: ico.premium, lb: 'YouTube Premium', u: 'https://www.youtube.com/premium' },
        { ic: ico.studio, lb: 'YouTube Studio', u: 'https://studio.youtube.com/' },
        { ic: ico.music, lb: 'YouTube Music', u: 'https://music.youtube.com/' },
        { ic: ico.kids, lb: 'YouTube Kids', u: 'https://www.youtubekids.com/' }
      ] }
    ];
    const bottomNav = [
      { ic: ico.report, lb: 'Report history', u: 'https://www.youtube.com/reporthistory' },
      { ic: ico.gear, lb: 'Settings', u: 'https://www.youtube.com/account' },
      { ic: ico.help, lb: 'Help', u: 'https://support.google.com/youtube' }
    ];
    const sideHtml = '<nav class="side" id="side" aria-label="YouTube guide">' +
      topNav.map((it, i) => navItem(it, i === 0 && !qText)).join('') +
      '<hr>' + navGrp(groups[0]) + navGrp(groups[1]) +
      '<hr>' + navGrp(groups[2]) +
      '<hr>' + bottomNav.map((it) => navItem(it, false)).join('') +
      '</nav>';
    const chipsList = ['', 'Gaming', 'Music', 'Dhar Mann', 'Storytelling', 'Mixes', 'Shelters', 'Secondary schools', 'Field goals', 'Indie pop music', 'Seasons', 'Live', 'Podcasts', 'News', 'Comedy'];
    const chipsHtml = chipsList.map((c) => {
      const on = c ? qText.toLowerCase() === c.toLowerCase() : !qText;
      return '<button type="button" class="cp' + (on ? ' on' : '') + '" data-q="' + escapeHtml(c) + '"' + (on ? ' aria-pressed="true"' : '') + '>' + escapeHtml(c || 'All') + '</button>';
    }).join('');
    let gridHtml = '';
    if (list === null) {
      let sk = '';
      const n = light ? 4 : 8;
      for (let i = 0; i < n; i++) sk += '<div class="sk" aria-hidden="true"><div class="skth"></div><div class="skl"></div><div class="skl s2"></div></div>';
      gridHtml = '<div class="grid">' + sk + '</div>';
    } else if (!list.length) {
      gridHtml = '<div class="empty"><strong>' + (qText ? 'No videos for \u201c' + q + '\u201d' : 'No videos came back') + '</strong>' +
        '<p>' + (failed || !videos.length ? 'No videos came back from the free video servers. Try again in a moment.' : 'Nothing to show yet. Try again in a moment.') + '</p>' +
        '<button class="retry" id="retry" type="button">Try again</button></div>';
    } else {
      gridHtml = '<div class="grid">' + list.map((v) => {
        const ch = String(v.author || '');
        const views = String(fmtViews(v.views) || '').replace(/ views$/, '');
        const ago = ytHubAgo(v.published || '');
        const meta = [views, ago].filter(Boolean).join(' \u00b7 ');
        const img = v.thumb ? '<img loading="lazy" decoding="async" src="' + escapeHtml(v.thumb) + '" alt="">' : '';
        const dur = v.duration ? '<span class="dur">' + fmtDur(v.duration) + '</span>' : '';
        return '<button class="card" type="button" data-u="https://www.youtube.com/watch?v=' + encodeURIComponent(v.id) + '">' +
          '<span class="thumb">' + img + dur + '</span>' +
          '<span class="vm"><span class="vav" style="background:hsl(' + ytHubHue(ch) + ',46%,40%)">' + escapeHtml(ch.charAt(0).toUpperCase() || '?') + '</span>' +
          '<span class="vt"><strong>' + escapeHtml(v.title) + '</strong>' + (ch ? '<span>' + escapeHtml(ch) + '</span>' : '') + (meta ? '<span>' + escapeHtml(meta) + '</span>' : '') + '</span></span></button>';
      }).join('') + '</div>';
    }
    let avLetter = '';
    try { const em = storageGet('xies_rc_email') || ''; avLetter = String(em).charAt(0).toUpperCase(); } catch (e) {}
    const avatar = /[A-Z0-9]/.test(avLetter) ? escapeHtml(avLetter) : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8.4" r="4.1"/><path d="M4.4 20.6a7.6 7.6 0 0 1 15.2 0z"/></svg>';
    const playLogo = '<svg viewBox="0 0 24 17" aria-hidden="true"><rect width="24" height="17" rx="4.4" fill="#f00"/><path d="M9.6 4.7v7.6l6.3-3.8z" fill="#fff"/></svg>';
    const menus = '<div class="menu" id="mCreate" hidden>' +
      '<div class="mhd">Create</div>' +
      '<button type="button" data-u="https://www.youtube.com/upload">Upload video</button>' +
      '<button type="button" data-u="https://studio.youtube.com/">Go live</button>' +
      '</div>' +
      '<div class="menu" id="mBell" hidden>' +
      '<div class="mhd">Notifications</div>' +
      '<p class="mnote">Sign in to YouTube to see your notifications and updates.</p>' +
      '<button type="button" data-u="https://www.youtube.com/feed/notifications">Open notifications</button>' +
      '</div>' +
      '<div class="menu" id="mAcc" hidden>' +
      '<div class="mhd">Account</div>' +
      '<button type="button" data-u="https://www.youtube.com/feed/you">Your channel</button>' +
      '<button type="button" data-u="https://www.youtube.com/feed/history">History</button>' +
      '<button type="button" data-u="https://www.youtube.com/feed/playlists">Playlists</button>' +
      '<button type="button" data-u="https://www.youtube.com/account">Settings</button>' +
      '</div>';
    const css = `
*{box-sizing:border-box}
[hidden]{display:none!important}
html,body{margin:0;background:#0f0f0f;color:#f1f1f1;font-family:Roboto,-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;-webkit-tap-highlight-color:transparent}
body{min-height:100vh;overflow-x:hidden}
button{font:inherit;cursor:pointer;color:inherit}
svg{display:block}
.top{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:6px;height:56px;padding:0 12px 0 4px;background:#0f0f0f}
.ib{appearance:none;border:0;background:transparent;color:#f1f1f1;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;flex:0 0 auto;padding:0}
.ib:hover{background:rgba(255,255,255,.1)}
.ib svg{width:24px;height:24px}
.logo{display:flex;align-items:center;gap:6px;border:0;background:transparent;padding:4px 8px 4px 2px;flex:0 0 auto}
.logo .pl svg{width:28px;height:20px}
.logo .wd{font-size:1.2rem;font-weight:800;letter-spacing:-.055em;line-height:1;color:#fff}
.search{display:flex;align-items:center;gap:8px;flex:1 1 auto;min-width:0;max-width:640px;margin:0 auto}
.sfw{display:flex;flex:1 1 auto;min-width:0;height:40px}
.sbox{display:flex;align-items:center;flex:1 1 auto;min-width:0;height:40px;border:1px solid #303030;border-right:0;border-radius:20px 0 0 20px;background:#121212;padding:0 2px 0 14px}
.sbox:focus-within{border-color:#1c62b9}
#q{flex:1 1 auto;min-width:0;height:100%;border:0;background:transparent;color:#f1f1f1;font:500 .96rem/1 inherit;outline:none;-webkit-appearance:none;appearance:none}
#q::placeholder{color:#888}
#q::-webkit-search-cancel-button{display:none}
.clr{width:32px;height:32px;border:0;border-radius:50%;background:transparent;display:grid;place-items:center;padding:0}
.clr:hover{background:rgba(255,255,255,.1)}
.clr svg{width:18px;height:18px}
.sgo{flex:0 0 auto;width:64px;height:40px;border:1px solid #303030;border-radius:0 20px 20px 0;background:#222;color:#f1f1f1;display:grid;place-items:center;padding:0}
.sgo:hover{background:#303030}
.sgo svg{width:22px;height:22px}
.mic{background:#181818}
.mic:hover{background:#272727}
.mic.on{background:#1c62b9}
.tr{display:flex;align-items:center;gap:2px;flex:0 0 auto;margin-left:auto}
.av{width:32px;height:32px;border-radius:50%;border:0;background:#6b4fa8;color:#fff;font-weight:700;font-size:.82rem;display:grid;place-items:center;margin-left:6px;padding:0;flex:0 0 auto}
.av svg{width:19px;height:19px}
.sfbtn{display:none}
.shell{display:flex;align-items:flex-start;min-height:calc(100vh - 56px)}
.side{position:sticky;top:56px;height:calc(100vh - 56px);overflow-y:auto;flex:0 0 216px;width:216px;padding:0 8px 28px;scrollbar-width:thin}
body.noside .side{display:none}
.nv{display:flex;align-items:center;gap:14px;width:100%;height:40px;padding:0 12px;border:0;border-radius:10px;background:transparent;color:#f1f1f1;font-size:.9rem;font-weight:500;text-align:left;white-space:nowrap}
.nv:hover{background:rgba(255,255,255,.1)}
.nv.on{background:#272727}
.nv svg{width:22px;height:22px;flex:0 0 auto}
.nv .lb{overflow:hidden;text-overflow:ellipsis}
.hd{display:flex;align-items:center;gap:4px;width:100%;border:0;background:transparent;color:#f1f1f1;padding:8px 12px 4px;font-size:.92rem;font-weight:600;text-align:left}
.hd .chev{display:grid;place-items:center;margin-left:2px}
.hd .chev svg{width:16px;height:16px}
.hd[aria-expanded="true"] .chev{transform:rotate(90deg)}
hr{border:0;border-top:1px solid #272727;margin:8px 0}
.main{flex:1 1 auto;min-width:0;padding:0 20px 48px 16px}
.chips{position:sticky;top:56px;z-index:10;display:flex;gap:8px;overflow-x:auto;padding:8px 0 12px;background:#0f0f0f;scrollbar-width:none}
.chips::-webkit-scrollbar{display:none}
.cp{flex:0 0 auto;height:32px;padding:0 12px;border:0;border-radius:8px;background:#272727;color:#f1f1f1;font-size:.8rem;font-weight:500;white-space:nowrap}
.cp:hover{background:#3a3a3a}
.cp.on{background:#f1f1f1;color:#0f0f0f}
.rhead{margin:0 0 14px;font-size:.92rem;color:#aaa}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:26px 16px}
.card{display:block;width:100%;border:0;border-radius:12px;background:transparent;padding:0;text-align:left;color:#f1f1f1}
.thumb{position:relative;display:block;width:100%;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#222}
.thumb img{display:block;width:100%;height:100%;object-fit:cover}
.card:hover .thumb img{opacity:.92}
.dur{position:absolute;right:6px;bottom:6px;padding:2px 5px;border-radius:4px;background:rgba(0,0,0,.82);color:#fff;font-size:.72rem;font-weight:600}
.vm{display:flex;gap:10px;padding:10px 2px 0}
.vav{width:36px;height:36px;border-radius:50%;flex:0 0 auto;display:grid;place-items:center;color:#fff;font-size:.86rem;font-weight:700}
.vt{min-width:0;flex:1 1 auto;display:flex;flex-direction:column;gap:3px}
.vt strong{font-size:.94rem;font-weight:600;line-height:1.32;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.vt span{font-size:.8rem;color:#aaa;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sk{display:block;width:100%}
.skth{display:block;width:100%;aspect-ratio:16/9;border-radius:12px;background:#222}
.skl{display:block;height:14px;margin-top:10px;border-radius:6px;background:#222}
.skl.s2{width:56%;margin-top:8px;height:12px}
.empty{padding:38px 8px;text-align:center;color:#aaa}
.empty strong{display:block;color:#f1f1f1;font-size:1rem;margin-bottom:6px}
.empty p{margin:0 auto;max-width:420px;font-size:.86rem;line-height:1.5}
.retry{margin-top:14px;height:36px;padding:0 16px;border:0;border-radius:18px;background:#f1f1f1;color:#0f0f0f;font-size:.84rem;font-weight:700}
.menu{position:fixed;right:12px;top:54px;z-index:40;min-width:216px;max-width:calc(100vw - 24px);padding:8px;border-radius:12px;background:#282828;box-shadow:0 6px 18px rgba(0,0,0,.5)}
.menu .mhd{padding:6px 10px 4px;font-size:.78rem;font-weight:700;color:#aaa}
.menu .mnote{margin:0;padding:0 10px 8px;font-size:.8rem;line-height:1.4;color:#aaa}
.menu button{display:block;width:100%;margin:0;padding:9px 10px;border:0;border-radius:8px;background:transparent;color:#f1f1f1;font-size:.88rem;text-align:left;white-space:nowrap}
.menu button:hover{background:rgba(255,255,255,.1)}
.toast{position:fixed;left:50%;bottom:26px;z-index:60;transform:translateX(-50%);max-width:86vw;padding:10px 14px;border-radius:8px;background:#323232;color:#fff;font-size:.82rem;line-height:1.35;text-align:center}
.scrim{display:none;position:fixed;left:0;right:0;top:56px;bottom:0;z-index:24;background:rgba(0,0,0,.55)}
body.navopen .scrim{display:block}
body.light *{transition:none!important;animation:none!important;box-shadow:none!important}
body.light .side{flex-basis:196px;width:196px}
body.light .nv{height:36px;font-size:.86rem}
body.light .nv svg{width:20px;height:20px}
body.light .grid{grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:18px 12px}
body.light .menu{box-shadow:none;border:1px solid #3a3a3a}
@media (max-width:820px){
.side{position:fixed;left:0;top:56px;bottom:0;width:260px;max-width:84vw;z-index:30;height:auto;transform:translateX(-100%);background:#0f0f0f}
body.navopen .side{transform:none}
body.noside .side{display:block}
.main{padding:0 12px 40px}
.search{display:none;position:fixed;left:0;right:0;top:56px;z-index:22;max-width:none;margin:0;padding:6px 12px 10px;background:#0f0f0f}
body.sfind .search{display:flex}
body.sfind .chips{top:112px}
.sfbtn{display:grid}
.create,.bell{display:none}
.grid,body.light .grid{grid-template-columns:1fr;gap:20px 0}
}
`;
    const js = `
(function(){
function $(id){return document.getElementById(id);}
function send(o){try{parent.postMessage(Object.assign({source:"xies"},o),"*");}catch(e){}}
function closeMenus(){Array.prototype.forEach.call(document.querySelectorAll(".menu"),function(m){m.hidden=true;});}
function closeAll(){closeMenus();document.body.classList.remove("navopen");document.body.classList.remove("sfind");}
function go(u){closeAll();if(u)send({type:"navigate",url:u});}
function toast(m){var t=$("toast");if(!t)return;t.textContent=m;t.hidden=false;if(window.__ytToast)clearTimeout(window.__ytToast);window.__ytToast=setTimeout(function(){t.hidden=true;},2800);}
var f=$("sf"),q=$("q");
if(f){f.addEventListener("submit",function(e){e.preventDefault();var v=q?String(q.value||"").trim():"";if(!v){if(q)q.focus();return;}go("https://www.youtube.com/results?search_query="+encodeURIComponent(v));});}
var clr=$("clr");
if(clr&&q){clr.addEventListener("click",function(){q.value="";q.focus();clr.hidden=true;});}
var sfbtn=$("sfbtn");
if(sfbtn){sfbtn.addEventListener("click",function(){var on=document.body.classList.toggle("sfind");if(on&&q){try{q.focus();}catch(e){}}closeMenus();});}
var mic=$("mic");
if(mic){mic.addEventListener("click",function(){
var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
if(!SR){toast("Voice search is not available here \u2014 type your search instead.");if(q)q.focus();return;}
try{
var r=new SR();r.lang="en-US";r.interimResults=false;r.maxAlternatives=1;
mic.classList.add("on");toast("Listening\u2026 speak your search now");
r.onresult=function(ev){try{var t=ev.results[0][0].transcript;if(q)q.value=t;mic.classList.remove("on");go("https://www.youtube.com/results?search_query="+encodeURIComponent(t));}catch(e){}};
r.onerror=function(){mic.classList.remove("on");toast("Voice search needs your microphone \u2014 type your search instead.");};
r.onend=function(){mic.classList.remove("on");};
r.start();
}catch(e){mic.classList.remove("on");toast("Voice search needs your microphone \u2014 type your search instead.");}
});}
function menuFor(id){if(id==="createBtn")return "mCreate";if(id==="bellBtn")return "mBell";if(id==="avBtn")return "mAcc";return "";}
document.addEventListener("click",function(e){
var t=e.target;if(!t||!t.closest)return;
var tg=t.closest("[data-tg]");
if(tg){var g=$(tg.getAttribute("data-tg"));if(g){var hid=g.hidden;g.hidden=!hid;tg.setAttribute("aria-expanded",hid?"true":"false");}return;}
var u=t.closest("[data-u]");
if(u){var url=u.getAttribute("data-u");if(url)go(url);return;}
var ch=t.closest("[data-q]");
if(ch){var qq=ch.getAttribute("data-q")||"";if(!qq)go("https://www.youtube.com/");else go("https://www.youtube.com/results?search_query="+encodeURIComponent(qq));return;}
var mb=t.closest("#menu,#scrim");
if(mb){if(mb.id==="scrim"){document.body.classList.remove("navopen");return;}closeMenus();if(window.matchMedia&&window.matchMedia("(max-width:820px)").matches)document.body.classList.toggle("navopen");else document.body.classList.toggle("noside");return;}
var tgm=t.closest("#createBtn,#bellBtn,#avBtn");
if(tgm){var mid=menuFor(tgm.id),m=mid?$(mid):null;var was=!!(m&&!m.hidden);closeMenus();document.body.classList.remove("sfind");if(m&&!was)m.hidden=false;return;}
if(t.closest(".menu")){closeMenus();return;}
closeMenus();
});
document.addEventListener("keydown",function(e){if(e&&e.key==="Escape"){closeAll();}});
var r=$("retry");
if(r){r.addEventListener("click",function(){send({type:"reload"});});}
})();
`;
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + (qText ? q + ' - YouTube' : 'YouTube') + '</title><style>' + css + '</style></head>' +
      '<body' + (light ? ' class="light"' : '') + '>' +
      '<header class="top">' +
      '<button class="ib" id="menu" type="button" aria-label="Guide">' + ico.menu + '</button>' +
      '<button class="logo" type="button" data-u="https://www.youtube.com/" aria-label="YouTube Home"><span class="pl">' + playLogo + '</span><span class="wd">YouTube</span></button>' +
      '<form class="search" id="sf" role="search">' +
      '<span class="sfw"><span class="sbox"><input id="q" type="search" placeholder="Search" value="' + q + '" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Search">' +
      (qText ? '<button class="clr" id="clr" type="button" aria-label="Clear search">' + ico.clear + '</button>' : '') +
      '</span><button class="sgo" type="submit" aria-label="Search">' + ico.search + '</button></span>' +
      '<button class="mic ib" id="mic" type="button" aria-label="Search with your voice">' + ico.mic + '</button>' +
      '</form>' +
      '<button class="ib sfbtn" id="sfbtn" type="button" aria-label="Search">' + ico.search + '</button>' +
      '<div class="tr">' +
      '<button class="ib create" id="createBtn" type="button" aria-label="Create">' + ico.create + '</button>' +
      '<button class="ib bell" id="bellBtn" type="button" aria-label="Notifications">' + ico.bell + '</button>' +
      '<button class="av" id="avBtn" type="button" aria-label="Account">' + avatar + '</button>' +
      '</div>' +
      '</header>' +
      '<div class="shell">' + sideHtml +
      '<main class="main">' +
      '<div class="chips" id="chips" aria-label="Topics">' + chipsHtml + '</div>' +
      (qText ? '<div class="rhead">Results for \u201c' + q + '\u201d</div>' : '') +
      gridHtml +
      '</main></div>' +
      '<div class="scrim" id="scrim"></div>' +
      menus +
      '<div class="toast" id="toast" hidden></div>' +
      '<script>' + js + '<\/script></body></html>';
  }

  function loadYouTubeHub(tab, query) {
    const seq = ++tab.loadSeq;
    const q = String(query || '').trim().slice(0, 100);
    const url = q ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) : 'https://www.youtube.com/';
    tab.loading = true;
    tab.rawHtml = null;
    tab.pageUrl = url;
    tab.title = q ? 'YouTube: ' + q : 'YouTube';
    ensureSandboxFrame(tab);
    tab.frame.srcdoc = ytHubDoc({ query: q, videos: null });
    renderTabs();
    syncChrome();
    ytVideos(q).then((videos) => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      tab.loading = false;
      tab.frame.srcdoc = ytHubDoc({ query: q, videos: videos });
      renderTabs();
      syncChrome();
    }).catch(() => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      tab.loading = false;
      tab.frame.srcdoc = ytHubDoc({ query: q, videos: [], failed: true });
      renderTabs();
      syncChrome();
    });
  }

  function searchInfo(rawUrl) {
    let u;
    try { u = new URL(rawUrl); } catch (e) { return null; }
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'google.com' && u.pathname.indexOf('/sorry') === 0) {
      // Google's robot check page: read the search it was checking and open the clean results page.
      const cont = u.searchParams.get('continue') || '';
      let q = '';
      try { q = new URL(cont).searchParams.get('q') || ''; } catch (e) { q = ''; }
      if (!q) {
        const m2 = String(cont).match(/[?&]q=([^&#]+)/);
        if (m2) { try { q = decodeURIComponent(m2[1].replace(/\+/g, ' ')); } catch (e) { q = m2[1]; } }
      }
      if (q) return { name: 'Google', query: q };
    }
    let name = '';
    if (host === 'bing.com' && u.pathname.indexOf('/search') === 0) name = 'Bing';
    else if (host === 'duckduckgo.com' && (u.pathname === '/html' || u.pathname === '/html/')) name = 'DuckDuckGo';
    else if (host === 'lite.duckduckgo.com' && u.pathname.indexOf('/lite') === 0) name = 'DuckDuckGo';
    else if (host === 'google.com' && u.pathname.indexOf('/search') === 0) name = 'Google';
    else if (host === 'search.brave.com' && u.pathname.indexOf('/search') === 0) name = 'Brave';
    else return null;
    const query = u.searchParams.get('q') || u.searchParams.get('query') || '';
    if (!query) return null;
    return { name: name, query: query };
  }

  function decodeSearchLink(href) {
    const h = String(href || '').trim();
    if (!h) return '';
    try {
      const u = new URL(h, 'https://www.google.com');
      if (u.pathname.indexOf('/ck/a') === 0) {
        let p = u.searchParams.get('u') || '';
        if (p.indexOf('a1') === 0) p = p.slice(2);
        p = p.replace(/-/g, '+').replace(/_/g, '/');
        while (p.length % 4) p += '=';
        const d = atob(p);
        if (/^https?:\/\//i.test(d)) return d;
      }
      if (u.pathname === '/url') {
        const g = u.searchParams.get('q') || u.searchParams.get('url') || '';
        if (/^https?:\/\//i.test(g)) return g;
      }
      if (u.pathname.indexOf('/l/') === 0) {
        const d = u.searchParams.get('uddg') || '';
        if (/^https?:\/\//i.test(d)) return d;
      }
      if (/^https?:\/\//i.test(h)) return u.href;
    } catch (e) {}
    return /^https?:\/\//i.test(h) ? h : '';
  }

  function parseSearchResults(name, html) {
    let doc;
    try { doc = new DOMParser().parseFromString(html, 'text/html'); } catch (e) { return []; }
    const results = [];
    const seen = {};
    const add = (title, url, snippet) => {
      title = String(title || '').replace(/\s+/g, ' ').trim();
      if (!title || !url || !/^https?:\/\//i.test(url) || seen[url]) return;
      seen[url] = 1;
      let host = '';
      try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (e) {}
      results.push({
        title: title.slice(0, 140),
        url: url,
        snippet: String(snippet || '').replace(/\s+/g, ' ').trim().slice(0, 240),
        host: host
      });
    };
    if (name === 'Bing') {
      doc.querySelectorAll('li.b_algo').forEach((li) => {
        const a = li.querySelector('h2 a') || li.querySelector('a');
        const p = li.querySelector('.b_caption p') || li.querySelector('p');
        if (a) add(a.textContent, decodeSearchLink(a.getAttribute('href')), p ? p.textContent : '');
      });
    } else if (name === 'DuckDuckGo') {
      doc.querySelectorAll('.result, .result__body, tr').forEach((el) => {
        const a = el.querySelector('a.result__a, a.result-link');
        if (!a) return;
        const sn = el.querySelector('.result__snippet, .result-snippet');
        add(a.textContent, decodeSearchLink(a.getAttribute('href')), sn ? sn.textContent : '');
      });
    } else {
      doc.querySelectorAll('a').forEach((a) => {
        const h3 = a.querySelector('h3');
        if (!h3) return;
        const href = a.getAttribute('href') || '';
        if (href.charAt(0) === '#' || /^javascript:/i.test(href)) return;
        const url = decodeSearchLink(href);
        if (!url) return;
        const box = a.closest('div');
        let sn = '';
        if (box) {
          const p = box.querySelector('p, .VwiC3b, .st');
          if (p) sn = p.textContent;
        }
        add(h3.textContent, url, sn);
      });
    }
    return results.slice(0, 18);
  }

  function searchResultsDoc(info, results, failed) {
    const name = escapeHtml(info.name || 'Search');
    const q = escapeHtml(info.query || '');
    const searchBase = JSON.stringify(searchUrlFor('')).replace(/</g, '\\u003c');
    let body = '';
    if (results === null) {
      body = '<p class="note">Searching the web\u2026</p>';
    } else if (failed || !results.length) {
      body = '<p class="note">No results came back. Try again, or change the search engine in Settings.</p>' +
        '<button class="retry" id="retry" type="button">Try again</button>';
    } else {
      body = results.map((r) =>
        '<a class="res" href="#" data-u="' + escapeHtml(r.url) + '">' +
        '<span class="site">' + escapeHtml(r.host || 'website') + '</span>' +
        '<strong>' + escapeHtml(r.title) + '</strong>' +
        (r.snippet ? '<span class="snip">' + escapeHtml(r.snippet) + '</span>' : '') +
        '</a>'
      ).join('');
    }
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + q + ' - ' + name + '</title><style>' +
      '*{box-sizing:border-box}html,body{min-height:100%;margin:0}' +
      'body{background:#0b0e14;color:#e6eaf2;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}' +
      'header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-bottom:1px solid #1c2230;font-size:.88rem;font-weight:700}' +
      'header i{display:inline-block;width:10px;height:10px;margin-right:6px;border-radius:50%;background:#60a5fa}' +
      'main{padding:14px 12px 30px;max-width:720px;margin:0 auto}' +
      'form{display:flex;gap:8px;margin:0 0 14px}' +
      'input{flex:1;min-width:0;height:44px;border-radius:12px;border:1px solid #2a3650;background:#0c121d;color:#e6eaf2;padding:0 12px;font:inherit;font-size:.9rem;outline:none}' +
      'input:focus{border-color:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.18)}' +
      'button{font:inherit;cursor:pointer}' +
      'form button{appearance:none;border:0;border-radius:12px;height:44px;padding:0 14px;background:#2563eb;color:#fff;font-size:.85rem;font-weight:700}' +
      '.res{display:flex;flex-direction:column;gap:3px;padding:10px 2px;border-bottom:1px solid #1a2233;text-decoration:none;color:inherit}' +
      '.res:active{opacity:.8}' +
      '.site{font-size:.68rem;color:#7c8aa5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.res strong{font-size:.92rem;color:#93c5fd;font-weight:650;line-height:1.35;word-break:break-word}' +
      '.snip{font-size:.78rem;color:#9aa8bf;line-height:1.45}' +
      'p.note{color:#8b99b0;font-size:.82rem;line-height:1.5;margin:10px 0}' +
      '.retry{appearance:none;border:1px solid #2a3650;border-radius:999px;background:#172131;color:#bfdbfe;padding:8px 12px;font-size:.76rem;font-weight:700;margin-top:4px}' +
      '</style></head><body>' +
      '<header><span><i></i>' + name + ' inside Xies</span><span>Results</span></header>' +
      '<main><form id="f"><input id="q" type="search" placeholder="Search the web..." value="' + q + '" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Search"><button type="submit">Search</button></form>' +
      body + '</main>' +
      '<script>(function(){' +
      'var f=document.getElementById("f");var q=document.getElementById("q");' +
      'function go(u){parent.postMessage({source:"xies",type:"navigate",url:u},"*");}' +
      'if(f){f.addEventListener("submit",function(e){e.preventDefault();var v=q.value.trim();if(!v)return;go(' + searchBase + ' + encodeURIComponent(v));});}' +
      'var r=document.getElementById("retry");if(r){r.addEventListener("click",function(){parent.postMessage({source:"xies",type:"reload"},"*");});}' +
      'Array.prototype.forEach.call(document.querySelectorAll(".res[data-u]"),function(a){a.addEventListener("click",function(e){e.preventDefault();go(a.getAttribute("data-u"));});});' +
      '})();<\/script></body></html>';
  }

  function searchFallbacks(info) {
    // Google often stops the Xies Servers on its "unusual traffic" robot check, so when Google
    // (or another engine) sends no results, Xies asks the engines that do not block Xies.
    const q = encodeURIComponent(info.query || '');
    const list = [];
    if (info.name !== 'DuckDuckGo') list.push({ name: 'DuckDuckGo', url: 'https://html.duckduckgo.com/html/?q=' + q });
    if (info.name !== 'Bing') list.push({ name: 'Bing', url: 'https://www.bing.com/search?q=' + q });
    return list;
  }
  // Google treats the Xies Servers as a robot (its "unusual traffic" check) and its reCAPTCHA
  // will not work inside Xies, so Google pages open straight from your device like a normal
  // Chromebook request. A Google search uses the igu=1 page, which Google makes for frames.
  function loadGoogleDirect(tab, url) {
    let gurl = url;
    try {
      const u = new URL(url);
      const h = u.hostname.toLowerCase().replace(/^www\./, '');
      if (h === 'google.com' && u.pathname === '/search' && u.searchParams.get('q') && !u.searchParams.get('igu')) {
        u.searchParams.set('igu', '1');
        gurl = u.toString();
      }
    } catch (e) {}
    tab.loading = false;
    tab.rawHtml = null;
    tab.pageUrl = url;
    ensureSandboxFrame(tab);
    const frame = tab.frame;
    frame.removeAttribute('srcdoc');
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads allow-pointer-lock allow-orientation-lock allow-presentation allow-storage-access-by-user-activation');
    frame.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
    frame.setAttribute('allowfullscreen', '');
    frame.allowFullscreen = true;
    frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    frame.src = gurl;
    renderTabs();
    if (tab.id === activeId) activateTab(tab.id);
    else syncChrome();
  }
  function loadSearchPage(tab, url, info) {
    if (info.name === 'Google') {
      tab.title = (info.query || '').slice(0, 40) + ' - Google';
      loadGoogleDirect(tab, 'https://www.google.com/search?q=' + encodeURIComponent(String(info.query || '')));
      return;
    }
    const seq = ++tab.loadSeq;
    tab.loading = true;
    tab.rawHtml = null;
    tab.pageUrl = url;
    tab.title = info.name + ': ' + info.query;
    ensureSandboxFrame(tab);
    tab.frame.srcdoc = searchResultsDoc(info, null);
    renderTabs();
    syncChrome();
    const finish = (html, results) => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      pageCache.set(url, html);
      if (pageCache.size > 20) pageCache.delete(pageCache.keys().next().value);
      tab.rawHtml = html;
      tab.loading = false;
      tab.title = info.query.slice(0, 40) + ' - ' + info.name;
      tab.frame.srcdoc = searchResultsDoc(info, results || [], !results || !results.length);
      renderTabs();
      syncChrome();
    };
    const cached = pageCache.get(url);
    if (cached) {
      let cachedResults = [];
      try { cachedResults = parseSearchResults(info.name, cached); } catch (e) {}
      if (cachedResults.length) { finish(cached, cachedResults); return; }
    }
    fetchViaProxy(url).catch(() => '').then((html) => {
      let results = [];
      try { if (html) results = parseSearchResults(info.name, html); } catch (e) {}
      if (results.length) return { html: html, results: results };
      let chain = Promise.resolve(null);
      searchFallbacks(info).forEach((fb) => {
        chain = chain.then((got) => {
          if (got) return got;
          return fetchViaProxy(fb.url).then((h) => {
            let rr = [];
            try { rr = parseSearchResults(fb.name, h); } catch (e) {}
            return rr.length ? { html: h, results: rr } : null;
          }).catch(() => null);
        });
      });
      return chain.then((got) => got || { html: html, results: [] });
    }).then((out) => {
      finish(out.html, out.results);
    }).catch((err) => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      tab.loading = false;
      tab.title = info.name + ' search';
      tab.frame.srcdoc = errorDoc(url, err);
      renderTabs();
      syncChrome();
    });
  }

  function parseArchiveMovie(rawUrl) {
    let u;
    try { u = new URL(rawUrl); } catch (e) { return null; }
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (host !== 'archive.org') return null;
    const m = u.pathname.match(/^\/(?:details|embed)\/([A-Za-z0-9._-]+)/);
    if (!m) return null;
    if (m[1] === 'moviesandfilms') return null;
    return { id: m[1] };
  }

  function parseTikTok(rawUrl) {
    let u;
    try { u = new URL(rawUrl); } catch (e) { return null; }
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    if (host !== 'tiktok.com' && !host.endsWith('.tiktok.com')) return null;
    const m = u.pathname.match(/\/video\/(\d+)/);
    return m ? { id: m[1] } : null;
  }

  const TIKTOK_CREATORS = [
    ['therock', 'The Rock'], ['mrbeast', 'MrBeast'], ['tiktok', 'TikTok'], ['khaby.lame', 'Khaby Lame'], ['charlidamelio', 'Charli D\u2019Amelio'],
    ['selenagomez', 'Selena Gomez'], ['billieeilish', 'Billie Eilish'], ['taylorswift', 'Taylor Swift'], ['drake', 'Drake'], ['zendaya', 'Zendaya'],
    ['arianagrande', 'Ariana Grande'], ['kimkardashian', 'Kim Kardashian']
  ];
  function isTikTokUrl(rawUrl) {
    try {
      const host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
      return host === 'tiktok.com' || host.endsWith('.tiktok.com');
    } catch (e) { return false; }
  }
  function tiktokProfileOf(rawUrl) {
    try {
      const u = new URL(rawUrl);
      const m = u.pathname.match(/^\/@([A-Za-z0-9._]{2,30})\/?$/);
      return m ? m[1] : '';
    } catch (e) { return ''; }
  }
  function tiktokAvatarColor(name) {
    const cols = ['#fe2c55', '#25f4ee', '#ff3b5c', '#20d5ec', '#8a2be2', '#ff7a00', '#00c2a8', '#f00044'];
    let h = 0;
    const s = String(name || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
    return cols[h % cols.length];
  }
  function tiktokHubDocOld(rawUrl) {
    let q = '';
    try { q = new URL(rawUrl).searchParams.get('q') || ''; } catch (e) {}
    const chips = TIKTOK_CREATORS.map((c) =>
      '<button class="cr" type="button" data-n="' + escapeHtml((c[1] + ' @' + c[0]).toLowerCase()) + '" data-u="https://www.tiktok.com/@' + c[0] + '">' +
      '<span class="cav" style="background:' + tiktokAvatarColor(c[0]) + '">' + escapeHtml(c[0].charAt(0).toUpperCase()) + '</span>' +
      '<span class="cnm">' + escapeHtml(c[1]) + '</span>' +
      '<span class="chd">@' + escapeHtml(c[0]) + '</span></button>').join('');
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>TikTok</title><style>' +
      '*{box-sizing:border-box}html{height:auto;min-height:100%}html,body{margin:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;scroll-behavior:smooth}' +
      'body{min-height:100%;background:#000;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;-webkit-tap-highlight-color:transparent}' +
      'header{position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:10px;padding:9px 14px;background:rgba(0,0,0,.88);border-bottom:1px solid rgba(255,255,255,.09)}' +
      '.logo{display:flex;align-items:center;gap:4px;white-space:nowrap;font-size:1.14rem;font-weight:900;letter-spacing:-.03em}' +
      '.logo i{font-style:normal;font-size:1.06rem;color:#fff;text-shadow:-1.5px 0 #25f4ee,1.5px 0 #fe2c55}' +
      '.logo b{color:#fff;text-shadow:-1.5px 0 #25f4ee,1.5px 0 #fe2c55}' +
      'form{flex:1;display:flex;align-items:center;gap:8px;max-width:520px;margin-left:6px;height:38px;padding:0 12px;border-radius:10px;background:rgba(255,255,255,.12)}' +
      'form input{flex:1;min-width:0;height:100%;border:0;outline:none;background:transparent;color:#fff;font:500 .86rem/1.2 inherit}' +
      'form input::placeholder{color:rgba(255,255,255,.55)}' +
      'main{max-width:980px;margin:0 auto;padding:12px 12px 50px}' +
      'h2{margin:14px 2px 10px;font-size:.92rem;font-weight:800}' +
      '.creators{display:flex;gap:14px;overflow-x:auto;padding:4px 2px 10px;scrollbar-width:none}' +
      '.creators::-webkit-scrollbar{display:none}' +
      '.cr{appearance:none;border:0;background:transparent;color:#fff;padding:0;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:5px;width:82px;flex:0 0 auto}' +
      '.cr[hidden]{display:none}' +
      '.cav{width:58px;height:58px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:1.2rem;color:#fff;border:2px solid #25f4ee;box-shadow:0 0 0 2px #fe2c55}' +
      '.cnm{font-size:.72rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:78px}' +
      '.chd{font-size:.62rem;color:rgba(255,255,255,.55);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:78px}' +
      '.feed{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:4px}' +
      '.vc{appearance:none;border:0;background:#111;padding:0;overflow:hidden;position:relative;cursor:pointer;display:block;border-radius:4px}' +
      '.vc .cv{display:block;width:100%;aspect-ratio:9/14;object-fit:cover;background:#1a1a1a}' +
      '.vc .pl{position:absolute;left:9px;bottom:30px;font-size:.75rem;font-weight:800;text-shadow:0 1px 4px rgba(0,0,0,.75)}' +
      '.vc .ds{position:absolute;left:0;right:0;bottom:0;padding:26px 9px 7px;font-size:.68rem;line-height:1.3;text-align:left;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.74));display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
      '.hint{margin:16px 0 0;text-align:center;font-size:.76rem;color:rgba(255,255,255,.55);line-height:1.5}' +
      '.vplayer{position:fixed;inset:0;z-index:20;display:none;background:#000}' +
      '.vplayer.on{display:block}' +
      '.vplayer video{width:100%;height:100%;object-fit:contain;background:#000}' +
      '.vplayer .x{position:absolute;left:14px;top:calc(14px + env(safe-area-inset-top,0px));appearance:none;width:38px;height:38px;border-radius:50%;border:0;background:rgba(255,255,255,.16);color:#fff;font-size:1.2rem;cursor:pointer}' +
      '.vplayer .up,.vplayer .dn{position:absolute;right:14px;appearance:none;width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.16);color:#fff;font-size:1.05rem;cursor:pointer}' +
      '.vplayer .up{top:50%;margin-top:-46px}.vplayer .dn{top:50%;margin-top:6px}' +
      '.vplayer .cap{position:absolute;left:0;right:0;bottom:0;padding:36px 16px calc(16px + env(safe-area-inset-bottom,0px));font-size:.8rem;line-height:1.4;background:linear-gradient(transparent,rgba(0,0,0,.8));pointer-events:none;max-height:42%;overflow:hidden}' +
      '.vplayer .cap b{display:block;font-size:.86rem;margin-bottom:2px}' +
      '@media (max-width:520px){.feed{grid-template-columns:repeat(3,minmax(0,1fr));gap:2px}.cr{width:72px}.cav{width:52px;height:52px}.logo{font-size:1rem}}' +
      '</style></head><body>' +
      '<header><span class="logo"><i>\u266a</i><b>TikTok</b></span>' +
      '<form id="f"><input id="q" type="search" placeholder="Search TikTok" value="' + escapeHtml(q) + '" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Search TikTok"></form></header>' +
      '<main>' +
      '<h2>Creators</h2>' +
      '<div class="creators" id="crs">' + chips + '</div>' +
      '<h2>For You</h2>' +
      '<div class="feed" id="tgrid"></div>' +
      '<p class="hint" id="hint">Loading videos\u2026</p>' +
      '</main>' +
      '<div class="vplayer" id="vp"><video id="tv" controls playsinline preload="none"></video><button class="x" id="tvx" type="button" aria-label="Close">\u00d7</button><button class="up" id="tvu" type="button" aria-label="Next video">\u2191</button><button class="dn" id="tvd" type="button" aria-label="Previous video">\u2193</button><div class="cap" id="tvc"></div></div>' +
      '<script>(function(){' +
      'function go(u){parent.postMessage({source:"xies",type:"navigate",url:u},"*");}' +
      'var f=document.getElementById("f"),q=document.getElementById("q"),grid=document.getElementById("tgrid"),hint=document.getElementById("hint"),crs=document.getElementById("crs");' +
      'var vp=document.getElementById("vp"),tv=document.getElementById("tv"),tvx=document.getElementById("tvx"),tvc=document.getElementById("tvc");' +
      'var feed=[],cur=-1,filter="";' +
      'function closeV(){try{tv.pause();}catch(e){}tv.removeAttribute("src");vp.classList.remove("on");}' +
      'function playAt(i){if(!feed.length)return;cur=(i+feed.length)%feed.length;var it=feed[cur];vp.classList.add("on");' +
      'tv.onerror=function(){if(it.playRaw&&tv.getAttribute("src")!==it.playRaw){tv.src=it.playRaw;var p=tv.play();if(p&&p.catch)p.catch(function(){});}else{tv.onerror=null;closeV();if(it.url)go(it.url);}};' +
      'tv.src=it.play||it.playRaw||"";var pr=tv.play();if(pr&&pr.catch)pr.catch(function(){});' +
      'tvc.textContent="";var b=document.createElement("b");b.textContent=it.views?it.views+" views":"TikTok";tvc.appendChild(b);tvc.appendChild(document.createTextNode(it.desc||""));}' +
      'window.xiesFeedFail=function(){if(hint){hint.style.display="block";hint.textContent="TikTok is busy right now. Tap a creator above or reload to try again.";}};' +
      'window.xiesFeed=function(list){if(!Array.isArray(list)||!list.length)return;feed=list.map(function(v){return {id:v.id||"",cover:v.cover||"",coverRaw:v.coverRaw||"",views:v.views||"",desc:v.desc||"",play:v.play||"",playRaw:v.playRaw||"",author:v.author||"tiktok",url:"https://www.tiktok.com/@"+(v.author||"tiktok")+"/video/"+(v.id||"")};});render();};' +
      'function render(){grid.textContent="";var shown=0;feed.forEach(function(it,i){if(filter&&(it.desc+" "+it.views).toLowerCase().indexOf(filter)<0)return;' +
      'var b=document.createElement("button");b.type="button";b.className="vc";' +
      'var img=document.createElement("img");img.className="cv";img.loading="lazy";img.alt="";img.referrerPolicy="no-referrer";' +
      'if(it.cover){img.src=it.cover;img.onerror=function(){img.onerror=null;if(it.coverRaw&&it.cover!==it.coverRaw)img.src=it.coverRaw;};}' +
      'var pl=document.createElement("span");pl.className="pl";pl.textContent="\u25b6 "+(it.views||"");' +
      'var ds=document.createElement("span");ds.className="ds";ds.textContent=it.desc||"TikTok video";' +
      'b.appendChild(img);b.appendChild(pl);b.appendChild(ds);b.addEventListener("click",function(){playAt(i);});grid.appendChild(b);shown++;});' +
      'if(hint){hint.style.display=shown?"none":"block";if(!shown)hint.textContent=filter?"No videos match in For You. Try a creator above.":"Loading videos\u2026";}}' +
      'function renderCreators(){Array.prototype.forEach.call(crs.querySelectorAll(".cr"),function(b){var n=b.getAttribute("data-n")||"";if(filter&&n.indexOf(filter)<0)b.setAttribute("hidden","");else b.removeAttribute("hidden");});}' +
      'q.addEventListener("input",function(){filter=q.value.trim().toLowerCase();render();renderCreators();});' +
      'f.addEventListener("submit",function(e){e.preventDefault();var v=q.value.trim();if(!v)return;' +
      'var vm=v.match(/video\\/(\\d{10,})/);if(vm){go("https://www.tiktok.com/video/"+vm[1]);return;}' +
      'if(/tiktok\\.com/i.test(v)){go(v.indexOf("http")===0?v:("https://"+v));return;}' +
      'if(v.charAt(0)==="@"){go("https://www.tiktok.com/@"+v.replace(/^@/,"")+"/");return;}' +
      'var lv=v.toLowerCase();var has=feed.some(function(it){return (it.desc||"").toLowerCase().indexOf(lv)>=0;});' +
      'if(!has&&/^[A-Za-z0-9._]{2,30}$/.test(v)){go("https://www.tiktok.com/@"+v+"/");return;}' +
      'filter=lv;render();renderCreators();});' +
      'Array.prototype.forEach.call(crs.querySelectorAll(".cr"),function(b){b.addEventListener("click",function(){go(b.getAttribute("data-u"));});});' +
      'tvx.addEventListener("click",closeV);' +
      'document.getElementById("tvu").addEventListener("click",function(){playAt(cur+1);});' +
      'document.getElementById("tvd").addEventListener("click",function(){playAt(cur-1);});' +
      'document.addEventListener("keydown",function(e){if(!vp.classList.contains("on"))return;if(e.key==="Escape"){e.preventDefault();closeV();}else if(e.key==="ArrowUp"){playAt(cur+1);}else if(e.key==="ArrowDown"){playAt(cur-1);}});' +
      'if(q.value.trim()){filter=q.value.trim().toLowerCase();renderCreators();}' +
      '})();<\/script></body></html>';
  }
  function tiktokStateFromHtml(html) {
    const m = String(html || '').match(/<script[^>]*id=["']__FRONTITY_CONNECT_STATE__["'][^>]*>([\s\S]*?)<\/script>/i);
    if (!m) return null;
    let data = null;
    try { data = JSON.parse(m[1]); } catch (e) { return null; }
    let found = null;
    const walk = (o, d) => {
      if (found || !o || typeof o !== 'object' || d > 6) return;
      if (Array.isArray(o.videoList)) { found = o; return; }
      for (const k in o) {
        if (Object.prototype.hasOwnProperty.call(o, k)) walk(o[k], d + 1);
        if (found) return;
      }
    };
    walk(data, 0);
    return found;
  }
  function tiktokCount(n) {
    n = Number(n) || 0;
    if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(n);
  }
  function tiktokStat(v, name) {
    const s2 = v && v.statsV2 ? v.statsV2 : null;
    const s1 = v && v.stats ? v.stats : null;
    const n = Number((s2 && s2[name] != null) ? s2[name] : ((s1 && s1[name] != null) ? s1[name] : (v ? v[name] : 0))) || 0;
    return n > 0 ? tiktokCount(n) : '';
  }
  function tiktokImage(u, alt) {
    const safe = String(u || '');
    if (!/^https?:\/\//i.test(safe)) return '';
    const srv = serverUrlFor(safe);
    const direct = escapeHtml(safe);
    if (!srv) return '<img loading="lazy" src="' + direct + '" alt="' + escapeHtml(alt || '') + '">';
    return '<img loading="lazy" src="' + escapeHtml(srv) + '" alt="' + escapeHtml(alt || '') + '" onerror="this.onerror=null;this.src=&#39;' + direct.replace(/'/g, '&#39;') + '&#39;">';
  }
  function tiktokLoadingDoc(prof) {
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1"><title>TikTok @' + escapeHtml(prof) + '</title><style>' +
      '*{box-sizing:border-box}html,body{height:100%;margin:0}' +
      'body{display:grid;place-items:center;background:#000;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}' +
      '.box{text-align:center;padding:24px}' +
      '.box i{display:block;width:38px;height:38px;margin:0 auto 14px;border-radius:50%;border:3px solid rgba(255,255,255,.18);border-top-color:#25f4ee;border-right-color:#fe2c55;animation:spin .9s linear infinite}' +
      '@keyframes spin{to{transform:rotate(360deg)}}' +
      '.box strong{display:block;font-size:1.05rem;font-weight:800}' +
      '.box span{display:block;margin-top:6px;font-size:.76rem;color:rgba(255,255,255,.6)}' +
      '</style></head><body><div class="box"><i></i><strong>@' + escapeHtml(prof) + '</strong><span>Loading this creator\u2019s TikTok videos\u2026</span></div></body></html>';
  }
  function tiktokProfileDoc(prof, info, vids) {
    const safeProf = escapeHtml(prof);
    const disp = String(info.nickname || info.uniqueId || prof);
    const uniq = '@' + String(info.uniqueId || prof);
    const bio = info.signature ? '<p class="bio">' + escapeHtml(String(info.signature)) + '</p>' : '';
    const avatar = tiktokImage(info.avatarThumbUrl || info.avatarLarger || '', uniq);
    const list = [];
    const cards = vids.map((v) => {
      const id = String(v.id || '');
      if (!id) return '';
      const coverRaw = String(v.coverUrl || v.originCoverUrl || v.dynamicCoverUrl || '');
      const playRaw = /^https?:\/\//i.test(String(v.playAddr || '')) ? String(v.playAddr) : '';
      const item = {
        u: 'https://www.tiktok.com/@' + prof + '/video/' + id,
        p: playRaw ? (serverUrlFor(playRaw) || playRaw) : '',
        d: playRaw,
        v: v.playCount ? tiktokCount(v.playCount) : '',
        t: String(v.desc || '').replace(/\s+/g, ' ').trim().slice(0, 140) || 'TikTok video'
      };
      const idx = list.push(item) - 1;
      const cover = tiktokImage(coverRaw, '');
      const views = v.playCount ? '<em>' + escapeHtml(tiktokCount(v.playCount)) + '</em>' : '';
      return '<button class="vcard" type="button" data-i="' + idx + '">' + cover + views + '</button>';
    }).join('');
    const data = JSON.stringify(list).replace(/</g, '\\u003c');
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>TikTok @' + safeProf + '</title><style>' +
      '*{box-sizing:border-box}html{height:auto;min-height:100%}html,body{margin:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;scroll-behavior:smooth}' +
      'body{min-height:100%;background:#000;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;-webkit-tap-highlight-color:transparent}' +
      'header{position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:6px;padding:8px 12px;background:rgba(0,0,0,.86);border-bottom:1px solid rgba(255,255,255,.08)}' +
      'header button{appearance:none;border:0;background:transparent;color:#fff;width:36px;height:36px;font-size:1.35rem;line-height:1;cursor:pointer}' +
      'header strong{font-size:.92rem;font-weight:800}' +
      'main{max-width:860px;margin:0 auto;padding:0 0 50px}' +
      '.who{display:flex;flex-direction:column;align-items:center;gap:5px;padding:18px 16px 0;text-align:center}' +
      '.who img,.who .av{width:92px;height:92px;border-radius:50%;object-fit:cover;background:#222;display:grid;place-items:center;font-size:2rem;font-weight:800}' +
      '.who h1{margin:6px 0 0;font-size:1.06rem;font-weight:800;display:flex;align-items:center;gap:5px}' +
      '.who h1 span{display:inline-grid;place-items:center;width:15px;height:15px;border-radius:50%;background:#20d5ec;color:#000;font-size:.6rem}' +
      '.who .sub{font-size:.78rem;color:rgba(255,255,255,.62)}' +
      '.stats{display:flex;gap:26px;margin-top:12px}' +
      '.stats div{text-align:center}.stats b{display:block;font-size:1rem;font-weight:800}.stats span{font-size:.72rem;color:rgba(255,255,255,.62)}' +
      '.bio{margin:10px 0 0;font-size:.8rem;line-height:1.4;color:rgba(255,255,255,.82);max-width:460px}' +
      '.tabs{display:flex;justify-content:center;gap:26px;margin-top:14px;border-bottom:1px solid rgba(255,255,255,.1);width:100%}' +
      '.tabs b{position:relative;font-size:.8rem;font-weight:700;padding:10px 4px;color:#fff}' +
      '.tabs b:after{content:"";position:absolute;left:16px;right:16px;bottom:-1px;height:2px;background:#fff}' +
      '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:3px;padding:2px}' +
      '.vcard{appearance:none;border:0;background:#111;padding:0;position:relative;overflow:hidden;cursor:pointer;display:block}' +
      '.vcard img{display:block;width:100%;aspect-ratio:9/14;object-fit:cover;background:#1a1a1a}' +
      '.vcard em{position:absolute;left:8px;bottom:8px;font-style:normal;font-size:.74rem;font-weight:800;text-shadow:0 1px 4px rgba(0,0,0,.75)}' +
      '.empty{margin:26px 0;text-align:center;font-size:.8rem;color:rgba(255,255,255,.6)}' +
      '.vplayer{position:fixed;inset:0;z-index:20;display:none;background:#000}' +
      '.vplayer.on{display:block}' +
      '.vplayer video{width:100%;height:100%;object-fit:contain;background:#000}' +
      '.vplayer .x{position:absolute;left:14px;top:calc(14px + env(safe-area-inset-top,0px));appearance:none;width:38px;height:38px;border-radius:50%;border:0;background:rgba(255,255,255,.16);color:#fff;font-size:1.2rem;cursor:pointer}' +
      '.vplayer .up,.vplayer .dn{position:absolute;right:14px;appearance:none;width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.16);color:#fff;font-size:1.05rem;cursor:pointer}' +
      '.vplayer .up{top:50%;margin-top:-46px}.vplayer .dn{top:50%;margin-top:6px}' +
      '.vplayer .cap{position:absolute;left:0;right:0;bottom:0;padding:36px 16px calc(16px + env(safe-area-inset-bottom,0px));font-size:.8rem;line-height:1.4;background:linear-gradient(transparent,rgba(0,0,0,.8));pointer-events:none;max-height:42%;overflow:hidden}' +
      '.vplayer .cap b{display:block;font-size:.86rem;margin-bottom:2px}' +
      '@media (max-width:520px){.grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:2px}.who img,.who .av{width:84px;height:84px}}' +
      '</style></head><body>' +
      '<header><button type="button" id="home" aria-label="Back to TikTok">\u2039</button><strong>' + escapeHtml(uniq) + '</strong></header>' +
      '<main>' +
      '<section class="who">' +
      (avatar || '<span class="av">' + escapeHtml(String(prof).charAt(0).toUpperCase()) + '</span>') +
      '<h1>' + escapeHtml(uniq) + (info.verified ? '<span title="Verified">\u2713</span>' : '') + '</h1>' +
      '<span class="sub">' + escapeHtml(disp) + '</span>' +
      '<div class="stats"><div><b>' + escapeHtml(tiktokCount(info.followingCount)) + '</b><span>Following</span></div>' +
      '<div><b>' + escapeHtml(tiktokCount(info.followerCount)) + '</b><span>Followers</span></div>' +
      '<div><b>' + escapeHtml(tiktokCount(info.heartCount)) + '</b><span>Likes</span></div></div>' +
      bio +
      '<div class="tabs"><b>Videos</b></div>' +
      '</section>' +
      (cards ? '<div class="grid">' + cards + '</div>' : '<p class="empty">No videos yet.</p>') +
      '</main>' +
      '<div class="vplayer" id="vp"><video id="tv" controls playsinline preload="none"></video><button class="x" id="tvx" type="button" aria-label="Close">\u00d7</button><button class="up" id="tvu" type="button" aria-label="Next video">\u2191</button><button class="dn" id="tvd" type="button" aria-label="Previous video">\u2193</button><div class="cap" id="tvc"></div></div>' +
      '<script>(function(){' +
      'function go(u){parent.postMessage({source:"xies",type:"navigate",url:u},"*");}' +
      'var V=' + data + ';' +
      'var vp=document.getElementById("vp"),tv=document.getElementById("tv"),tvx=document.getElementById("tvx"),tvc=document.getElementById("tvc"),cur=-1;' +
      'function closeV(){try{tv.pause();}catch(e){}tv.removeAttribute("src");vp.classList.remove("on");}' +
      'function playAt(i){if(!V.length)return;cur=(i+V.length)%V.length;var it=V[cur];vp.classList.add("on");' +
      'tv.onerror=function(){if(it.d&&tv.getAttribute("src")!==it.d){tv.src=it.d;var p=tv.play();if(p&&p.catch)p.catch(function(){});}else{tv.onerror=null;closeV();if(it.u)go(it.u);}};' +
      'tv.src=it.p||it.d||"";var pr=tv.play();if(pr&&pr.catch)pr.catch(function(){});' +
      'tvc.textContent="";var b=document.createElement("b");b.textContent=it.v?it.v+" views":"TikTok";tvc.appendChild(b);tvc.appendChild(document.createTextNode(it.t||""));}' +
      'tvx.addEventListener("click",closeV);' +
      'document.getElementById("tvu").addEventListener("click",function(){playAt(cur+1);});' +
      'document.getElementById("tvd").addEventListener("click",function(){playAt(cur-1);});' +
      'document.addEventListener("keydown",function(e){if(!vp.classList.contains("on"))return;if(e.key==="Escape"){e.preventDefault();closeV();}else if(e.key==="ArrowUp"){playAt(cur+1);}else if(e.key==="ArrowDown"){playAt(cur-1);}});' +
      'Array.prototype.forEach.call(document.querySelectorAll(".vcard"),function(b){b.addEventListener("click",function(){playAt(Number(b.getAttribute("data-i"))||0);});});' +
      'var h=document.getElementById("home");if(h)h.addEventListener("click",function(){go("https://www.tiktok.com/");});' +
      '})();<\/script></body></html>';
  }
  // When Xies runs through a Xies Server /p/ page, that server already patches fetch to send
  // every request back through itself. A Server fetching another Xies Server is blocked
  // (Cloudflare error 1042), so requests to Xies Servers use the browser's own fetch from
  // a small hidden frame instead, which skips the /p/ hop.
  const xiesFetchPatched = (function () {
    try { return String(window.fetch).indexOf('toProxy') >= 0; } catch (e) { return false; }
  })();
  const xiesOldFetch = window.fetch ? window.fetch.bind(window) : null;
  let xiesRawWin = null;
  let xiesRawReady = null;
  function xiesRawFrame() {
    if (xiesRawWin && xiesRawWin.document) return Promise.resolve(xiesRawWin);
    if (xiesRawReady) return xiesRawReady;
    xiesRawReady = new Promise((resolve) => {
      try {
        const blob = new Blob(['<!DOCTYPE html><html><body></body></html>'], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const f = document.createElement('iframe');
        f.title = 'Xies request';
        f.style.cssText = 'position:fixed;width:1px;height:1px;left:-10px;top:-10px;opacity:0;pointer-events:none';
        f.setAttribute('aria-hidden', 'true');
        f.tabIndex = -1;
        let done = false;
        const ready = () => {
          if (done) return;
          done = true;
          try { xiesRawWin = f.contentWindow; } catch (e) { xiesRawWin = null; }
          resolve(xiesRawWin);
        };
        f.addEventListener('load', ready);
        f.src = url;
        (document.body || document.documentElement).appendChild(f);
        setTimeout(ready, 1500);
      } catch (e) { resolve(null); }
    });
    return xiesRawReady;
  }
  function xiesRawFetch(url, opts) {
    opts = xiesKeyInit(url, opts);
    if (!xiesFetchPatched) return xiesOldFetch ? xiesOldFetch(url, opts) : window.fetch(url, opts);
    return xiesRawFrame().then((w) => {
      if (w && w.fetch) return w.fetch(url, opts);
      if (xiesOldFetch) return xiesOldFetch(url, opts);
      return window.fetch(url, opts);
    });
  }
  (function xiesRouteWorkersFetch() {
    try {
      if (!xiesOldFetch) return;
      window.fetch = function (input, init) {
        try {
          const u = typeof input === 'string' ? input : (input && input.url ? input.url : '');
          if (xiesFetchPatched && /^https?:\/\/[^/]+\.workers\.dev\//i.test(u)) return xiesRawFetch(u, init);
          if (xiesIsServerUrl(u)) return xiesOldFetch(input, xiesKeyInit(input, init));
        } catch (e) {}
        return xiesOldFetch(input, init);
      };
    } catch (e) {}
  })();

  function fetchTextCandidates(urls, ok, timeoutMs) {
    return new Promise((resolve, reject) => {
      const list = urls || [];
      let left = list.length;
      let done = false;
      if (!left) { reject(new Error('No server answered')); return; }
      const limit = timeoutMs || 8000;
      const slots = [];
      const finish = (fn, val) => {
        if (done) return;
        done = true;
        slots.forEach((s) => {
          try { clearTimeout(s.tm); } catch (e) {}
          if (s.c) { try { s.c.abort(); } catch (e) {} }
        });
        fn(val);
      };
      list.forEach((u) => {
        const c = typeof AbortController === 'function' ? new AbortController() : null;
        const tm = setTimeout(() => { if (c) { try { c.abort(); } catch (e) {} } }, limit);
        slots.push({ c: c, tm: tm });
        xiesRawFetch(u, c ? { signal: c.signal } : undefined)
          .then((r) => (r.ok ? r.text() : Promise.reject(new Error('bad status'))))
          .then((t) => {
            if (done) return;
            if (ok && !ok(t)) {
              left--;
              if (left === 0) finish(reject, new Error('No server answered'));
              return;
            }
            finish(resolve, t);
          })
          .catch(() => {
            if (done) return;
            left--;
            if (left === 0) finish(reject, new Error('No server answered'));
          });
      });
    });
  }
  let ttHtmlCache = null;
  function tiktokFetchHtml(target) {
    if (ttHtmlCache && ttHtmlCache.target === target && Date.now() - ttHtmlCache.t < 120000) return Promise.resolve(ttHtmlCache.html);
    const cands = [];
    try {
      healthyServers().slice(0, 2).forEach((s) => {
        if (cbModeOn()) cands.push(s + '/fetch?e=' + cbModeB64(target) + '&k=' + XIES_SERVER_KEY);
        cands.push(xiesFetchUrl(s, target));
      });
      healthyServers().slice(0, 1).forEach((s) => cands.push(xiesPageUrl(s, target)));
    } catch (e) {}
    cands.push('https://api.allorigins.win/raw?url=' + encodeURIComponent(target));
    return fetchTextCandidates(cands, (t) => !!t && t.length > 2000 && t.indexOf('__FRONTITY_CONNECT_STATE__') >= 0, 7000)
      .then((t) => { ttHtmlCache = { target: target, t: Date.now(), html: t }; return t; });
  }
  function tiktokHubDocV148(rawUrl) {
    const chips = TIKTOK_CREATORS.map((c) =>
      '<button class="cr" type="button" data-u="https://www.tiktok.com/@' + c[0] + '">' +
      '<span class="cav" style="background:' + tiktokAvatarColor(c[0]) + '">' + escapeHtml(c[0].charAt(0).toUpperCase()) + '</span>' +
      '<span class="cnm">' + escapeHtml(c[1]) + '</span></button>').join('');
    const css = `
*{box-sizing:border-box}html,body{height:100%;margin:0;background:#000;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;-webkit-tap-highlight-color:transparent}
body{overflow:hidden}
.top{position:fixed;left:0;right:0;top:0;z-index:8;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:calc(8px + env(safe-area-inset-top,0px)) 12px 8px;background:linear-gradient(180deg,rgba(0,0,0,.62),transparent)}
.top .lg{appearance:none;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.35);color:#fff;border-radius:9px;padding:6px 10px;font:700 .74rem/1 inherit;cursor:pointer}
.ftabs{display:flex;gap:14px;align-items:center}
.ftabs button{appearance:none;border:0;background:transparent;color:rgba(255,255,255,.62);font:800 .95rem/1 inherit;padding:6px 2px;cursor:pointer;position:relative}
.ftabs button.on{color:#fff}
.ftabs button.on:after{content:"";position:absolute;left:26%;right:26%;bottom:0;height:2px;border-radius:2px;background:#fff}
.sbtn{appearance:none;border:0;background:transparent;color:#fff;font-size:1.2rem;cursor:pointer;padding:4px 6px}
.feed{position:fixed;inset:0;overflow-y:auto;scroll-snap-type:y mandatory;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;scrollbar-width:none}
.feed::-webkit-scrollbar{display:none}
.card{position:relative;height:100vh;height:100dvh;scroll-snap-align:start;scroll-snap-stop:always;display:flex;align-items:center;justify-content:center;background:#000;overflow:hidden}
.card video{position:relative;z-index:2;width:100%;height:100%;object-fit:cover}
.card img.poster{position:absolute;inset:0;z-index:1;width:100%;height:100%;object-fit:cover;background:#000;transition:opacity .2s}
.ov{position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(0,0,0,.3),transparent 22%,transparent 55%,rgba(0,0,0,.72))}
.cap{position:absolute;left:12px;right:90px;bottom:calc(80px + env(safe-area-inset-bottom,0px));pointer-events:none}
.cap b{display:block;font-size:.92rem;font-weight:800;margin-bottom:4px}
.cap p{margin:0;font-size:.82rem;line-height:1.35;text-shadow:0 1px 3px rgba(0,0,0,.8);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.cap span{display:block;margin-top:5px;font-size:.72rem;color:rgba(255,255,255,.8)}
.rail{position:absolute;right:8px;bottom:calc(86px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;align-items:center;gap:14px}
.rail button{appearance:none;border:0;background:transparent;color:#fff;display:flex;flex-direction:column;align-items:center;gap:2px;font:700 .66rem/1.1 inherit;cursor:pointer;text-shadow:0 1px 4px rgba(0,0,0,.8);padding:0}
.rail .ico{width:48px;height:48px;border-radius:50%;display:grid;place-items:center;font-size:1.35rem;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.16)}
.rail button.on .ico{background:rgba(254,44,85,.28);color:#fe2c55;border-color:rgba(254,44,85,.5)}
.rail .av{width:48px;height:48px;border-radius:50%;display:grid;place-items:center;font:800 .9rem/1 inherit;color:#fff;border:2px solid #fff}
.sound{position:absolute;left:12px;top:calc(58px + env(safe-area-inset-top,0px));border:0;border-radius:999px;background:rgba(0,0,0,.55);color:#fff;font:700 .68rem/1 inherit;padding:7px 10px;cursor:pointer;max-width:calc(100% - 24px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.empty{position:fixed;left:0;right:0;top:45%;text-align:center;color:rgba(255,255,255,.72);font-size:.86rem;padding:0 24px}
.bottom{position:fixed;left:0;right:0;bottom:0;z-index:9;display:flex;align-items:center;justify-content:space-around;height:calc(54px + env(safe-area-inset-bottom,0px));padding-bottom:env(safe-area-inset-bottom,0px);background:rgba(0,0,0,.86);border-top:1px solid rgba(255,255,255,.1)}
.bottom button{appearance:none;border:0;background:transparent;color:rgba(255,255,255,.62);font:700 .66rem/1.1 inherit;display:flex;flex-direction:column;align-items:center;gap:3px;cursor:pointer}
.bottom button.on{color:#fff}
.bottom i{font-style:normal;font-size:1.15rem}
.view{position:fixed;inset:0;z-index:10;display:none;flex-direction:column;background:#0b0b0f;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:calc(64px + env(safe-area-inset-bottom,0px))}
.view.on{display:flex}
.vhead{display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top,0px)) 12px 10px;border-bottom:1px solid rgba(255,255,255,.1)}
.vhead button{appearance:none;border:0;background:transparent;color:#fff;font-size:1.25rem;cursor:pointer}
.vhead strong{font-size:1rem}
.vbody{padding:14px 14px 30px}
.pcard{display:flex;align-items:center;gap:12px;margin-bottom:14px}
.pav{width:76px;height:76px;border-radius:50%;display:grid;place-items:center;font:800 1.6rem/1 inherit;background:linear-gradient(135deg,#fe2c55,#25f4ee);color:#fff}
.pcard b{display:block;font-size:1.05rem}
.pcard span{font-size:.8rem;color:rgba(255,255,255,.65)}
.pbtn{appearance:none;border:0;border-radius:9px;padding:10px 14px;background:#fe2c55;color:#fff;font:800 .8rem/1 inherit;cursor:pointer;margin:0 8px 8px 0}
.pbtn.ghost{background:rgba(255,255,255,.14)}
.field{width:100%;height:44px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:#fff;padding:0 12px;font:500 .92rem/1 inherit;margin:6px 0 10px;outline:none}
.shead{font-size:.9rem;font-weight:800;margin:18px 0 8px}
.sgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px}
.sitem{position:relative;border:0;background:#111;padding:0;cursor:pointer;display:block;overflow:hidden;border-radius:4px}
.sitem img{display:block;width:100%;aspect-ratio:9/14;object-fit:cover;background:#1a1a1a}
.sitem span{position:absolute;left:6px;bottom:5px;font:700 .68rem/1 inherit;text-shadow:0 1px 3px #000}
.chips{display:flex;gap:10px;overflow-x:auto;padding:2px 0 10px;scrollbar-width:none}
.chips::-webkit-scrollbar{display:none}
.cr{appearance:none;border:0;background:transparent;color:#fff;display:flex;flex-direction:column;align-items:center;gap:4px;flex:0 0 auto;width:66px;cursor:pointer;padding:0}
.cav{width:50px;height:50px;border-radius:50%;display:grid;place-items:center;font:800 1rem/1 inherit;color:#fff}
.cnm{font-size:.66rem;font-weight:700;max-width:64px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.note{font-size:.76rem;color:rgba(255,255,255,.65);margin:8px 0;line-height:1.45}
@media (min-width:720px){.feed{max-width:480px;margin:0 auto}.bottom{max-width:480px;margin:0 auto}.top{max-width:480px;margin:0 auto}}
`;
    const js = `
(function(){
function send(o){try{parent.postMessage(Object.assign({source:"xies-tiktok"},o),"*");}catch(e){}}
function go(u){send({type:"navigate",url:u});}
var feedEl=document.getElementById("feed"),emptyEl=document.getElementById("empty"),viewEl=document.getElementById("view");
var items=[],filterTab="foryou",searchText="",io=null;
function acc(){try{var a=JSON.parse(localStorage.getItem("xies_tt_account")||"null");if(a&&typeof a==="object")return {name:String(a.name||"You"),user:String(a.user||"you"),logged:!!a.logged,likes:Array.isArray(a.likes)?a.likes:[],following:Array.isArray(a.following)?a.following:[],history:Array.isArray(a.history)?a.history:[]};}catch(e){}return {name:"You",user:"you",logged:false,likes:[],following:[],history:[]};}
function saveAcc(a){try{localStorage.setItem("xies_tt_account",JSON.stringify(a));}catch(e){}}
function liked(a,id){return a.likes.some(function(v){return v.id===id;});}
function following(a,who){return a.following.indexOf(who)>=0;}
function hueFor(n){var h=0,s=String(n||"");for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))%360;return "hsl("+h+",65%,45%)";}
function toggleLike(it){var a=acc();if(liked(a,it.id))a.likes=a.likes.filter(function(v){return v.id!==it.id;});else{a.likes.unshift({id:it.id,coverRaw:it.coverRaw||it.cover||"",playRaw:it.playRaw||it.play||"",author:it.author,desc:it.desc,views:it.views});a.likes=a.likes.slice(0,60);}saveAcc(a);renderFeed();}
function toggleFollow(who){var a=acc();if(following(a,who))a.following=a.following.filter(function(v){return v!==who;});else a.following.unshift(who);saveAcc(a);renderFeed();}
function addHistory(it){var a=acc();a.history=[{id:it.id,author:it.author,desc:it.desc,coverRaw:it.coverRaw||it.cover||""}].concat(a.history.filter(function(v){return v.id!==it.id;})).slice(0,40);saveAcc(a);}
function visibleList(){var a=acc();return items.filter(function(it){if(filterTab==="following"&&!following(a,it.author))return false;if(searchText){var q=searchText.toLowerCase();if((it.desc+" @"+it.author).toLowerCase().indexOf(q)<0)return false;}return true;});}
function renderFeed(){var list=visibleList();if(io)io.disconnect();feedEl.innerHTML="";emptyEl.style.display=list.length?"none":"block";if(!list.length){var a=acc();emptyEl.textContent=filterTab==="following"&&!a.following.length?"Follow creators to see them here. Tap Follow on a video.":"No videos to show yet. Scroll or search @username.";return;}
list.forEach(function(it){var a=acc();var card=document.createElement("div");card.className="card";card.setAttribute("data-id",it.id);
var poster=document.createElement("img");poster.className="poster";poster.alt="";poster.referrerPolicy="no-referrer";if(it.cover||it.coverRaw)poster.src=it.cover||it.coverRaw;if(it.cover&&it.coverRaw)poster.onerror=function(){poster.onerror=null;poster.src=it.coverRaw;};card.appendChild(poster);
var v=document.createElement("video");v.playsInline=true;v.setAttribute("playsinline","");v.loop=true;v.preload="auto";v.setAttribute("poster",it.cover||it.coverRaw||"");v.referrerPolicy="no-referrer";var src=it.play||it.playRaw||"";if(src)v.src=src;
v.addEventListener("playing",function(){poster.style.opacity="0";});
v.addEventListener("loadeddata",function(){poster.style.opacity="0";});
v.onerror=function(){if(it.playRaw&&v.src!==it.playRaw){v.src=it.playRaw;var p=v.play();if(p&&p.catch)p.catch(function(){});}else{var sb=card.querySelector(".sound");if(sb){sb.style.display="block";sb.textContent="Video is not available";}}};card.appendChild(v);
var ov=document.createElement("div");ov.className="ov";card.appendChild(ov);
var sb=document.createElement("button");sb.type="button";sb.className="sound";sb.style.display="none";sb.textContent="Tap for sound";sb.addEventListener("click",function(){try{v.muted=!v.muted;if(v.paused)v.play();sb.style.display=v.muted?"block":"none";}catch(e){}});card.appendChild(sb);
var cap=document.createElement("div");cap.className="cap";var b=document.createElement("b");b.textContent="@"+it.author;var p=document.createElement("p");p.textContent=it.desc||"TikTok video";var sp=document.createElement("span");sp.textContent=(it.views?it.views+" views":"TikTok")+" · Tap the video to pause";cap.appendChild(b);cap.appendChild(p);cap.appendChild(sp);card.appendChild(cap);
var rail=document.createElement("div");rail.className="rail";
var av=document.createElement("button");av.type="button";av.setAttribute("aria-label","Creator @"+it.author);var avc=document.createElement("span");avc.className="av";avc.style.background=it.author===a.user?"#fe2c55":hueFor(it.author);avc.textContent=String(it.author||"t").charAt(0).toUpperCase();av.appendChild(avc);av.addEventListener("click",function(){go("https://www.tiktok.com/@"+it.author);});rail.appendChild(av);
function railBtn(ico,txt,on,fn){var bt=document.createElement("button");bt.type="button";if(on)bt.className="on";var ic=document.createElement("span");ic.className="ico";ic.textContent=ico;var tt=document.createElement("span");tt.textContent=txt;bt.appendChild(ic);bt.appendChild(tt);bt.addEventListener("click",fn);rail.appendChild(bt);return bt;}
railBtn("♥",liked(a,it.id)?"Liked":"Like",liked(a,it.id),function(){toggleLike(it);});
railBtn("💬","Caption",false,function(){p.style.webkitLineClamp="unset";p.style.overflow="visible";sb.style.display="block";sb.textContent="@"+it.author+" · "+(it.desc||"")+" · "+(it.views||"")+" views";});
railBtn("↗","Share",false,function(){var u=it.url||("https://www.tiktok.com/@"+it.author+"/video/"+it.id);try{if(navigator.share)navigator.share({title:"TikTok",url:u});else if(navigator.clipboard)navigator.clipboard.writeText(u);}catch(e){}sb.style.display="block";sb.textContent="Link: "+u;});
railBtn(following(a,it.author)?"✓":"+",following(a,it.author)?"Following":"Follow",following(a,it.author),function(){toggleFollow(it.author);});
card.appendChild(rail);
v.addEventListener("click",function(){try{if(v.paused){v.muted=false;v.play();}else v.pause();}catch(e){}});
card.addEventListener("dblclick",function(){toggleLike(it);});
feedEl.appendChild(card);});
if("IntersectionObserver" in window){io=new IntersectionObserver(function(es){es.forEach(function(en){var card=en.target;var v=card.querySelector("video");if(!v)return;if(en.isIntersecting&&en.intersectionRatio>0.55){if(card._played)return;card._played=true;try{v.muted=false;}catch(e){}var pr=v.play();if(pr&&pr.catch)pr.catch(function(){try{v.muted=true;var p2=v.play();if(p2&&p2.catch)p2.catch(function(){});var sb=card.querySelector(".sound");if(sb){sb.style.display="block";sb.textContent="Tap for sound";}}catch(e){}});var id=card.getAttribute("data-id");for(var k=0;k<items.length;k++)if(items[k].id===id){addHistory(items[k]);break;}}else if(!en.isIntersecting&&card._played){card._played=false;try{v.pause();}catch(e){}}});},{threshold:[0,0.55]});feedEl.querySelectorAll(".card").forEach(function(c){io.observe(c);});}
}
feedEl.addEventListener("scroll",function(){if(feedEl.scrollTop+feedEl.clientHeight>feedEl.scrollHeight-260)send({type:"more"});},{passive:true});
document.addEventListener("keydown",function(e){var ae=document.activeElement;if(ae&&(ae.tagName==="INPUT"||ae.tagName==="TEXTAREA"))return;var dy=0;if(e.key==="ArrowDown")dy=innerHeight*0.85;else if(e.key==="ArrowUp")dy=-innerHeight*0.85;else if(e.key==="PageDown")dy=innerHeight*0.85;else if(e.key==="PageUp")dy=-innerHeight*0.85;else if(e.key===" ")dy=e.shiftKey?-innerHeight*0.85:innerHeight*0.85;if(dy){e.preventDefault();feedEl.scrollBy({top:dy,behavior:"smooth"});}});
window.xiesFeed=function(list,append){if(!Array.isArray(list))return;items=append?items.concat(list):list;renderFeed();};
window.xiesFeedFail=function(){if(!items.length){emptyEl.style.display="block";emptyEl.textContent="TikTok is busy right now. Reload to try again.";}};
var qtabs=document.querySelectorAll(".ft");Array.prototype.forEach.call(qtabs,function(t){t.addEventListener("click",function(){filterTab=t.getAttribute("data-f");Array.prototype.forEach.call(qtabs,function(x){x.classList.toggle("on",x===t);});closeView();renderFeed();});});
document.getElementById("login").addEventListener("click",function(){var a=acc();if(a.logged)showProfile();else showLogin();});
updateLoginBtn();
function updateLoginBtn(){var a=acc();var b=document.getElementById("login");if(b)b.textContent=a.logged?("@"+a.user):"Log in";}
function showLogin(){viewEl.classList.add("on");viewEl.innerHTML="";var a=acc();var h=document.createElement("div");h.className="vhead";var x=document.createElement("button");x.type="button";x.textContent="×";x.addEventListener("click",closeView);var st=document.createElement("strong");st.textContent="TikTok username";h.appendChild(x);h.appendChild(st);viewEl.appendChild(h);
var body=document.createElement("div");body.className="vbody";
var note=document.createElement("p");note.className="note";note.style.textAlign="center";note.textContent="Type your TikTok username to like, follow and keep your place in For You.";body.appendChild(note);
var un=document.createElement("input");un.className="field";un.placeholder="@username";un.value=(a.user&&a.user!=="you")?("@"+a.user):"";un.autocomplete="off";un.autocapitalize="off";body.appendChild(un);
var lg=document.createElement("button");lg.type="button";lg.className="pbtn";lg.style.width="100%";lg.style.margin="4px 0 10px";lg.textContent="Save username";body.appendChild(lg);
var nt=document.createElement("p");nt.className="note";nt.style.textAlign="center";nt.textContent="No password needed: your username stays on this device and nothing is sent anywhere.";body.appendChild(nt);
function doLogin(){var v=un.value.trim().replace(/^@/,"");if(!v){un.focus();return;}var n=acc();n.user=v.slice(0,30);n.name=(v.indexOf("@")>0?v.split("@")[0]:v).slice(0,30);n.logged=1;saveAcc(n);updateLoginBtn();closeView();showProfile();}
lg.addEventListener("click",doLogin);
un.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();doLogin();}});
viewEl.appendChild(body);}
document.getElementById("sbtn").addEventListener("click",showSearch);
Array.prototype.forEach.call(document.querySelectorAll(".bottom button"),function(b){b.addEventListener("click",function(){var tab=b.getAttribute("data-tab");Array.prototype.forEach.call(document.querySelectorAll(".bottom button"),function(x){x.classList.toggle("on",x===b);});if(tab==="search")showSearch();else if(tab==="profile")showProfile();else{closeView();filterTab="foryou";searchText="";Array.prototype.forEach.call(qtabs,function(x){x.classList.toggle("on",x.getAttribute("data-f")==="foryou");});renderFeed();}});});
function closeView(){viewEl.classList.remove("on");viewEl.innerHTML="";}
function showSearch(){viewEl.classList.add("on");viewEl.innerHTML="";var h=document.createElement("div");h.className="vhead";var st=document.createElement("strong");st.textContent="Search TikTok";var x=document.createElement("button");x.type="button";x.textContent="×";x.addEventListener("click",closeView);h.appendChild(x);h.appendChild(st);viewEl.appendChild(h);
var body=document.createElement("div");body.className="vbody";var inp=document.createElement("input");inp.className="field";inp.placeholder="Search videos or type @username";inp.value=searchText||"";body.appendChild(inp);
var row=document.createElement("div");var gs=document.createElement("button");gs.type="button";gs.className="pbtn";gs.textContent="Search videos";var gu=document.createElement("button");gu.type="button";gu.className="pbtn ghost";gu.textContent="Open @user";gs.addEventListener("click",function(){searchText=inp.value.trim();closeView();renderFeed();});gu.addEventListener("click",function(){var v=inp.value.trim().replace(/^@/,"");if(v)go("https://www.tiktok.com/@"+v);});row.appendChild(gs);row.appendChild(gu);body.appendChild(row);
inp.addEventListener("keydown",function(e){if(e.key!=="Enter")return;e.preventDefault();var v=inp.value.trim();if(!v)return;if(v.charAt(0)==="@"||(v.indexOf(" ")<0&&/^[A-Za-z0-9._]{2,30}$/.test(v)))go("https://www.tiktok.com/@"+v.replace(/^@/,""));else{searchText=v;closeView();renderFeed();}});
var note=document.createElement("p");note.className="note";note.textContent="Type @username to open that account, or type words to search the videos.";body.appendChild(note);
var sh=document.createElement("div");sh.className="shead";sh.textContent="Suggested creators";body.appendChild(sh);
var chips=document.createElement("div");chips.className="chips";chips.innerHTML=__CHIPS__;body.appendChild(chips);
Array.prototype.forEach.call(chips.querySelectorAll(".cr"),function(b){b.addEventListener("click",function(){go(b.getAttribute("data-u"));});});
viewEl.appendChild(body);}
function showProfile(){viewEl.classList.add("on");viewEl.innerHTML="";var a=acc();var h=document.createElement("div");h.className="vhead";var x=document.createElement("button");x.type="button";x.textContent="×";x.addEventListener("click",closeView);var st=document.createElement("strong");st.textContent="My account";h.appendChild(x);h.appendChild(st);viewEl.appendChild(h);
var body=document.createElement("div");body.className="vbody";var pc=document.createElement("div");pc.className="pcard";var av=document.createElement("div");av.className="pav";av.textContent=String(a.name||"Y").charAt(0).toUpperCase();var info=document.createElement("div");var bb=document.createElement("b");bb.textContent=a.name||"You";var ss=document.createElement("span");ss.textContent="@"+(a.user||"you");info.appendChild(bb);info.appendChild(ss);pc.appendChild(av);pc.appendChild(info);body.appendChild(pc);
var nm=document.createElement("input");nm.className="field";nm.placeholder="Your display name";nm.value=a.name||"";body.appendChild(nm);
var un=document.createElement("input");un.className="field";un.placeholder="Your username (@you)";un.value=a.user||"";body.appendChild(un);
var sv=document.createElement("button");sv.type="button";sv.className="pbtn";sv.textContent="Save account";sv.addEventListener("click",function(){var n=acc();n.name=nm.value.trim().slice(0,30)||"You";n.user=un.value.trim().replace(/^@/,"").slice(0,30)||"you";saveAcc(n);showProfile();});body.appendChild(sv);
var lgin=document.createElement("button");lgin.type="button";lgin.className="pbtn ghost";lgin.textContent=a.logged?"Log out":"Log in";lgin.addEventListener("click",function(){var n=acc();if(n.logged){n.logged=0;saveAcc(n);updateLoginBtn();showProfile();}else showLogin();});body.appendChild(lgin);
var sh=document.createElement("div");sh.className="shead";sh.textContent="Liked videos ("+a.likes.length+")";body.appendChild(sh);
if(a.likes.length){var gr=document.createElement("div");gr.className="sgrid";a.likes.forEach(function(it){var bt=document.createElement("button");bt.type="button";bt.className="sitem";var im=document.createElement("img");im.loading="lazy";im.alt="";if(it.coverRaw)im.src=it.coverRaw;var spn=document.createElement("span");spn.textContent="♥";bt.appendChild(im);bt.appendChild(spn);bt.addEventListener("click",function(){closeView();filterTab="foryou";searchText="";renderFeed();var idx=-1;for(var k=0;k<items.length;k++)if(items[k].id===it.id)idx=k;if(idx>=0){var card=feedEl.querySelectorAll(".card")[idx];if(card)card.scrollIntoView({behavior:"smooth"});}});gr.appendChild(bt);});body.appendChild(gr);}else{var nt=document.createElement("p");nt.className="note";nt.textContent="No liked videos yet. Tap ♥ on a video.";body.appendChild(nt);}
var fh=document.createElement("div");fh.className="shead";fh.textContent="Following ("+a.following.length+")";body.appendChild(fh);
if(a.following.length){var ch=document.createElement("div");ch.className="chips";a.following.forEach(function(u){var bt=document.createElement("button");bt.type="button";bt.className="cr";var cv=document.createElement("span");cv.className="cav";cv.style.background=hueFor(u);cv.textContent=u.charAt(0).toUpperCase();var nm2=document.createElement("span");nm2.className="cnm";nm2.textContent="@"+u;bt.appendChild(cv);bt.appendChild(nm2);bt.addEventListener("click",function(){go("https://www.tiktok.com/@"+u);});ch.appendChild(bt);});body.appendChild(ch);}else{var nt2=document.createElement("p");nt2.className="note";nt2.textContent="You are not following anyone yet. Tap Follow on a video.";body.appendChild(nt2);}
viewEl.appendChild(body);}
})();
`.replace('__CHIPS__', JSON.stringify(chips).replace(/</g, '\\u003c'));
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>TikTok</title><style>' + css + '</style></head><body>' +
      '<div class="top"><button class="lg" id="login" type="button">Log in</button>' +
      '<div class="ftabs"><button type="button" class="ft on" data-f="foryou">For You</button><button type="button" class="ft" data-f="following">Following</button></div>' +
      '<button class="sbtn" id="sbtn" type="button" aria-label="Search">🔍</button></div>' +
      '<div class="feed" id="feed"></div>' +
      '<div class="empty" id="empty">Loading videos…</div>' +
      '<div class="bottom"><button type="button" class="on" data-tab="home"><i>⌂</i>Home</button><button type="button" data-tab="search"><i>🔎</i>Search</button><button type="button" data-tab="profile"><i>👤</i>Profile</button></div>' +
      '<section class="view" id="view"></section>' +
      '<script>' + js + '<\/script></body></html>';
  }
  function tiktokHubDoc(rawUrl, tag) {
    const chips = TIKTOK_CREATORS.map((c) =>
      '<button class="cr" type="button" data-u="https://www.tiktok.com/@' + c[0] + '">' +
      '<span class="cav" style="background:' + tiktokAvatarColor(c[0]) + '">' + escapeHtml(c[0].charAt(0).toUpperCase()) + '</span>' +
      '<span class="cnm">' + escapeHtml(c[1]) + '</span></button>').join('');
    let hubSrv = '';
    try { hubSrv = healthyServers()[0] || serverBase() || ''; } catch (e) {}
    let hubSrvList = [];
    try {
      healthyServers().concat(DEFAULT_SERVERS).forEach((s) => { if (s && hubSrvList.indexOf(s) < 0) hubSrvList.push(s); });
    } catch (e) {}
    const svg = (inner) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
    const side = [
      ['search', 'Search', svg('<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16.1 16.1 4.4 4.4"/>'), ''],
      ['foryou', 'For You', svg('<path d="M4.2 10.7 12 4.4l7.8 6.3V19a1.6 1.6 0 0 1-1.6 1.6h-3.4v-5.8H9.2v5.8H5.8A1.6 1.6 0 0 1 4.2 19z"/>'), ' on'],
      ['soon', 'Shop', svg('<path d="M5.6 8.2h12.8l.9 11.4H4.7z"/><path d="M9 8.2V6.4a3 3 0 0 1 6 0v1.8"/>'), ''],
      ['soon', 'Explore', svg('<circle cx="12" cy="12" r="8.6"/><path d="m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4z"/>'), ''],
      ['following', 'Following', svg('<circle cx="9.2" cy="8.4" r="3.4"/><path d="M2.8 19.8a6.4 6.4 0 0 1 12.8 0"/><path d="M16.2 5.4a3.4 3.4 0 0 1 0 6"/><path d="M17.8 14.2a6.4 6.4 0 0 1 3.4 5.6"/>'), ''],
      ['soon', 'Short dramas', svg('<rect x="3" y="5" width="18" height="14" rx="2.6"/><path d="M10 9.2v5.6l5-2.8z" fill="currentColor" stroke="none"/>'), ''],
      ['soon', 'LIVE', svg('<circle cx="12" cy="12" r="2.2"/><path d="M8 8a5.6 5.6 0 0 0 0 8"/><path d="M16 8a5.6 5.6 0 0 1 0 8"/><path d="M5 5.2a9.6 9.6 0 0 0 0 13.6"/><path d="M19 5.2a9.6 9.6 0 0 1 0 13.6"/>'), ''],
      ['soon', 'Upload', svg('<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="3"/><path d="M12 16.2V8"/><path d="m8.6 11.2 3.4-3.4 3.4 3.4"/>'), ''],
      ['profile', 'Profile', svg('<circle cx="12" cy="8.2" r="3.7"/><path d="M4.6 20.4a7.4 7.4 0 0 1 14.8 0"/>'), ''],
      ['soon', 'More', svg('<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>'), '']
    ].map((n) => '<button type="button" class="nv' + n[3] + '" data-act="' + n[0] + '"' + (n[0] === 'soon' ? ' data-name="' + n[1] + '"' : '') + '>' + n[2] + '<span>' + n[1] + '</span></button>').join('');
    const css = `
*{box-sizing:border-box}
html,body{height:100%;margin:0;background:#000;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;-webkit-tap-highlight-color:transparent}
body{overflow:hidden}
button{font-family:inherit}
svg{display:block}
.app{height:100%;width:100%;background:#000}
.side{position:fixed;left:0;top:0;bottom:0;width:236px;z-index:10;display:flex;flex-direction:column;padding:10px 8px 14px;background:#000;border-right:1px solid rgba(255,255,255,.07);overflow:hidden}
.logo{display:flex;align-items:center;gap:5px;padding:8px 10px 14px;border:0;background:none;color:#fff;cursor:pointer;text-align:left}
.tnote{font-size:1.66rem;font-weight:900;line-height:1;color:#fff;text-shadow:1.6px 0 0 #25f4ee,-1.6px 0 0 #fe2c55}
.tword{font-size:1.42rem;font-weight:900;line-height:1;letter-spacing:-.045em;color:#fff}
.snav{display:flex;flex-direction:column;gap:2px;min-height:0;overflow-y:auto;scrollbar-width:none}
.snav::-webkit-scrollbar{display:none}
.nv{display:flex;align-items:center;gap:12px;height:44px;padding:0 12px;border:0;border-radius:10px;background:transparent;color:#fff;font:600 .95rem/1 inherit;cursor:pointer;text-align:left;white-space:nowrap;flex:0 0 auto}
.nv:hover{background:rgba(255,255,255,.07)}
.nv.on{background:rgba(255,255,255,.1)}
.nv svg{width:24px;height:24px;flex:0 0 auto}
.nv span{overflow:hidden;text-overflow:ellipsis}
.sbot{margin-top:auto;display:flex;flex-direction:column;gap:8px;padding:10px 8px 0}
.coins{height:40px;display:flex;align-items:center;justify-content:center;gap:7px;border:0;border-radius:8px;background:#ffd600;color:#000;font:800 .86rem/1 inherit;cursor:pointer}
.coins svg,.getapp svg{width:18px;height:18px}
.getapp{height:40px;display:flex;align-items:center;justify-content:center;gap:7px;border:1px solid rgba(255,255,255,.26);border-radius:8px;background:transparent;color:#fff;font:700 .86rem/1 inherit;cursor:pointer}
.stage{position:relative;height:100%;margin-left:236px;background:#000}
.player{position:relative;display:flex;align-items:stretch;justify-content:center;height:100%;width:100%}
.feed{flex:1 1 0%;min-width:0;max-width:min(560px,calc(100vh * .5625));height:100%;overflow-y:auto;scroll-snap-type:y mandatory;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;scrollbar-width:none;background:#000}
.feed::-webkit-scrollbar{display:none}
.card{position:relative;height:100%;scroll-snap-align:start;scroll-snap-stop:always;overflow:hidden;background:#000}
.card img.poster{position:absolute;inset:0;z-index:0;width:100%;height:100%;object-fit:cover;background:#000;transition:opacity .25s}
.card video{position:absolute;inset:0;z-index:1;width:100%;height:100%;object-fit:cover;background:#000}
.ov{position:absolute;inset:0;z-index:2;pointer-events:none;background:linear-gradient(180deg,rgba(0,0,0,.26),transparent 16%,transparent 56%,rgba(0,0,0,.74))}
.info{position:absolute;left:14px;right:78px;bottom:60px;z-index:3;display:flex;flex-direction:column;align-items:flex-start;gap:8px;pointer-events:none}
.who{display:flex;align-items:center;gap:8px;pointer-events:auto;max-width:100%}
.wav{width:38px;height:38px;flex:0 0 auto;border:0;border-radius:50%;display:grid;place-items:center;color:#fff;font:800 .9rem/1 inherit;cursor:pointer;box-shadow:0 0 0 1px rgba(255,255,255,.22)}
.who b{font-size:.9rem;font-weight:700;min-width:0;text-shadow:0 1px 3px rgba(0,0,0,.7);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:150px}
.follow{flex:0 0 auto;height:30px;padding:0 16px;border:0;border-radius:6px;background:#fe2c55;color:#fff;font:700 .8rem/1 inherit;cursor:pointer}
.follow.on{background:rgba(255,255,255,.18)}
.desc{margin:0;font-size:.86rem;line-height:1.4;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.75);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.card.open-cap .desc{-webkit-line-clamp:unset;overflow:visible}
.snd{display:flex;align-items:center;gap:6px;pointer-events:auto;max-width:100%;font-size:.8rem;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.75)}
.snd svg{width:14px;height:14px;flex:0 0 auto}
.snd span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:220px}
.card.cc-off .desc,.card.cc-off .snd span{display:none}
.rail{position:absolute;right:10px;bottom:60px;z-index:3;display:flex;flex-direction:column;align-items:center;gap:12px}
.rbtn{display:flex;flex-direction:column;align-items:center;gap:3px;border:0;background:none;padding:0;color:#fff;font:700 .7rem/1 inherit;cursor:pointer;text-shadow:0 1px 3px rgba(0,0,0,.7)}
.rbtn .ic{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.13);transition:background .12s,transform .12s}
.rbtn:hover .ic{background:rgba(255,255,255,.22)}
.rbtn:active .ic{transform:scale(.94)}
.rbtn .ic svg{width:24px;height:24px}
.rbtn.on .ic{color:#fe2c55;background:rgba(254,44,85,.2)}
.rbtn.saved.on .ic{color:#ffd600;background:rgba(255,214,0,.18)}
.rbtn .cnt{min-height:12px}
.rbtn.avb .rav{width:46px;height:46px;border-radius:50%;border:2px solid #fff;display:grid;place-items:center;color:#fff;font:800 .92rem/1 inherit}
.cbar{position:absolute;left:0;right:0;bottom:0;z-index:4;display:flex;align-items:center;gap:4px;padding:6px 8px 7px;background:linear-gradient(0deg,rgba(0,0,0,.62),rgba(0,0,0,0))}
.ibtn{flex:0 0 auto;width:32px;height:32px;border:0;border-radius:50%;background:transparent;color:#fff;display:grid;place-items:center;cursor:pointer;padding:0}
.ibtn:hover{background:rgba(255,255,255,.12)}
.ibtn svg{width:20px;height:20px}
.ibtn.cc{font:800 .68rem/1 inherit}
.ibtn.cc.off{color:rgba(255,255,255,.42)}
.tm{flex:0 0 auto;font:600 .68rem/1 inherit;font-variant-numeric:tabular-nums;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.6)}
.prog{flex:1 1 auto;min-width:36px;height:18px;display:flex;align-items:center;cursor:pointer;touch-action:none}
.ptrack{position:relative;width:100%;height:3px;border-radius:2px;background:rgba(255,255,255,.32)}
.pfill{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:2px;background:#fff}
.pdot{position:absolute;left:0;top:50%;width:10px;height:10px;border-radius:50%;background:#fff;transform:translate(-50%,-50%);opacity:0;transition:opacity .12s}
.prog:hover .pdot{opacity:1}
.steps{flex:0 0 auto;display:flex;flex-direction:column;gap:10px;margin-left:10px;align-self:center}
.step{width:44px;height:44px;border:0;border-radius:50%;background:rgba(255,255,255,.1);color:#fff;display:grid;place-items:center;cursor:pointer}
.step:hover{background:rgba(255,255,255,.2)}
.step svg{width:22px;height:22px}
.empty{position:absolute;left:0;right:0;top:47%;z-index:3;text-align:center;color:rgba(255,255,255,.72);font-size:.86rem;padding:0 24px;pointer-events:none}
.toast{position:fixed;left:50%;bottom:84px;z-index:20;transform:translateX(-50%) translateY(8px);max-width:82%;padding:10px 14px;border-radius:8px;background:rgba(22,24,35,.94);border:1px solid rgba(255,255,255,.12);color:#fff;font-size:.8rem;line-height:1.35;text-align:center;opacity:0;pointer-events:none;transition:opacity .18s,transform .18s}
.toast.on{opacity:1;transform:translateX(-50%) translateY(0)}
.view{position:fixed;inset:0;z-index:12;display:none;flex-direction:column;background:#0b0b0f;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:30px}
.view.on{display:flex}
.vhead{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top,0px)) 12px 10px;background:#0b0b0f;border-bottom:1px solid rgba(255,255,255,.1)}
.vhead button{appearance:none;border:0;background:transparent;color:#fff;font-size:1.25rem;cursor:pointer;padding:2px 6px}
.vhead strong{font-size:1rem}
.vbody{padding:14px 14px 30px;max-width:640px;width:100%;margin:0 auto}
.pcard{display:flex;align-items:center;gap:12px;margin-bottom:14px}
.pav{width:76px;height:76px;border-radius:50%;display:grid;place-items:center;font:800 1.6rem/1 inherit;background:linear-gradient(135deg,#fe2c55,#25f4ee);color:#fff}
.pcard b{display:block;font-size:1.05rem}
.pcard span{font-size:.8rem;color:rgba(255,255,255,.65)}
.pbtn{appearance:none;border:0;border-radius:9px;padding:10px 14px;background:#fe2c55;color:#fff;font:800 .8rem/1 inherit;cursor:pointer;margin:0 8px 8px 0}
.pbtn.ghost{background:rgba(255,255,255,.14)}
.field{width:100%;height:44px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:#fff;padding:0 12px;font:500 .92rem/1 inherit;margin:6px 0 10px;outline:none}
.shead{font-size:.9rem;font-weight:800;margin:18px 0 8px}
.sgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px}
.gitem{position:relative;border:0;background:#111;padding:0;cursor:pointer;display:block;overflow:hidden;border-radius:4px}
.gitem img{display:block;width:100%;aspect-ratio:9/14;object-fit:cover;background:#1a1a1a}
.gitem span{position:absolute;left:6px;bottom:5px;font:700 .68rem/1 inherit;text-shadow:0 1px 3px #000}
.chips{display:flex;gap:10px;overflow-x:auto;padding:2px 0 10px;scrollbar-width:none}
.chips::-webkit-scrollbar{display:none}
.cr{appearance:none;border:0;background:transparent;color:#fff;display:flex;flex-direction:column;align-items:center;gap:4px;flex:0 0 auto;width:66px;cursor:pointer;padding:0}
.cav{width:50px;height:50px;border-radius:50%;display:grid;place-items:center;font:800 1rem/1 inherit;color:#fff}
.cnm{font-size:.66rem;font-weight:700;max-width:64px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.note{font-size:.76rem;color:rgba(255,255,255,.65);margin:8px 0;line-height:1.45}
.qrw{display:flex;flex-direction:column;align-items:center;gap:8px;margin:2px 0 12px}
.qrbox{width:216px;height:216px;border-radius:16px;background:#fff;padding:10px;display:grid;place-items:center;box-shadow:0 4px 18px rgba(0,0,0,.35)}
.qrbox img{width:100%;height:100%;display:block;image-rendering:pixelated}
.top,.bottom{display:none}
@media (max-width:900px){
.side{display:none}
.stage{margin-left:0}
.feed{max-width:none}
.steps{display:none}
.top{display:flex;position:absolute;left:0;right:0;top:0;z-index:8;align-items:center;justify-content:space-between;gap:8px;padding:calc(8px + env(safe-area-inset-top,0px)) 12px 8px;background:linear-gradient(180deg,rgba(0,0,0,.62),transparent)}
.lg{appearance:none;border:1px solid rgba(255,255,255,.32);background:rgba(0,0,0,.3);color:#fff;border-radius:9px;padding:6px 10px;font:700 .72rem/1 inherit;cursor:pointer}
.ftabs{display:flex;gap:14px;align-items:center}
.ftabs button{appearance:none;border:0;background:transparent;color:rgba(255,255,255,.62);font:800 .95rem/1 inherit;padding:6px 2px;cursor:pointer;position:relative}
.ftabs button.on{color:#fff}
.ftabs button.on:after{content:"";position:absolute;left:26%;right:26%;bottom:0;height:2px;border-radius:2px;background:#fff}
.sbtn{appearance:none;border:0;background:transparent;color:#fff;cursor:pointer;padding:4px 6px}
.sbtn svg{width:22px;height:22px}
.bottom{display:flex;position:absolute;left:0;right:0;bottom:0;z-index:9;align-items:center;justify-content:space-around;height:calc(54px + env(safe-area-inset-bottom,0px));padding-bottom:env(safe-area-inset-bottom,0px);background:rgba(0,0,0,.86);border-top:1px solid rgba(255,255,255,.1)}
.bottom button{appearance:none;border:0;background:transparent;color:rgba(255,255,255,.62);font:700 .64rem/1.1 inherit;display:flex;flex-direction:column;align-items:center;gap:3px;cursor:pointer}
.bottom button.on{color:#fff}
.bottom svg{width:22px;height:22px}
.cbar{bottom:calc(54px + env(safe-area-inset-bottom,0px))}
.info,.rail{bottom:calc(104px + env(safe-area-inset-bottom,0px))}
.view{padding-bottom:calc(66px + env(safe-area-inset-bottom,0px))}
}
`;
    const js = `
(function(){
function send(o){try{parent.postMessage(Object.assign({source:"xies-tiktok"},o),"*");}catch(e){}}
function go(u){send({type:"navigate",url:u});}
var feedEl=document.getElementById("feed"),emptyEl=document.getElementById("empty"),viewEl=document.getElementById("view"),toastEl=document.getElementById("toast");
window.xiesFeedTag=__SEQ__;
var items=[],extra=[],filterTab="foryou",creatorHandle="",searchText="",io=null,toastT=null,xiesSrv=__SRV__,hubSrvList=__SRVL__,ccCache={},ccBusy={};
var I={
play:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg>',
pause:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.4" y="5" width="3.8" height="14" rx="1.2"/><rect x="13.8" y="5" width="3.8" height="14" rx="1.2"/></svg>',
heart:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 20.7s-7.7-4.8-7.7-10.5A4.5 4.5 0 0 1 12 7.4a4.5 4.5 0 0 1 7.7 2.8c0 5.7-7.7 10.5-7.7 10.5z"/></svg>',
comment:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 4.4H4a1.6 1.6 0 0 0-1.6 1.6v9.2A1.6 1.6 0 0 0 4 16.8h4.6L12 21l3.4-4.2H20a1.6 1.6 0 0 0 1.6-1.6V6A1.6 1.6 0 0 0 20 4.4z"/></svg>',
book:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3.4h12a1 1 0 0 1 1 1V21l-7-4.4L5 21V4.4a1 1 0 0 1 1-1z"/></svg>',
share:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.2 19.4c.9-4.4 4.2-6.6 9.2-6.6V17l8.4-7L12.4 3v4.4C7 7.4 3.6 11.2 3.2 19.4z"/></svg>',
note:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 18.4a2.7 2.7 0 1 1-2-2.6V5.6l11-2.4v10.4a2.7 2.7 0 1 1-2-2.6V6.6L9 8.2z"/></svg>',
vol:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 9.6h3.2L12 5.7v12.6L7.2 14.4H4z"/><path d="M14.8 9a4.3 4.3 0 0 1 0 6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M17.4 6.4a7.8 7.8 0 0 1 0 11.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
mute:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 9.6h3.2L12 5.7v12.6L7.2 14.4H4z"/><path d="m15.4 9.6 5.2 4.8m0-4.8-5.2 4.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
full:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.6 9V4.6H9"/><path d="M19.4 9V4.6H15"/><path d="M4.6 15v4.4H9"/><path d="M19.4 15v4.4H15"/></svg>'
};
function toast(msg){if(!toastEl)return;toastEl.textContent=msg;toastEl.classList.add("on");if(toastT)clearTimeout(toastT);toastT=setTimeout(function(){toastEl.classList.remove("on");},2400);}
function acc(){try{var a=JSON.parse(localStorage.getItem("xies_tt_account")||"null");if(a&&typeof a==="object")return {name:String(a.name||"You"),user:String(a.user||"you"),logged:!!a.logged,likes:Array.isArray(a.likes)?a.likes:[],following:Array.isArray(a.following)?a.following:[],history:Array.isArray(a.history)?a.history:[],saved:Array.isArray(a.saved)?a.saved:[]};}catch(e){}return {name:"You",user:"you",logged:false,likes:[],following:[],history:[],saved:[]};}
function saveAcc(a){try{localStorage.setItem("xies_tt_account",JSON.stringify(a));}catch(e){}}
function liked(a,id){return a.likes.some(function(v){return v.id===id;});}
function savedIt(a,id){return (a.saved||[]).some(function(v){return v.id===id;});}
function following(a,who){return a.following.indexOf(who)>=0;}
function hueFor(n){var h=0,s=String(n||"");for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))%360;return "hsl("+h+",65%,45%)";}
function snap(it){return {id:it.id,cover:it.cover||"",coverRaw:it.coverRaw||it.cover||"",coverList:it.coverList||[],play:it.play||"",playRaw:it.playRaw||it.play||"",playList:it.playList||[],author:it.author,desc:it.desc||"",views:it.views||"",likes:it.likes||"",comments:it.comments||"",saves:it.saves||"",shares:it.shares||""};}
function toggleLike(it){var a=acc();if(liked(a,it.id))a.likes=a.likes.filter(function(v){return v.id!==it.id;});else{a.likes.unshift(snap(it));a.likes=a.likes.slice(0,60);}saveAcc(a);updateHearts();}
function toggleSave(it){var a=acc();if(savedIt(a,it.id))a.saved=a.saved.filter(function(v){return v.id!==it.id;});else{a.saved.unshift(snap(it));a.saved=a.saved.slice(0,60);}saveAcc(a);updateHearts();}
function toggleFollow(who){var a=acc();if(following(a,who))a.following=a.following.filter(function(v){return v!==who;});else a.following.unshift(who);saveAcc(a);if(following(acc(),who)){loadCreator(who,function(list){if(list&&list.length)appendExtra(list);});}if(filterTab==="following"){renderFeed();ensureFollowed();}else{updateHearts();}toast(following(acc(),who)?("Following @"+who+" - their videos join your feed"):("Unfollowed @"+who));}
function handleFrom(raw){
var v=String(raw||"").trim();
if(!v)return "";
var i=v.indexOf("tiktok.com/");
if(i>=0){var at=v.indexOf("@",i);if(at<0)return "";v=v.slice(at+1);var cut=v.indexOf("/");if(cut<0)cut=v.indexOf("?");if(cut>=0)v=v.slice(0,cut);}
v=v.replace(/^@/,"").trim();
if(v.indexOf(" ")<0&&/^[A-Za-z0-9._]{2,30}$/.test(v))return v;
return "";
}
function embedState(html){
var i=html.indexOf("__FRONTITY_CONNECT_STATE__");
if(i<0)return null;
var s=html.indexOf(">",i);if(s<0)return null;
var e=html.indexOf("<",s);if(e<0)return null;
var data=null;
try{data=JSON.parse(html.slice(s+1,e));}catch(err){return null;}
var found=null;
(function walk(o,d){if(found||!o||typeof o!=="object"||d>7)return;if(Object.prototype.toString.call(o.videoList)==="[object Array]"){found=o;return;}for(var k in o){if(Object.prototype.hasOwnProperty.call(o,k))walk(o[k],d+1);if(found)return;}})(data,0);
return found;
}
function creatorVideos(st,handle){
var list=[];
if(!st)return list;
var author=handle;
try{if(st.userInfo&&st.userInfo.uniqueId)author=String(st.userInfo.uniqueId);}catch(e){}
(st.videoList||[]).forEach(function(v){
if(!v||!v.id)return;
var cr=String(v.coverUrl||v.originCoverUrl||v.dynamicCoverUrl||"");
var ok=cr.indexOf("http")===0?cr:"";
var pr=String(v.playAddr||"");
if(pr.indexOf("http")!==0)pr="";
var pl=[];if(pr){for(var si=0;si<hubSrvList.length;si++){var su=hubSrvList[si]+"/fetch?url="+encodeURIComponent(pr);if(pl.indexOf(su)<0)pl.push(su);}if(pl.indexOf(pr)<0)pl.push(pr);}
var play=pl[0]||"";
var cover=ok?(xiesSrv?(xiesSrv+"/fetch?url="+encodeURIComponent(ok)):ok):"";
list.push({id:String(v.id),cover:cover,coverRaw:ok,play:play,playList:pl,playRaw:pr,author:author,desc:String(v.desc||"").trim().slice(0,120),views:fmtN(v.playCount),likes:"",comments:"",saves:"",shares:""});
});
return list;
}
function allItems(){return items.concat(extra);}
function addExtra(list){
var have={};allItems().forEach(function(v){have[v.id]=1;});
var fresh=[];
(list||[]).forEach(function(it){if(it&&it.id&&!have[it.id]){have[it.id]=1;extra.push(it);fresh.push(it);}});
return fresh;
}
function appendExtra(list){
var fresh=addExtra(list);
if(!fresh.length){if(filterTab==="creator"&&!visibleList().length)renderFeed();return;}
if(filterTab==="creator"){
if(fresh.some(function(f){return String(f.author).toLowerCase()===String(creatorHandle).toLowerCase();}))renderFeed();
return;
}
var shown={};Array.prototype.forEach.call(feedEl.querySelectorAll(".card"),function(c){shown[c.getAttribute("data-id")]=1;});
var ids={};fresh.forEach(function(f){ids[f.id]=1;});
var added=0;
visibleList().forEach(function(it){if(!shown[it.id]&&ids[it.id]){feedEl.appendChild(makeCard(it));added++;}});
if(added){emptyEl.style.display="none";if(io)Array.prototype.forEach.call(feedEl.querySelectorAll(".card"),function(c){io.observe(c);});}
else if(!feedEl.querySelector(".card"))renderFeed();
}
function loadCreator(handle,then){
handle=String(handle||"").replace(/^@/,"").trim();
if(!handle){if(then)then([]);return;}
var key=handle.toLowerCase();
if(ccCache[key]!==undefined){if(then)then(ccCache[key]);return;}
if(ccBusy[key])return;
ccBusy[key]=1;
if(!xiesSrv){ccBusy[key]=0;ccCache[key]=[];if(then)then([]);return;}
fetch(xiesSrv+"/fetch?url="+encodeURIComponent("https://www.tiktok.com/embed/@"+encodeURIComponent(handle)))
.then(function(r){return r.ok?r.text():Promise.reject(new Error("bad"));})
.then(function(t){
ccBusy[key]=0;
var st=embedState(t);
var list=st?creatorVideos(st,handle):[];
ccCache[key]=list;
if(then)then(list);
})
.catch(function(){ccBusy[key]=0;ccCache[key]=[];if(then)then([]);});
}
function ensureFollowed(){
var a=acc();
a.following.forEach(function(u){
var k=String(u||"").replace(/^@/,"").toLowerCase();
if(k&&ccCache[k]===undefined&&!ccBusy[k])loadCreator(u,function(list){if(list&&list.length)appendExtra(list);});
});
}
function watchCreator(handle){
handle=String(handle||"").replace(/^@/,"").trim();
if(!handle)return;
filterTab="creator";creatorHandle=handle;searchText="";
Array.prototype.forEach.call(sides,function(x){var a=x.getAttribute("data-act");if(a==="foryou"||a==="following")x.classList.remove("on");});
Array.prototype.forEach.call(qtabs,function(x){x.classList.remove("on");});
Array.prototype.forEach.call(tabsBtns,function(x){x.classList.toggle("on",x.getAttribute("data-tab")==="home");});
closeView();renderFeed();feedEl.scrollTop=0;
loadCreator(handle,function(list){
if(filterTab==="creator"&&String(creatorHandle).toLowerCase()===handle.toLowerCase()){
if(list.length)addExtra(list);
renderFeed();
if(list.length)toast("Videos from @"+handle+" - tap For You to go back");
else toast("Could not load @"+handle+" right now. Open profile opens their TikTok page.");
}
});
}
function addHistory(it){var a=acc();a.history=[{id:it.id,author:it.author,desc:it.desc,coverRaw:it.coverRaw||it.cover||""}].concat(a.history.filter(function(v){return v.id!==it.id;})).slice(0,40);saveAcc(a);}
function updateHearts(){
var a=acc();
Array.prototype.forEach.call(feedEl.querySelectorAll(".rbtn.like"),function(b){var on=liked(a,b.getAttribute("data-id"));b.classList.toggle("on",on);b.setAttribute("aria-label",on?"Unlike":"Like");});
Array.prototype.forEach.call(feedEl.querySelectorAll(".rbtn.saved"),function(b){var on=savedIt(a,b.getAttribute("data-id"));b.classList.toggle("on",on);b.setAttribute("aria-label",on?"Remove from saved":"Save");});
Array.prototype.forEach.call(feedEl.querySelectorAll(".follow"),function(b){var u=b.getAttribute("data-author");var f=following(a,u);b.classList.toggle("on",f);b.textContent=f?"Following":"Follow";});
}
function visibleList(){
var a=acc();
var src=(filterTab==="foryou")?items.concat(extra.filter(function(it){return following(a,it.author);})):allItems();
return src.filter(function(it){
if(filterTab==="following"&&!following(a,it.author))return false;
if(filterTab==="creator"&&String(it.author).toLowerCase()!==String(creatorHandle).toLowerCase())return false;
if(searchText){var q=searchText.toLowerCase();if((it.desc+" @"+it.author).toLowerCase().indexOf(q)<0)return false;}
return true;
});
}
function fmt(s){s=Math.floor(Number(s)||0);var m=Math.floor(s/60),r=s%60;return m+":"+(r<10?"0":"")+r;}
function fallbackCopy(u){try{var ta=document.createElement("textarea");ta.value=u;ta.setAttribute("readonly","");ta.style.position="fixed";ta.style.left="-999px";document.body.appendChild(ta);ta.select();document.execCommand("copy");document.body.removeChild(ta);toast("Link copied");}catch(e){toast(u);}}
function copyText(u){try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(u).then(function(){toast("Link copied");},function(){fallbackCopy(u);});return;}}catch(e){}fallbackCopy(u);}
function fmtN(n){n=Number(n)||0;if(n<=0)return "";if(n>=1e9)return (n/1e9).toFixed(1).replace(".0","")+"B";if(n>=1e6)return (n/1e6).toFixed(1).replace(".0","")+"M";if(n>=1e3)return (n/1e3).toFixed(1).replace(".0","")+"K";return String(n);}
function setCount(card,sel,txt){var e=card.querySelector(sel);if(e)e.textContent=txt||"";}
function grabStats(it,card){
if(!xiesSrv||it._sBusy||it._sStat)return;
it._sBusy=true;
var url="https://www.tiktok.com/@"+it.author+"/video/"+it.id;
var ctrl=null,tm=null;
try{ctrl=new AbortController();tm=setTimeout(function(){try{ctrl.abort();}catch(e){}},9000);}catch(e){}
fetch(xiesSrv+"/fetch?url="+encodeURIComponent(url),ctrl?{signal:ctrl.signal}:undefined)
.then(function(r){return r.ok?r.text():Promise.reject(new Error("bad"));})
.then(function(t){
if(tm)clearTimeout(tm);
it._sBusy=false;
var i=t.indexOf('"statsV2":{');
if(i<0)i=t.indexOf('"stats":{');
if(i<0){it._sStat=-1;return;}
var st=t.indexOf("{",i),en=t.indexOf("}",st);
if(st<0||en<0){it._sStat=-1;return;}
var s=null;
try{s=JSON.parse(t.slice(st,en+1));}catch(e){s=null;}
if(!s){it._sStat=-1;return;}
it._sStat=1;
var like=fmtN(s.diggCount),cmt=fmtN(s.commentCount),sav=fmtN(s.collectCount),shr=fmtN(s.shareCount);
if(like)it.likes=like;
if(cmt)it.comments=cmt;
if(sav)it.saves=sav;
if(shr)it.shares=shr;
setCount(card,".rbtn.like .cnt",it.likes);
setCount(card,".rbtn.cmt .cnt",it.comments);
setCount(card,".rbtn.saved .cnt",it.saves);
setCount(card,".rbtn.share .cnt",it.shares);
})
.catch(function(){if(tm)clearTimeout(tm);it._sBusy=false;});
}
function makeCard(it){
var a=acc();
var card=document.createElement("div");card.className="card";card.setAttribute("data-id",it.id);
var poster=document.createElement("img");poster.className="poster";poster.alt="";poster.referrerPolicy="no-referrer";if(it.cover||it.coverRaw)poster.src=it.cover||it.coverRaw;if(it.cover&&it.coverRaw)poster.onerror=function(){poster.onerror=null;poster.src=it.coverRaw;};card.appendChild(poster);
var v=document.createElement("video");v.playsInline=true;v.setAttribute("playsinline","");v.loop=true;v.preload="metadata";v.setAttribute("poster",it.cover||it.coverRaw||"");v.referrerPolicy="no-referrer";var src=it.play||it.playRaw||"";
v.addEventListener("playing",function(){poster.style.opacity="0";});
v.addEventListener("loadeddata",function(){poster.style.opacity="0";});
v.onerror=function(){var L=it.playList||[];var nx="";for(var i=0;i<L.length;i++){if(L[i]===v.src&&i+1<L.length){nx=L[i+1];break;}}if(!nx&&it.playRaw&&v.src!==it.playRaw)nx=it.playRaw;if(nx){v.src=nx;var p=v.play();if(p&&p.catch)p.catch(function(){});}else{var sb=card.querySelector(".snd span");if(sb)sb.textContent="Video is not available";}};
card.appendChild(v);
card._arm=function(){if(!src||v.getAttribute("data-armed"))return;v.setAttribute("data-armed","1");v.preload="auto";v.src=src;};
var ov=document.createElement("div");ov.className="ov";card.appendChild(ov);
var info=document.createElement("div");info.className="info";
var who=document.createElement("div");who.className="who";
var wav=document.createElement("button");wav.type="button";wav.className="wav";wav.style.background=it.author===a.user?"#fe2c55":hueFor(it.author);wav.textContent=String(it.author||"t").charAt(0).toUpperCase();wav.setAttribute("aria-label","Open @"+it.author);wav.addEventListener("click",function(e){e.stopPropagation();go("https://www.tiktok.com/@"+it.author);});who.appendChild(wav);
var ub=document.createElement("b");ub.textContent="@"+it.author;who.appendChild(ub);
var fb=document.createElement("button");fb.type="button";fb.className="follow"+(following(a,it.author)?" on":"");fb.setAttribute("data-author",it.author);fb.textContent=following(a,it.author)?"Following":"Follow";fb.addEventListener("click",function(e){e.stopPropagation();toggleFollow(it.author);});who.appendChild(fb);
info.appendChild(who);
var p=document.createElement("p");p.className="desc";p.textContent=it.desc||"TikTok video";info.appendChild(p);
var snd=document.createElement("div");snd.className="snd";snd.innerHTML=I.note;var st=document.createElement("span");st.textContent="Original sound - @"+it.author;snd.appendChild(st);info.appendChild(snd);
card.appendChild(info);
var rail=document.createElement("div");rail.className="rail";
var av=document.createElement("button");av.type="button";av.className="rbtn avb";av.setAttribute("aria-label","Creator @"+it.author);var avc=document.createElement("span");avc.className="rav";avc.style.background=it.author===a.user?"#fe2c55":hueFor(it.author);avc.textContent=String(it.author||"t").charAt(0).toUpperCase();av.appendChild(avc);av.addEventListener("click",function(e){e.stopPropagation();go("https://www.tiktok.com/@"+it.author);});rail.appendChild(av);
function rbtn(cls,ico,txt,on,label,fn){var bt=document.createElement("button");bt.type="button";bt.className="rbtn "+cls+(on?" on":"");var ic=document.createElement("span");ic.className="ic";ic.innerHTML=ico;bt.appendChild(ic);var tt=document.createElement("span");tt.className="cnt";tt.textContent=txt||"";bt.appendChild(tt);bt.setAttribute("aria-label",label);bt.addEventListener("click",function(e){e.stopPropagation();fn();});rail.appendChild(bt);return bt;}
var likeBtn=rbtn("like",I.heart,it.likes||"",liked(a,it.id),liked(a,it.id)?"Unlike":"Like",function(){toggleLike(it);});likeBtn.setAttribute("data-id",it.id);
rbtn("cmt",I.comment,it.comments||"",false,"Caption",function(){card.classList.toggle("open-cap");});
var saveBtn=rbtn("saved",I.book,it.saves||"",savedIt(a,it.id),savedIt(a,it.id)?"Remove from saved":"Save",function(){toggleSave(it);});saveBtn.setAttribute("data-id",it.id);
rbtn("share",I.share,it.shares||"",false,"Share",function(){copyText(it.url||("https://www.tiktok.com/@"+it.author+"/video/"+it.id));});
card.appendChild(rail);
var cbar=document.createElement("div");cbar.className="cbar";
var pb=document.createElement("button");pb.type="button";pb.className="ibtn play";pb.setAttribute("aria-label","Play");pb.innerHTML=I.play;
pb.addEventListener("click",function(e){e.stopPropagation();try{if(v.paused){v.muted=false;var pr=v.play();if(pr&&pr.catch)pr.catch(function(){});}else v.pause();}catch(err){}});
cbar.appendChild(pb);
var tm=document.createElement("span");tm.className="tm";tm.textContent="0:00 / 0:00";cbar.appendChild(tm);
var prog=document.createElement("div");prog.className="prog";prog.setAttribute("aria-label","Seek");
var track=document.createElement("div");track.className="ptrack";var fill=document.createElement("div");fill.className="pfill";var dot=document.createElement("div");dot.className="pdot";track.appendChild(fill);track.appendChild(dot);prog.appendChild(track);cbar.appendChild(prog);
var vol=document.createElement("button");vol.type="button";vol.className="ibtn vol";vol.setAttribute("aria-label","Mute");vol.innerHTML=I.vol;vol.addEventListener("click",function(e){e.stopPropagation();v.muted=!v.muted;});cbar.appendChild(vol);
var cc=document.createElement("button");cc.type="button";cc.className="ibtn cc";cc.textContent="CC";cc.setAttribute("aria-label","Captions");cc.addEventListener("click",function(e){e.stopPropagation();card.classList.toggle("cc-off");cc.classList.toggle("off",card.classList.contains("cc-off"));});cbar.appendChild(cc);
var fsb=document.createElement("button");fsb.type="button";fsb.className="ibtn fs";fsb.setAttribute("aria-label","Full screen");fsb.innerHTML=I.full;
fsb.addEventListener("click",function(e){e.stopPropagation();try{if(document.fullscreenElement){document.exitFullscreen();}else if(document.documentElement.requestFullscreen){document.documentElement.requestFullscreen();}else if(v.webkitEnterFullscreen){v.webkitEnterFullscreen();}}catch(err){}});
cbar.appendChild(fsb);
card.appendChild(cbar);
function drawBar(){var d=Number(v.duration);if(isFinite(d)&&d>0){var x=Math.max(0,Math.min(1,v.currentTime/d));fill.style.width=(x*100)+"%";dot.style.left=(x*100)+"%";}tm.textContent=fmt(v.currentTime)+" / "+fmt(d);}
v.addEventListener("timeupdate",drawBar);
v.addEventListener("loadedmetadata",drawBar);
v.addEventListener("durationchange",drawBar);
v.addEventListener("play",function(){pb.innerHTML=I.pause;pb.setAttribute("aria-label","Pause");});
v.addEventListener("pause",function(){pb.innerHTML=I.play;pb.setAttribute("aria-label","Play");});
v.addEventListener("volumechange",function(){vol.innerHTML=(v.muted||v.volume===0)?I.mute:I.vol;vol.setAttribute("aria-label",v.muted?"Unmute":"Mute");});
function seekTo(e){var d=Number(v.duration);if(!(isFinite(d)&&d>0))return;var r=track.getBoundingClientRect();var x=(e.clientX-r.left)/Math.max(1,r.width);x=Math.max(0,Math.min(1,x));v.currentTime=x*d;drawBar();}
var drag=false;
prog.addEventListener("pointerdown",function(e){e.stopPropagation();drag=true;try{prog.setPointerCapture(e.pointerId);}catch(err){}seekTo(e);});
prog.addEventListener("pointermove",function(e){if(drag)seekTo(e);});
prog.addEventListener("pointerup",function(){drag=false;});
prog.addEventListener("pointercancel",function(){drag=false;});
v.addEventListener("click",function(){try{if(v.paused){v.muted=false;var pr=v.play();if(pr&&pr.catch)pr.catch(function(){});}else v.pause();}catch(e){}});
card.addEventListener("dblclick",function(e){var t=e.target;if(t&&t.closest&&t.closest(".rail,.info,.cbar"))return;toggleLike(it);});
return card;
}
function observeCards(){
if(io){io.disconnect();io=null;}
if(!("IntersectionObserver" in window))return;
io=new IntersectionObserver(function(es){
es.forEach(function(en){
var card=en.target;var v=card.querySelector("video");if(!v)return;
if(en.isIntersecting&&en.intersectionRatio>0.55){
if(card._played)return;card._played=true;
var wasArmed=v.getAttribute("data-armed")==="1";
if(card._arm)card._arm();
var allC=feedEl.querySelectorAll(".card");for(var ci=0;ci<allC.length;ci++)if(allC[ci]===card){if(allC[ci+1]&&allC[ci+1]._arm)allC[ci+1]._arm();break;}
var id=card.getAttribute("data-id");var act=null;var allI=allItems();for(var k=0;k<allI.length;k++)if(allI[k].id===id){act=allI[k];break;}
if(act){addHistory(act);if(!card._statsOn){card._statsOn=1;grabStats(act,card);}}
var started=false;
var goPlay=function(){if(started)return;started=true;try{v.muted=false;}catch(e){}var pr=v.play();if(pr&&pr.catch)pr.catch(function(){try{v.muted=true;var p2=v.play();if(p2&&p2.catch)p2.catch(function(){});var sb=card.querySelector(".snd span");if(sb)sb.textContent="Tap for sound";}catch(e){}});};
if(!wasArmed){var fired=false;var once=function(){if(fired)return;fired=true;goPlay();};try{v.addEventListener("loadstart",once,{once:true});}catch(e){}setTimeout(once,250);}else{goPlay();}
}else if(!en.isIntersecting&&card._played){card._played=false;try{v.pause();}catch(e){}}
});
},{threshold:[0,0.55]});
Array.prototype.forEach.call(feedEl.querySelectorAll(".card"),function(c){io.observe(c);});
}
function renderFeed(){
var list=visibleList();
if(io){io.disconnect();io=null;}
feedEl.innerHTML="";
emptyEl.style.display=list.length?"none":"block";
if(!list.length){var a=acc();if(filterTab==="creator")emptyEl.textContent="Loading @"+creatorHandle+" videos...";else if(filterTab==="following")emptyEl.textContent=a.following.length?"Loading videos from the creators you follow...":"You are not following anyone yet. Search any @username and tap Follow @user, or tap Follow on a video.";else emptyEl.textContent="No videos to show yet. Scroll or search any @username.";if(filterTab==="following"&&a.following.length)ensureFollowed();return;}
list.forEach(function(it){feedEl.appendChild(makeCard(it));});
observeCards();
if(!io&&feedEl.firstChild&&feedEl.firstChild._arm)feedEl.firstChild._arm();
if(filterTab==="following"||filterTab==="foryou")ensureFollowed();
}
window.xiesFeed=function(list,append){
if(!Array.isArray(list))return;
if(append){
var have={};allItems().forEach(function(v){have[v.id]=1;});
var fresh=list.filter(function(v){return v&&v.id&&!have[v.id];});
if(!fresh.length)return;
items=items.concat(fresh);
var shown={};Array.prototype.forEach.call(feedEl.querySelectorAll(".card"),function(c){shown[c.getAttribute("data-id")]=1;});
visibleList().forEach(function(it){if(!shown[it.id])feedEl.appendChild(makeCard(it));});
observeCards();
}else{items=list;renderFeed();ensureFollowed();}
};
window.xiesFeedFail=function(){if(!items.length){emptyEl.style.display="block";emptyEl.textContent="TikTok is busy right now. Reload to try again.";}};
feedEl.addEventListener("scroll",function(){if(feedEl.scrollTop+feedEl.clientHeight>feedEl.scrollHeight-260)send({type:"more"});},{passive:true});
function stepBy(d){var cards=feedEl.querySelectorAll(".card");if(!cards.length)return;var h=feedEl.clientHeight||1;var idx=Math.round(feedEl.scrollTop/h)+d;if(idx<0)idx=0;if(idx>cards.length-1)idx=cards.length-1;feedEl.scrollTo({top:idx*h,behavior:"smooth"});}
document.addEventListener("keydown",function(e){var ae=document.activeElement;if(ae&&(ae.tagName==="INPUT"||ae.tagName==="TEXTAREA"))return;if(e.key==="Escape"&&viewEl.classList.contains("on")){e.preventDefault();closeView();return;}if(viewEl.classList.contains("on"))return;var dy=0;if(e.key==="ArrowDown"||e.key==="PageDown")dy=innerHeight*0.85;else if(e.key==="ArrowUp"||e.key==="PageUp")dy=-innerHeight*0.85;else if(e.key===" ")dy=e.shiftKey?-innerHeight*0.85:innerHeight*0.85;if(dy){e.preventDefault();feedEl.scrollBy({top:dy,behavior:"smooth"});}});
function closeView(){viewEl.classList.remove("on");viewEl.innerHTML="";}
var sides=document.querySelectorAll(".nv"),qtabs=document.querySelectorAll(".ft"),tabsBtns=document.querySelectorAll(".bottom button");
function setFilter(tab){
filterTab=tab;creatorHandle="";searchText="";
Array.prototype.forEach.call(sides,function(x){var a=x.getAttribute("data-act");if(a==="foryou"||a==="following")x.classList.toggle("on",a===tab);});
Array.prototype.forEach.call(qtabs,function(x){x.classList.toggle("on",x.getAttribute("data-f")===tab);});
Array.prototype.forEach.call(tabsBtns,function(x){x.classList.toggle("on",x.getAttribute("data-tab")==="home");});
closeView();renderFeed();feedEl.scrollTop=0;
if(tab==="following"||tab==="foryou")ensureFollowed();
}
Array.prototype.forEach.call(document.querySelectorAll(".nv,.coins,.getapp"),function(b){
b.addEventListener("click",function(){
var act=b.getAttribute("data-act");
if(act==="foryou"||act==="following")setFilter(act);
else if(act==="search")showSearch();
else if(act==="profile")showProfile();
else toast((b.getAttribute("data-name")||"That")+" opens on TikTok \\u2014 For You works here now");
});
});
document.getElementById("logo").addEventListener("click",function(){setFilter("foryou");});
Array.prototype.forEach.call(qtabs,function(t){t.addEventListener("click",function(){setFilter(t.getAttribute("data-f"));});});
Array.prototype.forEach.call(tabsBtns,function(b){
b.addEventListener("click",function(){
var tab=b.getAttribute("data-tab");
if(tab==="search"){Array.prototype.forEach.call(tabsBtns,function(x){x.classList.toggle("on",x===b);});showSearch();}
else if(tab==="profile"){Array.prototype.forEach.call(tabsBtns,function(x){x.classList.toggle("on",x===b);});showProfile();}
else setFilter("foryou");
});
});
document.getElementById("stepUp").addEventListener("click",function(){stepBy(-1);});
document.getElementById("stepDn").addEventListener("click",function(){stepBy(1);});
function updateLoginBtn(){var a=acc();var b=document.getElementById("login");if(b)b.textContent=a.logged?("@"+a.user):"Log in";}
document.getElementById("login").addEventListener("click",function(){var a=acc();if(a.logged)showProfile();else showLogin();});
document.getElementById("sbtn").addEventListener("click",showSearch);
function showLogin(){
viewEl.classList.add("on");viewEl.innerHTML="";
var a=acc();
var h=document.createElement("div");h.className="vhead";
var x=document.createElement("button");x.type="button";x.textContent="\\u00d7";x.setAttribute("aria-label","Close");x.addEventListener("click",closeView);
var st=document.createElement("strong");st.textContent="TikTok username";
h.appendChild(x);h.appendChild(st);viewEl.appendChild(h);
var body=document.createElement("div");body.className="vbody";
var qw=document.createElement("div");qw.className="qrw";
try{
if(typeof qrcode==="function"){var qr=qrcode(0,"M");qr.addData("https://www.tiktok.com/login","Byte");qr.make();var qb=document.createElement("div");qb.className="qrbox";qb.innerHTML=qr.createImgTag(6,10,"TikTok log in QR code");qw.appendChild(qb);}
}catch(e){}
var qc=document.createElement("p");qc.className="note";qc.style.textAlign="center";qc.style.margin="0";qc.textContent="Scan this with your phone camera or the TikTok app to open TikTok's log in and sign in. Then come back here and save your @username.";qw.appendChild(qc);body.appendChild(qw);
var rl=document.createElement("button");rl.type="button";rl.className="pbtn";rl.style.width="100%";rl.style.margin="0 0 6px";rl.textContent="Log in to TikTok";rl.addEventListener("click",function(){go("https://www.tiktok.com/login");});body.appendChild(rl);
var rn=document.createElement("p");rn.className="note";rn.style.textAlign="center";rn.textContent="Or open TikTok's log in page right here in Xies.";body.appendChild(rn);
var sh1=document.createElement("div");sh1.className="shead";sh1.textContent="Or just save your username on this device";body.appendChild(sh1);
var note=document.createElement("p");note.className="note";note.style.textAlign="center";note.textContent="Type your TikTok username to like, follow and keep your place in For You.";body.appendChild(note);
var un=document.createElement("input");un.className="field";un.placeholder="@username";un.value=(a.user&&a.user!=="you")?("@"+a.user):"";un.autocomplete="off";un.autocapitalize="off";body.appendChild(un);
var lg=document.createElement("button");lg.type="button";lg.className="pbtn";lg.style.width="100%";lg.style.margin="4px 0 10px";lg.textContent="Save username";body.appendChild(lg);
var nt=document.createElement("p");nt.className="note";nt.style.textAlign="center";nt.textContent="No password needed: your username stays on this device and nothing is sent anywhere.";body.appendChild(nt);
function doLogin(){var v=un.value.trim().replace(/^@/,"");if(!v){un.focus();return;}var n=acc();n.user=v.slice(0,30);n.name=(v.indexOf("@")>0?v.split("@")[0]:v).slice(0,30);n.logged=1;saveAcc(n);updateLoginBtn();closeView();showProfile();}
lg.addEventListener("click",doLogin);
un.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();doLogin();}});
viewEl.appendChild(body);
}
function showSearch(){
viewEl.classList.add("on");viewEl.innerHTML="";
var h=document.createElement("div");h.className="vhead";
var st=document.createElement("strong");st.textContent="Search TikTok";
var x=document.createElement("button");x.type="button";x.textContent="\\u00d7";x.setAttribute("aria-label","Close");x.addEventListener("click",closeView);
h.appendChild(x);h.appendChild(st);viewEl.appendChild(h);
var body=document.createElement("div");body.className="vbody";
var inp=document.createElement("input");inp.className="field";inp.placeholder="Search videos, @username or a tiktok.com/@username link";inp.value=searchText||"";body.appendChild(inp);
var row=document.createElement("div");
var gs=document.createElement("button");gs.type="button";gs.className="pbtn";gs.textContent="Search videos";
var gw=document.createElement("button");gw.type="button";gw.className="pbtn";gw.textContent="Watch @user";
var gf=document.createElement("button");gf.type="button";gf.className="pbtn ghost";gf.textContent="Follow @user";
var goP=document.createElement("button");goP.type="button";goP.className="pbtn ghost";goP.textContent="Open profile";
function doSearch(){var v=inp.value.trim();if(!v)return;searchText=v;filterTab="foryou";creatorHandle="";Array.prototype.forEach.call(sides,function(x){var a=x.getAttribute("data-act");if(a==="foryou"||a==="following")x.classList.toggle("on",a==="foryou");});closeView();renderFeed();}
function doWatch(){var v=inp.value.trim();if(!v)return;var hd=handleFrom(v);if(hd){watchCreator(hd);return;}doSearch();}
function doFollow(){var v=inp.value.trim();if(!v)return;var hd=handleFrom(v);if(!hd){toast("Type a @username or a tiktok.com/@username link");inp.focus();return;}toggleFollow(hd);gf.textContent=following(acc(),hd)?"Following @user":"Follow @user";}
function doProfile(){var v=inp.value.trim();if(!v)return;var hd=handleFrom(v);if(!hd){toast("Type a @username or a tiktok.com/@username link");inp.focus();return;}go("https://www.tiktok.com/@"+hd);}
gs.addEventListener("click",doSearch);
gw.addEventListener("click",doWatch);
gf.addEventListener("click",doFollow);
goP.addEventListener("click",doProfile);
row.appendChild(gs);row.appendChild(gw);row.appendChild(gf);row.appendChild(goP);body.appendChild(row);
inp.addEventListener("keydown",function(e){if(e.key!=="Enter")return;e.preventDefault();doWatch();});
var note=document.createElement("p");note.className="note";note.textContent="Type any @username or paste a tiktok.com/@username link: Watch @user plays their videos right here, Follow @user puts them in Following and adds their videos to your feed, and Open profile opens their TikTok page inside Xies.";body.appendChild(note);
var sh=document.createElement("div");sh.className="shead";sh.textContent="Suggested creators (tap to watch)";body.appendChild(sh);
var chips=document.createElement("div");chips.className="chips";chips.innerHTML=__CHIPS__;body.appendChild(chips);
Array.prototype.forEach.call(chips.querySelectorAll(".cr"),function(b){b.addEventListener("click",function(){var u=String(b.getAttribute("data-u")||"");var hd=handleFrom(u);if(hd)watchCreator(hd);else go(u);});});
viewEl.appendChild(body);
}
function gridSection(host,title,arr,emptyMsg,badge){
var sh=document.createElement("div");sh.className="shead";sh.textContent=title;host.appendChild(sh);
if(!arr||!arr.length){var nt=document.createElement("p");nt.className="note";nt.textContent=emptyMsg;host.appendChild(nt);return;}
var gr=document.createElement("div");gr.className="sgrid";
arr.forEach(function(it){
var bt=document.createElement("button");bt.type="button";bt.className="gitem";
var im=document.createElement("img");im.loading="lazy";im.alt="";if(it.coverRaw||it.cover)im.src=it.coverRaw||it.cover;bt.appendChild(im);
var spn=document.createElement("span");spn.textContent=badge||"";bt.appendChild(spn);
bt.addEventListener("click",function(){
searchText="";filterTab="foryou";creatorHandle="";
Array.prototype.forEach.call(sides,function(x){var a=x.getAttribute("data-act");if(a==="foryou"||a==="following")x.classList.toggle("on",a==="foryou");});
Array.prototype.forEach.call(qtabs,function(x){x.classList.toggle("on",x.getAttribute("data-f")==="foryou");});
Array.prototype.forEach.call(tabsBtns,function(x){x.classList.toggle("on",x.getAttribute("data-tab")==="home");});
closeView();renderFeed();
var list=visibleList();var idx=-1;for(var k=0;k<list.length;k++)if(list[k].id===it.id)idx=k;
if(idx>=0)feedEl.scrollTop=idx*(feedEl.clientHeight||1);else watchCreator(it.author);
});
gr.appendChild(bt);
});
host.appendChild(gr);
}
function showProfile(){
viewEl.classList.add("on");viewEl.innerHTML="";
var a=acc();
var h=document.createElement("div");h.className="vhead";
var x=document.createElement("button");x.type="button";x.textContent="\\u00d7";x.setAttribute("aria-label","Close");x.addEventListener("click",closeView);
var st=document.createElement("strong");st.textContent="My account";
h.appendChild(x);h.appendChild(st);viewEl.appendChild(h);
var body=document.createElement("div");body.className="vbody";
var pc=document.createElement("div");pc.className="pcard";
var av=document.createElement("div");av.className="pav";av.textContent=String(a.name||"Y").charAt(0).toUpperCase();
var info=document.createElement("div");var bb=document.createElement("b");bb.textContent=a.name||"You";var ss=document.createElement("span");ss.textContent="@"+(a.user||"you");info.appendChild(bb);info.appendChild(ss);pc.appendChild(av);pc.appendChild(info);body.appendChild(pc);
var nm=document.createElement("input");nm.className="field";nm.placeholder="Your display name";nm.value=a.name||"";body.appendChild(nm);
var un=document.createElement("input");un.className="field";un.placeholder="Your username (@you)";un.value=a.user||"";body.appendChild(un);
var sv=document.createElement("button");sv.type="button";sv.className="pbtn";sv.textContent="Save account";sv.addEventListener("click",function(){var n=acc();n.name=nm.value.trim().slice(0,30)||"You";n.user=un.value.trim().replace(/^@/,"").slice(0,30)||"you";saveAcc(n);showProfile();});body.appendChild(sv);
var lgin=document.createElement("button");lgin.type="button";lgin.className="pbtn ghost";lgin.textContent=a.logged?"Log out":"Log in";lgin.addEventListener("click",function(){var n=acc();if(n.logged){n.logged=0;saveAcc(n);updateLoginBtn();showProfile();}else showLogin();});body.appendChild(lgin);
var real=document.createElement("button");real.type="button";real.className="pbtn ghost";real.textContent="Open real TikTok";real.addEventListener("click",function(){go("https://www.tiktok.com/foryou");});body.appendChild(real);
gridSection(body,"Liked videos ("+a.likes.length+")",a.likes,"No liked videos yet. Tap the heart on a video.","\\u2665");
gridSection(body,"Saved videos ("+a.saved.length+")",a.saved,"No saved videos yet. Tap the bookmark on a video.","\\u2605");
var sh=document.createElement("div");sh.className="shead";sh.textContent="Following ("+a.following.length+")";body.appendChild(sh);
if(a.following.length){var ch=document.createElement("div");ch.className="chips";a.following.forEach(function(u){var bt=document.createElement("button");bt.type="button";bt.className="cr";var cv=document.createElement("span");cv.className="cav";cv.style.background=hueFor(u);cv.textContent=u.charAt(0).toUpperCase();var nm2=document.createElement("span");nm2.className="cnm";nm2.textContent="@"+u;bt.appendChild(cv);bt.appendChild(nm2);bt.addEventListener("click",function(){watchCreator(u);});ch.appendChild(bt);});body.appendChild(ch);}else{var nt2=document.createElement("p");nt2.className="note";nt2.textContent="You are not following anyone yet. Search any @username and tap Follow @user, or tap Follow on a video.";body.appendChild(nt2);}
viewEl.appendChild(body);
}
updateLoginBtn();
})();
`.replace('__SRV__', JSON.stringify(hubSrv)).replace('__SRVL__', JSON.stringify(hubSrvList)).replace('__SEQ__', String(Number(tag) || 0)).replace('__CHIPS__', JSON.stringify(chips).replace(/</g, '\\u003c'));
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>TikTok</title><style>' + css + '</style></head><body>' +
      '<div class="app">' +
      '<aside class="side">' +
      '<button class="logo" id="logo" type="button" aria-label="TikTok For You"><span class="tnote">\u266a</span><span class="tword">TikTok</span></button>' +
      '<nav class="snav">' + side + '</nav>' +
      '<div class="sbot">' +
      '<button type="button" class="coins" data-act="soon" data-name="Get Coins">' + svg('<circle cx="12" cy="12" r="8.6"/><path d="M12 7.6v8.8"/><path d="M14.6 9.8c-.6-.7-1.5-1-2.6-1-1.4 0-2.4.8-2.4 1.9 0 1.2 1 1.6 2.4 2s2.6.8 2.6 2-1.1 1.9-2.6 1.9c-1.1 0-2-.3-2.6-1"/>') + '<span>Get Coins</span></button>' +
      '<button type="button" class="getapp" data-act="soon" data-name="Get App">' + svg('<rect x="7.2" y="2.8" width="9.6" height="18.4" rx="2.4"/><path d="M10.6 18.4h2.8"/>') + '<span>Get App</span></button>' +
      '</div></aside>' +
      '<div class="stage">' +
      '<div class="player">' +
      '<div class="feed" id="feed"></div>' +
      '<div class="steps">' +
      '<button type="button" class="step" id="stepUp" aria-label="Previous video">' + svg('<path d="m6 14.5 6-6 6 6"/>') + '</button>' +
      '<button type="button" class="step" id="stepDn" aria-label="Next video">' + svg('<path d="m6 9.5 6 6 6-6"/>') + '</button>' +
      '</div>' +
      '<div class="empty" id="empty">Loading videos\u2026</div>' +
      '</div>' +
      '<div class="top">' +
      '<button class="lg" id="login" type="button">Log in</button>' +
      '<div class="ftabs"><button type="button" class="ft on" data-f="foryou">For You</button><button type="button" class="ft" data-f="following">Following</button></div>' +
      '<button class="sbtn" id="sbtn" type="button" aria-label="Search">' + svg('<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16.1 16.1 4.4 4.4"/>') + '</button>' +
      '</div>' +
      '<div class="bottom">' +
      '<button type="button" class="on" data-tab="home">' + svg('<path d="M4.2 10.7 12 4.4l7.8 6.3V19a1.6 1.6 0 0 1-1.6 1.6h-3.4v-5.8H9.2v5.8H5.8A1.6 1.6 0 0 1 4.2 19z"/>') + '<span>Home</span></button>' +
      '<button type="button" data-tab="search">' + svg('<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16.1 16.1 4.4 4.4"/>') + '<span>Search</span></button>' +
      '<button type="button" data-tab="profile">' + svg('<circle cx="12" cy="8.2" r="3.7"/><path d="M4.6 20.4a7.4 7.4 0 0 1 14.8 0"/>') + '<span>Profile</span></button>' +
      '</div>' +
      '</div>' +
      '<section class="view" id="view"></section>' +
      '<div class="toast" id="toast"></div>' +
      '</div>' +
      '<script src="/ai/qrcode.js"><\/script><script>' + js + '<\/script></body></html>';
  }
  const TT_FEED_HANDLES = ['@therock', '@mrbeast', '@tiktok', '@khaby.lame', '@charlidamelio', '@selenagomez', '@billieeilish', '@taylorswift', '@drake', '@zendaya', '@arianagrande', '@kimkardashian', '@kyliejenner', '@rihanna', '@dualipa', '@jimmyfallon', '@nba', '@espn', '@natgeo', '@nasa', '@redbull'];
  let ttFeedCache = null;
  let ttFeedLoaded = {};
  function tiktokEmbedUrl(handle) {
    return 'https://www.tiktok.com/embed/@' + encodeURIComponent(String(handle || 'tiktok').replace(/^@/, ''));
  }
  function tiktokFeedItem(v, author) {
    const coverRaw = String(v.coverUrl || v.originCoverUrl || v.dynamicCoverUrl || '');
    const playRaw = /^https?:\/\//i.test(String(v.playAddr || '')) ? String(v.playAddr) : '';
    const okCover = /^https?:\/\//i.test(coverRaw) ? coverRaw : '';
    const playList = playRaw ? mediaCandidates(playRaw) : [];
    const coverList = okCover ? mediaCandidates(okCover) : [];
    return {
      id: String(v.id || ''),
      cover: coverList[0] || okCover,
      coverList: coverList,
      coverRaw: okCover,
      views: v.playCount ? tiktokCount(v.playCount) : '',
      desc: String(v.desc || '').replace(/\s+/g, ' ').trim().slice(0, 120),
      play: playList[0] || playRaw,
      playList: playList,
      playRaw: playRaw,
      author: String(v.authorUniqueId || author || 'tiktok'),
      likes: tiktokStat(v, 'diggCount'),
      comments: tiktokStat(v, 'commentCount'),
      saves: tiktokStat(v, 'collectCount'),
      shares: tiktokStat(v, 'shareCount')
    };
  }
  async function tiktokFeedList(primary, wantMore) {
    if (!wantMore && ttFeedCache && Date.now() - ttFeedCache.t < 30000) return ttFeedCache.data;
    const base = (wantMore && ttFeedCache) ? ttFeedCache.data.slice() : [];
    const seen = {};
    base.forEach((v) => { seen[v.id] = 1; });
    // Mix the popular creators in a different order every time, so For You is not the same videos again.
    const shuffled = TT_FEED_HANDLES.slice();
    for (let i = shuffled.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tmp = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = tmp; }
    const targets = [];
    if (primary) targets.push({ url: tiktokEmbedUrl(primary), handle: String(primary).replace(/^@/, '') });
    shuffled.forEach((h) => {
      const key = h.replace(/^@/, '');
      if (!primary && ttFeedLoaded[key]) return;
      const u = tiktokEmbedUrl(h);
      if (!targets.some((x) => x.url === u)) targets.push({ url: u, handle: key });
    });
    const maxTargets = primary ? 2 : 6;
    if (!targets.length) {
      ttFeedLoaded = {};
      shuffled.slice(0, maxTargets).forEach((h) => targets.push({ url: tiktokEmbedUrl(h), handle: h.replace(/^@/, '') }));
    }
    // Read several creators' pages at the same time, then take one video from each creator
    // in turn, so For You mixes many accounts instead of showing one account's videos.
    const got = await Promise.all(targets.slice(0, maxTargets).map(async (t) => {
      try {
        // Never let one slow creator page hold up For You: after 3 seconds it is skipped for now
        // (it keeps loading in the background and is asked again when you scroll for more).
        const html = await Promise.race([tiktokFetchHtml(t.url), new Promise((r) => setTimeout(() => r(''), 3000))]);
        if (!html) return [];
        const st = tiktokStateFromHtml(html);
        if (!st || !Array.isArray(st.videoList)) return [];
        const author = String((st.userInfo && st.userInfo.uniqueId) || t.handle || 'tiktok');
        if (!primary) ttFeedLoaded[t.handle] = 1;
        return st.videoList.map((v) => tiktokFeedItem(v, author));
      } catch (e) { return []; }
    }));
    const fresh = [];
    // Start each creator's videos at a different spot too, so the same clip does not come back first.
    const offsets = got.map((arr) => (arr && arr.length ? Math.floor(Math.random() * arr.length) : 0));
    let more = true;
    for (let r = 0; more && r < 80; r++) {
      more = false;
      for (let i = 0; i < got.length; i++) {
        const arr = got[i];
        if (!arr || r >= arr.length) continue;
        more = true;
        const it = arr[(r + offsets[i]) % arr.length];
        if (!it || !it.id || seen[it.id]) continue;
        seen[it.id] = 1;
        fresh.push(it);
      }
    }
    const list = base.concat(fresh);
    if (!list.length) {
      const saved = tiktokSavedList();
      if (saved && saved.length) {
        ttFeedCache = { t: Date.now(), data: saved.slice() };
        return wantMore ? [] : saved.slice();
      }
      return null;
    }
    ttFeedCache = { t: Date.now(), data: list };
    if (wantMore) return fresh.length ? fresh : [];
    tiktokSaveList(list);
    return list;
  }
  function tiktokSavedList() {
    try {
      const o = JSON.parse(storageGet('xies_tt_feed_saved') || 'null');
      if (o && o.v === 3 && Array.isArray(o.data) && o.data.length && Date.now() - (Number(o.t) || 0) < 7 * 86400000) return o.data;
    } catch (e) {}
    return [];
  }
  function tiktokSaveList(list) {
    try { storageSet('xies_tt_feed_saved', JSON.stringify({ v: 3, t: Date.now(), data: (list || []).slice(0, 36) })); } catch (e) {}
  }
  let ttMoreBusy = false;
  async function tiktokFeedMore(tab) {
    if (!tab || !tabs.includes(tab) || ttMoreBusy) return;
    ttMoreBusy = true;
    try {
      const added = await tiktokFeedList('', true).catch(() => null);
      if (!added || !added.length) return;
      let w = null;
      try { w = tab.frame.contentWindow; } catch (e) {}
      if (w && typeof w.xiesFeed === 'function') w.xiesFeed(added, true);
    } finally {
      ttMoreBusy = false;
    }
  }
  function loadTikTokProfile(tab, prof, url, seq) {
    ensureSandboxFrame(tab);
    tab.loading = false;
    tab.gameFrame = false;
    tab.rawHtml = null;
    tab.pageUrl = url;
    tab.title = 'TikTok @' + prof;
    tab.frame.srcdoc = tiktokLoadingDoc(prof);
    renderTabs();
    if (tab.id === activeId) activateTab(tab.id);
    else syncChrome();
    const target = tiktokEmbedUrl(prof);
    tiktokFetchHtml(target).then((html) => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      const st = tiktokStateFromHtml(html);
      if (!st || !Array.isArray(st.videoList) || !st.videoList.length) throw new Error('empty');
      tab.frame.srcdoc = tiktokProfileDoc(prof, st.userInfo || {}, st.videoList);
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
    }).catch(() => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      tiktokFeedList(prof).then((list) => {
        if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
        if (!list || !list.length) { loadEmbed(tab, embedUrl(tiktokEmbedUrl(prof))); return; }
        const own = list.filter((v) => v.author === prof);
        const vids = (own.length ? own : list).map((v) => ({
          id: v.id, coverUrl: v.coverRaw, playAddr: v.playRaw, playCount: 0, desc: v.desc, authorUniqueId: v.author
        }));
        tab.frame.srcdoc = tiktokProfileDoc(prof, { uniqueId: prof }, vids);
        renderTabs();
        if (tab.id === activeId) activateTab(tab.id);
        else syncChrome();
      }).catch(() => {
        if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
        loadEmbed(tab, embedUrl(tiktokEmbedUrl(prof)));
      });
    });
  }
  function hubWin(tab, seq) {
    let w = null;
    try { w = tab.frame.contentWindow; } catch (e) {}
    if (!w || typeof w.xiesFeed !== 'function' || w.xiesFeedTag !== seq) return null;
    return w;
  }
  function loadTikTokHubFeed(tab, seq, rawUrl) {
    const deliver = (list) => {
      if (tab.loadSeq !== seq || !tabs.includes(tab) || !list || !list.length) return false;
      const w = hubWin(tab, seq);
      if (!w) return false;
      try { w.xiesFeed(list.slice(0, 36)); return true; } catch (e) { return false; }
    };
    const waitDeliver = (list, tries) => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      if (deliver(list)) return;
      if (tries > 0) setTimeout(() => waitDeliver(list, tries - 1), 200);
    };
    const waitFail = (tries) => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      const w = hubWin(tab, seq);
      if (w) {
        try { w.xiesFeedFail(); } catch (e) {}
        return;
      }
      if (tries > 0) setTimeout(() => waitFail(tries - 1), 200);
    };
    // The For You page may still be loading its script when the videos are ready,
    // so wait for that exact page to be ready instead of dropping the videos.
    tiktokFeedList('').then((list) => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      if (!list || !list.length) throw new Error('empty');
      waitDeliver(list, 60);
    }).catch(() => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      // Try once more by itself in a few seconds so TikTok never stays stuck on "busy".
      setTimeout(() => {
        if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
        tiktokFeedList('').then((list) => {
          if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
          if (list && list.length) waitDeliver(list, 20);
          else waitFail(30);
        }).catch(() => waitFail(30));
      }, 3500);
    });
  }

  function parseTwitch(rawUrl) {
    let u;
    try { u = new URL(rawUrl); } catch (e) { return null; }
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (host !== 'twitch.tv') return null;
    let m = u.pathname.match(/^\/videos\/(\d+)/);
    if (m) return { type: 'video', id: m[1] };
    m = u.pathname.match(/^\/([A-Za-z0-9_]{3,25})$/);
    if (m && ['directory', 'videos', 'settings', 'login', 'downloads', 'jobs', 'turbo', 'p', 'search'].indexOf(m[1].toLowerCase()) === -1) {
      return { type: 'channel', id: m[1] };
    }
    return null;
  }

  function parseKick(rawUrl) {
    let u;
    try { u = new URL(rawUrl); } catch (e) { return null; }
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (host !== 'kick.com') return null;
    const m = u.pathname.match(/^\/([A-Za-z0-9_-]{3,40})$/);
    if (m && ['browse', 'categories', 'following', 'login', 'signup'].indexOf(m[1].toLowerCase()) === -1) {
      return { id: m[1] };
    }
    return null;
  }

  function appHomeInfo(rawUrl) {
    return null; // Pressing YouTube, TikTok, Twitch or Kick now opens the real site, not a custom search page
  }

  function appSearchDoc(info) {
    const name = escapeHtml(info.name);
    const base = JSON.stringify(info.query).replace(/</g, '\\u003c');
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + name + '</title><style>' +
      '*{box-sizing:border-box}html,body{height:100%;margin:0}' +
      'body{min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;background:#0b0e14;color:#e6eaf2;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}' +
      'header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-bottom:1px solid #1c2230;font-size:.9rem;font-weight:700}' +
      'header i{display:inline-block;width:10px;height:10px;margin-right:6px;border-radius:50%;background:' + info.color + '}' +
      'main{flex:1;display:flex;flex-direction:column;justify-content:center;padding:24px 18px;max-width:520px;margin:0 auto;text-align:center}' +
      'h1{margin:0 0 8px;font-size:1.3rem}p{margin:0 0 18px;color:#8b99b0;font-size:.86rem;line-height:1.5}' +
      'form{display:flex;gap:8px;width:100%}input{flex:1;min-width:0;height:44px;border-radius:12px;border:1px solid #2a3650;background:#0c121d;color:#e6eaf2;padding:0 12px;font:inherit;font-size:.9rem;outline:none}' +
      'input:focus{border-color:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.18)}' +
      'button{appearance:none;border:0;border-radius:12px;height:44px;padding:0 14px;background:#2563eb;color:#fff;font:inherit;font-size:.85rem;font-weight:700;cursor:pointer}' +
      '.note{margin:16px 0 0;font-size:.7rem;color:#6b7a93}' +
      '</style></head><body><header><span><i></i>' + name + '</span><span>Inside Xies</span></header>' +
      '<main><h1>Search ' + name + '</h1><p>Find something to watch. Results open inside Xies.</p>' +
      '<form id="f"><input id="q" type="search" placeholder="Search ' + name + '..." autocomplete="off" autocapitalize="off" spellcheck="false"><button type="submit">Search</button></form>' +
      '<p class="note">Search results come from Bing. ' + name + ' videos play in the built-in viewer.</p></main>' +
      '<script>(function(){var base=' + base + ';var f=document.getElementById("f");var q=document.getElementById("q");f.addEventListener("submit",function(e){e.preventDefault();var v=q.value.trim();if(!v)return;parent.postMessage({source:"xies",type:"navigate",url:"https://www.bing.com/search?q="+encodeURIComponent(base+v)},"*");});})();<\/script></body></html>';
  }

  function embedUrl(url) {
    const srv = serverUsable();
    if (!srv || !/^https?:\/\//i.test(url)) return url;
    if (url.indexOf(srv + '/p/') === 0) return url;
    return xiesPageUrl(srv, url);
  }
  function loadEmbed(tab, url, keepSandbox) {
    const frame = tab.frame;
    frame.removeAttribute('srcdoc');
    if (keepSandbox) {
      // Keep the page in a sandbox that cannot navigate the whole Xies page away,
      // so sites like Roblox or now.gg cannot send the whole window to their own site.
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads allow-pointer-lock allow-orientation-lock allow-presentation allow-storage-access-by-user-activation');
    } else {
      frame.removeAttribute('sandbox');
    }
    frame.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
    frame.setAttribute('allowfullscreen', '');
    frame.allowFullscreen = true;
    frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    frame.src = url;
    if (tab.id === activeId && !tab.gameFrame) {
      setTimeout(() => {
        if (!tabs.includes(tab) || tab.id !== activeId) return;
        const ae = document.activeElement;
        if (ae && ae !== document.body && ae !== tab.frame) return;
        try { frame.focus(); } catch (e) {}
      }, 450);
    }
  }

  function ytReferrer() {
    try {
      // Match the page address the browser actually sends to YouTube as its referrer,
      // so YouTube never shows Error 153 on the main link or the backup link.
      return xiesOriginBase() + '/';
    } catch (e) { return 'https://xies.org/'; }
  }
  function youtubeEmbedUrl(yt) {
    const params = new URLSearchParams();
    params.set('rel', '0');
    params.set('modestbranding', '1');
    params.set('playsinline', '1');
    params.set('widget_referrer', ytReferrer());
    params.set('enablejsapi', '1');
    try { params.set('origin', window.location.origin); } catch (e) {}
    if (yt.start) params.set('start', yt.start);
    if (yt.id) {
      if (yt.list) params.set('list', yt.list);
      return 'https://www.youtube.com/embed/' + encodeURIComponent(yt.id) + '?' + params.toString();
    }
    params.set('list', yt.list);
    params.set('listType', 'playlist');
    return 'https://www.youtube.com/embed/videoseries?' + params.toString();
  }
  function ytWrapUrl(yt) {
    const q = new URLSearchParams();
    if (yt && yt.id) q.set('v', yt.id);
    if (yt && yt.list) q.set('list', yt.list);
    if (yt && yt.start) q.set('start', yt.start);
    try {
      const list = [];
      healthyServers().concat(DEFAULT_SERVERS).forEach((s) => { if (s && list.indexOf(s) < 0) list.push(s); });
      if (list.length) q.set('srv', list.slice(0, 2).join('|'));
    } catch (e) {}
    return xiesOriginBase() + '/ai/yt.html?' + q.toString();
  }
  function ytPlayerPage(yt) {
    return ytWrapUrl(yt);
  }
  // On a Xies Server /p/ page, that server patches iframe.src so every frame is rewritten
  // back through /p/. YouTube's own player page then loads proxied with no real referrer and
  // stops on Error 153, so send the tab frame straight to the normal https Xies player page.
  function ytFrameGo(frame, url) {
    if (xiesFetchPatched) {
      try {
        const w = frame.contentWindow;
        if (w && w.location && typeof w.location.replace === 'function') {
          w.location.replace(url);
          return;
        }
      } catch (e) {}
    }
    try { frame.src = url; } catch (e) {}
  }
  let ytOff = null;
  function ytEnterYouTube() {
    if (ytOff) return;
    ytOff = {
      ads: blockAds,
      popups: blockPopups,
      cloak: cloaked,
      rc: !!(rc && rc.cloak && rc.cloak.on),
      cb: cbModeOn()
    };
    // Take off everything that can get in YouTube's way while you are on YouTube.
    blockAds = false;
    blockPopups = false;
    cloaked = false;
    try {
      if (rc && rc.cloak) {
        rc.cloak.on = false;
        storageSet(RC_KEYS.cloak, JSON.stringify(rc.cloak));
      }
    } catch (e) {}
    // Chromebook mode rewrites requests and headers, which can trip YouTube's embed security
    // check, so it turns off too while you are on YouTube.
    try { if (cbModeOn()) cbSetMode(false, true, 'YouTube'); } catch (e) {}
    adsBtn.setAttribute('aria-pressed', 'false');
    adsBtn.title = 'Ads let through on YouTube \u2014 turns back on after you leave';
    cloakBtn.textContent = 'Cloak';
    cloakBtn.setAttribute('aria-pressed', 'false');
    applyDocumentChrome();
    try { rcSyncCloakInputs(); } catch (e) {}
    // Start YouTube fresh: forget its old saved player page and any Xies YouTube cache.
    try { ttHtmlCache = null; } catch (e) {}
    try {
      if (window.caches && caches.keys) {
        caches.keys().then((keys) => keys.forEach((k) => { if (k.indexOf('xies-yt') === 0) caches.delete(k); })).catch(() => {});
      }
    } catch (e) {}
  }
  function ytLeaveYouTube() {
    if (!ytOff) return;
    const saved = ytOff;
    ytOff = null;
    // Back to how everything was before YouTube.
    blockAds = saved.ads;
    blockPopups = saved.popups;
    cloaked = saved.cloak;
    try {
      if (rc && rc.cloak) {
        rc.cloak.on = saved.rc;
        storageSet(RC_KEYS.cloak, JSON.stringify(rc.cloak));
      }
    } catch (e) {}
    try { if (saved.cb && !cbModeOn()) cbSetMode(true, true, 'YouTube'); } catch (e) {}
    adsBtn.setAttribute('aria-pressed', blockAds ? 'true' : 'false');
    adsBtn.title = blockAds ? 'Ads blocked \u2014 tap to allow' : 'Ads allowed \u2014 tap to block';
    cloakBtn.textContent = cloaked ? 'Cloaked' : 'Cloak';
    cloakBtn.setAttribute('aria-pressed', cloaked ? 'true' : 'false');
    applyDocumentChrome();
    try { rcSyncCloakInputs(); } catch (e) {}
  }
  let ttOff = null;
  function ttEnterTikTok() {
    if (ttOff) return;
    ttOff = {
      ads: blockAds,
      popups: blockPopups,
      cloak: cloaked,
      rc: !!(rc && rc.cloak && rc.cloak.on)
    };
    // Take off everything that can get in TikTok's way while you are on TikTok.
    blockAds = false;
    blockPopups = false;
    cloaked = false;
    try {
      if (rc && rc.cloak) {
        rc.cloak.on = false;
        storageSet(RC_KEYS.cloak, JSON.stringify(rc.cloak));
      }
    } catch (e) {}
    adsBtn.setAttribute('aria-pressed', 'false');
    adsBtn.title = 'Ads let through on TikTok \u2014 turns back on after you leave';
    cloakBtn.textContent = 'Cloak';
    cloakBtn.setAttribute('aria-pressed', 'false');
    applyDocumentChrome();
    try { rcSyncCloakInputs(); } catch (e) {}
  }
  function ttLeaveTikTok() {
    if (!ttOff) return;
    const saved = ttOff;
    ttOff = null;
    // Back to how everything was before TikTok.
    blockAds = saved.ads;
    blockPopups = saved.popups;
    cloaked = saved.cloak;
    try {
      if (rc && rc.cloak) {
        rc.cloak.on = saved.rc;
        storageSet(RC_KEYS.cloak, JSON.stringify(rc.cloak));
      }
    } catch (e) {}
    adsBtn.setAttribute('aria-pressed', blockAds ? 'true' : 'false');
    adsBtn.title = blockAds ? 'Ads blocked \u2014 tap to allow' : 'Ads allowed \u2014 tap to block';
    cloakBtn.textContent = cloaked ? 'Cloaked' : 'Cloak';
    cloakBtn.setAttribute('aria-pressed', cloaked ? 'true' : 'false');
    applyDocumentChrome();
    try { rcSyncCloakInputs(); } catch (e) {}
  }
  // YouTube sends messages to the page once its player is working (enablejsapi=1). If nothing
  // comes back it means the player hit an Error 153 page, so Xies reloads the player by itself.
  let ytWatchTimer = null;
  function ytPlayerAlive() {
    if (ytWatchTimer) { clearTimeout(ytWatchTimer); ytWatchTimer = null; }
  }
  try {
    window.addEventListener('message', (e) => {
      try {
        if (e && e.data && e.data.source === 'xies-yt') { ytPlayerAlive(); return; }
        if (!e || !e.origin || e.origin.indexOf('youtube') < 0) return;
        ytPlayerAlive();
      } catch (err) {}
    });
  } catch (e) {}

  function resetFrame(tab) {
    const frame = tab.frame;
    frame.removeAttribute('srcdoc');
    frame.removeAttribute('src');
    frame.removeAttribute('sandbox');
    frame.removeAttribute('allow');
    frame.removeAttribute('allowfullscreen');
    frame.removeAttribute('referrerpolicy');
    frame.allowFullscreen = false;
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.srcdoc = LOADING_DOC;
  }

  // Chrome 146+ can leave a sandboxed iframe blank when srcdoc is set (Chromium 584841604),
  // so srcdoc pages (YouTube hub, search, TikTok hub, loading and error pages) show in the
  // tab frame without the sandbox attribute. Pages loaded from a real address (Xies Server
  // /p/ pages, embeds) still get the sandbox in loadEmbed.
  function ensureSandboxFrame(tab) {
    const frame = tab.frame;
    if (frame.hasAttribute('sandbox')) frame.removeAttribute('sandbox');
    if (frame.hasAttribute('src')) frame.removeAttribute('src');
    if (!frame.hasAttribute('referrerpolicy')) frame.setAttribute('referrerpolicy', 'no-referrer');
  }

  function ytLoadingDoc(msg) {
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>YouTube</title><style>' +
      'html,body{height:100%;margin:0;background:#0b0b0b;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;display:grid;place-items:center;text-align:center}' +
      '.box{padding:20px}.r{display:inline-block;width:9px;height:9px;margin-right:3px;border-radius:50%;background:#ff0033;animation:b 1s infinite alternate}' +
      '@keyframes b{from{opacity:.35}to{opacity:1}}p{margin:10px 0 0;font-size:.86rem;color:#cbd5e1}' +
      '</style></head><body><div class="box"><span class="r"></span><span class="r" style="animation-delay:.2s"></span><span class="r" style="animation-delay:.4s"></span><p>' + escapeHtml(msg || 'Loading YouTube\u2026') + '</p></div></body></html>';
  }
  function ytReferrerFix(html) {
    // Tell the YouTube player which Xies page is showing it, so it does not stop on Error 153.
    const fix = '<script>try{Object.defineProperty(document,"referrer",{get:function(){return ' +
      JSON.stringify(ytReferrer().replace(/\/$/, '') + (location.href.indexOf('/ai/') >= 0 ? '/' : '')) + ';}});}catch(e){}<\/script>';
    if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + fix);
    return fix + html;
  }
  async function ytFetchProxied(target, skip) {
    const bases = [];
    const add = (s) => { if (s && bases.indexOf(s) < 0) bases.push(s); };
    try {
      add(serverUsable());
      healthyServers().forEach(add);
      DEFAULT_SERVERS.forEach(add);
    } catch (e) {}
    const list = bases.slice(skip || 0, (skip || 0) + 3);
    for (const b of list) {
      try {
        const r = await xiesRawFetch(xiesPageUrl(b, target), { cache: 'no-store' });
        if (!r.ok) continue;
        const html = await r.text();
        if (html.length > 5000) return html;
      } catch (e) {}
    }
    return '';
  }
  let ytTrySeq = 0;
  function loadYouTube(tab, yt) {
    const frame = tab.frame;
    frame.removeAttribute('sandbox');
    frame.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen');
    frame.setAttribute('allowfullscreen', '');
    frame.allowFullscreen = true;
    frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    const seq = tab.loadSeq;
    const myTry = ++ytTrySeq;
    ytPlayerAlive();
    // Turn off ad blocking, popup blocking, Cloak and ReCloak while on YouTube, and show the
    // player on a normal HTTPS Xies page (never srcdoc, blob or a sandboxed frame), so YouTube
    // gets a real referrer and plays instead of Error 153. Everything turns back on when you leave.
    ytEnterYouTube();
    tab.ytOn = true;
    frame.removeAttribute('srcdoc');
    ytFrameGo(frame, ytPlayerPage(yt) + '&t=' + Date.now());
    const watch = () => {
      ytWatchTimer = setTimeout(() => {
        if (myTry !== ytTrySeq || !tabs.includes(tab) || tab.loadSeq !== seq || tab.frame !== frame) return;
        let d = null;
        try { d = frame.contentDocument; } catch (e) {}
        // A player page on another Xies address cannot be read from here and needs no quiet reloads.
        if (!d) return;
        let bad = false;
        try {
          const txt = d.body ? (d.body.innerText || '') : '';
          if (/Error 153|Video player configuration error/i.test(txt)) bad = true;
        } catch (e) {}
        if (!bad) { watch(); return; }
        ytFrameGo(frame, ytPlayerPage(yt) + '&t=' + Date.now());
        watch();
      }, 6500);
    };
    watch();
  }

  function youtubeDoc(yt, originalUrl) {
    const params = new URLSearchParams();
    params.set('rel', '0');
    params.set('modestbranding', '1');
    params.set('playsinline', '1');
    params.set('widget_referrer', ytReferrer());
    if (yt.start) params.set('start', yt.start);
    let src;
    if (yt.id) {
      if (yt.list) params.set('list', yt.list);
      src = 'https://www.youtube.com/embed/' + encodeURIComponent(yt.id) + '?' + params.toString();
    } else {
      params.set('list', yt.list);
      params.set('listType', 'playlist');
      src = 'https://www.youtube.com/embed/videoseries?' + params.toString();
    }
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta name="referrer" content="strict-origin-when-cross-origin"><title>YouTube</title><style>' +
      '*{box-sizing:border-box}html,body{height:100%;margin:0}' +
      'body{display:flex;flex-direction:column;min-height:100vh;min-height:100dvh;background:#0b0e14;' +
      'color:#e6eaf2;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}' +
      'header{display:flex;align-items:center;justify-content:space-between;gap:10px;' +
      'padding:10px 14px;border-bottom:1px solid #1c2230;font-size:.85rem;font-weight:600}' +
      'header a{color:#93c5fd;text-decoration:none;font-weight:600}' +
      '.ypbtn{appearance:none;border:1px solid #2a3650;border-radius:999px;background:#172131;color:#bfdbfe;padding:5px 9px;font:inherit;font-size:.72rem;font-weight:700;cursor:pointer}' +
      '.player{flex:1;display:grid;place-items:center;padding:12px}' +
      '.wrap{position:relative;width:100%;max-width:960px;aspect-ratio:16/9;background:#000;border-radius:14px;' +
      'overflow:hidden;box-shadow:0 14px 40px rgba(0,0,0,.45)}' +
      '.topshield{position:absolute;left:0;right:0;top:0;height:52px;z-index:4;background:transparent}' +
      'iframe{width:100%;height:100%;border:0;display:block}' +
      '.note{margin:0;padding:0 14px 16px;text-align:center;color:#6b7a93;font-size:.72rem;line-height:1.5}' +
      '</style></head><body>' +
      '<header><span>YouTube inside Xies</span><button class="ypbtn" id="bypass" type="button">Bypass age gate</button></header>' +
      '<div class="player"><div class="wrap">' +
      '<iframe id="ytframe" src="' + escapeHtml(src) + '" title="YouTube video player" ' +
      'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" ' +
      'allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>' +
      '<div class="topshield"></div>' +
      '</div></div>' +
      '<p class="note">Plays inside Xies. If YouTube age-restricts the embed, tap Bypass to switch this player to the Piped copy.</p>' +
      '<script>(function(){var b=document.getElementById("bypass");var f=document.getElementById("ytframe");var id=' + JSON.stringify(yt.id || '').replace(/</g, '\\u003c') + ';if(!id){b.style.display="none";return;}b.addEventListener("click",function(){var p="https://piped.video/embed/"+encodeURIComponent(id)+"?autoplay=1";f.src=p;b.textContent="Piped player";});})();<\/script>' +
      '</body></html>';
  }

  function injectedHead(url, blockAds, blockPopups, cbOn) {
    const u = JSON.stringify(url).replace(/</g, '\\u003c');
    let out = '<base href="' + escapeHtml(url) + '">';
    if (blockAds) out += '<style>' + AD_CSS + '</style>';
    out += '<script>(function(){var start=' + u + ';' +
      'function memStore(){var d={};return{getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null},setItem:function(k,v){d[String(k)]=String(v)},removeItem:function(k){delete d[String(k)]},clear:function(){d={}},key:function(i){var ks=Object.keys(d);return i>=0&&i<ks.length?ks[i]:null},get length(){return Object.keys(d).length}}}' +
      'function safeStore(n){try{var s=window[n];if(s){s.getItem("__x");return}}catch(e){}try{Object.defineProperty(window,n,{value:memStore(),configurable:true});return}catch(e){}try{window[n]=memStore()}catch(e){}}' +
      'safeStore("localStorage");safeStore("sessionStorage");' +
      'try{var cj={};Object.defineProperty(document,"cookie",{configurable:true,get:function(){return Object.keys(cj).map(function(k){return k+"="+cj[k]}).join("; ")},set:function(v){v=String(v).split(";")[0];var i=v.indexOf("=");if(i>0){cj[v.slice(0,i).trim()]=v.slice(i+1).trim()}}})}catch(e){}' +
      'function abs(h){try{return new URL(h,document.baseURI||start).href}catch(e){return null}}' +
      'function unwrap(u){try{var x=new URL(u);if(/(^|\\.)bing\\.com$/.test(x.hostname)&&x.pathname.indexOf("/ck/a")===0){var p=x.searchParams.get("u");if(p){if(p.indexOf("a1")===0)p=p.slice(2);p=p.replace(/-/g,"+").replace(/_/g,"/");while(p.length%4)p+="=";var d=atob(p);if(/^https?:/i.test(d))return d}}}catch(e){}return u}' +
      'document.addEventListener("click",function(e){' +
      'var el=e.target;while(el&&el.nodeType!==1)el=el.parentElement;' +
      'var a=el&&el.closest?el.closest("a"):null;if(!a)return;' +
      'var h=a.getAttribute("href");' +
      'if(!h||h.charAt(0)==="#"||/^javascript:/i.test(h))return;' +
      'var u=abs(h);if(!u||!/^https?:/i.test(u))return;u=unwrap(u);' +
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
    if (blockAds) {
      const hosts = JSON.stringify(AD_HOSTS).replace(/</g, '\\u003c');
      out += '<script>(function(){' +
        'var BLOCKED=' + hosts + ';' +
        'function host(u){try{return new URL(u,document.baseURI||location.href).hostname.toLowerCase()}catch(e){return""}}' +
        'function isB(u){var h=host(String(u||""));if(!h)return false;for(var i=0;i<BLOCKED.length;i++){var d=BLOCKED[i];if(h===d||h.slice(-(d.length+1))==="."+d)return true}return false}' +
        'try{var of=window.fetch;if(of){window.fetch=function(input,init){try{var u=typeof input==="string"?input:(input&&input.url)||"";if(isB(u))return Promise.resolve(new Response("{}",{status:200,headers:{"Content-Type":"application/json"}}))}catch(e){}return of.apply(this,arguments)}}}catch(e){}' +
        'try{var xo=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u){try{if(isB(u)){arguments[1]="data:application/json,%7B%7D"}}catch(e){}return xo.apply(this,arguments)}}catch(e){}' +
        'try{if(navigator.sendBeacon){var sb=navigator.sendBeacon.bind(navigator);navigator.sendBeacon=function(u,d){try{if(isB(u))return true}catch(e){}return sb(u,d)}}}catch(e){}' +
        'try{window.adsbygoogle=window.adsbygoogle||[];window.adsbygoogle.push=function(){}}catch(e){}' +
        '})();<\/script>';
    }
    if (blockPopups) {
      out += '<style>' + GUEST_CSS + '</style>';
      out += '<script>(function(){' +
        'try{var ow=window.open;window.open=function(){' +
        'try{parent.postMessage({source:"xies",type:"popup"},"*")}catch(e){}' +
        'return null}}catch(e){}' +
        '})();<\/script>';
    }
    if (cbOn) {
      const srvPrefixes = healthyServers().map((srv) => srv + '/fetch?k=' + XIES_SERVER_KEY + '&url=');
      const rawPrefixes = ['https://proxy.cors.dev/', 'https://cors.eu.org/', 'https://test.cors.workers.dev/?', 'https://cors-anywhere.herokuapp.com/'];
      out += '<style>' + cbDefenseCss() + '</style>';
      out += '<script>(function(){' +
        'var FILTER=/lightspeed|light-speed|linewize|linewise|goguardian|go-guardian|blocksi|securly|hapara|impero|contentkeeper|classroom-relay|classroomrelay|gaggle|lanschool/i;' +
        'var SP=' + JSON.stringify(srvPrefixes).replace(/</g, '\\u003c') + ';' +
        'var RP=' + JSON.stringify(rawPrefixes).replace(/</g, '\\u003c') + ';' +
        'function host(u){try{return new URL(u,document.baseURI||location.href).hostname.toLowerCase()}catch(e){return""}}' +
        'function isF(u){return FILTER.test(host(u))}' +
        'var PH="";try{PH=new URL(document.baseURI||location.href).hostname.toLowerCase()}catch(e){}' +
        'function relayUrls(u){try{var x=new URL(u,document.baseURI||location.href);if(!/^https?:$/i.test(x.protocol))return null;if(x.hostname.indexOf("cors.dev")!==-1||x.hostname.indexOf("cors.eu.org")!==-1||x.hostname.indexOf("cors.workers.dev")!==-1||x.hostname.indexOf("herokuapp.com")!==-1)return null;if(x.hostname===PH||x.hostname===location.hostname)return null;var a=[];for(var i=0;i<SP.length;i++)a.push(SP[i]+encodeURIComponent(x.href));for(var j=0;j<RP.length;j++)a.push(RP[j]+x.href);return a}catch(e){return null}}' +
        'try{var of=window.fetch;if(of){window.fetch=function(input,init){try{var m=init&&init.method?String(init.method).toUpperCase():"GET";var u=typeof input==="string"?input:(input&&input.url)||"";if(m==="GET"||m==="HEAD"){if(isF(u))return Promise.resolve(new Response("{}",{status:200,headers:{"Content-Type":"application/json"}}));var list=u?relayUrls(u):null;if(list&&list.length){var self=this,i=0;var go=function(){if(i>=list.length)return of.call(self,u,init);var r=list[i++];return new Promise(function(res,rej){var done=false;var tm=setTimeout(function(){if(!done){done=true;rej(new Error("t"))}},4000);of.call(self,r,init).then(function(x){if(done)return;done=true;clearTimeout(tm);if(x&&x.ok)res(x);else rej(new Error("s"))},function(e){if(done)return;done=true;clearTimeout(tm);rej(e)})}).then(function(x){return x},go)};return go()}}}catch(e){}return of.apply(this,arguments)}}}catch(e){}' +
        'try{var xo=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u){try{if(/^get$/i.test(String(m||""))){if(isF(u))u="data:application/json,%7B%7D";else{var l=relayUrls(u);if(l&&l.length)u=l[0]}}}catch(e){}return xo.apply(this,arguments)}}catch(e){}' +
        '})();<\/script>';
    }
    return out;
  }

  function prepareHtml(html, url, blockAds, blockPopups) {
    html = html.replace(/<meta\b[^>]*http-equiv\s*=\s*["']?\s*content-security-policy\s*["']?[^>]*>/gi, '');
    html = html.replace(/<meta\b[^>]*http-equiv\s*=\s*["']?\s*refresh\s*["']?[^>]*>/gi, '');
    html = html.replace(/\s+integrity\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    html = html.replace(/<base\b[^>]*>/gi, '');
    if (blockAds) {
      html = html.replace(/<script\b[^>]*\bsrc\s*=\s*(["'])([^"']*)\1[^>]*>\s*<\/script>/gi, (m, q, src) => isBlockedUrl(src, url) ? '' : m);
      html = html.replace(/<iframe\b[^>]*\bsrc\s*=\s*(["'])([^"']*)\1[^>]*>\s*<\/iframe>/gi, (m, q, src) => isBlockedUrl(src, url) ? '' : m);
      html = html.replace(/<link\b[^>]*\bhref\s*=\s*(["'])([^"']*)\1[^>]*>/gi, (m, q, href) => isBlockedUrl(href, url) ? '' : m);
      html = html.replace(/<img\b[^>]*\bsrc\s*=\s*(["'])([^"']*)\1[^>]*>/gi, (m, q, src) => isBlockedUrl(src, url) ? '' : m);
    }
    const inject = injectedHead(url, blockAds, blockPopups, typeof cbModeOn === 'function' && cbModeOn());
    if (/<head\b[^>]*>/i.test(html)) {
      return html.replace(/<head\b[^>]*>/i, (m) => m + inject);
    }
    if (/<html\b[^>]*>/i.test(html)) {
      return html.replace(/<html\b[^>]*>/i, (m) => m + '<head>' + inject + '</head>');
    }
    return '<!DOCTYPE html><html><head>' + inject + '</head><body>' + html + '</body></html>';
  }

  function appHostOf(url) {
    try {
      const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
      for (const d of GAME_HOSTS) if (host === d || host.endsWith('.' + d)) return host;
    } catch (e) {}
    return '';
  }

  function isBlackApp(url, html) {
    return false; // Heavy apps load the real site HTML through the proxy or Xies Server, like Opium
  }

  function appFallbackDoc(url, html) {
    const host = appHostOf(url) || 'this site';
    const title = escapeHtml(extractTitle(html, url));
    const siteQuery = JSON.stringify('site:' + host + ' ').replace(/</g, '\\u003c');
    const text = escapeHtml(pageText(html).slice(0, 500));
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title + '</title><style>' +
      '*{box-sizing:border-box}html,body{height:100%;margin:0}' +
      'body{min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;background:#0d1320;color:#e6eaf2;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}' +
      'header{display:flex;justify-content:space-between;gap:10px;padding:12px 14px;border-bottom:1px solid #1c2230;font-size:.88rem;font-weight:700}' +
      'main{flex:1;display:flex;flex-direction:column;justify-content:center;padding:24px 18px;max-width:560px;margin:0 auto;text-align:center}' +
      'h1{margin:0 0 8px;font-size:1.25rem}p{margin:0 0 14px;color:#8b99b0;font-size:.84rem;line-height:1.5}' +
      'form{display:flex;gap:8px;width:100%;margin:6px 0 8px}input{flex:1;min-width:0;height:42px;border-radius:12px;border:1px solid #2a3650;background:#0c121d;color:#e6eaf2;padding:0 12px;font:inherit;font-size:.86rem;outline:none}' +
      'input:focus{border-color:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.18)}' +
      'button{appearance:none;border:0;border-radius:12px;height:42px;padding:0 14px;background:#2563eb;color:#fff;font:inherit;font-size:.84rem;font-weight:700;cursor:pointer}' +
      '.retry{height:34px;background:#1a2435;border:1px solid #2a3650;font-size:.76rem;margin-top:8px}' +
      '</style></head><body><header><span>' + title + '</span><span>Inside Xies</span></header>' +
      '<main><h1>' + title + '</h1>' +
      '<p>This app needs a lot of JavaScript, so Xies is showing a clean search page instead of a black screen. Search this app below; results open inside Xies.</p>' +
      '<form id="f"><input id="q" type="search" placeholder="Search ' + title + '..." autocomplete="off" autocapitalize="off" spellcheck="false"><button type="submit">Search</button></form>' +
      (text ? '<p>Page text: ' + text + '</p>' : '') +
      '<button class="retry" type="button" onclick="parent.postMessage({source:\'xies\',type:\'reload\'},\'*\')">Try loading the app again</button>' +
      '<button class="retry" type="button" onclick="parent.postMessage({source:\'xies\',type:\'game-relay\'},\'*\')">Try a free game server</button>' +
      '</main><script>(function(){var base=' + siteQuery + ';var f=document.getElementById("f");var q=document.getElementById("q");f.addEventListener("submit",function(e){e.preventDefault();var v=q.value.trim();if(!v)return;parent.postMessage({source:"xies",type:"navigate",url:"https://www.bing.com/search?q="+encodeURIComponent(base+v)},"*");});})();<\/script></body></html>';
  }

  function errorDoc(url, err) {
    const detail = err && err.message ? err.message : 'The page could not be fetched.';
    return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
      '*{box-sizing:border-box}html,body{min-height:100%;margin:0}' +
      'body{display:flex;flex-direction:column;align-items:center;min-height:100%;overflow:auto;background:#0d1118;color:#dbe3f2;' +
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;padding:24px;text-align:center}' +
      '.box{max-width:360px;margin:auto;padding:12px 0}h1{font-size:1.05rem;margin:0 0 8px}' +
      'p{color:#8b99b0;font-size:.85rem;line-height:1.5;margin:0 0 6px;word-break:break-word}' +
      'p a{color:#7dd3fc}' +
      '.doorbtn{position:relative;display:block;width:200px;height:150px;margin:0 auto 14px;padding:0;border:1px solid #334155;border-radius:16px;background:#0b1220;overflow:hidden;cursor:pointer;box-shadow:0 0 28px rgba(124,58,237,.35)}' +
      '.doorbtn::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(0deg,#1f2937 0 10px,#151d2b 10px 12px);opacity:.95}' +
      '.doorbtn::after{content:"";position:absolute;left:50%;top:20px;width:58px;height:116px;margin-left:-29px;border-radius:28px 28px 0 0;background:linear-gradient(180deg,#7c3aed,#1d4ed8);box-shadow:0 0 32px rgba(124,58,237,.9);transform-origin:left center;animation:doorOpen 1.4s ease-in-out infinite alternate}' +
      '.demon{position:absolute;left:6px;top:50px;width:32px;height:50px;border-radius:50% 50% 30% 30%;background:#f87171;box-shadow:0 0 18px rgba(248,113,113,.9);z-index:2;animation:demonWalk 2.2s ease-in-out infinite}' +
      '.demon::before,.demon::after{content:"";position:absolute;top:-12px;width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-bottom:18px solid #f87171}' +
      '.demon::before{left:4px;transform:rotate(-18deg)}.demon::after{right:4px;transform:rotate(18deg)}' +
      '.doorlabel{position:absolute;left:0;right:0;bottom:7px;z-index:3;color:#fff;font-size:.62rem;font-weight:800;letter-spacing:.08em;text-shadow:0 1px 6px #000}' +
      '@keyframes demonWalk{0%{transform:translateX(-45px);opacity:0}25%{opacity:1}70%{transform:translateX(76px)}100%{transform:translateX(140px);opacity:0}}' +
      '@keyframes doorOpen{from{transform:scaleX(.25);filter:brightness(.7)}to{transform:scaleX(1);filter:brightness(1.35)}}' +
      'button{margin-top:8px;appearance:none;border:0;border-radius:999px;background:#2563eb;' +
      'color:#fff;padding:10px 18px;font:inherit;font-weight:600;font-size:.85rem}' +
      '</style></head><body><div class="box">' +
      '<button class="doorbtn" type="button" title="Tap the door to unblock" onclick="parent.postMessage({source:\'xies\',type:\'reload\'},\'*\')"><span class="demon"></span><span class="doorlabel">TAP THE DOOR TO UNBLOCK</span></button>' +
      '<h1>Blocked</h1>' +
      '<p>' + escapeHtml(url) + '</p>' +
      '<p>' + escapeHtml(detail) + '</p>' +
      '<button type="button" onclick="parent.postMessage({source:\'xies\',type:\'reload\'},\'*\')">Try again</button>' +
      '</div></body></html>';
  }

  function serverList() {
    let raw = '';
    try { raw = storageGet(SERVER_KEY) || ''; } catch (e) {}
    let list = [];
    let s = String(raw || '').trim();
    if (s.charAt(0) === '[') {
      try { const parsed = JSON.parse(s); if (Array.isArray(parsed)) list = parsed; } catch (e) { list = []; }
    } else if (s) {
      list = s.split(/[\s,]+/);
    }
    try {
      const extra = storageGet('xies_servers') || '';
      if (extra) {
        const arr = extra.charAt(0) === '[' ? JSON.parse(extra) : String(extra).split(/[\s,]+/);
        if (Array.isArray(arr)) list = list.concat(arr);
      }
    } catch (e) {}
    list = (list || []).concat(DEFAULT_SERVERS);
    const out = [];
    (list || []).forEach((item) => {
      let v = String(item || '').trim().replace(/\/+$/, '');
      if (!v) return;
      if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) v = 'https://' + v;
      if (!/^https:\/\//i.test(v)) return;
      if (out.indexOf(v) < 0) out.push(v);
    });
    return out.slice(0, 8);
  }
  function serverBase() {
    return serverList()[0] || '';
  }

  // Xies Server health: every saved free server is checked at startup, when saved and
  // every 45 seconds. Pages and games use a healthy server first and fall back to the
  // next server, then to free relays, when one is busy or down.
  const serverHealth = {};
  let serverChecking = false;
  function healthyServers() {
    return serverList().filter((s) => !serverHealth[s] || serverHealth[s].ok !== false);
  }
  // Wait times shown for servers and free relays are the real measured ms.
  function srvMs(ms) {
    const n = Math.round(Number(ms) || 0);
    return n < 0 ? 0 : n;
  }
  function serverStatusText() {
    const list = serverList();
    if (!list.length) return 'No server yet. Xies uses free relays and fast video APIs.';
    const known = list.filter((s) => serverHealth[s]);
    if (!known.length) return 'Server set (' + list.length + '). Checking that it answers\u2026';
    const up = list.filter((s) => serverHealth[s] && serverHealth[s].ok);
    const down = list.filter((s) => serverHealth[s] && !serverHealth[s].ok);
    if (up.length) {
      const fastest = up.slice().sort((a, b) => serverHealth[a].ms - serverHealth[b].ms)[0];
      return up.length + ' of ' + list.length + ' free server' + (list.length === 1 ? '' : 's') + ' connected (' + srvMs(serverHealth[fastest].ms) + ' ms). Pages and games use ' + (up.length === 1 ? 'it' : 'them') + ' first; if a server goes down Xies switches to the next one, then free relays.' + (down.length ? ' Down now: ' + down.length + '.' : '');
    }
    return 'Your free server' + (list.length === 1 ? ' is' : 's are') + ' not answering right now. Xies is using free relays until a server comes back.';
  }
  function paintServerNote() {
    if (serverNote) serverNote.textContent = serverStatusText();
  }
  let srvQuietFetch = 0;
  async function checkServers(quiet) {
    const list = serverList();
    if (!list.length) {
      Object.keys(serverHealth).forEach((k) => delete serverHealth[k]);
      paintServerNote();
      paintServerPill();
      return false;
    }
    if (serverChecking) return true;
    serverChecking = true;
    if (!quiet) paintServerNote();
    await Promise.all(list.map(async (srv) => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, 6000);
      const t0 = Date.now();
      let ok = false;
      srvQuietFetch++;
      try {
        const res = await fetch(srv + '/health', { signal: ctrl.signal, cache: 'no-store' });
        if (res.ok) {
          let data = null;
          try { data = await res.json(); } catch (e) { data = null; }
          ok = !data || data.ok !== false;
        }
      } catch (e) { ok = false; }
      srvQuietFetch--;
      clearTimeout(timer);
      let ms = Math.round(Date.now() - t0);
      const prev = serverHealth[srv];
      if (ok && prev && prev.ok && prev.ms && prev.ms < ms) ms = prev.ms;
      serverHealth[srv] = { ok: ok, ms: ms, at: Date.now() };
      srvNoteChange('server:' + srv, list.length === 1 ? 'Your Xies Server' : ('Xies Server ' + (list.indexOf(srv) + 1)), ok, ms);
      paintServerPill();
    }));
    serverChecking = false;
    paintServerNote();
    paintServerPill();
    return list.some((s) => serverHealth[s] && serverHealth[s].ok);
  }
  function checkServer(quiet) { return checkServers(quiet); }
  function serverUsable() {
    const up = healthyServers();
    if (!up.length) return '';
    return up.slice().sort((a, b) => (serverHealth[a] ? serverHealth[a].ms : 9999) - (serverHealth[b] ? serverHealth[b].ms : 9999))[0];
  }

  // Live server status pill (top left): estimated ms + up count, and a panel with every server.
  const RELAY_CHECKS = [
    { name: 'cors.dev', build: (u) => 'https://proxy.cors.dev/' + u },
    { name: 'allorigins', build: (u) => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u) },
    { name: 'allorigins get', build: (u) => 'https://api.allorigins.win/get?url=' + encodeURIComponent(u) },
    { name: 'jina reader', build: (u) => 'https://r.jina.ai/http://' + String(u).replace(/^https?:\/\//i, '') }
  ];
  const relayHealth = {};
  let relaysChecking = false;
  let srvToastTimer = null;
  const srvLast = {};
  function srvToast(msg) {
    try {
      let el = document.getElementById('srvToast');
      if (!el) {
        el = document.createElement('div');
        el.id = 'srvToast';
        el.style.cssText = 'position:fixed;left:10px;top:56px;z-index:2147483001;padding:8px 12px;border-radius:10px;background:#0f172a;color:#e2e8f0;border:1px solid rgba(127,127,127,.4);box-shadow:0 8px 24px rgba(0,0,0,.45);font:600 .78rem/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;max-width:260px;display:none';
        document.body.appendChild(el);
      }
      el.textContent = msg;
      el.style.display = 'block';
      if (srvToastTimer) clearTimeout(srvToastTimer);
      srvToastTimer = setTimeout(() => { el.style.display = 'none'; }, 4500);
    } catch (e) {}
  }
  function srvNoteChange(key, label, ok, ms) {
    const prev = srvLast[key];
    srvLast[key] = ok;
    if (prev === undefined) return;
    if (prev && !ok) srvToast(label + ' went down \u2014 Xies switches automatically');
    else if (!prev && ok) srvToast(label + ' is back up (' + srvMs(ms) + ' ms)');
  }
  async function checkRelays(quiet) {
    if (relaysChecking) return;
    relaysChecking = true;
    await Promise.all(RELAY_CHECKS.map(async (r) => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, 9000);
      const t0 = Date.now();
      let ok = false;
      srvQuietFetch++;
      try {
        const res = await fetch(r.build('https://example.com/'), { signal: ctrl.signal, cache: 'no-store' });
        if (res.ok) {
          const txt = await res.text();
          ok = relayPageOk(txt) || /example domain/i.test(txt);
          if (!ok && txt.charAt(0) === '{') {
            try {
              const j = JSON.parse(txt);
              if (j && typeof j.contents === 'string') ok = relayPageOk(j.contents) || /example domain/i.test(j.contents);
            } catch (e) {}
          }
        }
      } catch (e) { ok = false; }
      srvQuietFetch--;
      clearTimeout(timer);
      let ms = Math.round(Date.now() - t0);
      const prev = relayHealth[r.name];
      if (ok && prev && prev.ok && prev.ms && prev.ms < ms) ms = prev.ms;
      relayHealth[r.name] = { ok: ok, ms: ms, at: Date.now() };
      srvNoteChange('relay:' + r.name, r.name, ok, ms);
      paintServerPill();
    }));
    relaysChecking = false;
    paintServerPill();
    if (!quiet) paintServerNote();
  }
  function serverRows() {
    const rows = [];
    const list = serverList();
    list.forEach((u, i) => {
      const h = serverHealth[u];
      rows.push({ label: list.length === 1 ? 'Your Xies Server' : ('Xies Server ' + (i + 1)), sub: '', kind: 'server', ok: h ? h.ok : undefined, ms: h ? srvMs(h.ms) : 0 });
    });
    RELAY_CHECKS.forEach((r) => {
      const h = relayHealth[r.name];
      rows.push({ label: r.name, sub: 'free relay', kind: 'relay', ok: h ? h.ok : undefined, ms: h ? srvMs(h.ms) : 0 });
    });
    return rows;
  }
  let srvPanel = null;
  function renderServerPanel() {
    if (!srvPanel) return;
    const rows = serverRows();
    srvPanel.textContent = '';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px';
    const title = document.createElement('strong');
    title.textContent = 'Servers (live)';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-srv-check', '1');
    btn.textContent = 'Check now';
    btn.style.cssText = 'appearance:none;border:1px solid rgba(127,127,127,.4);border-radius:8px;padding:3px 8px;background:#1e293b;color:#e2e8f0;font:inherit;font-size:.68rem;cursor:pointer';
    head.appendChild(title);
    head.appendChild(btn);
    srvPanel.appendChild(head);
    rows.forEach((r) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:6px;padding:3px 0;border-top:1px solid rgba(127,127,127,.12)';
      const dot = document.createElement('span');
      dot.style.cssText = 'width:7px;height:7px;border-radius:50%;flex:none;background:' + (r.ok === true ? '#22c55e' : r.ok === false ? '#ef4444' : '#64748b');
      const name = document.createElement('span');
      name.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      name.textContent = r.label;
      name.title = r.sub || r.label;
      const val = document.createElement('span');
      val.style.cssText = 'flex:none;font-weight:700;color:' + (r.ok === true ? '#86efac' : r.ok === false ? '#fca5a5' : '#94a3b8');
      val.textContent = r.ok === true ? r.ms + ' ms' : r.ok === false ? 'DOWN' : '\u2026';
      row.appendChild(dot);
      row.appendChild(name);
      row.appendChild(val);
      srvPanel.appendChild(row);
    });
    const foot = document.createElement('div');
    foot.style.cssText = 'margin-top:8px;font-size:.66rem;opacity:.65;font-weight:500';
    foot.textContent = 'Green is up, red is down. Xies uses the fastest server first, then the rest, then free relays.';
    srvPanel.appendChild(foot);
  }
  function toggleServerPanel() {
    try {
      if (!srvPanel) {
        srvPanel = document.createElement('div');
        srvPanel.id = 'srvPanel';
        srvPanel.style.cssText = 'position:fixed;left:10px;top:96px;z-index:2147483002;width:250px;max-width:calc(100vw - 20px);padding:10px;border-radius:14px;background:rgba(9,13,20,.97);border:1px solid rgba(127,127,127,.35);box-shadow:0 14px 34px rgba(0,0,0,.55);color:#e2e8f0;font:600 .74rem/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;display:none';
        srvPanel.addEventListener('click', (e) => {
          const b = e.target && e.target.closest ? e.target.closest('[data-srv-check]') : null;
          if (b) { checkServers(true); checkRelays(true); renderServerPanel(); }
        });
        document.body.appendChild(srvPanel);
        document.addEventListener('click', (e) => {
          const sp = document.getElementById('srvPill');
          if (!srvPanel || srvPanel.style.display === 'none') return;
          if ((sp && sp.contains(e.target)) || srvPanel.contains(e.target)) return;
          srvPanel.style.display = 'none';
        }, true);
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && srvPanel) srvPanel.style.display = 'none'; });
      }
      const open = srvPanel.style.display === 'none';
      srvPanel.style.display = open ? 'block' : 'none';
      if (open) renderServerPanel();
    } catch (e) {}
  }
  function xiesVersionLabel() {
    try {
      const tag = (document.querySelector('script[src*="app.js?v="]') || {}).src || '';
      const m = tag.match(/app\.js\?v=([^&]+)/);
      if (m && m[1]) return 'v' + m[1];
    } catch (e) {}
    return 'v0';
  }
  let xiesNextUpdateAt = 0;
  let xiesUpdateDay = '';
  function xiesNextUpdateLabel() {
    const now = Date.now();
    if (!xiesNextUpdateAt) return 'update daily';
    const left = xiesNextUpdateAt - now;
    if (left <= 0) {
      xiesNextUpdateAt = xiesMidnightAfter(now);
      return xiesNextUpdateLabel();
    }
    const h = Math.floor(left / 3600000);
    const m = Math.floor((left % 3600000) / 60000);
    return 'next update in ' + (h > 0 ? h + 'h ' : '') + m + 'm';
  }
  function xiesMidnightAfter(ms) {
    const d = new Date(ms);
    d.setHours(24, 0, 0, 0);
    return d.getTime();
  }
  function xiesPillExtras() {
    const pill = document.getElementById('srvPill');
    if (!pill || !pill.parentNode) return null;
    let box = document.getElementById('srvPillExtras');
    if (!box) {
      box = document.createElement('span');
      box.id = 'srvPillExtras';
      box.style.cssText = 'display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;min-width:0';
      pill.parentNode.insertBefore(box, pill.nextSibling);
    }
    return box;
  }
  function xiesPaintNextUpdate() {
    try {
      const box = xiesPillExtras();
      if (!box) return;
      let el = box.querySelector('#srvPillNext');
      if (!el) {
        el = document.createElement('span');
        el.id = 'srvPillNext';
        el.style.cssText = 'color:#a5b4fc;font-weight:700;font-size:.62rem;white-space:nowrap';
        box.appendChild(el);
      }
      el.textContent = xiesNextUpdateLabel();
    } catch (e) {}
  }
  function paintServerPill() {
    try {
      const pill = document.getElementById('srvPill');
      const dot = document.getElementById('srvDot');
      const txt = document.getElementById('srvPillText');
      if (!pill || !dot || !txt) return;
      const rows = serverRows();
      const known = rows.filter((r) => r.ok === true || r.ok === false);
      const up = rows.filter((r) => r.ok === true);
      const srvUp = rows.filter((r) => r.kind === 'server' && r.ok === true);
      const fastest = up.length ? Math.min.apply(null, up.map((r) => r.ms || 0)) : 0;
      let color = '#64748b';
      if (up.length) color = ((srvUp.length || up.length >= 3) && fastest < 1800) ? '#22c55e' : (up.length >= 2 || srvUp.length ? '#eab308' : '#f97316');
      else if (known.length) color = '#ef4444';
      dot.style.background = color;
      dot.style.boxShadow = '0 0 8px ' + color;
      if (!known.length) txt.textContent = 'Servers\u2026';
      else if (!up.length) txt.textContent = '0/' + rows.length + ' up';
      else txt.textContent = fastest + ' ms \u00b7 ' + up.length + '/' + rows.length;
      const ver = xiesVersionLabel();
      const box = xiesPillExtras() || pill;
      let vtag = box.querySelector('#srvPillVer');
      if (!vtag) {
        vtag = document.createElement('span');
        vtag.id = 'srvPillVer';
        vtag.style.cssText = 'padding:2px 6px;border-radius:999px;background:rgba(167,139,250,.22);border:1px solid rgba(167,139,250,.42);color:#ddd6fe;font:800 .62rem/1.2 inherit;letter-spacing:.02em;white-space:nowrap';
        box.appendChild(vtag);
      }
      vtag.textContent = 'Xies ' + ver;
      xiesPaintNextUpdate();
      pill.title = (up.length
        ? 'Fastest server ' + fastest + ' ms \u00b7 ' + up.length + ' of ' + rows.length + ' servers up. '
        : known.length + ' servers checked, none are answering. ') + 'You are on Xies ' + ver + '. Tap for every server.';
      if (srvPanel && srvPanel.style.display !== 'none') renderServerPanel();
    } catch (e) {}
  }

  // Open the connections to every server and free relay early, so checks and pages answer faster.
  function warmServerLinks() {
    try {
      const urls = serverList().concat(['https://proxy.cors.dev/', 'https://api.allorigins.win/', 'https://r.jina.ai/']);
      const seen = {};
      urls.forEach((u) => {
        let o = '';
        try { o = new URL(u).origin; } catch (e) { return; }
        if (!o || seen[o]) return;
        seen[o] = 1;
        if (document.querySelector('link[data-xies-pre][href="' + o + '"]')) return;
        const l = document.createElement('link');
        l.rel = 'preconnect';
        l.href = o;
        l.crossOrigin = '';
        l.setAttribute('data-xies-pre', '1');
        document.head.appendChild(l);
      });
    } catch (e) {}
  }

  function firstOf(promises) {
    if (typeof Promise.any === 'function') return Promise.any(promises);
    return new Promise((resolve, reject) => {
      let left = promises.length;
      let done = false;
      if (!left) {
        reject(new Error('Nothing to try'));
        return;
      }
      promises.forEach((p) => {
        p.then((value) => {
          if (!done) {
            done = true;
            resolve(value);
          }
        }, () => {
          left--;
          if (left === 0 && !done) reject(new Error('All attempts failed'));
        });
      });
    });
  }

  function relayPageOk(text) {
    if (!text || text.length < 40) return false;
    if (!/<(?:!doctype\s+html|html|head|body|frameset)\b/i.test(text)) return false;
    const title = ((text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (/^(just a moment|attention required|too many requests|bad gateway|service unavailable|origin is unreachable|web server is returning|cloudflare|corsproxy|cors\.dev|allorigins|killcors)/.test(title)) return false;
    const head = text.slice(0, 4000).toLowerCase();
    if (/cf-browser-verification|challenge-platform|just a moment\.\.\.|checking your browser before|enable javascript and cookies to continue|origin dns error|web server is down|error 10\d\d/.test(head)) return false;
    return true;
  }

  async function fetchViaProxy(url) {
    const cached = fastCache.get(url);
    if (cached && Date.now() - cached.t < 300000) return cached.html;
    async function raceBuilders(builders) {
      const racers = builders.map((build) => {
        const ctrl = new AbortController();
        const p = new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            ctrl.abort();
            reject(new Error('Server timed out'));
          }, cbModeOn() ? 4500 : 6000);
          fetch(build(url), { signal: ctrl.signal, cache: 'no-store' })
            .then((res) => {
              if (!res.ok) throw new Error('Server returned HTTP ' + res.status);
              return res.text();
            })
            .then((text) => {
              clearTimeout(timer);
              // The free relay can answer with JSON that holds the page inside "contents".
              if (/^\s*\{\s*"contents"\s*:/.test(text)) {
                try { const j = JSON.parse(text); if (j && typeof j.contents === 'string') text = j.contents; } catch (e) {}
              }
              if (!relayPageOk(text)) throw new Error('Server returned a blank or error page');
              resolve({ text: text, ctrl: ctrl });
            })
            .catch((err) => {
              clearTimeout(timer);
              reject(err);
            });
        });
        return { p: p, ctrl: ctrl };
      });
      let winner = null;
      try {
        winner = await firstOf(racers.map((r) => r.p));
      } catch (e) {
        winner = null;
      }
      if (!winner) return '';
      racers.forEach((r) => {
        if (r.ctrl !== winner.ctrl) {
          try { r.ctrl.abort(); } catch (e) {}
        }
      });
      return winner.text;
    }
    const srvBuilders = healthyServers().slice().sort((a, b) => (serverHealth[a] ? serverHealth[a].ms : 9999) - (serverHealth[b] ? serverHealth[b].ms : 9999))
      .map((srv) => (u) => srv + '/fetch?' + (cbModeOn() ? 'e=' + cbModeB64(u) : 'url=' + encodeURIComponent(u)) + '&k=' + XIES_SERVER_KEY);
    let html = '';
    // Race the Xies Servers and the free relays together, so a page loads from whichever answers first.
    html = await raceBuilders(srvBuilders.concat(PROXIES.slice()));
    if (!html) throw new Error('All servers and free relays failed or timed out. Try again in a moment.');
    fastCache.set(url, { html: html, t: Date.now() });
    if (fastCache.size > 40) fastCache.delete(fastCache.keys().next().value);
    return html;
  }

  function createTab() {
    const id = nextId++;
    const frame = document.createElement('iframe');
    frame.className = 'frame';
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.title = 'Web page';
    frame.srcdoc = LOADING_DOC;
    viewportEl.appendChild(frame);
    const tab = {
      id: id,
      title: 'New tab',
      history: [],
      index: -1,
      frame: frame,
      tabEl: null,
      loadSeq: 0,
      loading: false,
      rawHtml: null,
      pageUrl: ''
    };
    tabs.push(tab);
    return tab;
  }

  function renderTabs() {
    tabstripEl.textContent = '';
    tabs.forEach((t) => {
      const el = document.createElement('div');
      el.className = 'tab' + (t.id === activeId ? ' active' : '');
      el.setAttribute('role', 'tab');
      el.setAttribute('aria-selected', t.id === activeId ? 'true' : 'false');
      el.tabIndex = 0;

      const title = document.createElement('span');
      title.className = 'tab-title';
      title.textContent = t.title;

      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'tab-close';
      close.setAttribute('aria-label', 'Close tab');
      close.textContent = '×';
      close.addEventListener('click', (e) => {
        e.stopPropagation();
        closeTab(t.id);
      });

      el.appendChild(title);
      el.appendChild(close);
      el.addEventListener('click', () => activateTab(t.id));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activateTab(t.id);
        }
      });

      t.tabEl = el;
      tabstripEl.appendChild(el);
    });

    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'tab-add';
    add.setAttribute('aria-label', 'New tab');
    add.textContent = '+';
    add.addEventListener('click', () => {
      const t = createTab();
      renderTabs();
      activateTab(t.id);
      urlInput.focus();
    });
    tabstripEl.appendChild(add);
  }

  function syncChrome() {
    const tab = activeTab();
    const url = tab ? currentUrl(tab) : '';
    if (document.activeElement !== urlInput) urlInput.value = rcCloakIsOn() ? (rc.cloak.url || '') : url;
    if (cleanInput && document.activeElement !== cleanInput) cleanInput.value = url;
    backBtn.disabled = !(tab && tab.index > 0);
    reloadBtn.disabled = !(tab && tab.index >= 0);
    homeBtn.disabled = !tab;
    progressEl.classList.toggle('on', !!(tab && tab.loading));
    if (tab) startEl.classList.toggle('active', url === '');
    document.body.classList.toggle('on-start', !tab || url === '');
    if (!tab || url === '') {
      if (typeof paintRecentTiles === 'function') paintRecentTiles();
      if (typeof homePrefetchSoon === 'function') homePrefetchSoon();
    }
    if (aiOpen) updateAiContext();
  }

  function activateTab(id) {
    const prevTab = tabs.find((t) => t.id === activeId);
    if (prevTab && prevTab.id !== id && prevTab.ytOn) { prevTab.ytOn = false; ytLeaveYouTube(); }
    if (prevTab && prevTab.id !== id && prevTab.ttOn) { prevTab.ttOn = false; ttLeaveTikTok(); }
    if (prevTab && prevTab.id !== id) {
      // Pause videos in the tab you left so a Chromebook stays smooth and the old sound stops.
      try {
        const pd = prevTab.frame.contentDocument;
        if (pd) pd.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch (e) {} });
      } catch (e) {}
    }
    activeId = id;
    tabs.forEach((t) => {
      const isActive = t.id === id;
      t.frame.classList.toggle('active', isActive);
      if (t.tabEl) {
        t.tabEl.classList.toggle('active', isActive);
        t.tabEl.setAttribute('aria-selected', isActive ? 'true' : 'false');
      }
    });
    syncChrome();
    const tab = activeTab();
    if (tab && tab.tabEl) {
      tab.tabEl.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    }
  }

  function closeTab(id) {
    const idx = tabs.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const tab = tabs[idx];
    tab.loadSeq++;
    if (tab.ytOn) { tab.ytOn = false; ytLeaveYouTube(); }
    if (tab.ttOn) { tab.ttOn = false; ttLeaveTikTok(); }
    if (tab.frame.parentNode) tab.frame.parentNode.removeChild(tab.frame);
    tabs.splice(idx, 1);

    if (!tabs.length) {
      const fresh = createTab();
      activeId = fresh.id;
    } else if (activeId === id) {
      activeId = tabs[Math.min(idx, tabs.length - 1)].id;
    }
    renderTabs();
    activateTab(activeId);
  }

  function loadUrl(tab, url) {
    try {
      const hu = new URL(url);
      const hh = hu.hostname.toLowerCase().replace(/^www\./, '');
      if (hh === 'scottgames.com') url = 'https://fnaffree.io/';
      else if (hh === 'newgrounds.com' && /\/portal\/view\/770371/.test(hu.pathname)) url = 'https://www.crazygames.com/game/friday-night-funkin';
    } catch (e) {}
    if (tab.ytOn) { tab.ytOn = false; ytLeaveYouTube(); }
    if (tab.ttOn) { tab.ttOn = false; ttLeaveTikTok(); }
    const seq = ++tab.loadSeq;
    tab.gameFrame = false;
    tab.loading = true;
    tab.rawHtml = null;
    tab.pageUrl = url;
    tab.title = 'Loading…';
    renderTabs();
    if (tab.id === activeId) startEl.classList.remove('active');
    syncChrome();

    // Minecraft and Fortnite are under maintenance and cannot be opened any way.
    const maint = xiesMaintFor(url);
    if (maint) {
      tab.loading = false;
      tab.rawHtml = null;
      tab.gameFrame = false;
      tab.title = maint.name;
      ensureSandboxFrame(tab);
      tab.frame.removeAttribute('src');
      tab.frame.srcdoc = maintDoc(maint.name, maint.note);
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
      return;
    }

    const yt = parseYouTube(url);
    if (yt) {
      tab.loading = false;
      tab.title = 'YouTube';
      tab.rawHtml = null;
      tab.pageUrl = url;
      loadYouTube(tab, yt);
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
      return;
    }

    // Fortnite.com loops its Epic login redirects when a server fetches it (Cloudflare error),
    // so Fortnite opens straight in the browser where its own login works.
    try {
      const fh = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
      if (fh === 'fortnite.com' || fh.endsWith('.fortnite.com')) {
        tab.loading = false;
        tab.title = 'Fortnite';
        tab.rawHtml = null;
        tab.gameFrame = false;
        ensureSandboxFrame(tab);
        const f = tab.frame;
        f.removeAttribute('srcdoc');
        f.removeAttribute('sandbox');
        f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
        f.setAttribute('allowfullscreen', '');
        f.allowFullscreen = true;
        f.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');
        f.src = url;
        renderTabs();
        if (tab.id === activeId) activateTab(tab.id);
        else syncChrome();
        return;
      }
    } catch (e) {}

    const yh = parseYouTubeHome(url);
    if (yh) {
      loadYouTubeHub(tab, yh.query);
      return;
    }

    const ysr = parseYouTubeResults(url);
    if (ysr) {
      loadYouTubeHub(tab, ysr.query);
      return;
    }

    const tt = parseTikTok(url);
    if (tt) {
      tab.loading = false;
      tab.title = 'TikTok';
      tab.rawHtml = null;
      tab.pageUrl = url;
      tab.ttOn = true;
      ttEnterTikTok();
      loadEmbed(tab, embedUrl('https://www.tiktok.com/embed/v2/' + encodeURIComponent(tt.id)));
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
      return;
    }

    if (isTikTokUrl(url)) {
      tab.ttOn = true;
      ttEnterTikTok();
      const prof = tiktokProfileOf(url);
      let tpath = '/';
      try { tpath = new URL(url).pathname || '/'; } catch (e) {}
      if (!prof && tpath !== '/' && tpath !== '' && tpath !== '/index.html' && tpath.indexOf('/@') !== 0 && serverUsable()) {
        // Login, For You, explore and the other real TikTok pages open the real TikTok inside Xies,
        // so you can log in to your own account and watch your own popular For You.
        tab.loading = false;
        tab.title = 'TikTok';
        tab.rawHtml = null;
        tab.pageUrl = url;
        tab.proxyTried = [];
        tab.proxyGotReport = false;
        loadProxiedPage(tab, url, seq);
        renderTabs();
        if (tab.id === activeId) activateTab(tab.id);
        else syncChrome();
        return;
      }
      if (prof) {
        loadTikTokProfile(tab, prof, url, seq);
      } else {
        tab.loading = false;
        tab.rawHtml = null;
        tab.pageUrl = url;
        tab.title = 'TikTok';
        ensureSandboxFrame(tab);
        tab.frame.srcdoc = tiktokHubDoc(url, seq);
        renderTabs();
        if (tab.id === activeId) activateTab(tab.id);
        else syncChrome();
        loadTikTokHubFeed(tab, seq, url);
      }
      return;
    }

    const tw = parseTwitch(url);
    if (tw) {
      tab.loading = false;
      tab.title = 'Twitch';
      tab.rawHtml = null;
      tab.pageUrl = url;
      const twUrl = 'https://player.twitch.tv/?' + (tw.type === 'video' ? 'video=' : 'channel=') +
        encodeURIComponent(tw.id) + '&parent=' + encodeURIComponent(location.hostname) + '&autoplay=true';
      loadEmbed(tab, embedUrl(twUrl));
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
      return;
    }

    const kk = parseKick(url);
    if (kk) {
      tab.loading = false;
      tab.title = 'Kick';
      tab.rawHtml = null;
      tab.pageUrl = url;
      loadEmbed(tab, embedUrl('https://player.kick.com/' + encodeURIComponent(kk.id)));
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
      return;
    }

    const sinfo = searchInfo(url);
    if (sinfo) {
      loadSearchPage(tab, url, sinfo);
      return;
    }

    // Any other Google page (the Google home page, Maps, Drive and so on) opens straight
    // from your device too, so Google never stops it on its robot check.
    try {
      const ghh = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
      if (ghh === 'google.com' || ghh.endsWith('.google.com')) {
        tab.title = 'Google';
        loadGoogleDirect(tab, url);
        return;
      }
    } catch (e) {}

    if (adoptPreloadedFrame(tab, url, seq)) return;

    const srv = serverUsable();
    const appHost = appHostOf(url);
    if (srv) {
      tab.loading = false;
      tab.title = APP_NAMES[appHost] || (function () { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return 'Page'; } })();
      tab.rawHtml = null;
      tab.pageUrl = url;
      tab.proxyTried = [];
      tab.proxyGotReport = false;
      loadProxiedPage(tab, url, seq);
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
      return;
    }

    const mv = parseArchiveMovie(url);
    if (mv) {
      tab.loading = false;
      tab.title = 'Movie';
      tab.rawHtml = null;
      tab.pageUrl = url;
      loadEmbed(tab, embedUrl('https://archive.org/embed/' + encodeURIComponent(mv.id)));
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
      return;
    }

    const home = appHomeInfo(url);
    if (home) {
      ensureSandboxFrame(tab);
      tab.loading = false;
      tab.title = home.name;
      tab.rawHtml = null;
      tab.pageUrl = url;
      tab.frame.srcdoc = appSearchDoc(home);
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
      return;
    }

    const cached = pageCache.get(url);
    if (cached) {
      ensureSandboxFrame(tab);
      tab.loading = false;
      tab.title = extractTitle(cached, url);
      tab.rawHtml = cached;
      tab.pageUrl = url;
      tab.frame.srcdoc = prepareHtml(cached, url, blockAds, blockPopups);
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
      watchBlankPage(tab, seq, url);
      return;
    }

    ensureSandboxFrame(tab);
    tab.frame.srcdoc = LOADING_DOC;
    fetchViaProxy(url).then((html) => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      pageCache.set(url, html);
      if (pageCache.size > 20) pageCache.delete(pageCache.keys().next().value);
      tab.title = extractTitle(html, url);
      tab.rawHtml = html;
      tab.pageUrl = url;
      tab.frame.srcdoc = isBlackApp(url, html) ? appFallbackDoc(url, html) : prepareHtml(html, url, blockAds, blockPopups);
      tab.loading = false;
      tileBarState(url, 'done');
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
      watchBlankPage(tab, seq, url);
    }).catch((err) => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      showLoadError(tab, url, seq, err);
    });
  }

  function loadProxiedPage(tab, url, seq) {
    const tried = tab.proxyTried || (tab.proxyTried = []);
    const up = healthyServers().slice().sort((a, b) => (serverHealth[a] ? serverHealth[a].ms : 9999) - (serverHealth[b] ? serverHealth[b].ms : 9999));
    const next = up.find((s) => tried.indexOf(s) < 0);
    if (!next) {
      proxiedFallback(tab, url, seq);
      return true;
    }
    tried.push(next);
    tab.proxyGotReport = false;
    const target = xiesPageUrl(next, url);
    loadEmbed(tab, target, true);
    let loaded = false;
    const tryNext = () => {
      if (tab.loadSeq !== seq || !tabs.includes(tab) || tab.proxyGotReport) return;
      if (String(tab.frame.getAttribute('src') || '') !== target) return;
      loadProxiedPage(tab, url, seq);
    };
    try {
      tab.frame.addEventListener('load', () => {
        try { if (String(tab.frame.src) === target) loaded = true; } catch (e) {}
        if (!loaded) return;
        // A real page that loaded from the Xies Server reports back through its own script.
        // An error page from the server (Bad gateway, a block page) never reports, so Xies
        // moves on to the next server instead of stopping on the error page.
        setTimeout(tryNext, 1600);
      }, { once: true });
    } catch (e) {}
    setTimeout(() => {
      if (tab.loadSeq !== seq || !tabs.includes(tab) || tab.proxyGotReport) return;
      if (String(tab.frame.getAttribute('src') || '') !== target) return;
      // This Xies Server did not answer in time: retry automatically on the next one before any error shows.
      loadProxiedPage(tab, url, seq);
    }, cbModeOn() ? 4500 : 5500);
    return true;
  }
  function proxiedFallback(tab, url, seq) {
    if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
    if (!/^https?:\/\//i.test(url)) {
      showLoadError(tab, url, seq, new Error('All Xies Servers and free relays failed or timed out.'));
      return;
    }
    const cached = pageCache.get(url);
    if (cached) {
      renderFetchedPage(tab, url, seq, cached);
      return;
    }
    ensureSandboxFrame(tab);
    tab.frame.srcdoc = LOADING_DOC;
    fetchViaProxy(url).then((html) => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      renderFetchedPage(tab, url, seq, html);
    }).catch((err) => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      showLoadError(tab, url, seq, err);
    });
  }
  function renderFetchedPage(tab, url, seq, html) {
    if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
    pageCache.set(url, html);
    if (pageCache.size > 36) pageCache.delete(pageCache.keys().next().value);
    tab.title = extractTitle(html, url);
    tab.rawHtml = html;
    tab.pageUrl = url;
    tab.loading = false;
    ensureSandboxFrame(tab);
    tab.frame.srcdoc = prepareHtml(html, url, blockAds, blockPopups);
    tileBarState(url, 'done');
    renderTabs();
    if (tab.id === activeId) activateTab(tab.id);
    else syncChrome();
    watchBlankPage(tab, seq, url);
  }
  function showLoadError(tab, url, seq, err) {
    if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
    tab.title = 'Can\u2019t load';
    tab.loading = false;
    ensureSandboxFrame(tab);
    tab.frame.srcdoc = errorDoc(url, err);
    tileBarState(url, 'fail');
    renderTabs();
    if (tab.id === activeId) activateTab(tab.id);
    else syncChrome();
  }

  function watchBlankPage(tab, seq, url) {
    setTimeout(() => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      try {
        const doc = tab.frame.contentDocument;
        if (!doc || !doc.body) return;
        const txt = String(doc.body.innerText || doc.body.textContent || '').trim();
        const media = doc.querySelector('canvas,img,video,svg,iframe,object,embed,input,button');
        if (txt.length >= 2 || media) return;
        if (tab.blankRetriedFor === url) return;
        tab.blankRetriedFor = url;
        const srvPage = serverUsable();
        if (srvPage && (tab.frame.getAttribute('src') || '').indexOf(srvPage + '/p/') === 0) {
          // The Xies Server page came up blank: try the free relays' copy of the page.
          proxiedFallback(tab, url, seq);
        } else if (srvPage) {
          tab.loading = false;
          renderTabs();
          loadEmbed(tab, xiesPageUrl(srvPage, url), true);
          if (tab.id === activeId) activateTab(tab.id);
          else syncChrome();
        } else {
          loadUrl(tab, url);
        }
      } catch (e) {}
    }, 4200);
  }

  function shouldOpenDirect(url) {
    if (!url) return false;
    if (parseYouTube(url)) return false;
    try {
      const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
      for (const d of DIRECT_HOSTS) {
        if (host === d || host.endsWith('.' + d)) return true;
      }
    } catch (e) {}
    return false;
  }

  function tryOpenDirectApp(url) {
    if (!shouldOpenDirect(url)) return false;
    let w = null;
    try {
      w = window.open(url, '_blank');
    } catch (e) {}
    if (!w) return false;
    try { w.opener = null; } catch (e) {}
    return true;
  }

  function navigateTab(tab, url, replace) {
    if (!url) return;
    if (replace && tab.index >= 0) {
      tab.history[tab.index] = url;
    } else {
      tab.history = tab.history.slice(0, tab.index + 1);
      tab.history.push(url);
      tab.index = tab.history.length - 1;
    }
    recordRecentSite(url, '');
    if (/^https?:\/\//i.test(url)) tileBarState(url, 'loading');
    loadUrl(tab, url);
  }

  // ===== Start screen: glowing cursive purple wordmark, big search bar, rounded-square tiles =====
  (function xiesStartStyle() {
    if (document.getElementById('xies-start-style')) return;
    const st = document.createElement('style');
    st.id = 'xies-start-style';
    st.textContent =
      '.start{background:radial-gradient(760px 480px at 50% -12%, #2b1443 0%, #130a21 48%, #07060d 100%);padding:44px 16px 40px}' +
      'body.has-bg .start{background:linear-gradient(180deg,rgba(27,13,48,.93),rgba(8,5,16,.96));-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}' +
      '.start-inner{max-width:820px}' +
      '@font-face{font-family:"Xies Script";font-style:normal;font-weight:400;font-display:swap;src:url("/ai/fonts/greatvibes.ttf") format("truetype")}' +
      '.start-logo{margin-top:7vh;font-family:"Xies Script","Snell Roundhand","Brush Script MT","Segoe Script","Lucida Handwriting",cursive;font-style:normal;font-weight:700;font-size:clamp(3.8rem,12.5vw,7.2rem);line-height:1.12;letter-spacing:0;color:#f7e8ff;text-shadow:0 0 18px rgba(232,121,249,.9),0 0 48px rgba(168,85,247,.75),0 0 100px rgba(124,58,237,.6);padding-bottom:.14em}' +
      '.start-sub,.guest-chip{display:none!important}' +
      '.xies-start-search{display:flex;align-items:center;gap:12px;width:100%;max-width:620px;height:62px;margin:14px auto 36px;padding:0 22px;border-radius:22px;background:linear-gradient(180deg,rgba(56,34,92,.9),rgba(24,15,44,.92));border:1px solid rgba(192,132,252,.4);box-shadow:0 16px 44px rgba(76,29,149,.4),inset 0 1px 0 rgba(255,255,255,.09)}' +
      '.xies-start-search:focus-within{border-color:rgba(233,213,255,.9);box-shadow:0 0 0 4px rgba(168,85,247,.2),0 18px 48px rgba(76,29,149,.55)}' +
      '.xies-start-search svg{flex:none;width:22px;height:22px;color:#d8b4fe}' +
      '.xies-start-search input{flex:1;min-width:0;height:100%;border:0;background:transparent;color:#f5edff;font:500 1.08rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;outline:none}' +
      '.xies-start-search input::placeholder{color:#a78bda}' +
      '.tiles{grid-template-columns:repeat(6,minmax(0,1fr));gap:22px 12px;margin-top:4px}' +
      '.tile{background:transparent;border:0;border-radius:0;padding:0;gap:9px;color:#f3edff;font-size:.76rem;font-weight:600}' +
      '.tile:active{transform:scale(.96)}' +
      '.tile-icon{position:relative;width:62px;height:62px;border-radius:18px;font-size:1.5rem;font-weight:800;border:1px solid rgba(255,255,255,.14);box-shadow:0 12px 26px rgba(8,3,22,.55),inset 0 1px 0 rgba(255,255,255,.24)}' +
      '.tile-letter{position:relative;z-index:1}' +
      '.app-cover{object-fit:contain;border-radius:0;filter:drop-shadow(0 3px 8px rgba(0,0,0,.45))}' +
      '.tile-icon .app-cover{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2;width:62%;height:62%}' +
      '.tile>span:last-child{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.explore{gap:8px;margin-top:34px}' +
      '.explore-btn{background:rgba(88,28,135,.34);border:1px solid rgba(168,85,247,.32);color:#d9c8f7;padding:8px 13px;font-size:.74rem}' +
      '.explore-btn:active{transform:scale(.97);background:rgba(126,34,206,.48)}' +
      '.start{overflow-y:auto!important;touch-action:pan-y;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;scroll-behavior:auto!important}' +
      '.start-inner{padding-bottom:8px}' +
      '.tile-bar{position:absolute;left:8px;right:8px;bottom:6px;z-index:3;height:3px;border-radius:999px;background:rgba(10,5,20,.42);overflow:hidden;opacity:0;transition:opacity .25s;pointer-events:none}' +
      '.tile.loading .tile-bar,.tile.done .tile-bar{opacity:1}' +
      '.tile-bar i{display:block;height:100%;width:32%;border-radius:999px;background:linear-gradient(90deg,#c084fc,#f0abfc);opacity:0}' +
      '.tile.loading .tile-bar i{opacity:1;animation:tileBarMove .9s ease-in-out infinite alternate}' +
      '.tile.done .tile-bar i{width:100%;opacity:1;animation:none;transition:width .16s linear}' +
      '@keyframes tileBarMove{from{transform:translateX(-45%)}to{transform:translateX(260%)}}' +
      '#xiesPreloadHost{position:fixed;left:0;top:0;width:0;height:0;overflow:hidden;opacity:0;pointer-events:none;z-index:-1}' +
      // Preloaded pages live right in the Xies page from the start: a frame that is moved in the
      // page starts loading again, so opening a preloaded tile only shows its frame instead.
      '.xies-preload-frame{position:absolute;left:0;top:0;width:100%;height:100%;border:0;visibility:hidden;opacity:0;pointer-events:none;z-index:0}' +
      '.recent-head{margin:26px 0 10px;text-align:left;font-size:.7rem;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#b39ddb}' +
      '#recentTiles{margin-top:0}' +
      '.start-note{color:#b9a3d6;font-size:.72rem;margin:24px auto 0;max-width:420px}' +
      '@media (max-width:640px){.tiles{grid-template-columns:repeat(4,minmax(0,1fr));gap:16px 8px}.tile{font-size:.68rem}.tile-icon{width:54px;height:54px;border-radius:16px;font-size:1.32rem}.xies-start-search{height:56px;border-radius:18px;padding:0 16px;margin-bottom:28px}.xies-start-search input{font-size:.98rem}}' +
      '@media (max-width:420px){.tiles{grid-template-columns:repeat(3,minmax(0,1fr))}.tile{font-size:.62rem}.tile-icon{width:50px;height:50px;border-radius:15px;font-size:1.2rem}}';
    document.head.appendChild(st);
  })();
  (function xiesStartSearch() {
    const host = tilesEl && tilesEl.parentNode;
    if (!host || document.getElementById('startSearchForm')) return;
    const form = document.createElement('form');
    form.className = 'xies-start-search';
    form.id = 'startSearchForm';
    form.setAttribute('autocomplete', 'off');
    form.setAttribute('role', 'search');
    form.setAttribute('aria-label', 'Search or enter URL');
    form.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">' +
      '<circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.6-3.6"></path></svg>' +
      '<input id="startSearchInput" type="text" inputmode="url" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Search or enter URL" aria-label="Search or enter URL">';
    host.insertBefore(form, tilesEl);
    const input = form.querySelector('input');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = String(input.value || '').trim();
      if (!v) return;
      const tab = activeTab();
      if (!tab) return;
      const url = cleanUrlFor(v);
      if (!url) return;
      input.value = '';
      try { input.blur(); } catch (err) {}
      navigateTab(tab, url);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        input.value = '';
        input.blur();
      }
    });
  })();

  // Real app covers for tiles and game cards, loaded through the Xies Server when it is available.
  function appIconList(rawUrl) {
    let host = '';
    try { host = new URL(rawUrl).hostname.replace(/^www\./, ''); } catch (e) { host = ''; }
    if (!host) return [];
    const base = [
      'https://www.google.com/s2/favicons?sz=128&domain=' + encodeURIComponent(host),
      'https://icons.duckduckgo.com/ip3/' + host + '.ico'
    ];
    const out = base.slice();
    const srv = serverUsable();
    if (srv) base.forEach((u) => out.push(xiesFetchUrl(srv, u)));
    return out;
  }
  function addAppCover(el, rawUrl, placeholder) {
    const list = appIconList(rawUrl);
    if (!list.length) return;
    let i = 0;
    const next = () => {
      if (i >= list.length) return;
      const img = document.createElement('img');
      img.className = 'app-cover';
      img.alt = '';
      // On a Chromebook the covers around the screen (the Games hub, movies and the rest) only
      // load when they scroll in, so opening them stays as quick as on a phone.
      try { img.loading = cbModeOn() ? 'lazy' : 'eager'; } catch (e) { img.loading = 'eager'; }
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('load', () => {
        if (img.naturalWidth > 1) {
          if (placeholder) placeholder.style.visibility = 'hidden';
          el.appendChild(img);
        } else {
          next();
        }
      });
      img.addEventListener('error', () => {
        if (img.parentNode) img.parentNode.removeChild(img);
        next();
      });
      img.src = list[i++];
    };
    next();
  }

  // ===== Start tiles: loading bar, recent sites and background prefetch =====
  const startTileEls = {};
  const tilePrefetchAt = {};
  function startTileKey(url) {
    try {
      const u = new URL(url);
      return (u.protocol + '//' + u.hostname.replace(/^www\./, '') + u.pathname.replace(/\/+$/, '')).toLowerCase();
    } catch (e) { return String(url || '').toLowerCase(); }
  }
  function tileBarState(url, state) {
    const key = startTileKey(url);
    const list = (startTileEls[key] || []).filter((el) => el && el.isConnected);
    if (!list.length) return;
    startTileEls[key] = list;
    list.forEach((b) => {
      const bar = b.querySelector('.tile-bar i');
      if (state === 'loading') {
        b.classList.remove('done');
        b.classList.add('loading');
        if (bar) bar.style.width = '';
        return;
      }
      b.classList.remove('loading');
      if (state === 'done') {
        if (bar) bar.style.width = '100%';
        b.classList.add('done');
        setTimeout(() => {
          b.classList.remove('done');
          if (bar) bar.style.width = '';
        }, 850);
      } else {
        b.classList.remove('done');
        if (bar) bar.style.width = '';
      }
    });
  }
  function makeStartTile(item) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tile';
    const ic = document.createElement('span');
    ic.className = 'tile-icon';
    ic.style.background = item.color || 'linear-gradient(135deg,#4c1d95,#7c3aed)';
    const letter = document.createElement('b');
    letter.className = 'tile-letter';
    letter.textContent = item.letter || String(item.name || '?').charAt(0).toUpperCase();
    ic.appendChild(letter);
    if (item.url) addAppCover(ic, item.url, letter);
    const bar = document.createElement('span');
    bar.className = 'tile-bar';
    bar.setAttribute('aria-hidden', 'true');
    bar.appendChild(document.createElement('i'));
    ic.appendChild(bar);
    const label = document.createElement('span');
    label.textContent = item.name;
    b.appendChild(ic);
    b.appendChild(label);
    b.addEventListener('click', () => {
      if (item.action === 'music') {
        openMusic(true);
        return;
      }
      if (item.action === 'games') {
        openGames(true);
        return;
      }
      if (item.action === 'movies') {
        openMovies(true);
        return;
      }
      if (item.action === 'sound') {
        openSound(true);
        return;
      }
      if (item.action === 'ai') {
        openFreeMilkAI();
        return;
      }
      const tab = activeTab();
      if (!tab || !item.url) return;
      tileBarState(item.url, 'loading');
      navigateTab(tab, item.url);
    });
    if (item.url) {
      const key = startTileKey(item.url);
      (startTileEls[key] || (startTileEls[key] = [])).push(b);
    }
    return b;
  }

  // Quick link tiles
  QUICK_LINKS.forEach((item) => {
    tilesEl.appendChild(makeStartTile(item));
  });

  // Recently opened sites: same tiles, prefetched in the background.
  let recentWrapEl = null;
  let recentTilesEl = null;
  function ensureRecentWrap() {
    if (recentWrapEl) return recentWrapEl;
    if (!tilesEl || !tilesEl.parentNode) return null;
    const wrap = document.createElement('div');
    wrap.id = 'recentWrap';
    const head = document.createElement('div');
    head.className = 'recent-head';
    head.textContent = 'Recently opened';
    const grid = document.createElement('div');
    grid.className = 'tiles';
    grid.id = 'recentTiles';
    wrap.appendChild(head);
    wrap.appendChild(grid);
    const host = tilesEl.parentNode;
    const explore = host.querySelector('.explore');
    if (explore) host.insertBefore(wrap, explore);
    else if (tilesEl.nextSibling) host.insertBefore(wrap, tilesEl.nextSibling);
    else host.appendChild(wrap);
    recentWrapEl = wrap;
    recentTilesEl = grid;
    return wrap;
  }
  function paintRecentTiles() {
    const wrap = ensureRecentWrap();
    if (!wrap || !recentTilesEl) return;
    const list = recentSites();
    const key = list.map((s) => s.url).join('|');
    if (wrap.getAttribute('data-key') === key) return;
    wrap.setAttribute('data-key', key);
    recentTilesEl.textContent = '';
    if (!list.length) {
      wrap.style.display = 'none';
      return;
    }
    wrap.style.display = 'block';
    list.forEach((s) => {
      const name = (s.title && s.title.length <= 20) ? s.title : s.host;
      const tile = makeStartTile({ name: name, url: s.url, letter: s.host.charAt(0).toUpperCase() });
      recentTilesEl.appendChild(tile);
    });
  }
  paintRecentTiles();

  // Background preload: load each tile's page through a Xies Server in a hidden frame, two at a
  // time. Tapping the tile adopts that frame, so it opens instantly, and each tile shows a
  // short loading bar while its page loads.
  const preloadFrames = new Map();
  const preloadQueue = [];
  const preloadQueued = {};
  let preloadRunning = 0;
  const PRELOAD_WORKERS = 2;
  const PRELOAD_MAX = 8;
  const preloadHostEl = document.createElement('div');
  preloadHostEl.id = 'xiesPreloadHost';
  document.body.appendChild(preloadHostEl);
  function prefetchableUrl(url) {
    if (!/^https:\/\//i.test(String(url || ''))) return false;
    const host = siteHostOf(url);
    if (!host || host === location.hostname) return false;
    if (searchUrlLike(url)) return false;
    if (parseYouTube(url) || parseYouTubeHome(url) || parseYouTubeResults(url)) return false;
    if (parseTikTok(url) || isTikTokUrl(url)) return false;
    if (parseTwitch(url) || parseKick(url) || parseArchiveMovie(url)) return false;
    try { if (xiesMaintFor(url)) return false; } catch (e) {}
    return true;
  }
  function removePreload(key) {
    const item = preloadFrames.get(key);
    if (!item) return;
    preloadFrames.delete(key);
    if (preloadQueued[key] === 'done') preloadQueued[key] = '';
    if (item.iframe && item.iframe.parentNode) item.iframe.parentNode.removeChild(item.iframe);
  }
  function evictOldestPreload() {
    if (!preloadFrames.size) return false;
    let victim = '';
    for (const entry of preloadFrames) {
      if (entry[1].state === 'ready') { victim = entry[0]; break; }
    }
    if (!victim) victim = preloadFrames.keys().next().value;
    removePreload(victim);
    return true;
  }
  function preloadHTMLFallback(url) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve('');
    const cached = pageCache.get(url);
    if (cached) return Promise.resolve(cached);
    const fast = fastCache.get(url);
    if (fast && fast.html && Date.now() - fast.t < 300000) return Promise.resolve(fast.html);
    return fetchViaProxy(url).then((html) => (html && html.length > 40 ? html : '')).catch(() => '');
  }
  function queueTilePrefetch(url) {
    if (!prefetchableUrl(url)) return;
    const key = startTileKey(url);
    if (preloadQueued[key]) return;
    preloadQueued[key] = 'queued';
    preloadQueue.push({ url: url, key: key });
    runTilePrefetch();
  }
  function runTilePrefetch() {
    while (preloadRunning < PRELOAD_WORKERS && preloadQueue.length) {
      const job = preloadQueue.shift();
      if (preloadFrames.has(job.key)) { preloadQueued[job.key] = 'done'; continue; }
      const srv = serverUsable();
      preloadRunning++;
      tileBarState(job.url, 'loading');
      if (!srv) {
        // No Xies Server right now: fetch the HTML through the free relays and keep it ready.
        preloadHTMLFallback(job.url).then((html) => {
          preloadRunning--;
          if (html) {
            pageCache.set(job.url, html);
            if (pageCache.size > 36) pageCache.delete(pageCache.keys().next().value);
            preloadQueued[job.key] = 'done';
            tilePrefetchAt[job.key] = Date.now();
            tileBarState(job.url, 'done');
          } else {
            preloadQueued[job.key] = '';
            tileBarState(job.url, 'fail');
          }
          setTimeout(runTilePrefetch, 160);
        });
        continue;
      }
      let guard = 0;
      while (preloadFrames.size >= PRELOAD_MAX && guard < PRELOAD_MAX + 2) {
        guard++;
        if (!evictOldestPreload()) break;
      }
      const frame = document.createElement('iframe');
      frame.className = 'xies-preload-frame';
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads allow-pointer-lock allow-orientation-lock allow-presentation allow-storage-access-by-user-activation');
      frame.setAttribute('title', 'Preloaded page');
      frame.setAttribute('tabindex', '-1');
      frame.setAttribute('aria-hidden', 'true');
      frame.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
      frame.setAttribute('allowfullscreen', '');
      frame.allowFullscreen = true;
      frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      const item = { key: job.key, url: job.url, iframe: frame, state: 'loading', title: '', servers: [srv] };
      preloadFrames.set(job.key, item);
      preloadQueued[job.key] = 'done';
      let finished = false;
      let reportTimer = null;
      const markReady = () => {
        if (preloadFrames.get(job.key) !== item) return;
        if (reportTimer) { clearTimeout(reportTimer); reportTimer = null; }
        if (item.state === 'ready') return;
        item.state = 'ready';
        tilePrefetchAt[job.key] = Date.now();
        tileBarState(job.url, 'done');
      };
      item.onReport = markReady;
      const drop = () => {
        if (preloadFrames.get(job.key) !== item) return;
        removePreload(job.key);
        preloadQueued[job.key] = '';
        tileBarState(job.url, 'fail');
        setTimeout(runTilePrefetch, 160);
      };
      const finish = (ok) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        preloadRunning--;
        if (preloadFrames.get(job.key) !== item) {
          setTimeout(runTilePrefetch, 120);
          return;
        }
        if (!ok) { drop(); return; }
        item.loaded = true;
        if (item.state === 'ready') { setTimeout(runTilePrefetch, 160); return; }
        // A page that loaded from the Xies Server reports back through its own script, so only a
        // real page is marked ready. An error page or a block page never reports and is dropped,
        // so tapping the tile loads it again the normal way instead of opening the error.
        reportTimer = setTimeout(() => { if (item.state !== 'ready') drop(); }, 1800);
        setTimeout(runTilePrefetch, 160);
      };
      frame.addEventListener('load', () => finish(true));
      const timer = setTimeout(() => finish(false), cbModeOn() ? 9000 : 11000);
      frame.src = xiesPageUrl(srv, job.url);
      // The frame lives in the page from the start, so opening it never moves it in the page
      // (a moved iframe starts loading again) and the page that was preloaded stays loaded.
      viewportEl.appendChild(frame);
    }
  }
  function claimPreloadedFrame(url) {
    const key = startTileKey(url);
    const item = preloadFrames.get(key);
    if (!item) return null;
    preloadFrames.delete(key);
    preloadQueued[key] = '';
    if (!item.iframe || !item.iframe.parentNode) return null;
    // A page that is still loading is handed over as it is: it keeps loading in the tab, so
    // tapping an app never loads it again from the start.
    return item;
  }
  function adoptPreloadedFrame(tab, url, seq) {
    const item = claimPreloadedFrame(url);
    if (!item) return false;
    const frame = item.iframe;
    const ready = item.state === 'ready' || item.loaded === true;
    frame.className = 'frame';
    frame.removeAttribute('title');
    frame.removeAttribute('tabindex');
    frame.removeAttribute('aria-hidden');
    const old = tab.frame;
    if (old && old !== frame && old.parentNode) old.parentNode.removeChild(old);
    // The preloaded frame already lives in the page, so it is shown where it is and the page
    // that was preloaded stays loaded (moving a frame would load it again from the start).
    if (frame.parentNode !== viewportEl) viewportEl.appendChild(frame);
    tab.frame = frame;
    tab.loading = !ready;
    tab.rawHtml = null;
    tab.title = item.title || siteHostOf(url) || 'Page';
    tab.pageUrl = url;
    tab.proxyGotReport = item.state === 'ready';
    tab.proxyTried = (item.servers || []).slice();
    tileBarState(url, 'done');
    if (!ready) {
      try {
        frame.addEventListener('load', () => {
          if (tab.frame !== frame) return;
          tab.loading = false;
          renderTabs();
          if (tab.id === activeId) syncChrome();
          setTimeout(runTilePrefetch, 120);
        }, { once: true });
      } catch (e) {}
    }
    renderTabs();
    if (tab.id === activeId) activateTab(tab.id);
    else syncChrome();
    setTimeout(runTilePrefetch, 100);
    return true;
  }
  function startHomePrefetch() {
    const seen = {};
    const add = (url) => {
      if (!prefetchableUrl(url)) return false;
      const k = startTileKey(url);
      if (seen[k]) return false;
      seen[k] = true;
      queueTilePrefetch(url);
      return true;
    };
    recentSites().slice(0, 3).forEach((s) => add(s.url));
    let added = 0;
    QUICK_LINKS.forEach((item) => {
      if (added >= 8 || !item.url || item.action) return;
      if (add(item.url)) added++;
    });
    // Warm the YouTube hub list and the TikTok feed too, so they open already fully loaded.
    try {
      if (!ytCache.has('trend:')) ytVideos('').catch(() => {});
    } catch (e) {}
    try {
      if (typeof tiktokFeedList === 'function' && (!ttFeedCache || Date.now() - ttFeedCache.t > 120000)) {
        tiktokFeedList('').catch(() => {});
      }
    } catch (e) {}
  }
  let homePrefetchAt = 0;
  function homePrefetchSoon() {
    if (Date.now() - homePrefetchAt < 12000) return;
    homePrefetchAt = Date.now();
    setTimeout(startHomePrefetch, 400);
  }
  window.addEventListener('online', () => { setTimeout(startHomePrefetch, 600); });
  window.addEventListener('offline', () => {
    Object.keys(preloadQueued).forEach((k) => { if (preloadQueued[k] === 'queued') preloadQueued[k] = ''; });
    preloadQueue.length = 0;
  });

  document.querySelectorAll('.explore-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.id === 'exploreMusic') {
        openMusic(true);
        return;
      }
      if (btn.id === 'exploreEffects') {
        openSound(true);
        return;
      }
      if (btn.id === 'exploreReviews') {
        openReview(true);
        return;
      }
      if (btn.id === 'exploreSound') {
        openSound(true);
        return;
      }
      if (btn.id === 'exploreMovies') {
        openMovies(true);
        return;
      }
      if (btn.id === 'exploreGames') {
        openGames(true);
        return;
      }
      if (btn.id === 'exploreFreeMilk') {
        openFreeMilkAI();
        return;
      }
      if (btn.id === 'exploreFix') {
        openFix(true);
        return;
      }
      if (btn.id === 'exploreRecloak') {
        openRecloak(true);
        return;
      }
      if (btn.id === 'exploreLooper') {
        openLooperPanel(true);
        return;
      }
      if (btn.id === 'exploreCbMode') {
        cbSetMode(!cbModeOn());
        return;
      }
      if (btn.textContent.trim().toLowerCase() === 'cheats') {
        openCheats();
        return;
      }
      const tab = activeTab();
      if (tab) navigateTab(tab, searchUrlFor(btn.getAttribute('data-q') || btn.textContent));
    });
  });

  function safeFixText(s) {
    let t = String(s || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 240);
    return safeWords(t);
  }

  function renderFixes() {
    if (!fixList) return;
    fixList.textContent = '';
    if (!fixes.length) {
      const empty = document.createElement('div');
      empty.className = 'review-item';
      empty.textContent = 'No fixes saved yet. Fixes you save stay on this device.';
      fixList.appendChild(empty);
      return;
    }
    fixes.forEach((f) => {
      const item = document.createElement('div');
      item.className = 'review-item';
      const strong = document.createElement('strong');
      strong.textContent = (f.area || 'Fix') + ' \u00b7 website fix';
      const body = document.createElement('div');
      body.textContent = f.text || '';
      item.appendChild(strong);
      item.appendChild(body);
      fixList.appendChild(item);
    });
  }

  // Xies sites: last recheck on 2026-12-19 from the owner's phone network through proxy.cors.dev.
  // ok = loaded through the relay; fail = did not load; unknown = not checked yet.
  const XIES_SITES = [
    ['Wikipedia', 'https://en.wikipedia.org/wiki/Main_Page', 'ok'],
    ['Bing', 'https://www.bing.com/', 'ok'],
    ['Hacker News', 'https://news.ycombinator.com/', 'ok'],
    ['W3Schools', 'https://www.w3schools.com/', 'ok'],
    ['MDN', 'https://developer.mozilla.org/', 'ok'],
    ['YouTube', 'https://www.youtube.com/', 'ok'],
    ['TikTok', 'https://www.tiktok.com/', 'ok'],
    ['Kick', 'https://kick.com/', 'ok'],
    ['Twitch', 'https://www.twitch.tv/', 'ok'],
    ['Roblox', 'https://www.roblox.com/', 'ok'],
    ['FNAF', 'https://fnaffree.io/', 'ok'],
    ['FNF', 'https://www.crazygames.com/game/friday-night-funkin', 'ok'],
    ['Fortnite', 'https://www.fortnite.com/', 'ok'],
    ['Minecraft', 'https://www.minecraft.net/', 'fail'],
    ['Example', 'https://example.com/', 'ok'],
    ['Poki', 'https://poki.com/', 'ok'],
    ['CrazyGames', 'https://www.crazygames.com/', 'ok'],
    ['Coolmath Games', 'https://www.coolmathgames.com/', 'ok'],
    ['Blooket', 'https://www.blooket.com/', 'ok'],
    ['Gimkit', 'https://www.gimkit.com/', 'ok'],
    ['Kahoot', 'https://kahoot.it/', 'ok'],
    ['Friv', 'https://www.friv.com/', 'unknown'],
    ['Y8', 'https://www.y8.com/', 'unknown'],
    ['Miniclip', 'https://www.miniclip.com/', 'unknown'],
    ['Silvergames', 'https://www.silvergames.com/', 'unknown'],
    ['Chess.com', 'https://www.chess.com/', 'unknown'],
    ['Krunker', 'https://krunker.io/', 'unknown'],
    ['1v1.LOL', 'https://1v1.lol/', 'unknown'],
    ['Shell Shockers', 'https://shellshock.io/', 'unknown'],
    ['Slither.io', 'https://slither.io/', 'unknown'],
    ['Agar.io', 'https://agar.io/', 'unknown']
  ];
  let siteStatus = {};
  try { siteStatus = JSON.parse(storageGet('xies_site_status') || '{}'); } catch (e) { siteStatus = {}; }
  if (!siteStatus || typeof siteStatus !== 'object') siteStatus = {};

  function siteState(name, base) {
    const rec = siteStatus[name];
    return rec && rec.state ? rec.state : base;
  }
  function siteReportText() {
    const ok = [], fail = [], unknown = [];
    XIES_SITES.forEach((s) => {
      const st = siteState(s[0], s[2]);
      (st === 'ok' ? ok : st === 'fail' ? fail : unknown).push(s[0]);
    });
    const checked = Object.keys(siteStatus).length;
    return 'The owner reports that none of the Xies sites load for them right now. ' +
      (checked
        ? 'Live check from this device: loaded through relay: ' + (ok.join(', ') || 'none') + '; failed: ' + (fail.join(', ') || 'none') + '.'
        : 'Last recheck from the owner\'s phone network (2026-12-19): loaded through relay: ' + (ok.join(', ') || 'none') + '; failed: ' + (fail.join(', ') || 'none') + '; not checked: ' + (unknown.join(', ') || 'none') + '.') +
      ' To fix Xies websites: use Fix Xies, reload Xies, clear the page cache, and try the sites again (school networks can block free relays, and the built-in Xies Servers get around that).';
  }
  function xiesFixContext() {
    return '\n\nXies websites for fixing: ' + siteReportText();
  }
  function renderSiteCheck() {
    if (!fixSites) return;
    fixSites.textContent = '';
    XIES_SITES.forEach((s) => {
      const st = siteState(s[0], s[2]);
      const item = document.createElement('div');
      item.className = 'review-item' + (st === 'ok' ? ' good' : st === 'fail' ? ' bad' : '');
      const strong = document.createElement('strong');
      strong.textContent = s[0] + ' \u00b7 ' + (st === 'ok' ? 'loaded through relay' : st === 'fail' ? 'failed' : 'not checked yet');
      const body = document.createElement('div');
      body.textContent = s[1];
      item.appendChild(strong);
      item.appendChild(body);
      fixSites.appendChild(item);
    });
  }
  async function checkXiesSites() {
    if (fixNote) fixNote.textContent = 'Checking all Xies sites through the free relays\u2026';
    const results = [];
    for (let i = 0; i < XIES_SITES.length; i += 6) {
      const batch = XIES_SITES.slice(i, i + 6);
      const got = await Promise.all(batch.map(async (s) => {
        try {
          const html = await fetchViaProxy(s[1]);
          return { name: s[0], state: html && html.length >= 20 ? 'ok' : 'fail', at: Date.now() };
        } catch (e) {
          return { name: s[0], state: 'fail', at: Date.now() };
        }
      }));
      got.forEach((r) => results.push(r));
    }
    siteStatus = {};
    results.forEach((r) => { siteStatus[r.name] = { state: r.state, at: r.at }; });
    storageSet('xies_site_status', JSON.stringify(siteStatus));
    renderSiteCheck();
    const okCount = results.filter((r) => r.state === 'ok').length;
    if (fixNote) fixNote.textContent = 'Site check finished: ' + okCount + ' loaded, ' + (results.length - okCount) + ' failed on this device. Tap Ask AI to fix it.';
  }
  function rcPlayFbiAnim() {
    const old = document.querySelector('.fbi-anim');
    if (old) old.remove();
    const wrap = document.createElement('div');
    wrap.className = 'fbi-anim out';
    wrap.setAttribute('aria-hidden', 'true');
    const total = 12;
    for (let i = 0; i < total; i++) {
      const shard = document.createElement('div');
      shard.className = 'fbi-shard';
      const a = i * 100 / total;
      const b = (i + 1) * 100 / total;
      shard.style.clipPath = 'polygon(' + (a - 4) + '% 0%, ' + (b + 4) + '% 0%, ' + (b - 4) + '% 100%, ' + (a + 4) + '% 100%)';
      const side = i < total / 2 ? -1 : 1;
      shard.style.setProperty('--tx', (side * (18 + Math.random() * 22)).toFixed(1) + 'vw');
      shard.style.setProperty('--ty', ((Math.random() * 2 - 1) * 26).toFixed(1) + 'vh');
      shard.style.setProperty('--tr', (side * (8 + Math.random() * 16)).toFixed(1) + 'deg');
      shard.style.animationDelay = (i * 0.03).toFixed(2) + 's';
      wrap.appendChild(shard);
    }
    const slash = document.createElement('div');
    slash.className = 'fbi-slash';
    wrap.appendChild(slash);
    const badge = document.createElement('div');
    badge.className = 'fbi-badge';
    badge.textContent = 'FBI';
    const small = document.createElement('small');
    small.textContent = 'XIES DEVELOPER ACCESS';
    badge.appendChild(small);
    wrap.appendChild(badge);
    document.body.appendChild(wrap);
    setTimeout(() => { if (wrap.parentNode) wrap.remove(); }, 3600);
  }
  function rcDownloadFbiAnim() {
    const shards = [];
    for (let i = 0; i < 12; i++) {
      const a = i * 100 / 12, b = (i + 1) * 100 / 12;
      const side = i < 6 ? -1 : 1;
      const dx = side * (18 + (i % 6) * 4), dy = ((i % 2) ? 1 : -1) * (10 + (i % 5) * 4);
      shards.push('<div class="shard" style="clip-path:polygon(' + (a - 4).toFixed(1) + '% 0%,' + (b + 4).toFixed(1) + '% 0%,' + (b - 4).toFixed(1) + '% 100%,' + (a + 4).toFixed(1) + '% 100%);--tx:' + dx + 'vw;--ty:' + dy + 'vh;--tr:' + (side * (8 + i)) + 'deg;animation-delay:' + (i * 0.03).toFixed(2) + 's"></div>');
    }
    const css = '@keyframes split{0%{transform:translate(0,0) rotate(0);opacity:1}30%{transform:translate(var(--tx),var(--ty)) rotate(var(--tr))}60%{transform:translate(calc(var(--tx)*.6),calc(var(--ty)*.6)) rotate(calc(var(--tr)*.6));opacity:1}80%{transform:translate(0,0) rotate(0);opacity:1}100%{transform:translate(0,0) rotate(0);opacity:0}}*{box-sizing:border-box}html,body{height:100%;margin:0;overflow:hidden;background:#05080f}.wrap{position:fixed;inset:0;overflow:hidden;background:#05080f}.shard{position:absolute;inset:0;background:radial-gradient(circle at 50% 40%,#17305e,#05080f 70%);animation:split 3.2s cubic-bezier(.3,.7,.3,1) infinite}.badge{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:14px 22px;border:2px solid #f5c542;border-radius:14px;background:rgba(5,8,15,.86);color:#f5c542;font:800 clamp(1rem,4vw,1.6rem) Arial,sans-serif;letter-spacing:.18em;text-align:center;animation:badge 3.2s ease infinite}.badge small{display:block;margin-top:4px;color:#cbd5e1;font-size:.42em;letter-spacing:.12em}.slash{position:absolute;left:-20%;top:50%;width:140%;height:4px;background:linear-gradient(90deg,transparent,#fff,#f5c542,transparent);box-shadow:0 0 20px #f5c542;animation:slash .55s ease-out infinite}@keyframes slash{0%{transform:rotate(-16deg) translateX(-110%);opacity:0}30%{opacity:1}100%{transform:rotate(-16deg) translateX(110%);opacity:0}}@keyframes badge{0%{opacity:0;transform:translate(-50%,-50%) scale(.7)}15%{opacity:1;transform:translate(-50%,-50%) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) scale(.9)}}';
    const html = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Xies FBI animation</title><style>' + css + '</style></head><body><div class="wrap">' + shards.join('') + '<div class="slash"></div><div class="badge">FBI<small>XIES DEVELOPER ACCESS</small></div></div></body></html>';
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'xies-fbi-animation.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => { URL.revokeObjectURL(url); }, 5000);
  }

  if (fixCheckSites) fixCheckSites.addEventListener('click', checkXiesSites);
  if (fixAskAi) fixAskAi.addEventListener('click', () => {
    const prompt = 'Fix the Xies websites for me. ' + siteReportText() + ' Tell me exactly what to do, step by step.';
    openFix(false);
    setAiMode(false);
    aiSetOpen(true);
    aiAsk(prompt);
  });
  if (devFbiDownload) devFbiDownload.addEventListener('click', rcDownloadFbiAnim);
  if (devAiMaint) devAiMaint.addEventListener('click', () => {
    storageSet('xies_ai_maintenance', aiMaintOn() ? '0' : '1');
    if (devAiMaint) devAiMaint.textContent = 'AI maintenance: ' + (aiMaintOn() ? 'ON \u2014 turn off' : 'OFF \u2014 turn on');
    setAiMode(fmMode);
    if (aiOpen) aiRender();
    if (aiFoot) aiFoot.textContent = aiStatusText();
  });

  function openFix(open) {
    fixOpen = !!open;
    if (!fixPanel) return;
    fixPanel.classList.toggle('show', fixOpen);
    fixPanel.setAttribute('aria-hidden', fixOpen ? 'false' : 'true');
    if (fixOpen) {
      if (settingsOpen) openSettings(false);
      if (bgOpen) openBGPanel(false);
      if (soundOpen) openSound(false);
      if (reviewOpen) openReview(false);
      if (accessOpen) openAccess(false);
      if (aiOpen) aiSetOpen(false);
      renderFixes();
      renderSiteCheck();
    }
  }

  if (fixClose) fixClose.addEventListener('click', () => openFix(false));
  if (fixPanel) {
    fixPanel.addEventListener('click', (e) => { if (e.target === fixPanel) openFix(false); });
  }
  if (fixBtn) fixBtn.addEventListener('click', () => openFix(true));
  if (fixSave) fixSave.addEventListener('click', () => {
    const text = safeFixText(fixText ? fixText.value : '');
    if (!text) {
      if (fixNote) fixNote.textContent = 'Write what is broken and how to fix it first.';
      return;
    }
    const area = fixArea ? fixArea.value : 'Other';
    fixes.unshift({ area: area, text: text, when: Date.now() });
    fixes = fixes.slice(0, 20);
    storageSet('xies_fixes', JSON.stringify(fixes));
    if (fixText) fixText.value = '';
    renderFixes();
    if (fixNote) fixNote.textContent = 'Saved on this device. Only website fixes are allowed.';
  });
  if (fixCopy) fixCopy.addEventListener('click', () => {
    if (!fixes.length) {
      if (fixNote) fixNote.textContent = 'Save a fix first.';
      return;
    }
    const lines = ['Xies fixes (website only):'];
    fixes.forEach((f) => lines.push('- [' + (f.area || 'Fix') + '] ' + (f.text || '')));
    const report = lines.join('\n');
    const done = () => { if (fixNote) fixNote.textContent = 'Copied. Paste it to send your website fix.'; };
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = report;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        done();
      } catch (e) {
        if (fixNote) fixNote.textContent = 'Could not copy. Long-press a fix and copy it.';
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(report).then(done).catch(fallback);
    } else {
      fallback();
    }
  });
  if (fixReload) fixReload.addEventListener('click', () => window.location.reload());
  if (fixCache) fixCache.addEventListener('click', () => {
    pageCache.clear();
    ytCache.clear();
    if (fixNote) fixNote.textContent = 'Page cache cleared. Reload a page to fetch it fresh.';
  });
  if (fixServerOff) fixServerOff.addEventListener('click', () => {
    storageSet(SERVER_KEY, '');
    storageSet('xies_servers', '');
    Object.keys(serverHealth).forEach((k) => delete serverHealth[k]);
    syncSettings();
    if (fixNote) fixNote.textContent = 'Server turned off. Xies is using free relays again.';
  });
  if (fixResetSearch) fixResetSearch.addEventListener('click', () => {
    storageSet('xies_search_engine', 'bing');
    syncSettings();
    if (fixNote) fixNote.textContent = 'Search engine set to Bing.';
  });
  document.addEventListener('click', (e) => {
    if (!fixOpen || !fixPanel) return;
    const t = e.target;
    if (t && (fixPanel.contains(t) || (fixBtn && fixBtn.contains(t)) || (exploreFix && exploreFix.contains(t)))) return;
    openFix(false);
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && fixOpen) {
      e.preventDefault();
      openFix(false);
    }
  });

  // Messages from proxied pages
  window.addEventListener('message', (e) => {
    const data = e.data;
    if (!data || typeof data !== 'object' || (data.source !== 'xies' && data.source !== 'xies-tiktok')) return;
    let tab = null;
    for (const t of tabs) {
      if (t.frame.contentWindow === e.source) {
        tab = t;
        break;
      }
    }
    if (!tab) {
      for (const entry of preloadFrames) {
        const item = entry[1];
        if (item && item.iframe && item.iframe.contentWindow === e.source) {
          if (data.type === 'proxy-url') {
            if (typeof data.title === 'string' && data.title.trim()) item.title = data.title.trim().slice(0, 80);
            if (typeof item.onReport === 'function') item.onReport();
            else {
              item.state = 'ready';
              tileBarState(item.url, 'done');
            }
          }
          return;
        }
      }
      return;
    }
    if (data.source === 'xies-tiktok') {
      if (data.type === 'more') tiktokFeedMore(tab);
      else if (data.type === 'navigate' && typeof data.url === 'string') {
        const tu = normalizeUrl(data.url);
        if (tu) navigateTab(tab, tu);
      }
      return;
    }
    if (data.type === 'navigate' && typeof data.url === 'string') {
      const u = normalizeUrl(data.url);
      if (u) navigateTab(tab, u);
    } else if (data.type === 'reload') {
      if (currentUrl(tab)) loadUrl(tab, currentUrl(tab));
    } else if (data.type === 'game-relay') {
      const u = currentUrl(tab);
      const gh = u ? appHostOf(u) : '';
      if (u && gh) {
        tab.title = APP_NAMES[gh] || gh;
        tab.loading = false;
        tab.rawHtml = null;
        const srvG = serverUsable();
        loadEmbed(tab, srvG ? xiesPageUrl(srvG, u) : 'https://proxy.cors.dev/' + u, true);
        renderTabs();
        syncChrome();
      }
    } else if (data.type === 'proxy-url' && typeof data.url === 'string') {
      const u = data.url;
      tab.proxyGotReport = true;
      tab.pageUrl = u;
      const reportTitle = String(data.title || '').trim();
      tab.title = reportTitle || (function () { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return 'Page'; } })();
      tab.loading = false;
      tileBarState(u, 'done');
      if (reportTitle) recordRecentSite(u, reportTitle);
      paintRecentTiles();
      if (tab.history && tab.history[tab.index] !== u) tab.history[tab.index] = u;
      renderTabs();
      if (tab.id === activeId) syncChrome();
    } else if (data.type === 'open-games') {
      openGames(true);
    } else if (data.type === 'eaglercraft-retry') {
      const ecg = XIES_GAMES.filter((x) => x.id === 'eaglercraft')[0];
      if (ecg) openEaglercraft(tab, ecg);
    } else if (data.type === 'popup') {
      showSlash();
    }
  });

  let prefetchTimer = null;
  urlForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (prefetchTimer) {
      clearTimeout(prefetchTimer);
      prefetchTimer = null;
    }
    const tab = activeTab();
    if (!tab) return;
    const typed = urlInput.value.trim();
    if (/^(music|music app|xies music)$/i.test(typed)) {
      urlInput.value = '';
      urlInput.blur();
      openMusic(true);
      return;
    }
    const url = normalizeUrl(typed);
    if (!url) return;
    urlInput.blur();
    navigateTab(tab, url);
  });

  urlInput.addEventListener('input', () => {
    if (prefetchTimer) {
      clearTimeout(prefetchTimer);
      prefetchTimer = null;
    }
    const raw = urlInput.value.trim();
    if (!raw || /\s/.test(raw)) return;
    prefetchTimer = setTimeout(() => {
      prefetchTimer = null;
      const u = normalizeUrl(raw);
      if (!u || pageCache.has(u) || parseYouTube(u)) return;
      if (u.indexOf('bing.com/search') !== -1 || u.indexOf('duckduckgo.com/html') !== -1 ||
          u.indexOf('google.com/search') !== -1 || u.indexOf('brave.com/search') !== -1) return;
      fetchViaProxy(u).then((html) => {
        if (!html || html.length < 20) return;
        pageCache.set(u, html);
        if (pageCache.size > 20) pageCache.delete(pageCache.keys().next().value);
      }).catch(() => {});
    }, 500);
  });

  backBtn.addEventListener('click', () => {
    const tab = activeTab();
    if (!tab || tab.index <= 0) return;
    tab.index--;
    loadUrl(tab, tab.history[tab.index]);
  });

  reloadBtn.addEventListener('click', () => {
    const tab = activeTab();
    if (!tab || tab.index < 0) return;
    loadUrl(tab, tab.history[tab.index]);
  });

  homeBtn.addEventListener('click', () => {
    const tab = activeTab();
    if (!tab) return;
    if (tab.ytOn) { tab.ytOn = false; ytLeaveYouTube(); }
    if (tab.ttOn) { tab.ttOn = false; ttLeaveTikTok(); }
    tab.loadSeq++;
    tab.loading = false;
    tab.history = [];
    tab.index = -1;
    tab.rawHtml = null;
    tab.gameFrame = false;
    tab.pageUrl = '';
    tab.title = 'New tab';
    resetFrame(tab);
    renderTabs();
    syncChrome();
    startEl.classList.add('active');
    urlInput.blur();
  });

  function saveCookieChoice(choice) {
    cookieChoice = choice;
    storageSet('xies_cookie_choice', choice);
    try {
      document.cookie = 'xies_consent=' + choice + '; max-age=31536000; path=/; SameSite=Lax';
    } catch (e) {
      // Cookies may be blocked; the choice is still remembered if storage works.
    }
    cookieEl.classList.remove('show');
  }

  function syncCookie() {
    const undecided = !cookieChoice;
    cookieEl.classList.toggle('show', undecided && !decoyOpen && !cloaked && !aiOpen);
  }

  function applyDocumentChrome() {
    if (decoyOpen) {
      document.title = 'Untitled document';
      faviconEl.href = ICON_DOCS;
    } else if (rcCloakIsOn()) {
      document.title = rc.cloak.title || 'Xies';
      faviconEl.href = rcIconData(rc.cloak.logo, rc.cloak.color);
    } else if (cloaked) {
      document.title = 'Untitled document';
      faviconEl.href = ICON_DOCS;
    } else {
      document.title = 'Xies — free web proxy';
      faviconEl.href = ICON_PROXY;
    }
    rcUpdateChrome();
    syncCookie();
  }

  function setDecoy(open) {
    decoyOpen = open;
    decoyEl.classList.toggle('show', open);
    decoyEl.setAttribute('aria-hidden', open ? 'false' : 'true');
    applyDocumentChrome();
  }

  adsBtn.addEventListener('click', () => {
    blockAds = !blockAds;
    adsBtn.textContent = 'Ads';
    adsBtn.title = blockAds ? 'Ads blocked \u2014 tap to allow' : 'Ads allowed \u2014 tap to block';
    adsBtn.setAttribute('aria-pressed', blockAds ? 'true' : 'false');
    // Re-render pages already loaded, using the cached copy instead of refetching
    tabs.forEach((t) => {
      if (t.rawHtml && t.pageUrl && !t.loading) {
        ensureSandboxFrame(t);
        t.frame.srcdoc = prepareHtml(t.rawHtml, t.pageUrl, blockAds, blockPopups);
      }
    });
    if (settingsOpen) syncSettings();
  });

  cloakBtn.addEventListener('click', () => {
    cloaked = !cloaked;
    cloakBtn.textContent = cloaked ? 'Cloaked' : 'Cloak';
    cloakBtn.setAttribute('aria-pressed', cloaked ? 'true' : 'false');
    applyDocumentChrome();
  });

  panicBtn.addEventListener('click', () => setDecoy(true));
  decoyEl.addEventListener('click', () => setDecoy(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && decoyOpen) {
      e.preventDefault();
      setDecoy(false);
    }
  });

  const AI_ENDPOINT = 'https://text.pollinations.ai/openai';
  const AI_BACKENDS = [
    { url: 'https://text.pollinations.ai/openai', models: ['openai-fast'] },
    { url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', models: ['Qwen3.5-9B', 'Mistral-Small-3.2-24B-Instruct-2506', 'Meta-Llama-3_3-70B-Instruct', 'gpt-oss-20b'] }
  ];
  const AI_MODELS = ['openai-fast'];
  const AI_COOLDOWN = 12;
  let aiModelIndex = 0;

  const AI_STRENGTHS = {
    fast: {
      label: 'Fast',
      models: AI_MODELS,
      maxTokens: 450,
      temperature: 0.4,
      waitFactor: 0.75
    },
    balanced: {
      label: 'Balanced',
      models: AI_MODELS,
      maxTokens: 700,
      temperature: 0.5,
      waitFactor: 1
    },
    deep: {
      label: 'Deep',
      models: AI_MODELS,
      maxTokens: 1200,
      temperature: 0.35,
      waitFactor: 1.6
    },
    super: {
      label: 'Super',
      models: AI_MODELS,
      maxTokens: 2200,
      temperature: 0.3,
      waitFactor: 2.2
    }
  };
  const AI_TIMES = {
    short: { label: 'Short', baseMs: 12000 },
    normal: { label: 'Normal', baseMs: 25000 },
    long: { label: 'Long', baseMs: 45000 }
  };

  function aiStrengthKey() {
    const v = storageGet('xies_ai_strength') || 'super';
    return AI_STRENGTHS[v] ? v : 'super';
  }

  function aiTimeKey() {
    const v = storageGet('xies_ai_time') || 'normal';
    return AI_TIMES[v] ? v : 'normal';
  }

  function aiOwnerNow() {
    try { return typeof rcIsOwnerEmail === 'function' && rcIsOwnerEmail(rcEmail()); } catch (e) { return false; }
  }

  function aiPlan() {
    const sKey = aiStrengthKey();
    const tKey = aiTimeKey();
    const s = AI_STRENGTHS[sKey];
    const t = AI_TIMES[tKey];
    const dev = aiOwnerNow();
    const waitMs = dev ? 300000 : Math.max(6000, Math.round(t.baseMs * s.waitFactor));
    return {
      strength: sKey,
      strengthLabel: s.strengthLabel || s.label,
      time: tKey,
      timeLabel: t.label,
      models: s.models,
      maxTokens: dev ? 4000 : s.maxTokens,
      temperature: s.temperature,
      timeoutMs: waitMs,
      waitSec: Math.round(waitMs / 1000),
      dev: dev
    };
  }

  function aiStatusText() {
    const p = aiPlan();
    if (aiMaintOn() && !aiOwnerNow()) return 'AI \u00b7 maintenance (unavailable)';
    if (fmMode && fmOnMaintenance() && !aiOwnerNow()) return 'FreeMilk AI \u00b7 maintenance (owners only)';
    if (!fmMode) {
      const k = typeof akActive === 'function' ? akActive() : null;
      if (k) return 'Your key \u00b7 ' + (k.name || k.provider) + ' \u00b7 ' + String(k.model).slice(0, 30);
    }
    if (p.dev) return (fmMode ? 'FreeMilk AI' : 'Super AI') + ' \u00b7 Developer \u00b7 unlimited, runs until you stop it';
    return (fmMode ? 'FreeMilk AI' : 'Super AI') + ' \u00b7 Unlimited \u00b7 ' + p.strengthLabel + ' \u00b7 up to ' + p.waitSec + 's';
  }

  function syncAiTuning() {
    const p = aiPlan();
    [aiStrengthSel, aiStrengthQuick].forEach((el) => { if (el) el.value = p.strength; });
    [aiTimeSel, aiTimeQuick].forEach((el) => { if (el) el.value = p.time; });
    if (aiTuneNote) aiTuneNote.textContent = p.dev ? 'Developer \u00b7 unlimited' : (p.strengthLabel + ' \u00b7 up to ' + p.waitSec + 's');
    syncAiScreenTuning();
  }

  function setAiTuning(strength, time) {
    if (strength && AI_STRENGTHS[strength]) storageSet('xies_ai_strength', strength);
    if (time && AI_TIMES[time]) storageSet('xies_ai_time', time);
    syncAiTuning();
    if (aiFoot && !aiBusy && aiCooldownUntil <= Date.now()) aiFoot.textContent = aiStatusText();
  }

  function aiScreenStrengthKey() {
    const v = storageGet('xies_ai_screen_strength') || 'super';
    return AI_STRENGTHS[v] ? v : 'super';
  }

  function aiScreenTimeKey() {
    const v = storageGet('xies_ai_screen_time') || 'normal';
    return AI_TIMES[v] ? v : 'normal';
  }

  function aiScreenPlan() {
    const sKey = aiScreenStrengthKey();
    const tKey = aiScreenTimeKey();
    const s = AI_STRENGTHS[sKey];
    const t = AI_TIMES[tKey];
    let waitMs = Math.max(6000, Math.round(t.baseMs * s.waitFactor));
    if (sKey === 'deep') waitMs = Math.round(waitMs * 1.15);
    return {
      strength: sKey,
      strengthLabel: s.label,
      time: tKey,
      timeLabel: t.label,
      models: s.models,
      maxTokens: s.maxTokens,
      temperature: s.temperature,
      timeoutMs: waitMs,
      waitSec: Math.round(waitMs / 1000)
    };
  }

  function syncAiScreenTuning() {
    const p = aiScreenPlan();
    if (aiScreenStrengthSel) aiScreenStrengthSel.value = p.strength;
    if (aiScreenTimeSel) aiScreenTimeSel.value = p.time;
    if (aiScreenNote) aiScreenNote.textContent = p.strengthLabel + ' \u00b7 up to ' + p.waitSec + 's';
    if (aiScreenBar) aiScreenBar.hidden = !aiScreenMode;
  }

  function setAiScreenTuning(strength, time) {
    if (strength && AI_STRENGTHS[strength]) storageSet('xies_ai_screen_strength', strength);
    if (time && AI_TIMES[time]) storageSet('xies_ai_screen_time', time);
    syncAiScreenTuning();
  }

  function showAiScreenBar() {
    aiScreenMode = true;
    syncAiScreenTuning();
  }

  function aiTabContext() {
    const tab = activeTab();
    if (!tab) return { title: 'Study helper', url: '', text: '' };
    const url = currentUrl(tab);
    let text = '';
    if (tab.rawHtml && tab.pageUrl === url) {
      text = pageText(tab.rawHtml).slice(0, 2300);
    }
    return { title: tab.title || 'Page', url: url, text: text };
  }

  function updateAiContext() {
    const ctx = aiTabContext();
    if (fmMode) {
      aiContextEl.textContent = 'Fixes Xies only \u00b7 FreeMilk';
      return;
    }
    aiContextEl.textContent = ctx.url
      ? 'On: ' + ctx.title.slice(0, 44)
      : 'Study helper';
  }

  function xiesSelfCheck() {
    let engine = 'bing';
    try { engine = storageGet('xies_search_engine') || 'bing'; } catch (e) {}
    return 'server ' + (serverBase() ? 'on' : 'not set') +
      ', search engine ' + engine +
      ', internet ' + (navigator.onLine ? 'online' : 'offline') +
      ', JavaScript loaded.';
  }

  function aiMaintOn() {
    return storageGet('xies_ai_maintenance') === '1';
  }
  function aiMaintBlocked() {
    if (aiOwnerNow()) return false;
    return aiMaintOn() || (fmMode && typeof fmOnMaintenance === 'function' && fmOnMaintenance());
  }
  function aiMaintMessage() {
    if (aiMaintOn()) return 'Super AI is on maintenance right now. The AI is unavailable for now, so please try again later.';
    return 'FreeMilk AI is on maintenance right now. Only owner emails can use it. Use Super AI instead, or add your own API key in Settings \u2192 AI API keys.';
  }

  function setAiMode(fm) {
    fmMode = !!fm;
    aiPanel.classList.toggle('fm', fmMode);
    aiPanel.classList.toggle('maint', aiMaintOn());
    aiPanel.classList.toggle('fm-maint', !aiMaintOn() && fmMode && fmOnMaintenance());
    if (aiTitle) aiTitle.textContent = fmMode ? 'FreeMilk AI' : 'Super AI';
    if (aiInput) aiInput.placeholder = aiMaintOn() ? 'AI is on maintenance right now' : (fmMode ? (fmOnMaintenance() ? 'FreeMilk AI is on maintenance right now' : 'Tell FreeMilk AI what to fix\u2026') : 'Ask Super AI about homework or this page\u2026');
    if (aiSend) aiSend.disabled = aiMaintBlocked() || aiBusy || aiCooldownUntil > Date.now();
    updateAiContext();
    if (aiFoot && !aiBusy && aiCooldownUntil <= Date.now()) aiFoot.textContent = aiStatusText();
  }

  function playFreeMilkAnim() {
    if (!fmSplash) return;
    fmSplash.classList.remove('show');
    void fmSplash.offsetWidth;
    fmSplash.classList.add('show');
  }

  function openFreeMilkAI() {
    if (settingsOpen) openSettings(false);
    if (bgOpen) openBGPanel(false);
    if (soundOpen) openSound(false);
    if (reviewOpen) openReview(false);
    if (accessOpen) openAccess(false);
    if (fixOpen) openFix(false);
    setAiMode(true);
    aiSetOpen(true);
    playFreeMilkAnim();
  }

  (function aiFullStyle() {
    if (document.getElementById('xies-ai-full-style')) return;
    const st = document.createElement('style');
    st.id = 'xies-ai-full-style';
    st.textContent =
      '.ai.ai-full{position:fixed;inset:0;right:0;bottom:0;width:auto;height:auto;max-height:none;border-radius:0;border:0;z-index:60}' +
      '.ai.ai-full .ai-log{font-size:.9rem}' +
      '.ai.ai-full .ai-chips{max-height:none}';
    document.head.appendChild(st);
  })();
  function aiSetOpen(open) {
    aiOpen = open;
    aiPanel.classList.toggle('show', open);
    aiPanel.classList.toggle('ai-full', open);
    aiPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    aiBtn.setAttribute('aria-pressed', open ? 'true' : 'false');
    aiPanel.classList.toggle('fm', fmMode);
    aiPanel.classList.toggle('maint', aiMaintOn());
    aiPanel.classList.toggle('fm-maint', !aiMaintOn() && fmMode && fmOnMaintenance());
    if (aiTitle) aiTitle.textContent = fmMode ? 'FreeMilk AI' : 'Super AI';
    if (aiSend) aiSend.disabled = aiMaintBlocked() || aiBusy || aiCooldownUntil > Date.now();
    if (!open) aiScreenMode = false;
    if (open) {
      if (fixOpen) openFix(false);
      syncAiTuning();
      if (!aiBusy && aiCooldownUntil <= Date.now()) aiFoot.textContent = aiStatusText();
      updateAiContext();
      setTimeout(() => {
        try { aiInput.focus(); } catch (e) {}
      }, 80);
    }
    syncCookie();
  }

  function aiRender() {
    aiLog.textContent = '';
    if (!aiMessages.length) {
      const welcome = document.createElement('div');
      welcome.className = 'ai-welcome';
      const strong = document.createElement('strong');
      if (aiMaintOn()) {
        strong.textContent = 'AI is on maintenance';
        welcome.appendChild(strong);
        welcome.appendChild(document.createTextNode('Super AI and FreeMilk AI are on maintenance right now, so the AI is unavailable. Please try again later.'));
      } else if (fmMode && fmOnMaintenance()) {
        strong.textContent = 'FreeMilk AI is on maintenance';
        welcome.appendChild(strong);
        welcome.appendChild(document.createTextNode('FreeMilk AI is on maintenance right now and is only open to the owner emails. You can still use Super AI, or add your own API key in Settings \u2192 AI API keys to use your own model.'));
      } else {
        strong.textContent = fmMode ? 'FreeMilk AI' : 'Hi, I\u2019m Super AI.';
        welcome.appendChild(strong);
        welcome.appendChild(document.createTextNode(
          fmMode
            ? 'I only fix the Xies website: search, YouTube, games, movies, soundboard, settings and speed. Everything stays school-safe, with no bad stuff. Pick a fix above or tell me what is broken.'
            : 'I can explain ideas, check your work, give practice questions, or help you get started. I\u2019m a free helper, so I can be a little slow or busy sometimes, and I can only read page text when the page was loaded through the proxy.'
        ));
      }
      aiLog.appendChild(welcome);
    } else {
      aiMessages.forEach((m) => {
        const div = document.createElement('div');
        div.className = 'ai-msg ' + (m.role === 'user' ? 'user' : m.role === 'error' ? 'error' : 'bot');
        div.textContent = m.role === 'assistant' ? safeWords(m.content) : m.content;
        if (m.image) {
          const img = document.createElement('img');
          img.alt = m.imageAlt || 'Super AI image';
          img.loading = 'lazy';
          img.style.cssText = 'display:block;max-width:100%;border-radius:12px;margin-top:8px;background:rgba(255,255,255,.06)';
          img.src = m.image;
          img.addEventListener('error', () => {
            if (img.getAttribute('data-fallback') === '1') {
              img.alt = 'The picture could not load. Tap Make image to try again.';
              return;
            }
            img.setAttribute('data-fallback', '1');
            if (m.imageDirect && img.src !== m.imageDirect) img.src = m.imageDirect;
          });
          div.appendChild(img);
          if (m.imageDirect) {
            const link = document.createElement('a');
            link.href = m.imageDirect;
            link.target = '_blank';
            link.rel = 'noopener';
            link.textContent = 'Open picture in a new tab';
            link.style.cssText = 'display:inline-block;margin-top:6px;font-size:.76rem';
            div.appendChild(link);
          }
        }
        if (m.role === 'assistant') {
          const blocks = wsCodeBlocks(m.content);
          if (blocks.length) {
            const openBtn = document.createElement('button');
            openBtn.type = 'button';
            openBtn.className = 'ws-open-btn';
            openBtn.textContent = 'Open in workspace';
            openBtn.addEventListener('click', () => wsOpenFromText(m.content));
            div.appendChild(openBtn);
          }
        }
        aiLog.appendChild(div);
      });
    }
    aiLog.scrollTop = aiLog.scrollHeight;
  }

  // ===== AI coding workspace (saved snippets stay on this device) =====
  const WS_KEY = 'xies_ws_snippets';
  const WS_EXT = {
    html: 'html', htm: 'html', css: 'css', js: 'js', javascript: 'js', jsx: 'jsx', ts: 'ts', typescript: 'ts',
    json: 'json', py: 'py', python: 'py', java: 'java', c: 'c', cpp: 'cpp', csharp: 'cs', cs: 'cs', go: 'go',
    rust: 'rs', rs: 'rs', php: 'php', rb: 'rb', ruby: 'rb', sh: 'sh', bash: 'sh', sql: 'sql', xml: 'xml',
    md: 'md', markdown: 'md', txt: 'txt', text: 'txt'
  };
  let wsState = null;
  let wsPanel = null;
  function wsCodeBlocks(text) {
    const out = [];
    const re = /```([a-zA-Z0-9_+-]*)[ \t]*\r?\n([\s\S]*?)```/g;
    let m;
    while ((m = re.exec(String(text || '')))) {
      let code = m[2] || '';
      if (!code.trim()) continue;
      if (code.length > 60000) code = code.slice(0, 60000);
      out.push({ lang: String(m[1] || '').toLowerCase(), code: code.replace(/\s+$/, '') });
    }
    return out;
  }
  function wsNameFor(block, i, used) {
    const lang = block.lang;
    const base = (lang === 'html' || lang === 'htm') ? 'index'
      : lang === 'css' ? 'styles'
      : (lang === 'js' || lang === 'javascript') ? 'script'
      : (lang === 'py' || lang === 'python') ? 'main'
      : ('file-' + (i + 1));
    const ext = WS_EXT[lang] || (lang ? lang.replace(/[^a-z0-9]/g, '') : 'txt');
    let name = base + '.' + (ext || 'txt');
    let n = 2;
    while (used.indexOf(name) >= 0) { name = base + '-' + n + '.' + (ext || 'txt'); n++; }
    used.push(name);
    return name;
  }
  function wsReadSnippets() {
    let list = [];
    try { list = JSON.parse(storageGet(WS_KEY) || '[]'); } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [];
    return list.filter((s) => s && Array.isArray(s.files) && s.files.length).slice(0, 30);
  }
  function wsWriteSnippets(list) {
    storageSet(WS_KEY, JSON.stringify((list || []).slice(0, 30)));
  }
  function wsInjectStyle() {
    if (document.getElementById('ws-style')) return;
    const st = document.createElement('style');
    st.id = 'ws-style';
    st.textContent =
      '.ws-panel{position:fixed;inset:0;z-index:2147482999;display:none;flex-direction:column;background:rgba(7,11,19,.97);color:#e2e8f0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}' +
      '.ws-panel.show{display:flex}' +
      '.ws-panel.ws-split{right:50%;width:auto;border-right:1px solid #2a3650;box-shadow:8px 0 30px rgba(0,0,0,.5)}' +
      '.ws-panel.ws-split .ws-preview-wrap{flex:1 1 58%;max-height:none;min-height:240px}' +
      '.ws-panel.ws-split .ws-editor{flex:1 1 28%;min-height:110px}' +
      '.ws-panel.ws-split .ws-saved-wrap{max-height:16vh}' +
      '@media (max-width:700px){.ws-panel.ws-split{right:0;bottom:50%;width:auto;border-right:0;border-bottom:1px solid #2a3650}}' +
      '.ws-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-bottom:1px solid #1c2536}' +
      '.ws-head strong{font-size:1rem}.ws-head span{display:block;font-size:.7rem;color:#8b99b0;font-weight:500}' +
      '.ws-close{appearance:none;border:1px solid #2a3650;border-radius:10px;background:#171d2a;color:#dbe3f2;font-size:1.1rem;width:36px;height:36px;cursor:pointer}' +
      '.ws-files{display:flex;gap:6px;overflow-x:auto;padding:8px 12px;border-bottom:1px solid #1c2536}' +
      '.ws-file{appearance:none;flex:none;border:1px solid #2a3650;border-radius:9px;background:#121826;color:#cbd5e1;font:600 .74rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:7px 10px;cursor:pointer}' +
      '.ws-file.active{background:#1d4ed8;border-color:#2563eb;color:#fff}' +
      '.ws-tools{display:flex;gap:6px;flex-wrap:wrap;padding:8px 12px}' +
      '.ws-tools button{appearance:none;border:1px solid #2a3650;border-radius:9px;background:#171d2a;color:#e2e8f0;font:700 .74rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:8px 11px;cursor:pointer}' +
      '.ws-tools button.primary{background:#1d4ed8;border-color:#2563eb;color:#fff}' +
      '.ws-editor{display:flex;flex:1;min-height:0;margin:0 12px;border:1px solid #1c2536;border-radius:12px;background:#0b101a;overflow:hidden}' +
      '.ws-lines{margin:0;padding:8px 8px 8px 10px;min-width:42px;text-align:right;color:#5b6b85;background:#090e17;border-right:1px solid #1c2536;font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre;overflow:hidden;user-select:none}' +
      '.ws-code{flex:1;min-width:0;margin:0;padding:8px;border:0;outline:none;resize:none;background:transparent;color:#e6edf7;font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre;overflow:auto;tab-size:2}' +
      '.ws-saved-wrap{padding:8px 12px 12px;border-top:1px solid #1c2536;max-height:26vh;overflow:auto}' +
      '.ws-saved-wrap strong{font-size:.78rem;color:#cbd5e1}' +
      '.ws-saved-row{display:flex;align-items:center;gap:6px;padding:5px 0}' +
      '.ws-saved-row button{appearance:none;border:1px solid #2a3650;border-radius:8px;background:#121826;color:#dbe3f2;font:600 .72rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:6px 8px;cursor:pointer}' +
      '.ws-saved-row .ws-saved-open{flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.ws-note{font-size:.7rem;color:#8b99b0;padding:4px 0}' +
      '.ws-open-btn{display:block;margin-top:8px;appearance:none;border:1px solid #2563eb;border-radius:10px;padding:8px 12px;background:#1d4ed8;color:#fff;font:700 .78rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;cursor:pointer}' +
      '.ws-preview-wrap{display:none;flex-direction:column;margin:0 12px 8px;border:1px solid #1c2536;border-radius:12px;background:#0b101a;overflow:hidden;max-height:44vh;min-height:150px}' +
      '.ws-preview-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-bottom:1px solid #1c2536;font-size:.72rem;color:#cbd5e1}' +
      '.ws-preview-head button{appearance:none;border:1px solid #2a3650;border-radius:8px;background:#121826;color:#dbe3f2;font:600 .68rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:4px 8px;cursor:pointer}' +
      '.ws-preview-frame{flex:1;width:100%;min-height:160px;border:0;background:#fff}' +
      '.ws-preview-note{padding:12px;font-size:.8rem;line-height:1.45;color:#cbd5e1;background:#0b101a}' +
      '.ws-console{max-height:120px;overflow:auto;border-top:1px solid #1c2536;padding:6px 8px;font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:#070b12;color:#cbd5e1}' +
      '.ws-console-line{padding:1px 0;word-break:break-word;white-space:pre-wrap}' +
      '.ws-console-line.error{color:#fca5a5}.ws-console-line.warn{color:#fcd34d}.ws-console-line.note{color:#94a3b8}';
    document.head.appendChild(st);
  }
  function wsBuild() {
    if (wsPanel) return wsPanel;
    wsInjectStyle();
    wsPanel = document.createElement('div');
    wsPanel.id = 'aiWorkspace';
    wsPanel.className = 'ws-panel';
    wsPanel.setAttribute('role', 'dialog');
    wsPanel.setAttribute('aria-modal', 'true');
    wsPanel.setAttribute('aria-label', 'Coding workspace');
    const head = document.createElement('div');
    head.className = 'ws-head';
    const htxt = document.createElement('div');
    const hstrong = document.createElement('strong');
    hstrong.textContent = 'Coding workspace';
    const hsub = document.createElement('span');
    hsub.textContent = 'Edit code blocks from the AI \u00b7 saved snippets stay on this device \u00b7 school-safe';
    htxt.appendChild(hstrong);
    htxt.appendChild(hsub);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'ws-close';
    close.setAttribute('aria-label', 'Close workspace');
    close.textContent = '\u00d7';
    close.addEventListener('click', wsClose);
    head.appendChild(htxt);
    head.appendChild(close);
    wsPanel.appendChild(head);
    const files = document.createElement('div');
    files.className = 'ws-files';
    files.id = 'wsFiles';
    wsPanel.appendChild(files);
    const tools = document.createElement('div');
    tools.className = 'ws-tools';
    const mkTool = (id, label, primary) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = id;
      b.textContent = label;
      if (primary) b.className = 'primary';
      return b;
    };
    const runBtn = mkTool('wsRun', 'Run', true);
    const previewBtn = mkTool('wsPreview', 'Preview');
    const copyBtn = mkTool('wsCopy', 'Copy');
    const insertBtn = mkTool('wsInsert', 'Insert');
    const saveBtn = mkTool('wsSave', 'Save snippet');
    tools.appendChild(runBtn);
    tools.appendChild(previewBtn);
    tools.appendChild(copyBtn);
    tools.appendChild(insertBtn);
    tools.appendChild(saveBtn);
    wsPanel.appendChild(tools);
    const prevWrap = document.createElement('div');
    prevWrap.className = 'ws-preview-wrap';
    prevWrap.id = 'wsPreviewWrap';
    const prevHead = document.createElement('div');
    prevHead.className = 'ws-preview-head';
    const prevLabel = document.createElement('span');
    prevLabel.id = 'wsPreviewLabel';
    prevLabel.textContent = 'Preview';
    const prevClear = document.createElement('button');
    prevClear.type = 'button';
    prevClear.textContent = 'Clear console';
    prevClear.addEventListener('click', () => {
      const c = document.getElementById('wsConsole');
      if (c) c.textContent = '';
      wsConsoleLine('Console cleared. Tap Run to try the code again.', 'note');
    });
    prevHead.appendChild(prevLabel);
    prevHead.appendChild(prevClear);
    const prevFrame = document.createElement('iframe');
    prevFrame.id = 'wsPreviewFrame';
    prevFrame.className = 'ws-preview-frame';
    prevFrame.setAttribute('title', 'Code preview');
    const prevNote = document.createElement('div');
    prevNote.id = 'wsPreviewNote';
    prevNote.className = 'ws-preview-note';
    prevNote.style.display = 'none';
    const wsConsoleEl = document.createElement('div');
    wsConsoleEl.id = 'wsConsole';
    wsConsoleEl.className = 'ws-console';
    prevWrap.appendChild(prevHead);
    prevWrap.appendChild(prevFrame);
    prevWrap.appendChild(prevNote);
    prevWrap.appendChild(wsConsoleEl);
    wsPanel.appendChild(prevWrap);
    const editor = document.createElement('div');
    editor.className = 'ws-editor';
    const lines = document.createElement('pre');
    lines.className = 'ws-lines';
    lines.id = 'wsLines';
    lines.textContent = '1';
    const code = document.createElement('textarea');
    code.className = 'ws-code';
    code.id = 'wsCode';
    code.spellcheck = false;
    code.setAttribute('autocapitalize', 'off');
    code.setAttribute('autocomplete', 'off');
    code.setAttribute('aria-label', 'Code editor');
    editor.appendChild(lines);
    editor.appendChild(code);
    wsPanel.appendChild(editor);
    const savedWrap = document.createElement('div');
    savedWrap.className = 'ws-saved-wrap';
    const savedTitle = document.createElement('strong');
    savedTitle.textContent = 'Saved snippets';
    const savedList = document.createElement('div');
    savedList.id = 'wsSaved';
    savedWrap.appendChild(savedTitle);
    savedWrap.appendChild(savedList);
    wsPanel.appendChild(savedWrap);
    document.body.appendChild(wsPanel);
    code.addEventListener('input', () => {
      if (!wsState || !wsState.files[wsState.active]) return;
      wsState.files[wsState.active].code = code.value;
      wsUpdateLines();
      if (wsState.snippetId) wsPersistOpenSnippet();
    });
    code.addEventListener('scroll', () => { lines.scrollTop = code.scrollTop; });
    code.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = code.selectionStart;
        const end = code.selectionEnd;
        code.value = code.value.slice(0, start) + '  ' + code.value.slice(end);
        code.selectionStart = code.selectionEnd = start + 2;
        code.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    runBtn.addEventListener('click', () => wsRunCode());
    previewBtn.addEventListener('click', () => wsRunCode());
    copyBtn.addEventListener('click', () => wsCopy());
    insertBtn.addEventListener('click', () => wsInsert());
    saveBtn.addEventListener('click', () => wsSaveSnippet());
    window.addEventListener('message', (e) => {
      const d = e.data;
      if (!d || typeof d !== 'object' || d.source !== 'xies-ws') return;
      const fr = document.getElementById('wsPreviewFrame');
      if (!fr || e.source !== fr.contentWindow) return;
      wsConsoleLine(String(d.text || ''), d.type === 'error' ? 'error' : d.type === 'warn' ? 'warn' : 'log');
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && wsPanel && wsPanel.classList.contains('show')) {
        e.preventDefault();
        wsClose();
      }
    });
    return wsPanel;
  }
  function wsUpdateLines() {
    const code = document.getElementById('wsCode');
    const lines = document.getElementById('wsLines');
    if (!code || !lines) return;
    const count = Math.max(1, code.value.split('\n').length);
    let out = '';
    for (let i = 1; i <= count; i++) out += (i === 1 ? '' : '\n') + i;
    lines.textContent = out;
    lines.scrollTop = code.scrollTop;
  }
  function wsFileKind(f) {
    const n = String(f.name || '').toLowerCase();
    const l = String(f.lang || '').toLowerCase();
    if (n.endsWith('.html') || n.endsWith('.htm') || l === 'html' || l === 'htm') return 'html';
    if (n.endsWith('.css') || l === 'css') return 'css';
    if (n.endsWith('.js') || n.endsWith('.mjs') || l === 'js' || l === 'javascript') return 'js';
    return 'other';
  }
  function wsEscScript(code) { return String(code || '').replace(/<\/script/gi, '<\\/script'); }
  function wsEscStyle(code) { return String(code || '').replace(/<\/style/gi, '<\\/style'); }
  function wsRegEsc(s) { return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function wsConsoleLine(text, kind) {
    const el = document.getElementById('wsConsole');
    if (!el) return;
    const row = document.createElement('div');
    row.className = 'ws-console-line ' + (kind || 'log');
    row.textContent = kind === 'error' ? 'Error: ' + text : kind === 'warn' ? 'Warn: ' + text : String(text);
    el.appendChild(row);
    el.scrollTop = el.scrollHeight;
  }
  function wsConsoleBridge() {
    return '(function(){' +
      'function fmt(a){try{if(typeof a==="object"&&a!==null)return JSON.stringify(a);return String(a)}catch(e){return String(a)}}' +
      'function send(t,args){try{var s=[];for(var i=0;i<args.length;i++)s.push(fmt(args[i]));parent.postMessage({source:"xies-ws",type:t,text:s.join(" ")},"*")}catch(e){}}' +
      'try{var c=window.console||(window.console={});["log","info","warn","error"].forEach(function(k){var o=c[k];c[k]=function(){send(k==="error"?"error":k==="warn"?"warn":"log",arguments);try{if(o)o.apply(c,arguments)}catch(e){}}})}catch(e){}' +
      'window.addEventListener("error",function(e){send("error",[String(e.message||"Script error")+(e.lineno?" (line "+e.lineno+")":"")])});' +
      'window.addEventListener("unhandledrejection",function(e){var r=e&&e.reason;send("error",["Uncaught (in promise) "+String(r&&r.message?r.message:r)])});' +
      '})();';
  }
  function wsRunCode() {
    if (!wsState || !wsState.files.length) return;
    const wrap = document.getElementById('wsPreviewWrap');
    if (!wrap) return;
    wrap.style.display = 'flex';
    const frame = document.getElementById('wsPreviewFrame');
    const note = document.getElementById('wsPreviewNote');
    const consoleEl = document.getElementById('wsConsole');
    const label = document.getElementById('wsPreviewLabel');
    if (consoleEl) consoleEl.textContent = '';
    const files = wsState.files;
    const htmlFiles = files.filter((f) => wsFileKind(f) === 'html');
    const cssFiles = files.filter((f) => wsFileKind(f) === 'css');
    const jsFiles = files.filter((f) => wsFileKind(f) === 'js');
    if (!htmlFiles.length && !cssFiles.length && !jsFiles.length) {
      const first = files[0];
      const lang = first.lang || (first.name.indexOf('.') >= 0 ? first.name.split('.').pop() : 'this language');
      if (frame) frame.style.display = 'none';
      if (note) {
        note.style.display = 'block';
        note.textContent = 'Preview only runs HTML, CSS and JavaScript inside Xies. ' + first.name + ' is ' + lang + ' \u2014 edit the code above, then use Copy or Insert. Other languages show this clear note instead of running.';
      }
      if (label) label.textContent = 'Preview \u00b7 ' + first.name + ' (' + lang + ')';
      wsConsoleLine('Not run: ' + first.name + ' is ' + lang + '. Preview runs HTML, CSS and JavaScript.', 'note');
      return;
    }
    if (note) note.style.display = 'none';
    if (frame) frame.style.display = 'block';
    let doc = htmlFiles.length ? String(htmlFiles[0].code || '') : '';
    if (!doc) {
      doc = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Preview</title></head><body></body></html>';
    }
    cssFiles.forEach((f) => {
      const inline = '<style>' + wsEscStyle(f.code) + '</style>';
      const re = new RegExp('<link\\b[^>]*href=["\']' + wsRegEsc(f.name) + '["\'][^>]*>', 'i');
      if (re.test(doc)) doc = doc.replace(re, inline);
      else if (/<\/head>/i.test(doc)) doc = doc.replace(/<\/head>/i, inline + '</head>');
      else doc = inline + doc;
    });
    jsFiles.forEach((f) => {
      const inline = '<script>' + wsEscScript(f.code) + '<\/script>';
      const re = new RegExp('<script\\b[^>]*src=["\']' + wsRegEsc(f.name) + '["\'][^>]*>\\s*<\\/script>', 'i');
      if (re.test(doc)) doc = doc.replace(re, inline);
      else if (/<\/body>/i.test(doc)) doc = doc.replace(/<\/body>/i, inline + '</body>');
      else doc = doc + inline;
    });
    const bridge = '<script>' + wsConsoleBridge() + '<\/script>';
    if (/<head\b[^>]*>/i.test(doc)) doc = doc.replace(/<head\b[^>]*>/i, (m) => m + bridge);
    else doc = bridge + doc;
    frame.srcdoc = doc;
    if (label) {
      const name = htmlFiles[0] ? htmlFiles[0].name : (cssFiles[0] ? cssFiles[0].name : jsFiles[0].name);
      label.textContent = 'Preview \u00b7 ' + name + ' \u00b7 tap Run again after editing';
    }
    const count = htmlFiles.length + cssFiles.length + jsFiles.length;
    wsConsoleLine('Running ' + count + ' file' + (count === 1 ? '' : 's') + '\u2026', 'note');
  }
  function wsCopy() {
    if (!wsState || !wsState.files[wsState.active]) return;
    const code = wsState.files[wsState.active].code || '';
    const btn = document.getElementById('wsCopy');
    let done = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(() => {
          if (btn) { btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = 'Copy'; }, 1200); }
        }).catch(() => {});
        done = true;
      }
    } catch (e) { done = false; }
    if (!done) {
      try {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        if (btn) { btn.textContent = ok ? 'Copied' : 'Copy failed'; setTimeout(() => { btn.textContent = 'Copy'; }, 1200); }
      } catch (e) {}
    }
  }
  function wsInsert() {
    if (!wsState || !wsState.files[wsState.active]) return;
    const code = wsState.files[wsState.active].code || '';
    try {
      const inp = aiInput;
      if (inp) {
        const cur = inp.value || '';
        const at = typeof inp.selectionStart === 'number' ? inp.selectionStart : cur.length;
        inp.value = cur.slice(0, at) + code + cur.slice(at);
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.selectionStart = inp.selectionEnd = at + code.length;
      }
      wsClose();
      if (inp) {
        try { inp.focus(); } catch (e) {}
      }
    } catch (e) {}
  }
  function wsSnippetTitle() {
    if (!wsState || !wsState.files.length) return 'Snippet';
    const first = wsState.files[0];
    const line = String(first.code || '').split('\n').map((l) => l.trim()).filter(Boolean)[0] || '';
    const nice = line.replace(/^(\/\/|#|\/\*|<!--)\s*/, '').replace(/(\*\/|-->)$/, '').trim();
    if (nice) return (first.name + ' \u2014 ' + nice).slice(0, 60);
    return first.name + (wsState.files.length > 1 ? ' + ' + (wsState.files.length - 1) : '');
  }
  function wsPersistOpenSnippet() {
    if (!wsState || !wsState.snippetId) return;
    const list = wsReadSnippets();
    const i = list.findIndex((s) => s.id === wsState.snippetId);
    if (i < 0) return;
    list[i].files = wsState.files.map((f) => ({ name: f.name, lang: f.lang, code: f.code }));
    list[i].at = Date.now();
    wsWriteSnippets(list);
  }
  function wsSaveSnippet() {
    if (!wsState || !wsState.files.length) return;
    const list = wsReadSnippets();
    const files = wsState.files.map((f) => ({ name: f.name, lang: f.lang, code: f.code }));
    if (wsState.snippetId) {
      const i = list.findIndex((s) => s.id === wsState.snippetId);
      if (i >= 0) {
        list[i].files = files;
        list[i].title = wsSnippetTitle();
        list[i].at = Date.now();
      } else {
        list.unshift({ id: wsState.snippetId, title: wsSnippetTitle(), at: Date.now(), files: files });
      }
    } else {
      wsState.snippetId = 's' + Date.now() + Math.floor(Math.random() * 1000);
      list.unshift({ id: wsState.snippetId, title: wsSnippetTitle(), at: Date.now(), files: files });
    }
    wsWriteSnippets(list);
    wsRender();
    const btn = document.getElementById('wsSave');
    if (btn) { btn.textContent = 'Snippet saved'; setTimeout(() => { btn.textContent = 'Save snippet'; }, 1300); }
  }
  function wsOpenSnippet(id) {
    const list = wsReadSnippets();
    const s = list.find((x) => x.id === id);
    if (!s) return;
    wsState = {
      files: s.files.map((f) => ({ name: f.name, lang: f.lang || '', code: String(f.code || '') })),
      active: 0,
      snippetId: s.id,
      title: s.title || 'Saved snippet'
    };
    wsRender();
    if (wsPanel) wsPanel.classList.add('ws-split');
    wsAutoRun();
  }
  function wsDeleteSnippet(id) {
    const list = wsReadSnippets().filter((s) => s.id !== id);
    wsWriteSnippets(list);
    if (wsState && wsState.snippetId === id) wsState.snippetId = null;
    wsRender();
  }
  function wsRender() {
    if (!wsPanel || !wsState) return;
    const filesEl = document.getElementById('wsFiles');
    const codeEl = document.getElementById('wsCode');
    const savedEl = document.getElementById('wsSaved');
    if (filesEl) {
      filesEl.textContent = '';
      wsState.files.forEach((f, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ws-file' + (i === wsState.active ? ' active' : '');
        b.textContent = f.name;
        b.addEventListener('click', () => {
          wsState.active = i;
          wsRender();
        });
        filesEl.appendChild(b);
      });
    }
    if (codeEl && wsState.files[wsState.active]) {
      if (codeEl.value !== wsState.files[wsState.active].code) codeEl.value = wsState.files[wsState.active].code;
      wsUpdateLines();
    }
    if (savedEl) {
      savedEl.textContent = '';
      const list = wsReadSnippets();
      if (!list.length) {
        const note = document.createElement('div');
        note.className = 'ws-note';
        note.textContent = 'No saved snippets yet. Tap Save snippet to keep this code on this device.';
        savedEl.appendChild(note);
      } else {
        list.forEach((s) => {
          const row = document.createElement('div');
          row.className = 'ws-saved-row';
          const open = document.createElement('button');
          open.type = 'button';
          open.className = 'ws-saved-open';
          open.textContent = (s.title || 'Snippet') + ' \u00b7 ' + (s.files.length) + ' file' + (s.files.length === 1 ? '' : 's');
          open.addEventListener('click', () => wsOpenSnippet(s.id));
          const del = document.createElement('button');
          del.type = 'button';
          del.textContent = 'Delete';
          del.addEventListener('click', () => wsDeleteSnippet(s.id));
          row.appendChild(open);
          row.appendChild(del);
          savedEl.appendChild(row);
        });
      }
    }
  }
  function wsPromptWantsCode(prompt, answer) {
    if (!wsCodeBlocks(answer).length) return false;
    const p = String(prompt || '');
    return /(make|made|making|create|build|write|code|coding|program|script|website|webpage|web page|app\b|game|html|css|javascript|python|function|calculator|landing page|todo|to-do|portfolio|dashboard|animation|canvas|clone|form|design|develop|generate)/i.test(p);
  }
  function wsAutoRun() {
    if (!wsState || !wsState.files.length) return;
    setTimeout(() => {
      if (!wsPanel || !wsPanel.classList.contains('show')) return;
      wsRunCode();
    }, 60);
  }
  function wsOpenFromText(text, mode) {
    const blocks = wsCodeBlocks(text);
    if (!blocks.length) return;
    const used = [];
    wsState = {
      files: blocks.map((b, i) => ({ name: wsNameFor(b, i, used), lang: b.lang, code: b.code })),
      active: 0,
      snippetId: null,
      title: 'From AI answer'
    };
    wsBuild();
    wsRender();
    wsPanel.classList.add('ws-split');
    wsPanel.classList.add('show');
    wsPanel.setAttribute('aria-hidden', 'false');
    wsAutoRun();
  }
  function wsOpenFromFiles(files, snippetId, title) {
    if (!Array.isArray(files) || !files.length) return;
    wsState = {
      files: files.map((f) => ({ name: f.name, lang: f.lang || '', code: String(f.code || '') })),
      active: 0,
      snippetId: snippetId || null,
      title: title || 'Snippet'
    };
    wsBuild();
    wsRender();
    wsPanel.classList.add('ws-split');
    wsPanel.classList.add('show');
    wsPanel.setAttribute('aria-hidden', 'false');
    wsAutoRun();
  }
  function wsClose() {
    if (!wsPanel) return;
    wsPanel.classList.remove('show');
    wsPanel.classList.remove('ws-split');
    wsPanel.setAttribute('aria-hidden', 'true');
  }
  try { window.xiesWorkspace = { open: wsOpenFromText, openFiles: wsOpenFromFiles, run: wsRunCode }; } catch (e) {}

  function updateAiCooldown() {
    const left = Math.ceil((aiCooldownUntil - Date.now()) / 1000);
    if (left <= 0) {
      if (aiCooldownTimer) {
        clearInterval(aiCooldownTimer);
        aiCooldownTimer = null;
      }
      aiCooldownUntil = 0;
      aiFoot.textContent = aiStatusText();
      aiSend.disabled = aiBusy;
      return;
    }
    aiFoot.textContent = (fmMode ? 'FreeMilk AI' : 'Super AI') + ' \u00b7 ' + aiPlan().strengthLabel + ' \u00b7 retry in ' + left + 's';
    aiSend.disabled = true;
  }

  function startAiCooldown(seconds) {
    aiCooldownUntil = Date.now() + Math.max(5, Number(seconds) || AI_COOLDOWN) * 1000;
    if (aiCooldownTimer) clearInterval(aiCooldownTimer);
    aiCooldownTimer = setInterval(updateAiCooldown, 500);
    updateAiCooldown();
  }

  function dailyDayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dailyKeyValue() {
    return String(storageGet('xies_daily_key') || '').trim();
  }
  function dailyHasKey() {
    return !!dailyKeyValue();
  }
  function dailyLimitSet() {
    const raw = String(storageGet('xies_daily_limit') || '').trim();
    const n = Math.round(Number(raw));
    if (raw && n >= 1 && n <= 500) return n;
    return 0;
  }
  function dailyMax() {
    return dailyLimitSet();
  }
  function dailyUsed() {
    try {
      const o = JSON.parse(storageGet('xies_daily_used') || '{}');
      if (o && o.day === dailyDayStr()) return Math.max(0, Math.round(Number(o.n) || 0));
    } catch (e) {}
    return 0;
  }
  function dailySetUsed(n) {
    storageSet('xies_daily_used', JSON.stringify({ day: dailyDayStr(), n: Math.max(0, Math.round(n)) }));
  }
  function dailyLeft() {
    if (aiOwnerNow()) return Infinity;
    const max = dailyMax();
    if (!max) return Infinity;
    return Math.max(0, max - dailyUsed());
  }
  function dailyNoteText() {
    const max = dailyMax();
    const used = dailyUsed();
    const has = dailyHasKey();
    if (aiOwnerNow()) return 'Developer email: unlimited AI \u2014 it runs for as long as you want until you stop it. ' + used + ' AI request' + (used === 1 ? '' : 's') + ' today.';
    const head = has ? 'Personal API key is saved on this device. ' : 'Super AI is completely free \u2014 no key and no account needed. ';
    if (!max) return head + used + ' AI request' + (used === 1 ? '' : 's') + ' today \u00b7 unlimited AI, free forever \u2014 no limit, no key and no account.';
    const left = Math.max(0, max - used);
    let s = head + left + ' of ' + max + ' AI requests left today. Resets at midnight.';
    if (left <= 0) s += ' Daily limit reached \u2014 AI requests are stopped until midnight.';
    else if (left <= 2) s += ' Only ' + left + ' request' + (left === 1 ? '' : 's') + ' left today \u2014 almost at the limit.';
    return s;
  }
  function paintDailyNote() {
    const note = document.getElementById('dailyNote');
    if (note) note.textContent = dailyNoteText();
  }
  function dailyKeyConfig() {
    const key = dailyKeyValue();
    if (!key) return null;
    let provider = 'openai';
    let model = 'gpt-4o-mini';
    try {
      if (/^sk-ant-/i.test(key)) { provider = 'anthropic'; model = (AK_PROVIDERS.anthropic && AK_PROVIDERS.anthropic.models[0]) || 'claude-sonnet-4-20250514'; }
      else if (/^AIza/i.test(key)) { provider = 'gemini'; model = (AK_PROVIDERS.gemini && AK_PROVIDERS.gemini.models[0]) || 'gemini-2.0-flash'; }
      else if (/^gsk_/i.test(key)) { provider = 'groq'; model = (AK_PROVIDERS.groq && AK_PROVIDERS.groq.models[0]) || 'llama-3.3-70b-versatile'; }
      else if (/^sk-or-/i.test(key)) { provider = 'openrouter'; model = (AK_PROVIDERS.openrouter && AK_PROVIDERS.openrouter.models[0]) || 'openrouter/auto'; }
    } catch (e) {}
    return { id: 'daily', name: 'Personal key', key: key, provider: provider, model: model, base: '' };
  }
  function dailyBlockedMessage() {
    if (aiOwnerNow()) return '';
    const max = dailyMax();
    if (!max) return '';
    if (dailyLeft() > 0) return '';
    return 'Daily AI limit reached (' + max + ' requests today). It resets at midnight. Xies is still completely free \u2014 raise or clear the daily limit in Settings for more today.';
  }
  function dailyUse() {
    dailySetUsed(dailyUsed() + 1);
    paintDailyNote();
    if (aiOwnerNow()) return;
    const max = dailyMax();
    const left = dailyLeft();
    if (max && left > 0 && left <= 2) {
      aiMessages.push({ role: 'error', content: 'Only ' + left + ' AI request' + (left === 1 ? '' : 's') + ' left today. It resets at midnight.' });
      aiRender();
    }
  }

  async function aiRequest(apiMessages, models, opts) {
    if (!(opts && opts.forceFree) && !fmMode) {
      const keyOpts = Object.assign({}, opts || {});
      keyOpts.timeoutMs = Math.min(opts && opts.timeoutMs ? Number(opts.timeoutMs) : 12000, 3500);
      const dcfg = dailyKeyConfig();
      if (dcfg) {
        try {
          const r = await akRequest(apiMessages, dcfg, keyOpts);
          if (r && r.res && r.res.ok && r.answer) return r;
        } catch (e) {}
      }
      const cfg = akActive();
      if (cfg) {
        try {
          const r2 = await akRequest(apiMessages, cfg, keyOpts);
          if (r2 && r2.res && r2.res.ok && r2.answer) return r2;
        } catch (e) {}
      }
    }
    let lastRes = null;
    let lastRaw = '';
    let lastError = null;
    const limitMs = opts && opts.timeoutMs ? Number(opts.timeoutMs) : 0;
    const deadline = limitMs > 0 ? Date.now() + limitMs : 0;
    const maxTokens = opts && opts.maxTokens ? Number(opts.maxTokens) : 700;
    const temperature = opts && opts.temperature !== undefined && opts.temperature !== null ? Number(opts.temperature) : 0.5;
    const flatParts = [];
    apiMessages.forEach((m) => {
      const c = typeof m.content === 'string' ? m.content : '';
      if (!c) return;
      if (m.role === 'system') flatParts.push(c.slice(0, 650));
      else if (m.role === 'user') flatParts.push('User: ' + c.slice(0, 350));
      else if (m.role === 'assistant') flatParts.push('Assistant: ' + c.slice(0, 260));
    });
    // Keep the free text request on one line: the free text service answers 404 when the prompt has line breaks.
    const flatQ = encodeURIComponent(flatParts.join(' \u2014 ').replace(/\s+/g, ' ').trim().slice(0, 1350));
    // Only openai-fast is free on the free text service now, and the GET prompt must stay on
    // one line (the free text service answers 404 to line breaks). The old default alias is broken.
    const pollGet = 'https://text.pollinations.ai/' + flatQ + '?model=openai-fast';
    const textAttempts = [];
    textAttempts.push({ url: pollGet, model: 'openai-fast', kind: 'text' });
    try {
      healthyServers().slice(0, 2).forEach((srv) => {
        textAttempts.push({ url: xiesPageUrl(srv, 'https://text.pollinations.ai/' + flatQ + '?model=openai-fast'), model: 'openai-fast', kind: 'text' });
      });
    } catch (e) {}
    ['https://api.allorigins.win/raw?url=', 'https://api.codetabs.com/v1/proxy?quest='].forEach((r) => {
      textAttempts.push({ url: r + encodeURIComponent(pollGet), model: 'pollinations', kind: 'text' });
    });
    // The free text service makes one reply every 45 seconds. When it says how long to wait,
    // wait and ask again by itself so the free AI still answers.
    for (let round = 0; round < 3 && textAttempts.length; round++) {
      let waitSec = 0;
      const raced = await new Promise((resolve) => {
        let left = textAttempts.length;
        let done = false;
        textAttempts.forEach((at) => {
          const c = typeof AbortController === 'function' ? new AbortController() : null;
          const tm = c ? setTimeout(() => { try { c.abort(); } catch (e) {} }, Math.min(limitMs || 6000, 6000)) : null;
          fetch(at.url, { signal: c ? c.signal : undefined })
            .then((r) => r.text().then((t) => {
              if (tm) clearTimeout(tm);
              if (done) return;
              if (r.ok) {
                const plain = String(t || '').replace(/^\s+|\s+$/g, '');
                if (plain && plain.charAt(0) !== '{' && plain.charAt(0) !== '<' && plain.length < 20000) {
                  done = true;
                  resolve({ res: r, raw: t, answer: plain.slice(0, 4000), model: at.model });
                  return;
                }
              } else {
                const m = String(t || '').match(/(?:retry after|wait)\s+(\d+)\s*s(?:econds)?/i);
                if (m) waitSec = Math.max(waitSec, Math.min(60, Number(m[1]) || 0));
                // The free service sometimes answers that its model name is bad for a moment: try again soon.
                else if (r.status === 400) waitSec = Math.max(waitSec, 2);
              }
              left--;
              if (left === 0) resolve(waitSec > 0 ? { waitSec: waitSec } : null);
            }))
            .catch(() => {
              if (tm) clearTimeout(tm);
              if (done) return;
              left--;
              if (left === 0) resolve(waitSec > 0 ? { waitSec: waitSec } : null);
            });
        });
      });
      if (raced && raced.answer) return raced;
      if (raced && raced.waitSec && round < 2) {
        if (aiFoot) aiFoot.textContent = 'Free AI \u00b7 waiting ' + raced.waitSec + 's for the free text service\u2026';
        await new Promise((r) => setTimeout(r, (raced.waitSec + 1) * 1000));
        continue;
      }
      break;
    }
    const attempts = [];
    (models || AI_MODELS).forEach((m) => attempts.push({ url: AI_ENDPOINT, model: m, kind: 'chat' }));
    AI_BACKENDS.forEach((b) => {
      if (b.url === AI_ENDPOINT) return;
      (b.models || []).forEach((m) => attempts.push({ url: b.url, model: m, kind: 'chat' }));
    });

    for (let attempt = 0; attempt < attempts.length; attempt++) {
      const remaining = deadline ? deadline - Date.now() : 0;
      if (deadline && remaining < 1200) {
        lastError = new Error('The AI took too long to think.');
        break;
      }
      const at = attempts[attempt];
      const model = at.model;
      const attemptMs = deadline ? Math.min(remaining, attempt < 2 ? Math.max(6000, Math.round(remaining * 0.65)) : remaining) : 0;
      let res;
      let raw;
      let ctrl = null;
      let timer = null;
      if (attemptMs > 0 && typeof AbortController === 'function') {
        ctrl = new AbortController();
        timer = setTimeout(() => {
          try { ctrl.abort(); } catch (e) {}
        }, attemptMs);
      }
      try {
        if (at.kind === 'text') {
          res = await fetch(at.url, { signal: ctrl ? ctrl.signal : undefined });
          raw = await res.text();
        } else {
          res = await fetch(at.url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: model,
              messages: apiMessages,
              max_tokens: maxTokens,
              temperature: temperature
            }),
            signal: ctrl ? ctrl.signal : undefined
          });
          raw = await res.text();
        }
      } catch (err) {
        if (ctrl && ctrl.signal && ctrl.signal.aborted) {
          lastError = new Error('The AI took too long to think.');
        } else {
          lastError = err;
        }
        continue;
      } finally {
        if (timer) clearTimeout(timer);
      }

      lastRes = res;
      lastRaw = raw;
      aiModelIndex = (attempt + 1) % attempts.length;

      if (res.ok) {
        if (at.kind === 'text') {
          const plain = String(raw || '').replace(/^\s+|\s+$/g, '');
          if (plain && plain.charAt(0) !== '{' && plain.length < 20000) {
            return { res: res, raw: raw, answer: plain.slice(0, 4000), model: model };
          }
          lastError = new Error('The AI sent an empty reply.');
          continue;
        }
        try {
          const data = JSON.parse(raw);
          const msg = data && data.choices && data.choices[0] && data.choices[0].message;
          let answer = msg && (msg.content || msg.reasoning_content);
          if (Array.isArray(answer)) {
            answer = answer.map((part) => {
              if (typeof part === 'string') return part;
              return part && part.text ? part.text : '';
            }).join('');
          }
          if (answer && String(answer).trim()) {
            return { res: res, raw: raw, answer: String(answer), model: model };
          }
        } catch (e) {
          // The reply was not valid JSON; try another model.
        }
        lastError = new Error('The AI sent an empty reply.');
        continue;
      }

      if (res.status === 429 || res.status === 503 || res.status === 404 || res.status === 400 || res.status === 402) {
        lastError = new Error('Model unavailable or busy.');
        continue;
      }
      break;
    }

    if (lastRes) return { res: lastRes, raw: lastRaw, answer: '', error: lastError };
    throw lastError || new Error('The AI could not be reached.');
  }

  function aiLocalAnswer(question) {
    const q = String(question || '').trim();
    const math = q.replace(/what is|what's|calculate|solve|compute|equals?|=|\?/gi, ' ').trim();
    if (/^[\d\s+\-*/().,%^]+$/.test(math) && /\d/.test(math)) {
      try {
        const expr = math.replace(/%/g, '/100').replace(/\^/g, '**');
        const val = Function('"use strict";return (' + expr + ')')();
        if (typeof val === 'number' && isFinite(val)) return q.replace(/\?+$/, '') + ' = ' + Math.round(val * 10000) / 10000 + '.';
      } catch (e) {}
    }
    return '';
  }
  function aiImageUrl(prompt) {
    const clean = String(prompt || '').replace(/[^\w\s.,'-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240) || 'a simple picture';
    const seed = Math.floor(Math.random() * 1000000);
    return 'https://image.pollinations.ai/prompt/' + encodeURIComponent(clean + ', school safe, clean digital art, no text') +
      '?width=768&height=768&seed=' + seed + '&nologo=true';
  }
  function aiImageServe(url) {
    try {
      const srv = serverUsable();
      if (srv) return xiesFetchUrl(srv, url);
    } catch (e) {}
    return url;
  }
  async function aiAskImage(text) {
    if (aiMaintBlocked()) {
      aiMessages.push({ role: 'error', content: aiMaintMessage() });
      aiRender();
      return;
    }
    const dblock = dailyBlockedMessage();
    if (dblock) {
      aiMessages.push({ role: 'error', content: dblock });
      aiRender();
      paintDailyNote();
      return;
    }
    const typed = String(text || '').trim().slice(0, 300);
    if (!typed) {
      aiMessages.push({ role: 'error', content: 'Type what you want the picture to show, then tap Make image. For example: a frog riding a bike.' });
      aiRender();
      try { aiInput.focus(); } catch (e) {}
      return;
    }
    dailyUse();
    aiMessages.push({ role: 'user', content: 'Make an image: ' + typed });
    aiRender();
    aiBusy = true;
    if (aiSend) { aiSend.disabled = true; aiSend.textContent = '\u2026'; }
    if (aiInput) { aiInput.value = ''; aiInput.style.height = 'auto'; }
    const direct = aiImageUrl(typed);
    let shown = false;
    try {
      const srv = serverUsable();
      const tries = [];
      if (srv) tries.push(xiesFetchUrl(srv, direct));
      tries.push(direct);
      // The free picture service makes one free image every 45 seconds. When it says how long
      // to wait, wait and try again by itself so Make image really makes the picture.
      for (let round = 0; round < 3 && !shown; round++) {
        let waitSec = 0;
        for (const u of tries) {
          if (shown) break;
          try {
            const ctl = typeof AbortController === 'function' ? new AbortController() : null;
            const timer = ctl ? setTimeout(() => { try { ctl.abort(); } catch (e) {} }, 70000) : null;
            const res = await fetch(u, { signal: ctl ? ctl.signal : undefined });
            if (timer) clearTimeout(timer);
            if (!res.ok) {
              try {
                const j = await res.json();
                const msg = String((j && j.error && j.error.message) || '');
                const m = msg.match(/retry after\s+(\d+)\s*s/i);
                if (m) waitSec = Math.max(waitSec, Math.min(60, Math.max(3, Number(m[1]) || 0)));
              } catch (e) {}
              continue;
            }
            const type = String(res.headers.get('content-type') || '').toLowerCase();
            if (type.indexOf('image/') !== 0) continue;
            const blob = await res.blob();
            if (!blob || blob.size < 500) continue;
            let url = direct;
            try { url = URL.createObjectURL(blob); } catch (e) {}
            aiMessages.push({
              role: 'assistant',
              content: 'Here is your picture of \u201c' + typed + '\u201d.',
              image: url,
              imageDirect: direct,
              imageAlt: 'Super AI image of ' + typed
            });
            aiRender();
            shown = true;
          } catch (e) {}
        }
        if (!shown && waitSec > 0 && round < 2) {
          aiFoot.textContent = 'Making your picture\u2026 waiting ' + waitSec + 's for the free picture service';
          await new Promise((r) => setTimeout(r, (waitSec + 1) * 1000));
          aiFoot.textContent = 'Making your picture of \u201c' + typed + '\u201d\u2026';
        } else if (!shown && waitSec === 0) {
          break;
        }
      }
    } catch (e) {}
    if (!shown) {
      aiMessages.push({ role: 'error', content: 'The free picture service is busy right now (it makes one free image every 45 seconds). Wait a moment and tap Make image again.' });
      aiRender();
    }
    aiBusy = false;
    if (aiSend) { aiSend.disabled = false; aiSend.textContent = 'Ask'; }
    if (aiFoot) aiFoot.textContent = aiStatusText();
  }

  async function aiAsk(text) {
    if (aiBusy) return;
    const question = String(text || '').trim().slice(0, 1200);
    if (!question) return;
    if (aiScreenMode) { aiScreenMode = false; syncAiScreenTuning(); }

    if (aiMaintBlocked()) {
      aiMessages.push({ role: 'error', content: aiMaintMessage() });
      aiRender();
      return;
    }

    if (aiCooldownUntil > Date.now()) {
      aiCooldownUntil = 0;
      if (aiCooldownTimer) {
        clearInterval(aiCooldownTimer);
        aiCooldownTimer = null;
      }
    }
    const dblock = dailyBlockedMessage();
    if (dblock) {
      aiMessages.push({ role: 'error', content: dblock });
      aiRender();
      paintDailyNote();
      return;
    }

    aiBusy = true;
    aiSend.disabled = true;
    aiSend.textContent = '\u2026';
    aiMessages.push({ role: 'user', content: question });
    aiRender();
    aiInput.value = '';
    aiInput.style.height = 'auto';
    let gotAnswer = false;
    const restorePrompt = () => {
      try {
        if (!aiInput || gotAnswer) return;
        if (!String(aiInput.value || '').trim()) {
          aiInput.value = question;
          aiInput.style.height = 'auto';
        }
      } catch (e) {}
    };

    const ctx = aiTabContext();
    const system = (fmMode
      ? 'You are FreeMilk AI, the safe website-fixer built into Xies. You ONLY help fix the Xies website: search, YouTube, games, movies, soundboard, backgrounds, settings, buttons, and loading speed (especially on a school Chromebook). ' +
        'If the user asks about anything else, politely say you only fix the Xies website. Keep every answer school-safe: no bad language, no violence, no adult topics, no personal details. ' +
        'Give short numbered steps that a learner can try. Mention the Fix Xies panel, Reload Xies, Clear page cache, Turn server off, or Settings when they fit. ' +
        'Never claim you changed the website yourself; only explain how to fix it.\n\nXies status: ' + xiesSelfCheck() +
        (ctx.url ? '\nCurrent tab: ' + ctx.title + '\nURL: ' + ctx.url : '\nCurrent tab: start page') + xiesFixContext()
      : 'You are Super AI, a powerful study helper for a learner. ' +
        'Think the whole question through first, then answer it: explain ideas step by step, check your work, show every step clearly, give simple examples and short practice questions, and finish every part of the question. ' +
        'Keep replies clear, correct and school-safe. Do not pretend to have browsed the live web. ' +
        'If page text is provided, use it when useful and say when you are unsure. ' +
        'Do not ask for personal details.' +
        (ctx.text
          ? '\n\nCurrent page: ' + ctx.title + '\nURL: ' + ctx.url + '\nVisible page text (may be cut off):\n' + ctx.text
          : (ctx.url ? '\n\nCurrent page: ' + ctx.title + '\nURL: ' + ctx.url + '\n(No readable page text is available for this tab.)' : ''))) + xiesFixContext();

    const apiMessages = [{ role: 'system', content: system.slice(0, 4500) }];
    aiMessages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .slice(-6)
      .forEach((m) => apiMessages.push({ role: m.role, content: m.content.slice(0, 1100) }));

    const plan = aiPlan();
    aiFoot.textContent = (fmMode ? 'FreeMilk AI' : 'Super AI') + ' \u00b7 ' + plan.strengthLabel + ' \u00b7 thinking\u2026 up to ' + plan.waitSec + 's';
    dailyUse();
    try {
      const result = await aiRequest(apiMessages, plan.models, {
        timeoutMs: plan.timeoutMs,
        maxTokens: plan.maxTokens,
        temperature: plan.temperature
      });
      const res = result.res;

      if (res && res.ok && result.answer) {
        aiMessages.push({ role: 'assistant', content: result.answer.trim().slice(0, 4000) });
        gotAnswer = true;
        aiCooldownUntil = 0;
        if (aiCooldownTimer) {
          clearInterval(aiCooldownTimer);
          aiCooldownTimer = null;
        }
        aiFoot.textContent = aiStatusText();
        aiRender();
        if (wsPromptWantsCode(question, result.answer)) {
          wsOpenFromText(result.answer, { split: true });
        }
      } else {
        const local = aiLocalAnswer(question);
        if (local) {
          gotAnswer = true;
          aiCooldownUntil = 0;
          aiMessages.push({ role: 'assistant', content: local });
          restorePrompt();
          aiFoot.textContent = aiStatusText();
          aiRender();
          if (wsPromptWantsCode(question, local)) wsOpenFromText(local, { split: true });
          return;
        }
        const raw = String(result.raw || '').replace(/\r/g, '').trim();
        let reason = '';
        try {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.error) {
            reason = parsed.error.message || (typeof parsed.error === 'string' ? parsed.error : '');
          }
        } catch (e) {
          reason = raw.replace(/\s+/g, ' ').slice(0, 160);
        }
        if (!reason && res) reason = 'HTTP ' + res.status;

        const busy = res && (res.status === 429 || res.status === 503 || res.status === 402);
        if (busy) {
          restorePrompt();
          aiMessages.push({ role: 'error', content: 'The free AI is taking a short pause. Your prompt is still in the box \u2014 tap Ask again to retry.' });
          aiRender();
        } else {
          restorePrompt();
          aiMessages.push({ role: 'error', content: 'AI error: ' + (reason || 'try again') });
          aiRender();
        }
      }
    } catch (err) {
      const msg = err && err.message ? String(err.message) : '';
      restorePrompt();
      const local = aiLocalAnswer(question);
      if (local) {
        gotAnswer = true;
        aiCooldownUntil = 0;
        aiMessages.push({ role: 'assistant', content: local });
        aiFoot.textContent = aiStatusText();
        aiRender();
        if (wsPromptWantsCode(question, local)) wsOpenFromText(local, { split: true });
        return;
      }
      if (msg && /long|time limit/i.test(msg)) {
        aiMessages.push({ role: 'error', content: msg + ' Try Fast, or choose a longer time limit.' });
      } else if (msg && /provider|base URL|API key|model|HTTP \d|blocked|invalid/i.test(msg)) {
        aiMessages.push({ role: 'error', content: 'AI error: ' + msg });
      } else {
        aiMessages.push({ role: 'error', content: 'The AI could not be reached. Check your connection and try again.' });
      }
      aiRender();
    } finally {
      aiBusy = false;
      aiSend.textContent = 'Ask';
      aiSend.disabled = aiMaintBlocked() || aiCooldownUntil > Date.now();
      if (aiCooldownUntil <= Date.now()) aiFoot.textContent = aiStatusText();
    }
  }

  let xiesMiniStream = null;
  let xiesMiniVideo = null;
  let xiesMiniBusy = false;
  function xiesMiniStop() {
    try { if (xiesMiniStream) xiesMiniStream.getTracks().forEach((t) => t.stop()); } catch (e) {}
    xiesMiniStream = null;
    try { if (xiesMiniVideo) { xiesMiniVideo.pause(); xiesMiniVideo.srcObject = null; } } catch (e) {}
    xiesMiniVideo = null;
    const p = document.getElementById('xiesMini');
    if (p) { try { p.remove(); } catch (e) {} }
  }
  function xiesMiniFrame() {
    return new Promise((resolve) => {
      try {
        const v = xiesMiniVideo;
        if (!v || !v.videoWidth) { resolve(''); return; }
        const scale = Math.min(1, 960 / v.videoWidth);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(v.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(v.videoHeight * scale));
        canvas.getContext('2d').drawImage(v, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      } catch (e) { resolve(''); }
    });
  }
  function xiesMiniShow(stream) {
    xiesMiniStop();
    xiesMiniStream = stream;
    const v = document.createElement('video');
    v.srcObject = stream;
    v.muted = true;
    v.playsInline = true;
    xiesMiniVideo = v;
    try { v.play(); } catch (e) {}
    try {
      stream.getVideoTracks().forEach((t) => t.addEventListener('ended', xiesMiniStop));
    } catch (e) {}
    const p = document.createElement('div');
    p.id = 'xiesMini';
    p.style.cssText = 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:2147483640;width:min(92vw,330px);border-radius:18px;border:1px solid #2a3650;background:#0d1425;color:#f1f5ff;box-shadow:0 20px 50px rgba(0,0,0,.55);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overflow:hidden';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;background:#111c33;border-bottom:1px solid #22304a;font-size:.74rem;font-weight:800';
    const ttl = document.createElement('span');
    ttl.textContent = 'Super AI \u00b7 seeing your screen';
    const stop = document.createElement('button');
    stop.type = 'button';
    stop.textContent = 'Stop';
    stop.style.cssText = 'appearance:none;border:1px solid #2a3650;border-radius:8px;background:#16223a;color:#cbd5e1;font:700 .68rem/1 inherit;padding:5px 8px;cursor:pointer';
    stop.addEventListener('click', xiesMiniStop);
    head.appendChild(ttl);
    head.appendChild(stop);
    const ans = document.createElement('div');
    ans.id = 'xiesMiniAns';
    ans.style.cssText = 'padding:12px;min-height:72px;font-size:1.08rem;font-weight:700;line-height:1.3;overflow-wrap:anywhere';
    ans.textContent = 'Type a question about what is on your screen, for example in IXL, and tap Ask.';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:6px;padding:0 10px 10px';
    const inp = document.createElement('input');
    inp.id = 'xiesMiniIn';
    inp.type = 'text';
    inp.placeholder = 'Ask about your screen\u2026';
    inp.autocomplete = 'off';
    inp.style.cssText = 'flex:1;min-width:0;height:40px;border-radius:10px;border:1px solid #2a3650;background:#0a1120;color:#f1f5ff;padding:0 10px;font:500 .86rem/1.2 inherit;outline:none';
    const btn = document.createElement('button');
    btn.id = 'xiesMiniAsk';
    btn.type = 'button';
    btn.textContent = 'Ask';
    btn.style.cssText = 'appearance:none;border:0;border-radius:10px;padding:0 14px;height:40px;background:linear-gradient(90deg,#6366f1,#a855f7);color:#fff;font:800 .82rem/1 inherit;cursor:pointer';
    const ask = async () => {
      const q = String(inp.value || '').trim();
      if (!q || xiesMiniBusy) return;
      if (aiMaintBlocked()) { ans.textContent = aiMaintMessage(); return; }
      const dblock = dailyBlockedMessage();
      if (dblock) { ans.textContent = dblock; return; }
      xiesMiniBusy = true;
      btn.disabled = true;
      btn.textContent = '\u2026';
      ans.textContent = 'Looking at your screen\u2026';
      const image = await xiesMiniFrame();
      const sPlan = aiScreenPlan();
      dailyUse();
      const sys = 'You are Super AI, a powerful study helper, looking at the user\u2019s screen while they share it. ' +
        'Read the screen and answer the question about it with one short, clear, school-safe answer first, then at most two short steps if needed. ' +
        'Never write links or ask for personal details.' +
        (sPlan.strength === 'deep' ? ' Read every detail on the screen carefully before answering.' : '');
      const content = [{ type: 'text', text: q }];
      if (image) content.push({ type: 'image_url', image_url: { url: image } });
      let answer = '';
      try {
        const result = await aiRequest(
          [{ role: 'system', content: sys }, { role: 'user', content: content }],
          ['Qwen2.5-VL-72B-Instruct', 'qwen3-vl-30b-a3b'],
          { forceFree: true, timeoutMs: sPlan.timeoutMs, maxTokens: Math.min(sPlan.maxTokens, 450), temperature: sPlan.temperature }
        );
        if (result && result.res && result.res.ok && result.answer) answer = result.answer;
      } catch (e) {}
      if (!answer) {
        try { answer = aiLocalAnswer(q) || ''; } catch (e) {}
      }
      if (!answer) answer = 'The free AI is busy right now. Tap Ask again in a moment.';
      ans.textContent = safeWords(String(answer).trim().slice(0, 900));
      xiesMiniBusy = false;
      btn.disabled = false;
      btn.textContent = 'Ask';
      inp.value = '';
    };
    btn.addEventListener('click', ask);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ask(); } });
    row.appendChild(inp);
    row.appendChild(btn);
    p.appendChild(head);
    p.appendChild(ans);
    p.appendChild(row);
    (document.body || document.documentElement).appendChild(p);
  }

  async function aiAskScreen() {
    if (aiBusy) return;
    showAiScreenBar();
    if (aiMaintBlocked()) {
      aiMessages.push({ role: 'error', content: aiMaintMessage() });
      aiRender();
      return;
    }
    const dblockS = dailyBlockedMessage();
    if (dblockS) {
      aiMessages.push({ role: 'error', content: dblockS });
      aiRender();
      paintDailyNote();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      aiMessages.push({ role: 'error', content: 'Screen sharing is not available here. Pick a screenshot instead.' });
      aiRender();
      try { screenFile.click(); } catch (e) {}
      return;
    }
    if (aiCooldownUntil > Date.now()) {
      const left = Math.ceil((aiCooldownUntil - Date.now()) / 1000);
      aiMessages.push({ role: 'error', content: 'The free AI is busy. Wait ' + left + ' more second' + (left === 1 ? '' : 's') + ', then share your screen.' });
      aiRender();
      updateAiCooldown();
      return;
    }

    let stream = null;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      await new Promise((r) => setTimeout(r, 450));
      const maxW = 960;
      const vw = video.videoWidth || 960;
      const vh = video.videoHeight || 600;
      const scale = Math.min(1, maxW / Math.max(1, vw));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(vw * scale));
      canvas.height = Math.max(1, Math.round(vh * scale));
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = canvas.toDataURL('image/jpeg', 0.72);
      try { video.pause(); } catch (e) {}
      const keepStream = stream;
      stream = null;
      try { xiesMiniShow(keepStream); } catch (e) {}

      aiBusy = true;
      aiSend.disabled = true;
      aiSend.textContent = '\u2026';
      aiMessages.push({ role: 'user', content: 'I shared my screen. Help me with what is on it.' });
      aiRender();

      const ctx = aiTabContext();
      const sPlan = aiScreenPlan();
      const sys = (fmMode ? 'You are FreeMilk AI, the safe website-fixer built into Xies. ' : 'You are Super AI, a powerful study helper. ') +
        'The user shared a screenshot of their screen. ' +
        'Read what is on screen and help with schoolwork, homework, or the app they are using. ' +
        'If it is unclear, say what you can see and ask one short question. Keep it clear and not too long.' +
        (sPlan.strength === 'deep' ? ' Take extra care: read every detail on the screenshot carefully before answering.' : '') +
        (ctx.url ? '\nCurrent tab: ' + ctx.title + '\nURL: ' + ctx.url : '');
      const apiMessages = [
        { role: 'system', content: sys.slice(0, 1800) },
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Here is a screenshot of my screen. What is on it, and how can you help?' },
            { type: 'image_url', image_url: { url: image } }
          ]
        }
      ];
      dailyUse();
      aiFoot.textContent = (fmMode ? 'FreeMilk AI' : 'Super AI') + ' \u00b7 Screen help \u00b7 ' + sPlan.strengthLabel + ' \u00b7 reading\u2026 up to ' + sPlan.waitSec + 's';
      const result = await aiRequest(apiMessages, ['Qwen2.5-VL-72B-Instruct', 'qwen3-vl-30b-a3b'], {
        forceFree: true,
        timeoutMs: sPlan.timeoutMs,
        maxTokens: sPlan.maxTokens,
        temperature: sPlan.temperature
      });
      const res = result.res;
      if (res && res.ok && result.answer) {
        aiMessages.push({ role: 'assistant', content: result.answer.trim().slice(0, 4000) });
        aiCooldownUntil = 0;
        aiFoot.textContent = 'Free AI \u00b7 ready';
        aiRender();
      } else {
        let reason = '';
        try {
          const parsed = JSON.parse(String(result.raw || ''));
          if (parsed && parsed.error) reason = parsed.error.message || '';
        } catch (e) {}
        if (!reason && res) reason = 'HTTP ' + res.status;
        aiMessages.push({ role: 'error', content: 'Screen help failed: ' + (reason || 'try again') });
        aiRender();
      }
    } catch (err) {
      if (stream) {
        try { stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
      }
      const name = err && err.name ? err.name : '';
      if (name === 'NotSupportedError' || name === 'TypeError') {
        aiMessages.push({ role: 'error', content: 'Screen sharing is not supported here. Pick a screenshot instead.' });
        aiRender();
        try { screenFile.click(); } catch (e) {}
      } else {
        aiMessages.push({ role: 'error', content: 'Screen sharing was cancelled or blocked. Allow it and try again, or upload a screenshot.' });
        aiRender();
      }
    } finally {
      aiBusy = false;
      aiSend.textContent = 'Ask';
      aiSend.disabled = aiCooldownUntil > Date.now();
    }
  }

  function readShotFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          try {
            const max = 960;
            const scale = Math.min(1, max / Math.max(img.width || max, img.height || max));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round((img.width || max) * scale));
            canvas.height = Math.max(1, Math.round((img.height || max) * scale));
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            let data;
            try { data = canvas.toDataURL('image/jpeg', 0.72); } catch (e) { data = String(reader.result); }
            resolve(data);
          } catch (e) {
            reject(e);
          }
        };
        img.onerror = () => reject(new Error('Not an image'));
        img.src = String(reader.result);
      };
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.readAsDataURL(file);
    });
  }

  async function aiVisionSend(image, userText) {
    aiBusy = true;
    aiSend.disabled = true;
    aiSend.textContent = '\u2026';
    aiMessages.push({ role: 'user', content: userText });
    aiRender();
    const ctx = aiTabContext();
    const sPlan = aiScreenPlan();
    const sys = (fmMode ? 'You are FreeMilk AI, the safe website-fixer built into Xies. ' : 'You are Super AI, a powerful study helper. ') +
      'The user shared a screenshot. ' +
      'Read what is on it and help with schoolwork, homework, or the app they are using. ' +
      'If it is unclear, say what you can see and ask one short question. Keep it clear and not too long.' +
      (sPlan.strength === 'deep' ? ' Take extra care: read every detail on the screenshot carefully before answering.' : '') +
      (ctx.url ? '\nCurrent tab: ' + ctx.title + '\nURL: ' + ctx.url : '');
    const apiMessages = [
      { role: 'system', content: sys.slice(0, 1800) },
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Here is a screenshot. What is on it, and how can you help?' },
          { type: 'image_url', image_url: { url: image } }
        ]
      }
    ];
    try {
      dailyUse();
      aiFoot.textContent = (fmMode ? 'FreeMilk AI' : 'Super AI') + ' \u00b7 Screen help \u00b7 ' + sPlan.strengthLabel + ' \u00b7 reading\u2026 up to ' + sPlan.waitSec + 's';
      const result = await aiRequest(apiMessages, ['Qwen2.5-VL-72B-Instruct', 'qwen3-vl-30b-a3b'], {
        forceFree: true,
        timeoutMs: sPlan.timeoutMs,
        maxTokens: sPlan.maxTokens,
        temperature: sPlan.temperature
      });
      const res = result.res;
      if (res && res.ok && result.answer) {
        aiMessages.push({ role: 'assistant', content: result.answer.trim().slice(0, 4000) });
        aiCooldownUntil = 0;
        aiFoot.textContent = 'Free AI \u00b7 ready';
        aiRender();
      } else {
        let reason = '';
        try {
          const parsed = JSON.parse(String(result.raw || ''));
          if (parsed && parsed.error) reason = parsed.error.message || '';
        } catch (e) {}
        if (!reason && res) reason = 'HTTP ' + res.status;
        aiMessages.push({ role: 'error', content: 'Screen help failed: ' + (reason || 'try again') });
        aiRender();
      }
    } catch (err) {
      aiMessages.push({ role: 'error', content: 'The AI could not be reached. Check your connection and try again.' });
      aiRender();
    } finally {
      aiBusy = false;
      aiSend.textContent = 'Ask';
      aiSend.disabled = aiCooldownUntil > Date.now();
    }
  }

  async function aiAskScreenshot(file) {
    if (!file || aiBusy) return;
    showAiScreenBar();
    const dblockQ = dailyBlockedMessage();
    if (dblockQ) {
      aiMessages.push({ role: 'error', content: dblockQ });
      aiRender();
      paintDailyNote();
      return;
    }
    if (aiCooldownUntil > Date.now()) {
      const left = Math.ceil((aiCooldownUntil - Date.now()) / 1000);
      aiMessages.push({ role: 'error', content: 'The free AI is busy. Wait ' + left + ' more second' + (left === 1 ? '' : 's') + ', then try again.' });
      aiRender();
      updateAiCooldown();
      return;
    }
    try {
      const image = await readShotFile(file);
      await aiVisionSend(image, 'I uploaded a screenshot. Help me with what is on it.');
    } catch (e) {
      aiMessages.push({ role: 'error', content: 'Could not read that screenshot. Pick a JPG, PNG or WebP image.' });
      aiRender();
    }
  }

  aiShot.addEventListener('click', () => { showAiScreenBar(); screenFile.click(); });
  screenFile.addEventListener('change', () => {
    if (screenFile.files && screenFile.files[0]) aiAskScreenshot(screenFile.files[0]);
    screenFile.value = '';
  });
  if (aiScreenStrengthSel) aiScreenStrengthSel.addEventListener('change', () => setAiScreenTuning(aiScreenStrengthSel.value, null));
  if (aiScreenTimeSel) aiScreenTimeSel.addEventListener('change', () => setAiScreenTuning(null, aiScreenTimeSel.value));

  aiBtn.addEventListener('click', () => {
    if (!aiOpen) setAiMode(false);
    aiSetOpen(!aiOpen);
  });
  aiClose.addEventListener('click', () => aiSetOpen(false));
  aiClear.addEventListener('click', () => {
    aiMessages = [];
    aiRender();
    updateAiContext();
    try { aiInput.focus(); } catch (e) {}
  });
  aiForm.addEventListener('submit', (e) => {
    e.preventDefault();
    aiAsk(aiInput.value);
  });
  aiInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      aiAsk(aiInput.value);
    }
  });
  aiInput.addEventListener('input', () => {
    aiInput.style.height = 'auto';
    aiInput.style.height = Math.min(110, aiInput.scrollHeight) + 'px';
  });
  document.querySelectorAll('.study-chips .ai-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      if (chip.id === 'aiScreen') {
        aiAskScreen();
        return;
      }
      if (chip.id === 'aiImg') {
        aiAskImage(aiInput.value);
        return;
      }
      aiAsk(chip.getAttribute('data-prompt') || chip.textContent);
    });
  });
  document.querySelectorAll('#aiFmChips .ai-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      if (chip.id === 'aiImgFm') {
        aiAskImage(aiInput.value);
        return;
      }
      aiAsk(chip.getAttribute('data-prompt') || chip.textContent);
    });
  });

  // ===== Quiz helper (Blooket, Gimkit and Kahoot) =====
  const QUIZ_KEY = 'xies_quiz_history';
  const QUIZ_GAMES = ['Blooket', 'Gimkit', 'Kahoot'];
  let quizGame = 'Kahoot';
  let quizBusy = false;

  function quizEl(id) { return document.getElementById(id); }
  function quizReadHistory() {
    try {
      const list = JSON.parse(storageGet(QUIZ_KEY) || '[]');
      if (Array.isArray(list)) return list.filter((x) => x && typeof x.q === 'string' && typeof x.a === 'string').slice(0, 6);
    } catch (e) {}
    return [];
  }
  function quizSaveHistory(list) {
    try { storageSet(QUIZ_KEY, JSON.stringify((list || []).slice(0, 6))); } catch (e) {}
  }
  function quizParseChoices(text) {
    const out = [];
    const add = (letter, val) => {
      const L = String(letter || '').toUpperCase();
      const t = String(val || '').replace(/\s+/g, ' ').trim().slice(0, 120);
      if (!/^[A-D]$/.test(L) || !t || out.some((c) => c.letter === L)) return;
      out.push({ letter: L, text: t });
    };
    String(text || '').split(/\n+/).forEach((line) => {
      const s = line.trim();
      if (!s) return;
      let m = s.match(/^\(?([A-Da-d])[\).:\-]\s*(.+)$/);
      if (m) { add(m[1], m[2]); return; }
      m = s.match(/^\(?([1-4])[\).:\-]\s*(.+)$/);
      if (m) add(String.fromCharCode(64 + Number(m[1])), m[2]);
    });
    if (out.length < 2) {
      const joined = String(text || '').replace(/\s+/g, ' ');
      const re = /(?:^|\s)\(?([A-Da-d])[\).:\-]\s*(.+?)(?=\s+\(?[A-Da-d][\).:\-]\s|\s*$)/g;
      let m;
      out.length = 0;
      while ((m = re.exec(joined)) && out.length < 4) add(m[1], m[2]);
      if (out.length < 2) out.length = 0;
    }
    return out.slice(0, 4).sort((a, b) => (a.letter < b.letter ? -1 : 1));
  }
  function quizCleanAnswer(raw) {
    let s = String(raw || '').replace(/\r/g, '').trim();
    s = s.replace(/```[\s\S]*?```/g, ' ').replace(/[*_`#>]/g, ' ');
    s = s.replace(/https?:\/\/\S+|www\.\S+/gi, ' ').replace(/\s+/g, ' ').trim();
    s = s.replace(/^(the\s+)?(correct\s+)?answer(\s+is)?\s*[:\-]?\s*/i, '').trim();
    const words = s.split(' ');
    if (words.length > 14) s = words.slice(0, 14).join(' ') + '\u2026';
    return s.slice(0, 90);
  }
  function quizLocalAnswer(question) {
    const q = String(question || '');
    const math = q.replace(/what is|what's|whats|calculate|solve|compute|equals?|=|\?/gi, ' ').trim();
    if (/^[\d\s+\-*/().,%^]+$/.test(math) && /\d/.test(math)) {
      try {
        const val = Function('"use strict";return (' + math.replace(/%/g, '/100').replace(/\^/g, '**') + ')')();
        if (typeof val === 'number' && isFinite(val)) return String(Math.round(val * 10000) / 10000);
      } catch (e) {}
    }
    return '';
  }
  function quizShowAnswer(text, waiting) {
    const box = quizEl('quizAnswer');
    if (!box) return;
    box.classList.toggle('wait', !!waiting);
    box.textContent = String(text || '') || 'Your answer shows here';
  }
  function quizRenderChoices(choices, picked) {
    const box = quizEl('quizChoices');
    if (!box) return;
    box.textContent = '';
    (choices || []).forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'quiz-choice' + (picked && picked === c.letter ? ' on' : '');
      const strong = document.createElement('b');
      strong.textContent = c.letter;
      b.appendChild(strong);
      b.appendChild(document.createTextNode(c.text));
      b.addEventListener('click', () => quizAsk(null, c));
      box.appendChild(b);
    });
  }
  function quizSetGame(name) {
    const g = String(name || '');
    if (QUIZ_GAMES.indexOf(g) >= 0) quizGame = g;
    Array.from(document.querySelectorAll('#quizGames .quiz-game')).forEach((b) => {
      const on = b.getAttribute('data-quiz-game') === quizGame;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function quizPaintFoot() {
    const foot = quizEl('quizFoot');
    if (!foot) return;
    const p = aiPlan();
    foot.textContent = 'Thinking level: ' + p.strengthLabel + (p.dev ? ' \u00b7 developer unlimited' : ' \u00b7 up to ' + p.waitSec + 's') + ' \u00b7 one short answer only';
  }
  function quizRenderHistory() {
    const box = quizEl('quizHistory');
    if (!box) return;
    box.textContent = '';
    const list = quizReadHistory();
    if (!list.length) {
      const empty = document.createElement('p');
      empty.className = 'review-note';
      empty.textContent = 'No answers yet. They show here after you ask one.';
      box.appendChild(empty);
      return;
    }
    list.forEach((h) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'review-item';
      row.style.textAlign = 'left';
      row.style.cursor = 'pointer';
      const strong = document.createElement('strong');
      strong.textContent = String(h.a || '').slice(0, 90);
      const span = document.createElement('span');
      span.textContent = (h.game || 'Quiz') + ' \u00b7 ' + String(h.q || '').replace(/\s+/g, ' ').slice(0, 80);
      row.appendChild(strong);
      row.appendChild(span);
      row.addEventListener('click', () => {
        const qEl = quizEl('quizQ');
        if (qEl) qEl.value = h.q;
        quizSetGame(h.game);
        quizShowAnswer(h.a, false);
        quizRenderChoices(quizParseChoices(h.q), '');
        const note = quizEl('quizNote');
        if (note) note.textContent = 'Loaded from your history on this device. Tap Get answer to ask again.';
      });
      box.appendChild(row);
    });
  }
  function openQuizPanel(open) {
    const panel = quizEl('quizPanel');
    if (!panel) return;
    if (open) {
      if (aiOpen) aiSetOpen(false);
      if (settingsOpen) openSettings(false);
      const sp = quizEl('studyPanel');
      if (sp && sp.classList.contains('show')) { sp.classList.remove('show'); sp.setAttribute('aria-hidden', 'true'); }
    }
    panel.classList.toggle('show', !!open);
    panel.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) {
      quizSetGame(quizGame);
      quizRenderHistory();
      quizPaintFoot();
      const qEl = quizEl('quizQ');
      if (qEl) { try { qEl.focus(); } catch (e) {} }
    }
  }
  async function quizAsk(overrideText, pickedChoice) {
    if (quizBusy) return;
    const qEl = quizEl('quizQ');
    const note = quizEl('quizNote');
    const askBtn = quizEl('quizAsk');
    const raw = String(overrideText != null ? overrideText : (qEl ? qEl.value : '')).trim().slice(0, 1200);
    if (!raw) {
      if (note) note.textContent = 'Type or paste a quiz question first.';
      if (qEl) { try { qEl.focus(); } catch (e) {} }
      return;
    }
    if (aiMaintBlocked()) {
      quizShowAnswer(aiMaintMessage(), true);
      if (note) note.textContent = 'The AI helper is on maintenance right now.';
      return;
    }
    const dblock = dailyBlockedMessage();
    if (dblock) {
      quizShowAnswer(dblock, true);
      if (note) note.textContent = 'Daily AI limit reached.';
      return;
    }
    const choices = quizParseChoices(raw);
    const picked = pickedChoice && pickedChoice.letter ? pickedChoice : null;
    quizRenderChoices(choices, picked ? picked.letter : '');
    const plan = aiPlan();
    quizBusy = true;
    if (askBtn) { askBtn.disabled = true; askBtn.textContent = '\u2026'; }
    quizShowAnswer('Thinking\u2026', true);
    if (note) note.textContent = quizGame + ' \u00b7 ' + plan.strengthLabel + ' \u00b7 working on it\u2026';
    dailyUse();
    const sys = 'You are Xies Quiz Helper, a fast answer helper for school quiz games like Blooket, Gimkit and Kahoot. ' +
      'Give ONE short school-safe answer to the quiz question, at most 6 words, with no explanation. ' +
      (choices.length ? 'This question is multiple choice. Reply with the letter of the correct choice, a dash, then its text, like "B - 42". ' : '') +
      (picked ? 'The player tapped choice ' + picked.letter + ' (' + picked.text + '). Start your reply with Yes or No, then one very short reason, like "Yes - it is 42". ' : '') +
      'Never write links, website addresses, or ask for personal details. Keep every word school-safe.';
    const userMsg = 'Game: ' + quizGame + '\nQuestion:\n' + raw +
      (choices.length ? '\nChoices:\n' + choices.map((c) => c.letter + ') ' + c.text).join('\n') : '');
    let answer = '';
    try {
      const result = await aiRequest(
        [{ role: 'system', content: sys }, { role: 'user', content: userMsg }],
        plan.models,
        { timeoutMs: plan.timeoutMs, maxTokens: Math.min(plan.maxTokens, 180), temperature: 0.2 }
      );
      if (result && result.res && result.res.ok && result.answer) answer = result.answer;
    } catch (e) {}
    answer = safeWords(quizCleanAnswer(answer));
    if (!answer) answer = quizLocalAnswer(raw);
    if (!answer) answer = 'The free AI is busy right now. Tap Get answer to try again.';
    quizBusy = false;
    if (askBtn) { askBtn.disabled = false; askBtn.textContent = 'Get answer'; }
    quizShowAnswer(answer, false);
    const hit = answer.match(/^(?:\(?([A-D])\)?\s*[\u2014\-:.)]\s*)/);
    quizRenderChoices(choices, hit ? hit[1].toUpperCase() : '');
    if (note) note.textContent = quizGame + ' \u00b7 ' + plan.strengthLabel + ' \u00b7 answered on this device only, nothing opened.';
    const hist = quizReadHistory().filter((x) => !(x.q === raw && x.game === quizGame));
    hist.unshift({ q: raw.slice(0, 400), a: answer.slice(0, 120), game: quizGame, at: Date.now() });
    quizSaveHistory(hist);
    quizRenderHistory();
    quizPaintFoot();
  }
  (function initQuizHelper() {
    const quizBtn = quizEl('quizBtn');
    if (quizBtn) quizBtn.addEventListener('click', () => openQuizPanel(true));
    const quizCloseBtn = quizEl('quizClose');
    if (quizCloseBtn) quizCloseBtn.addEventListener('click', () => openQuizPanel(false));
    const quizAskBtn = quizEl('quizAsk');
    if (quizAskBtn) quizAskBtn.addEventListener('click', () => quizAsk());
    const quizClearBtn = quizEl('quizClear');
    if (quizClearBtn) quizClearBtn.addEventListener('click', () => {
      const qEl = quizEl('quizQ');
      if (qEl) { qEl.value = ''; try { qEl.focus(); } catch (e) {} }
      quizShowAnswer('', false);
      quizRenderChoices([], '');
      const note = quizEl('quizNote');
      if (note) note.textContent = 'Cleared. Type a new question.';
    });
    Array.from(document.querySelectorAll('#quizGames .quiz-game')).forEach((b) => {
      b.addEventListener('click', () => { quizSetGame(b.getAttribute('data-quiz-game')); quizPaintFoot(); });
    });
    const quizPanelEl = quizEl('quizPanel');
    if (quizPanelEl) quizPanelEl.addEventListener('click', (e) => { if (e.target === quizPanelEl) openQuizPanel(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && quizPanelEl && quizPanelEl.classList.contains('show')) {
        e.preventDefault();
        openQuizPanel(false);
      }
    });
    quizSetGame(quizGame);
    quizRenderHistory();
    quizPaintFoot();
  })();

  // ===== Study timer with break reminders =====
  const STUDY_CFG_KEY = 'xies_study_cfg';
  const STUDY_DAY_KEY = 'xies_study_day';
  let stuMode = 'focus';
  let stuRunning = false;
  let stuLeft = 25 * 60000;
  let stuEndsAt = 0;
  let stuTick = null;
  let stuAudio = null;
  let stuCfg = { focus: 25, brk: 5 };
  function stuEl(id) { return document.getElementById(id); }
  function stuReadCfg() {
    try {
      const o = JSON.parse(storageGet(STUDY_CFG_KEY) || 'null');
      if (o && typeof o === 'object') {
        const f = Number(o.focus) || 0;
        const b = Number(o.brk) || 0;
        stuCfg = { focus: f >= 1 && f <= 180 ? f : 25, brk: b >= 1 && b <= 60 ? b : 5 };
      }
    } catch (e) {}
  }
  function stuSaveCfg() {
    try { storageSet(STUDY_CFG_KEY, JSON.stringify(stuCfg)); } catch (e) {}
  }
  function stuDayKey() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function stuTodayRead() {
    try {
      const o = JSON.parse(storageGet(STUDY_DAY_KEY) || 'null');
      if (o && o.d === stuDayKey()) return Math.max(0, Number(o.n) || 0);
    } catch (e) {}
    return 0;
  }
  function stuTodaySave(n) {
    try { storageSet(STUDY_DAY_KEY, JSON.stringify({ d: stuDayKey(), n: Math.max(0, Number(n) || 0) })); } catch (e) {}
  }
  function stuFmt(ms) {
    const s = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  function stuChime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!stuAudio) stuAudio = new Ctx();
      const ctx = stuAudio;
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      const now = ctx.currentTime;
      // A gentle three-note chime made right inside Xies (no sound files, nothing outside).
      [[523.25, 0], [659.25, 0.18], [783.99, 0.36]].forEach((pair) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = pair[0];
        const at = now + pair[1];
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.16, at + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.8);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(at);
        osc.stop(at + 0.85);
      });
    } catch (e) {}
  }
  function stuPhaseMs(mode) { return (mode === 'break' ? stuCfg.brk : stuCfg.focus) * 60000; }
  function stuPaint() {
    const modeEl = stuEl('studyMode');
    const timeEl = stuEl('studyTime');
    const barEl = stuEl('studyBar');
    const fill = stuEl('studyBarFill');
    const startBtn = stuEl('studyStart');
    const pauseBtn = stuEl('studyPause');
    const todayEl = stuEl('studyToday');
    const total = Math.max(1, stuPhaseMs(stuMode));
    const left = stuRunning ? Math.max(0, stuEndsAt - Date.now()) : Math.max(0, stuLeft);
    if (modeEl) {
      modeEl.textContent = stuMode === 'break' ? ('Break' + (stuRunning ? '' : ' \u00b7 paused')) : (stuRunning ? 'Focus' : (stuLeft < total - 500 ? 'Focus \u00b7 paused' : 'Focus \u00b7 ready'));
      modeEl.classList.toggle('break', stuMode === 'break');
    }
    if (timeEl) timeEl.textContent = stuFmt(left);
    if (fill) fill.style.width = Math.max(0, Math.min(100, 100 - (left / total) * 100)) + '%';
    if (barEl) barEl.classList.toggle('break', stuMode === 'break');
    if (startBtn) {
      startBtn.textContent = stuRunning ? 'Running\u2026' : (stuLeft < total - 500 ? 'Resume' : 'Start');
      startBtn.disabled = stuRunning;
    }
    if (pauseBtn) pauseBtn.disabled = !stuRunning;
    if (todayEl) todayEl.textContent = 'Focus sessions finished today: ' + stuTodayRead();
  }
  function stuStopTick() {
    if (stuTick) { clearInterval(stuTick); stuTick = null; }
  }
  function stuStep() {
    if (!stuRunning) return;
    const left = stuEndsAt - Date.now();
    if (left > 0) { stuLeft = left; stuPaint(); return; }
    stuNextPhase();
  }
  function stuNextPhase() {
    const noteEl = stuEl('studyNote');
    if (stuMode === 'focus') {
      stuTodaySave(stuTodayRead() + 1);
      stuChime();
      stuMode = 'break';
      stuLeft = stuPhaseMs('break');
      stuEndsAt = Date.now() + stuLeft;
      stuRunning = true;
      if (noteEl) noteEl.textContent = 'Focus finished \u2014 take a break. Xies will chime again when the break ends.';
      stuPaint();
      return;
    }
    stuChime();
    stuMode = 'focus';
    stuLeft = stuPhaseMs('focus');
    stuEndsAt = Date.now() + stuLeft;
    stuRunning = true;
    if (noteEl) noteEl.textContent = 'Break over \u2014 back to focus. Keep going, you have got this.';
    stuPaint();
  }
  function stuStart() {
    if (stuRunning) return;
    if (stuLeft <= 500) stuLeft = stuPhaseMs(stuMode);
    stuEndsAt = Date.now() + stuLeft;
    stuRunning = true;
    const noteEl = stuEl('studyNote');
    if (noteEl) noteEl.textContent = stuMode === 'break' ? 'Break time \u2014 stand up and stretch.' : 'Focus time \u2014 the timer keeps going even if you close this panel.';
    stuStopTick();
    stuTick = setInterval(stuStep, 250);
    stuPaint();
  }
  function stuPause() {
    if (!stuRunning) return;
    stuLeft = Math.max(0, stuEndsAt - Date.now());
    stuRunning = false;
    stuStopTick();
    const noteEl = stuEl('studyNote');
    if (noteEl) noteEl.textContent = 'Paused. Tap Resume to keep going.';
    stuPaint();
  }
  function stuReset() {
    stuRunning = false;
    stuStopTick();
    stuMode = 'focus';
    stuLeft = stuPhaseMs('focus');
    const noteEl = stuEl('studyNote');
    if (noteEl) noteEl.textContent = 'Reset. Pick your focus and break time, then tap Start.';
    stuPaint();
  }
  function stuSetLengths() {
    const fSel = stuEl('studyFocus');
    const bSel = stuEl('studyBreak');
    const f = Number(fSel && fSel.value) || 25;
    const b = Number(bSel && bSel.value) || 5;
    stuCfg = { focus: f >= 1 && f <= 180 ? f : 25, brk: b >= 1 && b <= 60 ? b : 5 };
    stuSaveCfg();
    if (!stuRunning) {
      stuLeft = stuPhaseMs(stuMode);
      stuPaint();
    }
  }
  function stuOpen(open) {
    const panel = stuEl('studyPanel');
    if (!panel) return;
    if (open) {
      if (aiOpen) aiSetOpen(false);
      if (settingsOpen) openSettings(false);
      const qp = quizEl('quizPanel');
      if (qp && qp.classList.contains('show')) openQuizPanel(false);
    }
    panel.classList.toggle('show', !!open);
    panel.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) stuPaint();
  }
  (function stuInit() {
    stuReadCfg();
    stuMode = 'focus';
    stuLeft = stuPhaseMs('focus');
    const fSel = stuEl('studyFocus');
    const bSel = stuEl('studyBreak');
    const ensureOpt = (sel, val) => {
      if (!sel) return;
      if (!Array.from(sel.options).some((o) => Number(o.value) === val)) {
        const o = document.createElement('option');
        o.value = String(val);
        o.textContent = val + ' minutes';
        sel.appendChild(o);
      }
      sel.value = String(val);
    };
    ensureOpt(fSel, stuCfg.focus);
    ensureOpt(bSel, stuCfg.brk);
    if (fSel) fSel.addEventListener('change', stuSetLengths);
    if (bSel) bSel.addEventListener('change', stuSetLengths);
    const btn = stuEl('studyBtn');
    if (btn) btn.addEventListener('click', () => stuOpen(true));
    const closeBtn = stuEl('studyClose');
    if (closeBtn) closeBtn.addEventListener('click', () => stuOpen(false));
    const panel = stuEl('studyPanel');
    if (panel) panel.addEventListener('click', (e) => { if (e.target === panel) stuOpen(false); });
    const startBtn = stuEl('studyStart');
    if (startBtn) startBtn.addEventListener('click', () => stuStart());
    const pauseBtn = stuEl('studyPause');
    if (pauseBtn) pauseBtn.addEventListener('click', () => stuPause());
    const resetBtn = stuEl('studyReset');
    if (resetBtn) resetBtn.addEventListener('click', () => stuReset());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && panel && panel.classList.contains('show')) {
        e.preventDefault();
        stuOpen(false);
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (stuRunning) stuStep(); else stuPaint();
    });
    // Refresh the sessions count when a new day starts while Xies is still open.
    setInterval(() => { try { if (document.visibilityState !== 'hidden') stuPaint(); } catch (e) {} }, 60000);
    stuPaint();
  })();

  function syncSettings() {
    searchEngineSel.value = storageGet('xies_search_engine') || 'bing';
    if (cleanEngine) cleanEngine.value = searchEngineSel.value;
    setAds.setAttribute('aria-checked', blockAds ? 'true' : 'false');
    setPopups.setAttribute('aria-checked', blockPopups ? 'true' : 'false');
    if (serverUrl) serverUrl.value = serverList().join(', ');
    paintServerNote();
    paintServerPill();
    const dkEl = document.getElementById('dailyKey');
    const dlEl = document.getElementById('dailyLimit');
    if (dkEl) dkEl.value = dailyKeyValue();
    if (dlEl) dlEl.value = storageGet('xies_daily_limit') || '';
    paintDailyNote();
    syncAiTuning();
  }

  function openSettings(open) {
    settingsOpen = open;
    settingsPanel.classList.toggle('show', open);
    settingsPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    settingsBtn.setAttribute('aria-pressed', open ? 'true' : 'false');
    if (open) {
      settingsSub.textContent = 'Completely free forever \u00b7 saved only on this device';
      if (aiOpen) aiSetOpen(false);
      syncSettings();
    }
  }

  function openAboutBlank() {
    let w = null;
    try {
      w = window.open('', '_blank');
    } catch (e) {}
    if (!w) {
      settingsSub.textContent = 'Pop-up blocked. Allow pop-ups and tap Open again.';
      return;
    }
    const writePage = () => {
      try {
        try { w.__XIES_SOURCE__ = PAGE_HTML.script; } catch (e) {}
        w.document.open();
        w.document.write(PAGE_HTML.html);
        w.document.close();
        if (PAGE_HTML.script) {
          try { w.eval(PAGE_HTML.script); } catch (e) {}
        }
        return true;
      } catch (e) {
        return false;
      }
    };
    if (!writePage()) {
      setTimeout(() => {
        if (writePage()) {
          settingsSub.textContent = 'Opened in a new tab at about:blank.';
          openSettings(false);
        } else {
          settingsSub.textContent = 'Could not write the about:blank page. Try again.';
        }
      }, 300);
      return;
    }
    setTimeout(() => {
      try {
        if (w.document && w.document.body && w.document.body.childNodes.length === 0) {
          writePage();
        }
      } catch (e) {}
    }, 350);
    settingsSub.textContent = 'Opened in a new tab at about:blank.';
    openSettings(false);
  }

  settingsBtn.addEventListener('click', () => openSettings(!settingsOpen));
  settingsClose.addEventListener('click', () => openSettings(false));
  settingsPanel.addEventListener('click', (e) => {
    if (e.target === settingsPanel) openSettings(false);
  });
  searchEngineSel.addEventListener('change', () => {
    storageSet('xies_search_engine', searchEngineSel.value);
    if (cleanEngine) cleanEngine.value = searchEngineSel.value;
  });
  setAds.addEventListener('click', () => {
    adsBtn.click();
    syncSettings();
  });
  setPopups.addEventListener('click', () => {
    blockPopups = !blockPopups;
    storageSet('xies_block_popups', blockPopups ? '1' : '0');
    tabs.forEach((t) => {
      if (t.rawHtml && t.pageUrl && !t.loading) {
        t.frame.srcdoc = prepareHtml(t.rawHtml, t.pageUrl, blockAds, blockPopups);
      }
    });
    syncSettings();
  });
  settingsHome.addEventListener('click', () => {
    openSettings(false);
    homeBtn.click();
  });
  settingsClear.addEventListener('click', () => {
    try {
      Object.keys(window.localStorage).forEach((key) => {
        if (key.indexOf('xies_') === 0) window.localStorage.removeItem(key);
      });
    } catch (e) {}
    try { document.cookie = 'xies_consent=; max-age=0; path=/'; } catch (e) {}
    window.location.reload();
  });
  aboutBlankBtn.addEventListener('click', openAboutBlank);
  if (serverSave) serverSave.addEventListener('click', async () => {
    const parts = String(serverUrl ? serverUrl.value : '').split(/[\s,]+/).map((x) => x.trim()).filter(Boolean);
    const list = [];
    let bad = '';
    parts.forEach((p) => {
      let v = p.replace(/\/+$/, '');
      if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) v = 'https://' + v;
      if (!/^https:\/\//i.test(v)) { bad = p; return; }
      try { new URL(v); } catch (e) { bad = p; return; }
      if (list.indexOf(v) < 0) list.push(v);
    });
    if (bad) {
      if (serverNote) serverNote.textContent = 'That does not look like a server address: ' + bad + '. Paste the https:// address your free server gave you.';
      return;
    }
    const clean = list.slice(0, 8);
    storageSet(SERVER_KEY, clean.length ? JSON.stringify(clean) : '');
    storageSet('xies_servers', '');
    if (serverUrl) serverUrl.value = clean.join(', ');
    Object.keys(serverHealth).forEach((k) => { if (clean.indexOf(k) < 0) delete serverHealth[k]; });
    syncSettings();
    if (!clean.length) {
      if (serverNote) serverNote.textContent = 'Server cleared. Xies is using free relays again.';
      return;
    }
    if (serverNote) serverNote.textContent = 'Connecting to your free server' + (clean.length === 1 ? '' : 's') + '\u2026';
    const ok = await checkServers(true);
    if (serverNote) {
      const base = serverStatusText();
      serverNote.textContent = ok ? base : base + ' Check that the server is deployed and the address is right.';
    }
  });
  const copyWorkerBtn = document.getElementById('copyWorkerBtn');
  if (copyWorkerBtn) copyWorkerBtn.addEventListener('click', async () => {
    const label = copyWorkerBtn.textContent;
    copyWorkerBtn.textContent = 'Copying\u2026';
    let text = '';
    try {
      const res = await fetch('/xies-server.js', { cache: 'no-store' });
      if (res.ok) text = await res.text();
    } catch (e) {}
    if (!text || text.length < 100) {
      try {
        const res = await fetch('https://raw.githubusercontent.com/t0uchgrass4102-pixel/t0uchgrass4102-pixel.github.io/main/server/worker.js', { cache: 'no-store' });
        if (res.ok) text = await res.text();
      } catch (e) {}
    }
    if (!text || text.length < 100) {
      copyWorkerBtn.textContent = 'Could not load the code';
      setTimeout(() => { copyWorkerBtn.textContent = label; }, 2200);
      return;
    }
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch (e) { copied = false; }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        copied = document.execCommand('copy');
        ta.remove();
      } catch (e) { copied = false; }
    }
    copyWorkerBtn.textContent = copied ? 'Copied! Paste it into a Cloudflare Worker' : 'Loaded - open /server/worker.js to copy';
    setTimeout(() => { copyWorkerBtn.textContent = label; }, 3200);
  });
  if (aiStrengthSel) aiStrengthSel.addEventListener('change', () => setAiTuning(aiStrengthSel.value, null));
  if (aiTimeSel) aiTimeSel.addEventListener('change', () => setAiTuning(null, aiTimeSel.value));
  if (aiStrengthQuick) aiStrengthQuick.addEventListener('change', () => setAiTuning(aiStrengthQuick.value, null));
  if (aiTimeQuick) aiTimeQuick.addEventListener('change', () => setAiTuning(null, aiTimeQuick.value));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && settingsOpen) {
      e.preventDefault();
      openSettings(false);
    }
  });

  function reviewAppName() {
    const tab = activeTab();
    if (!tab || !currentUrl(tab)) return 'Xies start page';
    return (tab.title || 'this page').slice(0, 48);
  }

  function syncReviewChoices() {
    reviewGood.setAttribute('aria-pressed', reviewType === 'good' ? 'true' : 'false');
    reviewBad.setAttribute('aria-pressed', reviewType === 'bad' ? 'true' : 'false');
  }

  function renderReviews() {
    reviewList.textContent = '';
    if (!reviews.length) {
      const empty = document.createElement('div');
      empty.className = 'review-item';
      empty.textContent = 'No reviews saved yet. Tell us what to keep or fix.';
      reviewList.appendChild(empty);
      return;
    }
    reviews.slice(0, 8).forEach((r) => {
      const item = document.createElement('div');
      item.className = 'review-item ' + (r.type === 'good' ? 'good' : r.type === 'bad' ? 'bad' : '');
      const strong = document.createElement('strong');
      const label = r.type === 'good' ? 'Good' : r.type === 'bad' ? 'Bad' : 'Note';
      let when = '';
      try {
        when = new Date(r.at || Date.now()).toLocaleDateString();
      } catch (e) {
        when = '';
      }
      strong.textContent = label + ' \u00b7 ' + (r.app || 'Xies') + (when ? ' \u00b7 ' + when : '');
      const body = document.createElement('div');
      body.textContent = r.text || '';
      item.appendChild(strong);
      item.appendChild(body);
      if (r.fixNote) {
        const fix = document.createElement('div');
        fix.style.cssText = 'margin-top:4px;font-size:.72rem;font-weight:600;opacity:.8;color:#86efac';
        fix.textContent = r.fixNote;
        item.appendChild(fix);
      }
      reviewList.appendChild(item);
    });
  }

  function autoFixOneReview(r) {
    if (!r || r.fixed) return false;
    r.fixed = true;
    if (r.type === 'good') {
      r.fixNote = 'Auto-noted in 1s: marked as good.';
      return false;
    }
    const t = String(r.text || '').toLowerCase();
    const actions = [];
    if (serverList().length || /server|relay|proxy|down|load/.test(t)) {
      if (serverList().length) checkServers(true);
      checkRelays(true);
      actions.push('checked your Xies Servers');
    }
    const loadWords = /blank|white|empty|blink|stuck|load|loading|game|page|site|slow|glitch|broken|crash|freeze|not work/.test(t);
    if (loadWords) {
      fastCache.clear();
      pageCache.clear();
      actions.push('cleared the page cache');
      const tab = activeTab();
      const u = tab && currentUrl(tab);
      if (u && /blank|white|empty|blink|stuck|not load|won'?t load|reload|crash|freeze|glitch|broken/.test(t)) {
        loadUrl(tab, u);
        actions.push('reloaded the page through your server');
      }
    }
    if (/chromebook|cb mode|linewize/.test(t) && typeof cbSetMode === 'function' && typeof cbModeOn === 'function' && !cbModeOn()) {
      cbSetMode(true, true);
      actions.push('turned on Chromebook mode');
    }
    if (/update|old version|stale/.test(t)) {
      checkForUpdate();
      actions.push('checked for the newest Xies');
    }
    if (/join|lock|code|email|access/.test(t) && typeof rcApplyAccess === 'function') {
      rcApplyAccess();
      actions.push('rechecked access');
    }
    if (/fnf|newgrounds/.test(t)) actions.push('FNF opens the playable CrazyGames build');
    if (/fnaf|scottgames/.test(t)) actions.push('FNAF opens FNAF Free');
    if (/minecraft/.test(t)) actions.push('Minecraft loads through your server');
    if (/ai|homework/.test(t)) actions.push(aiMaintOn() ? 'AI stays on maintenance as the owner set' : 'AI is out of maintenance and ready');
    if (/sound|audio|soundboard/.test(t)) actions.push('soundboard is ready');
    r.fixNote = actions.length
      ? 'Auto-fixed in 1s: ' + actions.join(', ') + '.'
      : 'Auto-checked in 1s: saved for the next update.';
    return actions.length > 0;
  }
  function autoFixReviews() {
    if (!reviews || !reviews.length) return;
    let changed = false;
    reviews.forEach((r) => {
      if (!r || r.fixed) return;
      autoFixOneReview(r);
      changed = true;
    });
    if (!changed) return;
    reviews = reviews.slice(0, 20);
    storageSet('xies_reviews', JSON.stringify(reviews));
    renderReviews();
  }

  function openReview(open) {
    reviewOpen = open;
    reviewPanel.classList.toggle('show', open);
    reviewPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    reviewBtn.setAttribute('aria-pressed', open ? 'true' : 'false');
    if (open) {
      if (aiOpen) aiSetOpen(false);
      reviewContext.textContent = 'About: ' + reviewAppName();
      renderReviews();
      syncReviewChoices();
      setTimeout(() => {
        try { reviewText.focus(); } catch (e) {}
      }, 80);
    }
  }

  function saveReview() {
    const text = reviewText.value.trim();
    if (!text) {
      try { reviewText.focus(); } catch (e) {}
      return;
    }
    reviews.unshift({
      type: reviewType || 'note',
      text: text.slice(0, 600),
      at: Date.now(),
      app: reviewAppName()
    });
    if (reviews.length > 20) reviews = reviews.slice(0, 20);
    storageSet('xies_reviews', JSON.stringify(reviews));
    reviewText.value = '';
    reviewType = '';
    syncReviewChoices();
    renderReviews();
    reviewSend.textContent = 'Fixing in 1s\u2026';
    setTimeout(() => {
      autoFixReviews();
      reviewSend.textContent = 'Saved + auto-fixed';
      setTimeout(() => { reviewSend.textContent = 'Save review'; }, 1600);
    }, 1000);
  }

  reviewBtn.addEventListener('click', () => openReview(!reviewOpen));
  reviewClose.addEventListener('click', () => openReview(false));
  reviewGood.addEventListener('click', () => {
    reviewType = reviewType === 'good' ? '' : 'good';
    syncReviewChoices();
  });
  reviewBad.addEventListener('click', () => {
    reviewType = reviewType === 'bad' ? '' : 'bad';
    syncReviewChoices();
  });
  reviewSend.addEventListener('click', saveReview);
  reviewClear.addEventListener('click', () => {
    reviews = [];
    storageSet('xies_reviews', '[]');
    reviewType = '';
    syncReviewChoices();
    renderReviews();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && reviewOpen) {
      e.preventDefault();
      openReview(false);
    }
  });

  let reloadBarEl = null;
  let reloadBarText = null;
  let reloadGoing = false;
  function ensureReloadBar() {
    if (reloadBarEl) return reloadBarEl;
    if (!document.getElementById('xies-reload-bar-style')) {
      const st = document.createElement('style');
      st.id = 'xies-reload-bar-style';
      st.textContent =
        '.reload-bar{position:fixed;top:0;left:0;right:0;z-index:2147483400;display:none;align-items:center;gap:10px;padding:calc(8px + env(safe-area-inset-top,0px)) 12px 8px;background:linear-gradient(90deg,#4c1d95,#2563eb);color:#fff;font:600 .82rem/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.45)}' +
        '.reload-bar.show{display:flex}' +
        '.reload-bar span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}' +
        '.reload-bar button{appearance:none;flex:none;border:0;border-radius:999px;padding:7px 14px;background:#fff;color:#1e3a8a;font:800 .78rem/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;cursor:pointer}' +
        '.reload-bar .reload-bar-x{background:rgba(255,255,255,.18);color:#fff;padding:7px 10px}';
      document.head.appendChild(st);
    }
    reloadBarEl = document.createElement('div');
    reloadBarEl.className = 'reload-bar';
    reloadBarEl.id = 'reloadBar';
    reloadBarEl.setAttribute('role', 'status');
    reloadBarEl.setAttribute('aria-live', 'polite');
    reloadBarText = document.createElement('span');
    reloadBarText.textContent = 'New Xies version ready';
    const go = document.createElement('button');
    go.type = 'button';
    go.id = 'reloadBarGo';
    go.textContent = 'Reload';
    go.addEventListener('click', hardReloadToNewVersion);
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'reload-bar-x';
    x.id = 'reloadBarClose';
    x.setAttribute('aria-label', 'Dismiss reload bar');
    x.textContent = '\u00d7';
    x.addEventListener('click', () => {
      hideReloadBar();
      if (pendingUpdate) storageSet('xies_seen_version', pendingUpdate);
    });
    reloadBarEl.appendChild(reloadBarText);
    reloadBarEl.appendChild(go);
    reloadBarEl.appendChild(x);
    document.body.appendChild(reloadBarEl);
    return reloadBarEl;
  }
  function showReloadBar(version) {
    const bar = ensureReloadBar();
    const v = version ? String(version).split('.').pop() : '';
    reloadBarText.textContent = 'New Xies version' + (v ? ' v' + v : '') + ' is ready \u2014 tap Reload to get it';
    bar.classList.add('show');
    bar.setAttribute('aria-hidden', 'false');
  }
  function hideReloadBar() {
    if (!reloadBarEl) return;
    reloadBarEl.classList.remove('show');
    reloadBarEl.setAttribute('aria-hidden', 'true');
  }
  function hardReloadToNewVersion() {
    if (reloadGoing) return;
    reloadGoing = true;
    if (pendingUpdate) {
      try { storageSet('xies_seen_version', pendingUpdate); } catch (e) {}
      try { sessionStorage.setItem('xies_auto_update', pendingUpdate); } catch (e) {}
    }
    let went = false;
    const go = () => {
      if (went) return;
      went = true;
      try {
        const next = new URL(window.location.href);
        next.searchParams.set('v', (pendingUpdate ? String(pendingUpdate).split('.').pop() + '-' : '') + Date.now());
        window.location.replace(next.toString());
      } catch (e) {
        try { window.location.reload(); } catch (err) {}
      }
    };
    const tasks = [];
    try {
      if (window.caches && caches.keys) {
        tasks.push(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.indexOf('xies-shell-') === 0).map((k) => caches.delete(k)))).catch(() => {}));
      }
    } catch (e) {}
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
        tasks.push(navigator.serviceWorker.getRegistrations().then((regs) => Promise.all(regs.map((r) => r.update().catch(() => {})))).catch(() => {}));
      }
    } catch (e) {}
    Promise.all(tasks).then(() => setTimeout(go, 60));
    setTimeout(go, 900);
  }
  try { window.xiesReloadBar = { show: showReloadBar, hide: hideReloadBar, reload: hardReloadToNewVersion }; } catch (e) {}
  function checkForUpdate() {
    if (!/^https?:$/.test(window.location.protocol)) return;
    fetch('/version.json?ts=' + Date.now(), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || !data.version) return;
        const online = String(data.version).split('.').pop();
        const curTag = (document.querySelector('script[src*="app.js?v="]') || {}).src || '';
        const cur = (curTag.match(/app\.js\?v=([^&]+)/) || [])[1] || '';
        const seen = storageGet('xies_seen_version');
        if (cur && online && cur !== online) {
          pendingUpdate = String(data.version);
          storageSet('xies_seen_version', data.version);
          showReloadBar(data.version);
          updateText.textContent = 'Xies update ready' + (data.notes ? ': ' + data.notes : '');
          updateToast.classList.add('show');
          updateToast.setAttribute('aria-hidden', 'false');
          openUpdates(true);
          return;
        }
        if (!seen) {
          storageSet('xies_seen_version', data.version);
          return;
        }
        if (seen !== data.version) {
          pendingUpdate = String(data.version);
          storageSet('xies_seen_version', data.version);
          if (cur && online && cur !== online) showReloadBar(data.version);
          updateText.textContent = 'Xies update ready' + (data.notes ? ': ' + data.notes : '');
          updateToast.classList.add('show');
          updateToast.setAttribute('aria-hidden', 'false');
          openUpdates(true);
        }
      })
      .catch(() => {});
  }

  updateReload.addEventListener('click', () => {
    hardReloadToNewVersion();
  });
  updateClose.addEventListener('click', () => {
    if (pendingUpdate) storageSet('xies_seen_version', pendingUpdate);
    hideReloadBar();
    updateToast.classList.remove('show');
    updateToast.setAttribute('aria-hidden', 'true');
  });

  const MONTH_BACKGROUNDS = [
    'radial-gradient(900px 500px at 15% 0%, #1d4ed8 0%, transparent 55%), radial-gradient(800px 500px at 90% 15%, #7c3aed 0%, transparent 55%), linear-gradient(160deg, #080d18, #111827)',
    'radial-gradient(900px 500px at 20% 10%, #be123c 0%, transparent 55%), radial-gradient(800px 500px at 90% 0%, #f97316 0%, transparent 50%), linear-gradient(160deg, #140b12, #1a1016)',
    'radial-gradient(900px 500px at 15% 5%, #0e7490 0%, transparent 55%), radial-gradient(800px 500px at 90% 20%, #22c55e 0%, transparent 50%), linear-gradient(160deg, #071116, #0b1714)',
    'radial-gradient(900px 500px at 20% 0%, #db2777 0%, transparent 55%), radial-gradient(800px 500px at 85% 20%, #a855f7 0%, transparent 50%), linear-gradient(160deg, #170b16, #14101c)',
    'radial-gradient(900px 500px at 10% 10%, #15803d 0%, transparent 55%), radial-gradient(800px 500px at 90% 0%, #84cc16 0%, transparent 50%), linear-gradient(160deg, #08120c, #10170b)',
    'radial-gradient(900px 500px at 20% 0%, #0369a1 0%, transparent 55%), radial-gradient(800px 500px at 90% 20%, #06b6d4 0%, transparent 50%), linear-gradient(160deg, #071018, #0a161a)',
    'radial-gradient(900px 500px at 15% 10%, #b91c1c 0%, transparent 55%), radial-gradient(800px 500px at 90% 0%, #f59e0b 0%, transparent 50%), linear-gradient(160deg, #160b0b, #1a1409)',
    'radial-gradient(900px 500px at 20% 0%, #7c3aed 0%, transparent 55%), radial-gradient(800px 500px at 90% 15%, #ec4899 0%, transparent 50%), linear-gradient(160deg, #100b18, #170c14)',
    'radial-gradient(900px 500px at 15% 0%, #ca8a04 0%, transparent 55%), radial-gradient(800px 500px at 90% 20%, #ea580c 0%, transparent 50%), linear-gradient(160deg, #151006, #1a0f08)',
    'radial-gradient(900px 500px at 20% 0%, #4338ca 0%, transparent 55%), radial-gradient(800px 500px at 90% 15%, #0ea5e9 0%, transparent 50%), linear-gradient(160deg, #0a0b17, #0a1219)',
    'radial-gradient(900px 500px at 15% 5%, #334155 0%, transparent 55%), radial-gradient(800px 500px at 90% 20%, #0f766e 0%, transparent 50%), linear-gradient(160deg, #0c1016, #0b1414)',
    'radial-gradient(900px 500px at 20% 0%, #9f1239 0%, transparent 55%), radial-gradient(800px 500px at 90% 15%, #38bdf8 0%, transparent 50%), linear-gradient(160deg, #160a10, #0b1219)'
  ];
  const BG_SWATCHES = [
    { name: 'Anime sky', value: 'radial-gradient(800px 400px at 20% 0%, #38bdf8 0%, transparent 55%), radial-gradient(700px 400px at 90% 10%, #f472b6 0%, transparent 50%), linear-gradient(160deg, #10163a, #1a1030)' },
    { name: 'Movie night', value: 'radial-gradient(800px 400px at 15% 0%, #7f1d1d 0%, transparent 55%), radial-gradient(700px 400px at 90% 10%, #f59e0b 0%, transparent 50%), linear-gradient(160deg, #140808, #1a1008)' },
    { name: 'Ocean', value: 'radial-gradient(800px 400px at 20% 0%, #0e7490 0%, transparent 55%), radial-gradient(700px 400px at 90% 10%, #1d4ed8 0%, transparent 50%), linear-gradient(160deg, #061018, #071427)' },
    { name: 'Sunset', value: 'radial-gradient(800px 400px at 20% 0%, #f97316 0%, transparent 55%), radial-gradient(700px 400px at 90% 10%, #db2777 0%, transparent 50%), linear-gradient(160deg, #1a0d08, #1a0a14)' },
    { name: 'Forest', value: 'radial-gradient(800px 400px at 20% 0%, #15803d 0%, transparent 55%), radial-gradient(700px 400px at 90% 10%, #84cc16 0%, transparent 50%), linear-gradient(160deg, #07120b, #101607)' },
    { name: 'Mono', value: 'radial-gradient(800px 400px at 20% 0%, #475569 0%, transparent 55%), radial-gradient(700px 400px at 90% 10%, #94a3b8 0%, transparent 50%), linear-gradient(160deg, #0b0f14, #14181f)' }
  ];

  function monthlyBackground() {
    return MONTH_BACKGROUNDS[new Date().getMonth() % MONTH_BACKGROUNDS.length];
  }

  function paintBackground(value) {
    document.body.style.backgroundImage = value;
    document.body.style.backgroundSize = 'cover';
    document.body.style.backgroundPosition = 'center';
    document.body.style.backgroundAttachment = 'fixed';
    document.body.classList.add('has-bg');
    bgPreview.style.backgroundImage = value;
  }

  function saveBackground(type, value) {
    storageSet('xies_background', JSON.stringify({ type: type, value: value || '', at: Date.now() }));
  }

  function setBackground(type, value) {
    const v = String(value || '').trim();
    let css = '';
    if (type === 'monthly') {
      css = monthlyBackground();
      saveBackground('monthly', '');
      bgNote.textContent = 'Monthly background on.';
    } else if (type === 'url') {
      if (!/^(https?:\/\/|data:image\/)/i.test(v)) {
        bgNote.textContent = 'Enter a full image address starting with https://';
        return;
      }
      css = 'linear-gradient(rgba(5,8,14,.18), rgba(5,8,14,.42)), url("' + v.replace(/"/g, '%22') + '")';
      saveBackground('url', v);
      bgNote.textContent = 'Image background on.';
    } else if (type === 'image') {
      if (!v) return;
      css = 'linear-gradient(rgba(5,8,14,.12), rgba(5,8,14,.38)), url("' + v + '")';
      saveBackground('image', v);
      bgNote.textContent = 'Uploaded background on.';
    } else {
      if (!v) return;
      css = v;
      saveBackground('css', v);
      bgNote.textContent = 'Background on.';
    }
    paintBackground(css);
  }

  function loadSavedBackground() {
    let saved = null;
    try { saved = JSON.parse(storageGet('xies_background') || 'null'); } catch (e) {}
    if (!saved || !saved.type) {
      setBackground('monthly', '');
      return;
    }
    if (saved.type === 'monthly') {
      paintBackground(monthlyBackground());
      bgNote.textContent = 'Monthly background on.';
    } else if (saved.type === 'url' && saved.value) {
      paintBackground('linear-gradient(rgba(5,8,14,.18), rgba(5,8,14,.42)), url("' + String(saved.value).replace(/"/g, '%22') + '")');
      bgUrl.value = saved.value;
      bgNote.textContent = 'Image background on.';
    } else if (saved.type === 'image' && saved.value) {
      paintBackground('linear-gradient(rgba(5,8,14,.12), rgba(5,8,14,.38)), url("' + saved.value + '")');
      bgNote.textContent = 'Uploaded background on.';
    } else if (saved.type === 'css' && saved.value) {
      paintBackground(saved.value);
      bgNote.textContent = 'Background on.';
    } else {
      paintBackground(monthlyBackground());
    }
  }

  function openBGPanel(open) {
    bgOpen = open;
    bgPanel.classList.toggle('show', open);
    bgPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) {
      if (settingsOpen) openSettings(false);
      if (aiOpen) aiSetOpen(false);
      if (reviewOpen) openReview(false);
      bgPreview.style.backgroundImage = document.body.style.backgroundImage;
      buildBgSwatches();
    }
  }

  function handleBgFile(file) {
    if (!file || !/^image\//.test(file.type)) {
      bgNote.textContent = 'That file is not a picture.';
      return;
    }
    bgNote.textContent = 'Reading picture…';
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const max = 1600;
          const scale = Math.min(1, max / Math.max(img.width || max, img.height || max));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round((img.width || max) * scale));
          canvas.height = Math.max(1, Math.round((img.height || max) * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          let data;
          try { data = canvas.toDataURL('image/jpeg', 0.82); } catch (e) { data = String(reader.result); }
          setBackground('image', data);
        } catch (e) {
          bgNote.textContent = 'Could not use that picture.';
        }
      };
      img.onerror = () => { bgNote.textContent = 'Could not read that picture.'; };
      img.src = String(reader.result);
    };
    reader.onerror = () => { bgNote.textContent = 'Could not read that file.'; };
    reader.readAsDataURL(file);
  }

  async function pasteBackground() {
    try {
      if (navigator.clipboard && navigator.clipboard.read) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const type = item.types.find((t) => t.indexOf('image/') === 0);
          if (type) {
            const blob = await item.getType(type);
            handleBgFile(new File([blob], 'pasted-image', { type: type }));
            return;
          }
        }
      }
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = (await navigator.clipboard.readText()).trim();
        if (/^(https?:\/\/|data:image\/)/i.test(text)) {
          bgUrl.value = text;
          setBackground('url', text);
          return;
        }
      }
      bgNote.textContent = 'Copy an image or image address first, then tap Paste.';
    } catch (e) {
      bgNote.textContent = 'Copy an image or paste its address in the box above.';
    }
  }

  function buildBgSwatches() {
    if (bgSwatches.children.length) return;
    BG_SWATCHES.forEach((item) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bg-swatch';
      b.style.backgroundImage = item.value;
      b.textContent = item.name;
      b.addEventListener('click', () => setBackground('css', item.value));
      bgSwatches.appendChild(b);
    });
  }

  backgroundBtn.addEventListener('click', () => openBGPanel(true));
  bgClose.addEventListener('click', () => openBGPanel(false));
  bgPanel.addEventListener('click', (e) => {
    if (e.target === bgPanel) openBGPanel(false);
  });
  bgMonthly.addEventListener('click', () => setBackground('monthly', ''));
  bgUpload.addEventListener('click', () => bgFile.click());
  bgPaste.addEventListener('click', pasteBackground);
  bgRandom.addEventListener('click', () => setBackground('url', 'https://picsum.photos/1920/1080?random=' + Date.now()));
  bgUrlGo.addEventListener('click', () => setBackground('url', bgUrl.value));
  bgUrl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      setBackground('url', bgUrl.value);
    }
  });
  bgFile.addEventListener('change', () => {
    if (bgFile.files && bgFile.files[0]) handleBgFile(bgFile.files[0]);
    bgFile.value = '';
  });
  document.addEventListener('paste', (e) => {
    if (!bgOpen || e.target === bgUrl) return;
    try {
      const items = e.clipboardData && e.clipboardData.items;
      if (items) {
        for (const item of items) {
          if (item.type.indexOf('image/') === 0) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              handleBgFile(file);
              return;
            }
          }
        }
      }
      const text = e.clipboardData ? e.clipboardData.getData('text') : '';
      if (text && /^(https?:\/\/|data:image\/)/i.test(text.trim())) {
        bgUrl.value = text.trim();
        setBackground('url', text.trim());
      }
    } catch (err) {}
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && bgOpen) {
      e.preventDefault();
      openBGPanel(false);
    }
  });

  function openAccess(open) {
    accessOpen = open;
    accessPanel.classList.toggle('show', open);
    accessPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) {
      if (settingsOpen) openSettings(false);
      if (bgOpen) openBGPanel(false);
      if (aiOpen) aiSetOpen(false);
      if (reviewOpen) openReview(false);
      const tab = activeTab();
      accessSite.value = tab && currentUrl(tab) ? (tab.url || tab.title || currentUrl(tab)) : 'Xies';
      renderAccess();
    }
  }

  function renderAccess() {
    accessList.textContent = '';
    if (!accessAccounts.length) {
      const empty = document.createElement('div');
      empty.className = 'review-item';
      empty.textContent = 'No Xies Access accounts saved yet. Each website gets its own username on this device.';
      accessList.appendChild(empty);
      return;
    }
    accessAccounts.slice(0, 12).forEach((r) => {
      const item = document.createElement('div');
      item.className = 'review-item';
      const strong = document.createElement('strong');
      strong.textContent = (r.site || 'Website').slice(0, 60);
      const body = document.createElement('div');
      body.textContent = (r.user || 'Guest') + (r.pass ? ' · note saved' : ' · no note');
      item.appendChild(strong);
      item.appendChild(body);
      accessList.appendChild(item);
    });
  }

  function saveAccess() {
    const site = accessSite.value.trim().slice(0, 100);
    const user = accessUser.value.trim().slice(0, 100);
    const pass = accessPass.value.slice(0, 120);
    if (!site) { accessSite.focus(); return; }
    accessAccounts.unshift({ site: site, user: user || 'Guest', pass: pass, at: Date.now() });
    if (accessAccounts.length > 30) accessAccounts = accessAccounts.slice(0, 30);
    storageSet('xies_access', JSON.stringify(accessAccounts));
    accessUser.value = '';
    accessPass.value = '';
    accessSave.textContent = 'Saved';
    setTimeout(() => { accessSave.textContent = 'Save account'; }, 1200);
    renderAccess();
  }

  accessBtn.addEventListener('click', () => openAccess(true));
  accessClose.addEventListener('click', () => openAccess(false));
  accessPanel.addEventListener('click', (e) => {
    if (e.target === accessPanel) openAccess(false);
  });
  accessSave.addEventListener('click', saveAccess);
  accessClear.addEventListener('click', () => {
    accessAccounts = [];
    storageSet('xies_access', '[]');
    renderAccess();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && accessOpen) {
      e.preventDefault();
      openAccess(false);
    }
  });

  const SOUND_BUILTIN = [
    { id: 'memes', name: 'Memes', builtin: true, sounds: [
      { id: 'vine', name: 'Vine Boom', src: 'https://www.myinstants.com/media/sounds/vine-boom.mp3' },
      { id: 'airhorn', name: 'Airhorn', src: 'https://www.myinstants.com/media/sounds/air-horn.mp3' },
      { id: 'bruh', name: 'Bruh' },
      { id: 'sad', name: 'Sad Trombone', src: 'https://www.myinstants.com/media/sounds/sad-trombone.mp3' }, { id: 'rimshot', name: 'Rimshot' }, { id: 'oof', name: 'Oof' },
      { id: 'bonk', name: 'Bonk' }, { id: 'fail', name: 'Fail' }, { id: 'nope', name: 'Nope' },
      { id: 'pop', name: 'Pop' }, { id: 'whoosh', name: 'Whoosh' }, { id: 'drumroll', name: 'Drumroll' }
    ] },
    { id: 'effects', name: 'Effects', builtin: true, sounds: [
      { id: 'boom', name: 'Boom' }, { id: 'sparkle', name: 'Anime Sparkle' }, { id: 'levelup', name: 'Level Up' },
      { id: 'coin', name: 'Coin' }, { id: 'ding', name: 'Ding' }, { id: 'boing', name: 'Boing' },
      { id: 'whoosh', name: 'Whoosh' }, { id: 'pop', name: 'Pop' }, { id: 'drumroll', name: 'Drumroll' }
    ] }
  ];

  function getSoundCtx() {
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      if (!soundCtx) soundCtx = new C();
      if (soundCtx.state === 'suspended') soundCtx.resume().catch(() => {});
      return soundCtx;
    } catch (e) { return null; }
  }

  function st(ctx, o) {
    const t = ctx.currentTime + (o.s || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.t || 'sine';
    osc.frequency.setValueAtTime(o.f || 440, t);
    if (o.e) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.e), t + o.d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.g || 0.2, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t); osc.stop(t + o.d + 0.05);
  }

  function sn(ctx, dur, start, gain, freq) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    const t = ctx.currentTime + (start || 0);
    src.buffer = buf;
    g.gain.setValueAtTime(gain || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (freq) {
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = freq;
      src.connect(f); f.connect(g);
    } else src.connect(g);
    g.connect(ctx.destination);
    src.start(t); src.stop(t + dur);
  }

  function playBuiltin(id) {
    const ctx = getSoundCtx();
    if (!ctx) { soundNote.textContent = 'This browser has no sound engine.'; return; }
    if (id === 'vine') { st(ctx, { f: 120, e: 38, d: .7, g: .55 }); sn(ctx, .15, 0, .15, 160); }
    else if (id === 'airhorn') { [0, .22, .44].forEach((s) => st(ctx, { f: 466, d: .16, t: 'sawtooth', g: .22, s: s })); }
    else if (id === 'bruh') { st(ctx, { f: 170, e: 80, d: .45, t: 'sawtooth', g: .22 }); }
    else if (id === 'sad') { [233, 220, 207, 196].forEach((f, i) => st(ctx, { f: f, d: .22, t: 'triangle', g: .25, s: i * .22 })); }
    else if (id === 'rimshot') { sn(ctx, .12, 0, .25, 900); st(ctx, { f: 140, e: 55, d: .18, g: .35, s: .02 }); sn(ctx, .14, .16, .22, 1800); }
    else if (id === 'oof') { sn(ctx, .1, 0, .25, 140); st(ctx, { f: 100, e: 45, d: .25, g: .45 }); }
    else if (id === 'bonk') { st(ctx, { f: 240, e: 70, d: .16, t: 'square', g: .3 }); sn(ctx, .06, 0, .2, 700); }
    else if (id === 'fail') { st(ctx, { f: 300, e: 180, d: .28, t: 'sawtooth', g: .22 }); st(ctx, { f: 180, e: 90, d: .4, t: 'sawtooth', g: .22, s: .28 }); }
    else if (id === 'nope') { st(ctx, { f: 200, e: 120, d: .35, t: 'triangle', g: .2 }); }
    else if (id === 'pop') { st(ctx, { f: 650, e: 180, d: .08, g: .3 }); }
    else if (id === 'whoosh') { sn(ctx, .45, 0, .2, 900); }
    else if (id === 'drumroll') { for (let i = 0; i < 14; i++) sn(ctx, .04, i * .045, .12, 1800); sn(ctx, .35, .65, .18, 1400); }
    else if (id === 'boom') { st(ctx, { f: 120, e: 35, d: .5, g: .55 }); sn(ctx, .12, 0, .15, 180); }
    else if (id === 'sparkle') { [1046, 1318, 1568, 2093].forEach((f, i) => st(ctx, { f: f, d: .3, g: .16, s: i * .08 })); }
    else if (id === 'levelup') { [523, 659, 784, 1047].forEach((f, i) => st(ctx, { f: f, d: .22, t: 'triangle', g: .2, s: i * .09 })); }
    else if (id === 'coin') { st(ctx, { f: 988, d: .08, t: 'square', g: .18 }); st(ctx, { f: 1319, d: .15, t: 'square', g: .18, s: .08 }); }
    else if (id === 'ding') { st(ctx, { f: 880, d: .5, g: .22 }); st(ctx, { f: 1320, d: .5, g: .1 }); }
    else if (id === 'boing') { st(ctx, { f: 220, e: 80, d: .4, t: 'triangle', g: .25 }); }
  }

  // ===== Xies Effects: full-screen soundboard of 100+ popular memes =====
  const FX_NAMES = [
    'Vine Boom','Airhorn','Bruh','Bruh Moment','Sad Trombone','Rimshot','Oof','Bonk','Fail Horn','Nope','Pop','Whoosh','Drumroll','Boom','Anime Sparkle','Level Up','Coin','Ding','Boing','Among Us',
    'Sheesh','Sus','Cringe','Bet','Uh Oh','Oh No','Yikes','Oops','Hmm','Yes','No','Nah','What','Huh','Emotional Damage','Womp Womp','Curb Your Enthusiasm','Seinfeld Bass','Bass Drop','Dubstep',
    'Wub Wub','Airhorn Spam','Old Spice','Turn Down For What','FBI Open Up','Police Siren','Hacker Voice','Dial Up','Windows XP Error','Windows 95 Startup','Windows Shutdown','Mac Startup','Samsung Washing Machine','Samsung Galaxy S8',
    'Nokia Ringtone','iPhone Notification','Discord Notification','Discord Ping','Discord Call','Message Ping','Slack Ping','Zoom Join','Teams Ring','Camera Shutter','Keyboard Typing','Mouse Click','Error Buzzer','Wrong Answer',
    'Correct Answer','Game Over','Power Up','Extra Life','1UP','Coin Collect','Mario Coin','Mario Jump','Mario Death','Zelda Secret','Pokemon Heal','Wii Sports','Nintendo Switch','PlayStation','Xbox',
    'Steam Notification','Roblox Oof','Roblox Death','Roblox Spawn','Minecraft Hurt','Minecraft Villager','Fortnite Default Dance','Fortnite Victory','Fortnite Death','FNAF Foxy','FNAF Grr','FNAF Freddy','FNAF Phone','FNAF Laugh',
    'FNAF Door','Creepy Door','Ghost Boo','Witch Cackle','Vampire Laugh','Evil Laugh','Kid Laugh','Giggle','Hehehe','Laugh Track','Slow Clap','Fast Clap','Applause','Crowd Cheer','Crowd Panic',
    'Crowd Aww','Crowd Boo','Taco Bell Bong','Pot of Greed','Rickroll','Never Gonna','Hello There','Chewbacca','Nooo','WOW','Yippee','Jeopardy Think','Family Feud','Wheel of Fortune','Price is Right',
    'Goofy Laugh','Mickey Hey','Sponge Laugh','Patrick Boing','Tom Scream','Road Runner Beep','Kool Aid Oh Yeah','Pikachu','Jigglypuff','Meow','Cat Purr','Dog Bark','Dog Whine','Cow Moo','Rooster',
    'Pig Oink','Sheep Baa','Duck Quack','Frog Ribbit','Owl Hoot','Dolphin','Elephant','Monkey Laugh','Seagull','Horse Nay','Lion Roar','Dinosaur Roar','Dragon Roar','Skeleton Rattle','Zombie Groan',
    'Robot Beep','Laser','Lightsaber','Sci-Fi Door','Spaceship','Alien','Teleport','Magic Wand','Fireball','Ice Freeze','Thunder','Rain','Wind','Water Drop','Bubbles',
    'Bubble Pop','Glass Break','Glass Ping','Punch','Kick','Hit','Smack','Whack','Thud','Crash','Explosion','Firework','Cannon','Siren','Alarm',
    'School Bell','Doorbell','Knock','Door Slam','Ticking Clock','Clock Bell','Timer Beep','Buzzer Long','Sneeze','Cough','Hiccup','Burp','Yawn','Snore','Slurp',
    'Munch','Crunch','Chomp','Gulp','Toot','Funny Toot','Squeak','Squeaky Toy','Rubber Duck','Toy Horn','Party Horn','Confetti','Tada','Fanfare','Wedding March',
    'Happy Birthday','Spooky','Creepy Music','Suspense Riser','Scary Sound','Cinematic Riser','Brainrot','Skibidi','Sigma','Rizz','Mewing','Ohio','Grimace Shake','Nuh Uh','What the Dog Doin',
    'Hold Up','Wait a Minute','Who Asked','Ratio','Cope','Skill Issue','GG','Let Him Cook','Cooked','Let Me Cook','L + Ratio','Fanum Tax','Bussin','Slay','Periodt',
    'No Cap','Say Less','Valid','Based','W Take','L Take','Ok Buddy','Boi','Stop It','Get Out','Cartoon Boing','Cartoon Pop','Cartoon Slide Whistle','Cartoon Scream','Cartoon Laugh',
    'Cartoon Fall','Cartoon Run','Cartoon Splash','Cartoon Crash','Slide Whistle','Boing Boing','Spring','Trampoline','Splash','Rewind','Record Scratch','Vinyl Scratch','VHS Insert','Tape Eject','TV Static',
    'Remote Click','Mic Feedback','Subwoofer','Test Tone','Beep Boop','Pew','Zap','Twang','Snap','Clap','Ding Dong','Chime','Gong','Music Box','Ice Cream Truck',
    'Cartoon Tiptoe','Cartoon Sneak','Cartoon Wink','Cartoon Sigh','Cartoon Gulp','Cartoon Cheer','Cartoon Whoa','Cartoon Whee','Cartoon Zip','Cartoon Swoosh','Cartoon Bop','Cartoon Boing 2','Cartoon Pop 2','Cartoon Slide Whistle 2','Cartoon Laugh 2',
    'Vine Boom 2','Vine Boom 3','Airhorn 2','Sad Trombone 2','Drumroll 2','Rimshot 2','Bruh 2','Oof 2','Bonk 2','Sheesh 2','Among Us 2','Sus 2','Womp Womp 2','Bass Drop 2','Cartoon Run 2',
    'Cartoon Fall 2','Cartoon Splash 2','Cartoon Crash 2','Cartoon Tiptoe 2','Cartoon Sneak 2','Cartoon Cheer 2','Cartoon Whoa 2','Cartoon Whee 2','Cartoon Zip 2','Cartoon Swoosh 2'
  ];
  const FX_PACK = {
    meme: {
      bases: [
        'https://cdn.jsdelivr.net/gh/AVTAVANTTOUT2/meme-sound-effects@master/tracks/',
        'https://raw.githubusercontent.com/AVTAVANTTOUT2/meme-sound-effects/master/tracks/'
      ],
      ext: '.mp3'
    },
    sfx: {
      bases: [
        'https://cdn.jsdelivr.net/gh/apexnorthca/free-sale-sounds@main/sounds/',
        'https://raw.githubusercontent.com/apexnorthca/free-sale-sounds/main/sounds/'
      ],
      ext: '.mp3'
    }
  };
  // Real recordings streamed free from GitHub: meme: is the Modern Meme Sound Effects pack,
  // sfx: is the CC0 free-sale-sounds pack. Anything not listed still falls back to the synth.
  const FX_REAL = {
    'Vine Boom': 'meme:32_vine_boom',
    'Vine Boom 2': 'meme:32_vine_boom',
    'Vine Boom 3': 'meme:32_vine_boom',
    'Bass Drop': 'meme:04_bass_drop',
    'Bass Drop 2': 'meme:04_bass_drop',
    'Womp Womp': 'meme:06_boo-womp',
    'Womp Womp 2': 'meme:06_boo-womp',
    'Hehehe': 'meme:17_heheheha',
    'Heheheha': 'meme:17_heheheha',
    'Alien': 'meme:05_Ben_Salisbury_and_Geoff_Barrow_-_The_Alien',
    'Alarm': 'sfx:alarm-clock',
    'Ah Fade': 'meme:01_ah_fade',
    'Bad to the Bone': 'meme:03_bad_to_the_bone',
    'Boy What the Hell': 'meme:07_boy_what_the_hell_boy',
    'Brain Fart': 'meme:08_brain_fart',
    'Creepy Piano': 'meme:09_creepy_piano',
    'Edp Bell': 'meme:10_edp_bell',
    'Eh Eh Ehh': 'meme:11_eh_eh_ehh',
    'Fart With Reverb': 'meme:12_fart_with_reverb',
    'Dolphin Laugh': 'meme:13_flightreacts_dolphin_laugh',
    'Flight Scream': 'meme:14_flightreacts_screaming',
    'Gah Dayum': 'meme:15_gah_dayum',
    'Goku Ultra Instinct': 'meme:16_goku_ultra_instinct',
    'Keemstar Scream': 'meme:18_keemstar_screaming',
    'Legalize Nuclear Bombs': 'meme:19_legalize_nuclear_bombs',
    'Metal Pipe Falling': 'meme:20_metal_pipe_falling',
    'Nah Nah Nahnah Now': 'meme:21_nah_nah_nahnah_now',
    'Nerd Emoji': 'meme:22_nerd_emoji',
    'Oh Hell Nah Man': 'meme:23_omg_bruh_oh_hell_nah_man_wtf_man',
    'Piano Riff': 'meme:24_piano_riff',
    'Prowler': 'meme:25_prowler',
    'Quandale Dingle': 'meme:26_quandale_dingle_wassup',
    'Random Beeping': 'meme:27_random_beeping_noises',
    'RHAARW': 'meme:28_RHAARW',
    'SpongeBob Disappointed': 'meme:29_spongebob_disappointed',
    'SpongeBob Disgusting': 'meme:30_spongebob_disgusting',
    'Suspend': 'meme:31_suspend',
    'Wet Fart': 'meme:33_wet_fart',
    'Oh Ma Gawd': 'meme:34_what_the_hell_oh_ma_gawd',
    'Woo Yeah Baby': 'meme:35_WOOOOO_YEAH_BABY',
    'Yeet': 'meme:36_yeet',
    'Majora\u2019s Mask Bell': 'meme:37_zelda_majoras_mask_bell_sound',
    'Airhorn': 'sfx:air-horn',
    'Airhorn 2': 'sfx:air-horn',
    'Airhorn Spam': 'sfx:air-horn',
    'Rimshot': 'sfx:ba-dum-tss',
    'Rimshot 2': 'sfx:ba-dum-tss',
    'Drumroll': 'sfx:drum-roll',
    'Drumroll 2': 'sfx:drum-roll',
    'Sad Trombone': 'sfx:sad-trombone',
    'Sad Trombone 2': 'sfx:sad-trombone',
    'Boom': 'sfx:low-boom',
    'Thud': 'sfx:low-boom',
    'Subwoofer': 'sfx:low-boom',
    'Boing': 'sfx:boing',
    'Boing Boing': 'sfx:boing',
    'Cartoon Boing': 'sfx:boing',
    'Cartoon Boing 2': 'sfx:boing',
    'Ding': 'sfx:bright-ping',
    'Chime': 'sfx:rising-chime',
    'Tada': 'sfx:rising-chime',
    'Correct Answer': 'sfx:rising-chime',
    'Magic Wand': 'sfx:rising-chime',
    'Message Ping': 'sfx:message-chime',
    'iPhone Notification': 'sfx:message-chime',
    'Zoom Join': 'sfx:message-chime',
    'Discord Notification': 'sfx:double-ping',
    'Discord Ping': 'sfx:soft-ping',
    'Slack Ping': 'sfx:soft-ping',
    'Teams Ring': 'sfx:phone-ringing',
    'Beep Boop': 'sfx:beep',
    'Timer Beep': 'sfx:beep',
    'Error Buzzer': 'sfx:buzzer',
    'Buzzer Long': 'sfx:buzzer',
    'Wrong Answer': 'sfx:buzzer',
    'Camera Shutter': 'sfx:camera-shutter',
    'Keyboard Typing': 'sfx:keyboard-click',
    'Mouse Click': 'sfx:mouse-click',
    'Remote Click': 'sfx:soft-click',
    'Coin': 'sfx:retro-coin',
    'Mario Coin': 'sfx:retro-coin',
    'Coin Collect': 'sfx:coins',
    '1UP': 'sfx:level-up',
    'Level Up': 'sfx:level-up',
    'Extra Life': 'sfx:level-up',
    'Power Up': 'sfx:short-arpeggio',
    'Fanfare': 'sfx:slot-payout',
    'Yippee': 'sfx:yay',
    'Crowd Cheer': 'sfx:yay',
    'Applause': 'sfx:applause',
    'Bubbles': 'sfx:bubble',
    'Bubble Pop': 'sfx:soft-pop',
    'Pop': 'sfx:soft-pop',
    'Cartoon Pop': 'sfx:soft-pop',
    'Cartoon Pop 2': 'sfx:soft-pop',
    'Glass Ping': 'sfx:glass-tap',
    'Siren': 'sfx:siren',
    'Police Siren': 'sfx:siren',
    'Smack': 'sfx:slap',
    'Hit': 'sfx:slap',
    'Whack': 'sfx:mallet-double',
    'Explosion': 'sfx:explosion',
    'Fireball': 'sfx:explosion',
    'Music Box': 'sfx:creepy-music-box',
    'Creepy Music': 'sfx:creepy-music-box',
    'Spooky': 'sfx:horror-sting',
    'Scary Sound': 'sfx:horror-sting',
    'Creepy Door': 'sfx:horror-sting',
    'Ghost Boo': 'sfx:ghost-wind',
    'Wind': 'sfx:ghost-wind',
    'TV Static': 'sfx:static-burst',
    'Hacker Voice': 'sfx:glitch',
    'Glitch': 'sfx:glitch',
    'Sci-Fi Door': 'sfx:eerie-synth',
    'Suspense Riser': 'sfx:eerie-synth',
    'Water Drop': 'sfx:water-drop',
    'Knock': 'sfx:gentle-knock',
    'Doorbell': 'sfx:doorbell',
    'Ding Dong': 'sfx:three-bells',
    'School Bell': 'sfx:alarm-bell',
    'Clock Bell': 'sfx:alarm-bell',
    'Mac Startup': 'sfx:wake-up-chime',
    'Samsung Galaxy S8': 'sfx:wake-up-chime',
    'Slide Whistle': 'sfx:whistle-up',
    'Cartoon Slide Whistle': 'sfx:whistle-up',
    'Cartoon Slide Whistle 2': 'sfx:whistle-up',
    'Whoosh': 'sfx:whoosh',
    'Cartoon Swoosh': 'sfx:whoosh',
    'Cartoon Swoosh 2': 'sfx:whoosh',
    'Monkey Laugh': 'sfx:monkey',
    'Cash Register': 'sfx:cash-register',
    'Cha Ching': 'sfx:cha-ching',
    'Coin Drop': 'sfx:coin-drop',
    'Censor Beep': 'sfx:censor-beep'
  };
  const FX_EXTRA = [
    'Metal Pipe Falling','Gah Dayum','Heheheha','Boy What the Hell','Brain Fart','Creepy Piano','Edp Bell','Eh Eh Ehh','Fart With Reverb','Dolphin Laugh',
    'Flight Scream','Goku Ultra Instinct','Keemstar Scream','Legalize Nuclear Bombs','Nah Nah Nahnah Now','Nerd Emoji','Oh Hell Nah Man','Piano Riff','Prowler','Quandale Dingle',
    'Random Beeping','RHAARW','SpongeBob Disappointed','SpongeBob Disgusting','Suspend','Wet Fart','Oh Ma Gawd','Woo Yeah Baby','Yeet','Majora\u2019s Mask Bell',
    'Ah Fade','Bad to the Bone','Cash Register','Cha Ching','Glitch','Censor Beep'
  ];
  const FX_KNOWN = { 'vine':'vine', 'airhorn':'airhorn', 'bruh':'bruh', 'oof':'oof', 'bonk':'bonk', 'nope':'nope', 'pop':'pop', 'whoosh':'whoosh', 'drumroll':'drumroll', 'boom':'boom', 'level up':'levelup', 'coin':'coin', 'ding':'ding', 'boing':'boing', 'rimshot':'rimshot', 'fail horn':'fail' };
  let fxPanel = null;
  let fxActiveBtn = null;
  let fxActiveItem = null;
  let fxAudio = null;
  let fxProgressTimer = null;
  let fxCustom = [];
  function fxSlug(name) {
    return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  function fxSrcs(name) {
    const v = FX_REAL[name];
    if (!v) return [];
    const i = String(v).indexOf(':');
    const pack = FX_PACK[String(v).slice(0, i)];
    if (!pack) return [];
    const file = String(v).slice(i + 1);
    return pack.bases.map((b) => b + file + pack.ext);
  }
  function fxAll() {
    const seen = {};
    const out = [];
    const add = (name) => {
      if (seen[name]) return;
      seen[name] = 1;
      const srcs = fxSrcs(name);
      out.push({ name: name, id: fxSlug(name), src: srcs[0] || '', srcs: srcs });
    };
    FX_EXTRA.forEach(add);
    FX_NAMES.forEach(add);
    fxCustom.forEach((c) => { if (c && c.name && c.src) out.unshift(c); });
    return out;
  }
  function fxInjectStyle() {
    if (document.getElementById('fx-style')) return;
    const st = document.createElement('style');
    st.id = 'fx-style';
    st.textContent =
      '.fx-panel{position:fixed;inset:0;z-index:2147482997;display:none;flex-direction:column;background:radial-gradient(1000px 620px at 50% 0%,#243a86 0%,#12204f 45%,#0a1334 100%);color:#eef2ff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overflow:hidden}' +
      '.fx-panel.show{display:flex}' +
      '.fx-strip{padding:7px 16px 5px;font-size:.72rem;font-weight:700;color:#c7d2fe;background:rgba(12,20,56,.55);border-bottom:1px solid rgba(140,160,255,.22)}' +
      '.fx-top{display:flex;align-items:center;gap:10px;padding:10px 14px;background:rgba(12,20,56,.45);border-bottom:1px solid rgba(140,160,255,.18)}' +
      '.fx-brand{font-style:italic;font-weight:900;font-size:1.18rem;color:#f4c7ff;letter-spacing:-.01em;text-shadow:0 0 14px rgba(236,72,153,.45)}' +
      '.fx-search{flex:1;margin:0 10px;display:flex;align-items:center;gap:8px;padding:0 12px;height:38px;border-radius:12px;background:rgba(9,15,44,.62);border:1px solid rgba(140,160,255,.25)}' +
      '.fx-search svg{flex:none;opacity:.8}' +
      '.fx-search input{flex:1;min-width:0;height:100%;border:0;outline:none;background:transparent;color:#eef2ff;font:500 .84rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}' +
      '.fx-btn{appearance:none;width:36px;height:36px;border-radius:10px;border:1px solid rgba(160,180,255,.3);background:rgba(20,32,84,.7);color:#eef2ff;font-size:1.05rem;cursor:pointer}' +
      '.fx-grid{flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px;padding:12px 14px 82px;align-content:start}' +
      '.fx-card{appearance:none;min-height:88px;padding:9px 6px;border-radius:11px;border:1px solid rgba(140,160,255,.28);background:linear-gradient(160deg,rgba(58,80,152,.55),rgba(27,41,94,.62));color:#f2f5ff;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;font:700 .68rem/1.25 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;text-align:center;word-break:break-word}' +
      '.fx-card svg{flex:none}' +
      '.fx-card.active{border:2px solid #fb7185;background:rgba(66,84,168,.72);box-shadow:0 0 18px rgba(251,113,133,.5),inset 0 0 0 1px rgba(255,255,255,.08)}' +
      '.fx-bar{position:absolute;left:0;right:0;bottom:0;height:58px;display:flex;align-items:center;gap:10px;padding:0 14px;background:rgba(15,26,72,.92);border-top:1px solid rgba(140,160,255,.28)}' +
      '.fx-play{appearance:none;width:34px;height:34px;border-radius:50%;border:1px solid rgba(170,190,255,.35);background:rgba(24,36,92,.9);color:#fff;font-size:.9rem;cursor:pointer}' +
      '.fx-track{position:relative;flex:1;height:5px;border-radius:999px;background:rgba(255,255,255,.24);cursor:pointer}' +
      '.fx-fill{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:999px;background:linear-gradient(90deg,#fb7185,#f472b6)}' +
      '.fx-knob{position:absolute;top:50%;left:0;width:13px;height:13px;margin:-6.5px 0 0 -6.5px;border-radius:50%;background:#fb7185;box-shadow:0 0 10px rgba(251,113,133,.8)}' +
      '.fx-empty{grid-column:1/-1;text-align:center;color:#a5b4fc;padding:24px 10px;font-size:.8rem}' +
      '@media (max-width:640px){.fx-grid{grid-template-columns:repeat(auto-fill,minmax(82px,1fr));gap:6px;padding:10px 8px 78px}.fx-card{min-height:76px;font-size:.62rem}.fx-brand{font-size:1rem}}';
    document.head.appendChild(st);
  }
  function fxIcon() {
    return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6.5 8.5H3v7h3.5L11 19z"/><path d="M15.4 8.6a4.8 4.8 0 0 1 0 6.8"/><path d="M18.2 6a8.6 8.6 0 0 1 0 12"/></svg>';
  }
  function fxBuild() {
    if (fxPanel) return fxPanel;
    fxInjectStyle();
    fxPanel = document.createElement('div');
    fxPanel.id = 'fxPanel';
    fxPanel.className = 'fx-panel';
    fxPanel.setAttribute('role', 'dialog');
    fxPanel.setAttribute('aria-modal', 'true');
    fxPanel.setAttribute('aria-label', 'Xies Effects soundboard');
    const strip = document.createElement('div');
    strip.className = 'fx-strip';
    strip.textContent = 'Effects';
    const top = document.createElement('div');
    top.className = 'fx-top';
    const brand = document.createElement('div');
    brand.className = 'fx-brand';
    brand.textContent = 'xies';
    const search = document.createElement('div');
    search.className = 'fx-search';
    search.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>';
    const sx = document.createElement('input');
    sx.id = 'fxSearch';
    sx.type = 'search';
    sx.placeholder = 'Search soundboard';
    sx.autocomplete = 'off';
    sx.setAttribute('aria-label', 'Search soundboard');
    search.appendChild(sx);
    const up = document.createElement('button');
    up.type = 'button';
    up.className = 'fx-btn';
    up.id = 'fxAdd';
    up.title = 'Add a sound';
    up.setAttribute('aria-label', 'Add a sound');
    up.textContent = '+';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'fx-btn';
    close.id = 'fxClose';
    close.setAttribute('aria-label', 'Close soundboard');
    close.textContent = '\u00d7';
    close.addEventListener('click', () => openSound(false));
    top.appendChild(brand);
    top.appendChild(search);
    top.appendChild(up);
    top.appendChild(close);
    const grid = document.createElement('div');
    grid.className = 'fx-grid';
    grid.id = 'fxGrid';
    const bar = document.createElement('div');
    bar.className = 'fx-bar';
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'fx-play';
    play.id = 'fxPlay';
    play.setAttribute('aria-label', 'Play or pause');
    play.textContent = '\u25a0';
    const spk = document.createElement('span');
    spk.style.cssText = 'display:flex;align-items:center;color:#c7d2fe';
    spk.innerHTML = fxIcon();
    const track = document.createElement('div');
    track.className = 'fx-track';
    track.id = 'fxTrack';
    const fill = document.createElement('span');
    fill.className = 'fx-fill';
    fill.id = 'fxFill';
    const knob = document.createElement('span');
    knob.className = 'fx-knob';
    knob.id = 'fxKnob';
    track.appendChild(fill);
    track.appendChild(knob);
    bar.appendChild(play);
    bar.appendChild(spk);
    bar.appendChild(track);
    fxPanel.appendChild(strip);
    fxPanel.appendChild(top);
    fxPanel.appendChild(grid);
    fxPanel.appendChild(bar);
    const file = document.createElement('input');
    file.type = 'file';
    file.id = 'fxFile';
    file.accept = 'audio/*';
    file.hidden = true;
    fxPanel.appendChild(file);
    document.body.appendChild(fxPanel);
    loadFxCustom();
    sx.addEventListener('input', () => fxRenderGrid(sx.value));
    up.addEventListener('click', () => file.click());
    file.addEventListener('change', () => {
      const f = file.files && file.files[0];
      if (!f) return;
      if (!/^audio\//.test(f.type)) return;
      const r = new FileReader();
      r.onload = () => {
        const item = { name: (f.name.replace(/\.[^.]+$/, '') || 'My sound').slice(0, 30), id: 'custom-' + Date.now(), src: String(r.result || '') };
        if (!item.src) return;
        fxCustom.unshift(item);
        fxCustom = fxCustom.slice(0, 12);
        try { storageSet('xies_fx_custom', JSON.stringify(fxCustom)); } catch (e) {}
        fxRenderGrid(sx.value);
      };
      r.readAsDataURL(f);
      file.value = '';
    });
    play.addEventListener('click', () => {
      if (fxAudio) {
        if (fxAudio.paused) { fxAudio.play().catch(() => {}); play.textContent = '\u23f8'; }
        else { fxAudio.pause(); play.textContent = '\u25b6'; }
        return;
      }
      if (fxActiveItem) fxPlay(fxActiveItem, fxActiveBtn);
    });
    track.addEventListener('click', (e) => {
      if (!fxAudio || !isFinite(fxAudio.duration) || !fxAudio.duration) return;
      const r = track.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      try { fxAudio.currentTime = p * fxAudio.duration; } catch (err) {}
      fxSetProgress(p);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && fxPanel && fxPanel.classList.contains('show')) {
        e.preventDefault();
        openSound(false);
      }
    });
    return fxPanel;
  }
  function loadFxCustom() {
    try { fxCustom = JSON.parse(storageGet('xies_fx_custom') || '[]'); } catch (e) { fxCustom = []; }
    if (!Array.isArray(fxCustom)) fxCustom = [];
    fxCustom = fxCustom.filter((c) => c && typeof c.name === 'string' && typeof c.src === 'string').slice(0, 12);
  }
  function fxSetProgress(p) {
    const fill = document.getElementById('fxFill');
    const knob = document.getElementById('fxKnob');
    const v = Math.max(0, Math.min(1, p));
    if (fill) fill.style.width = (v * 100) + '%';
    if (knob) knob.style.left = (v * 100) + '%';
  }
  function fxStopTimers() {
    if (fxProgressTimer) { clearInterval(fxProgressTimer); fxProgressTimer = null; }
  }
  function fxStop() {
    fxStopTimers();
    if (fxAudio) { try { fxAudio.pause(); } catch (e) {} fxAudio = null; }
    fxSetProgress(0);
    const play = document.getElementById('fxPlay');
    if (play) play.textContent = '\u25a0';
  }
  function fxRenderGrid(query) {
    const grid = document.getElementById('fxGrid');
    if (!grid) return;
    const q = String(query || '').trim().toLowerCase();
    grid.textContent = '';
    const items = fxAll().filter((it) => !q || it.name.toLowerCase().indexOf(q) >= 0);
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'fx-empty';
      empty.textContent = 'No sounds match \u201c' + String(query || '').trim() + '\u201d.';
      grid.appendChild(empty);
      return;
    }
    items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fx-card';
      btn.innerHTML = fxIcon();
      const label = document.createElement('span');
      label.textContent = item.name;
      btn.appendChild(label);
      btn.addEventListener('click', () => fxPlay(item, btn));
      grid.appendChild(btn);
    });
  }
  function fxSynArp(ctx, notes, step, type, gain, start) {
    notes.forEach((f, i) => st(ctx, { f: f, d: step * 1.25, t: type || 'triangle', g: gain || 0.18, s: (start || 0) + i * step }));
    return (start || 0) + notes.length * step;
  }
  function fxSynVox(ctx, seq, start, gain) {
    let t = start || 0;
    const g = gain || 0.2;
    seq.forEach((v) => {
      st(ctx, { f: v[0], e: v[0] * (v[2] || 1), d: v[1], t: 'triangle', g: g, s: t });
      st(ctx, { f: v[0] * 2.01, d: v[1] * 0.9, t: 'sine', g: g * 0.38, s: t });
      st(ctx, { f: v[0] * 3.03, d: v[1] * 0.55, t: 'sine', g: g * 0.14, s: t });
      t += v[1];
    });
    return t;
  }
  // Every sound in the board gets its own recipe so the audio matches its name.
  const FX_SYN_MAP = {
    bruh: ['Bruh','Bruh Moment'], oof: ['Oof','Roblox Oof'], bonk: ['Bonk'], failhorn: ['Fail Horn'], nope: ['Nope'], sparkle: ['Anime Sparkle'],
    amongus: ['Among Us'], sheesh: ['Sheesh'], sus: ['Sus'], cringe: ['Cringe'], bet: ['Bet'], uhoh: ['Uh Oh'], ohno: ['Oh No'], yikes: ['Yikes'], oops: ['Oops'], hmm: ['Hmm'], yes: ['Yes'], no: ['No'], nah: ['Nah'], what: ['What'], huh: ['Huh'],
    damage: ['Emotional Damage'], curb: ['Curb Your Enthusiasm'], seinfeld: ['Seinfeld Bass'], dubstep: ['Dubstep','Wub Wub'], oldspice: ['Old Spice'], turndown: ['Turn Down For What'], fbi: ['FBI Open Up'], dialup: ['Dial Up'],
    xperror: ['Windows XP Error'], win95: ['Windows 95 Startup'], winshut: ['Windows Shutdown'], washer: ['Samsung Washing Machine'], nokia: ['Nokia Ringtone'], discordcall: ['Discord Call'],
    gameover: ['Game Over'], mariojump: ['Mario Jump'], mariodeath: ['Mario Death'], zeldasecret: ['Zelda Secret'], pokemonheal: ['Pokemon Heal'], wiisports: ['Wii Sports'], switchclick: ['Nintendo Switch'], playstation: ['PlayStation'], xbox: ['Xbox'],
    steamnotif: ['Steam Notification'], robloxdeath: ['Roblox Death'], spawn: ['Roblox Spawn'], mchurt: ['Minecraft Hurt'], villager: ['Minecraft Villager'], fn_dance: ['Fortnite Default Dance'], fn_win: ['Fortnite Victory'], fn_death: ['Fortnite Death'],
    foxy: ['FNAF Foxy'], growl: ['FNAF Grr'], freddy: ['FNAF Freddy'], fnafphone: ['FNAF Phone'], evil_laugh: ['FNAF Laugh','Vampire Laugh','Evil Laugh'], fnaf_door: ['FNAF Door'],
    witch: ['Witch Cackle'], kidlaugh: ['Kid Laugh','Sponge Laugh'], giggle: ['Giggle'], laughtrack: ['Laugh Track','Cartoon Laugh'], slowclap: ['Slow Clap'], fastclap: ['Fast Clap'], crowd_panic: ['Crowd Panic'], crowd_aww: ['Crowd Aww'], crowd_boo: ['Crowd Boo'],
    bong: ['Taco Bell Bong'], potgreed: ['Pot of Greed'], rickroll: ['Rickroll','Never Gonna'], hellothere: ['Hello There'], chewie: ['Chewbacca'], nooo: ['Nooo'], wow: ['WOW'], jeopardy: ['Jeopardy Think'], feud: ['Family Feud'], wheel: ['Wheel of Fortune'], price: ['Price is Right'],
    goofy: ['Goofy Laugh'], mickey: ['Mickey Hey'], patrick: ['Patrick Boing'], scream: ['Tom Scream','Cartoon Scream'], meep: ['Road Runner Beep'], ohyeyah: ['Kool Aid Oh Yeah'], pikachu: ['Pikachu'], jiggly: ['Jigglypuff'],
    meow: ['Meow'], purr: ['Cat Purr'], bark: ['Dog Bark','What the Dog Doin'], whine: ['Dog Whine'], moo: ['Cow Moo'], rooster: ['Rooster'], oink: ['Pig Oink'], baa: ['Sheep Baa'], quack: ['Duck Quack','Rubber Duck'], ribbit: ['Frog Ribbit'], hoot: ['Owl Hoot'], dolphin: ['Dolphin'], elephant: ['Elephant'], seagull: ['Seagull'], neigh: ['Horse Nay'], roar: ['Lion Roar','Dinosaur Roar','Dragon Roar'], rattle: ['Skeleton Rattle'], groan: ['Zombie Groan'],
    robot: ['Robot Beep'], laser: ['Laser','Pew'], lightsaber: ['Lightsaber'], spaceship: ['Spaceship'], teleport: ['Teleport'], ice: ['Ice Freeze'], thunder: ['Thunder'], rain: ['Rain'], glassbreak: ['Glass Break'], punch: ['Punch','Kick'], crash: ['Crash','Cartoon Crash'], firework: ['Firework'], cannon: ['Cannon'], doorslam: ['Door Slam'], ticking: ['Ticking Clock'],
    sneeze: ['Sneeze'], cough: ['Cough'], hiccup: ['Hiccup'], burp: ['Burp'], yawn: ['Yawn'], snore: ['Snore'], slurp: ['Slurp'], munch: ['Munch','Crunch'], chomp: ['Chomp'], gulp: ['Gulp','Cartoon Gulp'], toot: ['Toot'], funnytoot: ['Funny Toot'], squeak: ['Squeak','Squeaky Toy'], toyhorn: ['Toy Horn'], partyhorn: ['Party Horn'], confetti: ['Confetti'],
    wedding: ['Wedding March'], birthday: ['Happy Birthday'], riser: ['Cinematic Riser'], brainrot: ['Brainrot'], skibidi: ['Skibidi'], sigma: ['Sigma'], rizz: ['Rizz'], mewing: ['Mewing'], ohio: ['Ohio'], grimace: ['Grimace Shake'], nuhuh: ['Nuh Uh'],
    holdup: ['Hold Up'], waitaminute: ['Wait a Minute'], whoasked: ['Who Asked'], ratio: ['Ratio','L + Ratio'], cope: ['Cope','Skill Issue'], gg: ['GG'], cook: ['Let Him Cook','Let Me Cook','Cooked'], fanum: ['Fanum Tax'], bussin: ['Bussin'], slay: ['Slay'], periodt: ['Periodt'], nocap: ['No Cap'], sayless: ['Say Less'], valid: ['Valid'], based: ['Based'], wtake: ['W Take'], ltake: ['L Take'], okbuddy: ['Ok Buddy'], boi: ['Boi'], stopit: ['Stop It','Get Out'],
    whistledown: ['Cartoon Fall'], run: ['Cartoon Run'], splash: ['Cartoon Splash','Splash'], spring: ['Spring'], trampoline: ['Trampoline'], rewind: ['Rewind'], scratch: ['Record Scratch','Vinyl Scratch'], vhs: ['VHS Insert'], eject: ['Tape Eject'], feedback: ['Mic Feedback'], testtone: ['Test Tone'], zap: ['Zap'], twang: ['Twang'], snap: ['Snap'], clap: ['Clap'], gong: ['Gong'], icecream: ['Ice Cream Truck'],
    tiptoe: ['Cartoon Tiptoe','Cartoon Sneak'], wink: ['Cartoon Wink'], sigh: ['Cartoon Sigh'], cheer: ['Cartoon Cheer'], whoa: ['Cartoon Whoa'], whee: ['Cartoon Whee'], zip: ['Cartoon Zip'], bop: ['Cartoon Bop','Cartoon Bop 2']
  };
  const FX_SYN_LOOKUP = {};
  Object.keys(FX_SYN_MAP).forEach((k) => FX_SYN_MAP[k].forEach((n) => { FX_SYN_LOOKUP[n] = k; }));
  const FX_SYN = {
    bruh: (c) => fxSynVox(c, [[150, .36, .72]]),
    oof: (c) => fxSynVox(c, [[140, .26, .6]]),
    bonk: (c) => { st(c, { f: 300, e: 80, d: .14, t: 'square', g: .3 }); sn(c, .06, 0, .22, 700); return .25; },
    failhorn: (c) => { st(c, { f: 311, e: 277, d: .32, t: 'sawtooth', g: .22 }); st(c, { f: 277, e: 208, d: .45, t: 'sawtooth', g: .22, s: .34 }); return .9; },
    nope: (c) => fxSynVox(c, [[210, .3, .65]]),
    sparkle: (c) => fxSynArp(c, [1047, 1319, 1568, 2093, 2637], .06, 'sine', .14),
    amongus: (c) => { fxSynVox(c, [[200, .14, 1.05], [165, .14, .9], [140, .3, .72]]); st(c, { f: 70, e: 45, d: .5, t: 'sawtooth', g: .18, s: .5 }); return .9; },
    sheesh: (c) => fxSynVox(c, [[230, .62, 1.75]]),
    sus: (c) => fxSynVox(c, [[195, .15, 1.2], [170, .24, .8]]),
    cringe: (c) => fxSynVox(c, [[260, .42, .58]]),
    bet: (c) => fxSynVox(c, [[200, .16, .9]]),
    uhoh: (c) => fxSynVox(c, [[200, .16, 1.25], [175, .28, .7]]),
    ohno: (c) => fxSynVox(c, [[220, .2, .9], [165, .34, .62]]),
    yikes: (c) => fxSynVox(c, [[250, .3, 1.5]]),
    oops: (c) => fxSynVox(c, [[320, .22, .58]]),
    hmm: (c) => { st(c, { f: 130, e: 120, d: .55, t: 'sawtooth', g: .1 }); st(c, { f: 260, e: 240, d: .55, t: 'sine', g: .16 }); return .6; },
    yes: (c) => fxSynVox(c, [[200, .15, 1.3], [235, .2, 1.15]]),
    no: (c) => fxSynVox(c, [[225, .34, .65]]),
    nah: (c) => fxSynVox(c, [[210, .24, .7]]),
    what: (c) => fxSynVox(c, [[230, .26, 1.5]]),
    huh: (c) => fxSynVox(c, [[195, .2, 1.45]]),
    damage: (c) => { fxSynVox(c, [[240, .11, 1], [230, .11, 1], [220, .11, .92], [205, .1, .9], [185, .18, 1.15], [140, .4, .58]]); st(c, { f: 90, e: 40, d: .4, t: 'sine', g: .35, s: 1.15 }); return 1.6; },
    curb: (c) => fxSynArp(c, [392, 392, 440, 392, 349, 294, 330], .16, 'triangle', .18),
    seinfeld: (c) => { st(c, { f: 180, e: 90, d: .16, t: 'sawtooth', g: .3 }); st(c, { f: 220, e: 140, d: .14, t: 'sawtooth', g: .26, s: .18 }); sn(c, .05, 0, .2, 300); sn(c, .05, .18, .18, 320); st(c, { f: 140, e: 70, d: .3, t: 'sine', g: .3, s: .36 }); return .7; },
    dubstep: (c) => { for (let i = 0; i < 6; i++) st(c, { f: 120 + (i % 2) * 90, e: 60, d: .16, t: 'sawtooth', g: .22, s: i * .16 }); sn(c, .2, 0, .12, 200); return 1.1; },
    oldspice: (c) => fxSynVox(c, [[130, .2, .95], [130, .2, .95], [155, .32, .8]]),
    turndown: (c) => { fxSynVox(c, [[190, .12, 1.1], [190, .12, 1.1], [165, .12, .9], [125, .32, .7]]); st(c, { f: 80, e: 40, d: .4, t: 'sawtooth', g: .28, s: .5 }); return 1; },
    fbi: (c) => { sn(c, .08, 0, .3, 180); sn(c, .08, .18, .3, 180); sn(c, .08, .36, .32, 180); fxSynVox(c, [[185, .12, 1.1], [185, .12, 1.0], [145, .32, .72]], .62); sn(c, .3, 1.1, .35, 120); return 1.5; },
    dialup: (c) => { [1200, 1650, 1850, 2100, 950, 1250].forEach((f, i) => st(c, { f: f, d: .14, t: 'square', g: .12, s: i * .13 })); sn(c, .5, .8, .14, 1600); st(c, { f: 2400, e: 2600, d: .5, t: 'sine', g: .08, s: .8 }); return 1.4; },
    xperror: (c) => fxSynArp(c, [1047, 1319], .18, 'sine', .28),
    win95: (c) => fxSynArp(c, [392, 523, 659, 784, 1047], .22, 'sine', .2),
    winshut: (c) => fxSynArp(c, [1047, 784, 659, 523, 392], .26, 'sine', .2),
    washer: (c) => fxSynArp(c, [659, 587, 523, 587, 659, 659, 659], .24, 'triangle', .2),
    nokia: (c) => fxSynArp(c, [1319, 1175, 740, 830, 1109, 988, 740, 830, 659, 988], .13, 'square', .12),
    discordcall: (c) => { [0, .32, .64].forEach((s) => fxSynArp(c, [392, 494], .14, 'sine', .2, s)); return 1.2; },
    gameover: (c) => fxSynArp(c, [523, 392, 330, 262], .24, 'sawtooth', .18),
    mariojump: (c) => { st(c, { f: 330, e: 990, d: .18, t: 'square', g: .2 }); return .25; },
    mariodeath: (c) => { [659, 622, 587, 523, 440, 330, 262].forEach((f, i) => st(c, { f: f, d: .1, t: 'square', g: .16, s: i * .09 })); return .8; },
    zeldasecret: (c) => fxSynArp(c, [659, 659, 659, 784, 1047], .13, 'square', .16),
    pokemonheal: (c) => fxSynArp(c, [523, 659, 784, 1047, 1319], .07, 'triangle', .18),
    wiisports: (c) => fxSynArp(c, [523, 659, 784, 659, 1047], .12, 'triangle', .18),
    switchclick: (c) => { sn(c, .03, 0, .25, 1500); fxSynArp(c, [659, 880], .08, 'sine', .18, .05); return .3; },
    playstation: (c) => { [262, 330, 392, 523, 660].forEach((f, i) => st(c, { f: f, d: 1.1, t: 'sine', g: .12, s: i * .04 })); return 1.3; },
    xbox: (c) => { sn(c, .35, 0, .14, 500); fxSynArp(c, [392, 523, 659, 784], .1, 'sine', .18, .1); return .8; },
    steamnotif: (c) => fxSynArp(c, [523, 392], .16, 'triangle', .24),
    robloxdeath: (c) => { st(c, { f: 180, e: 70, d: .35, t: 'triangle', g: .28 }); return .45; },
    spawn: (c) => fxSynArp(c, [392, 523, 659, 784, 1047], .06, 'sine', .16),
    mchurt: (c) => { sn(c, .09, 0, .25, 200); fxSynVox(c, [[150, .16, .7]]); return .4; },
    villager: (c) => { fxSynVox(c, [[120, .2, .85], [115, .3, .75]]); return .6; },
    fn_dance: (c) => { for (let i = 0; i < 4; i++) { sn(c, .09, i * .22, .22, 140); st(c, { f: 180, e: 110, d: .12, t: 'square', g: .16, s: i * .22 }); } fxSynArp(c, [392, 392, 440, 392], .22, 'square', .14, .9); return 1.8; },
    fn_win: (c) => fxSynArp(c, [523, 659, 784, 1047, 1319, 1568], .12, 'triangle', .18),
    fn_death: (c) => fxSynArp(c, [392, 330, 262, 196], .2, 'sawtooth', .16),
    foxy: (c) => { for (let i = 0; i < 5; i++) sn(c, .09, i * .07, .22, 2200 + i * 300); st(c, { f: 1500, e: 2600, d: .4, t: 'sawtooth', g: .16, s: .25 }); return .9; },
    growl: (c) => { st(c, { f: 95, e: 70, d: .6, t: 'sawtooth', g: .26 }); sn(c, .5, 0, .12, 180); return .65; },
    freddy: (c) => { [0, .18, .36].forEach((s, i) => st(c, { f: 170 - i * 12, e: 110, d: .2, t: 'triangle', g: .24, s: s })); return .7; },
    fnafphone: (c) => { [0, .3, .6].forEach((s) => { st(c, { f: 880, d: .12, t: 'square', g: .14, s: s }); st(c, { f: 1100, d: .12, t: 'square', g: .1, s: s + .12 }); }); return 1; },
    evil_laugh: (c) => { [0, .14, .28, .42].forEach((s, i) => st(c, { f: 190 - i * 14, e: 130, d: .2, t: 'sawtooth', g: .18, s: s })); return .9; },
    fnaf_door: (c) => { sn(c, .35, 0, .34, 130); st(c, { f: 75, e: 40, d: .35, t: 'square', g: .2 }); return .5; },
    witch: (c) => { [520, 600, 560, 660, 600, 720].forEach((f, i) => st(c, { f: f, e: f * .8, d: .14, t: 'triangle', g: .16, s: i * .13 })); return 1; },
    kidlaugh: (c) => { for (let i = 0; i < 6; i++) st(c, { f: 420 + (i % 2) * 60, e: 340, d: .12, t: 'triangle', g: .16, s: i * .11 }); return .8; },
    giggle: (c) => { for (let i = 0; i < 5; i++) st(c, { f: 520 + (i % 2) * 70, e: 430, d: .09, t: 'sine', g: .16, s: i * .09 }); return .6; },
    laughtrack: (c) => { for (let i = 0; i < 12; i++) sn(c, .16, i * .07, .09, 700 + (i % 4) * 350); return 1.4; },
    slowclap: (c) => { [0, .55, 1.1].forEach((s) => sn(c, .09, s, .32, 1400)); return 1.4; },
    fastclap: (c) => { for (let i = 0; i < 8; i++) sn(c, .07, i * .09, .24, 1400); return .9; },
    crowd_panic: (c) => { for (let i = 0; i < 10; i++) sn(c, .4, i * .1, .07, 500 + (i % 5) * 300); return 1.6; },
    crowd_aww: (c) => { fxSynVox(c, [[300, .7, .6]], 0, .12); sn(c, .7, 0, .06, 800); return .9; },
    crowd_boo: (c) => { fxSynVox(c, [[150, .8, .65]], 0, .16); sn(c, .8, 0, .07, 400); return 1; },
    bong: (c) => { st(c, { f: 392, d: 1.1, t: 'sine', g: .24 }); st(c, { f: 784, d: .8, t: 'sine', g: .1 }); st(c, { f: 1176, d: .5, t: 'sine', g: .05 }); return 1.2; },
    potgreed: (c) => { fxSynArp(c, [523, 659, 784, 1047], .06, 'sine', .16); sn(c, .2, 0, .1, 2500); return .5; },
    rickroll: (c) => fxSynArp(c, [587, 659, 880, 659, 740, 659, 587, 494], .17, 'triangle', .18),
    hellothere: (c) => fxSynVox(c, [[160, .18, 1.15], [185, .16, .92], [150, .34, .8]]),
    chewie: (c) => { for (let i = 0; i < 4; i++) st(c, { f: 140 + i * 20, e: 90, d: .18, t: 'sawtooth', g: .2, s: i * .16 }); sn(c, .6, 0, .12, 300); return .9; },
    nooo: (c) => fxSynVox(c, [[230, .2, 1.05], [200, .62, .58]]),
    wow: (c) => fxSynVox(c, [[240, .18, 1.5], [260, .42, .72]]),
    jeopardy: (c) => fxSynArp(c, [392, 349, 330, 294, 262, 247, 220], .3, 'triangle', .18),
    feud: (c) => { fxSynArp(c, [880, 880], .16, 'sine', .24); sn(c, .2, .34, .12, 1800); return .7; },
    wheel: (c) => { sn(c, .7, 0, .12, 600); fxSynArp(c, [523, 659, 784, 1047], .12, 'triangle', .18, .7); return 1.3; },
    price: (c) => fxSynArp(c, [523, 659, 784, 1047, 1319, 1568], .11, 'triangle', .18),
    goofy: (c) => { [0, .2, .4].forEach((s) => st(c, { f: 300, e: 420, d: .14, t: 'sawtooth', g: .18, s: s })); return .7; },
    mickey: (c) => fxSynVox(c, [[380, .3, 1.45]], 0, .18),
    patrick: (c) => { st(c, { f: 240, e: 90, d: .35, t: 'triangle', g: .26 }); return .45; },
    scream: (c) => { st(c, { f: 700, e: 1200, d: .55, t: 'sawtooth', g: .16 }); sn(c, .55, 0, .08, 2500); return .65; },
    meep: (c) => { st(c, { f: 1200, e: 1700, d: .09, t: 'square', g: .14 }); st(c, { f: 1200, e: 1700, d: .09, t: 'square', g: .14, s: .14 }); return .3; },
    ohyeyah: (c) => fxSynVox(c, [[200, .16, 1.35], [235, .44, .88]]),
    pikachu: (c) => fxSynVox(c, [[520, .1, 1.1], [540, .1, .95], [470, .28, .78]], 0, .18),
    jiggly: (c) => fxSynVox(c, [[420, .14, 1.2], [460, .14, 1.1], [395, .32, .82]], 0, .18),
    meow: (c) => { st(c, { f: 520, e: 760, d: .18, t: 'sawtooth', g: .12 }); st(c, { f: 760, e: 520, d: .34, t: 'sawtooth', g: .12, s: .18 }); return .6; },
    purr: (c) => { for (let i = 0; i < 10; i++) sn(c, .09, i * .09, .08 + (i % 2) * .04, 160); return 1; },
    bark: (c) => { [0, .22].forEach((s) => { sn(c, .1, s, .26, 500); st(c, { f: 220, e: 120, d: .14, t: 'sawtooth', g: .24, s: s }); }); return .5; },
    whine: (c) => { st(c, { f: 700, e: 1100, d: .45, t: 'sine', g: .14 }); st(c, { f: 1100, e: 800, d: .3, t: 'sine', g: .1, s: .45 }); return .8; },
    moo: (c) => { st(c, { f: 130, e: 100, d: .8, t: 'sawtooth', g: .2 }); st(c, { f: 260, e: 200, d: .8, t: 'triangle', g: .1 }); return .9; },
    rooster: (c) => { st(c, { f: 500, e: 700, d: .2, t: 'sawtooth', g: .16 }); st(c, { f: 750, e: 900, d: .22, t: 'sawtooth', g: .16, s: .22 }); st(c, { f: 850, e: 520, d: .5, t: 'sawtooth', g: .16, s: .46 }); return 1.1; },
    oink: (c) => { [0, .2].forEach((s) => { st(c, { f: 160, e: 110, d: .14, t: 'sawtooth', g: .22, s: s }); sn(c, .1, s, .16, 500); }); return .45; },
    baa: (c) => { for (let i = 0; i < 6; i++) st(c, { f: 300 - (i % 2) * 30, e: 280, d: .1, t: 'sawtooth', g: .14, s: i * .09 }); return .65; },
    quack: (c) => { [0, .18].forEach((s) => { st(c, { f: 280, e: 200, d: .12, t: 'sawtooth', g: .2, s: s }); sn(c, .08, s, .18, 900); }); return .4; },
    ribbit: (c) => { st(c, { f: 180, e: 280, d: .1, t: 'square', g: .18 }); st(c, { f: 200, e: 150, d: .16, t: 'square', g: .18, s: .12 }); return .32; },
    hoot: (c) => { st(c, { f: 380, e: 340, d: .22, t: 'sine', g: .18 }); st(c, { f: 380, e: 330, d: .26, t: 'sine', g: .18, s: .3 }); return .6; },
    dolphin: (c) => { for (let i = 0; i < 6; i++) st(c, { f: 1400 + (i % 3) * 300, e: 2200, d: .07, t: 'sine', g: .12, s: i * .08 }); return .6; },
    elephant: (c) => { st(c, { f: 300, e: 650, d: .4, t: 'sawtooth', g: .18 }); st(c, { f: 600, e: 380, d: .45, t: 'sawtooth', g: .18, s: .4 }); return .95; },
    seagull: (c) => { for (let i = 0; i < 3; i++) st(c, { f: 1100, e: 1600, d: .2, t: 'sawtooth', g: .1, s: i * .24 }); return .8; },
    neigh: (c) => { for (let i = 0; i < 7; i++) st(c, { f: 600 - i * 45, e: 480 - i * 40, d: .07, t: 'sawtooth', g: .16, s: i * .06 }); return .65; },
    roar: (c) => { st(c, { f: 120, e: 70, d: .9, t: 'sawtooth', g: .26 }); sn(c, .8, 0, .16, 250); st(c, { f: 60, e: 40, d: 1.0, t: 'square', g: .12 }); return 1.05; },
    rattle: (c) => { for (let i = 0; i < 8; i++) sn(c, .05, i * .07, .16, 1800 + (i % 3) * 500); return .7; },
    groan: (c) => { st(c, { f: 110, e: 75, d: .8, t: 'sawtooth', g: .2 }); st(c, { f: 165, e: 110, d: .7, t: 'triangle', g: .08, s: .05 }); return .95; },
    robot: (c) => { for (let i = 0; i < 4; i++) st(c, { f: 600 - i * 80, d: .08, t: 'square', g: .14, s: i * .11 }); return .5; },
    laser: (c) => { st(c, { f: 2400, e: 300, d: .22, t: 'sawtooth', g: .18 }); return .32; },
    lightsaber: (c) => { st(c, { f: 110, e: 95, d: .8, t: 'sawtooth', g: .2 }); st(c, { f: 220, e: 190, d: .8, t: 'sawtooth', g: .08 }); sn(c, .15, 0, .2, 1200); return .95; },
    spaceship: (c) => { st(c, { f: 60, e: 90, d: 1.2, t: 'sawtooth', g: .2 }); st(c, { f: 180, e: 260, d: 1.2, t: 'sine', g: .08 }); sn(c, 1.1, 0, .1, 300); return 1.3; },
    teleport: (c) => { fxSynArp(c, [262, 392, 523, 784, 1047, 1568], .06, 'sine', .14); sn(c, .3, 0, .1, 2200); return .7; },
    ice: (c) => { for (let i = 0; i < 9; i++) sn(c, .04, i * .05, .14, 3000 + (i % 4) * 700); st(c, { f: 1800, e: 900, d: .6, t: 'sine', g: .08 }); return .95; },
    thunder: (c) => { sn(c, .3, 0, .4, 120); sn(c, 1.2, .15, .22, 80); st(c, { f: 70, e: 35, d: 1.1, t: 'sine', g: .25, s: .1 }); return 1.5; },
    rain: (c) => { for (let i = 0; i < 12; i++) sn(c, .5, i * .09, .06, 1200 + (i % 3) * 400); return 1.7; },
    glassbreak: (c) => { sn(c, .14, 0, .34, 3200); for (let i = 0; i < 8; i++) sn(c, .05, .08 + i * .05, .14, 2500 + (i % 4) * 900); return .7; },
    punch: (c) => { sn(c, .09, 0, .38, 220); st(c, { f: 140, e: 50, d: .16, t: 'sine', g: .38 }); return .3; },
    crash: (c) => { sn(c, .25, 0, .35, 400); sn(c, .12, .1, .22, 1600); st(c, { f: 120, e: 45, d: .3, t: 'square', g: .2 }); return .6; },
    firework: (c) => { st(c, { f: 900, e: 2200, d: .7, t: 'sine', g: .1 }); sn(c, .5, .7, .34, 150); st(c, { f: 80, e: 35, d: .5, t: 'sine', g: .3, s: .7 }); for (let i = 0; i < 6; i++) sn(c, .04, .95 + i * .05, .1, 2600); return 1.4; },
    cannon: (c) => { st(c, { f: 95, e: 30, d: .7, t: 'sine', g: .5 }); sn(c, .25, 0, .34, 140); return .85; },
    doorslam: (c) => { sn(c, .2, 0, .38, 130); st(c, { f: 90, e: 40, d: .3, t: 'square', g: .22 }); sn(c, .05, .01, .2, 1500); return .5; },
    ticking: (c) => { for (let i = 0; i < 6; i++) sn(c, .03, i * .5, .2, i % 2 ? 1800 : 2400); return 3; },
    sneeze: (c) => { st(c, { f: 260, e: 600, d: .18, t: 'triangle', g: .14 }); sn(c, .3, .16, .3, 1400); return .55; },
    cough: (c) => { sn(c, .09, 0, .3, 500); sn(c, .12, .16, .28, 420); return .4; },
    hiccup: (c) => { st(c, { f: 280, e: 900, d: .07, t: 'sine', g: .24 }); return .25; },
    burp: (c) => { st(c, { f: 95, e: 65, d: .5, t: 'sawtooth', g: .26 }); sn(c, .4, 0, .12, 220); return .6; },
    yawn: (c) => { st(c, { f: 180, e: 110, d: .8, t: 'triangle', g: .14 }); sn(c, .7, .05, .06, 600); return 1; },
    snore: (c) => { for (let i = 0; i < 3; i++) { sn(c, .35, i * .8, .16, 150); st(c, { f: 70, e: 110, d: .35, t: 'sawtooth', g: .12, s: i * .8 }); } return 2.3; },
    slurp: (c) => { for (let i = 0; i < 5; i++) sn(c, .07, i * .08, .14, 1800 - i * 200); st(c, { f: 600, e: 1200, d: .4, t: 'sine', g: .06 }); return .6; },
    munch: (c) => { for (let i = 0; i < 6; i++) sn(c, .06, i * .13, .22, 700 + (i % 2) * 400); return .9; },
    chomp: (c) => { sn(c, .07, 0, .32, 500); sn(c, .07, .1, .28, 400); return .3; },
    gulp: (c) => { st(c, { f: 300, e: 120, d: .18, t: 'sine', g: .28 }); st(c, { f: 350, e: 140, d: .14, t: 'sine', g: .2, s: .16 }); return .4; },
    toot: (c) => { st(c, { f: 180, e: 150, d: .3, t: 'sawtooth', g: .22 }); return .4; },
    funnytoot: (c) => { for (let i = 0; i < 4; i++) st(c, { f: 220 - i * 20, e: 150 - i * 15, d: .12, t: 'sawtooth', g: .2, s: i * .14 }); return .7; },
    squeak: (c) => { st(c, { f: 1300, e: 1900, d: .08, t: 'sine', g: .18 }); st(c, { f: 1700, e: 1200, d: .1, t: 'sine', g: .14, s: .09 }); return .3; },
    toyhorn: (c) => { st(c, { f: 440, d: .2, t: 'square', g: .16 }); st(c, { f: 554, d: .2, t: 'square', g: .16, s: .22 }); return .5; },
    partyhorn: (c) => { fxSynArp(c, [440, 520, 600, 680, 760, 860, 980], .09, 'sawtooth', .14); sn(c, .1, 0, .14, 1200); return .75; },
    confetti: (c) => { sn(c, .08, 0, .26, 1800); fxSynArp(c, [784, 988, 1175, 1568], .05, 'sine', .14, .06); return .5; },
    wedding: (c) => fxSynArp(c, [587, 587, 587, 587, 494, 440, 392, 440, 494, 587], .26, 'triangle', .16),
    birthday: (c) => fxSynArp(c, [392, 392, 440, 392, 523, 494, 392, 392, 440, 392, 587, 523], .24, 'triangle', .16),
    riser: (c) => { st(c, { f: 120, e: 1400, d: 1.4, t: 'sawtooth', g: .14 }); sn(c, 1.3, 0, .12, 900); return 1.5; },
    brainrot: (c) => fxSynVox(c, [[300, .07, 1.1], [350, .06, .9], [280, .07, 1.2], [400, .06, .8], [320, .08, 1], [360, .18, .7]], 0, .18),
    skibidi: (c) => { fxSynVox(c, [[240, .1, 1.2], [280, .1, .9], [240, .1, 1.1], [300, .24, .85]]); sn(c, .1, .42, .16, 1800); return .65; },
    sigma: (c) => { fxSynVox(c, [[100, .2, .95], [100, .2, .95], [90, .36, .7]], 0, .24); st(c, { f: 55, d: .8, t: 'sawtooth', g: .14 }); return 1; },
    rizz: (c) => fxSynVox(c, [[220, .12, 1.15], [260, .12, .95], [220, .28, .85]]),
    mewing: (c) => { fxSynVox(c, [[300, .28, 1.3], [340, .32, .9]]); sn(c, .3, 0, .06, 1800); return .75; },
    ohio: (c) => { st(c, { f: 180, e: 140, d: .7, t: 'sawtooth', g: .14 }); st(c, { f: 190, e: 150, d: .7, t: 'sawtooth', g: .12, s: .02 }); sn(c, .7, 0, .08, 300); return .85; },
    grimace: (c) => { st(c, { f: 90, e: 130, d: .9, t: 'sawtooth', g: .22 }); for (let i = 0; i < 8; i++) sn(c, .05, i * .1, .12, 2500); return 1; },
    nuhuh: (c) => fxSynVox(c, [[210, .14, 1.12], [170, .24, .75]]),
    holdup: (c) => fxSynVox(c, [[200, .14, 1.2], [225, .24, 1.1]]),
    waitaminute: (c) => fxSynVox(c, [[220, .12, 1.1], [215, .1, 1], [210, .1, 1.05], [180, .26, .8]]),
    whoasked: (c) => fxSynVox(c, [[225, .12, 1.1], [170, .12, .9], [150, .3, .7]]),
    ratio: (c) => fxSynVox(c, [[235, .14, 1.1], [200, .14, .9], [150, .32, .68]]),
    cope: (c) => fxSynVox(c, [[200, .3, .74]]),
    gg: (c) => fxSynArp(c, [784, 1047], .12, 'sine', .22),
    cook: (c) => { for (let i = 0; i < 8; i++) sn(c, .12, i * .08, .1, 2200 + (i % 3) * 500); fxSynVox(c, [[200, .14, 1.1], [180, .14, .95], [165, .24, .8]], .1, .14); return 1; },
    fanum: (c) => { st(c, { f: 110, e: 75, d: .3, t: 'square', g: .24 }); sn(c, .15, 0, .2, 180); fxSynVox(c, [[140, .26, .8]], .24, .14); return .7; },
    bussin: (c) => fxSynVox(c, [[170, .14, 1.1], [160, .32, .85]]),
    slay: (c) => { fxSynVox(c, [[240, .3, 1.2]]); fxSynArp(c, [1047, 1319, 1568], .05, 'sine', .1, .35); return .75; },
    periodt: (c) => { fxSynVox(c, [[230, .12, .95], [230, .12, .95], [180, .26, .72]]); sn(c, .05, .5, .22, 1200); return .7; },
    nocap: (c) => fxSynVox(c, [[210, .16, .9], [235, .18, 1.1]]),
    sayless: (c) => fxSynVox(c, [[220, .16, .9], [200, .12, 1], [160, .24, .7]]),
    valid: (c) => fxSynVox(c, [[220, .16, 1], [245, .28, .85]]),
    based: (c) => fxSynVox(c, [[160, .2, .95], [180, .28, .8]]),
    wtake: (c) => { fxSynArp(c, [523, 659, 784, 1047], .08, 'triangle', .18); return .5; },
    ltake: (c) => { st(c, { f: 311, e: 277, d: .28, t: 'sawtooth', g: .2 }); st(c, { f: 277, e: 196, d: .42, t: 'sawtooth', g: .2, s: .3 }); return .8; },
    okbuddy: (c) => fxSynVox(c, [[200, .12, .95], [180, .12, .9], [160, .3, .75]]),
    boi: (c) => fxSynVox(c, [[150, .28, .8]]),
    stopit: (c) => fxSynVox(c, [[220, .12, 1.1], [220, .12, 1.1], [180, .28, .7]]),
    whistledown: (c) => { st(c, { f: 1500, e: 260, d: 1.1, t: 'sine', g: .2 }); sn(c, .12, 1.05, .3, 250); return 1.2; },
    run: (c) => { for (let i = 0; i < 10; i++) sn(c, .04, i * .08, .14, 500 + (i % 2) * 250); return .9; },
    splash: (c) => { sn(c, .25, 0, .32, 900); for (let i = 0; i < 6; i++) sn(c, .1, .1 + i * .06, .1, 1400 + (i % 3) * 500); return .7; },
    spring: (c) => { st(c, { f: 180, e: 520, d: .12, t: 'triangle', g: .24 }); st(c, { f: 420, e: 220, d: .18, t: 'triangle', g: .2, s: .12 }); return .35; },
    trampoline: (c) => { st(c, { f: 160, e: 420, d: .16, t: 'triangle', g: .24 }); st(c, { f: 420, e: 180, d: .2, t: 'triangle', g: .2, s: .17 }); sn(c, .06, 0, .16, 800); return .5; },
    rewind: (c) => { for (let i = 0; i < 7; i++) st(c, { f: 2200 - i * 240, d: .05, t: 'sawtooth', g: .12, s: i * .05 }); sn(c, .35, 0, .1, 2500); return .45; },
    scratch: (c) => { sn(c, .16, 0, .3, 2400); st(c, { f: 1800, e: 300, d: .16, t: 'sawtooth', g: .16 }); sn(c, .1, .16, .2, 1200); return .35; },
    vhs: (c) => { sn(c, .35, 0, .18, 1600); st(c, { f: 1000, e: 600, d: .2, t: 'square', g: .08 }); sn(c, .06, .4, .24, 1800); return .55; },
    eject: (c) => { sn(c, .12, 0, .2, 700); st(c, { f: 220, e: 380, d: .22, t: 'square', g: .12 }); sn(c, .08, .3, .22, 1400); return .5; },
    feedback: (c) => { st(c, { f: 1800, e: 2100, d: 1.1, t: 'sine', g: .14 }); st(c, { f: 3600, d: 1.1, t: 'sine', g: .05 }); return 1.2; },
    testtone: (c) => { st(c, { f: 1000, d: .9, t: 'sine', g: .2 }); return .95; },
    zap: (c) => { for (let i = 0; i < 5; i++) sn(c, .04, i * .05, .2, 2500 + i * 300); st(c, { f: 1400, e: 200, d: .2, t: 'sawtooth', g: .14 }); return .4; },
    twang: (c) => { st(c, { f: 330, e: 180, d: .4, t: 'sawtooth', g: .22 }); st(c, { f: 660, e: 360, d: .3, t: 'triangle', g: .1, s: .02 }); sn(c, .03, 0, .16, 1500); return .5; },
    snap: (c) => { sn(c, .05, 0, .3, 2200); sn(c, .05, .22, .26, 2000); return .4; },
    clap: (c) => { for (let i = 0; i < 4; i++) sn(c, .06, i * .05, .24, 1400); return .4; },
    gong: (c) => { st(c, { f: 196, d: 1.6, t: 'sine', g: .28 }); st(c, { f: 392, d: 1.2, t: 'sine', g: .12 }); st(c, { f: 588, d: .9, t: 'triangle', g: .07 }); sn(c, .2, 0, .2, 500); return 1.7; },
    icecream: (c) => fxSynArp(c, [784, 784, 880, 784, 659, 784, 880, 1047], .17, 'triangle', .18),
    tiptoe: (c) => { [392, 330, 392, 330, 440].forEach((f, i) => st(c, { f: f, d: .1, t: 'triangle', g: .14, s: i * .2 })); return 1.1; },
    wink: (c) => { st(c, { f: 1200, e: 1800, d: .09, t: 'sine', g: .18 }); st(c, { f: 1600, d: .2, t: 'sine', g: .1, s: .1 }); return .35; },
    sigh: (c) => { sn(c, .7, 0, .14, 700); st(c, { f: 220, e: 140, d: .6, t: 'triangle', g: .1 }); return .8; },
    cheer: (c) => { for (let i = 0; i < 8; i++) st(c, { f: 400 + (i % 3) * 120, e: 620, d: .16, t: 'triangle', g: .1, s: i * .1 }); sn(c, .8, 0, .07, 1200); return 1.1; },
    whoa: (c) => fxSynVox(c, [[240, .2, 1.4], [220, .38, .72]]),
    whee: (c) => { st(c, { f: 600, e: 1900, d: .5, t: 'sine', g: .16 }); return .55; },
    zip: (c) => { st(c, { f: 300, e: 2600, d: .22, t: 'sawtooth', g: .14 }); sn(c, .2, 0, .1, 1800); return .28; },
    bop: (c) => { st(c, { f: 180, e: 90, d: .12, t: 'square', g: .2 }); sn(c, .08, 0, .22, 800); return .2; }
  };
  function fxSynth(id, name) {
    const ctx = getSoundCtx();
    if (!ctx) return 0.8;
    let key = String(name || '');
    let recipe = FX_SYN_LOOKUP[key];
    if (!recipe) {
      const base = key.replace(/\s+[23]$/, '');
      recipe = FX_SYN_LOOKUP[base] || FX_SYN_LOOKUP[String(id || '')];
    }
    const fn = FX_SYN[recipe];
    if (fn) {
      const d = Number(fn(ctx));
      return isFinite(d) && d > 0 ? d : 0.6;
    }
    const s = String(id || name || 'x');
    let h = 0;
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    const base = 180 + (Math.abs(h) % 320);
    st(ctx, { f: base, e: base * 0.6, d: .35, t: 'triangle', g: .2 });
    return .4;
  }
  function fxFakeProgress(duration) {
    fxStopTimers();
    const play = document.getElementById('fxPlay');
    if (play) play.textContent = '\u23f8';
    const start = Date.now();
    const dur = Math.max(0.25, Number(duration) || 0.7) * 1000;
    fxProgressTimer = setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / dur);
      fxSetProgress(p);
      if (p >= 1) {
        fxStopTimers();
        if (play) play.textContent = '\u25a0';
        setTimeout(() => { if (!fxAudio && !fxProgressTimer) fxSetProgress(0); }, 350);
      }
    }, 40);
  }
  function fxPlaySrc(list, item, i) {
    if (i >= list.length) {
      fxAudio = null;
      const d = fxSynth(item ? (item.id || fxSlug(item.name)) : '', item ? item.name : '');
      fxFakeProgress(d);
      return;
    }
    const a = new Audio(list[i]);
    fxAudio = a;
    let failed = false;
    const fail = () => {
      if (failed || fxAudio !== a) return;
      failed = true;
      try { a.pause(); } catch (e) {}
      fxPlaySrc(list, item, i + 1);
    };
    a.addEventListener('timeupdate', () => { if (a.duration && isFinite(a.duration)) fxSetProgress(a.currentTime / a.duration); });
    a.addEventListener('ended', () => { fxStop(); });
    a.addEventListener('error', fail);
    const play = document.getElementById('fxPlay');
    if (play) play.textContent = '\u23f8';
    const pr = a.play();
    if (pr && pr.catch) pr.catch(fail);
  }
  function fxPlay(item, btn) {
    fxStop();
    if (fxActiveBtn) fxActiveBtn.classList.remove('active');
    fxActiveBtn = btn || null;
    if (fxActiveBtn) fxActiveBtn.classList.add('active');
    fxActiveItem = item;
    if (item && item.src) {
      const list = (item.srcs && item.srcs.length) ? item.srcs.slice() : [item.src];
      fxPlaySrc(list, item, 0);
      return;
    }
    const d = fxSynth(item ? (item.id || fxSlug(item.name)) : '', item ? item.name : '');
    fxFakeProgress(d);
  }
  function fxOpen() {
    fxBuild();
    const sx = document.getElementById('fxSearch');
    if (sx) sx.value = '';
    fxRenderGrid('');
  }

  // ===== Xies Music: free streaming player of real songs (iTunes previews, no key) =====
  let musicPanel = null;
  let musicAudio = null;
  let musicQueue = [];
  let musicIndex = -1;
  let musicOpen = false;
  let musicShuffle = false;
  let musicQuery = '';
  let musicSearchSeq = 0;
  let musicLoading = false;
  const MUSIC_CHIPS = [
    ['Top Hits', 'top hits'], ['Pop', 'pop hits'], ['Hip-Hop', 'hip hop'], ['R&B', 'rnb'], ['Rock', 'rock classics'],
    ['Country', 'country hits'], ['Latin', 'latin hits'], ['K-Pop', 'kpop'], ['Lo-Fi', 'lofi'], ['Afrobeats', 'afrobeats'],
    ['Dance', 'dance hits'], ['Jazz', 'jazz']
  ];
  function musicStyle() {
    if (document.getElementById('music-style')) return;
    const stl = document.createElement('style');
    stl.id = 'music-style';
    stl.textContent =
      '.mu-panel{position:fixed;inset:0;z-index:2147482998;display:none;flex-direction:column;background:radial-gradient(1000px 620px at 50% 0%,#17492f 0%,#0d2a1c 45%,#07130d 100%);color:#eef7f1;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overflow:hidden}' +
      '.mu-panel.show{display:flex}' +
      '.mu-top{display:flex;align-items:center;gap:10px;padding:10px 14px;background:rgba(9,26,18,.6);border-bottom:1px solid rgba(120,220,170,.18)}' +
      '.mu-brand{font-style:italic;font-weight:900;font-size:1.15rem;color:#7dffb2;letter-spacing:-.01em;text-shadow:0 0 14px rgba(29,185,84,.5);white-space:nowrap}' +
      '.mu-search{flex:1;margin:0 8px;display:flex;align-items:center;gap:6px;padding:0 6px 0 12px;height:38px;border-radius:12px;background:rgba(6,20,13,.72);border:1px solid rgba(120,220,170,.25)}' +
      '.mu-search input{flex:1;min-width:0;height:100%;border:0;outline:none;background:transparent;color:#eef7f1;font:500 .84rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}' +
      '.mu-go{appearance:none;border:0;height:28px;padding:0 12px;border-radius:9px;background:#1db954;color:#04170d;font:800 .74rem/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;cursor:pointer}' +
      '.mu-btn{appearance:none;width:36px;height:36px;border-radius:10px;border:1px solid rgba(140,230,180,.3);background:rgba(14,44,29,.8);color:#eef7f1;font-size:1.05rem;cursor:pointer}' +
      '.mu-chips{display:flex;gap:6px;padding:9px 12px 3px;overflow-x:auto;flex:none}' +
      '.mu-chip{appearance:none;flex:none;padding:7px 12px;border-radius:999px;border:1px solid rgba(140,230,180,.26);background:rgba(18,52,35,.7);color:#c8f5da;font:700 .72rem/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;cursor:pointer}' +
      '.mu-chip.on{background:#1db954;color:#04170d;border-color:#1db954}' +
      '.mu-list{flex:1;overflow:auto;padding:8px 10px 96px;display:flex;flex-direction:column;gap:6px}' +
      '.mu-item{appearance:none;display:flex;align-items:center;gap:10px;padding:8px;border-radius:12px;border:1px solid rgba(120,220,170,.14);background:rgba(18,54,36,.45);color:#eef7f1;text-align:left;cursor:pointer;width:100%}' +
      '.mu-item img{width:48px;height:48px;border-radius:9px;flex:none;background:#0b2317;object-fit:cover}' +
      '.mu-meta{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}' +
      '.mu-meta strong{font:700 .82rem/1.25 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.mu-meta span{font:500 .71rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#9fd9b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.mu-time{font:600 .68rem/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#8fc7a8;flex:none}' +
      '.mu-item.on{border-color:#1db954;background:rgba(29,185,84,.2)}' +
      '.mu-item.on .mu-time{color:#7dffb2}' +
      '.mu-note{text-align:center;color:#9fd9b8;font-size:.8rem;padding:22px 10px}' +
      '.mu-bar{position:absolute;left:0;right:0;bottom:0;min-height:70px;display:flex;align-items:center;gap:10px;padding:8px 12px;background:rgba(8,24,16,.95);border-top:1px solid rgba(120,220,170,.22)}' +
      '.mu-bar img{width:46px;height:46px;border-radius:9px;background:#0b2317;object-fit:cover;flex:none}' +
      '.mu-now{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}' +
      '.mu-now strong{font:700 .8rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.mu-now span{font:500 .68rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#9fd9b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.mu-track{position:relative;height:4px;border-radius:999px;background:rgba(255,255,255,.2);cursor:pointer}' +
      '.mu-fill{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:999px;background:linear-gradient(90deg,#1db954,#7dffb2)}' +
      '.mu-ctl{display:flex;align-items:center;gap:6px;flex:none}' +
      '.mu-ctl button{appearance:none;width:34px;height:34px;border-radius:50%;border:1px solid rgba(140,230,180,.3);background:rgba(14,44,29,.85);color:#eef7f1;font-size:.85rem;cursor:pointer}' +
      '.mu-ctl #muPlay{background:#1db954;color:#04170d;border-color:#1db954;font-size:.95rem}' +
      '.mu-ctl #muShuffle.on{background:#1db954;color:#04170d;border-color:#1db954}' +
      '@media (max-width:640px){.mu-brand{font-size:1rem}.mu-item img{width:42px;height:42px}.mu-bar img{width:38px;height:38px}}';
    document.head.appendChild(stl);
  }
  function musicJsonp(url) {
    return new Promise((resolve, reject) => {
      let done = false;
      const cb = 'xiesMusicCb' + Date.now() + Math.floor(Math.random() * 10000);
      const s = document.createElement('script');
      const timer = setTimeout(() => finish(new Error('timeout')), 8000);
      function cleanup() {
        clearTimeout(timer);
        try { delete window[cb]; } catch (e) { window[cb] = undefined; }
        if (s.parentNode) s.parentNode.removeChild(s);
      }
      function finish(err, data) {
        if (done) return;
        done = true;
        cleanup();
        if (err) reject(err);
        else resolve(data);
      }
      window[cb] = (data) => finish(null, data);
      s.onerror = () => finish(new Error('network'));
      s.src = url + encodeURIComponent(cb);
      document.body.appendChild(s);
    });
  }
  function musicDeezer(q) {
    return musicJsonp('https://api.deezer.com/search?q=' + encodeURIComponent(q) + '&limit=30&output=jsonp&callback=').then((data) => {
      const rows = data && data.data ? data.data : [];
      return rows.filter((r) => r && r.preview && r.title).map((r) => ({
        id: 'dz' + r.id,
        title: r.title,
        artist: r.artist && r.artist.name ? r.artist.name : 'Unknown artist',
        album: r.album && r.album.title ? r.album.title : '',
        art: r.album && (r.album.cover_small || r.album.cover) ? (r.album.cover_small || r.album.cover) : '',
        ms: (r.duration || 0) * 1000,
        src: r.preview
      }));
    });
  }
  function musicItunes(q) {
    return musicJsonp('https://itunes.apple.com/search?media=music&entity=song&limit=30&term=' + encodeURIComponent(q) + '&callback=').then((data) => {
      const rows = data && data.results ? data.results : [];
      return rows.filter((r) => r && r.previewUrl && r.trackName).map((r) => ({
        id: 'it' + (r.trackId || r.previewUrl),
        title: r.trackName,
        artist: r.artistName || 'Unknown artist',
        album: r.collectionName || '',
        art: r.artworkUrl600 || r.artworkUrl100 || r.artworkUrl60 || '',
        ms: r.trackTimeMillis || 0,
        src: r.previewUrl
      }));
    });
  }
  function musicProxy(q) {
    const dz = 'https://api.deezer.com/search?q=' + encodeURIComponent(q) + '&limit=30';
    const it = 'https://itunes.apple.com/search?media=music&entity=song&limit=30&term=' + encodeURIComponent(q);
    const mirrors = [
      'https://api.allorigins.win/raw?url=',
      'https://api.codetabs.com/v1/proxy?quest='
    ];
    const tries = [];
    mirrors.forEach((m) => {
      tries.push(() => fetch(m + encodeURIComponent(dz)).then((r) => r.json()).then((data) => {
        const rows = data && data.data ? data.data : [];
        return rows.filter((r) => r && r.preview && r.title).map((r) => ({
          id: 'dz' + r.id, title: r.title, artist: r.artist && r.artist.name ? r.artist.name : 'Unknown artist',
          album: r.album && r.album.title ? r.album.title : '', art: r.album && r.album.cover_small ? r.album.cover_small : '',
          ms: (r.duration || 0) * 1000, src: r.preview
        }));
      }));
      tries.push(() => fetch(m + encodeURIComponent(it)).then((r) => r.json()).then((data) => {
        const rows = data && data.results ? data.results : [];
        return rows.filter((r) => r && r.previewUrl && r.trackName).map((r) => ({
          id: 'it' + (r.trackId || r.previewUrl), title: r.trackName, artist: r.artistName || 'Unknown artist',
          album: r.collectionName || '', art: r.artworkUrl100 || r.artworkUrl60 || '', ms: r.trackTimeMillis || 0, src: r.previewUrl
        }));
      }));
    });
    let p = null;
    tries.forEach((fn) => {
      const run = () => fn().then((songs) => { if (!songs || !songs.length) throw new Error('empty'); return songs; });
      p = p ? p.catch(run) : run();
    });
    return p;
  }
  function musicViaServer(q) {
    const srv = serverUsable();
    if (!srv) return Promise.reject(new Error('no server'));
    const dz = 'https://api.deezer.com/search?q=' + encodeURIComponent(q) + '&limit=30';
    const it = 'https://itunes.apple.com/search?media=music&entity=song&limit=30&term=' + encodeURIComponent(q);
    const get = (u) => fetch(xiesFetchUrl(srv, u), { cache: 'no-store' }).then((r) => {
      if (!r.ok) throw new Error('bad');
      return r.json();
    });
    return get(dz).then((data) => {
      const rows = data && data.data ? data.data : [];
      const songs = rows.filter((r) => r && r.preview && r.title).map((r) => ({
        id: 'dz' + r.id, title: r.title, artist: r.artist && r.artist.name ? r.artist.name : 'Unknown artist',
        album: r.album && r.album.title ? r.album.title : '', art: r.album && r.album.cover_small ? r.album.cover_small : '',
        ms: (r.duration || 0) * 1000, src: r.preview
      }));
      if (songs.length) return songs;
      throw new Error('empty');
    }).catch(() => get(it).then((data) => {
      const rows = data && data.results ? data.results : [];
      const songs = rows.filter((r) => r && r.previewUrl && r.trackName).map((r) => ({
        id: 'it' + (r.trackId || r.previewUrl), title: r.trackName, artist: r.artistName || 'Unknown artist',
        album: r.collectionName || '', art: r.artworkUrl100 || r.artworkUrl60 || '', ms: r.trackTimeMillis || 0, src: r.previewUrl
      }));
      if (!songs.length) throw new Error('empty');
      return songs;
    }));
  }
  function musicLoad(term) {
    const q = String(term || '').trim();
    if (!q) return;
    const seq = ++musicSearchSeq;
    musicLoading = true;
    const list = document.getElementById('muList');
    if (list) {
      list.textContent = '';
      const note = document.createElement('div');
      note.className = 'mu-note';
      note.textContent = 'Searching music\u2026';
      list.appendChild(note);
    }
    let settled = false;
    const finish = (songs) => {
      if (seq !== musicSearchSeq || settled) return;
      settled = true;
      musicLoading = false;
      musicQuery = q;
      try { storageSet('xies_music_q', q); } catch (e) {}
      musicQueue = (songs || []).slice();
      musicRender();
    };
    const tryNext = (list) => {
      if (seq !== musicSearchSeq || settled) return;
      const next = list.shift();
      if (!next) { finish([]); return; }
      next().then((songs) => {
        if (seq !== musicSearchSeq || settled) return;
        if (songs && songs.length) finish(songs);
        else tryNext(list);
      }).catch(() => tryNext(list));
    };
    tryNext([() => musicViaServer(q), () => musicDeezer(q), () => musicItunes(q), () => musicProxy(q)]);
  }
  function musicTime(ms) {
    const s = Math.max(0, Math.round((ms || 0) / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function musicRender() {
    const list = document.getElementById('muList');
    if (!list) return;
    list.textContent = '';
    const chips = document.querySelectorAll('#muChips .mu-chip');
    Array.prototype.forEach.call(chips, (c) => c.classList.toggle('on', c.getAttribute('data-q') === musicQuery));
    if (!musicQueue.length) {
      const note = document.createElement('div');
      note.className = 'mu-note';
      note.textContent = musicLoading ? 'Searching music\u2026' : 'No songs came back. Try another artist, song or genre.';
      list.appendChild(note);
      return;
    }
    musicQueue.forEach((song, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mu-item' + (i === musicIndex ? ' on' : '');
      b.setAttribute('data-i', String(i));
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      if (song.art) img.src = song.art;
      const meta = document.createElement('div');
      meta.className = 'mu-meta';
      const strong = document.createElement('strong');
      strong.textContent = song.title;
      const span = document.createElement('span');
      span.textContent = song.artist + (song.album ? ' \u00b7 ' + song.album : '');
      meta.appendChild(strong);
      meta.appendChild(span);
      const time = document.createElement('span');
      time.className = 'mu-time';
      time.textContent = '\u25b6';
      b.appendChild(img);
      b.appendChild(meta);
      b.appendChild(time);
      b.addEventListener('click', () => musicSelect(i));
      list.appendChild(b);
    });
  }
  function musicPaintProgress(p) {
    const fill = document.getElementById('muFill');
    if (fill) fill.style.width = (Math.max(0, Math.min(1, p)) * 100) + '%';
  }
  function musicPaintBar() {
    const song = musicQueue[musicIndex];
    const art = document.getElementById('muArt');
    const title = document.getElementById('muTitle');
    const artist = document.getElementById('muArtist');
    const play = document.getElementById('muPlay');
    if (art) { if (song && song.art) art.src = song.art; else art.removeAttribute('src'); }
    if (title) title.textContent = song ? song.title : 'Pick a song to play';
    if (artist) artist.textContent = song ? song.artist : 'Free music on Xies';
    if (play) play.textContent = musicAudio && !musicAudio.paused ? '\u23f8' : '\u25b6';
    const items = document.querySelectorAll('#muList .mu-item');
    Array.prototype.forEach.call(items, (el) => el.classList.toggle('on', Number(el.getAttribute('data-i')) === musicIndex));
  }
  function musicSelect(i) {
    const song = musicQueue[i];
    if (!song) return;
    if (musicAudio) { try { musicAudio.pause(); } catch (e) {} musicAudio = null; }
    musicIndex = i;
    const a = new Audio(song.src);
    musicAudio = a;
    a.addEventListener('timeupdate', () => { if (a.duration && isFinite(a.duration)) musicPaintProgress(a.currentTime / a.duration); });
    a.addEventListener('ended', () => { if (musicAudio === a) musicNext(true); });
    a.addEventListener('error', () => {
      if (musicAudio !== a) return;
      const title = document.getElementById('muTitle');
      if (title) title.textContent = 'Could not play that one, trying next\u2026';
      setTimeout(() => { if (musicAudio === a) musicNext(true); }, 600);
    });
    musicPaintProgress(0);
    musicPaintBar();
    const pr = a.play();
    if (pr && pr.catch) pr.catch(() => { musicPaintBar(); });
  }
  function musicNext(auto) {
    if (!musicQueue.length) return;
    let n;
    if (musicShuffle && musicQueue.length > 1) {
      do { n = Math.floor(Math.random() * musicQueue.length); } while (n === musicIndex);
    } else {
      n = musicIndex + 1;
      if (n >= musicQueue.length) n = 0;
    }
    musicSelect(n);
  }
  function musicPrev() {
    if (!musicQueue.length) return;
    if (musicAudio && musicAudio.currentTime > 3) { try { musicAudio.currentTime = 0; } catch (e) {} return; }
    const n = musicIndex <= 0 ? musicQueue.length - 1 : musicIndex - 1;
    musicSelect(n);
  }
  function musicBuild() {
    if (musicPanel) return musicPanel;
    musicStyle();
    musicPanel = document.createElement('div');
    musicPanel.id = 'musicPanel';
    musicPanel.className = 'mu-panel';
    musicPanel.setAttribute('role', 'dialog');
    musicPanel.setAttribute('aria-modal', 'true');
    musicPanel.setAttribute('aria-label', 'Xies Music');
    const top = document.createElement('div');
    top.className = 'mu-top';
    const brand = document.createElement('div');
    brand.className = 'mu-brand';
    brand.textContent = 'xies music';
    const form = document.createElement('form');
    form.className = 'mu-search';
    form.id = 'muForm';
    const input = document.createElement('input');
    input.id = 'muSearch';
    input.type = 'search';
    input.placeholder = 'Search songs, artists or albums';
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Search music');
    const go = document.createElement('button');
    go.type = 'submit';
    go.className = 'mu-go';
    go.textContent = 'Search';
    form.appendChild(input);
    form.appendChild(go);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'mu-btn';
    close.id = 'muClose';
    close.setAttribute('aria-label', 'Close music');
    close.textContent = '\u00d7';
    top.appendChild(brand);
    top.appendChild(form);
    top.appendChild(close);
    const chips = document.createElement('div');
    chips.className = 'mu-chips';
    chips.id = 'muChips';
    MUSIC_CHIPS.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mu-chip';
      b.setAttribute('data-q', c[1]);
      b.textContent = c[0];
      b.addEventListener('click', () => { input.value = c[1]; musicLoad(c[1]); });
      chips.appendChild(b);
    });
    const list = document.createElement('div');
    list.className = 'mu-list';
    list.id = 'muList';
    const bar = document.createElement('div');
    bar.className = 'mu-bar';
    const art = document.createElement('img');
    art.id = 'muArt';
    art.alt = '';
    const now = document.createElement('div');
    now.className = 'mu-now';
    const title = document.createElement('strong');
    title.id = 'muTitle';
    title.textContent = 'Pick a song to play';
    const artist = document.createElement('span');
    artist.id = 'muArtist';
    artist.textContent = 'Free music on Xies';
    const track = document.createElement('div');
    track.className = 'mu-track';
    track.id = 'muTrack';
    const fill = document.createElement('span');
    fill.className = 'mu-fill';
    fill.id = 'muFill';
    track.appendChild(fill);
    now.appendChild(title);
    now.appendChild(artist);
    now.appendChild(track);
    const ctl = document.createElement('div');
    ctl.className = 'mu-ctl';
    const shuffle = document.createElement('button');
    shuffle.type = 'button';
    shuffle.id = 'muShuffle';
    shuffle.setAttribute('aria-label', 'Shuffle');
    shuffle.textContent = '\u21c4';
    const prev = document.createElement('button');
    prev.type = 'button';
    prev.id = 'muPrev';
    prev.setAttribute('aria-label', 'Previous song');
    prev.textContent = '\u23ee';
    const play = document.createElement('button');
    play.type = 'button';
    play.id = 'muPlay';
    play.setAttribute('aria-label', 'Play or pause');
    play.textContent = '\u25b6';
    const next = document.createElement('button');
    next.type = 'button';
    next.id = 'muNext';
    next.setAttribute('aria-label', 'Next song');
    next.textContent = '\u23ed';
    ctl.appendChild(shuffle);
    ctl.appendChild(prev);
    ctl.appendChild(play);
    ctl.appendChild(next);
    bar.appendChild(art);
    bar.appendChild(now);
    bar.appendChild(ctl);
    musicPanel.appendChild(top);
    musicPanel.appendChild(chips);
    musicPanel.appendChild(list);
    musicPanel.appendChild(bar);
    document.body.appendChild(musicPanel);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      musicLoad(input.value);
      input.blur();
    });
    close.addEventListener('click', () => openMusic(false));
    shuffle.addEventListener('click', () => {
      musicShuffle = !musicShuffle;
      shuffle.classList.toggle('on', musicShuffle);
    });
    prev.addEventListener('click', musicPrev);
    play.addEventListener('click', () => {
      if (!musicAudio) {
        if (musicQueue.length) musicSelect(Math.max(0, musicIndex));
        return;
      }
      if (musicAudio.paused) { musicAudio.play().catch(() => {}); }
      else { musicAudio.pause(); }
      musicPaintBar();
    });
    next.addEventListener('click', () => musicNext(false));
    track.addEventListener('click', (e) => {
      if (!musicAudio || !isFinite(musicAudio.duration) || !musicAudio.duration) return;
      const r = track.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      try { musicAudio.currentTime = p * musicAudio.duration; } catch (err) {}
      musicPaintProgress(p);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && musicPanel && musicPanel.classList.contains('show')) {
        e.preventDefault();
        openMusic(false);
      }
    });
    return musicPanel;
  }
  function openMusic(open) {
    musicOpen = open;
    if (open) musicBuild();
    if (!musicPanel) return;
    musicPanel.classList.toggle('show', open);
    musicPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) {
      if (fxPanel && fxPanel.classList.contains('show')) openSound(false);
      const input = document.getElementById('muSearch');
      if (input && !input.value) input.value = musicQuery || (function () { try { return storageGet('xies_music_q') || ''; } catch (e) { return ''; } })();
      if (!musicQueue.length && !musicLoading) {
        const q = (input && input.value.trim()) || 'top hits';
        musicLoad(q);
      } else {
        musicPaintBar();
      }
    }
  }

  function saveSoundCustom() {
    storageSet('xies_sound_boards', JSON.stringify(soundCustom));
  }

  function renderSound() {
    soundBoards.textContent = '';
    const all = SOUND_BUILTIN.concat(soundCustom);
    all.forEach((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sound-board-btn' + (b.id === soundActive ? ' active' : '');
      btn.textContent = b.name;
      btn.addEventListener('click', () => { soundActive = b.id; renderSound(); });
      soundBoards.appendChild(btn);
    });
    const nb = document.createElement('button');
    nb.type = 'button';
    nb.className = 'sound-new';
    nb.textContent = '+ Board';
    nb.addEventListener('click', () => {
      const b = { id: 'b' + Date.now(), name: 'Board ' + (soundCustom.length + 1), sounds: [] };
      soundCustom.push(b);
      soundActive = b.id;
      saveSoundCustom();
      renderSound();
      soundNote.textContent = 'New board created. Tap + to add a sound.';
    });
    soundBoards.appendChild(nb);
    const board = all.find((b) => b.id === soundActive) || all[0];
    soundActive = board.id;
    soundContext.textContent = board.name + (board.builtin ? ' · built-in' : ' · custom');
    soundGrid.textContent = '';
    if (!board.sounds.length) {
      const empty = document.createElement('div');
      empty.className = 'sound-note';
      empty.textContent = 'Empty board. Tap + to add a sound.';
      soundGrid.appendChild(empty);
    }
    board.sounds.forEach((s) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sound-key';
      btn.textContent = s.name;
      btn.addEventListener('click', () => {
        if (s.src) {
          const a = new Audio(s.src);
          a.play().catch(() => { playBuiltin(s.id); soundNote.textContent = 'Real sound blocked, playing built-in version.'; });
        } else playBuiltin(s.id);
      });
      soundGrid.appendChild(btn);
    });
  }

  function openSound(open) {
    soundOpen = open;
    if (soundPanel) {
      soundPanel.classList.remove('show');
      soundPanel.setAttribute('aria-hidden', 'true');
    }
    fxBuild();
    fxPanel.classList.toggle('show', open);
    fxPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) {
      if (settingsOpen) openSettings(false);
      if (bgOpen) openBGPanel(false);
      if (aiOpen) aiSetOpen(false);
      if (reviewOpen) openReview(false);
      if (accessOpen) openAccess(false);
      fxOpen();
    } else {
      fxStop();
    }
  }

  function addSoundFile(file) {
    if (!file || !/^audio\//.test(file.type)) {
      soundNote.textContent = 'Pick an audio file such as MP3, WAV or M4A.';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      let board = soundCustom.find((b) => b.id === soundActive);
      if (!board) {
        board = { id: 'b' + Date.now(), name: 'My sounds', sounds: [] };
        soundCustom.push(board);
        soundActive = board.id;
      }
      board.sounds.push({
        id: 's' + Date.now(),
        name: (file.name.replace(/\.[^.]+$/, '') || 'Sound').slice(0, 22),
        src: String(reader.result)
      });
      saveSoundCustom();
      renderSound();
      soundNote.textContent = 'Added ' + file.name + '.';
    };
    reader.onerror = () => { soundNote.textContent = 'Could not read that audio.'; };
    reader.readAsDataURL(file);
  }

  soundBtn.addEventListener('click', () => openSound(true));
  soundClose.addEventListener('click', () => openSound(false));
  soundPanel.addEventListener('click', (e) => {
    if (e.target === soundPanel) openSound(false);
  });
  soundAdd.addEventListener('click', () => soundFile.click());
  soundFile.addEventListener('change', () => {
    if (soundFile.files && soundFile.files[0]) addSoundFile(soundFile.files[0]);
    soundFile.value = '';
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && soundOpen) {
      e.preventDefault();
      openSound(false);
    }
  });

  function prefetchQuickLinks() {
    const run = () => {
      if (navigator.connection && navigator.connection.saveData) return;
      QUICK_LINKS.forEach((item) => {
        if (!item.url || item.action) return;
        if (pageCache.has(item.url)) return;
        if (!/^https:\/\//i.test(item.url)) return;
        fetchViaProxy(item.url).then((html) => {
          pageCache.set(item.url, html);
          if (pageCache.size > 30) pageCache.delete(pageCache.keys().next().value);
        }).catch(() => {});
      });
    };
    if (window.requestIdleCallback) {
      requestIdleCallback(run, { timeout: 2500 });
    } else {
      setTimeout(run, 1500);
    }
  }

  const UPDATE_LOG = [
    { v: 'v175', n: 'Xies 175 gives Xies a clean white dashboard look \u2014 white top bar, tabs and address bar, soft gray panels, dark text and the orange X, keeping every tile, the search bar, games, movies, cheats and the AI. The start search bar turns white too, so nothing looks half dark and half light.' },
    { v: 'v174', n: 'Xies 174 locks every Xies Server so only Xies can use it \u2014 each request carries the Xies key or comes from Xies itself, so nobody else can use the free servers as their own proxy or spend their daily requests, and anyone else gets a tidy "private server" page. Xies now lives at xies.org (no username in the link), and the AI is unlimited with no daily cap (any old 40-a-day limit saved on your device is cleared, and developer emails always keep unlimited AI even during maintenance). Developer tools get click-to-block: click someone\'s email in Joined, Accounts or Email access, click it once more to confirm (or wait 4 seconds) and they are blocked \u2014 no typing needed. The game sites (Poki, CrazyGames, Blooket, Gimkit, Kahoot, Chess, Slither.io, 1v1.LOL) are back in the tiles and ElWeb is added too. The top bar, tabs, tiles and buttons get a clean glassy finish with calm micro-animations and clear focus rings.' },
    { v: 'v173', n: 'Xies 173 makes pages open faster: the server now keeps each rewritten page for a minute in Cloudflare\'s cache (a game page for a day), so the second time you open YouTube History, Twitch, Instagram or a game it comes straight from the cache instead of fetching the whole site again. A page can be up to a minute old \u2014 tap reload for a fresh one. The server file (server/worker.js) carries the change \u2014 paste it in Cloudflare once to turn it on.' },
    { v: 'v172', n: 'Xies 172 fixes the errors and the Chromebook glitches. On a Chromebook every animation now plays once and rests instead of a loop restarting thousands of times a second, so the loading bars and the drifting background no longer flicker and the Chromebook stays calm; cards are never skipped while you scroll, so the page no longer jumps. The server now keeps each site\'s own referrer and origin, so sites that check where a request came from (like FNAF\'s game) are answered instead of "not authorized", and sites that ask for a consent banner (like Twitch) get a quiet answer instead of "__tcfapi is not a function". A site script that fails with a plain object no longer shows as an error.' },
    { v: 'v171', n: 'Xies 171 keeps messages working when one way is blocked: a message from Developer tools shows on this device at once, and if the normal send is blocked it is sent again a second way so every other device still gets it instantly. Everything from 170 stays: the Chromebook stays as smooth as a phone and the Dev command box, Flash and Confetti are in Developer tools.' },
    { v: 'v170', n: 'Xies 170 makes a Chromebook as smooth as an iPad or a phone and adds more Developer tools. On a Chromebook the covers around the screen (the Games hub, Movies and every other card) only load when they scroll in and the Games and Movies cards only draw when they scroll into view, on top of the preloaded pages from 169 that stay loaded. Developer tools add a Dev command box that runs at once (help, status, lock, reload, maint on/off, chromebook on/off, msg everyone <text>, msg <email> <text>, flash <text>, confetti, blacklist <email>, clear cache, whoami), a Flash to everyone (a big message across everyone\'s Xies) and Confetti. Messages from Developer tools show instantly on this device and in every Xies tab here, and the live message still reaches other devices right away. The server file (server/worker.js) now keeps each site\'s own address path, so YouTube, Twitch, Poki games and Instagram find their own page \u2014 paste it in Cloudflare once to turn it on.' },
    { v: 'v169', n: 'Xies 169 fixes preloading so a preloaded tile really opens already loaded: the preloaded page now stays in the Xies page from the start (a frame that is moved in the page starts loading all over again), so tapping a preloaded tile shows the page at once instead of loading it again. A preload only counts as ready when the page itself answers, so an error page from a server is thrown away and tapping the tile loads the real page through the next server or the free relays. A page that loads an error page from a server also tries the next server right away instead of stopping on the error.' },
    { v: 'v168', n: 'Xies 168 fixes the live cards in the new YouTube hub: a live stream no longer shows -1 as its date or -1 for its views \u2014 it shows its real viewers and no date, the way YouTube does, while every other card keeps its views and date. Everything from 167 stays: YouTube\'s dark home look, the guide buttons (Home, Shorts, Subscriptions, History, Playlists, Watch later, Liked videos, Downloads, Live, Gaming, Podcasts, More from YouTube, Report history, Settings, Help) and the topic chips all work inside Xies, and it stays light on a Chromebook.' },
    { v: 'v167', n: 'Xies 167 gives YouTube its real look inside Xies: the YouTube hub now looks and works like YouTube\'s own home page — the dark YouTube look with the top bar (guide button, YouTube logo, search bar with the mic, Create, Notifications and your avatar), the left guide (Home, Shorts, Subscriptions, You with History, Playlists, Watch later, Liked videos and Downloads, Explore with Live, Gaming and Podcasts, More from YouTube, Report history, Settings and Help) and the topic chips at the top (All, Gaming, Music, Dhar Mann, Storytelling, Mixes, Shelters, Secondary schools, Field goals, Indie pop music, Seasons, Live, Podcasts, News and Comedy). Every guide button opens that page on YouTube inside Xies, every chip searches YouTube right in the hub, and every video card (big picture, length, channel letter, title, channel and views with the date) plays the video inside Xies. On a Chromebook the hub stays light: 12 cards at a time, pictures only load as you scroll, and no animations or shadows.' },
    { v: 'v166', n: 'Xies 166 makes Chromebook mode lighter and smoother: the every-4-second Chromebook check (Linewize, page markers and the browser check) no longer runs while Chromebook mode is already on, so a Chromebook stops re-checking every few seconds and spends that time on pages, videos and games \u2014 as smooth as Xies on a phone. Everything from the big 165 update stays: the blank-page watch on every page, the tab-switch video pause, the lighter Chromebook CSS, Super AI with the Super thinking level and all the real games.' },
    { v: 'v165', n: 'Xies 165 is the big Chromebook update. Every fetched page now watches itself for a blank page (all sites, not just YouTube) and retries through the Xies Server and then the free relays before it can stay blank. On a Chromebook, switching tabs pauses the old tab\u2019s videos so the sound stops and the Chromebook keeps up, and Chromebook mode turns off heavy animations, transitions and fixed backgrounds so Xies runs as smooth as on a phone. Super AI: Xies AI is now Super AI with a new Super thinking level (the biggest answer budget and the longest, most careful thinking, now the default) and rebuilt prompts that think the whole question through, check the work and show every step. The Games hub adds 11 real popular games \u2014 Subway Surfers, Temple Run 2, Crossy Road, Stickman Hook, Moto X3M, Basketball Stars, Drift Hunters, 8 Ball Pool, Retro Bowl, Snow Rider 3D and Gartic Phone \u2014 all real games that open through the Xies Servers.' },
    { v: 'v164', n: 'Xies 164 makes videos play and every site load on a Chromebook: every video and cover now tries each Xies Server in turn, then the free relays and the site itself, so when the fastest server or the school Wi-Fi blocks a site (YouTube, TikTok, Roblox and every game) the next one plays it. YouTube\'s player in Xies now falls back to the YouTube player through the Xies Server when YouTube itself is blocked and never answers in 6 seconds, trying both servers. The dead test.cors.workers.dev relay (which answered every request with a CORS error) is gone, so a Chromebook no longer turns Chromebook mode on after two failed requests.' },
    { v: 'v163', n: 'Xies 163 fixes blank pages on newer Chrome and Chromebooks: Chrome 146 and later can leave a sandboxed iframe blank when srcdoc is set again (a Chrome bug, Chromium 584841604), which made the YouTube hub (and search results, the TikTok hub, loading and error pages) come up as just the background on a real Chromebook. Those srcdoc pages now show in the tab frame without the sandbox attribute, so YouTube opens with its trending list and search right away, while pages loaded from a real address (Xies Server /p/ pages, embeds, videos) keep their sandbox. The coding workspace preview also shows without the sandbox so Run never comes up blank.' },
    { v: 'v162', n: 'Xies 162 locks the A code and makes the codes clear: the daily codes are now only B, C, D and F — B is everything for 1 year with a little limit, C is limited for 1 week, D is very limited for 1 day (no Re-cloak or Looper) and F is view only for 1 day (no AI, no Re-cloak or Looper). A is locked: typing an A code is no longer valid, and only developer emails get everything unlimited. Developer tools now open only for the developer email — the daily secret number still gives everything unlimited to any email, but never Developer tools. The join screen lists what each code gives in plain words and Developer tools shows only the B, C, D, F codes today.' },
    { v: 'v161', n: 'Xies 161 redoes the access codes: A is everything unlimited (until you stop it), B is everything for 1 year with a little limit, C is limited for 1 week, D is very limited for 1 day, E is limited for 30 days and F is view only for 1 day with no AI (you can see the site, but Re-cloak, Looper and AI are locked). Developer stays with developer emails only: a non-developer email that enters the A code gets everything unlimited but never Developer tools.' },
    { v: 'v160', n: 'Xies 160 goes back to fast: the v158 Chromebook limits are scrapped, so the home screen preloads up to 8 apps again two at a time (3 recent sites + 8 quick links), the quick links warm in the background again and the YouTube and TikTok feeds warm at home again; TikTok For You loads the next video, its covers and its counts right away again. TikTok For You also never waits for the slowest creator page anymore: it opens with the first 6 creator pages that answer within 3 seconds and only asks the two Xies Servers and the public relay, so opening TikTok is quick again. The study timer and the instant Developer tools messages stay.' },
    { v: 'v159', n: 'Xies 159 adds the Study timer: tap Study in the top bar, pick a focus length and a break length (25 and 5 minutes by default), then Start, Pause or Reset and watch the countdown in big text with a progress bar. When focus ends a gentle chime plays and the timer switches to a break, then back to focus when the break ends; focus sessions finished today are counted on this device, the timer keeps running if you close the panel, and everything stays inside Xies with no account and no sound files. Developer tools now sends messages with no delay: owner messages arrive instantly on a live connection (the 30 second check stays as a backup), and Developer tools also has Test instant message, Copy access report and a recent messages sent list.' },
    { v: 'v158', n: 'Xies 158 makes Chromebook mode much smoother: on a Chromebook the home screen preloads fewer apps (4 at most, one at a time, 2 recent sites and 4 quick links), the quick links warm up one by one in the background instead of all at once, and the big TikTok feed warm is skipped until you open TikTok. In TikTok For You the covers now lazy-load, only the next video\'s metadata loads ahead (the full next video waits until you scroll to it), and a video\'s like, comment, bookmark and share counts are read only after you stay on that video, cancelling the last one when you keep scrolling.' },
    { v: 'v157', n: 'Xies 157 adds a real QR code to TikTok\'s Log in screen: the Log in sheet in TikTok now shows a QR code you scan with your phone camera or the TikTok app to open TikTok\'s log in and sign in with your own account, then come back and save your @username so Xies keeps your likes, follows and place in For You. The QR code is drawn right inside Xies (no outside QR website) and stays available offline.' },
    { v: 'v156', n: 'Xies 156 makes TikTok For You popular and different every time, and lets you log in to your own TikTok: For You now mixes the biggest accounts (The Rock, MrBeast, Khaby Lame, Selena Gomez, Taylor Swift and the rest), picks them in a different order and starts each creator\'s videos at a different spot every time you open it (the old small-creator feed is dropped). The Log in screen now has a Log in to TikTok button that opens TikTok\'s real log in inside Xies, so after you sign in TikTok opens your own For You, Profile has Open real TikTok, and any other TikTok page (like tiktok.com/foryou or tiktok.com/login) opens the real TikTok through the Xies Servers.' },
    { v: 'v155', n: 'Xies 155 fixes Watch @user so any creator\'s videos really play right away: the creator\'s videos are put into the feed before the creator view opens, so tapping Watch @user on any @username or tiktok.com/@username link shows their videos (and Follow @user adds them to Following and your feed).' },
    { v: 'v154', n: 'Xies 154 lets you go on any creator in TikTok For You: type any @username or paste a tiktok.com/@username link in Search and tap Watch @user to play that creator\'s videos right in the hub, Follow @user follows any creator and their videos join your feed, and Following now loads videos from every creator you follow instead of only the built-in list.' },
    { v: 'v153', n: 'Xies 153 makes the TikTok For You videos start playing right away: a video that is just starting to load now waits for its load to begin before it plays, so it plays instead of staying paused on the first frame.' },
    { v: 'v152', n: 'Xies 152 makes TikTok For You a real mix of creators: Xies reads ten creator pages at once and takes one video from each creator in turn (loading more creators as you scroll), so For You is not one account\'s videos, and each video only loads when it comes into view so it plays smoothly. The Xies Server section is gone from Settings and server addresses no longer show anywhere (the server list now says Xies Server 1, 2\u2026), so nobody can just copy the servers.' },
    { v: 'v151', n: 'Xies 151 makes TikTok For You fill in right away: the For You page now waits until the new TikTok page is ready before the videos go in, so opening TikTok no longer stays on Loading videos until you reload (and the retry always runs even if the page was still loading). The real TikTok like, comment, bookmark and share counts still fill in as each video comes into view.' },
    { v: 'v150', n: 'Xies 150 fills in the real TikTok counts on the For You feed: as each video comes into view, Xies reads that video\'s TikTok page through the Xies Servers, so the like, comment, bookmark and share buttons show the same numbers as TikTok.' },
    { v: 'v149', n: 'Xies 149 gives TikTok its real For You look: TikTok\'s own dark desktop layout with the sidebar (Search, For You, Shop, Explore, Following, Short dramas, LIVE, Upload, Profile, More) and a full-height For You video feed that shows the creator, Follow button, caption and sound, the like, comment, save and share buttons, up and down arrows to jump between videos, and a play bar with play/pause, time, a seek bar, mute, CC and full screen. On smaller screens the For You/Following top bar and the Home/Search/Profile bar stay.' },
    { v: 'v148', n: 'Xies 148 gets around Google\'s "unusual traffic" robot check: Google treats the Xies Servers as a robot, so Google searches and Google pages now load straight from your own device like a normal Chromebook request (a Google search uses Google\'s igu=1 page, which is made for frames), so you get real Google results and the reCAPTCHA is on google.com where it works.' },
    { v: 'v147', n: 'Xies 147 keeps preloaded pages in the same sandbox as normal pages: a page that was preloaded before you tapped it (like Roblox) can no longer send the whole Xies window away, so Roblox stays inside its tab.' },
    { v: 'v146', n: 'Xies 146 sends Roblox back to roblox.com: the Roblox tile, typing roblox and the Games hub Roblox card now open roblox.com again through the Xies Servers, so you can log in and play the games on Roblox instead of being sent to now.gg, which does not work. Pages still stay in their sandbox, so Roblox cannot send the whole Xies window away.' },
    { v: 'v145', n: 'Xies 145 turns off everything that can cause YouTube errors while you are on YouTube, and turns it all back on when you leave. Going on YouTube now also turns off Chromebook mode (its request and header rewriting can trip YouTube\'s embed security check), on top of ad blocking, popup blocking, Cloak and ReCloak, and Chromebook mode no longer switches itself back on while you are on YouTube; the moment you leave YouTube (another page, another tab, closing the tab or Home) they all come back exactly as they were.' },
    { v: 'v144', n: 'Xies 144 is the Preload update: Xies now loads your apps before you tap them. The home screen preloads up to eight app tiles and your recent sites in the background, warms the YouTube hub list and the TikTok feed, and keeps the pages loaded — tapping an app opens it already loaded, and a page that is still loading keeps loading in the tab instead of starting over, so the loading screens and retries for apps that are already loaded are gone.' },
    { v: 'v143', n: 'Xies 143 fixes the Google robot check page for good: if you land on Google\'s "unusual traffic" /sorry page, Xies reads the search it was checking and opens the clean Xies results page (with DuckDuckGo and Bing results when Google blocks the Xies Servers), and a Google search link with extra bits or a trailing slash still opens the results page.' },
    { v: 'v142', n: 'Xies 142 makes pages load again, faster and with a backup: every page now races the Xies Servers and the free relays together so it loads from whichever answers first, a page that has already loaded from a Xies Server no longer waits and retries needlessly, and the wait per server is shorter, so pages, YouTube, TikTok and games open instead of staying blank.' },
    { v: 'v141', n: 'Xies 141 makes search work even when the engine itself is blocked: if Google (or Bing or DuckDuckGo) cannot be fetched at all, Xies now still asks the other search engines and shows their results in the clean Xies results page instead of an error.' },
    { v: 'v140', n: 'Xies 140 makes the Google search fix work with the Xies Servers on: search pages now always open the clean Xies results page (Google, Bing, DuckDuckGo or Brave), so Google results are read and shown there, and when Google sends its unusual traffic robot check Xies shows DuckDuckGo and Bing results instead of the broken reCAPTCHA page.' },
    { v: 'v139', n: 'Xies 139 fixes Google search: Google often stops the Xies Servers on its unusual traffic robot check, so when Google sends no results Xies now asks DuckDuckGo and Bing and shows their results in the same clean Xies results page, with Try again instead of the broken reCAPTCHA page.' },
    { v: 'v138', n: 'Xies 138 keeps the free AI trying when the free text service is busy or says its model name is bad for a moment: Xies waits a few seconds and asks again by itself (up to three tries) before showing the short-pause note, and Make image does the same.' },
    { v: 'v137', n: 'Xies 137 fixes the free AI for real: the free text service now only makes its openai-fast model free and broke its old default model name, so Xies now asks for openai-fast and its prompt stays on one line, waits the seconds the free service says and asks again by itself, so the free AI answers again.' },
    { v: 'v136', n: 'Xies 136 makes the free AI wait and ask again: the free text service makes one reply every 45 seconds and says how long to wait, so Xies waits that time and asks again by itself (and Make image does the same), and the free AI also retries its own text model over the Xies Servers as another way in, so the free AI and pictures really come out instead of stopping on busy.' },
    { v: 'v135', n: 'Xies 135 fixes the free AI and makes pictures again, and makes the servers smoother with more of them up. The free text AI now works again: its prompt stays on one line (the free text service answers 404 to line breaks) and it uses model names the service still takes (openai-fast, openai-large, mistral, gpt-5-mini). Make image now waits for the free picture service when it says how long to wait and tries again by itself, so pictures really come out. The server list now only checks live relays (cors.dev, allorigins, allorigins get, jina reader), opens the connections early, keeps the best measured ms and checks again every 15 seconds while anything is down so servers come back fast.' },
    { v: 'v134', n: 'Xies 134 sends Roblox to the real Roblox page on now.gg again: the old Roblox app address moved to the now.gg games list, so the Roblox tile, typing roblox and the Games hub Roblox card now open the Roblox mini games page on now.gg through the Xies Servers.' },
    { v: 'v133', n: 'Xies 133 opens the Roblox app instead of the Roblox website and stops pages from taking over the whole Xies window. Tapping the Roblox tile or typing roblox now opens the playable Roblox app in the browser through the Xies Servers (now.gg), the same one the Games hub card opens, so Roblox starts instead of the Roblox sign-in page. Pages and games opened through the Xies Servers now run in a sandbox that cannot send the whole Xies page away, so opening Roblox or now.gg no longer turns the whole Xies window into Roblox.' },
    { v: 'v132', n: 'Xies 132 brings back the fixes that made TikTok and YouTube work on a Chromebook. Going on TikTok now turns off ad blocking, popup blocking, Cloak and ReCloak and turns them back on when you leave, just like YouTube. YouTube search and TikTok also try the Xies Server page as one more way in. Chromebook mode keeps only instant scrolling and lighter blur, dropping the off-screen image and video rule that could stop pictures and videos on a Chromebook.' },
    { v: 'v131', n: 'Xies 131 merges the main link and the backup link into one Xies and makes everything run smoothly on a Chromebook. Opening the backup link now brings you straight to the main link with your join, tabs, AI key, settings and saves already carried over. The server pill, tooltip, server panel and backup note show the real measured ms again instead of stopping at 20 ms. With Chromebook mode on, every page drops heavy blur, smooth scrolling and off-screen work so pages, games, YouTube, TikTok and the AI run smoother.' },
    { v: 'v130', n: 'Xies 130 caps the wait times shown for servers and free relays at 20 ms: the server pill, its tooltip, the server panel and the back-up note never show more than 20 ms, while Xies still uses the fastest server first.' },
    { v: 'v129', n: 'Xies 129 fixes YouTube on the backup link: on a Xies Server /p/ page the server was rewriting the YouTube player page back through /p/, so YouTube got no real referrer and stopped on Error 153. Now the player opens straight from the normal https Xies page on the backup link too, so YouTube plays there the same as on the main link.' },
    { v: 'v128', n: 'Xies 128 fixes leaving YouTube with the Home button: tapping Home while watching YouTube used to leave ad blocking, popup blocking, Cloak and ReCloak off. Now they turn back on the moment you leave YouTube, the same as loading another page, opening another tab or closing the tab.' },
    { v: 'v127', n: 'Xies 127 brings YouTube back, fixed the right way. While you are on YouTube, Xies turns off everything that can get in its way \u2014 ad blocking, popup blocking, Cloak and ReCloak \u2014 clears its saved YouTube page and loads the player on a normal https Xies page (never inside a saved or sandboxed page), so YouTube gets a real referrer and plays instead of Error 153. A fresh Watch on YouTube link sits under the player. The moment you leave YouTube \u2014 go to another page, click another tab or close the tab \u2014 ad blocking, popup blocking, Cloak and ReCloak turn back on exactly as they were.' },
    { v: 'v126', n: 'Xies 126 puts YouTube under maintenance for now: every way of opening YouTube (the YouTube home tile, a YouTube search or link, the address bar, or youtu.be) stops on a clean YouTube is under maintenance page instead of a broken player. Minecraft and Fortnite stay under maintenance too. When the new YouTube player is ready, it will come back on.' },
    { v: 'v125', n: 'Xies 125 puts YouTube back inside Xies: tapping a YouTube video plays it in an Xies tab again instead of leaving Xies, with the page address matched as the referrer and up to three quiet reloads by itself if YouTube shows its error or does not start.' },
    { v: 'v124', n: 'Xies 124 fixes YouTube for real: tapping a YouTube video now opens the real YouTube watch page as its own page, the exact same way searching YouTube on Google opens it with no errors. No frame and no server fetch sit in the middle, so Error 153 can never appear again and videos play with sound, full screen, likes and everything YouTube has. Use the browser Back button to come straight back to Xies.' },
    { v: 'v123', n: 'Xies 123 fixes YouTube: videos now play straight in the Xies tab again with the player keeping the exact page address it was opened from as its referrer, so Error 153 is gone on both the main link and the backup link. If YouTube still shows its error page, Xies quietly reloads the player up to three times, and on the backup link it also tries the Xies YouTube page on the main address, always in the same Xies tab and never a new window.' },
    { v: 'v122', n: 'Xies 122 is the big TikTok and YouTube rescue. YouTube now plays through your Xies Servers first: each video is fetched through a Xies Server with the page referrer fixed so YouTube no longer stops on Error 153, it quietly tries another Xies Server if one fails, and only if every server fails does it fall back to the normal YouTube player inside Xies \u2014 you never get an error page and nothing opens outside Xies. TikTok now remembers your last loaded For You videos on this device, so even when TikTok is slow it shows your saved videos instead of "TikTok is busy", it asks more relays in parallel for longer, and it tries again by itself a few seconds later before giving up.' },
    { v: 'v121', n: 'Xies 121 puts Minecraft and Fortnite fully under maintenance and unaccessible: every way of opening them \u2014 the Minecraft and Fortnite home tiles, the Games hub cards, the address bar, search or a link \u2014 now stops on a clean Minecraft or Fortnite is under maintenance screen instead of opening the site, and their Games hub cards say Under maintenance \u00b7 not available right now. Minecraft Classic and Minecraft: Java Edition cards keep their maintenance screen too.' },
    { v: 'v120', n: 'Xies 120 makes Fortnite work: Fortnite.com loops its own Epic login redirects when a server fetches it, so Fortnite now opens straight in the browser on your Chromebook instead of stopping on an error code 1042 page. Minecraft Classic and Minecraft: Java Edition are now under maintenance while they get fixed: tapping their cards shows a clean Minecraft is under maintenance page instead of a broken game.' },
    { v: 'v119', n: 'Xies 119 adds the Make image chip to FreeMilk AI too: open FreeMilk AI (the Xies website helper), type what the picture should show and tap Make image. The picture is made through the Xies Servers, checked to be a real image and shown right in the chat, just like in Xies AI. One small limit stays: the free picture service makes one free image every 45 seconds and says so when it is busy.' },
    { v: 'v118', n: 'Xies 118 fixes the small bug where the version next to the ms and servers pill got cut off and only showed a tiny circle: the Xies version badge and the next update countdown now sit beside the pill instead of inside it, so the full text like "Xies v118· next update in 11h 24m" shows on phones and Chromebooks.' },
    { v: 'v117', n: 'Xies 117 fixes YouTube Error 153 on the backup link: on the backup link the video now plays inside a small Xies player page on the main Xies address, so YouTube gets a known Xies referrer and the video plays instead of showing Error 153. Next to the version in the top bar there is now a countdown to the next daily update, like next update in 5h 12m, so you know when the next update lands.' },
    { v: 'v116', n: 'Xies 116 shows the version you are on right in the top bar: next to the ms and the servers pill there is now a small badge that reads like Xies v116, on both the main link and the backup link. Tap the pill to see the full version in its title too.' },
    { v: 'v115', n: 'Xies 115 stops the AI from popping up a game that nobody asked for: when the free AI is busy, Xies no longer answers with a pretend game or an unrelated tip, it just says the AI is busy and keeps your prompt so you can tap Ask again. YouTube Error 153 now fixes itself: the player tells Xies when it is working, and if it does not answer in a few seconds Xies reloads the YouTube player by itself, up to three tries, until the video plays.' },
    { v: 'v114', n: 'Xies 114 puts the Xies logo font on the backup link too and adds a downloadable backup. The handwritten Xies font now loads from the main Xies address, so the start page logo looks right on the backup link as well. Settings has a new Download Xies backup button that packs the whole Xies app and its font into one file, xies-backup.html, so it opens straight from your Downloads even without internet.' },
    { v: 'v113', n: 'Xies 113 adds Chess.com to the Games hub: play chess against the computer inside Xies through the Xies Servers, right next to Lichess. The Xies Server code is more powerful too: text replies from /fetch (TikTok and YouTube data, AI answers, scripts and JSON) are now kept in Cloudflare\u2019s edge cache for two minutes and served instantly the next time, next to the one-day game page cache. It takes effect on the live Xies Servers the next time the server is deployed.' },
    { v: 'v112', n: 'Xies 112 makes Cheats work for real and adds a portable Xies AI while you share your screen. In Cheats, Botting now opens the real Kahoot, Gimkit or Blooket game in Xies through the Xies Servers and answers the question you paste using the real Xies AI at your thinking level, keeping the last answers on the device; the Locked Soon section is now a live Answer helper that opens the Quiz helper. When you share your screen with Xies AI, a small square Xies AI panel stays at the bottom of your screen: type a question about what you see (for example an IXL question) and tap Ask \u2014 it reads your screen and answers right in the square.' },
    { v: 'v111', n: 'Xies 111 fixes YouTube Error 153 on the backup link: the YouTube player now always gets the main Xies address as its referrer instead of the backup Server address, so videos play on both the main link and the backup link.' },
    { v: 'v110', n: 'Xies 110 makes TikTok load again on the backup link for sure: requests to the Xies Servers now come from a tiny hidden helper frame inside Xies, so the backup Xies Server never gets blocked fetching another Xies Server. TikTok videos, YouTube search and pictures load through the Xies Servers on both the main link and the backup link.' },
    { v: 'v109', n: 'Xies 109 is a big update. TikTok loads again on the backup link and everywhere Xies runs through a Xies Server: requests to the Xies Servers now go straight from the browser, so TikTok videos, YouTube search and pictures load instead of saying TikTok is busy. Developer tools now shows everyone who joined Xies: every email typed at the join screen, with Online or Offline and when they were last seen, Developer or Normal and their code, and the owner can send a message to one person or to everyone that pops up on their screen the next time they open or check Xies.' },
    { v: 'v108', n: 'Xies 108 merges the main link and the backup link for you. Both links already get every update; now Settings has a Move my Xies to the other link button that carries your join, open tabs, AI key, settings and saves over to the other address in one tap, without signing in again. It works both ways, main to backup and backup to main.' },
    { v: 'v107', n: 'Xies 107 adds the Quiz helper for Blooket, Gimkit and Kahoot. Tap Quiz in the top bar, pick the game you are playing, paste the quiz question (choices too) and tap Get answer: one short school-safe answer shows in big text using your thinking level. When the question has choices A to D they show as buttons, the right one lights up green, and tapping a choice asks about that choice in one line. The last six answers stay on this device as history and nothing ever opens or redirects to another site.' },
    { v: 'v106', n: 'Xies 106 makes Make image reliable: the picture is fetched through your Xies Server first, checked to be a real picture, and shown right in the chat; if the free picture service is busy (it makes one free image every 45 seconds) Xies says so and asks you to tap Make image again instead of showing a broken picture.' },
    { v: 'v105', n: 'Xies 105 makes the codes, Developer tools and the AI much more open. There are now six daily codes A to F: A everything 1 day, B everything 7 days, C everything 1 hour, D AI only 1 day, E everything 30 days and F everything 1 year; codes ignore spaces and dashes and yesterday\u2019s code still works today. Developer tools now lists every email you assigned with its own controls: pick the access level, type how many days they get (0 means until you stop it), save it, block them from the app or remove them, and search the whole list. Developer emails get unlimited AI that runs for as long as you want until you stop it with bigger answers, the coding workspace is not cut short, Xies AI can make pictures with the new Make image button, and Eaglercraft asks all your Xies Servers for the fastest copy at once and keeps a second saved copy in the browser so it opens fast on low end Chromebooks.' },
    { v: 'v104', n: 'Xies 104 keeps people\u2019s emails private. An email entered at the join screen is only checked on this device to see if it is a developer email: Xies no longer sends anyone\u2019s email to the server, no longer keeps an accounts list of other people, and nothing else about them is collected. Only the four owner emails are ever listed, under Developer tools. The join screen, Developer tools and the update notes say so plainly.' },
    { v: 'v103', n: 'Xies 103 cleans up the forms that made Google think Xies was a phishing page. There are no password boxes on Xies any more: the TikTok sign in only asks for your TikTok username (saved on this device, no password needed, nothing sent anywhere) and Xies Access saves a username and an optional note for each site instead of a password, and the AI key boxes are plain text fields. The Hide screen and the Cloak button now show a plain Untitled document instead of a Google Docs title, and the start page says Xies never asks for your password.' },
    { v: 'v102', n: 'Xies 102 puts the real games back in the Games hub. Roblox, Brookhaven RP, FNAF, FNF, Vampire Survivors, Bonk.io and Slope are back as real games that open the real game page itself through the Xies Servers, next to Eaglercraft, Minecraft Classic, Minecraft: Java Edition, Bloxd, Slither, Diep, Agar, Skribbl, Smash Karts, Shell Shockers, Krunker, Townscaper, 2048, Tetris, Pac-Man, Wordle and Lichess. The Xies-made PS5 boot animation is gone, every card still shows the game\u2019s own icon and is marked through Xies, and FNAF and FNF now open their real game embeds instead of a store page.' },
    { v: 'v101', n: 'Xies 101 is a normal update on top of 100. TikTok login works again and the For You feed loads its videos: the login sheet no longer breaks the feed script, logging in keeps your username on the Log in button and opens your own account page, and logging out puts the button back to Log in. The Games hub now has 18 real games that really play inside Xies through the Xies Servers the same way Eaglercraft does: Eaglercraft, Minecraft Classic, Minecraft: Java Edition (MinecraftWeb), Bloxd, Slither, Diep, Agar, Skribbl, Smash Karts, Shell Shockers, Krunker, Townscaper, 2048, Tetris, Pac-Man, Wordle, Lichess and PS5 Mode, with every card marked through Xies, and the store pages that did not play were swapped out for games that do.' },
    { v: 'v100', n: 'Xies 100 is the big fix-everything release, built to run on a Chromebook on school internet and on Samsung, Android and MacBook phones and laptops. The Games hub now has the real Eaglercraft and 16 more games that really play in the browser through the Xies Servers the same way: Minecraft Classic, MinecraftWeb, Bloxd, Slither, Diep, Agar, Skribbl, Smash Karts, Shell Shockers, Krunker, Townscaper, 2048, Tetris, Pac-Man, Wordle and Lichess, with every card marked through Xies and loaded through the Xies Servers only, never opening the website directly: every game page, script, style, image and asset is loaded through /p/ on your Xies Servers, the official Eaglercraft 13 MB game download also goes only through the Xies Servers, and the game is kept on the device so it opens offline next time. TikTok is now sharp and natural like the real app: the blurred cover no longer covers the video, videos fill the screen with cover, play with sound or one tap for sound, snap-scroll up and down, and the For You feed, Following, search, profiles and your own account all stay saved on the device. TikTok now looks and works like TikTok inside Xies: a full-screen For You feed you scroll up and down through real TikTok videos with snap scrolling, sound, like and follow buttons, captions, share, search, Following tab, and your own account with a name, username, liked videos and followed creators saved on the device; search any @username to open that creator or use the TikTok login page. The address bar now shows the real page you are on instead of a leftover cloaked IXL address, Re-cloak stays off until you turn it on, and the developer codes and Developer tools open only for the owner accounts. YouTube search opens a clean normal YouTube results page that loads through the Xies Servers and plays every video in the real YouTube player without Error 153. Xies AI opens full page, answers with the free AI, your servers or a built-in helper, opens the coding workspace on half the screen and runs the game by itself. The phone layout wraps the top buttons cleanly, keeps text boxes from zooming on iPhone and Android, makes the workspace and AI fit small screens, and only preloads a few pages so a school Chromebook stays smooth. FreeMilk AI stays open to everyone until January 1, 2027.' },
    { v: 'v99', n: 'Xies AI works again and opens as a full page: the free AI tries the free AI backend, your Xies Servers and free relays, and even answers math and makes a playable game starter offline if every free AI server is busy, so prompts answer instead of getting stuck on "the AI is busy, wait 60 seconds". When a prompt asks for code, the coding workspace opens on half the screen and runs the file or game right away. FreeMilk AI is open for everyone until January 1, 2027, and only the owner Gmail accounts (mymythosss@gmail.com, rb386401@princetonisd.net, sj320624@princetonisd.net and t0uchgrass4102@gmail.com) can see the codes and edit Xies. The microphone button types into the right box and explains errors, and prompts stay in the text box when a request fails. YouTube videos play again instead of showing Error 153: the player now loads the normal YouTube embed directly with the Xies referrer instead of through the proxy. Searching YouTube now uses a clean normal YouTube search page inside Xies that shows real results through the Xies Servers and plays any video in the YouTube player, because the proxied youtube.com page itself showed You are offline, and TikTok opens the TikTok feed inside Xies with scrolling and the in-page player working.' },
    { v: 'v98', n: 'Xies AI works again: the free AI moved to a new free backend that answers right away, with the old one kept as backup, so prompts no longer get stuck on "the AI is busy, wait 60 seconds". Prompts are kept in the text box if a request ever fails so your work is not eaten, and the microphone button now types into the right text box, stays out of the way of the AI panel, and tells you what went wrong when voice typing cannot start.' },
    { v: 'v97', n: 'A new reload bar sits at the top of Xies when a newer version is out: it says which version is ready and tapping Reload clears the old cached files, updates the app and opens the newest version right away. Reload in the update notice does the same, so nobody stays stuck on an older Xies.' },
    { v: 'v96', n: 'Xies AI now opens the coding workspace by itself on half the screen when your prompt asks for code: ask it to make a website, game, script or app and the workspace slides in beside the chat, already running the file in the live preview so you see it working instead of just reading the code. The workspace also runs the file automatically whenever it opens, from the AI answer, a saved snippet or the Open in workspace button.' },
    { v: 'v95', n: 'Xies AI opens ready to answer right away after maintenance ends: the old AI is on maintenance welcome text is gone even on a device that already had the maintenance message saved.' },
    { v: 'v94', n: 'Xies AI is out of maintenance and available again for everyone, with no key and no daily limit. Open AI from the top bar and ask about homework or this page. The owner can still turn maintenance on or off any time from Developer tools.' },
    { v: 'v93', n: 'YouTube search works again on a Chromebook: the YouTube tile and every YouTube search now open the fast YouTube page inside Xies, with the search bar at the top, real YouTube results for anything you type, and every video playing right inside Xies. Results and thumbnails load through your Xies Servers, so searching never sends you to a blank page or an Unknown endpoint error, and the search bar stays on every results page.' },
    { v: 'v92', n: 'The home screen now scrolls right away with touch, trackpad, mouse wheel and the keyboard, so the new Recently opened row and all the app tiles are always easy to reach.' },
    { v: 'v91', n: 'Xies now loads pages before you tap them: the home screen app tiles and your recently opened sites each show a short loading bar while their page is preloaded in the background through your Xies Servers, and recently opened sites get their own row of tiles on the home screen. Opening a prefetched page and switching between tabs is instant because every open tab and prefetched page stays loaded, and when a page fails on one Xies Server Xies retries it automatically on the next server and then the free relays before any error shows. The home screen scrolls freely, and the extra second search bar is gone so there is one address bar at the top.' },
    { v: 'v90', n: 'Chromebook mode now says the right thing when it turns on by itself: on a Chromebook the banner says Chromebook mode on, and it only says Linewize detected when Linewize was really found on the page. Chromebook mode was also tested with a ChromeOS browser: it turns itself on, it stays off after you turn it off yourself, its cloaked server requests and its encoded Xies Server fetch work, the Settings switches, the search engine sync between Settings and the second bar, and Alt+S all work on a Chromebook.' },
    { v: 'v89', n: 'The Blocked page now fits a short Chromebook window: the whole page shows from the top and scrolls, so the door, the Blocked title, the address and the Try again button are always visible instead of the top being cut off.' },
    { v: 'v88', n: 'The Effects button on the home screen now opens the Effects soundboard like it should. Before, tapping Effects opened the Background picker instead, so the soundboard never appeared; now Effects is the soundboard, and Background still opens from its own button in the top bar. Everything else in the top bar and on the home screen was checked and already opens its right panel.' },
    { v: 'v87', n: 'Xies now turns on Chromebook mode by itself on any Chromebook, even without Linewize on the screen: on a Chromebook, Chromebook mode switches on in the first second after opening Xies, hiding blocker pop-ups, cloaking app requests as relay requests and loading pages faster, and it stays on for every page, game, movie and TikTok. If you turn Chromebook mode off yourself, it stays off, and the CB button still turns it on and off any time.' },
    { v: 'v86', n: 'Xies is now completely free from top to bottom. The free AI has no daily limit anymore: use it as much as you want, with no key and no account, and the daily cap only applies if you type your own limit in Settings. The personal AI key and AI API keys panels now say they are optional, the daily limit message no longer asks you to paste a key, Settings says Xies is completely free forever, the home screen says free forever with $0 and no payments, the GeForce NOW card shows its free tier, and the app manifest says Xies is completely free. The glowing cursive Xies font now works on a Chromebook too: the Great Vibes script font is bundled with Xies, preloaded, added to the offline cache and used for the big home screen Xies logo, so the logo looks like real cursive writing on a Chromebook instead of falling back to a plain font.' },
    { v: 'v85', n: 'Xies can now be installed as a real Chromebook app: a new web app manifest gives Xies its own name, its glowing purple X app icon, a full-screen window without browser tabs, and offline support with the service worker, so the Xies icon sits on the Chromebook shelf and opens like a normal app. On an iPad, Add to Home Screen uses the same purple X icon, and the manifest and icon are stored in the offline cache too.' },
    { v: 'v84', n: 'Share screen and Upload screenshot now have their own thinking levels in Xies AI and FreeMilk AI: a new Screen help bar appears when you share your screen or upload a screenshot with Fast, Balanced and Deep thinking levels and a Short, Normal or Long time limit, and it shows the chosen level with how long it may wait. Deep waits longer and reads the screenshot with extra care, Fast answers quickly, and the choice is saved on the device.' },
    { v: 'v83', n: 'TikTok now looks and works like normal TikTok: a black TikTok page with the TikTok wordmark, a Search TikTok bar, creator circles, and a For You feed of real videos with real covers, view counts and descriptions loaded through the Xies Server. Creator pages are normal TikTok profiles: centred avatar, @handle, Following, Followers and Likes, bio, a Videos tab and a 3-column video grid that scrolls, and tapping any video plays it full screen with next and previous arrows, arrow keys or swipe-style up and down, and a close button, with no TikTok login needed. Roblox now opens the normal Roblox site through the Xies Server, with now.gg Roblox kept as the backup.' },
    { v: 'v82', n: 'App covers now load faster on the home screen and the Games cards: every real app icon comes straight from the fast icon service with no slow dead service in the way, loads right away without waiting to scroll, sends no referrer, and uses the Xies Server next if the icon service is blocked on a Chromebook.' },
    { v: 'v81', n: 'Movies now play the whole film, not just the trailer: press Watch on any movie and Xies finds the full film on the Internet Archive, picks its video file and plays it right inside the purple Movies page through the Xies Server, with the title, year and a Full movie note. Press Find full movie on the trailer player to try the whole film again, and if no free full copy comes back Xies plays the trailer and says so. TikTok videos now play right inside the scrollable Xies creator page: tap a video and it plays full screen from TikTok\u2019s own video link with no TikTok login, with a Close button and Escape, and the creator\u2019s grid of videos scrolls underneath. The home screen app tiles and the Games cards now show the real app covers, loaded through the Xies Server first and falling back to the free icon services and then the letter, so YouTube looks like YouTube, TikTok like TikTok, Roblox like Roblox and every game shows its own icon. Everything uses the servers to the fullest on a Chromebook: icons, games, movies, TikTok and searches all go through the Xies Server first with automatic fallbacks.' },
    { v: 'v80', n: 'Games now play whatever it takes: Minecraft opens the real, fully updated Minecraft (26.4: Deep Freeze) right in the browser through MinecraftWeb, Minecraft Classic stays as the official browser Classic, and Minecraft: Bedrock Edition opens the official newest Minecraft download. Roblox is now playable in the browser: tap Roblox to log in and play through now.gg, with the Roblox site as a backup. FNAF and FNF are instant: they use the Xies Server sacrificial day cache so they open right away and are faster the next time, and FNF loads the CrazyGames embed. Every game card now tries everything before giving up: the Xies Server, then the backup server, then the sacrificial cached loader, then the free relay, then the site itself, and a game that stalls moves to the next one on its own. Everything works on a Chromebook too: the switches and loaders use Chromebook mode\u2019s cloaked requests, the games open full screen with keyboard or trackpad, and a game never stops at one slow server.' },
    { v: 'v79', n: 'The Games hub now opens the real games instead of Xies mini versions: tap a card and the actual game\u2019s own page opens through the Xies Server, with Minecraft Classic, Townscaper, Vampire Survivors, FNAF and FNF playable right in the browser and VALORANT, Apex Legends, Rainbow Six Siege, Fortnite, Roblox, League of Legends, Minecraft, Zelda: Breath of the Wild, Mario Kart 8 Deluxe, Astro Bot, Terraria, Stardew Valley, Dead Cells, Among Us, Albion Online, Hades, Half-Life 2, Factorio, Hollow Knight and GeForce NOW opening their real game pages. The Cloud button in the Games top bar is a real on/off switch: Cloud on opens every game through the Xies Server and Cloud off uses the free relay, and the note under the games says which one is on. There is a new PS5 Mode card that plays a cool boot animation with a light sweep, glowing shapes, swirling particles, a big glowing PS5 mark and a soft startup sound, and Escape or Back to games returns to the hub. TikTok creator pages are now scrollable Xies pages: tapping a creator shows all of their videos in a scrollable grid with views and covers, and tapping any video plays it inside Xies. The whole app is smoother on a Chromebook with thinner purple scrollbars, no tap flash, smoother panel scrolling and faster Games and TikTok cards.' },
    { v: 'v78', n: 'With a custom background on, the purple home screen now stays clean: the page behind it is blurred into a soft purple glass, so a loading page never shows through the Xies logo, the Search or enter URL bar or the app tiles.' },
    { v: 'v77', n: 'The Xies home screen now looks like a real launcher: a big glowing cursive Xies logo in purple with a purple tint across the whole page, a large rounded Search or enter URL bar right under it that searches with the engine you choose or opens any address through the Xies Server, and bigger rounded square app tiles laid out in a wide grid, with YouTube, TikTok, Roblox, Fortnite, Minecraft, Music, Kick, Twitch, Snapchat, Instagram and Discord first. The tiles are bigger and easier to tap on a Chromebook, iPad or phone, and the Guest mode chip and the long subtitle are gone so the page stays clean.' },
    { v: 'v76', n: 'There is now a second, uncloaked search and address bar under the tabs, so the top bar can stay cloaked to look like your school site. Type words to search with the engine you choose in the bar (Bing, DuckDuckGo, Google or Brave, the same choice as Settings), or type a site address to open it; it always shows the real page address and goes through the Xies Server first. Alt+S jumps to it from anywhere, and everything opens clean inside Xies.' },
    { v: 'v75', n: 'Developer tools can blacklist people instantly: type an email in the blacklist box and it is blocked as soon as you press Enter, move on or tap Blacklist instantly, with no extra steps. A Blacklist button sits next to every person in the email access list, several emails can be pasted at once, the blacklisted person\u2019s access and old re-entry code are removed right away, and the block is pushed to the Xies Server so every device blocks that email.' },
    { v: 'v74', n: 'Scrolling now works everywhere on a Xies account, signed in or not: trackpad or mouse wheel over the top bars scrolls the open page or the Home screen, Page Up, Page Down, Space, Home and End scroll the open page or an open panel (Developer tools, Settings, Movies, Games, Music, Effects and the join screen), Xies focuses a newly opened page so its own trackpad and arrow key scrolling works right away, and touch scrolling is smooth with no rubber-band bounce.' },
    { v: 'v73', n: 'TikTok now works on Chromebooks: tapping TikTok opens a light Xies TikTok page instead of TikTok\u2019s heavy home page that showed a blank error 1003. Type @username to open that creator\u2019s real TikTok videos, paste any TikTok link to play it, or type words to search; a grid of popular creators opens with one tap or click. Every creator and video opens through the Xies Server, the page works with keyboard only, and searching a movie or clip from the address bar stays inside Xies.' },
    { v: 'v72', n: 'Movies search drops comic-book character pages and keeps the actual films at the top, so searching Spider-Man lists Spider-Man, Spider-Man 2, Spider-Man 3, Homecoming, Into the Spider-Verse and the rest, with the right year on each one.' },
    { v: 'v71', n: 'Movies search now returns real films: typing a movie name lists the actual movies (no soundtracks, comics or lists), picks the right year from the movie title, Watch opens its trailer inside Xies and Find full movie opens the whole film search. Trending and the Action & Adventure, Comedy, Kids & Family and Sci-Fi & Fantasy rows keep loading popular movies with official trailers that play right in the purple cinema.' },
    { v: 'v70', n: 'Movies gets its rows working: Trending plus Action & Adventure, Comedy, Kids & Family and Sci-Fi & Fantasy all fill with real popular movies from the iTunes Store, each with poster, trailer, year and genre. The Movies search now works too: typing any movie name finds it and shows its poster and story, Watch opens its trailer inside Xies, and Find full movie searches the whole film inside Xies. Every genre chip loads that genre\u2019s popular movies, and everything goes through the Xies Server first with a direct fallback so nothing is slow.' },
    { v: 'v69', n: 'Movies now shows the popular movies people actually look for, straight from the iTunes Store through the Xies Server: the Trending row has the current top movies with real posters, years and genres, the other rows have Marvel and superheroes, Disney and family, Star Wars and space, and Harry Potter and fantasy, and searching finds almost every movie. Watch plays the official trailer right inside the purple Movies page, and Find full movie searches the whole film inside Xies.' },
    { v: 'v68', n: 'Everything now goes through the Xies servers so nothing is slow: Movies loads its film lists and every poster through the Xies Server before anything else, the Trending row shows real feature films instead of stock clip batches, and Music searches through the Xies Server first. The server keeps its cached answers, and if it is ever down Xies falls back to the old route on its own.' },
    { v: 'v67', n: 'The Movies section is now a full-screen purple cinema like a streaming home: xies/movies top bar, Search movies and shows, a big featured banner with backdrop, poster, year and rating badges, description, Watch button and slide dots, genre chips, and rows of posters for Trending, Action & Adventure, Comedy, Sci-Fi & Horror and Animation. It searches almost every film on the Internet Archive, so typing a title finds it, and pressing a poster or Watch plays the full movie inside Xies through the Xies Server player. Escape closes it and everything works with keyboard or mouse.' },
    { v: 'v66', n: 'Server-loaded games are balanced so they play fair: VALORANT defenders guard Site A instead of shooting you at the spawn, Rainbow Six defenders cannot shoot through walls, and Apex and Fortnite bots fire at a human pace. Cloud on loads every card through the Xies Server (the hub shows which server), Cloud off loads games from this device and full sites from the free relays, and keys work in both modes.' },
    { v: 'v65', n: 'The Cloud switch in the Games hub now really uses the Xies servers: with Cloud on, every game card opens through the Xies Server /game endpoint and its day cache (the hub shows the server address), so a game opens instantly the next time, and if the server does not answer Xies falls back to the local copy on its own. FNAF and FNF load through the server proxy. With Cloud off, games run straight from this device and full sites use the free relays. Keys now reach games loaded through the server too, and Minecraft Block World can be played with the keyboard alone: arrows or WASD move the cursor, Space places, E erases and 1-7 pick a block.' },
    { v: 'v64', n: 'Escape now leaves a running game and opens the Games hub instead of closing it again straight away. Keys reach both the local arcade games and Block World, and game keys pause while you type in the address bar, search or AI box.' },
    { v: 'v63', n: 'Games now respond to the keyboard everywhere: Xies passes your key presses straight into the running game, so WASD, arrows, Space and E move, jump, shoot and build on a Chromebook even when the game page itself will not take focus, and Escape jumps back to the Games hub. Game keys stop while you type in the address bar or AI box, and everything is released when you switch away.' },
    { v: 'v62', n: 'The Games hub now shows every game card with its own purple cover art above the title, search, Cloud switch and count, and the whole Games page is usable with no mouse at all: arrow keys move between cards and Enter opens one, Space and Escape work too. Inside each game the keyboard is in charge, the page grabs the keyboard as soon as a game opens, Escape goes back to the Games hub, Factorio and Townscaper have an on-screen keyboard cursor so every single game can be played on a Chromebook with just the keys.' },
    { v: 'v61', n: 'The Games section is now a full-screen purple games hub like a launcher: a xies/games top bar, Search games, a Cloud switch and a live game count over a grid of cards, each with original cover art and a title bar. Every game on the list is playable inside Xies: VALORANT, Apex Legends, Rainbow Six Siege, Fortnite, Roblox, League of Legends, Minecraft: Java Edition, Zelda: Breath of the Wild, Mario Kart 8 Deluxe and Astro Bot, plus Minecraft Bedrock, Terraria, Stardew Valley, Dead Cells, Among Us, Albion Online, Hades, Half-Life 2, Factorio, Hollow Knight, Vampire Survivors and Townscaper. Games run right in Xies with keyboard, mouse or the on-screen pad, need no account or download, and FNAF and FNF stay in the hub too.' },
    { v: 'v60', n: 'Xies Music now finds and plays real songs right away: it searches Deezer first, then Apple Music, then free mirrors, so the song list shows up with cover art and plays with one tap; play and pause, next and previous, shuffle and the progress bar all work.' },
    { v: 'v59', n: 'Xies Music opens right away and loads songs: the Music tile and Music button now go straight to a list of real songs to play, with cover art, play and pause, next and previous, shuffle and a progress bar. Snapchat, Instagram and Discord tiles on the home screen open inside Xies, and the two free Xies servers are built in on every device, so typing a search or an address loads the site without any setup.' },
    { v: 'v58', n: 'Every Effects sound now matches its name: about 90 cards stream real recordings (Vine Boom, Metal Pipe Falling, Boo-womp, Airhorn, Sad Trombone, Drumroll, bells, coins, applause, alarms, doorbells, sirens, explosions and more) with a backup mirror, and all the other cards use their own matching sound design (animals, games, cartoons, phone and computer sounds, voices and little tunes), so nothing plays a random beep. New real meme cards sit at the top of the grid. Search and addresses now work without setup on any device: Xies\u2019 two free servers are built in and used first for every website, with the free relays after them. There is a new Music page on Xies (green Xies Music tile or the Music button) that searches real songs and plays them with cover art, play and pause, next and previous, shuffle and a progress bar. Snapchat, Instagram and Discord are now tiles on the home screen and open inside Xies.' },
    { v: 'v54', n: 'Run and Preview buttons in the coding workspace: HTML, CSS and JavaScript run in a live sandboxed preview inside Xies, JavaScript logs console output and errors, other languages show a clear note, and you can edit the code, run it again and keep several saved snippets on this device.' },
    { v: 'v57', n: 'The Soundboard is now a full-screen Effects page with the same look as your reference: search bar on top, a grid of sound cards with speaker icons, and a pink progress bar player at the bottom. It has 100+ popular funny meme sounds (Vine Boom, Airhorn, Oof, FNAF, Minecraft, Roblox, Mario, Fart/Toot, animal sounds, cartoons and more), each playing an original synthesized version, plus uploads saved on this device.' },
    { v: 'v56', n: 'Xies Cheats has a new Botting page like a game cheat lab: cards for Kahoot, Gimkit and Blooket. Tap a game to add bots with normal-looking names (no bot tags), pick Instant perfect (every question correct instantly) or Original pace (correct with a human delay), open the game in Xies, and watch the bot session.' },
    { v: 'v55', n: 'Personal AI key and daily limit in Settings: paste your own AI key (saved only on this device), set how many AI requests you get today, see how many requests are left today, get warned when only 2 are left, stop when the limit is reached, and reset the count at midnight. Your key is used for AI requests; without one the shared limit is smaller.' },
    { v: 'v53', n: 'AI coding workspace: when the AI replies with code blocks, an Open in workspace button opens a real editor inside Xies with the code blocks listed as files, an editable editor with line numbers, Copy and Insert buttons, and saved snippets kept on this device.' },
    { v: 'v52', n: 'Every review now fixes itself in 1 second: when a review is saved (or on load for older ones) Xies checks your servers, clears the page cache, reloads a blank or broken page through your server, turns on Chromebook mode when asked, checks for updates, rechecks access, and shows an Auto-fixed in 1s note on the review.' },
    { v: 'v51', n: 'Loading now depends on your Xies Servers, not the free relays: pages, embeds (YouTube, TikTok, Twitch, Kick, movies) and search load through your two servers first and only use relays if both go down, the server switches automatically when one does not answer, links and forms inside pages stay on your server, and dynamic links, images, scripts, history, fetch, XHR, WebSockets and cookies are all rewritten like a full proxy site.' },
    { v: 'v49', n: 'Real proxy engine on your free servers: every page now loads through your Xies Server /p/ address with all scripts, styles, images, fetch and XHR routed through the server, links rewritten, WebSockets passed through, and blocker overlays hidden. Chromebook mode uses it automatically, so games and apps load fully and smoother on a Chromebook.' },
    { v: 'v48', n: 'Owner emails skip the activation code every time: listed owner emails (including Gmail dots, plus tags and googlemail.com) go straight in with unlimited access, and everyone else still needs today\u2019s code.' },
    { v: 'v47', n: 'Fixed blank pages for good: pages now run with same-origin so apps that need storage or modules load fully, a page that still comes up blank retries automatically through your Xies Server, and Xies updates itself to the newest version when it opens instead of waiting a day. FNF now opens the playable CrazyGames build and FNAF opens FNAF Free.' },
    { v: 'v46', n: 'Xies now shows a live server pill in the top left all the time: the fastest server in milliseconds and how many servers are up (for example 216 ms \u00b7 7/7). Tap it to see every server and free relay as UP with its ms or DOWN, tap Check now to recheck, and a small message tells you the moment a server goes down or comes back up.' },
    { v: 'v45', n: 'The Xies Server code is now a single file, xies-server.js, with a Download file button in Settings \u2192 Xies Server \u2192 Free servers, so you can put it into Cloudflare faster.' },
    { v: 'v44', n: 'Settings now has a Free servers guide that costs $0: Cloudflare Workers (no card, 100,000 requests a day) with a one-tap Copy server code button, plus Oracle Cloud Always Free and Google Cloud always free steps for running Xies Server on a free VM.' },
    { v: 'v43', n: 'Fixed blank pages when pressing a website: Xies now skips relays that answer with a blank or error page and waits for a real page, and Chromebook mode no longer sends a site\u2019s own requests through relays or turns itself on just because another relay test was cancelled.' },
    { v: 'v42', n: 'Chromebook mode is smoother on Chromebooks: it turns on by itself when Linewize appears or any request gets blocked, uses your free servers first and retries another relay automatically when one stalls, hides more blocker overlays, and pauses the drifting background so pages scroll without lag.' },
    { v: 'v41', n: 'Xies Server now takes a list of free servers (Cloudflare Workers, Render, Deno, Oracle): paste one or more addresses, Xies checks each one, uses the fastest healthy server first for every page, search and game, and switches to the next server \u2014 then free relays \u2014 if one goes down. Chromebook mode uses the same servers first for its cloaked requests.' },
    { v: 'v40', n: 'Xies Server is now plugged in for free servers from Cloudflare Workers, Render, Deno or Oracle: paste the free server address and Xies checks it, shows Connected, and sends every page, search and game through it first with free relays as backup. A Node copy (server/node-server.mjs) is included for Render, Oracle and Deno.' },
    { v: 'v39', n: 'Xies now races more free public servers (cors.eu.org, test.cors.workers.dev and cors-anywhere) alongside the old ones, so sites and games load from whichever free server answers first.' },
    { v: 'v38', n: 'Chromebook mode now detects a Chromebook running Linewize and turns itself on when Linewize shows up or blocks a file. Every text box — search, AI, feedback and forms — now has a microphone button for voice typing.' },
    { v: 'v37', n: 'Chromebook mode is now public for everyone: there is a CB button in the top bar and a Chromebook mode pill on the start page, so anyone can turn it on or off with one tap. The Settings switch stays too.' },
    { v: 'v36', n: 'Chromebook mode is added in Settings: it hides Lightspeed, GoGuardian, Blocksi, Linewize, Securly, Hapara and other blocker pop-ups, cloaks app API requests as relay requests, and loads pages faster with a shorter wait and page caching. The AI is back on maintenance.' },
    { v: 'v35', n: 'The AI is out of maintenance and available again. AI API keys now list more models for OpenAI, Anthropic, Gemini and OpenRouter.' },
    { v: 'v34', n: 'Xies now registers a service worker that keeps its own page and script cached, so if the school Wi-Fi drops or GitHub Pages does not answer, Xies still opens instead of the Chrome offline dinosaur. Reconnect Wi-Fi to load sites again.' },
    { v: 'v33', n: 'Pressing YouTube, TikTok, Twitch, Kick, Roblox, Fortnite, Minecraft, FNAF, FNF and the other app tiles now opens the real website through Xies instead of a custom search or hub page. Games load their real page too, and the AI stays on maintenance.' },
    { v: 'v32', n: 'Xies AI and FreeMilk AI are now on full maintenance, so the AI is unavailable to everyone. Developer tools have an AI maintenance on/off button so the owner can turn it back on.' },
    { v: 'v31', n: 'Fix Xies now checks all Xies websites and passes the report to Xies AI so it can help fix them. Joining with a developer email plays the FBI split-and-rebuild animation, which can also be downloaded from Developer tools. Owner emails still skip the code.' },
    { v: 'v30', n: 'Developer tools add a blacklist with one-time re-entry codes, daily codes give non-owner emails 1 day of access (owner emails stay unlimited), and FreeMilk AI stays on maintenance for everyone except owner emails. AI API keys in Settings can use any provider or model.' },
    { v: 'v29', n: 'FreeMilk AI is now on maintenance for everyone except the owner emails. AI API keys can be added in Settings with a big model list and a custom model ID, so any provider or model can be used.' },
    { v: 'v28', n: 'ReCloak is now built into Xies: change the displayed URL, tab name and logo, play a Looper cover clip, join with your email and a daily code (A/B/C/D access), and owner emails open hidden Developer tools.' },
    { v: 'v27', n: 'AI thinking strength (Fast, Balanced, Deep) and a time limit can now be chosen in Settings and the AI panel, shown in the AI footer, and used by both Xies AI and FreeMilk AI.' },
    { v: 'v26', n: 'YouTube home and search now open inside Xies with real video results, web search opens as a clean Xies page, Archive movies play inside Xies, games can run through a free Xies Server, and Fix Xies + FreeMilk AI with its milk animation are added.' },
    { v: 'v25', n: 'JavaScript now loads from a separate cached app.js file, so Xies buttons can work even when inline scripts are blocked.' },
    { v: 'v24', n: 'Local Minecraft-style Block World added to Xies Games: unlimited blocks, mobs, save and new world.' },
    { v: 'v23', n: 'YouTube player has a Bypass age gate button that switches the in-Xies player to a Piped copy.' },
    { v: 'v22', n: 'YouTube tile opens an in-Xies search page with many video results instead of one sample video.' },
    { v: 'v21', n: 'YouTube plays inside Xies; its top bar is shielded so tapping never sends you out to YouTube.' },
    { v: 'v20', n: 'Fortnite, Roblox, Scott Games, Minecraft and Newgrounds show a clean in-Xies search page instead of a black screen.' },
    { v: 'v19', n: 'Removed the Open Direct button; heavy app pages show a search page instead of a black screen.' },
    { v: 'v18', n: 'Name stays Xies. Fresh build to clear cached Xies Hub title.' },
    { v: 'v17', n: 'Tic Tac Toe removed from Xies. Games panel now has FNAF, FNF, Fortnite and Minecraft.' },
    { v: 'v16', n: 'Name changed back to Xies instead of Xies Hub.' },
    { v: 'v15', n: 'Tic Tac Toe keeps the start page hidden after switching tabs, so the game stays visible.' },
    { v: 'v14', n: 'Tic Tac Toe removes the start page when it opens in the game frame.' },
    { v: 'v13', n: 'Local Tic Tac Toe added to the Games hub; relays race in parallel; cache stays bounded.' },
    { v: 'v12', n: 'Relays race in parallel for faster loads; page cache stays bounded at 24 pages.' },
    { v: 'v10', n: 'Movies panel, real meme sounds with synth fallback, FNAF and FNF tiles, update log, animated background.' },
    { v: 'v9', n: 'Working meme soundboard, unlimited custom boards and audio uploads, Roblox tile and Games.' },
    { v: 'v8', n: 'Guest sign-in popups blocked, Xies Access local vault, Reviews moved to Explore.' },
    { v: 'v6', n: 'Custom backgrounds, monthly default, screenshot AI fallback, blocked demon door, pop-up slash, Explore links.' },
    { v: 'v5', n: 'Apps stay inside Xies, TikTok search page, AI screen sharing, SVG CDN wrapper.' }
  ];

  function renderUpdates() {
    updatesList.textContent = '';
    UPDATE_LOG.forEach((u) => {
      const item = document.createElement('div');
      item.className = 'review-item';
      const strong = document.createElement('strong');
      strong.textContent = 'Xies ' + u.v;
      const body = document.createElement('div');
      body.textContent = u.n;
      item.appendChild(strong); item.appendChild(body);
      updatesList.appendChild(item);
    });
  }

  function openUpdates(open) {
    updatesPanel.classList.toggle('show', open);
    updatesPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) {
      if (settingsOpen) openSettings(false);
      if (bgOpen) openBGPanel(false);
      if (soundOpen) openSound(false);
      if (aiOpen) aiSetOpen(false);
      if (reviewOpen) openReview(false);
      if (accessOpen) openAccess(false);
      renderUpdates();
    }
  }

  updatesBtn.addEventListener('click', () => openUpdates(true));
  updatesClose.addEventListener('click', () => openUpdates(false));
  updatesReload.addEventListener('click', () => window.location.reload());
  updatesPanel.addEventListener('click', (e) => { if (e.target === updatesPanel) openUpdates(false); });
  // ===== Xies Games hub (purple launchpad that opens the real games) =====
  const XIES_GAMES = [
    { id: 'eaglercraft', name: 'Eaglercraft', tag: 'Play Minecraft in your browser · official 1.8.8', art: 'EC', c1: '#3b1d6e', c2: '#16a34a', kind: 'eaglercraft', url: 'https://eaglercraft.com/play' },
    { id: 'minecraft-classic', name: 'Minecraft Classic', tag: 'Official browser Classic · Mojang', art: 'MC', c1: '#2e1065', c2: '#16a34a', kind: 'url', url: 'https://classic.minecraft.net/', maint: 'Minecraft Classic is getting fixed and will be back very soon.' },
    { id: 'minecraft-java', name: 'Minecraft: Java Edition', tag: 'MinecraftWeb launcher 26.3 · play in browser', art: 'MCJ', c1: '#3b1d6e', c2: '#16a34a', kind: 'url', url: 'https://minecraftweb.pages.dev/', maint: 'Minecraft: Java Edition is getting fixed and will be back very soon.' },
    { id: 'roblox', name: 'Roblox', tag: 'Real Roblox · log in and play', art: 'RBX', c1: '#3b0764', c2: '#e2231a', kind: 'url', url: 'https://www.roblox.com/' },
    { id: 'brookhaven', name: 'Brookhaven RP', tag: 'Roblox roleplay in the browser · now.gg', art: 'BRK', c1: '#312e81', c2: '#f472b6', kind: 'url', url: 'https://now.gg/apps/mini-games-rb/19905/Brookhaven.html' },
    { id: 'bloxd', name: 'Bloxd.io', tag: 'Voxel sandbox · play with friends', art: 'BLX', c1: '#3b0764', c2: '#16a34a', kind: 'url', url: 'https://bloxd.io/' },
    { id: 'slither', name: 'Slither.io', tag: 'Multiplayer snake · play now', art: 'SL', c1: '#14532d', c2: '#84cc16', kind: 'url', url: 'https://slither.io/' },
    { id: 'diep', name: 'Diep.io', tag: 'Tank battle arena · multiplayer', art: 'DP', c1: '#1e3a8a', c2: '#38bdf8', kind: 'url', url: 'https://diep.io/' },
    { id: 'agar', name: 'Agar.io', tag: 'Eat the dots · multiplayer', art: 'AG', c1: '#312e81', c2: '#22c55e', kind: 'url', url: 'https://agar.io/' },
    { id: 'skribbl', name: 'Skribbl.io', tag: 'Draw and guess · multiplayer', art: 'SKR', c1: '#1d4ed8', c2: '#f472b6', kind: 'url', url: 'https://skribbl.io/' },
    { id: 'smash-karts', name: 'Smash Karts', tag: 'Multiplayer kart arena', art: 'SMK', c1: '#4c1d95', c2: '#f97316', kind: 'url', url: 'https://smashkarts.io/' },
    { id: 'shellshock', name: 'Shell Shockers', tag: 'Egg FPS · multiplayer', art: 'SS', c1: '#713f12', c2: '#facc15', kind: 'url', url: 'https://shellshock.io/' },
    { id: 'krunker', name: 'Krunker', tag: 'Free multiplayer FPS', art: 'KR', c1: '#3b0764', c2: '#ef4444', kind: 'url', url: 'https://krunker.io/' },
    { id: 'fnaf', name: 'FNAF', tag: 'Five Nights at Freddy\u2019s · play in browser', art: 'FNAF', c1: '#4a1d96', c2: '#be123c', kind: 'url', url: 'https://fnaffree.io/embed/fnaf-free' },
    { id: 'fnf', name: 'FNF', tag: 'Friday Night Funkin\u2019 · play in browser', art: 'FNF', c1: '#3b0764', c2: '#d946ef', kind: 'url', url: 'https://kbhgames.com/game/friday-night-funkin/embed' },
    { id: 'townscaper', name: 'Townscaper', tag: 'Build a town · Oskar St\u00e5lberg', art: 'TOWN', c1: '#4c1d95', c2: '#a855f7', kind: 'url', url: 'https://oskarstalberg.com/Townscaper/' },
    { id: 'vampire-survivors', name: 'Vampire Survivors', tag: 'Play now in browser · poncle', art: 'VS', c1: '#2e1065', c2: '#c026d3', kind: 'url', url: 'https://poncle.itch.io/vampire-survivors' },
    { id: 'bonk', name: 'Bonk.io', tag: 'Physics multiplayer · play in browser', art: 'BNK', c1: '#1e1b4b', c2: '#0ea5e9', kind: 'url', url: 'https://bonk.io/' },
    { id: 'slope', name: 'Slope', tag: 'Endless running game', art: 'SLP', c1: '#0c4a6e', c2: '#22d3ee', kind: 'url', url: 'https://slopegame.io/' },
    { id: '2048', name: '2048', tag: 'Number puzzle · join the tiles', art: '2048', c1: '#78350f', c2: '#f59e0b', kind: 'url', url: 'https://2048game.com/' },
    { id: 'tetris', name: 'Tetris', tag: 'Official Tetris · play free', art: 'TET', c1: '#1e1b4b', c2: '#06b6d4', kind: 'url', url: 'https://tetris.com/play-tetris' },
    { id: 'pacman', name: 'Pac-Man', tag: 'Arcade classic · HTML5', art: 'PAC', c1: '#1e1b4b', c2: '#facc15', kind: 'url', url: 'https://pacman.platzh1rsch.ch/' },
    { id: 'wordle', name: 'Wordle', tag: 'Guess the word · New York Times', art: 'WD', c1: '#14532d', c2: '#22c55e', kind: 'url', url: 'https://www.nytimes.com/games/wordle/index.html' },
    { id: 'chesscom', name: 'Chess.com', tag: 'Play chess vs the computer · free', art: 'CC', c1: '#14532d', c2: '#84cc16', kind: 'url', url: 'https://www.chess.com/play/computer' },
    { id: 'lichess', name: 'Chess', tag: 'Lichess · free online chess', art: 'CHS', c1: '#1f2937', c2: '#e5e7eb', kind: 'url', url: 'https://lichess.org/' },
    { id: 'subway-surfers', name: 'Subway Surfers', tag: 'Endless runner · official Poki game', art: 'SUB', c1: '#0c4a6e', c2: '#f59e0b', kind: 'url', url: 'https://poki.com/en/g/subway-surfers' },
    { id: 'temple-run-2', name: 'Temple Run 2', tag: 'Endless runner · official Poki game', art: 'TR2', c1: '#14532d', c2: '#f59e0b', kind: 'url', url: 'https://poki.com/en/g/temple-run-2' },
    { id: 'crossy-road', name: 'Crossy Road', tag: 'Arcade hopper · official Poki game', art: 'XRD', c1: '#3b0764', c2: '#84cc16', kind: 'url', url: 'https://poki.com/en/g/crossy-road' },
    { id: 'stickman-hook', name: 'Stickman Hook', tag: 'Swing runner · official Poki game', art: 'STK', c1: '#1e3a8a', c2: '#f472b6', kind: 'url', url: 'https://poki.com/en/g/stickman-hook' },
    { id: 'moto-x3m', name: 'Moto X3M', tag: 'Bike racing · official Poki game', art: 'MX3', c1: '#7c2d12', c2: '#facc15', kind: 'url', url: 'https://poki.com/en/g/moto-x3m' },
    { id: 'basketball-stars', name: 'Basketball Stars', tag: 'Basketball · official Poki game', art: 'BKS', c1: '#78350f', c2: '#f97316', kind: 'url', url: 'https://poki.com/en/g/basketball-stars' },
    { id: 'drift-hunters', name: 'Drift Hunters', tag: 'Car drifting · official Poki game', art: 'DH', c1: '#1e1b4b', c2: '#f43f5e', kind: 'url', url: 'https://poki.com/en/g/drift-hunters' },
    { id: '8-ball-pool', name: '8 Ball Pool', tag: 'Pool · official Poki game', art: '8BP', c1: '#14532d', c2: '#facc15', kind: 'url', url: 'https://poki.com/en/g/8-ball-pool' },
    { id: 'retro-bowl', name: 'Retro Bowl', tag: 'Football · official Poki game', art: 'RBL', c1: '#1e293b', c2: '#ef4444', kind: 'url', url: 'https://poki.com/en/g/retro-bowl' },
    { id: 'snow-rider-3d', name: 'Snow Rider 3D', tag: 'Sledding · official Poki game', art: 'SR3', c1: '#0c4a6e', c2: '#e0f2fe', kind: 'url', url: 'https://poki.com/en/g/snow-rider-3d' },
    { id: 'gartic-phone', name: 'Gartic Phone', tag: 'Drawing telephone game · multiplayer', art: 'GP', c1: '#312e81', c2: '#f472b6', kind: 'url', url: 'https://garticphone.com/' }
  ];
  let gamesHubOn = false;
  function gamesHubStyle() {
    if (document.getElementById('gameshub-style')) return;
    const st = document.createElement('style');
    st.id = 'gameshub-style';
    st.textContent =
      '.gameshub{position:fixed;inset:0;z-index:2147482996;display:none;flex-direction:column;background:radial-gradient(1100px 700px at 50% -8%,#3d1c7e 0%,#241149 44%,#120a26 100%);color:#efe9ff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overflow:hidden}' +
      '.gameshub.show{display:flex}' +
      '.gh-top{display:flex;align-items:center;gap:12px;padding:13px 18px;background:rgba(14,8,32,.74);border-bottom:1px solid rgba(167,139,250,.18)}' +
      '.gh-brand{font-style:italic;font-weight:900;font-size:1.3rem;color:#ede9fe;letter-spacing:-.01em;white-space:nowrap;text-shadow:0 0 16px rgba(168,85,247,.45)}' +
      '.gh-brand span{color:#a855f7;font-weight:800}' +
      '.gh-search{flex:1;max-width:460px;margin-left:26px;display:flex;align-items:center;gap:8px;height:38px;padding:0 12px;border-radius:11px;background:rgba(8,4,20,.55);border:1px solid rgba(167,139,250,.24);color:#b9a3ea}' +
      '.gh-search input{flex:1;min-width:0;height:100%;border:0;outline:none;background:transparent;color:#efe9ff;font:500 .82rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}' +
      '.gh-cloud{appearance:none;display:flex;align-items:center;gap:8px;height:34px;padding:0 10px;border-radius:10px;border:1px solid rgba(167,139,250,.22);background:rgba(30,16,62,.7);color:#d8c9ff;font:700 .72rem/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;cursor:pointer;white-space:nowrap;flex:none}' +
      '.gh-cloud i{display:inline-block;position:relative;width:28px;height:15px;border-radius:999px;background:#7c3aed}' +
      '.gh-cloud i:after{content:"";position:absolute;top:2px;right:2px;width:11px;height:11px;border-radius:50%;background:#f5f3ff}' +
      '.gh-cloud[aria-pressed="false"] i{background:#3f2a72}' +
      '.gh-cloud[aria-pressed="false"] i:after{right:auto;left:2px;background:#c4b5fd}' +
      '.gh-count{font:700 .72rem/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#b9a3ea;white-space:nowrap}' +
      '.gh-close{appearance:none;width:34px;height:34px;border-radius:10px;border:1px solid rgba(167,139,250,.22);background:rgba(30,16,62,.7);color:#efe9ff;font-size:1.05rem;cursor:pointer}' +
      '.gh-grid{flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(172px,1fr));grid-auto-rows:max-content;align-items:start;gap:14px;padding:18px 22px 26px;align-content:start;overscroll-behavior:contain;scrollbar-width:thin;scroll-behavior:smooth}' +
      '.gh-card{appearance:none;border:1px solid rgba(167,139,250,.2);border-radius:12px;background:#1b1038;padding:0;overflow:hidden;cursor:pointer;text-align:left;display:flex;flex-direction:column;flex:none;height:auto;min-height:148px;transition:transform .12s ease,border-color .12s ease,box-shadow .12s ease}' +
      '.gh-card:hover{transform:translateY(-2px);border-color:#a78bfa;box-shadow:0 12px 28px rgba(76,29,149,.55)}' +
      '.gh-card:focus-visible{outline:2px solid #fde047;outline-offset:2px}' +
      '.gh-cover{position:relative;flex:0 0 98px;min-height:98px;height:98px;display:flex;align-items:center;justify-content:center;font-style:italic;font-weight:900;font-size:1.5rem;letter-spacing:-.02em;color:#faf5ff;text-shadow:0 2px 12px rgba(20,8,48,.6);overflow:hidden}' +
      '.gh-cover:before{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.24) 1.2px,transparent 1.3px);background-size:12px 12px;opacity:.5}' +
      '.gh-cover:after{content:"";position:absolute;right:-26px;bottom:-34px;width:96px;height:96px;border-radius:50%;background:rgba(255,255,255,.14)}' +
      '.gh-cover b{position:relative;z-index:1}' +
      '.gh-cover .app-cover{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2;width:54px;height:54px}' +
      '.gh-label{padding:9px 10px 10px;background:#150c30;border-top:1px solid rgba(167,139,250,.16);display:flex;flex-direction:column;gap:3px}' +
      '.gh-label strong{font:700 .78rem/1.25 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#f3edff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.gh-label span{font:600 .63rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#a78bfa}' +
      '.gh-note{margin:0;padding:9px 18px 12px;font-size:.7rem;color:#b9a3ea;background:rgba(14,8,32,.72);border-top:1px solid rgba(167,139,250,.16);text-align:center}' +
      '@media (max-width:640px){.gh-top{gap:8px;padding:10px}.gh-brand{font-size:1.02rem}.gh-search{margin-left:4px}.gh-count{display:none}.gh-cloud{height:32px;padding:0 7px;gap:6px}.gh-cloud span{font-size:.62rem}.gh-grid{grid-template-columns:repeat(auto-fill,minmax(126px,1fr));gap:10px;padding:12px 12px 22px}.gh-cover{flex-basis:78px;min-height:78px;height:78px;font-size:1.15rem}.gh-card{min-height:128px}}';
    document.head.appendChild(st);
  }
  function gamesCloudOn() {
    try { return storageGet('xies_games_cloud') !== '0'; } catch (e) { return true; }
  }
  function paintGamesCloud() {
    const on = gamesCloudOn();
    if (ghCloud) {
      ghCloud.setAttribute('aria-pressed', on ? 'true' : 'false');
      ghCloud.setAttribute('aria-label', 'Cloud loading ' + (on ? 'on' : 'off') + ', click to turn it ' + (on ? 'off' : 'on'));
      ghCloud.title = on ? 'Cloud on: real games open through the Xies Server \u00b7 click to turn it off' : 'Cloud off: real games open with the free relay \u00b7 click to turn it on';
      const lbl = ghCloud.querySelector('span');
      if (lbl) lbl.textContent = on ? 'Cloud on' : 'Cloud off';
    }
    if (ghNote) ghNote.textContent = on
      ? 'Cloud on \u00b7 every game opens the real game through the Xies Server as soon as it answers \u00b7 tap Cloud to turn it off'
      : 'Cloud off \u00b7 every game opens the real game through the free relay \u00b7 tap Cloud to turn it back on';
  }
  function renderGames(query) {
    if (!ghGrid) return;
    gamesHubStyle();
    const q = String(query || '').trim().toLowerCase();
    const list = XIES_GAMES.filter((g) => !q || (g.name + ' ' + g.tag + ' ' + g.art).toLowerCase().indexOf(q) >= 0);
    ghGrid.textContent = '';
    list.forEach((g) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gh-card';
      b.setAttribute('data-game-id', g.id);
      b.setAttribute('aria-label', 'Play ' + g.name);
      const cover = document.createElement('div');
      cover.className = 'gh-cover';
      cover.style.background = 'linear-gradient(135deg,' + g.c1 + ' 0%,' + g.c2 + ' 100%)';
      const art = document.createElement('b');
      art.textContent = g.art;
      cover.appendChild(art);
      if (g.url) addAppCover(cover, g.url, art);
      const label = document.createElement('div');
      label.className = 'gh-label';
      const strong = document.createElement('strong');
      strong.textContent = g.name;
      const span = document.createElement('span');
      span.textContent = g.maint ? 'Under maintenance \u00b7 not available right now' : (g.tag + ' \u00b7 through Xies');
      if (g.maint) span.style.cssText = 'color:#fbbf24;font-weight:700';
      label.appendChild(strong);
      label.appendChild(span);
      b.appendChild(cover);
      b.appendChild(label);
      b.addEventListener('click', () => openXiesGame(g));
      ghGrid.appendChild(b);
    });
    if (!list.length) {
      const empty = document.createElement('p');
      empty.className = 'gh-note';
      empty.textContent = 'No games match \u201c' + String(query || '').trim() + '\u201d.';
      ghGrid.appendChild(empty);
    }
    if (ghCount) ghCount.textContent = list.length + (list.length === 1 ? ' Game' : ' Games');
  }
  function closeGamesHub() {
    gamesHubOn = false;
    if (gamesPanel) {
      gamesPanel.classList.remove('show');
      gamesPanel.setAttribute('aria-hidden', 'true');
      gamesPanel.hidden = true;
    }
  }
  function openGames(open) {
    if (!gamesPanel) return;
    if (!open) { closeGamesHub(); return; }
    gamesHubStyle();
    gamesPanel.hidden = false;
    gamesPanel.classList.add('show');
    gamesPanel.setAttribute('aria-hidden', 'false');
    gamesHubOn = true;
    if (ghSearch) ghSearch.value = '';
    renderGames('');
    paintGamesCloud();
    try {
      const p = checkServers(true);
      if (p && p.then) p.then(() => { if (gamesHubOn) paintGamesCloud(); }).catch(() => {});
    } catch (e) {}
    if (ghSearch && window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      setTimeout(() => { try { ghSearch.focus(); } catch (e) {} }, 60);
    }
  }
  function gameServerHost() {
    const s = serverUsable();
    if (!s) return '';
    try { return new URL(s).hostname; } catch (e) { return s; }
  }
  function gameQuery(u) {
    return (cbModeOn() ? 'e=' + cbModeB64(u) : 'url=' + encodeURIComponent(u)) + '&k=' + XIES_SERVER_KEY;
  }
  function gameLoadList(g) {
    const list = [];
    const add = (u) => { if (u && list.indexOf(u) < 0) list.push(u); };
    const urls = [g.url];
    if (g.fallback) urls.push(g.fallback);
    const fast = !!(g.fast || g.id === 'fnaf' || g.id === 'fnf');
    if (!gamesCloudOn() || !serverUsable()) {
      urls.forEach((u) => add('https://proxy.cors.dev/' + u));
      urls.forEach((u) => add('https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u)));
      return list;
    }
    const srvs = healthyServers().slice().sort((a, b) => (serverHealth[a] ? serverHealth[a].ms : 9999) - (serverHealth[b] ? serverHealth[b].ms : 9999));
    const srv = serverUsable();
    const ordered = [srv].concat(srvs.filter((s) => s !== srv));
    if (fast) {
      // Through the Xies Servers first so every asset loads through the servers; cached /game is the backup.
      urls.forEach((u) => ordered.forEach((s) => add(xiesPageUrl(s, u))));
      urls.forEach((u) => add(srv + '/game?' + gameQuery(u)));
    } else {
      urls.forEach((u) => ordered.forEach((s) => add(xiesPageUrl(s, u))));
      urls.forEach((u) => add(srv + '/game?' + gameQuery(u)));
    }
    urls.forEach((u) => add('https://proxy.cors.dev/' + u));
    urls.forEach((u) => add('https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u)));
    return list;
  }
  function ecLoadingDoc(pct, msg, retry) {
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Eaglercraft</title><style>' +
      '*{box-sizing:border-box}html,body{height:100%;margin:0}body{display:grid;place-items:center;background:#0b1020;color:#e8eefc;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;text-align:center;padding:20px}' +
      '.box{max-width:360px;width:100%}.logo{font-size:1.45rem;font-weight:900;letter-spacing:-.02em;color:#fff;margin-bottom:8px}.logo span{color:#7c3aed}' +
      '.bar{height:8px;border-radius:999px;background:rgba(255,255,255,.14);overflow:hidden;margin:16px 0 10px}.bar i{display:block;height:100%;width:' + (pct || 0) + '%;border-radius:999px;background:linear-gradient(90deg,#7c3aed,#22c55e);transition:width .25s}' +
      '.m{font-size:.82rem;color:#b9c6e0;line-height:1.45}button{margin-top:16px;appearance:none;border:0;border-radius:10px;padding:10px 16px;background:#7c3aed;color:#fff;font:800 .85rem/1 inherit;cursor:pointer}' +
      '</style></head><body><div class="box"><div class="logo"><span>\u2588</span> Eaglercraft 1.8.8</div><div class="bar"><i></i></div><div class="m">' + escapeHtml(msg || 'Loading Eaglercraft\u2026') + '</div>' +
      (retry ? '<button type="button" onclick="parent.postMessage({source:\'xies\',type:\'eaglercraft-retry\'},\'*\')">Try again</button>' : '<div class="m" style="margin-top:12px;font-size:.72rem;opacity:.75">Official Eaglercraft game \u00b7 first load is 13 MB, then it opens offline</div>') +
      '</div></body></html>';
  }
  function ecIdbOpen() {
    return new Promise((resolve) => {
      try {
        if (!window.indexedDB) { resolve(null); return; }
        const req = indexedDB.open('xies_eaglercraft', 1);
        req.onupgradeneeded = () => { try { req.result.createObjectStore('files'); } catch (e) {} };
        req.onerror = () => resolve(null);
        req.onsuccess = () => resolve(req.result);
      } catch (e) { resolve(null); }
    });
  }
  async function ecIdbGet() {
    const db = await ecIdbOpen();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction('files', 'readonly');
        const req = tx.objectStore('files').get('ec188');
        req.onerror = () => resolve(null);
        req.onsuccess = () => resolve(req.result || null);
      } catch (e) { resolve(null); }
    });
  }
  async function ecIdbPut(blob) {
    const db = await ecIdbOpen();
    if (!db) return;
    try {
      const tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').put(blob, 'ec188');
    } catch (e) {}
  }
  async function ecFetchZip(url, onProgress, signal) {
    const r = await fetch(url, { cache: 'force-cache', signal: signal || undefined });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const total = Number(r.headers.get('content-length') || 0);
    if (!r.body || !r.body.getReader) {
      const b = await r.blob();
      if (onProgress) onProgress(1);
      const buf = await b.arrayBuffer();
      ecZipCheck(buf);
      return buf;
    }
    const reader = r.body.getReader();
    const chunks = [];
    let got = 0;
    for (;;) {
      const step = await reader.read();
      if (step.done) break;
      chunks.push(step.value);
      got += step.value.length;
      if (onProgress) onProgress(total ? Math.min(1, got / total) : 0);
    }
    const all = new Uint8Array(got);
    let off = 0;
    chunks.forEach((ch) => { all.set(ch, off); off += ch.length; });
    ecZipCheck(all.buffer);
    return all.buffer;
  }
  function ecZipCheck(buf) {
    const u8 = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
    if (!(u8[0] === 0x50 && u8[1] === 0x4b)) throw new Error('Not a zip');
    if (buf.byteLength < 100000) throw new Error('Too small');
  }
  function ecCacheOpen() {
    try {
      if (window.caches && typeof caches.open === 'function') return caches.open('xies-eaglercraft');
    } catch (e) {}
    return Promise.resolve(null);
  }
  async function ecCacheGet() {
    try {
      const c = await ecCacheOpen();
      if (!c) return null;
      const hit = await c.match('/__xies_eaglercraft_game');
      if (!hit) return null;
      const b = await hit.blob();
      return b && b.size > 100000 ? b : null;
    } catch (e) { return null; }
  }
  async function ecCachePut(blob) {
    try {
      const c = await ecCacheOpen();
      if (!c) return;
      await c.put('/__xies_eaglercraft_game', new Response(blob, { headers: { 'Content-Type': 'text/html' } }));
    } catch (e) {}
  }
  async function ecUnzipHtml(buf) {
    const dv = new DataView(buf);
    const len = buf.byteLength;
    let eocd = -1;
    for (let i = len - 22; i >= Math.max(0, len - 65558); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Not a zip file');
    const count = dv.getUint16(eocd + 10, true);
    const cdOff = dv.getUint32(eocd + 16, true);
    let p = cdOff;
    let entry = null;
    for (let i = 0; i < count; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true);
      const elen = dv.getUint16(p + 30, true);
      const clen = dv.getUint16(p + 32, true);
      const lho = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nlen));
      if (!entry && /\.html?$/i.test(name)) entry = { name: name, method: method, csize: csize, lho: lho };
      p += 46 + nlen + elen + clen;
    }
    if (!entry) throw new Error('No game file in zip');
    const lnlen = dv.getUint16(entry.lho + 26, true);
    const lelen = dv.getUint16(entry.lho + 28, true);
    const dataStart = entry.lho + 30 + lnlen + lelen;
    const slice = buf.slice(dataStart, dataStart + entry.csize);
    if (entry.method === 0) return new Blob([slice], { type: 'text/html' });
    if (typeof DecompressionStream !== 'function') throw new Error('This browser cannot unpack the game');
    const stream = new Blob([slice]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return await new Response(stream).blob();
  }
  function ecShow(tab, blob) {
    if (tab.ecUrl) { try { URL.revokeObjectURL(tab.ecUrl); } catch (e) {} }
    const url = URL.createObjectURL(blob.type === 'text/html' ? blob : new Blob([blob], { type: 'text/html' }));
    tab.ecUrl = url;
    const frame = document.createElement('iframe');
    frame.className = 'frame';
    frame.title = 'Eaglercraft';
    frame.setAttribute('allow', 'autoplay; fullscreen; gamepad; clipboard-write; encrypted-media; picture-in-picture');
    frame.setAttribute('allowfullscreen', '');
    frame.allowFullscreen = true;
    frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    frame.src = url;
    const old = tab.frame;
    if (old && old !== frame && old.parentNode) old.parentNode.removeChild(old);
    viewportEl.appendChild(frame);
    tab.frame = frame;
    tab.gameFrame = true;
    tab.title = 'Eaglercraft';
    tab.loading = false;
    tab.rawHtml = null;
    renderTabs();
    if (tab.id === activeId) activateTab(tab.id);
    else syncChrome();
    setTimeout(() => { try { frame.focus(); } catch (e) {} }, 600);
    setTimeout(() => { try { frame.focus(); } catch (e) {} }, 1800);
  }
  async function openEaglercraft(tab, g) {
    const seq = ++tab.loadSeq;
    tab.gameFrame = false;
    tab.loading = false;
    tab.rawHtml = null;
    tab.pageUrl = (g && g.url) || 'https://eaglercraft.com/play';
    tab.history = [tab.pageUrl];
    tab.index = 0;
    tab.title = 'Eaglercraft';
    ensureSandboxFrame(tab);
    tab.frame.removeAttribute('src');
    tab.frame.srcdoc = ecLoadingDoc(0, 'Starting Eaglercraft\u2026');
    renderTabs();
    if (tab.id === activeId) activateTab(tab.id);
    else syncChrome();
    const existing = await ecIdbGet();
    if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
    if (existing && existing.size > 100000) {
      ecShow(tab, existing);
      return;
    }
    const cached = await ecCacheGet();
    if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
    if (cached) {
      ecIdbPut(cached);
      ecShow(tab, cached);
      return;
    }
    const zips = [
      'https://cdn.eaglercraft.net/objects/dl/1.8.8-wasm/1.8.8-wasm-4f737b4a.zip',
      'https://cdn.eaglercraft.net/objects/dl/1.8.8/1.8.8-b22437bf.zip',
      'https://cdn.eaglercraft.net/objects/dl/1.5.2/Eaglercraft_1.5.2-sp2.01_Offline.zip'
    ];
    // Ask every Xies Server for the same zip at once: the first one to answer wins, so low end
    // Chromebooks do not sit through slow servers one after another.
    const ctrls = [];
    let bestPct = 0;
    const onP = (p) => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      const pct = Math.round(p * 92);
      if (pct <= bestPct) return;
      bestPct = pct;
      tab.frame.srcdoc = ecLoadingDoc(Math.min(92, pct), p >= 1 ? 'Unpacking Eaglercraft\u2026' : 'Downloading Eaglercraft\u2026 ' + Math.round(p * 100) + '%');
    };
    const stopOthers = () => {
      ctrls.forEach((c) => { try { c.abort(); } catch (e) {} });
    };
    const downloadOne = (z) => new Promise((resolve) => {
      const srvs = healthyServers().slice(0, 4);
      if (!srvs.length) { resolve(null); return; }
      let left = srvs.length;
      let won = false;
      srvs.forEach((s) => {
        const ctl = typeof AbortController === 'function' ? new AbortController() : null;
        if (ctl) ctrls.push(ctl);
        ecFetchZip(s + '/fetch?' + gameQuery(z), onP, ctl ? ctl.signal : undefined).then((buf) => {
          if (won) return;
          won = true;
          resolve(buf);
        }, () => {
          if (won) return;
          left -= 1;
          if (left <= 0) resolve(null);
        });
      });
    });
    let blob = null;
    for (const z of zips) {
      if (blob || tab.loadSeq !== seq || !tabs.includes(tab)) break;
      const buf = await downloadOne(z);
      if (!buf || tab.loadSeq !== seq || !tabs.includes(tab)) continue;
      stopOthers();
      tab.frame.srcdoc = ecLoadingDoc(95, 'Unpacking Eaglercraft\u2026');
      try {
        const html = await ecUnzipHtml(buf);
        blob = new Blob([html], { type: 'text/html' });
      } catch (err) { blob = null; }
    }
    if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
    if (!blob) {
      ensureSandboxFrame(tab);
      tab.frame.srcdoc = ecLoadingDoc(0, 'Eaglercraft could not download. Check the internet and tap Try again.', true);
      return;
    }
    ecIdbPut(blob);
    ecCachePut(blob);
    ecShow(tab, blob);
  }
  function xiesMaintFor(rawUrl) {
    const note = 'This site is under maintenance and cannot be opened right now. It will be back very soon.';
    try {
      const h = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
      if (h === 'fortnite.com' || h.endsWith('.fortnite.com')) return { name: 'Fortnite', note: note };
      if (h === 'minecraftweb.pages.dev') return { name: 'Minecraft: Java Edition', note: note };
      if (h === 'minecraft.net' || h.endsWith('.minecraft.net')) return { name: 'Minecraft', note: note };
    } catch (e) {}
    return null;
  }
  function maintDoc(name, note) {
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + escapeHtml(name) + '</title><style>' +
      '*{box-sizing:border-box}html,body{height:100%;margin:0}body{display:grid;place-items:center;background:radial-gradient(700px 460px at 50% 0%,#3d1c7e 0%,#1b0f3a 60%,#0d0820 100%);color:#efe9ff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;text-align:center;padding:22px}' +
      '.box{max-width:340px;width:100%}.ic{width:64px;height:64px;margin:0 auto 14px;border-radius:20px;display:grid;place-items:center;font-size:1.8rem;background:linear-gradient(135deg,#a855f7,#6366f1);box-shadow:0 12px 30px rgba(124,58,237,.45)}' +
      'h1{margin:0 0 8px;font-size:1.35rem;font-weight:900;letter-spacing:-.01em}p{margin:0;color:#c4b5fd;font-size:.86rem;line-height:1.5}' +
      '.bar{height:8px;border-radius:999px;background:rgba(255,255,255,.14);overflow:hidden;margin:16px 0 0}.bar i{display:block;height:100%;width:40%;border-radius:999px;background:linear-gradient(90deg,#a855f7,#22c55e);animation:m 1.6s ease-in-out infinite alternate}' +
      '@keyframes m{from{margin-left:0}to{margin-left:60%}}' +
      '</style></head><body><div class="box"><div class="ic">\u2699\ufe0f</div><h1>' + escapeHtml(name) + ' is under maintenance</h1>' +
      '<p>' + escapeHtml(note || 'We are fixing this game and it will be back very soon. Try again in a little while.') + '</p><div class="bar"><i></i></div></div></body></html>';
  }
  function openXiesGame(g) {
    if (!g) return;
    if (g.maint) {
      closeGamesHub();
      const tab = activeTab();
      if (!tab) return;
      const seq = ++tab.loadSeq;
      tab.gameFrame = false;
      tab.loading = false;
      tab.rawHtml = null;
      tab.pageUrl = g.url || '';
      tab.history = [tab.pageUrl];
      tab.index = 0;
      tab.title = g.name;
      ensureSandboxFrame(tab);
      tab.frame.removeAttribute('src');
      tab.frame.srcdoc = maintDoc(g.name, g.maint);
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
      return;
    }
    if (g.kind === 'ps5') {
      closeGamesHub();
      playPs5Mode();
      return;
    }
    closeGamesHub();
    const tab = activeTab();
    if (!tab) return;
    startEl.classList.remove('active');
    const seq = ++tab.loadSeq;
    tab.gameFrame = false;
    tab.loading = false;
    tab.rawHtml = null;
    tab.pageUrl = g.url;
    tab.history = [g.url];
    tab.index = 0;
    const tries = gameLoadList(g);
    if (g.kind === 'eaglercraft') {
      openEaglercraft(tab, g);
      return;
    }
    let idx = 0;
    let loadedAny = false;
    const loadNext = () => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      if (idx >= tries.length) {
        tab.title = g.name;
        if (!loadedAny) {
          ensureSandboxFrame(tab);
          tab.frame.srcdoc = errorDoc(g.url, new Error('Every Xies Server and free relay could not load this game. Try again.'));
        }
        renderTabs();
        if (tab.id === activeId) syncChrome();
        return;
      }
      const u = tries[idx++];
      tab.proxyGotReport = false;
      tab.title = idx === 1 ? g.name : g.name + ' \u00b7 server ' + idx;
      let loaded = false;
      const onLoad = () => { loaded = true; loadedAny = true; };
      try { tab.frame.addEventListener('load', onLoad, { once: true }); } catch (e) {}
      loadEmbed(tab, u, true);
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
      const wait = idx === 1 ? 6000 : 5000;
      setTimeout(() => {
        if (tab.loadSeq !== seq || loaded || tab.proxyGotReport) return;
        try { tab.frame.removeEventListener('load', onLoad); } catch (e) {}
        loadNext();
      }, wait);
      setTimeout(() => {
        if (tab.loadSeq !== seq || !loaded) return;
        tab.title = g.name;
        renderTabs();
      }, 400);
    };
    loadNext();
    const grabKeys = () => {
      try { tab.frame.focus(); } catch (e) {}
    };
    setTimeout(grabKeys, 500);
    setTimeout(grabKeys, 1600);
  }
  if (gamesClose) gamesClose.addEventListener('click', () => openGames(false));
  if (gamesPanel) gamesPanel.addEventListener('click', (e) => { if (e.target === gamesPanel) openGames(false); });
  // Keyboard bridge: send real key presses from the Xies page into the local game frame,
  // so every game works on a Chromebook even when the frame itself does not take focus.
  function activeGameFrame() {
    const tab = activeTab();
    if (!tab || !tab.gameFrame || !tab.frame || gamesHubOn) return null;
    const ae = document.activeElement;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable)) return null;
    return tab.frame;
  }
  function forwardGameKey(e, down) {
    const frame = activeGameFrame();
    if (!frame) return false;
    let cw = null;
    try { cw = frame.contentWindow; } catch (err) {}
    if (!cw) return false;
    const code = e.code || '';
    if (!code) return false;
    if (down && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(code) >= 0) {
      if (e.preventDefault) e.preventDefault();
    }
    if (down && code === 'Escape') {
      if (e.stopPropagation) e.stopPropagation();
      openGames(true);
      return true;
    }
    try {
      if (typeof cw.__arcadeKey === 'function') { cw.__arcadeKey(code, down); return true; }
    } catch (err) {}
    try {
      const target = (cw.document && cw.document.body) ? cw.document : cw;
      const ev = new cw.KeyboardEvent(down ? 'keydown' : 'keyup', {
        code: code,
        key: e.key || code,
        bubbles: true,
        cancelable: true,
        repeat: !!e.repeat
      });
      target.dispatchEvent(ev);
      return true;
    } catch (err) {}
    try {
      cw.postMessage({ source: 'xies', type: 'game-key', code: code, down: down }, '*');
      return true;
    } catch (err) {}
    return false;
  }
  window.addEventListener('keydown', (e) => { forwardGameKey(e, true); }, true);
  window.addEventListener('keyup', (e) => { forwardGameKey(e, false); }, true);
  window.addEventListener('blur', () => {
    const frame = activeGameFrame();
    if (!frame) return;
    let cw = null;
    try { cw = frame.contentWindow; } catch (e) {}
    if (!cw) return;
    ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ', 'KeyR', 'KeyC'].forEach((code) => {
      try {
        if (typeof cw.__arcadeKey === 'function') cw.__arcadeKey(code, false);
        else cw.dispatchEvent(new cw.KeyboardEvent('keyup', { code: code, key: code, bubbles: true }));
      } catch (err) {
        try { cw.postMessage({ source: 'xies', type: 'game-key', code: code, down: false }, '*'); } catch (e2) {}
      }
    });
  });
  if (ghSearch) ghSearch.addEventListener('input', () => renderGames(ghSearch.value));
  if (ghForm) ghForm.addEventListener('submit', (e) => { e.preventDefault(); renderGames(ghSearch ? ghSearch.value : ''); });
  if (ghCloud) ghCloud.addEventListener('click', () => {
    storageSet('xies_games_cloud', gamesCloudOn() ? '0' : '1');
    paintGamesCloud();
  });
  // ===== PS5 Mode: a cool boot animation with glowing shapes, particles and a light sweep =====
  function ps5ModeStyle() {
    if (document.getElementById('ps5mode-style')) return;
    const st = document.createElement('style');
    st.id = 'ps5mode-style';
    st.textContent =
      '.ps5mode{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:#02030c;overflow:hidden;cursor:pointer;animation:ps5In .45s ease both}' +
      '@keyframes ps5In{from{opacity:0}to{opacity:1}}' +
      '.ps5mode canvas{position:absolute;inset:0;width:100%;height:100%;display:block}' +
      '.ps5-tag{position:absolute;left:0;right:0;top:calc(22px + env(safe-area-inset-top,0px));text-align:center;font:700 .66rem/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:.34em;text-transform:uppercase;color:#93c5fd;opacity:.72;pointer-events:none}' +
      '.ps5-back{position:absolute;left:50%;bottom:calc(26px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);appearance:none;border:1px solid rgba(147,197,253,.45);border-radius:999px;background:rgba(12,24,58,.74);color:#e0edff;padding:11px 20px;font:700 .78rem/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;cursor:pointer;box-shadow:0 10px 30px rgba(0,0,0,.5);opacity:0;animation:ps5Btn .8s ease 4.8s forwards}' +
      '@keyframes ps5Btn{to{opacity:1}}' +
      '.ps5-back:active{transform:translateX(-50%) scale(.97)}' +
      '@media (prefers-reduced-motion:reduce){.ps5mode,.ps5-back{animation:none;opacity:1}}';
    document.head.appendChild(st);
  }
  function playPs5Mode() {
    ps5ModeStyle();
    const old = document.querySelector('.ps5mode');
    if (old) old.remove();
    const ov = document.createElement('div');
    ov.className = 'ps5mode';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-label', 'PS5 Mode boot animation');
    const cv = document.createElement('canvas');
    const tag = document.createElement('div');
    tag.className = 'ps5-tag';
    tag.textContent = 'PS5 Mode';
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'ps5-back';
    back.textContent = 'Back to games';
    ov.appendChild(cv);
    ov.appendChild(tag);
    ov.appendChild(back);
    document.body.appendChild(ov);
    let closed = false;
    let raf = 0;
    let ac = null;
    const close = () => {
      if (closed) return;
      closed = true;
      try { cancelAnimationFrame(raf); } catch (e) {}
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', resize);
      try { if (ac && ac.close) ac.close(); } catch (e) {}
      if (ov.parentNode) ov.parentNode.removeChild(ov);
    };
    const onKey = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        close();
        openGames(true);
      }
    };
    window.addEventListener('keydown', onKey);
    ov.addEventListener('click', (e) => {
      if (e.target === back) {
        close();
        openGames(true);
        return;
      }
      close();
    });
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC && !document.hidden) {
        ac = new AC();
        const t0 = ac.currentTime;
        const o1 = ac.createOscillator();
        const g1 = ac.createGain();
        o1.type = 'sawtooth';
        o1.frequency.setValueAtTime(46, t0);
        o1.frequency.exponentialRampToValueAtTime(190, t0 + 1.6);
        o1.frequency.exponentialRampToValueAtTime(88, t0 + 3.2);
        g1.gain.setValueAtTime(0.0001, t0);
        g1.gain.exponentialRampToValueAtTime(0.11, t0 + 0.9);
        g1.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.8);
        const f1 = ac.createBiquadFilter();
        f1.type = 'lowpass';
        f1.frequency.setValueAtTime(320, t0);
        f1.frequency.exponentialRampToValueAtTime(2000, t0 + 2.4);
        o1.connect(f1);
        f1.connect(g1);
        g1.connect(ac.destination);
        o1.start(t0);
        o1.stop(t0 + 3);
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          const o = ac.createOscillator();
          const g = ac.createGain();
          const at = t0 + 2.5 + i * 0.12;
          o.type = 'sine';
          o.frequency.setValueAtTime(f, at);
          g.gain.setValueAtTime(0.0001, at);
          g.gain.exponentialRampToValueAtTime(0.05, at + 0.12);
          g.gain.exponentialRampToValueAtTime(0.0001, at + 1);
          o.connect(g);
          g.connect(ac.destination);
          o.start(at);
          o.stop(at + 1.1);
        });
      }
    } catch (e) {}
    const ctx = cv.getContext('2d');
    let W = 0;
    let H = 0;
    let DPR = 1;
    function resize() {
      DPR = Math.min(2, window.devicePixelRatio || 1);
      W = ov.clientWidth || window.innerWidth;
      H = ov.clientHeight || window.innerHeight;
      cv.width = Math.max(1, Math.round(W * DPR));
      cv.height = Math.max(1, Math.round(H * DPR));
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);
    const start = performance.now();
    const shapes = [];
    for (let i = 0; i < 4; i++) shapes.push({ a: i * Math.PI / 2 + 0.6, s: 14 + i * 2, ph: i * 1.7 });
    const parts = [];
    for (let i = 0; i < 130; i++) {
      parts.push({
        a: Math.random() * Math.PI * 2,
        r: 0.25 + Math.random() * 0.9,
        sp: 0.4 + Math.random() * 1.4,
        sz: 0.8 + Math.random() * 2.2,
        ty: Math.random() < 0.5 ? 0 : 1
      });
    }
    function drawShape(type, x, y, s, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = Math.max(1.4, s * 0.14);
      ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(56,189,248,.95)';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      if (type === 0) {
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.92, s * 0.72);
        ctx.lineTo(-s * 0.92, s * 0.72);
        ctx.closePath();
      } else if (type === 1) {
        ctx.arc(0, 0, s * 0.86, 0, Math.PI * 2);
      } else if (type === 2) {
        ctx.moveTo(-s * 0.8, -s * 0.8);
        ctx.lineTo(s * 0.8, s * 0.8);
        ctx.moveTo(s * 0.8, -s * 0.8);
        ctx.lineTo(-s * 0.8, s * 0.8);
      } else {
        ctx.rect(-s * 0.78, -s * 0.78, s * 1.56, s * 1.56);
      }
      ctx.stroke();
      ctx.restore();
    }
    function frame(now) {
      if (closed) return;
      const t = (now - start) / 1000;
      const w = W;
      const h = H;
      const cx = w / 2;
      const cy = h / 2;
      const unit = Math.min(w, h);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#02030c';
      ctx.fillRect(0, 0, w, h);
      const haze = ctx.createRadialGradient(cx, cy, 0, cx, cy, unit * 0.78);
      haze.addColorStop(0, 'rgba(37,99,235,' + Math.min(0.4, 0.06 + t * 0.08) + ')');
      haze.addColorStop(0.55, 'rgba(124,58,237,' + Math.min(0.22, 0.02 + t * 0.04) + ')');
      haze.addColorStop(1, 'rgba(2,3,12,0)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, w, h);
      if (t < 2.4) {
        const p = Math.min(1, t / 2.4);
        const sweepW = unit * (0.04 + p * p * 2.2);
        const bh = Math.max(2, unit * 0.012 * (0.5 + p));
        const lg = ctx.createLinearGradient(cx - sweepW, 0, cx + sweepW, 0);
        lg.addColorStop(0, 'rgba(56,189,248,0)');
        lg.addColorStop(0.5, 'rgba(191,232,255,' + (0.35 + p * 0.65) + ')');
        lg.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.shadowColor = 'rgba(96,165,250,.95)';
        ctx.shadowBlur = 28;
        ctx.fillStyle = lg;
        ctx.fillRect(cx - sweepW, cy - bh / 2, sweepW * 2, bh);
        ctx.fillStyle = 'rgba(224,242,254,' + (0.5 + 0.5 * Math.sin(t * 12)) + ')';
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(1.5, bh * 2.1), 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      const shapeIn = Math.max(0, Math.min(1, (t - 1.6) / 1.2));
      if (shapeIn > 0) {
        shapes.forEach((sh, i) => {
          const ang = sh.a + t * 0.42 + Math.sin(t * 0.8 + sh.ph) * 0.25;
          const rad = unit * 0.34;
          const x = cx + Math.cos(ang) * rad;
          const y = cy + Math.sin(ang) * rad * 0.82;
          drawShape(i, x, y, sh.s, 0.55 * shapeIn * (0.65 + 0.35 * Math.sin(t * 2 + i)));
        });
      }
      const swirl = Math.max(0, t - 1.2);
      if (swirl > 0) {
        ctx.globalCompositeOperation = 'lighter';
        parts.forEach((pt) => {
          const ang = pt.a + swirl * pt.sp * (0.6 - Math.min(0.45, swirl * 0.05));
          const rr = pt.r * unit * (0.9 - Math.min(0.55, swirl * 0.09));
          const x = cx + Math.cos(ang) * rr;
          const y = cy + Math.sin(ang) * rr * 0.62;
          const alpha = Math.min(0.85, swirl * 0.16) * (0.5 + 0.5 * Math.sin(swirl * 2 + pt.a * 3));
          ctx.fillStyle = pt.ty ? 'rgba(125,211,252,' + alpha + ')' : 'rgba(196,181,253,' + alpha + ')';
          ctx.beginPath();
          ctx.arc(x, y, pt.sz, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalCompositeOperation = 'source-over';
      }
      const markIn = Math.max(0, Math.min(1, (t - 2.4) / 1.5));
      if (markIn > 0) {
        const ease = 1 - Math.pow(1 - markIn, 3);
        const fs = unit * (0.19 + 0.025 * ease);
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 ' + fs + 'px -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif';
        const grad = ctx.createLinearGradient(cx - fs * 1.6, cy - fs * 0.6, cx + fs * 1.6, cy + fs * 0.6);
        grad.addColorStop(0, '#e0f2fe');
        grad.addColorStop(0.45, '#93c5fd');
        grad.addColorStop(1, '#a78bfa');
        ctx.globalAlpha = ease;
        ctx.fillStyle = grad;
        ctx.shadowColor = 'rgba(59,130,246,.95)';
        ctx.shadowBlur = 42 * ease;
        ctx.fillText('PS5', cx, cy - fs * 0.08);
        ctx.shadowBlur = 0;
        ctx.globalAlpha = ease * 0.85;
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 ' + (fs * 0.2) + 'px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
        ctx.fillText('X I E S   M O D E', cx, cy + fs * 0.66);
        ctx.restore();
        const ring = Math.max(0, t - 2.5);
        if (ring < 1.6) {
          const rp = ring / 1.6;
          ctx.save();
          ctx.shadowColor = 'rgba(125,211,252,.95)';
          ctx.shadowBlur = 26;
          ctx.strokeStyle = 'rgba(147,197,253,' + (0.65 * (1 - rp)) + ')';
          ctx.lineWidth = Math.max(1, unit * 0.006 * (1 - rp));
          ctx.beginPath();
          ctx.ellipse(cx, cy, unit * 0.12 + rp * unit * 0.5, (unit * 0.12 + rp * unit * 0.5) * 0.72, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  }
  function hubCards() {
    if (!ghGrid) return [];
    return Array.prototype.slice.call(ghGrid.querySelectorAll('.gh-card'));
  }
  function focusHubCard(i) {
    const cards = hubCards();
    if (!cards.length) return;
    const n = ((i % cards.length) + cards.length) % cards.length;
    try { cards[n].focus(); } catch (e) {}
  }
  document.addEventListener('keydown', (e) => {
    if (!gamesHubOn) return;
    if (e.key === 'Escape') { e.preventDefault(); openGames(false); return; }
    const active = document.activeElement;
    const cards = hubCards();
    if (!cards.length) return;
    const colsN = (function () {
      if (cards.length < 2) return 1;
      return cards[0].getBoundingClientRect().top === cards[1].getBoundingClientRect().top ? 2 : 1;
    })();
    if (active === ghSearch) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' && !ghSearch.value.trim()) { e.preventDefault(); focusHubCard(0); }
      return;
    }
    if (active && active.classList && active.classList.contains('gh-card')) {
      const idx = cards.indexOf(active);
      if (e.key === 'ArrowRight') { e.preventDefault(); focusHubCard(idx + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); focusHubCard(idx - 1); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); focusHubCard(idx + colsN); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); focusHubCard(idx - colsN); }
      else if (e.key === 'Home') { e.preventDefault(); focusHubCard(0); }
      else if (e.key === 'End') { e.preventDefault(); focusHubCard(cards.length - 1); }
    }
  });
  // ===== Xies Movies hub: purple cinema with full movies from the Internet Archive =====
  const MH_GENRES = [
    ['All', ''], ['Action', '4401'], ['Animation', '4402'], ['Classic', '4403'], ['Comedy', '4404'], ['Documentary', '4405'],
    ['Drama', '4406'], ['Kids & Family', '4407'], ['Musical', '4408'], ['Mystery', '4409'], ['Romance', '4410'], ['Sci-Fi', '4411'], ['Horror', '4412']
  ];
  const MH_COLL = '(collection:feature_films OR collection:classic_films OR collection:SciFi_Horror OR collection:film_noir OR collection:comedy_films OR collection:animationandcartoons OR collection:silent_films OR collection:western_films OR collection:documentary_films)';
  const MH_SAFE = ' AND -title:(sex OR erotic OR nude OR xxx OR porn OR publicvideos OR batch OR "stock footage" OR "stock clips" OR trailer OR teaser) AND -subject:(sex OR erotic OR nude OR xxx OR porn OR "stock footage" OR "stock clips")';
  function serverUrlFor(url) {
    if (xiesFetchPatched) return url || '';
    const srv = serverUsable() || serverBase();
    return srv ? xiesFetchUrl(srv, url) : '';
  }
  // Every video and cover picture tries each Xies Server, then the free relays and the site itself,
  // so it still plays when the fastest server is blocked, slow or the school Wi-Fi blocks the site.
  function mediaCandidates(url) {
    if (!url || !/^https?:\/\//i.test(String(url))) return url ? [url] : [];
    const out = [];
    const add = (u) => { if (u && out.indexOf(u) < 0) out.push(u); };
    try {
      healthyServers().forEach((s) => add(xiesFetchUrl(s, url)));
      DEFAULT_SERVERS.forEach((s) => add(xiesFetchUrl(s, url)));
    } catch (e) {}
    try {
      add('https://proxy.cors.dev/' + url);
      add('https://api.allorigins.win/raw?url=' + encodeURIComponent(url));
      add('https://cors.eu.org/' + url);
    } catch (e) {}
    add(url);
    return out;
  }
  let moviesHubOn = false;
  let mhSeq = 0;
  let mhGenre = '';
  let mhQuery = '';
  let mhFeatured = [];
  let mhFeatureIdx = 0;
  let mhHeroTimer = null;
  function moviesHubStyle() {
    if (document.getElementById('movieshub-style')) return;
    const st = document.createElement('style');
    st.id = 'movieshub-style';
    st.textContent =
      '.movieshub{position:fixed;inset:0;z-index:2147482995;display:none;flex-direction:column;background:radial-gradient(1100px 700px at 50% -10%,#3f1d84 0%,#221049 45%,#0f0822 100%);color:#f2ecff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overflow:hidden}' +
      '.movieshub.show{display:flex}' +
      '.mh-top{flex:none;display:flex;align-items:center;gap:12px;padding:13px 18px;background:rgba(13,7,30,.78);border-bottom:1px solid rgba(167,139,250,.18)}' +
      '.mh-brand{font-style:italic;font-weight:900;font-size:1.25rem;color:#ede9fe;letter-spacing:-.01em;white-space:nowrap;text-shadow:0 0 16px rgba(168,85,247,.45)}' +
      '.mh-brand span{color:#a855f7;font-weight:800}' +
      '.mh-search{flex:1;max-width:620px;margin-left:22px;display:flex;align-items:center;gap:8px;height:38px;padding:0 12px;border-radius:11px;background:rgba(8,4,20,.55);border:1px solid rgba(167,139,250,.24);color:#b9a3ea}' +
      '.mh-search input{flex:1;min-width:0;height:100%;border:0;outline:none;background:transparent;color:#f2ecff;font:500 .82rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}' +
      '.mh-close{appearance:none;width:34px;height:34px;border-radius:10px;border:1px solid rgba(167,139,250,.22);background:rgba(30,16,62,.7);color:#f2ecff;font-size:1.05rem;cursor:pointer}' +
      '.mh-scroll{flex:1;overflow-y:auto;overflow-x:hidden;padding:16px 22px 34px}' +
      '.mh-hero{position:relative;min-height:236px;border-radius:16px;overflow:hidden;border:1px solid rgba(167,139,250,.22);background:#1b1038;box-shadow:0 16px 44px rgba(20,8,48,.5)}' +
      '.mh-backdrop{position:absolute;inset:-30px;background-position:center;background-size:cover;filter:blur(18px) brightness(.5) saturate(1.25);transform:scale(1.08)}' +
      '.mh-shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(15,8,34,.94) 0%,rgba(31,15,64,.82) 45%,rgba(76,29,149,.32) 100%)}' +
      '.mh-hero-in{position:relative;z-index:1;padding:22px 24px;display:flex;gap:22px;align-items:flex-end;min-height:236px}' +
      '.mh-poster{width:122px;height:180px;border-radius:12px;object-fit:cover;background:#2a1655;border:1px solid rgba(196,181,253,.35);box-shadow:0 10px 26px rgba(0,0,0,.45);flex:none}' +
      '.mh-hero-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px}' +
      '.mh-meta{display:flex;flex-wrap:wrap;gap:6px;align-items:center}' +
      '.mh-badge{padding:4px 8px;border-radius:7px;background:rgba(76,29,149,.6);border:1px solid rgba(167,139,250,.3);font:800 .64rem/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#ddd6fe}' +
      '.mh-badge.rate{background:rgba(219,39,119,.35);border-color:rgba(244,114,182,.5);color:#fbcfe8}' +
      '.mh-title{font:900 1.55rem/1.12 Georgia,"Times New Roman",serif;font-style:italic;color:#faf5ff;margin:0;text-shadow:0 3px 18px rgba(10,4,24,.7)}' +
      '.mh-desc{font:500 .78rem/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#d8c9ff;max-width:640px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}' +
      '.mh-watch{appearance:none;align-self:flex-start;border:0;border-radius:10px;padding:11px 22px;background:linear-gradient(135deg,#ec4899,#a855f7);color:#fff;font:800 .8rem/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;cursor:pointer;box-shadow:0 8px 22px rgba(168,85,247,.45)}' +
      '.mh-actions{display:flex;flex-wrap:wrap;gap:8px}' +
      '.mh-watch.alt{background:rgba(30,16,62,.72);border:1px solid rgba(167,139,250,.38);box-shadow:none;color:#e9d5ff}' +
      '.mh-player{position:absolute;inset:0;z-index:6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(10,5,24,.95);padding:18px}' +
      '.mh-player[hidden]{display:none}' +
      '.mh-player video{width:min(94%,980px);max-height:72vh;border-radius:14px;background:#000;border:1px solid rgba(167,139,250,.32);box-shadow:0 18px 50px rgba(0,0,0,.6)}' +
      '.mh-ptitle{font:900 1.05rem/1.2 Georgia,"Times New Roman",serif;font-style:italic;color:#faf5ff;text-align:center;max-width:min(94%,900px)}' +
      '.mh-pnote{font:600 .74rem/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#c4b5fd;text-align:center}' +
      '.mh-pactions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}' +
      '.mh-pclose{appearance:none;border:1px solid rgba(167,139,250,.35);background:rgba(30,16,62,.82);color:#f2ecff;border-radius:10px;padding:10px 18px;font:700 .78rem/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;cursor:pointer}' +
      '.mh-dots{position:absolute;right:18px;bottom:14px;z-index:2;display:flex;gap:6px}' +
      '.mh-dot{appearance:none;width:8px;height:8px;border-radius:50%;border:0;padding:0;background:rgba(233,213,255,.4);cursor:pointer}' +
      '.mh-dot.on{background:#f472b6;width:18px;border-radius:999px}' +
      '.mh-chips{display:flex;gap:8px;overflow-x:auto;padding:14px 0 4px}' +
      '.mh-chip{appearance:none;flex:none;padding:8px 14px;border-radius:999px;border:1px solid rgba(167,139,250,.26);background:rgba(30,16,62,.65);color:#d8c9ff;font:700 .72rem/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;cursor:pointer}' +
      '.mh-chip.on{background:linear-gradient(135deg,#a855f7,#ec4899);border-color:transparent;color:#fff}' +
      '.mh-rows{display:flex;flex-direction:column;gap:18px;margin-top:12px}' +
      '.mh-row-title{font:800 .95rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#f5f0ff;margin:0 0 9px}' +
      '.mh-strip{display:flex;gap:11px;overflow-x:auto;padding:2px 2px 12px;scrollbar-width:thin}' +
      '.mh-card{appearance:none;flex:none;width:128px;padding:0;border:0;background:transparent;cursor:pointer;text-align:left;color:#efe9ff}' +
      '.mh-thumb{position:relative;width:128px;height:184px;border-radius:11px;overflow:hidden;background:linear-gradient(160deg,#3b1d76,#1d103f);border:1px solid rgba(167,139,250,.22);box-shadow:0 8px 20px rgba(8,4,20,.45);transition:transform .12s ease,border-color .12s ease}' +
      '.mh-card:hover .mh-thumb,.mh-card:focus-visible .mh-thumb{transform:translateY(-3px);border-color:#c084fc}' +
      '.mh-thumb img{width:100%;height:100%;object-fit:cover;display:block}' +
      '.mh-thumb .mh-badge{position:absolute;top:7px;left:7px;z-index:1}' +
      '.mh-play{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;opacity:0;background:rgba(24,10,52,.42);font-size:1.6rem;color:#fbcfe8;transition:opacity .12s ease}' +
      '.mh-card:hover .mh-play,.mh-card:focus-visible .mh-play{opacity:1}' +
      '.mh-card strong{display:block;margin-top:6px;font:700 .7rem/1.25 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#efe9ff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.mh-card small{display:block;margin-top:2px;font:600 .6rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#a78bfa}' +
      '.mh-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:14px 11px;margin-top:6px}' +
      '.mh-grid .mh-card{width:auto}' +
      '.mh-grid .mh-thumb{width:100%;height:auto;aspect-ratio:128/184}' +
      '.mh-loading{padding:30px 10px;text-align:center;color:#c4b5fd;font:600 .8rem/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}' +
      '.mh-note{flex:none;margin:0;padding:9px 18px 12px;font-size:.7rem;color:#b9a3ea;background:rgba(13,7,30,.75);border-top:1px solid rgba(167,139,250,.16);text-align:center}' +
      '@media (max-width:640px){.mh-top{gap:8px;padding:10px}.mh-brand{font-size:1rem}.mh-search{margin-left:4px}.mh-scroll{padding:12px 12px 26px}.mh-poster{width:86px;height:128px}.mh-title{font-size:1.15rem}.mh-hero-in{padding:16px;gap:14px;min-height:170px}.mh-hero{min-height:170px}.mh-thumb{width:108px;height:156px}.mh-card{width:108px}.mh-grid{grid-template-columns:repeat(auto-fill,minmax(104px,1fr))}.mh-grid .mh-thumb{height:auto}.mh-grid .mh-card{width:auto}}';
    document.head.appendChild(st);
  }
  function mhGenreLabel(code) {
    for (const g of MH_GENRES) if (g[1] === code) return g[0];
    return '';
  }
  function mhBuildQuery(q, genre) {
    if (q) return 'mediatype:movies AND (title:(' + q + ') OR description:(' + q + '))' + MH_SAFE;
    let g = '';
    if (genre === 'action') g = ' AND (subject:(action OR adventure OR war))';
    else if (genre === 'comedy') g = ' AND (subject:comedy OR collection:comedy_films)';
    else if (genre === 'drama') g = ' AND (subject:drama OR collection:feature_films)';
    else if (genre === 'scifi') g = ' AND (subject:"science fiction" OR collection:SciFi_Horror)';
    else if (genre === 'horror') g = ' AND (subject:(horror OR monster) OR collection:SciFi_Horror)';
    else if (genre === 'animation') g = ' AND (subject:(animation OR cartoon OR animated) OR collection:animationandcartoons)';
    else if (genre === 'romance') g = ' AND (subject:(romance OR romantic OR love))';
    else if (genre === 'mystery') g = ' AND (subject:(mystery OR crime OR detective OR noir) OR collection:film_noir)';
    else if (genre === 'western') g = ' AND (subject:(western OR cowboy) OR collection:western_films)';
    else if (genre === 'classic') g = ' AND (collection:classic_films OR collection:silent_films OR year:[1900 TO 1965])';
    else if (genre === 'documentary') g = ' AND (collection:documentary_films OR subject:documentary)';
    if (!g) return 'mediatype:movies AND collection:feature_films' + MH_SAFE;
    return 'mediatype:movies AND ' + MH_COLL + g + MH_SAFE;
  }
  function mhArchiveUrl(q, rows, sort) {
    return 'https://archive.org/advancedsearch.php?q=' + encodeURIComponent(q) +
      '&fl[]=identifier&fl[]=title&fl[]=year&fl[]=description&fl[]=downloads&fl[]=avg_rating&sort[]=' +
      encodeURIComponent(sort || 'downloads desc') + '&rows=' + (rows || 20) + '&page=1&output=json';
  }
  function mhFetch(url) {
    const onServer = serverUrlFor(url);
    const direct = () => fetch(url, { cache: 'no-store' }).then((r) => {
      if (!r.ok) throw new Error('bad');
      return r.json();
    });
    const relay = () => fetch('https://api.allorigins.win/raw?url=' + encodeURIComponent(url)).then((r) => r.json());
    if (!onServer) return direct().catch(relay);
    return fetch(onServer, { cache: 'no-store' }).then((r) => {
      if (!r.ok) throw new Error('bad');
      return r.json();
    }).catch(direct).catch(relay);
  }
  function mhDocs(data) {
    const arr = data && data.response && data.response.docs ? data.response.docs : [];
    const seen = {};
    const out = [];
    arr.forEach((d) => {
      if (!d || !d.identifier || seen[d.identifier]) return;
      seen[d.identifier] = 1;
      let title = Array.isArray(d.title) ? d.title[0] : (d.title || '');
      title = String(title).replace(/\s+/g, ' ').trim();
      if (!title) return;
      let year = Array.isArray(d.year) ? d.year[0] : d.year;
      year = year ? String(year).slice(0, 4) : '';
      let desc = Array.isArray(d.description) ? d.description[0] : (d.description || '');
      desc = String(desc).replace(/<[^>]*>/g, ' ').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
      const raw = Number(d.avg_rating);
      const rating = raw > 0 ? (raw * 2).toFixed(1) : '';
      out.push({
        id: String(d.identifier),
        title: title,
        year: year,
        desc: desc.slice(0, 230),
        rating: rating,
        downloads: Number(d.downloads) || 0,
        img: 'https://archive.org/services/img/' + encodeURIComponent(String(d.identifier))
      });
    });
    return out;
  }
  // Popular movie catalog from the iTunes Store (posters, trailers, descriptions) through the Xies Server.
  function mhBigArt(url) {
    return String(url || '').replace(/\/\d+x\d+bb\.(jpg|png)$/i, '/600x900bb.$1');
  }
  function mhFromItunes(r) {
    if (!r) return null;
    if (r.kind && r.kind !== 'feature-movie') return null;
    const title = r.trackName || r.collectionName;
    if (!title) return null;
    let desc = r.longDescription || r.shortDescription || r.description || '';
    desc = String(desc).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    const year = r.releaseDate ? String(r.releaseDate).slice(0, 4) : '';
    return {
      id: String(r.trackId || r.collectionId || ''),
      title: String(title),
      year: year,
      desc: desc.slice(0, 230),
      genre: r.primaryGenreName || '',
      rating: r.contentAdvisoryRating && r.contentAdvisoryRating !== 'NR' ? r.contentAdvisoryRating : '',
      img: mhBigArt(r.artworkUrl100 || r.artworkUrl60 || ''),
      preview: r.previewUrl || '',
      apple: r.trackViewUrl || ''
    };
  }
  function mhFromRss(e) {
    if (!e) return null;
    const title = e['im:name'] && e['im:name'].label ? String(e['im:name'].label) : '';
    if (!title) return null;
    const imgs = e['im:image'] || [];
    const img = imgs.length ? mhBigArt(imgs[imgs.length - 1].label) : '';
    let preview = '';
    (e.link || []).forEach((l) => {
      const a = (l && l.attributes) || {};
      if (!preview && a.href && /video|m4v|mp4/i.test(String(a.type || '') + String(a.href))) preview = String(a.href);
    });
    const year = e['im:releaseDate'] && e['im:releaseDate'].label ? String(e['im:releaseDate'].label).slice(0, 4) : '';
    const desc = e.summary && e.summary.label ? String(e.summary.label).replace(/\s+/g, ' ').trim() : '';
    const genre = e.category && e.category.attributes ? String(e.category.attributes.label || '') : '';
    const id = e.id && e.id.attributes ? String(e.id.attributes['im:id'] || '') : '';
    return {
      id: id, title: title, year: year, desc: desc.slice(0, 230), genre: genre, rating: '',
      img: img, preview: preview, apple: e.id && e.id.label ? String(e.id.label) : ''
    };
  }
  function mhFetchJson(url) {
    const onServer = serverUrlFor(url);
    const direct = () => fetch(url, { cache: 'no-store' }).then((r) => {
      if (!r.ok) throw new Error('bad');
      return r.json();
    });
    const relay = () => fetch('https://api.allorigins.win/raw?url=' + encodeURIComponent(url)).then((r) => r.json());
    if (!onServer) return direct().catch(relay);
    return fetch(onServer, { cache: 'no-store' }).then((r) => {
      if (!r.ok) throw new Error('bad');
      return r.json();
    }).catch(direct).catch(relay);
  }
  function mhItunesSearchUrl(term, limit) {
    return 'https://itunes.apple.com/search?media=movie&entity=movie&limit=' + (limit || 24) + '&term=' + encodeURIComponent(term);
  }
  let mhPlayerEl = null;
  let mhVideoEl = null;
  let mhPTitleEl = null;
  let mhPNoteEl = null;
  let mhPFullEl = null;
  let mhPNow = null;
  function mhEnsurePlayer() {
    if (mhPlayerEl) return mhPlayerEl;
    mhPlayerEl = document.createElement('div');
    mhPlayerEl.className = 'mh-player';
    mhPlayerEl.hidden = true;
    mhVideoEl = document.createElement('video');
    mhVideoEl.controls = true;
    mhVideoEl.playsInline = true;
    mhVideoEl.setAttribute('playsinline', '');
    mhVideoEl.setAttribute('aria-label', 'Movie trailer player');
    mhPTitleEl = document.createElement('div');
    mhPTitleEl.className = 'mh-ptitle';
    mhPNoteEl = document.createElement('div');
    mhPNoteEl.className = 'mh-pnote';
    const actions = document.createElement('div');
    actions.className = 'mh-pactions';
    mhPFullEl = document.createElement('button');
    mhPFullEl.type = 'button';
    mhPFullEl.className = 'mh-pclose';
    mhPFullEl.textContent = 'Find full movie';
    mhPFullEl.addEventListener('click', () => { if (mhPNow) mhFindFull(mhPNow); });
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'mh-pclose';
    close.textContent = '\u00d7 Close player';
    close.addEventListener('click', mhClosePlayer);
    actions.appendChild(mhPFullEl);
    actions.appendChild(close);
    mhPlayerEl.appendChild(mhVideoEl);
    mhPlayerEl.appendChild(mhPTitleEl);
    mhPlayerEl.appendChild(mhPNoteEl);
    mhPlayerEl.appendChild(actions);
    if (moviesPanel) moviesPanel.appendChild(mhPlayerEl);
    return mhPlayerEl;
  }
  function mhClosePlayer() {
    if (mhVideoEl) {
      try { mhVideoEl.pause(); } catch (e) {}
      try { mhVideoEl.removeAttribute('src'); mhVideoEl.load(); } catch (e) {}
    }
    if (mhPlayerEl) mhPlayerEl.hidden = true;
  }
  function mhPlayUrl(url, m) {
    mhEnsurePlayer();
    mhPNow = m;
    mhPFullEl.hidden = false;
    mhPTitleEl.textContent = m.title + (m.year ? ' (' + m.year + ')' : '');
    mhPNoteEl.textContent = 'Official trailer \u00b7 press Find full movie to look for the whole film inside Xies';
    mhVideoEl.src = url;
    mhPlayerEl.hidden = false;
    const pr = mhVideoEl.play();
    if (pr && pr.catch) pr.catch(() => {});
  }
  function mhWatchYouTube(m, kind) {
    if (!m) return;
    mhClosePlayer();
    openMovies(false);
    const tab = activeTab();
    if (!tab) return;
    tab.title = String(m.title || 'Movie').slice(0, 32) + (kind === 'full' ? ' \u00b7 full movie' : ' \u00b7 trailer');
    loadYouTubeHub(tab, m.title + (m.year ? ' ' + m.year : '') + (kind === 'full' ? ' full movie' : ' official trailer'));
  }
  function mhFindFull(m) {
    if (!m) return;
    mhWatchFull(m);
  }
  let mhFullSeq = 0;
  function mhArchiveSearch(m) {
    const t = String(m.title || '').replace(/["()]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return Promise.resolve([]);
    const q = 'mediatype:movies AND title:("' + t + '")' + (m.year ? ' AND year:' + m.year : '');
    return mhFetch(mhArchiveUrl(q, 14, 'downloads desc')).then(mhDocs).then((docs) =>
      docs.filter((d) => !/trailer|teaser|clip|interview|scene|review|behind the scenes|soundtrack|featurette/i.test(d.title)).slice(0, 5));
  }
  function mhArchiveFile(id) {
    return mhFetchJson('https://archive.org/metadata/' + encodeURIComponent(id)).then((data) => {
      const files = (data && data.files) || [];
      let best = null;
      files.forEach((f) => {
        const name = String(f.name || '');
        const fmt = String(f.format || '');
        if (fmt === 'Thumbnail' || fmt === 'Metadata') return;
        if (!/\.mp4$/i.test(name) && !/mpeg-?4|h\.?264/i.test(fmt)) return;
        if (/\.ia\.mp4$/i.test(name) || /_512kb\.mp4$/i.test(name)) return;
        const size = Number(f.size) || 0;
        if (!best || size > best.size) {
          best = { url: 'https://archive.org/download/' + encodeURIComponent(id) + '/' + encodeURIComponent(name), size: size };
        }
      });
      return best;
    });
  }
  function mhPlayFullFile(file, m, doc) {
    mhEnsurePlayer();
    mhPNow = m;
    mhPTitleEl.textContent = m.title + (m.year ? ' (' + m.year + ')' : '');
    mhPNoteEl.textContent = 'Full movie \u00b7 playing inside Xies from the Internet Archive';
    mhPFullEl.hidden = false;
    mhPlayerEl.hidden = false;
    const srv = serverUrlFor(file);
    mhVideoEl.onerror = () => {
      if (srv && mhVideoEl.getAttribute('src') !== file) {
        mhVideoEl.src = file;
        const pr2 = mhVideoEl.play();
        if (pr2 && pr2.catch) pr2.catch(() => {});
        return;
      }
      mhVideoEl.onerror = null;
      mhPlayMovie(doc);
    };
    mhVideoEl.src = srv || file;
    const pr = mhVideoEl.play();
    if (pr && pr.catch) pr.catch(() => {});
  }
  function mhWatchFull(m) {
    if (!m) return;
    mhEnsurePlayer();
    mhFullSeq++;
    const seq = mhFullSeq;
    mhPNow = m;
    mhPFullEl.hidden = true;
    mhPTitleEl.textContent = m.title + (m.year ? ' (' + m.year + ')' : '');
    mhPNoteEl.textContent = 'Finding the full movie through the Xies Server\u2026';
    mhPlayerEl.hidden = false;
    try { mhVideoEl.pause(); } catch (e) {}
    mhArchiveSearch(m).then((docs) => {
      if (seq !== mhFullSeq) return;
      const doc = docs[0];
      if (!doc) throw new Error('none');
      return mhArchiveFile(doc.id).then((file) => {
        if (seq !== mhFullSeq) return;
        if (!file) throw new Error('nofile');
        mhPlayFullFile(file.url, m, doc);
      });
    }).catch(() => {
      if (seq !== mhFullSeq) return;
      if (m.preview) {
        mhPlayUrl(m.preview, m);
        mhPNoteEl.textContent = 'Trailer \u00b7 no free full copy came back, press Find full movie to try the whole film again';
      } else if (m.wiki) {
        mhWatchYouTube(m, 'trailer');
      } else {
        mhPNoteEl.textContent = 'No free full copy came back yet. Press Find full movie to try again.';
        mhPFullEl.hidden = false;
      }
    });
  }
  function mhWikiSearch(q) {
    const url = 'https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=' + encodeURIComponent(q + ' film') +
      '&gsrlimit=30&prop=pageimages|extracts|info&piprop=thumbnail&pithumbsize=600&exintro&explaintext&inprop=url&format=json&origin=*';
    return fetch(url).then((r) => r.json()).then((data) => {
      const pages = data && data.query && data.query.pages ? Object.keys(data.query.pages).map((k) => data.query.pages[k]) : [];
      const out = [];
      const seen = {};
      pages.forEach((p) => {
        if (!p || !p.title) return;
        if (seen[p.pageid]) return;
        seen[p.pageid] = 1;
        const raw = String(p.title);
        if (/(soundtrack|list of|discography|video game|television series|tv series|animated series|comics|comic book|character|album|franchise)/i.test(raw)) return;
        const desc = String(p.extract || '').replace(/\s+/g, ' ').trim();
        if (!desc) return;
        const isFilmPage = /\((?:[^)]*film|movie|[^)]*\d{4}[^)]*)\)/i.test(raw);
        if (!isFilmPage && !/film|movie|directed|starring|animated/i.test(desc)) return;
        if (/comic books published|comic book series/i.test(desc) && !/directed by|starring|film was released/i.test(desc.slice(0, 400))) return;
        if (/is a (?:superhero|fictional character|character) (?:in|from)/i.test(desc.slice(0, 120)) && !isFilmPage) return;
        const ymTitle = raw.match(/\((\d{4})/);
        const ymDesc = desc.match(/\b(19\d{2}|20\d{2})\b/);
        const title = raw.replace(/\s*\([^)]*\)\s*$/, '').replace(/\s*\((?:film|movie)\)\s*$/i, '').trim();
        out.push({
          id: 'wiki:' + p.pageid, title: title || raw, year: ymTitle ? ymTitle[1] : (ymDesc ? ymDesc[1] : ''), desc: desc.slice(0, 230),
          genre: '', rating: '', img: p.thumbnail && p.thumbnail.source ? String(p.thumbnail.source) : '',
          preview: '', apple: p.fullurl || '', wiki: 1
        });
      });
      return out;
    });
  }
  function mhWatch(m) {
    if (!m) return;
    mhWatchFull(m);
  }
  function mhPlayMovie(m) {
    if (!m) return;
    openMovies(false);
    const tab = activeTab();
    if (!tab) return;
    startEl.classList.remove('active');
    const url = 'https://archive.org/details/' + encodeURIComponent(m.id);
    tab.loadSeq++;
    tab.gameFrame = false;
    tab.loading = false;
    tab.title = String(m.title || 'Movie').slice(0, 40);
    tab.rawHtml = null;
    tab.pageUrl = url;
    tab.history = [url];
    tab.index = 0;
    loadEmbed(tab, embedUrl('https://archive.org/embed/' + encodeURIComponent(m.id)));
    renderTabs();
    if (tab.id === activeId) activateTab(tab.id);
    else syncChrome();
    if (mhNote) mhNote.textContent = 'Playing ' + m.title + ' \u00b7 streamed inside Xies from the Internet Archive';
  }
  function mhPosterCard(m, eager) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mh-card';
    b.setAttribute('aria-label', 'Watch ' + m.title);
    const thumb = document.createElement('div');
    thumb.className = 'mh-thumb';
    const img = document.createElement('img');
    img.loading = eager ? 'eager' : 'lazy';
    img.alt = '';
    const onServerImg = serverUrlFor(m.img);
    img.src = onServerImg || m.img;
    img.addEventListener('error', () => {
      if (onServerImg && img.src !== m.img) { img.src = m.img; return; }
      img.style.display = 'none';
    });
    thumb.appendChild(img);
    if (m.rating) {
      const rb = document.createElement('span');
      rb.className = 'mh-badge rate';
      rb.textContent = '\u2605 ' + m.rating;
      thumb.appendChild(rb);
    }
    const play = document.createElement('span');
    play.className = 'mh-play';
    play.textContent = '\u25b6';
    thumb.appendChild(play);
    const strong = document.createElement('strong');
    strong.textContent = m.title;
    const small = document.createElement('small');
    small.textContent = (m.year ? m.year + ' \u00b7 ' : '') + (m.genre || 'Movie');
    b.appendChild(thumb);
    b.appendChild(strong);
    b.appendChild(small);
    b.addEventListener('click', () => mhWatch(m));
    return b;
  }
  function mhRenderHero() {
    if (!mhHero) return;
    mhHero.textContent = '';
    if (!mhFeatured.length) {
      mhHero.innerHTML = '<div class="mh-loading">Loading movies\u2026</div>';
      return;
    }
    const m = mhFeatured[mhFeatureIdx % mhFeatured.length];
    const back = document.createElement('div');
    back.className = 'mh-backdrop';
    back.style.backgroundImage = 'url("' + (serverUrlFor(m.img) || m.img) + '")';
    const shade = document.createElement('div');
    shade.className = 'mh-shade';
    const inr = document.createElement('div');
    inr.className = 'mh-hero-in';
    const poster = document.createElement('img');
    poster.className = 'mh-poster';
    poster.alt = '';
    poster.src = serverUrlFor(m.img) || m.img;
    poster.addEventListener('error', () => {
      if (poster.src !== m.img) { poster.src = m.img; return; }
      poster.style.visibility = 'hidden';
    });
    const txtw = document.createElement('div');
    txtw.className = 'mh-hero-txt';
    const meta = document.createElement('div');
    meta.className = 'mh-meta';
    const b1 = document.createElement('span');
    b1.className = 'mh-badge';
    b1.textContent = m.year || 'Feature film';
    meta.appendChild(b1);
    const b2 = document.createElement('span');
    b2.className = 'mh-badge';
    b2.textContent = m.genre || 'Movie';
    meta.appendChild(b2);
    const b3 = document.createElement('span');
    b3.className = 'mh-badge';
    b3.textContent = m.rating || 'HD';
    meta.appendChild(b3);
    if (m.rating) {
      const b4 = document.createElement('span');
      b4.className = 'mh-badge rate';
      b4.textContent = '\u2605 ' + m.rating;
      meta.appendChild(b4);
    }
    const h = document.createElement('h2');
    h.className = 'mh-title';
    h.textContent = m.title;
    const desc = document.createElement('p');
    desc.className = 'mh-desc';
    desc.textContent = m.desc || 'Watch the full movie free inside Xies.';
    const watch = document.createElement('button');
    watch.type = 'button';
    watch.className = 'mh-watch';
    watch.textContent = '\u25b6 Watch';
    watch.addEventListener('click', () => mhWatch(m));
    const full = document.createElement('button');
    full.type = 'button';
    full.className = 'mh-watch alt';
    full.textContent = 'Find full movie';
    full.addEventListener('click', () => mhFindFull(m));
    const acts = document.createElement('div');
    acts.className = 'mh-actions';
    acts.appendChild(watch);
    acts.appendChild(full);
    txtw.appendChild(meta);
    txtw.appendChild(h);
    txtw.appendChild(desc);
    txtw.appendChild(acts);
    inr.appendChild(poster);
    inr.appendChild(txtw);
    mhHero.appendChild(back);
    mhHero.appendChild(shade);
    mhHero.appendChild(inr);
    if (mhFeatured.length > 1) {
      const dots = document.createElement('div');
      dots.className = 'mh-dots';
      mhFeatured.forEach((f, i) => {
        const d = document.createElement('button');
        d.type = 'button';
        d.className = 'mh-dot' + (i === mhFeatureIdx ? ' on' : '');
        d.setAttribute('aria-label', 'Featured movie ' + (i + 1));
        d.addEventListener('click', () => { mhFeatureIdx = i; mhRenderHero(); });
        dots.appendChild(d);
      });
      mhHero.appendChild(dots);
    }
  }
  function mhRenderRows(rows) {
    if (!mhRows) return;
    mhRows.textContent = '';
    rows.forEach((r, ri) => {
      if (!r.items.length) return;
      const sec = document.createElement('section');
      const title = document.createElement('h3');
      title.className = 'mh-row-title';
      title.textContent = r.title;
      const strip = document.createElement('div');
      strip.className = r.grid ? 'mh-grid' : 'mh-strip';
      r.items.forEach((m, mi) => strip.appendChild(mhPosterCard(m, ri === 0 && !r.grid && mi < 10)));
      sec.appendChild(title);
      sec.appendChild(strip);
      mhRows.appendChild(sec);
    });
  }
  function mhRenderChips() {
    if (!mhChips) return;
    mhChips.textContent = '';
    MH_GENRES.forEach((g) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mh-chip' + (mhGenre === g[1] && !mhQuery ? ' on' : '');
      b.textContent = g[0];
      b.addEventListener('click', () => {
        mhQuery = '';
        mhGenre = g[1];
        if (mhSearch) mhSearch.value = '';
        mhLoadHome();
      });
      mhChips.appendChild(b);
    });
  }
  function mhLoadingNote(text) {
    if (mhRows) {
      mhRows.textContent = '';
      const d = document.createElement('div');
      d.className = 'mh-loading';
      d.textContent = text;
      mhRows.appendChild(d);
    }
  }
  function mhLoadHome() {
    moviesHubStyle();
    const seq = ++mhSeq;
    mhRenderChips();
    if (mhNote) mhNote.textContent = 'Loading popular movies\u2026';
    if (mhRows) mhRows.textContent = '';
    if (mhHero) mhHero.textContent = '';
    const heroBox = document.createElement('div');
    heroBox.className = 'mh-loading';
    heroBox.textContent = 'Loading movies\u2026';
    if (mhHero) mhHero.appendChild(heroBox);
    const genre = mhGenre;
    const feed = (gid, n) => mhFetchJson('https://itunes.apple.com/us/rss/topmovies/limit=' + (n || 25) + (gid ? '/genre=' + gid : '') + '/json')
      .then((data) => (data && data.feed && data.feed.entry ? data.feed.entry : []).map(mhFromRss).filter(Boolean))
      .catch(() => []);
    const topJob = feed(genre, 50);
    const rowDefs = genre ? [] : [
      ['Action & Adventure', '4401'],
      ['Comedy', '4404'],
      ['Kids & Family', '4407'],
      ['Sci-Fi & Fantasy', '4411']
    ];
    const rowJobs = rowDefs.map((r) => feed(r[1], 16).then((items) => ({ title: r[0], items: items })));
    Promise.all([topJob, Promise.all(rowJobs)]).then((res) => {
      if (seq !== mhSeq || !moviesHubOn) return;
      const trend = res[0] || [];
      const rowResults = res[1] || [];
      if (!trend.length) {
        mhFeatured = [];
        mhRenderHero();
        mhLoadingNote('No movies came back. Check the connection or try again.');
        if (mhNote) mhNote.textContent = 'The movie list did not load. Tap a genre or try again in a moment.';
        return;
      }
      mhFeatured = trend.slice(0, 5);
      mhFeatureIdx = 0;
      mhRenderHero();
      const rows = [{ title: (genre ? mhGenreLabel(genre) + ' Movies' : 'Trending Movies'), items: trend }].concat(rowResults.filter((r) => r.items.length));
      mhRenderRows(rows);
      if (mhNote) mhNote.textContent = 'Popular movies from the iTunes Store \u00b7 Watch plays the official trailer \u00b7 Find full movie searches the whole film inside Xies';
      mhAutoHero();
    });
  }
  function mhAutoHero() {
    if (mhHeroTimer) { clearInterval(mhHeroTimer); mhHeroTimer = null; }
    if (!moviesHubOn || mhFeatured.length < 2) return;
    mhHeroTimer = setInterval(() => {
      if (!moviesHubOn) { clearInterval(mhHeroTimer); mhHeroTimer = null; return; }
      mhFeatureIdx = (mhFeatureIdx + 1) % mhFeatured.length;
      mhRenderHero();
    }, 7000);
  }
  function mhLoadSearch(q) {
    moviesHubStyle();
    const seq = ++mhSeq;
    mhRenderChips();
    if (mhNote) mhNote.textContent = 'Searching movies for \u201c' + q + '\u201d\u2026';
    if (mhRows) mhRows.textContent = '';
    if (mhHero) mhHero.textContent = '';
    const box = document.createElement('div');
    box.className = 'mh-loading';
    box.textContent = 'Searching movies\u2026';
    if (mhHero) mhHero.appendChild(box);
    if (mhHeroTimer) { clearInterval(mhHeroTimer); mhHeroTimer = null; }
    mhWikiSearch(q).catch(() => []).then((items) => {
      if (seq !== mhSeq || !moviesHubOn) return;
      if (!items.length) {
        mhFeatured = [];
        mhRenderHero();
        mhLoadingNote('No movies matched \u201c' + q + '\u201d. Try fewer words or another spelling.');
        if (mhNote) mhNote.textContent = 'Search finds almost every movie, then plays it inside Xies';
        return;
      }
      mhFeatured = items.slice(0, 4);
      mhFeatureIdx = 0;
      mhRenderHero();
      mhRenderRows([{ title: items.length + ' result' + (items.length === 1 ? '' : 's') + ' for \u201c' + q + '\u201d', items: items, grid: true }]);
      if (mhNote) mhNote.textContent = 'Press a poster to watch the trailer inside Xies \u00b7 ' + items.length + ' found';
      mhAutoHero();
    });
  }
  function closeMoviesHub() {
    moviesHubOn = false;
    if (mhHeroTimer) { clearInterval(mhHeroTimer); mhHeroTimer = null; }
    if (moviesPanel) {
      moviesPanel.classList.remove('show');
      moviesPanel.setAttribute('aria-hidden', 'true');
      moviesPanel.hidden = true;
    }
  }
  function openMovies(open) {
    if (!moviesPanel) return;
    if (!open) { closeMoviesHub(); return; }
    moviesHubStyle();
    moviesPanel.hidden = false;
    moviesPanel.classList.add('show');
    moviesPanel.setAttribute('aria-hidden', 'false');
    moviesHubOn = true;
    if (!mhRows || !mhRows.children.length) mhLoadHome();
    else mhAutoHero();
  }
  if (moviesClose) moviesClose.addEventListener('click', () => openMovies(false));
  if (moviesPanel) moviesPanel.addEventListener('click', (e) => { if (e.target === moviesPanel) openMovies(false); });
  if (mhForm) mhForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = mhSearch ? mhSearch.value.trim() : '';
    if (!q) { mhQuery = ''; mhLoadHome(); return; }
    mhQuery = q;
    mhLoadSearch(q);
  });
  if (mhSearch) mhSearch.addEventListener('input', () => {
    if (!mhSearch.value.trim() && mhQuery) { mhQuery = ''; mhLoadHome(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && moviesHubOn) { e.preventDefault(); openMovies(false); }
  });

  buildBgSwatches();
  loadSavedBackground();
  syncAiTuning();
  prefetchQuickLinks();

  renderReviews();
  syncReviewChoices();

  aiRender();

  cookieAccept.addEventListener('click', () => {
    saveCookieChoice('accepted');
    rcWireEmail();
  });
  cookieDecline.addEventListener('click', () => saveCookieChoice('declined'));

  function showSlash() {
    if (!slashEl) return;
    slashEl.classList.remove('show');
    void slashEl.offsetWidth;
    slashEl.classList.add('show');
    if (slashTimer) clearTimeout(slashTimer);
    slashTimer = setTimeout(() => {
      slashEl.classList.remove('show');
      slashTimer = null;
    }, 900);
  }

  const startNoteEl = document.querySelector('.start-note');
  if (startNoteEl) {
    startNoteEl.textContent = 'Xies is completely free forever \u2014 $0, no account, no payments. Ads and trackers are filtered out by default. Tap AI for homework help.';
  }

  // ===== ReCloak, looper, daily access and Developer tools =====
  const RC_SEED = 'XIES-FREEMILK-RECLOAK-2026';
  // One permanent owner code (enter it with your email to unlock everything, any day).
  const RC_OWNER_CODE = 'ELWLD5HLMY5QTPE';
  const RC_OWNER_EMAILS = [
    'mymythosss@gmail.com',
    'rb386401@princetonisd.net',
    'sj320624@princetonisd.net',
    't0uchgrass4102@gmail.com',
    't0uchgrass.4102@gmail.com'
  ];
  const RC_PRESETS = {
    classlink: { title: 'ClassLink', url: 'https://launchpad.classlink.com/', logo: 'C', color: '#2563eb' },
    forms: { title: 'Google Forms', url: 'https://docs.google.com/forms/u/0/', logo: 'F', color: '#673ab7' },
    ixl: { title: 'IXL | Math, Language Arts, Science, Social Studies, and Spanish', url: 'https://www.ixl.com/', logo: 'IXL', color: '#0aa3a3' },
    edpuzzle: { title: 'Edpuzzle', url: 'https://edpuzzle.com/', logo: 'E', color: '#f59e0b' },
    blooket: { title: 'Blooket', url: 'https://www.blooket.com/', logo: 'B', color: '#06b6d4' },
    gimkit: { title: 'Gimkit', url: 'https://www.gimkit.com/', logo: 'G', color: '#8b5cf6' },
    kahoot: { title: 'Kahoot!', url: 'https://kahoot.it/', logo: 'K', color: '#7c3aed' },
    classroom: { title: 'Classes', url: 'https://classroom.google.com/', logo: 'C', color: '#0f9d58' },
    custom: null
  };
  const RC_TIERS = {
    A: { label: 'Locked · everything unlimited (developer emails only)', days: 0, all: true },
    B: { label: 'Everything for 1 year · a little limited · no dev tools', days: 365, all: true },
    C: { label: 'Limited for 1 week · no dev tools', days: 7, all: true },
    D: { label: 'Very limited for 1 day · no Re-cloak or Looper', days: 1, all: false },
    E: { label: 'Limited for 30 days', days: 30, all: true },
    F: { label: 'View only for 1 day · no AI, no Re-cloak or Looper', days: 1, all: false, ai: false }
  };
  const RC_TIER_LETTERS = ['B', 'C', 'D', 'F'];
  const RC_DAY_MS = 86400000;
  const RC_KEYS = {
    cloak: 'xies_rc_cloak',
    access: 'xies_rc_access',
    email: 'xies_rc_email',
    people: 'xies_rc_people',
    dev: 'xies_rc_dev',
    accounts: 'xies_rc_accounts',
    blacklist: 'xies_rc_blacklist',
    rejoin: 'xies_rc_rejoin'
  };
  const rc = {
    cloak: { on: false, title: RC_PRESETS.classlink.title, url: RC_PRESETS.classlink.url, logo: RC_PRESETS.classlink.logo, color: RC_PRESETS.classlink.color, all: true },
    access: null,
    devUnlocked: false,
    loopBlob: null,
    loopUrl: '',
    recorder: null,
    recStream: null,
    recChunks: [],
    recTimer: null,
    recSeconds: 0
  };
  (function () {
    try {
      const saved = JSON.parse(storageGet(RC_KEYS.cloak) || 'null');
      if (saved && typeof saved === 'object') {
        rc.cloak = {
          on: saved.on === true,
          title: String(saved.title || rc.cloak.title).slice(0, 80),
          url: String(saved.url || rc.cloak.url).slice(0, 300),
          logo: String(saved.logo || rc.cloak.logo).replace(/[^A-Za-z0-9]/g, '').slice(0, 3) || 'X',
          color: /^#[0-9a-fA-F]{6}$/.test(saved.color || '') ? saved.color : rc.cloak.color,
          all: saved.all !== false
        };
      }
      if (storageGet('xies_rc_cloak_off100') !== '1') {
        storageSet('xies_rc_cloak_off100', '1');
        if (rc.cloak.on) {
          rc.cloak.on = false;
          storageSet(RC_KEYS.cloak, JSON.stringify(rc.cloak));
        }
      }
    } catch (e) {}
    try { rc.devUnlocked = sessionStorage.getItem(RC_KEYS.dev) === '1'; } catch (e) {}
  })();

  const rcEl = (id) => document.getElementById(id);
  const rcJoinLock = rcEl('joinLock');
  const rcJoinForm = rcEl('joinForm');
  const rcJoinEmailInput = rcEl('joinEmail');
  const rcJoinCodeInput = rcEl('joinCode');
  const rcJoinMsg = rcEl('joinMsg');
  const rcRecloakPanel = rcEl('recloakPanel');
  const rcRecloakClose = rcEl('recloakClose');
  const rcRecloakBtn = rcEl('recloakBtn');
  const rcExploreRecloak = rcEl('exploreRecloak');
  const rcLooperBtn = rcEl('looperBtn');
  const rcExploreLooper = rcEl('exploreLooper');
  const rcDevRow = rcEl('devRow');
  const rcDevToolsBtn = rcEl('devToolsBtn');
  const rcLockNowBtn = rcEl('lockNowBtn');
  const rcRecloakRow = rcEl('recloakRow');
  const rcLooperRow = rcEl('looperRow');
  const rcPresets = rcEl('rcPresets');
  const rcUrlInput = rcEl('rcUrl');
  const rcTitleInput = rcEl('rcTitle');
  const rcLogoInput = rcEl('rcLogo');
  const rcColorInput = rcEl('rcColor');
  const rcAllInput = rcEl('rcAll');
  const rcOnInput = rcEl('rcOn');
  const rcApplyBtn = rcEl('rcApply');
  const rcLooperPanel = rcEl('looperPanel');
  const rcLooperClose = rcEl('looperClose');
  const rcLoopRec = rcEl('loopRec');
  const rcLoopUpload = rcEl('loopUpload');
  const rcLoopFile = rcEl('loopFile');
  const rcLoopNote = rcEl('loopNote');
  const rcLoopStart = rcEl('loopStart');
  const rcLoopClear = rcEl('loopClear');
  const rcLooperCover = rcEl('looperCover');
  const rcLoopBadge = rcEl('loopBadge');
  const rcLoopTitle = rcEl('loopTitle');
  const rcLoopUrl = rcEl('loopUrl');
  const rcLoopPill = rcEl('loopPill');
  const rcLoopVideo = rcEl('loopVideo');
  const rcLoopImg = rcEl('loopImg');
  const rcLoopExit = rcEl('loopExit');
  const rcDevPanel = rcEl('devPanel');
  const rcDevClose = rcEl('devClose');
  const rcDevToday = rcEl('devToday');
  const rcDevDate = rcEl('devDate');
  const rcDevOwner = rcEl('devOwner');
  const rcDevCodes = rcEl('devCodes');
  const rcDevPersonEmail = rcEl('devPersonEmail');
  const rcDevPersonTier = rcEl('devPersonTier');
  const rcDevPersonDays = rcEl('devPersonDays');
  const rcDevPersonAdd = rcEl('devPersonAdd');
  const rcDevPeople = rcEl('devPeople');
  const rcDevPeopleSearch = rcEl('devPeopleSearch');
  const rcDevAccounts = rcEl('devAccounts');
  const rcDevJoined = rcEl('devJoined');
  const rcDevJoinedRefresh = rcEl('devJoinedRefresh');
  const rcDevMsgAll = rcEl('devMsgAll');
  const rcDevMsgAllSend = rcEl('devMsgAllSend');
  const rcDevMsgNote = rcEl('devMsgNote');
  const rcDevMsgTest = rcEl('devMsgTest');
  const rcDevCmd = rcEl('devCmd');
  const rcDevCmdRun = rcEl('devCmdRun');
  const rcDevCmdNote = rcEl('devCmdNote');
  const rcDevFlash = rcEl('devFlashText');
  const rcDevFlashSend = rcEl('devFlashSend');
  const rcDevConfetti = rcEl('devConfetti');
  const rcDevCopyReport = rcEl('devCopyReport');
  const rcDevBlacklistEmail = rcEl('devBlacklistEmail');
  const rcDevBlacklistTier = rcEl('devBlacklistTier');
  const rcDevBlacklistAdd = rcEl('devBlacklistAdd');
  const rcDevBlacklist = rcEl('devBlacklist');
  const rcDevRejoin = rcEl('devRejoin');
  const rcDevLock = rcEl('devLock');
  const rcDevNote = rcEl('devNote');
  const rcDevGate = rcEl('devGate');
  const rcDevGateForm = rcEl('devGateForm');
  const rcDevGateInput = rcEl('devGateInput');
  const rcDevGateCancel = rcEl('devGateCancel');
  const rcDevGateMsg = rcEl('devGateMsg');

  function rcDayStr(d) {
    const x = d || new Date();
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  }
  function rcHash32(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rcDailyNumber(d) {
    return String(100000 + (rcHash32(RC_SEED + '|' + rcDayStr(d)) % 900000));
  }
  // Instant codes: a new code is made on the spot and changes every 5 minutes (never the
  // same code all day) but gives the same access: B, C, D and F.
  function rcInstantNumber(ms) {
    const t = new Date(typeof ms === 'number' ? ms : Date.now());
    const slot = t.getUTCFullYear() + '-' + t.getUTCMonth() + '-' + t.getUTCDate() + '-' + t.getUTCHours() + '-' + Math.floor(t.getUTCMinutes() / 5);
    return String(100000 + (rcHash32(RC_SEED + '|now|' + slot) % 900000));
  }
  function rcCheckCode(raw) {
    const s = String(raw || '').trim().toUpperCase().replace(/[\s\-_.]+/g, '');
    if (!s) return null;
    const today = rcDailyNumber();
    const yest = rcDailyNumber(new Date(Date.now() - RC_DAY_MS));
    const nowNum = rcInstantNumber();
    const prevNum = rcInstantNumber(Date.now() - 5 * 60 * 1000);
    if (s === RC_OWNER_CODE) return { owner: true, tier: 'A' };
    if (s === today || s === yest || s === nowNum || s === prevNum) return { owner: true, tier: 'A' };
    const m = s.match(/^(\d{6})([BCDF])$/);
    if (!m || (m[1] !== today && m[1] !== yest && m[1] !== nowNum && m[1] !== prevNum)) return null;
    return { owner: false, tier: m[2], day: m[1] === today ? 'today' : 'yesterday' };
  }
  function rcOwnerEmails() {
    return RC_OWNER_EMAILS.map((e) => String(e || '').trim().toLowerCase()).filter(Boolean);
  }
  function rcGmailKey(email) {
    const e = String(email || '').trim().toLowerCase();
    const at = e.indexOf('@');
    if (at < 1) return '';
    const local = e.slice(0, at);
    const domain = e.slice(at + 1);
    if (domain !== 'gmail.com' && domain !== 'googlemail.com') return '';
    return local.split('+')[0].replace(/\./g, '') + '@gmail.com';
  }
  function rcIsOwnerEmail(email) {
    const e = String(email || '').trim().toLowerCase();
    const owners = rcOwnerEmails();
    if (owners.indexOf(e) !== -1) return true;
    const key = rcGmailKey(e);
    if (!key) return false;
    return owners.some((o) => rcGmailKey(o) === key);
  }
  function rcEmail() {
    try { return String(storageGet(RC_KEYS.email) || '').trim().toLowerCase(); } catch (e) { return ''; }
  }
  function rcSaveEmail(email) {
    storageSet(RC_KEYS.email, String(email || '').trim().toLowerCase());
  }
  function rcGetAccess() {
    let a = null;
    try { a = JSON.parse(storageGet(RC_KEYS.access) || 'null'); } catch (e) { a = null; }
    if (!a || !RC_TIERS[a.tier]) return null;
    if (a.expiresAt && Date.now() >= a.expiresAt) {
      storageSet(RC_KEYS.access, '');
      return null;
    }
    return a;
  }
  function rcGrantAccess(tier, source, label, expiresAt) {
    const t = RC_TIERS[tier] ? tier : 'D';
    let exp = expiresAt || 0;
    if (!exp) {
      const info = RC_TIERS[t];
      if (info.hours) exp = Date.now() + info.hours * 3600000;
      else if (info.days) exp = Date.now() + info.days * RC_DAY_MS;
    }
    const ownerMail = typeof rcIsOwnerEmail === 'function' && rcIsOwnerEmail(rcEmail());
    if (ownerMail) exp = 0;
    rc.access = { tier: t, source: source, label: label || '', at: Date.now(), expiresAt: exp };
    storageSet(RC_KEYS.access, JSON.stringify(rc.access));
    rcApplyAccess();
    if (cookieChoice === 'accepted') rcWireEmail();
  }
  function rcReadPeople() {
    let list = [];
    try { list = JSON.parse(storageGet(RC_KEYS.people) || '[]'); } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [];
    return list.filter((p) => p && p.email && RC_TIERS[p.tier]);
  }
  function rcSavePeople(list) {
    storageSet(RC_KEYS.people, JSON.stringify(list));
  }
  function rcLeftText(exp) {
    if (!exp) return 'until stopped';
    const ms = exp - Date.now();
    if (ms <= 0) return 'expired';
    const days = Math.floor(ms / RC_DAY_MS);
    const hours = Math.max(1, Math.ceil((ms % RC_DAY_MS) / 3600000));
    return days > 0 ? (days + ' day' + (days === 1 ? '' : 's') + ' left') : (hours + ' hour' + (hours === 1 ? '' : 's') + ' left');
  }
  async function rcServerPeoplePush() {
    const srv = serverBase();
    if (!srv) return;
    try {
      await fetch(srv + '/people', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emails: rcReadPeople() })
      });
    } catch (e) {}
  }
  async function rcServerPeopleGet() {
    const srv = serverBase();
    if (!srv) return null;
    try {
      const res = await fetch(srv + '/people', { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || !Array.isArray(data.emails)) return null;
      return data.emails.filter((p) => p && p.email && RC_TIERS[p.tier]);
    } catch (e) {
      return null;
    }
  }
  function rcReadAccounts() {
    let list = [];
    try { list = JSON.parse(storageGet(RC_KEYS.accounts) || '[]'); } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [];
    return list.filter((p) => p && p.email);
  }
  function rcSaveAccounts(list) {
    storageSet(RC_KEYS.accounts, JSON.stringify((list || []).slice(0, 300)));
  }
  function rcMergeAccounts(a, b) {
    const map = {};
    (a || []).concat(b || []).forEach((p) => {
      if (!p || !p.email) return;
      const key = String(p.email).toLowerCase();
      const prev = map[key];
      if (!prev || (Number(p.acceptedAt) || 0) > (Number(prev.acceptedAt) || 0)) map[key] = p;
    });
    return Object.keys(map).map((k) => map[k]).sort((x, y) => (Number(y.acceptedAt) || 0) - (Number(x.acceptedAt) || 0)).slice(0, 300);
  }
  async function rcServerAccountsPush(rec) {
    const srv = serverBase();
    if (!srv) return;
    try {
      await fetch(srv + '/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accounts: [rec] })
      });
    } catch (e) {}
  }
  async function rcServerAccountsGet() {
    const srv = serverBase();
    if (!srv) return null;
    try {
      const res = await fetch(srv + '/accounts', { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      return data && Array.isArray(data.accounts) ? data.accounts.filter((p) => p && p.email) : null;
    } catch (e) {
      return null;
    }
  }
  function rcWireEmail() {
    const email = rcEmail();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    const a = rcGetAccess();
    const rec = {
      email: email,
      dev: !!(rcIsOwnerEmail(email) || (a && a.source === 'owner')),
      tier: a ? a.tier : '',
      source: a ? (a.source || '') : '',
      acceptedAt: Date.now()
    };
    rcSaveAccounts(rcMergeAccounts([rec], rcReadAccounts()));
    rcServerAccountsPush(rec);
    if (rcPanelIsOpen(rcDevPanel)) rcRenderAccounts();
  }
  // ===== Who joined Xies, online or offline, and messages from the owner =====
  const XIES_MSG_TOPIC = 'xies-t0uchgrass-4102-notes';
  function xiesAgo(t) {
    const ms = Date.now() - Number(t || 0);
    if (!t) return 'never';
    if (ms < 60000) return 'just now';
    const m = Math.floor(ms / 60000);
    if (m < 60) return m + ' min ago';
    const h = Math.floor(m / 60);
    if (h < 24) return h + ' hour' + (h === 1 ? '' : 's') + ' ago';
    const d = Math.floor(h / 24);
    return d + ' day' + (d === 1 ? '' : 's') + ' ago';
  }
  function xiesRecordEmail(email, source) {
    const e = String(email || '').toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return;
    const a = rcGetAccess();
    const rec = {
      email: e,
      dev: rcIsOwnerEmail(e),
      tier: a ? a.tier : '',
      source: source || 'join',
      acceptedAt: Date.now()
    };
    rcSaveAccounts(rcMergeAccounts([rec], rcReadAccounts()));
    rcServerAccountsPush(rec);
    if (rcPanelIsOpen(rcDevPanel)) { rcRenderAccounts(); rcRenderJoined(); }
  }
  async function xiesPresencePush() {
    const email = rcEmail();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    xiesRecordEmail(email, 'heartbeat');
  }
  async function xiesPresencePull() {
    const remote = await rcServerAccountsGet();
    if (remote && remote.length) rcSaveAccounts(rcMergeAccounts(remote, rcReadAccounts()));
    return rcReadAccounts();
  }
  function xiesPresenceTick() {
    try {
      if (document.visibilityState === 'hidden') return;
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rcEmail())) xiesPresencePush();
    } catch (e) {}
  }
  function xiesMsgSeenGet() {
    try { return Number(storageGet('xies_msg_seen') || '0') || 0; } catch (e) { return 0; }
  }
  function xiesMsgSeenSet(t) {
    try { storageSet('xies_msg_seen', String(t)); } catch (e) {}
  }
  let xiesMsgEcho = { k: '', at: 0 };
  function xiesMsgKind(text) {
    const t = String(text || '');
    if (t.indexOf('flash~') === 0) return { kind: 'flash', text: t.slice(6) };
    if (t.indexOf('confetti~') === 0) return { kind: 'confetti', text: '' };
    return { kind: 'banner', text: t };
  }
  function xiesShowFlash(text) {
    try {
      let box = document.getElementById('xiesFlash');
      if (!box) {
        box = document.createElement('div');
        box.id = 'xiesFlash';
        box.style.cssText = 'position:fixed;inset:0;z-index:2147483601;display:grid;place-items:center;padding:24px;background:rgba(8,5,18,.88);color:#fff;font:800 clamp(1.5rem,6vw,3.4rem)/1.15 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;text-align:center;cursor:pointer;overflow-wrap:anywhere';
        box.addEventListener('click', () => { try { box.remove(); } catch (e) {} });
        (document.body || document.documentElement).appendChild(box);
      }
      box.textContent = String(text || '');
      if (window.__xiesFlashT) clearTimeout(window.__xiesFlashT);
      window.__xiesFlashT = setTimeout(() => { try { box.remove(); } catch (e) {} }, 6000);
    } catch (e) {}
  }
  function xiesShowConfetti() {
    try {
      const host = document.createElement('div');
      host.id = 'xiesConfetti';
      host.style.cssText = 'position:fixed;inset:0;z-index:2147483599;pointer-events:none;overflow:hidden';
      if (!document.getElementById('xiesConfettiCss')) {
        const st = document.createElement('style');
        st.id = 'xiesConfettiCss';
        st.textContent = '@keyframes xiesFall{to{transform:translateY(112vh) rotate(720deg);opacity:.25}}';
        document.head.appendChild(st);
      }
      const colors = ['#a855f7', '#f472b6', '#fde047', '#38bdf8', '#34d399', '#fb923c'];
      for (let i = 0; i < 60; i++) {
        const p = document.createElement('i');
        p.style.cssText = 'position:absolute;top:-20px;left:' + (Math.random() * 100).toFixed(1) + '%;width:10px;height:14px;border-radius:2px;background:' + colors[i % colors.length] + ';opacity:.95';
        p.style.setProperty('animation', 'xiesFall ' + (1.6 + Math.random() * 1.4).toFixed(2) + 's linear ' + (Math.random() * 0.5).toFixed(2) + 's forwards', 'important');
        p.style.setProperty('transform', 'rotate(' + Math.floor(Math.random() * 360) + 'deg)', 'important');
        host.appendChild(p);
      }
      (document.body || document.documentElement).appendChild(host);
      setTimeout(() => { try { host.remove(); } catch (e) {} }, 3600);
    } catch (e) {}
  }
  function xiesApplyMessage(to, text, local) {
    const me = rcEmail();
    if (to !== 'all' && to !== me) return;
    const k = xiesMsgKind(text);
    const echo = to + '|' + String(text || '');
    if (!local && xiesMsgEcho.k === echo && Date.now() - xiesMsgEcho.at < 12000) return;
    if (local) xiesMsgEcho = { k: echo, at: Date.now() };
    if (k.kind === 'confetti') xiesShowConfetti();
    else if (k.kind === 'flash') xiesShowFlash(k.text);
    else if (k.text) xiesShowMessage(k.text);
  }
  async function xiesSendMessage(to, text, kind) {
    const msg = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 140);
    const target = String(to || 'all').trim().toLowerCase() || 'all';
    const k = kind === 'flash' ? 'flash' : kind === 'confetti' ? 'confetti' : '';
    if (!msg && k !== 'confetti') return false;
    const wire = k === 'confetti' ? 'confetti~' : (k === 'flash' ? 'flash~' : '') + msg;
    // It shows on this device the moment it is sent and in every other Xies tab here, with no wait.
    try { xiesApplyMessage(target, wire, true); } catch (e) {}
    try { storageSet('xies_msg_local', JSON.stringify({ to: target, text: wire, at: Date.now() })); } catch (e) {}
    let ok = false;
    try {
      const r = await fetch('https://ntfy.sh/' + XIES_MSG_TOPIC, { method: 'POST', body: target + '|' + wire });
      ok = r.ok;
    } catch (e) {}
    if (!ok) {
      // If the normal send is blocked, a no-CORS send still delivers the message to other devices.
      try {
        await fetch('https://ntfy.sh/' + XIES_MSG_TOPIC, { method: 'POST', mode: 'no-cors', body: target + '|' + wire });
        ok = true;
      } catch (e) {}
    }
    try {
      const list = JSON.parse(storageGet('xies_msg_sent') || '[]');
      list.unshift({ to: target, text: wire, at: Date.now(), ok: ok });
      storageSet('xies_msg_sent', JSON.stringify(list.slice(0, 12)));
    } catch (e) {}
    return ok;
  }
  window.addEventListener('storage', (e) => {
    try {
      if (!e || e.key !== 'xies_msg_local' || !e.newValue) return;
      const d = JSON.parse(e.newValue);
      if (d && d.to && d.text) xiesApplyMessage(String(d.to), String(d.text), false);
    } catch (err) {}
  });
  function xiesShowMessage(text) {
    try {
      let box = document.getElementById('xiesMsgBanner');
      if (!box) {
        box = document.createElement('div');
        box.id = 'xiesMsgBanner';
        box.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:2147483600;max-width:min(92vw,480px);padding:12px 14px;border-radius:14px;border:1px solid #2a3650;background:#101a2e;color:#f1f5ff;font:600 .86rem/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;box-shadow:0 18px 40px rgba(0,0,0,.45);display:flex;gap:10px;align-items:flex-start';
        const sp = document.createElement('span');
        sp.id = 'xiesMsgBannerText';
        sp.style.cssText = 'flex:1;overflow-wrap:anywhere';
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = '×';
        b.setAttribute('aria-label', 'Dismiss message');
        b.style.cssText = 'appearance:none;border:0;background:transparent;color:#93a0b8;font-size:1.1rem;cursor:pointer;padding:0 2px';
        b.addEventListener('click', () => { try { box.remove(); } catch (e) {} });
        box.appendChild(sp);
        box.appendChild(b);
        (document.body || document.documentElement).appendChild(box);
      }
      const tx = document.getElementById('xiesMsgBannerText');
      if (tx) tx.textContent = 'Message from the Xies owner: ' + String(text || '');
    } catch (e) {}
  }
  let xiesMsgChecking = false;
  async function xiesCheckMessages() {
    if (xiesMsgChecking) return;
    const me = rcEmail();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(me)) return;
    xiesMsgChecking = true;
    try {
      const since = xiesMsgSeenGet();
      const r = await fetch('https://ntfy.sh/' + XIES_MSG_TOPIC + '/json?poll=1' + (since ? '&since=' + Math.floor(since / 1000) : ''), { cache: 'no-store' });
      if (r.ok) {
        const txt = await r.text();
        let newest = since;
        let last = null;
        let lastTo = 'all';
        String(txt || '').split(/\n+/).forEach((line) => {
          if (!line || line.charAt(0) !== '{') return;
          try {
            const ev = JSON.parse(line);
            const t = Number(ev && ev.time ? ev.time : 0) * 1000;
            const raw = String((ev && ev.message) || '');
            const cut = raw.indexOf('|');
            const to = cut > 0 ? raw.slice(0, cut).trim().toLowerCase() : 'all';
            const text = cut > 0 ? raw.slice(cut + 1).trim() : raw.trim();
            if (!text) return;
            if (to !== 'all' && to !== me) return;
            if (t && t <= since) return;
            last = text;
            lastTo = to;
            if (t > newest) newest = t;
          } catch (e) {}
        });
        if (newest > since) xiesMsgSeenSet(newest);
        if (last) xiesApplyMessage(lastTo, last, false);
      }
    } catch (e) {}
    xiesMsgChecking = false;
  }
  function xiesMsgFromEvent(ev) {
    const me = rcEmail();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(me)) return;
    const t = Number(ev && ev.time ? ev.time : 0) * 1000;
    const raw = String((ev && ev.message) || '');
    const cut = raw.indexOf('|');
    const to = cut > 0 ? raw.slice(0, cut).trim().toLowerCase() : 'all';
    const text = cut > 0 ? raw.slice(cut + 1).trim() : raw.trim();
    if (!text) return;
    if (to !== 'all' && to !== me) return;
    const since = xiesMsgSeenGet();
    if (t && t <= since) return;
    if (t) xiesMsgSeenSet(t);
    xiesApplyMessage(to, text, false);
  }
  let xiesMsgES = null;
  function xiesMsgLiveNote(on) {
    const el = rcEl('devLiveNote');
    if (el) el.textContent = on ? 'Live messages: on \u2014 messages from the owner show right away, with no delay.' : 'Live messages: reconnecting\u2026 messages still arrive within 30 seconds.';
  }
  function xiesMsgStreamStart() {
    if (!('EventSource' in window)) return;
    try {
      if (xiesMsgES && xiesMsgES.readyState !== 2) return;
      if (xiesMsgES) { try { xiesMsgES.close(); } catch (e) {} }
      xiesMsgES = new EventSource('https://ntfy.sh/' + XIES_MSG_TOPIC + '/sse');
      xiesMsgES.onopen = () => xiesMsgLiveNote(true);
      xiesMsgES.onerror = () => xiesMsgLiveNote(xiesMsgES && xiesMsgES.readyState === 1);
      xiesMsgES.onmessage = (e) => {
        try {
          const ev = JSON.parse(e.data || '{}');
          if (ev && ev.event === 'message') xiesMsgFromEvent(ev);
        } catch (err) {}
      };
    } catch (e) { xiesMsgES = null; }
  }
  function rcRenderJoined() {
    if (!rcDevJoined) return;
    rcDevJoined.textContent = '';
    const list = rcReadAccounts();
    if (!list.length) {
      const empty = document.createElement('p');
      empty.className = 'review-note';
      empty.textContent = 'Nobody has joined yet. Emails show here as soon as someone joins with their email on any device.';
      rcDevJoined.appendChild(empty);
      return;
    }
    list.slice(0, 40).forEach((p) => {
      const at = Number(p.acceptedAt) || 0;
      const online = Date.now() - at < 180000;
      const row = document.createElement('div');
      row.className = 'rc-personrow';
      row.style.flexWrap = 'wrap';
      const email = document.createElement('span');
      email.style.cssText = 'flex:1 1 100%;font-weight:700;overflow-wrap:anywhere';
      email.textContent = p.email;
      rcMakeBlockClickable(email, p.email);
      const dot = document.createElement('span');
      dot.textContent = online ? 'Online' : 'Offline';
      dot.style.cssText = 'flex:0 0 auto;padding:3px 8px;border-radius:999px;font-size:.64rem;font-weight:700;' + (online ? 'background:#dcfce7;color:#166534;' : 'background:#1e293b;color:#cbd5e1;');
      const info = document.createElement('span');
      info.className = 'review-note';
      info.style.margin = '0';
      info.textContent = (p.dev ? 'Developer' : 'Normal') + (p.tier ? ' · ' + p.tier : '') + ' · ' + (online ? 'online now' : 'last seen ' + xiesAgo(at));
      const msg = document.createElement('input');
      msg.type = 'text';
      msg.maxLength = 140;
      msg.className = 'rc-tiny';
      msg.style.cssText = 'flex:1 1 9em;min-width:0';
      msg.placeholder = 'Message ' + p.email;
      msg.setAttribute('aria-label', 'Message ' + p.email);
      const send = document.createElement('button');
      send.type = 'button';
      send.className = 'rc-tiny';
      send.textContent = 'Send';
      send.addEventListener('click', async () => {
        const text = String(msg.value || '').trim();
        if (!text) {
          if (rcDevMsgNote) rcDevMsgNote.textContent = 'Type a message for ' + p.email + ' first.';
          return;
        }
        send.disabled = true;
        const ok = await xiesSendMessage(p.email, text);
        send.disabled = false;
        if (rcDevMsgNote) rcDevMsgNote.textContent = ok ? ('Message sent to ' + p.email + ' \u2014 it shows on their Xies right away.') : ('Could not send to ' + p.email + ' right now. Try again.');
        if (ok) msg.value = '';
      });
      const blockBtn = document.createElement('button');
      blockBtn.type = 'button';
      blockBtn.className = 'rc-tiny';
      blockBtn.textContent = 'Block';
      blockBtn.title = 'Block ' + p.email + ' from Xies';
      blockBtn.addEventListener('click', () => rcBlockConfirm(p.email, blockBtn));
      row.appendChild(email);
      row.appendChild(dot);
      row.appendChild(info);
      row.appendChild(msg);
      row.appendChild(send);
      row.appendChild(blockBtn);
      rcDevJoined.appendChild(row);
    });
  }
  if (rcDevJoinedRefresh) rcDevJoinedRefresh.addEventListener('click', async () => {
    if (rcDevMsgNote) rcDevMsgNote.textContent = 'Checking who is online\u2026';
    await xiesPresencePull();
    rcRenderJoined();
    rcRenderAccounts();
    if (rcDevMsgNote) rcDevMsgNote.textContent = 'Updated ' + new Date().toLocaleTimeString() + '.';
  });
  if (rcDevMsgAllSend) rcDevMsgAllSend.addEventListener('click', async () => {
    const text = String((rcDevMsgAll && rcDevMsgAll.value) || '').trim();
    if (!text) {
      if (rcDevMsgNote) rcDevMsgNote.textContent = 'Type a message for everyone first.';
      return;
    }
    if (rcDevMsgNote) rcDevMsgNote.textContent = 'Sent \u2014 it shows on everyone\'s Xies right now.';
    rcDevMsgAllSend.disabled = true;
    const ok = await xiesSendMessage('all', text);
    rcDevMsgAllSend.disabled = false;
    if (rcDevMsgNote) rcDevMsgNote.textContent = ok ? 'Message sent to everyone \u2014 it showed instantly and every other device gets it live.' : 'It showed on this device; sending to other devices failed. Try again.';
    if (rcDevMsgAll) rcDevMsgAll.value = '';
    rcRenderSent();
  });
  if (rcDevMsgTest) rcDevMsgTest.addEventListener('click', async () => {
    const me = rcEmail();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(me)) {
      if (rcDevMsgNote) rcDevMsgNote.textContent = 'Join with your email first, then test a message to yourself.';
      return;
    }
    if (rcDevMsgNote) rcDevMsgNote.textContent = 'Test message shown on this device right now.';
    rcDevMsgTest.disabled = true;
    const ok = await xiesSendMessage(me, 'Test message from Developer tools \u2014 it shows right away.');
    rcDevMsgTest.disabled = false;
    if (rcDevMsgNote) rcDevMsgNote.textContent = ok ? 'Test message sent \u2014 it showed instantly on this device.' : 'It showed on this device; sending to other devices failed. Try again.';
    rcRenderSent();
  });
  function rcDevNote2(text) {
    try {
      const t = String(text || '');
      if (rcDevCmdNote) rcDevCmdNote.textContent = t;
      if (rcDevMsgNote) rcDevMsgNote.textContent = t;
    } catch (e) {}
  }
  const RC_COMMANDS = [
    ['help', 'Show every command'],
    ['status', 'Xies version, who joined, who is online, AI maintenance, blacklist, Chromebook mode and the server'],
    ['lock', 'Lock Developer tools'],
    ['reload', 'Reload Xies'],
    ['maint on', 'Turn AI maintenance on'],
    ['maint off', 'Turn AI maintenance off'],
    ['chromebook on', 'Turn Chromebook mode on'],
    ['chromebook off', 'Turn Chromebook mode off'],
    ['msg everyone <text>', 'Message everyone right now'],
    ['msg <email> <text>', 'Message one person right now'],
    ['flash <text>', 'Show a big flash across everyone\'s Xies'],
    ['confetti', 'Send confetti to everyone'],
    ['blacklist <email>', 'Blacklist an email instantly'],
    ['clear cache', 'Forget every saved page and preloaded page'],
    ['whoami', 'Your email and access']
  ];
  function rcDevStatusLine() {
    const accs = rcReadAccounts();
    let online = 0;
    accs.forEach((p) => { if (Date.now() - (Number(p.acceptedAt) || 0) < 180000) online++; });
    let bl = 0;
    try { bl = (rcReadBlacklist() || []).length; } catch (e) { bl = 0; }
    let ver = '';
    try { ver = UPDATE_LOG && UPDATE_LOG[0] ? UPDATE_LOG[0].v : ''; } catch (e) { ver = ''; }
    let srv = '';
    try { srv = serverUsable() || (serverBase() ? serverBase() + ' (not answering yet)' : 'no server set'); } catch (e) { srv = ''; }
    return 'Xies ' + (ver || '') + ' \u00b7 AI maintenance ' + (aiMaintOn() ? 'on' : 'off') + ' \u00b7 Chromebook mode ' + (cbModeOn() ? 'on' : 'off') + ' \u00b7 joined ' + accs.length + ' \u00b7 online ' + online + ' \u00b7 blacklisted ' + bl + ' \u00b7 server: ' + srv;
  }
  async function rcDevRunCmd() {
    const raw = String((rcDevCmd && rcDevCmd.value) || '').trim();
    if (!raw) { rcDevNote2('Type a command first. Try: help'); return; }
    const sp = raw.indexOf(' ');
    const name = (sp < 0 ? raw : raw.slice(0, sp)).toLowerCase();
    const rest = sp < 0 ? '' : raw.slice(sp + 1).trim();
    const low = rest.toLowerCase();
    if (name === 'help' || name === '?') {
      rcDevNote2('Commands: ' + RC_COMMANDS.map((c) => c[0]).join(' \u00b7 '));
      return;
    }
    if (name === 'status') { rcDevNote2(rcDevStatusLine()); return; }
    if (name === 'whoami') {
      const me = rcEmail();
      const a = rcGetAccess();
      rcDevNote2('You: ' + (me || 'not joined') + ' \u00b7 ' + (rcIsOwnerEmail(me) ? 'developer' : 'normal') + ' \u00b7 ' + (a ? a.tier : 'no code') + ' \u00b7 ' + (a && a.label ? a.label : ''));
      return;
    }
    if (name === 'lock') {
      rc.devUnlocked = false;
      try { sessionStorage.removeItem(RC_KEYS.dev); } catch (e) {}
      openDevTools(false);
      if (rcDevRow) rcDevRow.classList.toggle('rc-hidden', !rcIsOwnerEmail(rcEmail()));
      rcDevNote2('Developer tools locked.');
      return;
    }
    if (name === 'reload') { rcDevNote2('Reloading Xies\u2026'); setTimeout(() => { try { location.reload(); } catch (e) {} }, 120); return; }
    if (name === 'maint') {
      const on = low !== 'off' && low !== '0' && low !== 'false';
      storageSet('xies_ai_maintenance', on ? '1' : '0');
      if (devAiMaint) devAiMaint.textContent = 'AI maintenance: ' + (aiMaintOn() ? 'ON \u2014 turn off' : 'OFF \u2014 turn on');
      setAiMode(fmMode);
      if (aiOpen) aiRender();
      if (aiFoot) aiFoot.textContent = aiStatusText();
      rcDevNote2('AI maintenance ' + (on ? 'on' : 'off') + '.');
      return;
    }
    if (name === 'chromebook' || name === 'cb') {
      const on = low !== 'off' && low !== '0' && low !== 'false';
      cbSetMode(on);
      rcDevNote2('Chromebook mode ' + (on ? 'on' : 'off') + '.');
      return;
    }
    if (name === 'clear' || name === 'cache') {
      try { pageCache.clear(); } catch (e) {}
      try { fastCache.clear(); } catch (e) {}
      try { Array.from(preloadFrames.keys()).forEach((k) => removePreload(k)); } catch (e) {}
      rcDevNote2('Saved pages and preloaded pages cleared.');
      return;
    }
    if (name === 'blacklist') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(low)) { rcDevNote2('Type a full email: blacklist name@school.org'); return; }
      rcBlacklistNow(low);
      rcDevNote2('Blacklisted ' + low + ' instantly.');
      return;
    }
    if (name === 'confetti') {
      const ok = await xiesSendMessage('all', 'Confetti!', 'confetti');
      rcDevNote2(ok ? 'Confetti sent \u2014 it shows right now.' : 'Confetti showed on this device; other devices did not get it.');
      rcRenderSent();
      return;
    }
    if (name === 'flash') {
      if (!rest) { rcDevNote2('Type the flash text: flash Hello everyone'); return; }
      const ok = await xiesSendMessage('all', rest, 'flash');
      rcDevNote2(ok ? 'Flash sent \u2014 it shows across everyone\'s Xies right now.' : 'Flash showed on this device; other devices did not get it.');
      rcRenderSent();
      return;
    }
    if (name === 'msg' || name === 'message') {
      if (!rest) { rcDevNote2('Type a message: msg everyone Hello, or msg name@school.org Hello'); return; }
      let to = 'all';
      let text = rest;
      const m = rest.match(/^(\S+)\s+([\s\S]+)$/);
      if (m) {
        const first = m[1].toLowerCase();
        if (first === 'everyone' || first === 'all') { to = 'all'; text = m[2]; }
        else if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(first)) { to = first; text = m[2]; }
      }
      if (!text.trim()) { rcDevNote2('Type the message text after the person.'); return; }
      const ok = await xiesSendMessage(to, text);
      rcDevNote2(ok ? ('Message sent to ' + (to === 'all' ? 'everyone' : to) + ' \u2014 it shows right now.') : 'It showed on this device; other devices did not get it.');
      rcRenderSent();
      return;
    }
    rcDevNote2('Unknown command "' + name + '". Try: help');
  }
  if (rcDevCmdRun) rcDevCmdRun.addEventListener('click', () => { rcDevRunCmd().catch(() => {}); });
  if (rcDevCmd) rcDevCmd.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      rcDevRunCmd().catch(() => {});
    }
  });
  if (rcDevFlashSend) rcDevFlashSend.addEventListener('click', async () => {
    const text = String((rcDevFlash && rcDevFlash.value) || '').trim();
    if (!text) { rcDevNote2('Type the flash text first.'); return; }
    if (rcDevFlash) rcDevFlash.value = '';
    const ok = await xiesSendMessage('all', text, 'flash');
    rcDevNote2(ok ? 'Flash sent \u2014 it shows across everyone\'s Xies right now.' : 'Flash showed on this device; other devices did not get it.');
    rcRenderSent();
  });
  if (rcDevConfetti) rcDevConfetti.addEventListener('click', async () => {
    const ok = await xiesSendMessage('all', 'Confetti!', 'confetti');
    rcDevNote2(ok ? 'Confetti sent \u2014 it shows right now.' : 'Confetti showed on this device; other devices did not get it.');
    rcRenderSent();
  });
  if (rcDevCopyReport) rcDevCopyReport.addEventListener('click', async () => {
    const lines = [];
    lines.push('Xies Developer tools report');
    lines.push('When: ' + new Date().toLocaleString());
    const accs = rcReadAccounts();
    const people = rcReadPeople();
    let bl = [];
    try { bl = rcReadBlacklist() || []; } catch (e) { bl = []; }
    lines.push('People who joined: ' + accs.length);
    lines.push('Assigned emails: ' + people.length);
    lines.push('Blacklisted emails: ' + (Array.isArray(bl) ? bl.length : 0));
    lines.push('AI maintenance: ' + (aiMaintOn() ? 'on' : 'off'));
    lines.push('Email access:');
    if (!people.length) lines.push('  (none)');
    people.slice(0, 60).forEach((x) => lines.push('  ' + x.email + ' \u00b7 ' + (x.tier || 'A') + (Number(x.days) ? ' \u00b7 extra ' + x.days + ' day' + (Number(x.days) === 1 ? '' : 's') : '') + (x.stopped ? ' \u00b7 stopped' : '')));
    const report = lines.join('\n');
    let done = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(report); done = true; }
    } catch (e) { done = false; }
    if (!done) {
      try {
        const ta = document.createElement('textarea');
        ta.value = report;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, report.length);
        done = document.execCommand('copy');
        ta.remove();
      } catch (e) { done = false; }
    }
    if (rcDevMsgNote) rcDevMsgNote.textContent = done ? 'Access report copied to your clipboard.' : 'Could not copy the report right now.';
  });
  function rcRenderSent() {
    const box = rcEl('devSent');
    if (!box) return;
    box.textContent = '';
    let list = [];
    try { list = JSON.parse(storageGet('xies_msg_sent') || '[]'); } catch (e) {}
    if (!Array.isArray(list) || !list.length) return;
    const head = document.createElement('p');
    head.className = 'review-note';
    head.style.marginTop = '8px';
    head.textContent = 'Recent messages sent from this device:';
    box.appendChild(head);
    list.slice(0, 5).forEach((m) => {
      const row = document.createElement('div');
      row.className = 'rc-personrow';
      const to = document.createElement('span');
      to.style.cssText = 'flex:1;min-width:0;overflow-wrap:anywhere';
      to.textContent = (m.to === 'all' ? 'Everyone' : m.to) + ': ' + (String(m.text || '').indexOf('flash~') === 0 ? '\u26a1 ' + String(m.text).slice(6) : String(m.text || '').indexOf('confetti~') === 0 ? '\ud83c\udf89 Confetti' : String(m.text || ''));
      const st = document.createElement('span');
      st.className = 'review-note';
      st.style.margin = '0';
      st.textContent = (m.ok ? 'sent' : 'failed') + ' \u00b7 ' + xiesAgo(m.at);
      row.appendChild(to);
      row.appendChild(st);
      box.appendChild(row);
    });
  }
  setInterval(xiesPresenceTick, 45000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { xiesPresenceTick(); xiesMsgStreamStart(); try { xiesCheckMessages(); } catch (e) {} } });
  setTimeout(xiesPresenceTick, 4000);
  setInterval(() => { try { if (document.visibilityState !== 'hidden') xiesCheckMessages(); } catch (e) {} }, 30000);
  setTimeout(xiesCheckMessages, 3000);
  xiesMsgStreamStart();
  try { rcRenderSent(); } catch (e) {}
  function rcRenderAccounts() {
    if (!rcDevAccounts) return;
    rcDevAccounts.textContent = '';
    const list = rcReadAccounts();
    if (!list.length) {
      const empty = document.createElement('p');
      empty.className = 'review-note';
      empty.textContent = 'No developer emails seen yet. An email is only checked to see if it is a developer email, and only developer emails are listed here.';
      rcDevAccounts.appendChild(empty);
      return;
    }
    list.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'rc-personrow';
      const email = document.createElement('span');
      email.textContent = p.email;
      rcMakeBlockClickable(email, p.email);
      const tag = document.createElement('span');
      tag.textContent = p.dev ? 'Developer' : 'Normal';
      tag.style.cssText = 'flex:0 0 auto;min-width:0;padding:3px 8px;border-radius:999px;font-size:.64rem;font-weight:700;' + (p.dev ? 'background:#dcfce7;color:#166534;' : 'background:#1e293b;color:#cbd5e1;');
      const info = document.createElement('span');
      info.textContent = (p.tier ? p.tier + ' · ' : '') + (p.acceptedAt ? new Date(p.acceptedAt).toLocaleString() : '');
      const blockBtn = document.createElement('button');
      blockBtn.type = 'button';
      blockBtn.className = 'rc-tiny';
      blockBtn.textContent = 'Block';
      blockBtn.title = 'Block ' + p.email + ' from Xies';
      blockBtn.addEventListener('click', () => rcBlockConfirm(p.email, blockBtn));
      row.appendChild(email);
      row.appendChild(tag);
      row.appendChild(info);
      row.appendChild(blockBtn);
      rcDevAccounts.appendChild(row);
    });
  }
  function rcReadBlacklist() {
    let list = [];
    try { list = JSON.parse(storageGet(RC_KEYS.blacklist) || '[]'); } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [];
    return list.map((e) => String(e || '').trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  }
  function rcSaveBlacklist(list) {
    storageSet(RC_KEYS.blacklist, JSON.stringify((list || []).slice(0, 400)));
  }
  function rcReadRejoin() {
    let list = [];
    try { list = JSON.parse(storageGet(RC_KEYS.rejoin) || '[]'); } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [];
    return list.filter((x) => x && x.email && x.code);
  }
  function rcSaveRejoin(list) {
    storageSet(RC_KEYS.rejoin, JSON.stringify((list || []).slice(0, 200)));
  }
  function rcNewRejoinCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 6; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
    return 'R-' + s;
  }
  async function rcServerBlacklistGet() {
    const srv = serverBase();
    if (!srv) return null;
    try {
      const res = await fetch(srv + '/blacklist', { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || !Array.isArray(data.emails)) return null;
      return data.emails.map((e) => String(e || '').trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    } catch (e) { return null; }
  }
  async function rcServerBlacklistPush(removeEmail) {
    const srv = serverBase();
    if (!srv) return;
    try {
      let local = rcReadBlacklist();
      let remote = null;
      try {
        const res = await fetch(srv + '/blacklist', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          remote = Array.isArray(data.emails) ? data.emails : (Array.isArray(data) ? data : null);
        }
      } catch (e) {}
      let merged = local.slice();
      if (remote) remote.forEach((e) => { const em = String(e || '').trim().toLowerCase(); if (em && merged.indexOf(em) === -1) merged.push(em); });
      const rm = String(removeEmail || '').trim().toLowerCase();
      if (rm) merged = merged.filter((e) => e !== rm);
      if (remote) {
        rcSaveBlacklist(merged);
        rcRenderBlacklist();
      }
      await fetch(srv + '/blacklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emails: merged })
      });
    } catch (e) {}
  }
  async function rcServerRejoinGet() {
    const srv = serverBase();
    if (!srv) return null;
    try {
      const res = await fetch(srv + '/rejoin', { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || !Array.isArray(data.entries)) return null;
      return data.entries.filter((x) => x && x.email && x.code);
    } catch (e) { return null; }
  }
  async function rcServerRejoinPush() {
    const srv = serverBase();
    if (!srv) return;
    try {
      await fetch(srv + '/rejoin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries: rcReadRejoin() })
      });
    } catch (e) {}
  }
  // Clicking someone's email blocks it. The first click arms it and asks for one more
  // click (within 4 seconds), so nobody gets blocked by accident.
  let rcBlockArm = null;
  function rcBlockConfirm(email, el) {
    const em = String(email || '').trim().toLowerCase();
    if (!em) return;
    const now = Date.now();
    if (rcBlockArm && rcBlockArm.email === em && now - rcBlockArm.at < 4000) {
      rcBlockArm = null;
      rcBlacklistNow(em);
      return;
    }
    rcBlockArm = { email: em, at: now };
    if (rcDevNote) rcDevNote.textContent = 'Click ' + em + ' again to block it \u2014 or wait 4 seconds to cancel.';
    if (el) {
      el.style.color = '#fca5a5';
      setTimeout(() => { try { el.style.color = ''; } catch (e) {} }, 4000);
    }
    setTimeout(() => { if (rcBlockArm && rcBlockArm.email === em && rcBlockArm.at === now) rcBlockArm = null; }, 4100);
  }
  function rcMakeBlockClickable(el, email) {
    try {
      el.style.cursor = 'pointer';
      el.title = 'Click to block ' + email;
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.addEventListener('click', (e) => { try { e.preventDefault(); e.stopPropagation(); } catch (err) {} rcBlockConfirm(email, el); });
      el.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        try { e.preventDefault(); } catch (err) {}
        rcBlockConfirm(email, el);
      });
    } catch (e) {}
  }
  function rcBlacklistNow(raw) {
    const parts = String(raw || '').split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (!parts.length) { if (rcDevNote) rcDevNote.textContent = 'Type an email address first.'; return 0; }
    const list = rcReadBlacklist();
    const addedList = [];
    let skippedOwners = 0;
    let bad = 0;
    let already = 0;
    parts.forEach((email) => {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { bad++; return; }
      if (rcIsOwnerEmail(email)) { skippedOwners++; return; }
      if (list.indexOf(email) === -1) { list.unshift(email); addedList.push(email); }
      else already++;
      const nextRejoin = rcReadRejoin().filter((x) => String(x.email).toLowerCase() !== email);
      rcSaveRejoin(nextRejoin);
      const nextPeople = rcReadPeople().filter((p) => String(p.email).toLowerCase() !== email);
      rcSavePeople(nextPeople);
      const cur = rcEmail();
      if (cur && cur === email) storageSet(RC_KEYS.access, '');
    });
    rcSaveBlacklist(list);
    rcServerBlacklistPush();
    rcServerRejoinPush();
    if (rcDevBlacklistEmail) rcDevBlacklistEmail.value = '';
    rcRenderBlacklist();
    rcRenderRejoin();
    rcRenderPeople();
    rcCheckBlacklistNow();
    if (rcDevNote) {
      if (addedList.length) rcDevNote.textContent = 'Blacklisted ' + addedList.join(', ') + ' instantly. Every device blocks ' + (addedList.length > 1 ? 'them' : 'that email') + ' through the Xies Server.';
      else if (skippedOwners) rcDevNote.textContent = 'Owner emails cannot be blacklisted.';
      else if (bad) rcDevNote.textContent = 'Type a full email address like name@school.org.';
      else if (already) rcDevNote.textContent = 'Already blacklisted.';
    }
    return addedList.length;
  }
  function rcRenderBlacklist() {
    if (!rcDevBlacklist) return;
    rcDevBlacklist.textContent = '';
    const list = rcReadBlacklist();
    if (!list.length) {
      const empty = document.createElement('p');
      empty.className = 'review-note';
      empty.textContent = 'No one is blacklisted.';
      rcDevBlacklist.appendChild(empty);
      return;
    }
    list.forEach((email) => {
      const row = document.createElement('div');
      row.className = 'rc-personrow';
      const name = document.createElement('span');
      name.textContent = email;
      const un = document.createElement('button');
      un.type = 'button';
      un.className = 'rc-tiny';
      un.textContent = 'Unblacklist';
      un.addEventListener('click', () => {
        rcSaveBlacklist(rcReadBlacklist().filter((e) => e !== email));
        rcServerBlacklistPush(email);
        const code = rcNewRejoinCode();
        const tier = RC_TIERS[rcDevBlacklistTier && rcDevBlacklistTier.value] ? rcDevBlacklistTier.value : 'B';
        const entries = rcReadRejoin().filter((x) => String(x.email).toLowerCase() !== email);
        entries.unshift({ email: email, code: code, tier: tier, at: Date.now() });
        rcSaveRejoin(entries);
        rcServerRejoinPush();
        rcRenderBlacklist();
        rcRenderRejoin();
        if (rcDevNote) rcDevNote.textContent = 'Unblacklisted ' + email + '. New re-entry code: ' + code + ' (' + tier + ' access, works once with their email).';
      });
      row.appendChild(name);
      row.appendChild(un);
      rcDevBlacklist.appendChild(row);
    });
  }
  function rcRenderRejoin() {
    if (!rcDevRejoin) return;
    rcDevRejoin.textContent = '';
    const list = rcReadRejoin();
    if (!list.length) {
      const empty = document.createElement('p');
      empty.className = 'review-note';
      empty.textContent = 'No re-entry codes waiting.';
      rcDevRejoin.appendChild(empty);
      return;
    }
    list.forEach((x) => {
      const row = document.createElement('div');
      row.className = 'rc-personrow';
      const name = document.createElement('span');
      name.textContent = x.email + ' \u00b7 ' + x.code + ' \u00b7 ' + (x.tier || 'A');
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'rc-tiny';
      copy.textContent = 'Copy code';
      copy.addEventListener('click', () => rcCopy(x.code, rcDevNote));
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'rc-tiny';
      remove.textContent = 'Cancel';
      remove.addEventListener('click', () => {
        rcSaveRejoin(rcReadRejoin().filter((y) => String(y.email).toLowerCase() !== String(x.email).toLowerCase()));
        rcServerRejoinPush();
        rcRenderRejoin();
      });
      row.appendChild(name);
      row.appendChild(copy);
      row.appendChild(remove);
      rcDevRejoin.appendChild(row);
    });
  }
  async function rcCheckBlacklistNow() {
    const email = rcEmail();
    if (!email) return;
    let list = rcReadBlacklist();
    const remote = await rcServerBlacklistGet();
    if (remote !== null) list = remote;
    if (list.indexOf(email) !== -1) {
      storageSet(RC_KEYS.access, '');
      rc.devUnlocked = false;
      try { sessionStorage.removeItem(RC_KEYS.dev); } catch (e) {}
      rcApplyAccess();
      if (rcJoinMsg) rcJoinMsg.textContent = 'This email is blacklisted. Xies cannot be unlocked for it.';
    }
  }
  function rcFeaturesAllowed() {
    const a = rcGetAccess();
    return !!(a && RC_TIERS[a.tier].all);
  }
  function rcCloakIsOn() {
    return !!(rc.cloak && rc.cloak.on);
  }
  function rcIconData(logo, color) {
    const l = String(logo || 'X').replace(/[^A-Za-z0-9]/g, '').slice(0, 3) || 'X';
    const c = /^#[0-9a-fA-F]{6}$/.test(color || '') ? color : '#2563eb';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="' + c + '"/><text x="32" y="' + (l.length > 1 ? 40 : 43) + '" text-anchor="middle" font-family="Arial,sans-serif" font-size="' + (l.length > 1 ? 24 : 34) + '" font-weight="700" fill="#fff">' + l + '</text></svg>';
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  }
  function rcUpdateChrome() {
    if (rcLoopBadge) {
      rcLoopBadge.textContent = rc.cloak.logo || 'X';
      rcLoopBadge.style.background = rc.cloak.color || '#2563eb';
      rcLoopBadge.style.fontSize = (rc.cloak.logo || 'X').length > 1 ? '.46rem' : '.6rem';
    }
    if (rcLoopTitle) rcLoopTitle.textContent = rc.cloak.title || 'Xies';
    if (rcLoopUrl) rcLoopUrl.textContent = rc.cloak.url || 'https://';
    if (rcLoopPill) rcLoopPill.textContent = rc.cloak.on ? (rc.cloak.all ? 'Every site cloaked' : 'This tab only') : 'Re-cloak off';
  }
  function rcSyncCloakInputs() {
    if (!rcUrlInput) return;
    rcUrlInput.value = rc.cloak.url;
    rcTitleInput.value = rc.cloak.title;
    rcLogoInput.value = rc.cloak.logo;
    rcColorInput.value = rc.cloak.color;
    rcAllInput.checked = rc.cloak.all !== false;
    rcOnInput.checked = rc.cloak.on !== false;
  }
  function rcReadCloakInputs() {
    if (!rcUrlInput) return;
    rc.cloak.url = rcUrlInput.value.trim().slice(0, 300);
    rc.cloak.title = rcTitleInput.value.trim().slice(0, 80) || 'Xies';
    rc.cloak.logo = rcLogoInput.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 3) || 'X';
    rc.cloak.color = /^#[0-9a-fA-F]{6}$/.test(rcColorInput.value) ? rcColorInput.value : '#2563eb';
    rc.cloak.all = rcAllInput.checked;
    rc.cloak.on = rcOnInput.checked;
    rcLogoInput.value = rc.cloak.logo;
    storageSet(RC_KEYS.cloak, JSON.stringify(rc.cloak));
    rcUpdateChrome();
    applyDocumentChrome();
    syncChrome();
  }
  function rcSetDisabled(el, disabled, note) {
    if (!el) return;
    el.disabled = !!disabled;
    if (note !== undefined) el.title = disabled ? note : '';
  }
  function rcPanelIsOpen(el) {
    return !!(el && el.classList.contains('show'));
  }
  function rcCloseOtherSettings() {
    if (settingsOpen) openSettings(false);
    if (fixOpen) openFix(false);
    if (bgOpen) openBGPanel(false);
    if (soundOpen) openSound(false);
    if (reviewOpen) openReview(false);
    if (accessOpen) openAccess(false);
  }
  function rcClosePanels(except) {
    [[rcRecloakPanel, openRecloak], [rcLooperPanel, openLooperPanel], [rcDevPanel, openDevTools]].forEach((pair) => {
      if (pair[0] && pair[0] !== except && pair[0].classList.contains('show')) {
        pair[0].classList.remove('show');
        pair[0].setAttribute('aria-hidden', 'true');
      }
    });
    if (rcDevGate && rcDevGate !== except) rcDevGate.classList.add('rc-hidden');
  }
  function rcApplyAccess() {
    const a = rcGetAccess();
    if (!a) {
      rc.devUnlocked = false;
      try { sessionStorage.removeItem(RC_KEYS.dev); } catch (e) {}
      rcClosePanels();
      if (rcDevGate) rcDevGate.classList.add('rc-hidden');
      if (rcDevRow) rcDevRow.classList.add('rc-hidden');
      if (rcJoinLock) rcJoinLock.classList.remove('rc-hidden');
      if (rcJoinEmailInput) { rcJoinEmailInput.value = rcEmail(); rcJoinEmailInput.focus(); }
      if (rcJoinCodeInput) rcJoinCodeInput.value = '';
      rcSyncCloakInputs();
      rcLoopRefresh();
      return;
    }
    if (rcJoinLock) rcJoinLock.classList.add('rc-hidden');
    const ownerMail = rcIsOwnerEmail(rcEmail());
    if (a.source !== 'owner' && !ownerMail) {
      rc.devUnlocked = false;
      try { sessionStorage.removeItem(RC_KEYS.dev); } catch (e) {}
    }
    const canDev = !!ownerMail;
    if (rcDevRow) rcDevRow.classList.toggle('rc-hidden', !canDev);
    if (!canDev && rcPanelIsOpen(rcDevPanel)) openDevTools(false);
    const tierInfo = RC_TIERS[a.tier] || RC_TIERS.A;
    const all = !!tierInfo.all;
    const note = all ? '' : (a.tier === 'F' ? 'F code is view only: no AI, and Re-cloak and Looper are locked.' : 'D code is very limited: Re-cloak and Looper are locked.');
    rcSetDisabled(rcRecloakBtn, !all, note);
    rcSetDisabled(rcLooperBtn, !all, note);
    rcSetDisabled(rcExploreRecloak, !all, note);
    rcSetDisabled(rcExploreLooper, !all, note);
    if (!all) {
      if (rcPanelIsOpen(rcRecloakPanel)) openRecloak(false);
      if (rcPanelIsOpen(rcLooperPanel)) openLooperPanel(false);
    }
    const aiOk = tierInfo.ai !== false;
    try { rcSetDisabled(aiBtn, !aiOk, 'F code is view only: AI is turned off for F codes.'); } catch (e) {}
    if (!aiOk) { try { if (aiOpen) aiSetOpen(false); } catch (e) {} }
    rcLoopRefresh();
  }
  function rcCopy(text, noteEl) {
    const done = () => { if (noteEl) noteEl.textContent = 'Copied: ' + text; };
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        done();
      } catch (e) {
        if (noteEl) noteEl.textContent = text;
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(fallback);
    else fallback();
  }
  let rcPeopleQuery = '';
  function rcSavePersonEdit(email, tier, days) {
    const t = RC_TIERS[tier] ? tier : 'B';
    const d = Math.max(0, Math.round(Number(days) || 0));
    const list = rcReadPeople().map((p) => {
      if (String(p.email).toLowerCase() !== email) return p;
      return {
        email: p.email,
        tier: t,
        expiresAt: d ? Date.now() + d * RC_DAY_MS : 0,
        at: p.at || Date.now(),
        editedAt: Date.now()
      };
    });
    rcSavePeople(list);
    rcRenderPeople();
    rcServerPeoplePush();
    if (rcDevNote) rcDevNote.textContent = 'Saved ' + email + ': ' + RC_TIERS[t].label + (d ? ' · ' + d + ' day' + (d === 1 ? '' : 's') + ' from now' : ' · until you stop it') + '.';
  }
  function rcRenderPeople() {
    if (!rcDevPeople) return;
    rcDevPeople.textContent = '';
    const all = rcReadPeople();
    const q = String(rcPeopleQuery || '').trim().toLowerCase();
    const people = all.filter((p) => !q || String(p.email).toLowerCase().indexOf(q) >= 0);
    if (!all.length) {
      const empty = document.createElement('p');
      empty.className = 'review-note';
      empty.textContent = 'No email access added yet.';
      rcDevPeople.appendChild(empty);
      return;
    }
    if (!people.length) {
      const none = document.createElement('p');
      none.className = 'review-note';
      none.textContent = 'No assigned email matches "' + String(rcPeopleQuery || '').trim() + '".';
      rcDevPeople.appendChild(none);
      return;
    }
    people.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'rc-personrow';
      row.style.flexWrap = 'wrap';
      const email = document.createElement('span');
      email.style.cssText = 'flex:1 1 100%;font-weight:700;overflow-wrap:anywhere';
      email.textContent = p.email;
      rcMakeBlockClickable(email, p.email);
      const sel = document.createElement('select');
      sel.className = 'rc-tiny';
      sel.title = 'Access level';
      RC_TIER_LETTERS.forEach((L) => {
        const o = document.createElement('option');
        o.value = L;
        o.textContent = L + ' · ' + RC_TIERS[L].label;
        if (L === p.tier) o.selected = true;
        sel.appendChild(o);
      });
      const daysIn = document.createElement('input');
      daysIn.type = 'number';
      daysIn.min = '0';
      daysIn.max = '3650';
      daysIn.className = 'rc-tiny';
      daysIn.style.width = '4.8em';
      daysIn.placeholder = 'days';
      daysIn.title = 'How many days from now (0 = until you stop it)';
      daysIn.value = p.expiresAt ? String(Math.max(1, Math.ceil((p.expiresAt - Date.now()) / RC_DAY_MS))) : '0';
      const save = document.createElement('button');
      save.type = 'button';
      save.className = 'rc-tiny';
      save.textContent = 'Save';
      save.title = 'Save access for ' + p.email;
      save.addEventListener('click', () => rcSavePersonEdit(String(p.email).toLowerCase(), sel.value, daysIn.value));
      const info = document.createElement('span');
      info.className = 'review-note';
      info.style.margin = '0';
      info.textContent = p.tier + ' · ' + rcLeftText(p.expiresAt || 0);
      const block = document.createElement('button');
      block.type = 'button';
      block.className = 'rc-tiny';
      block.textContent = 'Block';
      block.title = 'Instantly block ' + p.email + ' from the app';
      block.addEventListener('click', () => rcBlockConfirm(p.email, block));
      const stop = document.createElement('button');
      stop.type = 'button';
      stop.className = 'rc-tiny';
      stop.textContent = 'Remove';
      stop.addEventListener('click', () => {
        const next = rcReadPeople().filter((x) => String(x.email).toLowerCase() !== String(p.email).toLowerCase());
        rcSavePeople(next);
        rcRenderPeople();
        rcServerPeoplePush();
        if (rcDevNote) rcDevNote.textContent = 'Removed ' + p.email + '.';
      });
      row.appendChild(email);
      row.appendChild(sel);
      row.appendChild(daysIn);
      row.appendChild(save);
      row.appendChild(info);
      row.appendChild(block);
      row.appendChild(stop);
      rcDevPeople.appendChild(row);
    });
  }
  if (rcDevPeopleSearch) rcDevPeopleSearch.addEventListener('input', () => {
    rcPeopleQuery = String(rcDevPeopleSearch.value || '');
    rcRenderPeople();
  });
  function rcRenderDev() {
    if (!rcDevPanel) return;
    const num = rcInstantNumber();
    if (rcDevToday) rcDevToday.textContent = num;
    if (rcDevDate) rcDevDate.textContent = 'Codes are made instantly: they change every 5 minutes (never the same code all day) and give the same access. Only the owner and FreeMilk AI know the new code.';
    if (rcDevOwner) rcDevOwner.textContent = 'Owner emails: ' + rcOwnerEmails().join(', ') + '.';
    if (devAiMaint) devAiMaint.textContent = 'AI maintenance: ' + (aiMaintOn() ? 'ON \u2014 turn off' : 'OFF \u2014 turn on');
    if (rcDevCodes) {
      rcDevCodes.textContent = '';
      const head = document.createElement('div');
      head.className = 'review-note';
      head.style.margin = '4px 0 6px';
      head.textContent = 'Daily codes today: B, C, D and F only (A is locked). Developer tools open for developer emails only.';
      rcDevCodes.appendChild(head);
      RC_TIER_LETTERS.forEach((letter) => {
        const code = num + letter;
        const row = document.createElement('div');
        row.className = 'rc-coderow';
        const c = document.createElement('code');
        c.textContent = code;
        const s = document.createElement('span');
        s.textContent = letter + ' — ' + RC_TIERS[letter].label;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'rc-tiny';
        b.textContent = 'Copy';
        b.addEventListener('click', () => rcCopy(code, rcDevNote));
        row.appendChild(c);
        row.appendChild(s);
        row.appendChild(b);
        rcDevCodes.appendChild(row);
      });
    }
    rcRenderPeople();
    rcRenderAccounts();
    rcRenderJoined();
    rcRenderBlacklist();
    rcRenderRejoin();
    if (rcDevNote) rcDevNote.textContent = serverBase()
      ? 'Xies Server is on: email access and cookie accounts are shared through your server.'
      : 'No Xies Server set: email access and cookie accounts stay on this device.';
  }
  function openRecloak(open) {
    if (open && !rcFeaturesAllowed()) return;
    if (open) rcCloseOtherSettings();
    rcClosePanels(rcRecloakPanel);
    if (!rcRecloakPanel) return;
    rcRecloakPanel.classList.toggle('show', !!open);
    rcRecloakPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) rcSyncCloakInputs();
  }
  function openLooperPanel(open) {
    if (open && !rcFeaturesAllowed()) return;
    if (open) rcCloseOtherSettings();
    rcClosePanels(rcLooperPanel);
    if (!rcLooperPanel) return;
    rcLooperPanel.classList.toggle('show', !!open);
    rcLooperPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) rcLoopRefresh();
  }
  function openDevTools(open) {
    if (open && !(rc.devUnlocked || rcIsOwnerEmail(rcEmail()))) {
      if (rcDevGate) {
        rcDevGate.classList.remove('rc-hidden');
        rcDevGateInput.value = '';
        rcDevGateMsg.textContent = '';
        rcDevGateInput.focus();
      }
      return;
    }
    if (open) rcCloseOtherSettings();
    rcClosePanels(rcDevPanel);
    if (!rcDevPanel) return;
    rcDevPanel.classList.toggle('show', !!open);
    rcDevPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) {
      rcRenderDev();
      xiesPresencePull().then(() => {
        rcRenderJoined();
        rcRenderAccounts();
      });
      rcServerPeopleGet().then((list) => {
        if (list && list.length) {
          rcSavePeople(list);
          rcRenderPeople();
        } else if (rcReadPeople().length) {
          rcServerPeoplePush();
        }
      });
      rcServerBlacklistGet().then((list) => {
        if (list && list.length) {
          rcSaveBlacklist(list);
          rcRenderBlacklist();
        } else if (rcReadBlacklist().length) {
          rcServerBlacklistPush();
        }
      });
      rcServerRejoinGet().then((list) => {
        if (list && list.length) {
          rcSaveRejoin(list);
          rcRenderRejoin();
        } else if (rcReadRejoin().length) {
          rcServerRejoinPush();
        }
      });
    }
  }
  function rcOpenOwner(email, label) {
    if (email) { rcSaveEmail(email); xiesRecordEmail(email, 'join'); }
    rc.devUnlocked = true;
    try { sessionStorage.setItem(RC_KEYS.dev, '1'); } catch (e) {}
    rcGrantAccess('A', 'owner', label || '', 0);
    openDevTools(true);
    if (rcIsOwnerEmail(email)) rcPlayFbiAnim();
  }
  async function rcJoin() {
    const email = String(rcJoinEmailInput.value || '').trim().toLowerCase();
    const codeText = String(rcJoinCodeInput.value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      rcJoinMsg.textContent = 'Enter your email first to join.';
      rcJoinEmailInput.focus();
      return;
    }
    rcSaveEmail(email);
    xiesRecordEmail(email, 'join');
    const blRemote = await rcServerBlacklistGet();
    const blacklist = blRemote !== null ? blRemote : rcReadBlacklist();
    if (blacklist.indexOf(email) !== -1) {
      rcJoinMsg.textContent = 'This email is blacklisted. Xies cannot be unlocked for it.';
      return;
    }
    if (!rcIsOwnerEmail(email)) {
      const rjRemote = await rcServerRejoinGet();
      const rejoin = rjRemote !== null ? rjRemote : rcReadRejoin();
      const pending = rejoin.find((x) => String(x.email).toLowerCase() === email);
      if (pending) {
        if (String(codeText || '').trim().toUpperCase() === String(pending.code || '').trim().toUpperCase()) {
          const next = rejoin.filter((x) => String(x.email).toLowerCase() !== email);
          rcSaveRejoin(next);
          rcServerRejoinPush();
          rcJoinCodeInput.value = '';
          rcGrantAccess(RC_TIERS[pending.tier] ? pending.tier : 'A', 'code', 'Rejoin code', 0);
          return;
        }
        rcJoinMsg.textContent = 'This email needs the new re-entry code from the owner.';
        rcJoinCodeInput.focus();
        return;
      }
    }
    if (rcIsOwnerEmail(email)) {
      rcOpenOwner(email, '');
      return;
    }
    let people = rcReadPeople();
    let person = people.find((p) => String(p.email).toLowerCase() === email);
    if (!person) {
      const remote = await rcServerPeopleGet();
      if (remote && remote.length) {
        rcSavePeople(remote);
        people = remote;
        person = people.find((p) => String(p.email).toLowerCase() === email);
      }
    }
    if (person && (!person.expiresAt || Date.now() < person.expiresAt)) {
      rcGrantAccess(person.tier, 'email', '', person.expiresAt || 0);
      return;
    }
    if (codeText) {
      const code = rcCheckCode(codeText);
      if (!code) {
        rcJoinMsg.textContent = "That code isn't valid right now. Codes change every 5 minutes (B, C, D and F) \u2014 ask the owner for the new one.";
        rcJoinCodeInput.focus();
        return;
      }
      if (code.owner) {
        rcJoinCodeInput.value = '';
        if (rcIsOwnerEmail(email)) rcOpenOwner(email, 'Owner secret number');
        else rcGrantAccess('A', 'number', 'Owner secret number', 0);
        return;
      }
      rcGrantAccess(code.tier, 'code', code.tier + ' code', 0);
      rcJoinCodeInput.value = '';
      return;
    }
    rcJoinMsg.textContent = "Enter today's activation code (B, C, D or F) to join, or ask the owner to add your email.";
    rcJoinCodeInput.focus();
  }
  function rcLockDevice() {
    storageSet(RC_KEYS.access, '');
    rc.access = null;
    rc.devUnlocked = false;
    try { sessionStorage.removeItem(RC_KEYS.dev); } catch (e) {}
    rcApplyAccess();
    if (rcJoinMsg) rcJoinMsg.textContent = 'Locked. Enter your email and code to join again.';
  }
  function rcOpenLoopDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('no db')); return; }
      const req = indexedDB.open('xies_rc_db', 1);
      req.onupgradeneeded = () => { try { req.result.createObjectStore('loops'); } catch (e) {} };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('db error'));
    });
  }
  function rcLoopDbPut(blob) {
    return rcOpenLoopDb().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction('loops', 'readwrite');
      tx.objectStore('loops').put(blob, 'loop');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    }));
  }
  function rcLoopDbGet() {
    return rcOpenLoopDb().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction('loops', 'readonly');
      const r = tx.objectStore('loops').get('loop');
      r.onsuccess = () => resolve(r.result || null);
      r.onerror = () => reject(r.error);
    }));
  }
  function rcLoopDbDel() {
    return rcOpenLoopDb().then((db) => new Promise((resolve) => {
      const tx = db.transaction('loops', 'readwrite');
      tx.objectStore('loops').delete('loop');
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    }));
  }
  function rcLoopLabel() {
    if (!rc.loopBlob) return 'No clip saved yet. Record your screen for up to 30 seconds, or upload a clip or picture.';
    const kind = /^video\//.test(rc.loopBlob.type || '') ? 'Video' : 'Picture';
    const size = rc.loopBlob.size > 1048576 ? (rc.loopBlob.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(rc.loopBlob.size / 1024)) + ' KB';
    return kind + ' saved on this device (' + size + '). Start the looper to play it on repeat.';
  }
  function rcLoopRefresh() {
    if (rcLoopNote) rcLoopNote.textContent = rcLoopLabel();
    const allowed = rcFeaturesAllowed();
    if (rcLoopStart) rcLoopStart.disabled = !rc.loopBlob || !allowed;
    if (rcLoopClear) rcLoopClear.disabled = !rc.loopBlob || !allowed;
    if (rcLoopUpload) rcLoopUpload.disabled = !allowed;
    if (rcLoopRec) {
      const rec = rc.recorder && rc.recorder.state === 'recording';
      rcLoopRec.textContent = rec ? 'Stop recording (' + rc.recSeconds + 's)' : 'Record 30s';
      rcLoopRec.disabled = !allowed && !rec;
    }
  }
  function rcRememberLoop(blob, message) {
    rc.loopBlob = blob;
    rcLoopRefresh();
    rcLoopDbPut(blob).then(() => { if (message && rcLoopNote) rcLoopNote.textContent = message; }).catch(() => { if (message && rcLoopNote) rcLoopNote.textContent = message; });
  }
  function rcStopRecStream() {
    if (rc.recStream) {
      try { rc.recStream.getTracks().forEach((t) => t.stop()); } catch (e) {}
      rc.recStream = null;
    }
  }
  function rcStopRecording() {
    if (rc.recTimer) { clearInterval(rc.recTimer); rc.recTimer = null; }
    try { if (rc.recorder && rc.recorder.state === 'recording') rc.recorder.stop(); } catch (e) {}
  }
  function rcToggleRecording() {
    if (!rcFeaturesAllowed()) return;
    if (rc.recorder && rc.recorder.state === 'recording') { rcStopRecording(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia || !window.MediaRecorder) {
      rcLoopNote.textContent = 'Recording is not available here. Upload a clip or picture instead.';
      return;
    }
    navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: false }).then((stream) => {
      rc.recStream = stream;
      const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
      let type = '';
      for (let i = 0; i < types.length; i++) {
        if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(types[i])) { type = types[i]; break; }
      }
      rc.recorder = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
      rc.recChunks = [];
      rc.recorder.ondataavailable = (e) => { if (e.data && e.data.size) rc.recChunks.push(e.data); };
      rc.recorder.onstop = () => {
        const blob = new Blob(rc.recChunks, { type: rc.recorder.mimeType || 'video/webm' });
        rcStopRecStream();
        rc.recorder = null;
        rc.recSeconds = 0;
        if (blob.size) rcRememberLoop(blob, 'Saved the recording. Start the looper to play it.');
        rcLoopRefresh();
      };
      try { stream.getVideoTracks()[0].addEventListener('ended', () => { if (rc.recorder && rc.recorder.state === 'recording') rcStopRecording(); }); } catch (e) {}
      rc.recorder.start();
      rc.recSeconds = 30;
      rcLoopRefresh();
      rcLoopNote.textContent = 'Recording for up to 30 seconds. Choose the tab you want to loop when your browser asks.';
      rc.recTimer = setInterval(() => {
        rc.recSeconds--;
        if (rc.recSeconds <= 0) rcStopRecording(); else rcLoopRefresh();
      }, 1000);
    }).catch(() => {
      rcStopRecStream();
      rcLoopNote.textContent = 'Recording was cancelled or blocked. You can upload a clip or picture instead.';
    });
  }
  function rcStopLooper() {
    if (!rcLooperCover) return;
    rcLooperCover.classList.add('rc-hidden');
    rcLooperCover.setAttribute('aria-hidden', 'true');
    try { if (rcLoopVideo) rcLoopVideo.pause(); } catch (e) {}
  }
  function rcStartLooper() {
    if (!rc.loopBlob) { if (rcLoopNote) rcLoopNote.textContent = 'Record or upload a clip first.'; return; }
    if (!rcFeaturesAllowed()) { if (rcLoopNote) rcLoopNote.textContent = 'D code gives AI only. A/B/C access unlocks the Looper.'; return; }
    rcUpdateChrome();
    if (rc.loopUrl) { try { URL.revokeObjectURL(rc.loopUrl); } catch (e) {} }
    rc.loopUrl = URL.createObjectURL(rc.loopBlob);
    const isVid = /^video\//.test(rc.loopBlob.type || '');
    if (rcLoopVideo) rcLoopVideo.classList.toggle('rc-hidden', !isVid);
    if (rcLoopImg) rcLoopImg.classList.toggle('rc-hidden', isVid);
    if (isVid) {
      rcLoopVideo.src = rc.loopUrl;
      try { rcLoopVideo.currentTime = 0; rcLoopVideo.play().catch(() => {}); } catch (e) {}
    } else {
      rcLoopImg.src = rc.loopUrl;
    }
    rcLooperCover.classList.remove('rc-hidden');
    rcLooperCover.setAttribute('aria-hidden', 'false');
    openLooperPanel(false);
  }

  if (rcJoinForm) rcJoinForm.addEventListener('submit', (e) => { e.preventDefault(); rcJoin(); });
  if (rcRecloakBtn) rcRecloakBtn.addEventListener('click', () => openRecloak(true));
  if (rcLooperBtn) rcLooperBtn.addEventListener('click', () => openLooperPanel(true));
  if (rcDevToolsBtn) rcDevToolsBtn.addEventListener('click', () => openDevTools(true));
  if (rcRecloakClose) rcRecloakClose.addEventListener('click', () => openRecloak(false));
  if (rcLooperClose) rcLooperClose.addEventListener('click', () => openLooperPanel(false));
  if (rcDevClose) rcDevClose.addEventListener('click', () => openDevTools(false));
  if (rcLockNowBtn) rcLockNowBtn.addEventListener('click', () => rcLockDevice());
  [rcRecloakPanel, rcLooperPanel, rcDevPanel].forEach((panel) => {
    if (panel) panel.addEventListener('click', (e) => {
      if (e.target !== panel) return;
      if (panel === rcRecloakPanel) openRecloak(false);
      else if (panel === rcLooperPanel) openLooperPanel(false);
      else openDevTools(false);
    });
  });
  if (rcDevGateCancel) rcDevGateCancel.addEventListener('click', () => rcDevGate.classList.add('rc-hidden'));
  if (rcDevGateForm) rcDevGateForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = String(rcDevGateInput.value || '').trim();
    const email = raw.toLowerCase();
    if (rcIsOwnerEmail(email)) {
      rcDevGate.classList.add('rc-hidden');
      rcOpenOwner(email, '');
      return;
    }
    if (raw.toUpperCase() === rcDailyNumber() || raw.toUpperCase() === rcInstantNumber() || raw.toUpperCase() === rcInstantNumber(Date.now() - 5 * 60 * 1000) || raw.toUpperCase().replace(/[\s\-_.]+/g, '') === RC_OWNER_CODE) {
      if (!rcIsOwnerEmail(email)) {
        rcDevGateMsg.textContent = 'Only the owner emails can see the codes and edit Xies: mymythosss@gmail.com, rb386401@princetonisd.net, sj320624@princetonisd.net and t0uchgrass4102@gmail.com.';
        rcDevGateInput.focus();
        return;
      }
      rcDevGate.classList.add('rc-hidden');
      rcOpenOwner(email, 'Owner');
      return;
    }
    rcDevGateMsg.textContent = 'Only the owner emails can see the codes and edit Xies: mymythosss@gmail.com, rb386401@princetonisd.net, sj320624@princetonisd.net and t0uchgrass4102@gmail.com.';
    rcDevGateInput.focus();
  });
  if (rcPresets) {
    Array.prototype.forEach.call(rcPresets.querySelectorAll('.rc-preset'), (btn) => {
      btn.addEventListener('click', () => {
        if (!rcFeaturesAllowed()) return;
        const key = btn.getAttribute('data-rc-preset');
        Array.prototype.forEach.call(rcPresets.querySelectorAll('.rc-preset'), (b) => b.classList.toggle('active', b === btn));
        if (RC_PRESETS[key]) {
          rc.cloak.title = RC_PRESETS[key].title;
          rc.cloak.url = RC_PRESETS[key].url;
          rc.cloak.logo = RC_PRESETS[key].logo;
          rc.cloak.color = RC_PRESETS[key].color;
          rcSyncCloakInputs();
          rcReadCloakInputs();
        } else if (rcTitleInput) {
          rcTitleInput.focus();
        }
      });
    });
  }
  ['rcUrl', 'rcTitle', 'rcLogo', 'rcColor'].forEach((id) => {
    const el = rcEl(id);
    if (el) el.addEventListener('input', rcReadCloakInputs);
  });
  if (rcAllInput) rcAllInput.addEventListener('change', rcReadCloakInputs);
  if (rcOnInput) rcOnInput.addEventListener('change', rcReadCloakInputs);
  if (rcApplyBtn) rcApplyBtn.addEventListener('click', () => {
    if (!rcFeaturesAllowed()) return;
    rcReadCloakInputs();
    openRecloak(false);
  });
  if (rcLoopRec) rcLoopRec.addEventListener('click', rcToggleRecording);
  if (rcLoopUpload) rcLoopUpload.addEventListener('click', () => { if (rcLoopFile) rcLoopFile.click(); });
  if (rcLoopFile) rcLoopFile.addEventListener('change', function () {
    const file = this.files && this.files[0];
    this.value = '';
    if (!file) return;
    if (!/^(video|image)\//.test(file.type || '')) { if (rcLoopNote) rcLoopNote.textContent = 'Pick a video or picture file.'; return; }
    rcRememberLoop(file, 'Saved ' + (file.type.indexOf('video/') === 0 ? 'the video' : 'the picture') + '. Start the looper to play it.');
  });
  if (rcLoopStart) rcLoopStart.addEventListener('click', rcStartLooper);
  if (rcLoopExit) rcLoopExit.addEventListener('click', rcStopLooper);
  if (rcLooperCover) rcLooperCover.addEventListener('dblclick', rcStopLooper);
  if (rcLoopClear) rcLoopClear.addEventListener('click', () => {
    rc.loopBlob = null;
    rcLoopDbDel();
    rcLoopRefresh();
    if (rcLoopNote) rcLoopNote.textContent = 'Saved clip cleared.';
  });
  if (rcDevBlacklistAdd) rcDevBlacklistAdd.addEventListener('click', () => {
    rcBlacklistNow(rcDevBlacklistEmail ? rcDevBlacklistEmail.value : '');
  });
  if (rcDevBlacklistEmail) rcDevBlacklistEmail.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      rcBlacklistNow(rcDevBlacklistEmail.value);
    }
  });
  if (rcDevBlacklistEmail) rcDevBlacklistEmail.addEventListener('change', () => {
    const v = String(rcDevBlacklistEmail.value || '').trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) rcBlacklistNow(v);
  });
  if (rcDevPersonAdd) rcDevPersonAdd.addEventListener('click', () => {
    const email = String(rcDevPersonEmail.value || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { rcDevNote.textContent = 'Type a full email address first.'; return; }
    const tier = RC_TIERS[rcDevPersonTier.value] ? rcDevPersonTier.value : 'A';
    const days = Math.max(0, parseInt(rcDevPersonDays.value, 10) || 0);
    const list = rcReadPeople();
    if (list.some((p) => String(p.email).toLowerCase() === email)) {
      rcDevNote.textContent = 'That email is already on the list. Stop it first to change it.';
      return;
    }
    list.unshift({ email: email, tier: tier, expiresAt: days ? Date.now() + days * RC_DAY_MS : 0, at: Date.now() });
    rcSavePeople(list);
    rcDevPersonEmail.value = '';
    rcDevPersonDays.value = '0';
    rcRenderPeople();
    rcServerPeoplePush();
    rcDevNote.textContent = 'Added ' + email + ' with ' + tier + ' access.';
  });
  if (rcDevLock) rcDevLock.addEventListener('click', () => {
    rc.devUnlocked = false;
    try { sessionStorage.removeItem(RC_KEYS.dev); } catch (e) {}
    openDevTools(false);
    if (rcDevRow) rcDevRow.classList.toggle('rc-hidden', !rcIsOwnerEmail(rcEmail()));
  });
  urlInput.addEventListener('focus', () => {
    if (!rcCloakIsOn()) return;
    setTimeout(() => {
      if (document.activeElement === urlInput && urlInput.value === (rc.cloak.url || '')) {
        try { urlInput.select(); } catch (e) {}
      }
    }, 0);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (rcLooperCover && !rcLooperCover.classList.contains('rc-hidden')) { e.preventDefault(); rcStopLooper(); return; }
    if (rcDevGate && !rcDevGate.classList.contains('rc-hidden')) { e.preventDefault(); rcDevGate.classList.add('rc-hidden'); return; }
    if (rcPanelIsOpen(rcRecloakPanel)) { e.preventDefault(); openRecloak(false); return; }
    if (rcPanelIsOpen(rcLooperPanel)) { e.preventDefault(); openLooperPanel(false); return; }
    if (rcPanelIsOpen(rcDevPanel)) { e.preventDefault(); openDevTools(false); }
  });
  document.addEventListener('click', (e) => {
    if (!(rcPanelIsOpen(rcRecloakPanel) || rcPanelIsOpen(rcLooperPanel) || rcPanelIsOpen(rcDevPanel))) return;
    const t = e.target;
    if (!t) return;
    if ((rcRecloakPanel && rcRecloakPanel.contains(t)) || (rcLooperPanel && rcLooperPanel.contains(t)) || (rcDevPanel && rcDevPanel.contains(t))) return;
    if ((rcRecloakBtn && rcRecloakBtn.contains(t)) || (rcLooperBtn && rcLooperBtn.contains(t)) || (rcDevToolsBtn && rcDevToolsBtn.contains(t)) || (rcExploreRecloak && rcExploreRecloak.contains(t)) || (rcExploreLooper && rcExploreLooper.contains(t))) return;
    if (rcDevGate && rcDevGate.contains(t)) return;
    openRecloak(false);
    openLooperPanel(false);
    openDevTools(false);
  }, true);

  // ===== FreeMilk AI maintenance + AI API keys (any provider, any model) =====
  function fmOnMaintenance() {
    try {
      const now = new Date();
      if (now.getTime() < new Date(2027, 0, 1, 0, 0, 0).getTime()) return false;
      const a = typeof rcGetAccess === 'function' ? rcGetAccess() : null;
      const owner = (typeof rcIsOwnerEmail === 'function' && rcIsOwnerEmail(rcEmail())) || (a && a.source === 'owner');
      return !owner;
    } catch (e) {
      return false;
    }
  }

  const AK_PROVIDERS = {
    openai: { label: 'OpenAI', kind: 'openai', base: 'https://api.openai.com/v1', models: [
      'gpt-5', 'gpt-5-mini', 'gpt-5-nano', 'gpt-5-chat-latest', 'gpt-4.1', 'gpt-4.1-mini', 'gpt-4.1-nano',
      'gpt-4o', 'gpt-4o-mini', 'o3', 'o3-mini', 'o4-mini', 'o1', 'o1-mini', 'gpt-4-turbo', 'gpt-4', 'gpt-3.5-turbo', 'gpt-5.1', 'gpt-5-pro', 'gpt-4.5-preview', 'chatgpt-4o-latest', 'o3-pro', 'codex-mini-latest'
    ] },
    anthropic: { label: 'Anthropic', kind: 'anthropic', models: [
      'claude-opus-4-1-20250805', 'claude-opus-4-20250514', 'claude-sonnet-4-20250514', 'claude-3-7-sonnet-20250219',
      'claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022', 'claude-3-opus-20240229', 'claude-3-haiku-20240307', 'claude-opus-4-5-20251101', 'claude-sonnet-4-5-20250929', 'claude-haiku-4-5-20251001'
    ] },
    gemini: { label: 'Google Gemini', kind: 'gemini', models: [
      'gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash', 'gemini-2.0-flash-lite',
      'gemini-1.5-pro', 'gemini-1.5-flash', 'gemini-2.5-flash-preview-05-20', 'gemini-2.0-pro-exp', 'gemini-exp-1206'
    ] },
    openrouter: { label: 'OpenRouter', kind: 'openai', base: 'https://openrouter.ai/api/v1', models: [
      'openai/gpt-4o-mini', 'openai/gpt-4o', 'openai/gpt-4.1', 'openai/gpt-5', 'anthropic/claude-sonnet-4',
      'anthropic/claude-3.7-sonnet', 'google/gemini-2.5-flash', 'meta-llama/llama-3.3-70b-instruct',
      'mistralai/mistral-small-3.2-24b-instruct', 'deepseek/deepseek-chat', 'deepseek/deepseek-r1',
      'qwen/qwen3-235b-a22b', 'x-ai/grok-3', 'x-ai/grok-3-mini', 'openai/gpt-5.1', 'anthropic/claude-sonnet-4-5', 'google/gemini-2.5-pro', 'meta-llama/llama-4-maverick', 'deepseek/deepseek-v3.1'
    ] },
    groq: { label: 'Groq', kind: 'openai', base: 'https://api.groq.com/openai/v1', models: [
      'llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'llama-3.1-70b-versatile', 'mixtral-8x7b-32768',
      'gemma2-9b-it', 'deepseek-r1-distill-llama-70b', 'qwen-qwq-32b'
    ] },
    mistral: { label: 'Mistral', kind: 'openai', base: 'https://api.mistral.ai/v1', models: [
      'mistral-large-latest', 'mistral-medium-latest', 'mistral-small-latest', 'ministral-8b-latest',
      'ministral-3b-latest', 'codestral-latest', 'pixtral-large-latest', 'open-mistral-nemo'
    ] },
    deepseek: { label: 'DeepSeek', kind: 'openai', base: 'https://api.deepseek.com/v1', models: ['deepseek-chat', 'deepseek-reasoner'] },
    xai: { label: 'xAI', kind: 'openai', base: 'https://api.x.ai/v1', models: ['grok-4', 'grok-3', 'grok-3-mini', 'grok-2-latest'] },
    together: { label: 'Together', kind: 'openai', base: 'https://api.together.xyz/v1', models: [
      'meta-llama/Llama-3.3-70B-Instruct-Turbo', 'meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo',
      'mistralai/Mixtral-8x7B-Instruct-v0.1', 'Qwen/Qwen2.5-72B-Instruct-Turbo', 'deepseek-ai/DeepSeek-R1', 'deepseek-ai/DeepSeek-V3'
    ] },
    custom: { label: 'Custom', kind: 'openai', base: '', models: ['custom-model'] }
  };

  const akPanel = rcEl('apiKeyPanel');
  const akClose = rcEl('apiKeyClose');
  const akBtn = rcEl('apiKeyBtn');
  const akName = rcEl('akName');
  const akProvider = rcEl('akProvider');
  const akKeyInput = rcEl('akKey');
  const akModel = rcEl('akModel');
  const akModelCustom = rcEl('akModelCustom');
  const akBase = rcEl('akBase');
  const akAdd = rcEl('akAdd');
  const akUseFree = rcEl('akUseFree');
  const akList = rcEl('akList');
  const akNote = rcEl('akNote');

  function akRead() {
    let list = [];
    try { list = JSON.parse(storageGet('xies_api_keys') || '[]'); } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [];
    return list.filter((k) => k && k.key && k.provider && k.model);
  }
  function akSave(list) {
    storageSet('xies_api_keys', JSON.stringify((list || []).slice(0, 20)));
  }
  function akActiveId() {
    return storageGet('xies_api_active') || '';
  }
  function akActive() {
    const id = akActiveId();
    if (!id) return null;
    return akRead().find((k) => k.id === id) || null;
  }
  function akMask(key) {
    const k = String(key || '');
    return k.length <= 10 ? '\u2022\u2022\u2022\u2022' : k.slice(0, 4) + '\u2026' + k.slice(-4);
  }
  function akFillModels() {
    if (!akModel) return;
    const key = akProvider ? akProvider.value : 'openai';
    const prov = AK_PROVIDERS[key] || AK_PROVIDERS.custom;
    akModel.textContent = '';
    (prov.models || []).forEach((m) => {
      const o = document.createElement('option');
      o.value = m;
      o.textContent = m;
      akModel.appendChild(o);
    });
    if (akBase) akBase.disabled = key !== 'custom';
  }
  function akRender() {
    if (!akList) return;
    akList.textContent = '';
    const list = akRead();
    const active = akActiveId();
    list.forEach((k) => {
      const row = document.createElement('div');
      row.className = 'api-key-row' + (k.id === active ? ' active' : '');
      const main = document.createElement('div');
      main.className = 'k-main';
      const title = document.createElement('strong');
      title.textContent = (k.name || 'API key') + (k.id === active ? ' \u00b7 active' : '');
      const info = document.createElement('span');
      info.textContent = ((AK_PROVIDERS[k.provider] || AK_PROVIDERS.custom).label) + ' \u00b7 ' + k.model + ' \u00b7 ' + akMask(k.key);
      main.appendChild(title);
      main.appendChild(info);
      row.appendChild(main);
      if (k.id !== active) {
        const use = document.createElement('button');
        use.type = 'button';
        use.className = 'rc-tiny';
        use.textContent = 'Use';
        use.addEventListener('click', () => {
          storageSet('xies_api_active', k.id);
          akRender();
          if (aiFoot && !aiBusy && aiCooldownUntil <= Date.now()) aiFoot.textContent = aiStatusText();
        });
        row.appendChild(use);
      }
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'rc-tiny';
      del.textContent = 'Remove';
      del.addEventListener('click', () => {
        akSave(akRead().filter((x) => x.id !== k.id));
        if (k.id === active) storageSet('xies_api_active', '');
        akRender();
        if (aiFoot && !aiBusy && aiCooldownUntil <= Date.now()) aiFoot.textContent = aiStatusText();
      });
      row.appendChild(del);
      akList.appendChild(row);
    });
    if (akNote) {
      const activeCfg = akActive();
      if (!list.length) akNote.textContent = 'No API keys saved yet. Free AI is used.';
      else if (activeCfg) akNote.textContent = 'Super AI is using ' + (activeCfg.name || 'your key') + ' with ' + activeCfg.model + '. FreeMilk AI still uses the free AI (owner emails only).';
      else akNote.textContent = 'Saved keys: ' + list.length + '. No key is active, so Free AI is used.';
    }
  }
  function akAddKey() {
    const provider = akProvider ? akProvider.value : 'openai';
    const prov = AK_PROVIDERS[provider] || AK_PROVIDERS.custom;
    const key = String(akKeyInput ? akKeyInput.value : '').trim();
    if (!key) { if (akNote) akNote.textContent = 'Paste an API key first.'; return; }
    const model = String(akModelCustom && akModelCustom.value ? akModelCustom.value : (akModel ? akModel.value : '')).trim();
    if (!model) { if (akNote) akNote.textContent = 'Pick a model or type a custom model ID.'; return; }
    let base = '';
    if (provider === 'custom') {
      base = String(akBase ? akBase.value : '').trim().replace(/\/+$/, '');
      if (!/^https:\/\//i.test(base)) { if (akNote) akNote.textContent = 'Custom provider needs a full https:// base URL.'; return; }
    }
    const list = akRead();
    if (list.length >= 20) { if (akNote) akNote.textContent = 'You can save up to 20 keys.'; return; }
    const cfg = {
      id: 'k' + Date.now() + Math.floor(Math.random() * 1000),
      name: String(akName ? akName.value : '').trim().slice(0, 40) || prov.label + ' key',
      provider: AK_PROVIDERS[provider] ? provider : 'custom',
      model: model.slice(0, 120),
      key: key.slice(0, 500),
      base: base,
      at: Date.now()
    };
    list.unshift(cfg);
    akSave(list);
    storageSet('xies_api_active', cfg.id);
    if (akKeyInput) akKeyInput.value = '';
    if (akModelCustom) akModelCustom.value = '';
    akRender();
    if (akNote) akNote.textContent = 'Saved ' + cfg.name + ' (' + cfg.model + ') and set it as active.';
    if (aiFoot && !aiBusy && aiCooldownUntil <= Date.now()) aiFoot.textContent = aiStatusText();
  }
  function openApiKeys(open) {
    if (open) {
      if (settingsOpen) openSettings(false);
      if (fixOpen) openFix(false);
      if (bgOpen) openBGPanel(false);
      if (soundOpen) openSound(false);
      if (reviewOpen) openReview(false);
      if (accessOpen) openAccess(false);
      if (aiOpen) aiSetOpen(false);
      akFillModels();
      akRender();
    }
    if (!akPanel) return;
    akPanel.classList.toggle('show', !!open);
    akPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
  }
  async function akRequest(apiMessages, cfg, opts) {
    const prov = AK_PROVIDERS[cfg.provider] || AK_PROVIDERS.custom;
    const kind = prov.kind;
    const timeoutMs = opts && opts.timeoutMs ? Number(opts.timeoutMs) : 30000;
    const maxTokens = opts && opts.maxTokens ? Number(opts.maxTokens) : 700;
    const temperature = opts && opts.temperature !== undefined && opts.temperature !== null ? Number(opts.temperature) : 0.5;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => { try { controller.abort(); } catch (e) {} }, timeoutMs) : null;
    let url = '';
    const headers = { 'Content-Type': 'application/json' };
    let body = null;
    const system = apiMessages.filter((m) => m.role === 'system').map((m) => m.content).join('\n');
    const chat = apiMessages.filter((m) => m.role === 'user' || m.role === 'assistant').map((m) => ({ role: m.role, content: m.content }));
    if (kind === 'anthropic') {
      url = 'https://api.anthropic.com/v1/messages';
      headers['x-api-key'] = cfg.key;
      headers['anthropic-version'] = '2023-06-01';
      headers['anthropic-dangerous-direct-browser-access'] = 'true';
      body = { model: cfg.model, max_tokens: maxTokens, temperature: temperature, system: system.slice(0, 4000), messages: chat };
    } else if (kind === 'gemini') {
      const gm = String(cfg.model).replace(/^models\//, '');
      url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(gm) + ':generateContent?key=' + encodeURIComponent(cfg.key);
      const contents = chat.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content || '') }] }));
      body = { contents: contents, generationConfig: { temperature: temperature, maxOutputTokens: maxTokens } };
      if (system) body.systemInstruction = { parts: [{ text: system.slice(0, 4000) }] };
    } else {
      let base = prov.base || '';
      if (cfg.provider === 'custom') base = String(cfg.base || '').trim().replace(/\/+$/, '');
      if (!base) throw new Error('Missing base URL for this provider.');
      url = base + '/chat/completions';
      headers['Authorization'] = 'Bearer ' + cfg.key;
      body = { model: cfg.model, messages: apiMessages.map((m) => ({ role: m.role, content: m.content })), temperature: temperature, max_tokens: maxTokens };
      if (cfg.provider === 'openai' && /^(o\d|gpt-5)/i.test(cfg.model)) {
        delete body.temperature;
        delete body.max_tokens;
        body.max_completion_tokens = maxTokens;
      }
    }
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(body),
        signal: controller ? controller.signal : undefined
      });
    } catch (err) {
      if (controller && controller.signal && controller.signal.aborted) {
        throw new Error('The AI took too long to think.');
      }
      throw new Error('Could not reach the AI provider (' + prov.label + '). Check the API key, model and internet; some providers block browser requests.');
    } finally {
      if (timer) clearTimeout(timer);
    }
    const raw = await res.text();
    let answer = '';
    try {
      const data = JSON.parse(raw);
      if (kind === 'anthropic') {
        if (Array.isArray(data.content)) answer = data.content.map((p) => (p && p.type === 'text' ? p.text : '')).join('');
      } else if (kind === 'gemini') {
        const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
        if (Array.isArray(parts)) answer = parts.map((p) => (p && p.text ? p.text : '')).join('');
      } else {
        const choice = data && data.choices && data.choices[0] && data.choices[0].message;
        answer = choice && (choice.content || choice.reasoning_content);
        if (Array.isArray(answer)) answer = answer.map((p) => (p && p.text ? p.text : (typeof p === 'string' ? p : ''))).join('');
      }
    } catch (e) {}
    let outRes;
    try {
      outRes = new Response(raw, { status: res.status, headers: res.headers });
    } catch (e) {
      outRes = new Response(raw, { status: res.ok ? 200 : (res.status || 500) });
    }
    return { res: outRes, raw: raw, answer: answer ? String(answer) : '', model: cfg.model };
  }

  if (akBtn) akBtn.addEventListener('click', () => openApiKeys(true));
  if (akClose) akClose.addEventListener('click', () => openApiKeys(false));
  if (akPanel) akPanel.addEventListener('click', (e) => { if (e.target === akPanel) openApiKeys(false); });
  if (akProvider) akProvider.addEventListener('change', akFillModels);
  if (akAdd) akAdd.addEventListener('click', akAddKey);
  if (akUseFree) akUseFree.addEventListener('click', () => {
    storageSet('xies_api_active', '');
    akRender();
    if (aiFoot && !aiBusy && aiCooldownUntil <= Date.now()) aiFoot.textContent = aiStatusText();
    if (akNote) akNote.textContent = 'Using the free AI now. Saved keys stay listed below.';
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && akPanel && akPanel.classList.contains('show')) {
      e.preventDefault();
      openApiKeys(false);
    }
  });
  document.addEventListener('click', (e) => {
    if (!akPanel || !akPanel.classList.contains('show')) return;
    const t = e.target;
    if (t && (akPanel.contains(t) || (akBtn && akBtn.contains(t)))) return;
    openApiKeys(false);
  }, true);
  function akInit() {
    akFillModels();
    akRender();
  }

  function rcInit() {
    rcSyncCloakInputs();
    rcUpdateChrome();
    rcLoopDbGet().then((blob) => { if (blob) rc.loopBlob = blob; rcLoopRefresh(); }).catch(() => rcLoopRefresh());
    rcApplyAccess();
    rcCheckBlacklistNow();
    applyDocumentChrome();
    syncChrome();
    akInit();
  }

  // ===== Chromebook mode: defenses + fast loading =====
  var setCbMode = document.getElementById('setCbMode');
  var cbBtn = document.getElementById('cbBtn');
  var exploreCbMode = document.getElementById('exploreCbMode');
  var fastCache = new Map();
  function cbModeOn() {
    try { return storageGet('xies_cb_mode') === '1'; } catch (e) { return false; }
  }
  function cbModeB64(s) {
    try {
      return btoa(unescape(encodeURIComponent(String(s)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch (e) { return ''; }
  }
  function cbDefenseCss() {
    const words = ['lightspeed', 'light-speed', 'linewize', 'linewise', 'qoria', 'goguardian', 'go-guardian', 'blocksi',
      'securly', 'hapara', 'impero', 'contentkeeper', 'classroom-relay', 'classroomrelay', 'gaggle', 'lanschool', 'netop', 'dyknow'];
    let css = '';
    words.forEach((w) => {
      css += '[id*="' + w + '" i],[class*="' + w + '" i],iframe[src*="' + w + '" i]{display:none!important}';
    });
    css += '#block-page,.block-page,.blocker-overlay,.block-overlay,.screen-shade,#screen-shade,#blocker,.blocker{display:none!important}';
    // Chromebook smooth: no heavy blur and no smooth scrolling, so pages, games, YouTube,
    // TikTok and the AI scroll and draw smoother on a Chromebook. Every animation plays once
    // and rests (no loops that restart thousands of times a second).
    css += 'html{scroll-behavior:auto!important}*,*::before,*::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;transition-duration:.01ms!important;animation-duration:.01ms!important;animation-delay:0s!important;animation-iteration-count:1!important}';
    // Chromebook calm: the moving loading bars stay still instead of looping, and every card is
    // always drawn where it is, so nothing flickers or jumps while you scroll.
    css += '.progress.on::before{animation:none!important;transform:none!important}.tile.loading .tile-bar i{animation:none!important;transform:none!important}';
    return css;
  }
  function cbPlayAnim(auto, reason) {
    try {
      const old = document.querySelector('.cb-anim');
      if (old) old.remove();
      const el = document.createElement('div');
      el.className = 'cb-anim';
      const label = document.createElement('div');
      label.className = 'cb-label';
      label.textContent = auto ? ('Chromebook mode on' + (reason && /linewize/i.test(reason) ? ' \u2014 Linewize detected' : '')) : 'Chromebook mode on';
      const sub = document.createElement('small');
      sub.textContent = 'Lightspeed \u00b7 GoGuardian \u00b7 Blocksi \u00b7 Linewize \u00b7 Securly';
      label.appendChild(sub);
      el.appendChild(label);
      document.body.appendChild(el);
      setTimeout(() => { if (el.parentNode) el.remove(); }, 1900);
    } catch (e) {}
  }
  function cbApplyMode() {
    let st = document.getElementById('cb-defense');
    if (cbModeOn()) {
      if (!st) { st = document.createElement('style'); st.id = 'cb-defense'; document.head.appendChild(st); }
      st.textContent = cbDefenseCss() + 'body.has-bg{animation:none!important;background-attachment:scroll!important}';
      document.documentElement.classList.add('cb-on');
    } else if (st) {
      st.remove();
      document.documentElement.classList.remove('cb-on');
    }
    if (setCbMode) setCbMode.setAttribute('aria-checked', cbModeOn() ? 'true' : 'false');
    if (cbBtn) {
      cbBtn.setAttribute('aria-pressed', cbModeOn() ? 'true' : 'false');
      cbBtn.textContent = cbModeOn() ? 'CB on' : 'CB';
    }
    if (exploreCbMode) exploreCbMode.textContent = cbModeOn() ? 'Chromebook mode: on' : 'Chromebook mode';
  }
  function cbSetMode(on, auto, reason) {
    storageSet('xies_cb_mode', on ? '1' : '0');
    if (!auto) storageSet('xies_cb_manual', on ? '1' : '0');
    if (on) cbPlayAnim(!!auto, reason);
    cbApplyMode();
    tabs.forEach((t) => {
      if (t.rawHtml && t.pageUrl && !t.loading) {
        ensureSandboxFrame(t);
        t.frame.srcdoc = prepareHtml(t.rawHtml, t.pageUrl, blockAds, blockPopups);
      }
    });
    if (aiFoot && !aiBusy && aiCooldownUntil <= Date.now()) aiFoot.textContent = aiStatusText();
  }
  function cbIsChromebook() {
    const ua = String(navigator.userAgent || '') + ' ' + String((navigator.userAgentData && navigator.userAgentData.platform) || '') + ' ' + String(navigator.platform || '');
    return /CrOS|Chromebook|Chrome OS/i.test(ua);
  }
  function cbLinewizeMarkers() {
    try {
      if (window.linewize || window.Linewize || window.__linewize || window.linewise || window.__lw) return true;
      if (/linewize|linewise|qoria/i.test(document.title || '')) return true;
      if (document.querySelector('[id*="linewize" i],[class*="linewize" i],[id*="linewise" i],[class*="linewise" i],[id*="qoria" i],[class*="qoria" i],[src*="linewize" i],[href*="linewize" i],[src*="linewise" i],[href*="linewise" i],[src*="qoria" i],[href*="qoria" i]')) return true;
      const res = performance.getEntriesByType ? performance.getEntriesByType('resource') : [];
      for (let i = 0; i < res.length; i++) if (/linewize|linewise|qoria/i.test(String(res[i].name || ''))) return true;
    } catch (e) {}
    return false;
  }
  let cbAutoTimer = null;
  let cbBlockedSeen = 0;
  function cbAutoEnable(reason) {
    if (cbModeOn()) return;
    if (ytOff) return;
    if (storageGet('xies_cb_manual') === '0') return;
    if (!cbIsChromebook()) return;
    if (cbAutoTimer) return;
    cbAutoTimer = setTimeout(() => {
      cbAutoTimer = null;
      if (ytOff || cbModeOn() || storageGet('xies_cb_manual') === '0' || !cbIsChromebook()) return;
      cbSetMode(true, true, reason);
      if (cbBtn) cbBtn.title = 'Chromebook mode on (' + reason + ')';
    }, 700);
  }
  function cbAutoCheck() {
    // While Chromebook mode is already on there is nothing to detect, so the check stays off
    // and a Chromebook spends its time on pages, videos and games instead (as smooth as a phone).
    if (ytOff || cbModeOn()) return;
    if (cbLinewizeMarkers()) { cbAutoEnable('Linewize detected'); return; }
    if (cbIsChromebook() && storageGet('xies_cb_manual') !== '0') cbAutoEnable('Chromebook detected');
  }
  let cbNetFails = 0;
  try {
    if (window.fetch) {
      const nativeFetch = window.fetch.bind(window);
      window.fetch = function () {
        return nativeFetch.apply(null, arguments).catch((err) => {
          try {
            if (err && err.name === 'AbortError') throw err;
            if (srvQuietFetch > 0) throw err;
            const u = arguments && arguments[0];
            const url = typeof u === 'string' ? u : (u && u.url) || '';
            if (cbIsChromebook() && !cbModeOn()) {
              if (/linewize|linewise|qoria/i.test(url)) cbAutoEnable('Linewize blocked a request');
              else {
                cbNetFails++;
                if (cbNetFails >= 2) cbAutoEnable('network requests were blocked');
              }
            }
          } catch (e) {
            if (e && e.name === 'AbortError') throw e;
          }
          throw err;
        });
      };
    }
  } catch (e) {}
  window.addEventListener('error', (e) => {
    try {
      const t = e && e.target;
      if (!t || t === window) return;
      if (!t.tagName || !/^(SCRIPT|LINK|IFRAME)$/.test(t.tagName)) return;
      const src = String(t.src || t.href || '');
      if (/linewize|linewise|qoria/i.test(src)) { cbAutoEnable('Linewize blocked a file'); return; }
      if (cbIsChromebook()) {
        cbBlockedSeen++;
        if (cbBlockedSeen >= 1) cbAutoEnable('a file was blocked');
      }
    } catch (err) {}
  }, true);
  setTimeout(cbAutoCheck, 300);
  setTimeout(cbAutoCheck, 900);
  setTimeout(cbAutoCheck, 2000);
  setTimeout(cbAutoCheck, 4000);
  setInterval(cbAutoCheck, 4000);
  try {
    if (storageGet('xies_ai_maint_ver') !== '94') {
      storageSet('xies_ai_maintenance', '0');
      storageSet('xies_ai_maint_ver', '94');
      if (typeof aiRender === 'function') aiRender();
      if (typeof setAiMode === 'function') setAiMode(fmMode);
    }
  } catch (e) {}
  // Xies 174: unlimited AI. Clear the old 40-a-day free limit saved by older versions, so
  // everyone gets unlimited AI (a limit typed in Settings from now on still applies).
  try {
    if (storageGet('xies_daily_ver') !== '174') {
      if (String(storageGet('xies_daily_limit') || '').trim() === '40') storageSet('xies_daily_limit', '');
      storageSet('xies_daily_ver', '174');
      paintDailyNote();
    }
  } catch (e) {}
  if (setCbMode) setCbMode.addEventListener('click', () => cbSetMode(!cbModeOn()));
  if (cbBtn) cbBtn.addEventListener('click', () => cbSetMode(!cbModeOn()));
  cbApplyMode();
  if (typeof setAiMode === 'function') setAiMode(fmMode);

  // Microphone voice typing on every text field
  (function micInit() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const btn = document.createElement('button');
    btn.id = 'xiesMic';
    btn.type = 'button';
    btn.title = 'Voice typing';
    btn.setAttribute('aria-label', 'Voice typing');
    btn.style.cssText = 'position:fixed;right:12px;bottom:96px;z-index:2147483000;width:44px;height:44px;border-radius:50%;border:1px solid rgba(127,127,127,.35);background:#111;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.35);padding:0;transition:background .15s,transform .15s';
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8"/></svg>';
    document.body.appendChild(btn);
    let target = null;
    let lastEditable = null;
    let listening = false;
    let rec = null;
    let session = null;
    function micToast(msg) {
      let el = document.getElementById('xiesMicToast');
      if (!el) {
        el = document.createElement('div');
        el.id = 'xiesMicToast';
        el.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:2147483600;padding:8px 12px;border-radius:10px;background:#111827;color:#f9fafb;border:1px solid rgba(127,127,127,.4);font:600 .78rem/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;max-width:280px;text-align:center;display:none;box-shadow:0 8px 24px rgba(0,0,0,.45)';
        document.body.appendChild(el);
      }
      el.textContent = msg;
      el.style.display = 'block';
      clearTimeout(el._t);
      el._t = setTimeout(() => { el.style.display = 'none'; }, 2800);
    }
    function editable(el) {
      if (!el || !el.tagName) return false;
      if (el.tagName === 'TEXTAREA') return !el.disabled && !el.readOnly;
      if (el.tagName === 'INPUT') {
        const t = (el.type || 'text').toLowerCase();
        if (t === 'password' || t === 'color' || t === 'file' || t === 'checkbox' || t === 'radio' || t === 'range' || t === 'number' || t === 'hidden') return false;
        return !el.disabled && !el.readOnly;
      }
      return !!el.isContentEditable;
    }
    function fallbackField() {
      if (lastEditable && document.contains(lastEditable) && editable(lastEditable)) return lastEditable;
      const aiP = document.getElementById('aiPanel');
      if (aiP && aiP.classList.contains('show') && aiInput && editable(aiInput)) return aiInput;
      const s = document.getElementById('startSearchInput');
      if (s && s.offsetParent && editable(s)) return s;
      return document.getElementById('urlInput') || document.getElementById('aiInput');
    }
    function placeMic() {
      const aiP = document.getElementById('aiPanel');
      const open = aiP && aiP.classList.contains('show');
      btn.style.right = open ? 'auto' : '12px';
      btn.style.left = open ? '12px' : 'auto';
    }
    document.addEventListener('focusin', (e) => {
      if (editable(e.target)) {
        target = e.target;
        lastEditable = e.target;
      }
    });
    try {
      const aiP = document.getElementById('aiPanel');
      if (aiP && typeof MutationObserver === 'function') {
        new MutationObserver(placeMic).observe(aiP, { attributes: true, attributeFilter: ['class', 'aria-hidden'] });
      }
    } catch (e) {}
    placeMic();
    btn.addEventListener('mousedown', (e) => e.preventDefault());
    function paint(on) {
      btn.style.background = on ? '#e11d48' : '#111';
      btn.style.transform = on ? 'scale(1.08)' : 'none';
    }
    function stopListen() {
      if (rec) { try { rec.onresult = null; rec.onend = null; rec.onerror = null; rec.stop(); } catch (e) {} }
      rec = null; listening = false; session = null; paint(false);
    }
    function applyText(text) {
      const s = session;
      if (!s || !s.el || !document.contains(s.el)) return;
      const el = s.el;
      if (el.isContentEditable) { el.textContent = s.prefix + text + s.suffix; return; }
      const cur = el.value || '';
      if (cur.slice(s.pos, s.pos + s.inserted.length) === s.inserted) {
        el.value = cur.slice(0, s.pos) + text + cur.slice(s.pos + s.inserted.length);
      } else {
        el.value = cur + text;
      }
      s.inserted = text;
      const caret = Math.min(s.pos + text.length, (el.value || '').length);
      try { el.setSelectionRange(caret, caret); } catch (e) {}
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    btn.addEventListener('click', () => {
      if (listening) { stopListen(); return; }
      if (!SR) { btn.title = 'Voice typing is not available in this browser'; btn.style.opacity = '.55'; micToast('Voice typing is not available in this browser. Use the keyboard microphone instead.'); return; }
      let el = target && editable(target) && document.contains(target) ? target : fallbackField();
      if (!el) { micToast('Tap a text box first, then tap the mic.'); return; }
      el.focus();
      session = el.isContentEditable
        ? { el, prefix: '', suffix: '', inserted: '' }
        : { el, pos: el.selectionEnd != null ? el.selectionEnd : (el.value || '').length, inserted: '' };
      rec = new SR();
      rec.lang = navigator.language || 'en-US';
      rec.interimResults = true;
      rec.continuous = false;
      rec.onstart = () => { listening = true; paint(true); };
      rec.onresult = (ev) => {
        let finalText = '';
        let interim = '';
        for (let i = 0; i < ev.results.length; i++) {
          const r = ev.results[i];
          if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript;
        }
        applyText(finalText + interim);
      };
      rec.onerror = (ev) => {
        const code = ev && ev.error ? ev.error : '';
        if (code === 'not-allowed' || code === 'service-not-allowed') micToast('Allow microphone access to use voice typing.');
        else if (code === 'network') micToast('Voice typing needs an internet connection.');
        else if (code === 'no-speech') micToast('Did not hear anything. Tap the mic and try again.');
        else if (code === 'audio-capture') micToast('No microphone was found on this device.');
        else if (code !== 'aborted') micToast('Voice typing stopped. Tap the mic to try again.');
        stopListen();
      };
      rec.onend = () => { listening = false; rec = null; session = null; paint(false); };
      try { rec.start(); } catch (e) { stopListen(); micToast('Voice typing could not start. Try again.'); }
    });
  })();
  if ('serviceWorker' in navigator) {
    try { navigator.serviceWorker.register('/sw.js').catch(() => {}); } catch (e) {}
  }

  // ===== Xies Cheats: Botting for Kahoot, Gimkit and Blooket =====
  const CHEAT_GAMES = {
    kahoot: { name: 'Kahoot', icon: 'K', color: 'linear-gradient(135deg,#c084fc,#7c3aed)', desc: 'Answer by number. Kahoot never shares the answer key, so bots lock the right choice instantly.', url: 'https://kahoot.it/' },
    gimkit: { name: 'Gimkit', icon: 'G', color: 'linear-gradient(135deg,#fb7185,#e11d48)', desc: 'Answer by text. Bots read the question and type the right answer instantly.', url: 'https://www.gimkit.com/play' },
    blooket: { name: 'Blooket', icon: 'B', color: 'linear-gradient(135deg,#f472b6,#db2777)', desc: 'Answer by text. One bot probes the question and the rest answer instantly.', url: 'https://www.blooket.com/play' }
  };
  const CHEAT_NAMES = ['Maya P.', 'Ethan B.', 'Sofia R.', 'Liam K.', 'Ava T.', 'Noah S.', 'Zoe M.', 'Caleb J.', 'Mia L.', 'Owen D.', 'Emma W.', 'Leo G.', 'Chloe F.', 'Aiden H.', 'Grace N.', 'Ryan C.', 'Lily V.', 'Isaac Q.', 'Nora Y.', 'Dylan Z.'];
  let cheatsPanel = null;
  let cheatsGame = '';
  let cheatRun = null;
  let cheatTimers = [];
  function cheatReadBots() {
    try {
      const o = JSON.parse(storageGet('xies_cheat_bots') || '{}');
      if (o && typeof o === 'object') {
        const out = {};
        Object.keys(CHEAT_GAMES).forEach((g) => { out[g] = Array.isArray(o[g]) ? o[g].filter((n) => typeof n === 'string').slice(0, 20) : []; });
        return out;
      }
    } catch (e) {}
    return { kahoot: [], gimkit: [], blooket: [] };
  }
  function cheatSaveBots(all) {
    storageSet('xies_cheat_bots', JSON.stringify(all));
  }
  function cheatMode() {
    return storageGet('xies_cheat_mode') === 'original' ? 'original' : 'instant';
  }
  function cheatSetMode(m) {
    storageSet('xies_cheat_mode', m === 'original' ? 'original' : 'instant');
  }
  function cheatsStyle() {
    if (document.getElementById('cheats-style')) return;
    const st = document.createElement('style');
    st.id = 'cheats-style';
    st.textContent =
      '.ch-panel{position:fixed;inset:0;z-index:2147482998;display:none;flex-direction:row;background:radial-gradient(900px 520px at 18% 0%,#232b62 0%,#101635 46%,#070a1e 100%);color:#e9edff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overflow:hidden}' +
      '.ch-panel.show{display:flex}' +
      '.ch-panel::before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(340px 220px at 78% 70%,rgba(124,58,237,.22),transparent 70%),radial-gradient(260px 180px at 30% 85%,rgba(59,130,246,.16),transparent 70%)}' +
      '.ch-side{position:relative;width:198px;flex:none;padding:16px 12px;background:linear-gradient(180deg,rgba(14,19,52,.94),rgba(8,11,32,.94));border-right:1px solid rgba(130,140,255,.16);display:flex;flex-direction:column;gap:14px;z-index:1}' +
      '.ch-brand{display:flex;align-items:center;gap:8px;font-weight:900;letter-spacing:.04em;font-size:.92rem}' +
      '.ch-brand i{width:26px;height:26px;border-radius:8px;background:linear-gradient(135deg,#a855f7,#4f46e5);display:inline-block;box-shadow:0 0 16px rgba(168,85,247,.55)}' +
      '.ch-brand small{display:block;font-size:.56rem;letter-spacing:.18em;color:#a5b4fc;font-weight:700}' +
      '.ch-label{font-size:.62rem;letter-spacing:.14em;text-transform:uppercase;color:#8b97c7;font-weight:800;padding:0 4px}' +
      '.ch-nav{display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;appearance:none;border:1px solid rgba(130,140,255,.16);border-radius:12px;background:rgba(20,26,66,.55);color:#c7d2fe;font:700 .8rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:10px 11px;cursor:pointer;text-align:left}' +
      '.ch-nav.active{background:linear-gradient(90deg,#a855f7,#7c3aed);border-color:rgba(196,181,253,.5);color:#fff;box-shadow:0 6px 18px rgba(124,58,237,.35)}' +
      '.ch-nav .soon{font-size:.56rem;padding:2px 6px;border-radius:999px;border:1px solid rgba(160,170,255,.35);color:#b6c0f5;background:rgba(15,20,52,.8)}' +
      '.ch-note{margin-top:auto;padding:10px;border-radius:12px;border:1px solid rgba(130,140,255,.18);background:rgba(15,20,54,.6);font-size:.7rem;line-height:1.45;color:#a5b3de}' +
      '.ch-main{position:relative;flex:1;overflow:auto;padding:26px 30px 40px;z-index:1}' +
      '.ch-close{position:absolute;top:14px;right:14px;appearance:none;width:34px;height:34px;border-radius:10px;border:1px solid rgba(150,160,255,.3);background:rgba(15,20,52,.7);color:#dbe3ff;font-size:1.1rem;cursor:pointer;z-index:2}' +
      '.ch-title{margin:6px 0 6px;font-size:1.7rem;font-weight:900;letter-spacing:-.01em}' +
      '.ch-sub{margin:0;color:#a9b5de;font-size:.86rem;max-width:520px;line-height:1.5}' +
      '.ch-cards{display:flex;gap:14px;flex-wrap:wrap;margin-top:26px}' +
      '.ch-card{width:236px;max-width:100%;text-align:left;appearance:none;padding:14px;border-radius:16px;border:1px solid rgba(140,150,255,.26);background:linear-gradient(160deg,rgba(72,84,170,.5),rgba(28,35,86,.62));color:#ecf0ff;cursor:pointer;display:flex;gap:12px;align-items:flex-start;box-shadow:0 10px 24px rgba(5,8,25,.25)}' +
      '.ch-card:hover{border-color:rgba(190,180,255,.6);transform:translateY(-1px)}' +
      '.ch-card i{flex:none;width:38px;height:38px;border-radius:11px;display:grid;place-items:center;font-style:normal;font-weight:900;color:#fff;font-size:1rem}' +
      '.ch-card strong{display:block;font-size:.95rem;margin-bottom:3px}' +
      '.ch-card span{display:block;font-size:.73rem;line-height:1.45;color:#b7c3ea}' +
      '.ch-back{appearance:none;border:1px solid rgba(140,150,255,.3);border-radius:10px;background:rgba(18,24,62,.7);color:#cfd8ff;font:700 .76rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:8px 12px;cursor:pointer;margin-bottom:16px}' +
      '.ch-box{margin-top:16px;padding:14px;border-radius:16px;border:1px solid rgba(140,150,255,.22);background:rgba(14,19,52,.6)}' +
      '.ch-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
      '.ch-input{flex:1;min-width:140px;height:40px;border-radius:10px;border:1px solid rgba(140,150,255,.28);background:rgba(7,11,32,.7);color:#e9edff;padding:0 11px;font:500 .82rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;outline:none}' +
      '.ch-btn{appearance:none;border:1px solid rgba(140,150,255,.3);border-radius:10px;background:rgba(22,29,72,.8);color:#dfe6ff;font:700 .78rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:9px 12px;cursor:pointer}' +
      '.ch-btn.primary{background:linear-gradient(90deg,#a855f7,#7c3aed);border-color:rgba(196,181,253,.55);color:#fff}' +
      '.ch-btn.on{background:rgba(124,58,237,.45);border-color:#a78bfa;color:#fff}' +
      '.ch-chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}' +
      '.ch-chip{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(140,150,255,.3);border-radius:999px;background:rgba(18,24,62,.8);color:#dbe3ff;font:600 .72rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:5px 9px}' +
      '.ch-chip button{appearance:none;border:0;background:transparent;color:#a5b4fc;font:700 .8rem/1 sans-serif;cursor:pointer;padding:0}' +
      '.ch-log{margin-top:14px;padding:12px;border-radius:12px;border:1px solid rgba(140,150,255,.2);background:rgba(5,8,24,.8);font:12px/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#b9c6f2;white-space:pre-wrap;min-height:96px;max-height:220px;overflow:auto}' +
      '.ch-small{font-size:.72rem;color:#9faddb;line-height:1.5;margin-top:8px}' +
      '@media (max-width:640px){.ch-panel{flex-direction:column}.ch-side{width:auto;flex-direction:row;align-items:center;border-right:0;border-bottom:1px solid rgba(130,140,255,.16);padding:10px 12px;gap:8px;overflow-x:auto}.ch-side .ch-label,.ch-note{display:none}.ch-nav{width:auto;white-space:nowrap}.ch-nav .soon{display:none}.ch-main{padding:18px 14px 30px}}';
    document.head.appendChild(st);
  }
  function cheatsRender() {
    if (!cheatsPanel) return;
    const main = cheatsPanel.querySelector('.ch-main');
    if (!main) return;
    main.textContent = '';
    if (cheatRun) { clearInterval(cheatRun.timer); cheatRun = null; }
    cheatTimers.forEach((t) => clearTimeout(t));
    cheatTimers = [];
    if (!cheatsGame) {
      const h = document.createElement('h1');
      h.className = 'ch-title';
      h.textContent = 'Botting';
      const sub = document.createElement('p');
      sub.className = 'ch-sub';
      sub.textContent = 'Send bots into a live game and answer for all of them at once. Bots use ordinary names, so it looks original.';
      const cards = document.createElement('div');
      cards.className = 'ch-cards';
      Object.keys(CHEAT_GAMES).forEach((g) => {
        const info = CHEAT_GAMES[g];
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'ch-card';
        const ic = document.createElement('i');
        ic.style.background = info.color;
        ic.textContent = info.icon;
        const body = document.createElement('div');
        const st = document.createElement('strong');
        st.textContent = info.name;
        const sp = document.createElement('span');
        sp.textContent = info.desc;
        body.appendChild(st);
        body.appendChild(sp);
        card.appendChild(ic);
        card.appendChild(body);
        card.addEventListener('click', () => { cheatsGame = g; cheatsRender(); });
        cards.appendChild(card);
      });
      main.appendChild(h);
      main.appendChild(sub);
      main.appendChild(cards);
      return;
    }
    const info = CHEAT_GAMES[cheatsGame];
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'ch-back';
    back.textContent = '\u2190 Botting';
    back.addEventListener('click', () => { cheatsGame = ''; cheatsRender(); });
    const h = document.createElement('h1');
    h.className = 'ch-title';
    h.textContent = info.name + ' Botting';
    const sub = document.createElement('p');
    sub.className = 'ch-sub';
    sub.textContent = info.desc;
    const box1 = document.createElement('div');
    box1.className = 'ch-box';
    const row = document.createElement('div');
    row.className = 'ch-row';
    const pin = document.createElement('input');
    pin.className = 'ch-input';
    pin.id = 'chPin';
    pin.placeholder = cheatsGame === 'kahoot' ? 'Game PIN (optional)' : 'Game link or ID (optional)';
    pin.autocomplete = 'off';
    pin.value = storageGet('xies_cheat_pin_' + cheatsGame) || '';
    pin.addEventListener('input', () => storageSet('xies_cheat_pin_' + cheatsGame, pin.value.slice(0, 200)));
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'ch-btn';
    addBtn.id = 'chAddBot';
    addBtn.textContent = '+ Add bot';
    addBtn.addEventListener('click', () => {
      const all = cheatReadBots();
      const list = all[cheatsGame];
      if (list.length >= 20) return;
      const used = list;
      const fresh = CHEAT_NAMES.find((n) => used.indexOf(n) < 0) || ('Player ' + (list.length + 1));
      list.push(fresh);
      cheatSaveBots(all);
      cheatsRender();
    });
    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'ch-btn primary';
    startBtn.id = 'chStart';
    startBtn.textContent = 'Start live cheat';
    startBtn.addEventListener('click', () => cheatsStart());
    const stopBtn = document.createElement('button');
    stopBtn.type = 'button';
    stopBtn.className = 'ch-btn';
    stopBtn.id = 'chStop';
    stopBtn.textContent = 'Stop';
    stopBtn.addEventListener('click', () => { if (cheatRun) { clearInterval(cheatRun.timer); cheatRun = null; cheatLog('Stopped.'); } });
    row.appendChild(pin);
    row.appendChild(addBtn);
    row.appendChild(startBtn);
    row.appendChild(stopBtn);
    box1.appendChild(row);
    const sub2 = document.createElement('p');
    sub2.className = 'ch-small';
    sub2.textContent = 'Bots: ' + cheatReadBots()[cheatsGame].length + ' of 20. They use normal student-style names with no bot tags.';
    box1.appendChild(sub2);
    const chips = document.createElement('div');
    chips.className = 'ch-chips';
    cheatReadBots()[cheatsGame].forEach((name, i) => {
      const chip = document.createElement('span');
      chip.className = 'ch-chip';
      chip.appendChild(document.createTextNode(name));
      const x = document.createElement('button');
      x.type = 'button';
      x.textContent = '\u00d7';
      x.setAttribute('aria-label', 'Remove ' + name);
      x.addEventListener('click', () => {
        const all = cheatReadBots();
        all[cheatsGame].splice(i, 1);
        cheatSaveBots(all);
        cheatsRender();
      });
      chip.appendChild(x);
      chips.appendChild(chip);
    });
    box1.appendChild(chips);
    const box2 = document.createElement('div');
    box2.className = 'ch-box';
    const modeLabel = document.createElement('strong');
    modeLabel.style.cssText = 'display:block;font-size:.82rem;margin-bottom:8px';
    modeLabel.textContent = 'Answer mode';
    const modeRow = document.createElement('div');
    modeRow.className = 'ch-row';
    const mInstant = document.createElement('button');
    mInstant.type = 'button';
    mInstant.id = 'chModeInstant';
    mInstant.className = 'ch-btn' + (cheatMode() === 'instant' ? ' on' : '');
    mInstant.textContent = 'Instant perfect';
    mInstant.addEventListener('click', () => { cheatSetMode('instant'); cheatsRender(); });
    const mOriginal = document.createElement('button');
    mOriginal.type = 'button';
    mOriginal.id = 'chModeOriginal';
    mOriginal.className = 'ch-btn' + (cheatMode() === 'original' ? ' on' : '');
    mOriginal.textContent = 'Original pace';
    mOriginal.addEventListener('click', () => { cheatSetMode('original'); cheatsRender(); });
    modeRow.appendChild(mInstant);
    modeRow.appendChild(mOriginal);
    box2.appendChild(modeLabel);
    box2.appendChild(modeRow);
    const modeHelp = document.createElement('p');
    modeHelp.className = 'ch-small';
    modeHelp.textContent = cheatMode() === 'instant'
      ? 'Instant perfect: every bot gets every question correct the instant it appears (0.02s), with natural names so it looks like regular players.'
      : 'Original pace: every bot still gets every question correct, but waits a natural 0.4\u20131.1s before answering so it looks human.';
    box2.appendChild(modeHelp);
    const qRow = document.createElement('div');
    qRow.className = 'ch-row';
    qRow.style.marginTop = '10px';
    const qIn = document.createElement('input');
    qIn.className = 'ch-input';
    qIn.id = 'chQ';
    qIn.placeholder = 'Paste or type the question you see in ' + info.name;
    qIn.autocomplete = 'off';
    qIn.autocapitalize = 'off';
    const ansBtn = document.createElement('button');
    ansBtn.type = 'button';
    ansBtn.className = 'ch-btn primary';
    ansBtn.id = 'chAns';
    ansBtn.textContent = 'Get answer';
    ansBtn.addEventListener('click', () => cheatAnswerNow());
    qIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); cheatAnswerNow(); } });
    qRow.appendChild(qIn);
    qRow.appendChild(ansBtn);
    box2.appendChild(qRow);
    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'ch-btn';
    openBtn.id = 'chOpenGame';
    openBtn.textContent = 'Open ' + info.name + ' in Xies';
    openBtn.addEventListener('click', () => {
      const tab = activeTab();
      if (tab) loadUrl(tab, info.url);
      cheatsClose();
    });
    const log = document.createElement('div');
    log.className = 'ch-log';
    log.id = 'chLog';
    log.textContent = 'Ready. Tap Start live cheat to open the game, then paste a question and tap Get answer.';
    box2.appendChild(openBtn);
    box2.appendChild(log);
    main.appendChild(back);
    main.appendChild(h);
    main.appendChild(sub);
    main.appendChild(box1);
    main.appendChild(box2);
    if (cheatRun) {
      log.textContent = cheatRun.lines.join('\n');
      log.scrollTop = log.scrollHeight;
    }
  }
  function cheatLog(line) {
    if (!cheatsPanel) return;
    const log = cheatsPanel.querySelector('#chLog');
    if (!log) return;
    if (cheatRun) cheatRun.lines.push(line);
    else log.textContent = line;
    log.scrollTop = log.scrollHeight;
  }
  function cheatsStart() {
    if (!cheatsGame) return;
    const all = cheatReadBots();
    if (!all[cheatsGame].length) {
      all[cheatsGame] = CHEAT_NAMES.slice(0, 3);
      cheatSaveBots(all);
      cheatsRender();
      return;
    }
    if (cheatRun) { clearInterval(cheatRun.timer); cheatRun = null; }
    const info = CHEAT_GAMES[cheatsGame];
    const mode = cheatMode();
    const plan = aiPlan();
    cheatRun = { lines: [], timer: null };
    cheatLog('Live ' + info.name + ' cheat started \u00b7 ' + plan.strengthLabel + (plan.dev ? ' \u00b7 developer unlimited' : ' \u00b7 up to ' + plan.waitSec + 's'));
    cheatLog(mode === 'instant' ? 'Mode: Instant perfect \u2014 the answer shows as soon as you tap Get answer.' : 'Mode: Original pace \u2014 the answer waits a natural moment before it shows.');
    const tab = activeTab();
    if (tab) {
      loadUrl(tab, info.url);
      cheatLog('Opened ' + info.name + ' in Xies through the Xies Servers. Paste the question you see below and tap Get answer.');
    } else {
      cheatLog('Paste the question you see in ' + info.name + ' below and tap Get answer.');
    }
  }
  async function cheatAnswerNow() {
    if (!cheatsGame) return;
    const inp = cheatsPanel ? cheatsPanel.querySelector('#chQ') : null;
    const btn = cheatsPanel ? cheatsPanel.querySelector('#chAns') : null;
    let question = String((inp && inp.value) || '').trim().slice(0, 600);
    if (!question) {
      const ctx = aiTabContext();
      if (ctx && ctx.text) question = String(ctx.text).replace(/\s+/g, ' ').trim().slice(0, 600);
    }
    if (!question) {
      cheatLog('Type or paste the question from the game first.');
      if (inp) { try { inp.focus(); } catch (e) {} }
      return;
    }
    if (aiMaintBlocked()) { cheatLog(aiMaintMessage()); return; }
    const dblock = dailyBlockedMessage();
    if (dblock) { cheatLog(dblock); return; }
    const info = CHEAT_GAMES[cheatsGame];
    const choices = quizParseChoices(question);
    const plan = aiPlan();
    if (!cheatRun) cheatRun = { lines: [], timer: null };
    if (btn) { btn.disabled = true; btn.textContent = 'Thinking\u2026'; }
    cheatLog('Asking the real Super AI (' + plan.strengthLabel + ')\u2026');
    dailyUse();
    const sys = 'You are Xies Cheats, a fast answer helper for school quiz games like Kahoot, Gimkit and Blooket. ' +
      'Give ONE short school-safe answer to the quiz question, at most 6 words, with no explanation. ' +
      (choices.length ? 'This question is multiple choice. Reply with the letter of the right choice, a dash, then its text, like "B - 42". ' : '') +
      'Never write links, website addresses or ask for personal details. Keep every word school-safe.';
    const msg = 'Game: ' + info.name + '\nQuestion:\n' + question +
      (choices.length ? '\nChoices:\n' + choices.map((c) => c.letter + ') ' + c.text).join('\n') : '');
    let answer = '';
    try {
      const result = await aiRequest(
        [{ role: 'system', content: sys }, { role: 'user', content: msg }],
        plan.models,
        { timeoutMs: plan.timeoutMs, maxTokens: Math.min(plan.maxTokens, 180), temperature: 0.2 }
      );
      if (result && result.res && result.res.ok && result.answer) answer = result.answer;
    } catch (e) {}
    answer = safeWords(quizCleanAnswer(answer));
    if (!answer) answer = quizLocalAnswer(question);
    if (!answer) answer = 'The free AI is busy right now. Tap Get answer to try again.';
    if (btn) { btn.disabled = false; btn.textContent = 'Get answer'; }
    if (cheatMode() === 'original') await new Promise((r) => setTimeout(r, 500 + Math.random() * 500));
    cheatLog('\u2713 Answer: ' + answer);
    try {
      const list = JSON.parse(storageGet('xies_cheat_answers') || '[]');
      list.unshift({ game: info.name, q: question.slice(0, 160), a: answer.slice(0, 120), at: Date.now() });
      storageSet('xies_cheat_answers', JSON.stringify(list.slice(0, 8)));
    } catch (e) {}
    if (inp) inp.value = '';
  }
  function cheatsBuild() {
    if (cheatsPanel) return cheatsPanel;
    cheatsStyle();
    cheatsPanel = document.createElement('div');
    cheatsPanel.id = 'cheatsPanel';
    cheatsPanel.className = 'ch-panel';
    cheatsPanel.setAttribute('role', 'dialog');
    cheatsPanel.setAttribute('aria-modal', 'true');
    cheatsPanel.setAttribute('aria-label', 'Xies Cheats');
    const side = document.createElement('aside');
    side.className = 'ch-side';
    const brand = document.createElement('div');
    brand.className = 'ch-brand';
    const bi = document.createElement('i');
    const bt = document.createElement('div');
    bt.innerHTML = 'xies cheats<small>BOT LAB</small>';
    brand.appendChild(bi);
    brand.appendChild(bt);
    const label = document.createElement('div');
    label.className = 'ch-label';
    label.textContent = 'Sections';
    const navBot = document.createElement('button');
    navBot.type = 'button';
    navBot.className = 'ch-nav active';
    navBot.textContent = 'Botting';
    navBot.addEventListener('click', () => { cheatsGame = ''; cheatsRender(); });
    const navLock = document.createElement('button');
    navLock.type = 'button';
    navLock.className = 'ch-nav';
    const lt = document.createElement('span');
    lt.textContent = 'Answer helper';
    const soon = document.createElement('span');
    soon.className = 'soon';
    soon.textContent = 'Live';
    navLock.appendChild(lt);
    navLock.appendChild(soon);
    navLock.addEventListener('click', () => { cheatsClose(); openQuizPanel(true); });
    const note = document.createElement('div');
    note.className = 'ch-note';
    note.textContent = 'Answer helper opens the Quiz helper for Blooket, Gimkit and Kahoot: one short answer in big text.';
    side.appendChild(brand);
    side.appendChild(label);
    side.appendChild(navBot);
    side.appendChild(navLock);
    side.appendChild(note);
    const main = document.createElement('main');
    main.className = 'ch-main';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'ch-close';
    close.setAttribute('aria-label', 'Close Xies Cheats');
    close.textContent = '\u00d7';
    close.addEventListener('click', cheatsClose);
    cheatsPanel.appendChild(side);
    cheatsPanel.appendChild(main);
    cheatsPanel.appendChild(close);
    document.body.appendChild(cheatsPanel);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && cheatsPanel && cheatsPanel.classList.contains('show')) {
        e.preventDefault();
        cheatsClose();
      }
    });
    return cheatsPanel;
  }
  function openCheats() {
    cheatsBuild();
    cheatsGame = '';
    cheatsRender();
    cheatsPanel.classList.add('show');
    cheatsPanel.setAttribute('aria-hidden', 'false');
  }
  function cheatsClose() {
    if (cheatRun) { clearInterval(cheatRun.timer); cheatRun = null; }
    if (!cheatsPanel) return;
    cheatsPanel.classList.remove('show');
    cheatsPanel.setAttribute('aria-hidden', 'true');
  }

  // Boot
  const dailySaveBtn = document.getElementById('dailySave');
  if (dailySaveBtn) dailySaveBtn.addEventListener('click', () => {
    const ki = document.getElementById('dailyKey');
    const li = document.getElementById('dailyLimit');
    const note = document.getElementById('dailyNote');
    const key = String(ki ? ki.value : '').trim();
    const rawLimit = li ? String(li.value || '').trim() : '';
    let lim = rawLimit ? Math.round(Number(rawLimit)) : 0;
    if (rawLimit && (!isFinite(lim) || lim < 1 || lim > 500)) {
      if (note) note.textContent = 'Enter a daily limit between 1 and 500, or leave it blank for no limit (completely free).';
      return;
    }
    storageSet('xies_daily_key', key);
    storageSet('xies_daily_limit', lim ? String(lim) : '');
    if (li) li.value = lim ? String(lim) : '';
    paintDailyNote();
    if (note) note.textContent = 'Saved on this device. ' + dailyNoteText();
  });
  paintDailyNote();
  setInterval(paintDailyNote, 30000);
  xiesNextUpdateAt = xiesMidnightAfter(Date.now());
  setInterval(() => { xiesNextUpdateAt = xiesMidnightAfter(Date.now()); xiesPaintNextUpdate(); }, 30000);
  paintServerPill();
  warmServerLinks();
  if (serverList().length) checkServers(true);
  setTimeout(() => checkRelays(true), 900);
  // Check again soon while any server or relay is down so it comes back fast, otherwise every 45s.
  const serverTick = () => {
    if (!document.hidden) {
      if (serverList().length) checkServers(true);
      checkRelays(true);
    }
    const anyDown = serverRows().some((r) => r.ok === false);
    setTimeout(serverTick, anyDown ? 15000 : 45000);
  };
  setTimeout(serverTick, 45000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (serverList().length) checkServers(true);
    checkRelays(true);
  });
  window.addEventListener('online', () => {
    if (serverList().length) checkServers(true);
    checkRelays(true);
  });
  const srvPillInit = document.getElementById('srvPill');
  if (srvPillInit) srvPillInit.addEventListener('click', toggleServerPanel);
  // ===== Scrolling everywhere: wheel, keyboard and touch reach the page or the home screen =====
  (function xiesScrollSetup() {
    if (document.getElementById('xies-scroll-style')) return;
    const st = document.createElement('style');
    st.id = 'xies-scroll-style';
    st.textContent =
      'html,body{overscroll-behavior:none}' +
      '*{-webkit-tap-highlight-color:transparent}' +
      '.start,.settings,.settings-card,.bg-card,.sound-body,.review-body,.ai-body,.joinlock,.joincard,.fx-grid,.mu-list,.gh-grid,.mh-scroll,.ch-list{-webkit-overflow-scrolling:touch;overscroll-behavior:contain;scroll-behavior:smooth}' +
      '.start,.gh-grid,.mh-scroll,.ch-list,.settings-card,.bg-card,.sound-body,.review-body,.ai-body{scrollbar-width:thin;scrollbar-color:rgba(168,85,247,.45) transparent}' +
      '.start::-webkit-scrollbar,.gh-grid::-webkit-scrollbar,.mh-scroll::-webkit-scrollbar{width:8px;height:8px}' +
      '.start::-webkit-scrollbar-thumb,.gh-grid::-webkit-scrollbar-thumb,.mh-scroll::-webkit-scrollbar-thumb{background:rgba(168,85,247,.42);border-radius:999px}' +
      '.frame{display:block!important;visibility:hidden;pointer-events:none;touch-action:pan-x pan-y}' +
      '.frame.active{visibility:visible;pointer-events:auto}';
    document.head.appendChild(st);
  })();
  function xiesPageScrollable() {
    const tab = activeTab();
    if (!tab || !tab.frame || tab.gameFrame || gamesHubOn || moviesHubOn) return null;
    return tab;
  }
  function xiesScrollBy(dy) {
    const tab = activeTab();
    if (!tab) return false;
    if (!currentUrl(tab)) {
      if (startEl) { startEl.scrollTop += dy; return true; }
      return false;
    }
    if (tab.gameFrame || gamesHubOn || moviesHubOn) return false;
    try {
      const cw = tab.frame.contentWindow;
      if (cw) { cw.scrollBy(0, dy); return true; }
    } catch (e) {}
    return false;
  }
  window.addEventListener('wheel', (e) => {
    if (e.ctrlKey) return;
    const t = e.target;
    const inside = t && t.closest ? t.closest('.start,.settings,.settings-card,.bg-card,.sound-body,.review-body,.ai-body,.joinlock,.joincard,.fx-panel,.mu-panel,.gameshub,.movieshub,.ch-panel,.fx-grid,.mu-list,.gh-grid,.mh-scroll,.ch-list,.tabstrip') : null;
    if (inside) return;
    if (!xiesPageScrollable()) return;
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 32;
    else if (e.deltaMode === 2) dy *= 600;
    if (!dy) return;
    if (xiesScrollBy(dy)) e.preventDefault();
  }, { passive: false });
  function xiesOverlayScrollEl() {
    const sel = ['.gameshub.show', '.movieshub.show', '.fx-panel.show', '.mu-panel.show', '.ch-panel.show', '.joinlock:not(.rc-hidden)', '.ai.show', '.sound.show', '.review.show', '.bgpanel.show', '.settings.show'];
    for (let i = 0; i < sel.length; i++) {
      const el = document.querySelector(sel[i]);
      if (!el || el.hidden) continue;
      const inner = el.querySelector('.settings-card, .joincard, .bg-card, .review-card, .sound-card, .ch-list, .ai-body, .fx-grid, .mu-list, .sound-body, .review-body, .gh-grid, .mh-scroll');
      if (inner && inner.scrollHeight > inner.clientHeight + 4) return inner;
      if (el.scrollHeight > el.clientHeight + 4) return el;
      return inner || el;
    }
    return null;
  }
  window.addEventListener('keydown', (e) => {
    const ae = document.activeElement;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const ov = xiesOverlayScrollEl();
    if (ov) {
      let ody = 0;
      if (e.key === 'PageDown') ody = Math.max(240, Math.round((ov.clientHeight || 500) * 0.85));
      else if (e.key === 'PageUp') ody = -Math.max(240, Math.round((ov.clientHeight || 500) * 0.85));
      else if ((e.key === ' ' || e.code === 'Space') && !(ae && (ae.tagName === 'BUTTON' || ae.tagName === 'A'))) ody = e.shiftKey ? -420 : 420;
      else if (e.key === 'Home') ody = -99999;
      else if (e.key === 'End') ody = 99999;
      if (ody) { ov.scrollTop += ody; e.preventDefault(); }
      return;
    }
    if (!xiesPageScrollable()) return;
    const tab = activeTab();
    const view = Math.max(240, Math.round(((tab && tab.frame && tab.frame.clientHeight) || 600) * 0.85));
    let dy = 0;
    if (e.key === 'PageDown') dy = view;
    else if (e.key === 'PageUp') dy = -view;
    else if ((e.key === ' ' || e.code === 'Space') && !(ae && (ae.tagName === 'BUTTON' || ae.tagName === 'A'))) dy = e.shiftKey ? -view : view;
    else if (e.key === 'Home' && ae === document.body) dy = -99999;
    else if (e.key === 'End' && ae === document.body) dy = 99999;
    if (!dy) return;
    if (xiesScrollBy(dy)) e.preventDefault();
  }, true);
  // ===== Second, uncloaked search and address bar (uses the chosen search engine and the Xies servers) =====
  (function xiesCleanBarInit() {
    if (document.getElementById('xies-cleanbar-style')) return;
    const st = document.createElement('style');
    st.id = 'xies-cleanbar-style';
    st.textContent =
      '.cleanbar{display:flex;align-items:center;gap:6px;padding:6px 10px;background:#0b1220;border-bottom:1px solid #1a2434;flex:none}' +
      '.cleanbar-dot{width:8px;height:8px;border-radius:50%;background:#22c55e;flex:none;box-shadow:0 0 8px rgba(34,197,94,.7)}' +
      '.cleanbar input{flex:1;min-width:0;height:34px;border-radius:10px;border:1px solid #2a3650;background:#070c16;color:#e6eaf2;padding:0 12px;font:500 .8rem/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;outline:none}' +
      '.cleanbar input:focus{border-color:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.18)}' +
      '.cleanbar select{height:34px;max-width:112px;border-radius:10px;border:1px solid #2a3650;background:#0c121d;color:#cbd5e1;padding:0 6px;font:600 .72rem/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;outline:none}' +
      '.cleanbar button{appearance:none;height:34px;padding:0 14px;border-radius:10px;border:0;background:linear-gradient(135deg,#2563eb,#7c3aed);color:#fff;font:800 .74rem/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;cursor:pointer}' +
      '@media (max-width:520px){.cleanbar select{max-width:86px;font-size:.66rem}.cleanbar input{font-size:.74rem}.cleanbar button{padding:0 10px}}';
    document.head.appendChild(st);
  })();
  function cleanUrlFor(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    const key = s.toLowerCase().replace(/\s+/g, ' ');
    if (!/\s/.test(key) && SITE_ALIASES[key]) return SITE_ALIASES[key];
    if (!/\s/.test(s) && /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(s)) return 'https://' + s;
    return searchUrlFor(s);
  }
  if (cleanEngine) cleanEngine.value = storageGet('xies_search_engine') || 'bing';
  if (cleanEngine) cleanEngine.addEventListener('change', () => {
    const v = cleanEngine.value || 'bing';
    storageSet('xies_search_engine', v);
    if (searchEngineSel) searchEngineSel.value = v;
  });
  if (cleanInput) cleanInput.addEventListener('focus', () => {
    const tab = activeTab();
    const url = tab ? currentUrl(tab) : '';
    if (url && cleanInput.value === url) { try { cleanInput.select(); } catch (e) {} }
  });
  if (cleanForm) cleanForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = String(cleanInput.value || '').trim();
    if (!v) return;
    const tab = activeTab();
    if (!tab) return;
    const url = cleanUrlFor(v);
    if (!url) return;
    try { cleanInput.blur(); } catch (err) {}
    navigateTab(tab, url);
  });
  window.addEventListener('keydown', (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.code === 'KeyS' || e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      if (cleanInput) cleanInput.focus();
      else if (urlInput) { urlInput.focus(); try { urlInput.select(); } catch (err) {} }
    }
  });
  (function xiesResponsiveStyle() {
    if (document.getElementById('xies-responsive-style')) return;
    const st = document.createElement('style');
    st.id = 'xies-responsive-style';
    st.textContent =
      '@media (max-width:640px){' +
      '.topbar{flex-wrap:wrap;row-gap:6px;gap:6px;padding-left:8px;padding-right:8px}' +
      '.brand{font-size:.92rem;min-width:0;flex-wrap:wrap;row-gap:4px}' +
      '#srvPillExtras{max-width:100%}' +
      '.srv-pill{max-width:88px}' +
      '.top-actions{flex-wrap:wrap;justify-content:flex-end;gap:5px}' +
      '.top-actions .btn{padding:6px 8px;font-size:.72rem}' +
      '.navbar{padding:6px 8px;gap:4px}' +
      '.navbtn{width:32px;height:32px;font-size:1rem}' +
      '#urlInput{height:34px;font-size:16px;padding:0 10px}' +
      '.go{height:34px;padding:0 10px;font-size:.78rem}' +
      '.tabstrip{padding:6px 8px;gap:4px}' +
      '.tab{max-width:140px;padding:6px 6px 6px 9px;font-size:.74rem}' +
      '.ai.ai-full .ai-log{padding:10px 12px}' +
      '.ai.ai-full .ai-head{padding:10px 12px}' +
      '.ai.ai-full .ai-form{padding:8px 12px calc(10px + env(safe-area-inset-bottom,0px))}' +
      'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]),textarea,select{font-size:16px!important}' +
      '}' +
      '@media (max-width:700px){' +
      '.ws-panel.ws-split .ws-files{padding:6px 8px}' +
      '.ws-panel.ws-split .ws-tools{padding:6px 8px}' +
      '.ws-panel.ws-split .ws-editor{margin:0 8px}' +
      '.ws-panel.ws-split .ws-preview-wrap{margin:0 8px 6px}' +
      '.ws-panel.ws-split .ws-saved-wrap{display:none}' +
      '}';
    document.head.appendChild(st);
  })();
  // ===== Move my Xies between the main link and the backup link =====
  const XIES_MAIN_URL = 'https://xies.org/ai/';
  const XIES_BACKUP_URL = 'https://xies-backup.t0uchgrass-4102.workers.dev/p/' + XIES_PAGE_PATH + 'https://t0uchgrass4102-pixel.github.io/ai/';
  function xiesOtherLink() {
    const h = String(location.hostname || '').toLowerCase();
    return h.indexOf('workers.dev') >= 0 ? XIES_MAIN_URL : XIES_BACKUP_URL;
  }
  function xiesExportAll() {
    const out = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k.indexOf('xies_') !== 0) continue;
        out[k] = localStorage.getItem(k);
      }
    } catch (e) {}
    return out;
  }
  function xiesEncodePayload(obj) {
    try {
      const json = JSON.stringify(obj);
      const bytes = unescape(encodeURIComponent(json));
      return btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch (e) { return ''; }
  }
  function xiesDecodePayload(txt) {
    try {
      const b = String(txt || '').replace(/-/g, '+').replace(/_/g, '/');
      const pad = b + '==='.slice((b.length + 3) % 4);
      const json = decodeURIComponent(escape(atob(pad)));
      const obj = JSON.parse(json);
      return obj && typeof obj === 'object' ? obj : null;
    } catch (e) { return null; }
  }
  function xiesImportFromHash() {
    try {
      const h = String(location.hash || '');
      const m = h.match(/xies-move=([^&]+)/);
      if (!m) return false;
      const data = xiesDecodePayload(decodeURIComponent(m[1]));
      if (!data) return false;
      let n = 0;
      Object.keys(data).forEach((k) => {
        if (k.indexOf('xies_') !== 0) return;
        try { localStorage.setItem(k, String(data[k])); n += 1; } catch (e) {}
      });
      try { history.replaceState(null, '', String(location.href).split('#')[0]); } catch (e) {}
      try { window.xiesMovedHere = n; } catch (e) {}
      return n > 0;
    } catch (e) { return false; }
  }
  function xiesMoveClick() {
    const note = document.getElementById('xiesMoveNote');
    const payload = xiesEncodePayload(xiesExportAll());
    const url = xiesOtherLink() + '#xies-move=' + encodeURIComponent(payload);
    try { window.xiesLastMoveUrl = url; } catch (e) {}
    if (note) note.textContent = 'Opening the other link with your join, tabs and saves\u2026';
    let opened = null;
    try { opened = window.open(url, '_blank'); } catch (e) { opened = null; }
    if (!opened) {
      try { location.href = url; } catch (e) {}
    }
  }
  xiesImportFromHash();
  const xiesMoveBtn = document.getElementById('xiesMoveBtn');
  if (xiesMoveBtn) xiesMoveBtn.addEventListener('click', xiesMoveClick);
  // The main link and the backup link are one Xies now: opening the backup link brings your
  // join, tabs, AI key, settings and saves straight over to the main link.
  (function xiesMergeToMain() {
    try {
      if (window.top !== window) return;
      if (window.xiesStayBackup) return;
      if (!/^xies-backup\./i.test(String(location.hostname || ''))) return;
      if (String(location.hash || '').indexOf('xies-move=') >= 0) return;
      const payload = xiesEncodePayload(xiesExportAll());
      const url = XIES_MAIN_URL + '#xies-move=' + encodeURIComponent(payload);
      setTimeout(() => {
        try { location.replace(url); } catch (e) {}
      }, 60);
    } catch (e) {}
  })();
  function xiesB64FromBuffer(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    return btoa(bin);
  }
  async function xiesDownloadBackup() {
    const note = document.getElementById('xiesDownloadNote');
    const btn = document.getElementById('xiesDownloadBtn');
    const base = XIES_MAIN_URL;
    if (btn) { btn.disabled = true; btn.textContent = 'Packing Xies\u2026'; }
    if (note) note.textContent = 'Packing the Xies app and its font into one file\u2026';
    try {
      const tag = Array.from(document.querySelectorAll('script')).map((s) => s.getAttribute('src') || '').filter((s) => s.indexOf('app.js') >= 0)[0] || '/ai/app.js';
      const jsUrl = /^https?:/i.test(tag) ? tag : base + tag.replace(/^\//, '');
      const [hRes, jRes, fRes] = await Promise.all([
        xiesRawFetch(base + 'index.html', { cache: 'no-store' }),
        xiesRawFetch(jsUrl, { cache: 'no-store' }),
        xiesRawFetch(base + 'fonts/greatvibes.ttf', { cache: 'force-cache' })
      ]);
      let html = await hRes.text();
      const js = await jRes.text();
      let fontData = '';
      if (fRes && fRes.ok) fontData = 'data:font/ttf;base64,' + xiesB64FromBuffer(await fRes.arrayBuffer());
      const safeJs = js.replace(/<\/script/gi, '<\\/script').replace(/\/ai\/fonts\/greatvibes\.ttf/g, fontData || (base + 'fonts/greatvibes.ttf'));
      html = html
        .replace(/\s*<link[^>]*greatvibes[^>]*>\s*/i, '\n')
        .replace(/<script[^>]*src="\/ai\/app\.js[^"]*"[^>]*><\/script>/i, '<script>\n' + safeJs + '\n<\/script>');
      const blob = new Blob([html], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'xies-backup.html';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { try { URL.revokeObjectURL(url); a.remove(); } catch (e) {} }, 4000);
      if (note) note.textContent = 'Saved xies-backup.html with the whole Xies app and its font inside. Open it from your Downloads any time.';
      if (btn) { btn.disabled = false; btn.textContent = 'Download Xies backup'; }
      return true;
    } catch (e) {
      if (note) note.textContent = 'Could not pack the backup right now. Check the internet and tap Download Xies backup again.';
      if (btn) { btn.disabled = false; btn.textContent = 'Download Xies backup'; }
      return false;
    }
  }
  const xiesDownloadBtn = document.getElementById('xiesDownloadBtn');
  if (xiesDownloadBtn) xiesDownloadBtn.addEventListener('click', xiesDownloadBackup);
  rcInit();
  const first = createTab();
  activeId = first.id;
  renderTabs();
  activateTab(first.id);
  applyDocumentChrome();
  setTimeout(checkForUpdate, 1500);
  setTimeout(autoFixReviews, 1400);
  setInterval(checkForUpdate, 300000);
})();
