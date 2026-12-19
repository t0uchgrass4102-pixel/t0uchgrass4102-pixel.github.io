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

  const PROXIES = [
    (u) => 'https://proxy.cors.dev/' + u,
    (u) => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
    (u) => 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u)
  ];

  const QUICK_LINKS = [
    { name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Main_Page', color: '#3b82f6', letter: 'W' },
    { name: 'Bing', url: 'https://www.bing.com/', color: '#f97316', letter: 'B' },
    { name: 'Hacker News', url: 'https://news.ycombinator.com/', color: '#fb923c', letter: 'H' },
    { name: 'W3Schools', url: 'https://www.w3schools.com/', color: '#22c55e', letter: 'W' },
    { name: 'MDN', url: 'https://developer.mozilla.org/', color: '#64748b', letter: 'M' },
    { name: 'YouTube', url: 'https://www.youtube.com/', color: '#ef4444', letter: 'Y' },
    { name: 'TikTok', url: 'https://www.tiktok.com/', color: '#ec4899', letter: 'T' },
    { name: 'Kick', url: 'https://kick.com/', color: '#22c55e', letter: 'K' },
    { name: 'Twitch', url: 'https://www.twitch.tv/', color: '#9146ff', letter: 'T' },
    { name: 'Roblox', url: 'https://www.roblox.com/', color: '#e11d48', letter: 'R' },
    { name: 'FNAF', url: 'https://www.scottgames.com/', color: '#7c3aed', letter: 'F' },
    { name: 'FNF', url: 'https://www.newgrounds.com/portal/view/770371', color: '#facc15', letter: 'F' },
    { name: 'Fortnite', url: 'https://www.fortnite.com/', color: '#8b5cf6', letter: 'F' },
    { name: 'Minecraft', url: 'https://www.minecraft.net/', color: '#16a34a', letter: 'M' },
    { name: 'Example', url: 'https://example.com/', color: '#a78bfa', letter: 'E' }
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
  const gamesPanel = document.getElementById('gamesPanel');
  const gamesClose = document.getElementById('gamesClose');
  const playBlockWorld = document.getElementById('playBlockWorld');
  const slashEl = document.getElementById('slash');
  let slashTimer = null;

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
    fnf: 'https://www.newgrounds.com/portal/view/770371',
    fnaf: 'https://www.scottgames.com/',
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

  function parseTikTok(rawUrl) {
    let u;
    try { u = new URL(rawUrl); } catch (e) { return null; }
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    if (host !== 'tiktok.com' && !host.endsWith('.tiktok.com')) return null;
    const m = u.pathname.match(/\/video\/(\d+)/);
    return m ? { id: m[1] } : null;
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
    let u;
    try { u = new URL(rawUrl); } catch (e) { return null; }
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    const path = u.pathname;
    if (host === 'youtube.com' && (path === '/' || path === '') && !parseYouTube(rawUrl)) {
      return { name: 'YouTube', query: 'site:youtube.com inurl:watch ', color: '#ef4444' };
    }
    if (host === 'tiktok.com' && (path === '/' || path === '/foryou' || path === '/following' || path === '/explore' || path === '/search')) {
      return { name: 'TikTok', query: 'site:tiktok.com inurl:video ', color: '#ec4899' };
    }
    if (host === 'twitch.tv' && (path === '/' || path === '')) {
      return { name: 'Twitch', query: 'site:twitch.tv ', color: '#9146ff' };
    }
    if (host === 'kick.com' && (path === '/' || path === '')) {
      return { name: 'Kick', query: 'site:kick.com ', color: '#22c55e' };
    }
    return null;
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

  function loadEmbed(tab, url) {
    const frame = tab.frame;
    frame.removeAttribute('srcdoc');
    frame.removeAttribute('sandbox');
    frame.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
    frame.setAttribute('allowfullscreen', '');
    frame.allowFullscreen = true;
    frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    frame.src = url;
  }

  function youtubeEmbedUrl(yt) {
    const params = new URLSearchParams();
    params.set('rel', '0');
    params.set('modestbranding', '1');
    params.set('playsinline', '1');
    if (yt.start) params.set('start', yt.start);
    if (yt.id) {
      if (yt.list) params.set('list', yt.list);
      return 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(yt.id) + '?' + params.toString();
    }
    params.set('list', yt.list);
    params.set('listType', 'playlist');
    return 'https://www.youtube-nocookie.com/embed/videoseries?' + params.toString();
  }

  function resetFrame(tab) {
    const frame = tab.frame;
    frame.removeAttribute('srcdoc');
    frame.removeAttribute('src');
    frame.removeAttribute('allow');
    frame.removeAttribute('allowfullscreen');
    frame.removeAttribute('referrerpolicy');
    frame.allowFullscreen = false;
    frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads');
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.srcdoc = LOADING_DOC;
  }

  function ensureSandboxFrame(tab) {
    if (!tab.frame.hasAttribute('sandbox')) resetFrame(tab);
  }

  function loadYouTube(tab, yt) {
    const frame = tab.frame;
    frame.removeAttribute('srcdoc');
    frame.removeAttribute('sandbox');
    frame.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen');
    frame.setAttribute('allowfullscreen', '');
    frame.allowFullscreen = true;
    frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    frame.src = youtubeEmbedUrl(yt);
  }

  function youtubeDoc(yt, originalUrl) {
    const params = new URLSearchParams();
    params.set('rel', '0');
    params.set('modestbranding', '1');
    params.set('playsinline', '1');
    if (yt.start) params.set('start', yt.start);
    let src;
    if (yt.id) {
      if (yt.list) params.set('list', yt.list);
      src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(yt.id) + '?' + params.toString();
    } else {
      params.set('list', yt.list);
      params.set('listType', 'playlist');
      src = 'https://www.youtube-nocookie.com/embed/videoseries?' + params.toString();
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

  function injectedHead(url, blockAds, blockPopups) {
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
    const inject = injectedHead(url, blockAds, blockPopups);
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
      const apps = ['fortnite.com', 'roblox.com', 'scottgames.com', 'minecraft.net', 'newgrounds.com'];
      for (const d of apps) if (host === d || host.endsWith('.' + d)) return host;
    } catch (e) {}
    return '';
  }

  function isBlackApp(url, html) {
    return !!appHostOf(url);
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
      '</main><script>(function(){var base=' + siteQuery + ';var f=document.getElementById("f");var q=document.getElementById("q");f.addEventListener("submit",function(e){e.preventDefault();var v=q.value.trim();if(!v)return;parent.postMessage({source:"xies",type:"navigate",url:"https://www.bing.com/search?q="+encodeURIComponent(base+v)},"*");});})();<\/script></body></html>';
  }

  function errorDoc(url, err) {
    const detail = err && err.message ? err.message : 'The page could not be fetched.';
    return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
      'html,body{height:100%;margin:0}' +
      'body{display:grid;place-items:center;background:#0d1118;color:#dbe3f2;' +
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:24px;text-align:center}' +
      '.box{max-width:360px}h1{font-size:1.05rem;margin:0 0 8px}' +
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

  async function fetchViaProxy(url) {
    const attempts = PROXIES.map((build) => new Promise((resolve, reject) => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => {
        ctrl.abort();
        reject(new Error('Relay timed out'));
      }, 9000);
      fetch(build(url), { signal: ctrl.signal, cache: 'no-store' })
        .then((res) => {
          if (!res.ok) throw new Error('Relay returned HTTP ' + res.status);
          return res.text();
        })
        .then((text) => {
          clearTimeout(timer);
          if (!text || text.length < 20) throw new Error('Relay returned an empty page');
          resolve(text);
        })
        .catch((err) => {
          clearTimeout(timer);
          reject(err);
        });
    }));
    const fail = () => new Error('All free relays failed or timed out. Public proxies can be blocked or busy \u2014 try again in a moment.');
    if (Promise.any) {
      try { return await Promise.any(attempts); } catch (e) {}
    }
    return await new Promise((resolve, reject) => {
      let left = attempts.length;
      attempts.forEach((p) => p.then(resolve, () => {
        left--;
        if (left === 0) reject(fail());
      }));
    });
  }

  function createTab() {
    const id = nextId++;
    const frame = document.createElement('iframe');
    frame.className = 'frame';
    frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads');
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
    if (document.activeElement !== urlInput) urlInput.value = url;
    backBtn.disabled = !(tab && tab.index > 0);
    reloadBtn.disabled = !(tab && tab.index >= 0);
    homeBtn.disabled = !tab;
    progressEl.classList.toggle('on', !!(tab && tab.loading));
    if (tab) startEl.classList.toggle('active', url === '');
    document.body.classList.toggle('on-start', !tab || url === '');
    if (aiOpen) updateAiContext();
  }

  function activateTab(id) {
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
    const seq = ++tab.loadSeq;
    tab.loading = true;
    tab.rawHtml = null;
    tab.pageUrl = url;
    tab.title = 'Loading…';
    renderTabs();
    if (tab.id === activeId) startEl.classList.remove('active');
    syncChrome();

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

    const tt = parseTikTok(url);
    if (tt) {
      tab.loading = false;
      tab.title = 'TikTok';
      tab.rawHtml = null;
      tab.pageUrl = url;
      loadEmbed(tab, 'https://www.tiktok.com/embed/v2/' + encodeURIComponent(tt.id));
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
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
      loadEmbed(tab, twUrl);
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
      loadEmbed(tab, 'https://player.kick.com/' + encodeURIComponent(kk.id));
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
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
    }).catch((err) => {
      if (tab.loadSeq !== seq || !tabs.includes(tab)) return;
      tab.title = 'Can\u2019t load';
      tab.loading = false;
      tab.frame.srcdoc = errorDoc(url, err);
      renderTabs();
      if (tab.id === activeId) activateTab(tab.id);
      else syncChrome();
    });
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
    loadUrl(tab, url);
  }

  // Quick link tiles
  QUICK_LINKS.forEach((item) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tile';
    const ic = document.createElement('span');
    ic.className = 'tile-icon';
    ic.style.background = item.color;
    ic.textContent = item.letter;
    const label = document.createElement('span');
    label.textContent = item.name;
    b.appendChild(ic);
    b.appendChild(label);
    b.addEventListener('click', () => {
      const tab = activeTab();
      if (tab) navigateTab(tab, item.url);
    });
    tilesEl.appendChild(b);
  });

  document.querySelectorAll('.explore-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.id === 'exploreEffects') {
        openBGPanel(true);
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
        moviesPanel.classList.add('show');
        moviesPanel.setAttribute('aria-hidden', 'false');
        return;
      }
      if (btn.id === 'exploreGames') {
        gamesPanel.classList.add('show');
        gamesPanel.setAttribute('aria-hidden', 'false');
        return;
      }
      const tab = activeTab();
      if (tab) navigateTab(tab, searchUrlFor(btn.getAttribute('data-q') || btn.textContent));
    });
  });

  // Messages from proxied pages
  window.addEventListener('message', (e) => {
    const data = e.data;
    if (!data || typeof data !== 'object' || data.source !== 'xies') return;
    let tab = null;
    for (const t of tabs) {
      if (t.frame.contentWindow === e.source) {
        tab = t;
        break;
      }
    }
    if (!tab) return;
    if (data.type === 'navigate' && typeof data.url === 'string') {
      const u = normalizeUrl(data.url);
      if (u) navigateTab(tab, u);
    } else if (data.type === 'reload') {
      if (currentUrl(tab)) loadUrl(tab, currentUrl(tab));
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
    const url = normalizeUrl(urlInput.value);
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
    tab.loadSeq++;
    tab.loading = false;
    tab.history = [];
    tab.index = -1;
    tab.rawHtml = null;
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
      document.title = 'Untitled document - Google Docs';
      faviconEl.href = ICON_DOCS;
    } else if (cloaked) {
      document.title = 'Google Docs';
      faviconEl.href = ICON_DOCS;
    } else {
      document.title = 'Xies — free web proxy';
      faviconEl.href = ICON_PROXY;
    }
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

  const AI_ENDPOINT = 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions';
  const AI_MODELS = [
    'Mistral-Small-3.2-24B-Instruct-2506',
    'Meta-Llama-3_3-70B-Instruct',
    'gpt-oss-20b',
    'Qwen3.5-9B'
  ];
  const AI_COOLDOWN = 20;
  let aiModelIndex = 0;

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
    aiContextEl.textContent = ctx.url
      ? 'On: ' + ctx.title.slice(0, 44)
      : 'Study helper';
  }

  function aiSetOpen(open) {
    aiOpen = open;
    aiPanel.classList.toggle('show', open);
    aiPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    aiBtn.setAttribute('aria-pressed', open ? 'true' : 'false');
    if (open) {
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
      strong.textContent = 'Hi, I\u2019m Xies AI.';
      welcome.appendChild(strong);
      welcome.appendChild(document.createTextNode(
        'I can explain ideas, check your work, give practice questions, or help you get started. I\u2019m a free helper, so I can be a little slow or busy sometimes, and I can only read page text when the page was loaded through the proxy.'
      ));
      aiLog.appendChild(welcome);
    } else {
      aiMessages.forEach((m) => {
        const div = document.createElement('div');
        div.className = 'ai-msg ' + (m.role === 'user' ? 'user' : m.role === 'error' ? 'error' : 'bot');
        div.textContent = m.content;
        aiLog.appendChild(div);
      });
    }
    aiLog.scrollTop = aiLog.scrollHeight;
  }

  function updateAiCooldown() {
    const left = Math.ceil((aiCooldownUntil - Date.now()) / 1000);
    if (left <= 0) {
      if (aiCooldownTimer) {
        clearInterval(aiCooldownTimer);
        aiCooldownTimer = null;
      }
      aiCooldownUntil = 0;
      aiFoot.textContent = 'Free AI \u00b7 ready';
      aiSend.disabled = aiBusy;
      return;
    }
    aiFoot.textContent = 'Free AI \u00b7 busy, retry in ' + left + 's';
    aiSend.disabled = true;
  }

  function startAiCooldown(seconds) {
    aiCooldownUntil = Date.now() + Math.max(5, Number(seconds) || AI_COOLDOWN) * 1000;
    if (aiCooldownTimer) clearInterval(aiCooldownTimer);
    aiCooldownTimer = setInterval(updateAiCooldown, 500);
    updateAiCooldown();
  }

  async function aiRequest(apiMessages, models) {
    let lastRes = null;
    let lastRaw = '';
    let lastError = null;
    const list = Array.isArray(models) && models.length ? models : AI_MODELS;
    const startIndex = list === AI_MODELS ? aiModelIndex : 0;

    for (let attempt = 0; attempt < list.length; attempt++) {
      const model = list[(startIndex + attempt) % list.length];
      let res;
      let raw;
      try {
        res = await fetch(AI_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: model,
            messages: apiMessages,
            max_tokens: 700,
            temperature: 0.5
          })
        });
        raw = await res.text();
      } catch (err) {
        lastError = err;
        continue;
      }

      lastRes = res;
      lastRaw = raw;
      if (list === AI_MODELS) aiModelIndex = (startIndex + attempt + 1) % list.length;

      if (res.ok) {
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

      if (res.status === 429 || res.status === 503 || res.status === 404 || res.status === 400) {
        lastError = new Error('Model unavailable or busy.');
        continue;
      }
      break;
    }

    if (lastRes) return { res: lastRes, raw: lastRaw, answer: '', error: lastError };
    throw lastError || new Error('The AI could not be reached.');
  }

  async function aiAsk(text) {
    if (aiBusy) return;
    const question = String(text || '').trim().slice(0, 1200);
    if (!question) return;

    if (aiCooldownUntil > Date.now()) {
      const left = Math.ceil((aiCooldownUntil - Date.now()) / 1000);
      aiMessages.push({
        role: 'error',
        content: 'The free AI is busy. Wait ' + left + ' more second' + (left === 1 ? '' : 's') + ', then ask again.'
      });
      aiRender();
      updateAiCooldown();
      return;
    }

    aiBusy = true;
    aiSend.disabled = true;
    aiSend.textContent = '\u2026';
    aiMessages.push({ role: 'user', content: question });
    aiRender();
    aiInput.value = '';
    aiInput.style.height = 'auto';

    const ctx = aiTabContext();
    const system = 'You are Xies AI, a calm, mid-level study helper for a learner. ' +
      'Help with homework, explain ideas step by step, check work, make short practice questions and give simple examples. ' +
      'Keep replies clear and fairly short. Do not pretend to have browsed the live web. ' +
      'If page text is provided, use it when useful and say when you are unsure. ' +
      'Do not ask for personal details.' +
      (ctx.text
        ? '\n\nCurrent page: ' + ctx.title + '\nURL: ' + ctx.url + '\nVisible page text (may be cut off):\n' + ctx.text
        : (ctx.url ? '\n\nCurrent page: ' + ctx.title + '\nURL: ' + ctx.url + '\n(No readable page text is available for this tab.)' : ''));

    const apiMessages = [{ role: 'system', content: system.slice(0, 4500) }];
    aiMessages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .slice(-6)
      .forEach((m) => apiMessages.push({ role: m.role, content: m.content.slice(0, 1100) }));

    try {
      const result = await aiRequest(apiMessages);
      const res = result.res;

      if (res && res.ok && result.answer) {
        aiMessages.push({ role: 'assistant', content: result.answer.trim().slice(0, 4000) });
        aiCooldownUntil = 0;
        if (aiCooldownTimer) {
          clearInterval(aiCooldownTimer);
          aiCooldownTimer = null;
        }
        aiFoot.textContent = 'Free AI \u00b7 ready';
        aiRender();
      } else {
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

        const busy = res && (res.status === 429 || res.status === 503);
        if (busy) {
          let wait = AI_COOLDOWN;
          const retry = res.headers && res.headers.get ? res.headers.get('Retry-After') : null;
          if (retry && /^\d+$/.test(retry.trim())) {
            wait = Math.min(60, Math.max(5, parseInt(retry.trim(), 10)));
          }
          aiMessages.push({ role: 'error', content: 'The free AI is busy right now. Wait ' + wait + ' seconds, then ask again.' });
          aiRender();
          startAiCooldown(wait);
        } else {
          aiMessages.push({ role: 'error', content: 'AI error: ' + (reason || 'try again') });
          aiRender();
        }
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

  async function aiAskScreen() {
    if (aiBusy) return;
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
      try { stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
      stream = null;

      aiBusy = true;
      aiSend.disabled = true;
      aiSend.textContent = '\u2026';
      aiMessages.push({ role: 'user', content: 'I shared my screen. Help me with what is on it.' });
      aiRender();

      const ctx = aiTabContext();
      const sys = 'You are Xies AI, a calm study helper. The user shared a screenshot of their screen. ' +
        'Read what is on screen and help with schoolwork, homework, or the app they are using. ' +
        'If it is unclear, say what you can see and ask one short question. Keep it clear and not too long.' +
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
      const result = await aiRequest(apiMessages, ['Qwen2.5-VL-72B-Instruct', 'qwen3-vl-30b-a3b']);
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
    const sys = 'You are Xies AI, a calm study helper. The user shared a screenshot. ' +
      'Read what is on it and help with schoolwork, homework, or the app they are using. ' +
      'If it is unclear, say what you can see and ask one short question. Keep it clear and not too long.' +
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
      const result = await aiRequest(apiMessages, ['Qwen2.5-VL-72B-Instruct', 'qwen3-vl-30b-a3b']);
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

  aiShot.addEventListener('click', () => screenFile.click());
  screenFile.addEventListener('change', () => {
    if (screenFile.files && screenFile.files[0]) aiAskScreenshot(screenFile.files[0]);
    screenFile.value = '';
  });

  aiBtn.addEventListener('click', () => aiSetOpen(!aiOpen));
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
  document.querySelectorAll('.ai-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      if (chip.id === 'aiScreen') {
        aiAskScreen();
        return;
      }
      aiAsk(chip.getAttribute('data-prompt') || chip.textContent);
    });
  });

  function syncSettings() {
    searchEngineSel.value = storageGet('xies_search_engine') || 'bing';
    setAds.setAttribute('aria-checked', blockAds ? 'true' : 'false');
    setPopups.setAttribute('aria-checked', blockPopups ? 'true' : 'false');
  }

  function openSettings(open) {
    settingsOpen = open;
    settingsPanel.classList.toggle('show', open);
    settingsPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    settingsBtn.setAttribute('aria-pressed', open ? 'true' : 'false');
    if (open) {
      settingsSub.textContent = 'Guest mode \u00b7 saved only on this device';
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
      reviewList.appendChild(item);
    });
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
    reviewSend.textContent = 'Saved';
    setTimeout(() => { reviewSend.textContent = 'Save review'; }, 1200);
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

  function checkForUpdate() {
    if (!/^https?:$/.test(window.location.protocol)) return;
    const today = new Date().toISOString().slice(0, 10);
    if (storageGet('xies_update_day') === today) return;
    storageSet('xies_update_day', today);
    fetch('/version.json?ts=' + Date.now(), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || !data.version) return;
        const seen = storageGet('xies_seen_version');
        if (!seen) {
          storageSet('xies_seen_version', data.version);
          return;
        }
        if (seen !== data.version) {
          pendingUpdate = String(data.version);
          updateText.textContent = 'Xies update ready' + (data.notes ? ': ' + data.notes : '');
          updateToast.classList.add('show');
          updateToast.setAttribute('aria-hidden', 'false');
          openUpdates(true);
        }
      })
      .catch(() => {});
  }

  updateReload.addEventListener('click', () => {
    if (pendingUpdate) storageSet('xies_seen_version', pendingUpdate);
    try {
      const next = new URL(window.location.href);
      next.searchParams.set('v', String(Date.now()));
      window.location.replace(next.toString());
    } catch (e) {
      window.location.reload();
    }
  });
  updateClose.addEventListener('click', () => {
    if (pendingUpdate) storageSet('xies_seen_version', pendingUpdate);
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
      empty.textContent = 'No Xies Access accounts saved yet. Each website gets its own separate login.';
      accessList.appendChild(empty);
      return;
    }
    accessAccounts.slice(0, 12).forEach((r) => {
      const item = document.createElement('div');
      item.className = 'review-item';
      const strong = document.createElement('strong');
      strong.textContent = (r.site || 'Website').slice(0, 60);
      const body = document.createElement('div');
      body.textContent = (r.user || 'Guest') + (r.pass ? ' · password saved' : ' · no password');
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
    soundPanel.classList.toggle('show', open);
    soundPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) {
      if (settingsOpen) openSettings(false);
      if (bgOpen) openBGPanel(false);
      if (aiOpen) aiSetOpen(false);
      if (reviewOpen) openReview(false);
      if (accessOpen) openAccess(false);
      renderSound();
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
      QUICK_LINKS.slice(0, 4).forEach((item) => {
        if (pageCache.has(item.url)) return;
        fetchViaProxy(item.url).then((html) => {
          pageCache.set(item.url, html);
          if (pageCache.size > 24) pageCache.delete(pageCache.keys().next().value);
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
  gamesClose.addEventListener('click', () => {
    gamesPanel.classList.remove('show');
    gamesPanel.setAttribute('aria-hidden', 'true');
  });
  gamesPanel.addEventListener('click', (e) => {
    if (e.target === gamesPanel) gamesClose.click();
  });
  playBlockWorld.addEventListener('click', () => {
    gamesPanel.classList.remove('show');
    gamesPanel.setAttribute('aria-hidden', 'true');
    startEl.classList.remove('active');
    const tab = activeTab();
    if (!tab) return;
    const gameUrl = new URL('games/minecraft.html', window.location.href).href;
    tab.loadSeq++;
    tab.loading = false;
    tab.title = 'Block World';
    tab.rawHtml = null;
    tab.pageUrl = gameUrl;
    tab.history = [gameUrl];
    tab.index = 0;
    loadEmbed(tab, gameUrl);
    renderTabs();
    if (tab.id === activeId) activateTab(tab.id);
    else syncChrome();
  });
  document.querySelectorAll('[data-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      gamesPanel.classList.remove('show');
      gamesPanel.setAttribute('aria-hidden', 'true');
      const tab = activeTab();
      if (tab) navigateTab(tab, btn.getAttribute('data-game'));
    });
  });
  moviesClose.addEventListener('click', () => moviesPanel.classList.remove('show'));
  moviesPanel.addEventListener('click', (e) => { if (e.target === moviesPanel) moviesPanel.classList.remove('show'); });
  document.querySelectorAll('[data-movie]').forEach((btn) => {
    btn.addEventListener('click', () => {
      moviesPanel.classList.remove('show');
      const tab = activeTab();
      if (tab) navigateTab(tab, btn.getAttribute('data-movie'));
    });
  });

  buildBgSwatches();
  loadSavedBackground();
  prefetchQuickLinks();

  renderReviews();
  syncReviewChoices();

  aiRender();

  cookieAccept.addEventListener('click', () => saveCookieChoice('accepted'));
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
    startNoteEl.textContent = 'Ads and trackers are filtered out by default. Guest mode needs no account; some apps keep their own login. Tap AI for homework help.';
  }

  // Boot
  const first = createTab();
  activeId = first.id;
  renderTabs();
  activateTab(first.id);
  applyDocumentChrome();
  setTimeout(checkForUpdate, 1500);
})();
