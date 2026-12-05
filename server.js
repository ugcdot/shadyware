// ShadyWare server: the website, /api/site (all the site data), and the executor-only /api/loader.
// Run: node server.js   (Node 18+, no packages needed)
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const SITE_FILE = path.join(__dirname, 'data', 'site.json');
// On Render the script is a Secret File (/etc/secrets/loader.lua), so it is never in the public repo.
const SCRIPT_FILE = fs.existsSync('/etc/secrets/loader.lua') ? '/etc/secrets/loader.lua' : path.join(__dirname, 'private', 'loader.lua');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.webm': 'video/webm', '.json': 'application/json',
};

// ---- Executor check ----------------------------------------------------------
// Executors call game:HttpGet with their own User-Agent and/or a fingerprint header.
// Browsers and common tools are refused. This stops browsers and casual copying; anyone
// who fakes the headers can still get the file, so keep the script obfuscated.
const EXEC_HEADERS = ['syn-fingerprint', 'sw-fingerprint', 'krnl-fingerprint', 'krnl-hwid', 'flux-fingerprint',
  'fingerprint', 'exploit-guid', 'hwid', 'x-hwid'];
const EXEC_UA = /roblox|wininet|synapse|script-?ware|krnl|fluxus|delta|codex|hydrogen|arceus|solara|xeno|wave|swift|velocity|seliware|awp|volcano|potassium|zenith|macsploit|cryptic|trigon|evon|celery|sirhurt|oxygen|comet|valyse|vega|jjsploit|ronix|bunni|nezur|electron/i;
const NOT_EXEC_UA = /mozilla|curl|wget|python|httpie|postman|insomnia|axios|node|undici|go-http|java|okhttp|powershell|libwww|bot|spider|crawl/i;

function isExecutor(req) {
  if (EXEC_HEADERS.some(h => req.headers[h])) return true;
  const ua = req.headers['user-agent'] || '';
  return EXEC_UA.test(ua) && !NOT_EXEC_UA.test(ua);
}

// ---- Game thumbnails from Roblox (cached 1 hour) -----------------------------
const thumbs = new Map(); // placeId -> { url, at }
async function fillThumbs(games) {
  const need = games.filter(g => !g.thumbnail && g.placeId && !(thumbs.get(String(g.placeId))?.at > Date.now() - 36e5));
  if (need.length) {
    const uni = {};
    await Promise.all(need.map(async g => {
      try {
        const r = await fetch(`https://apis.roblox.com/universes/v1/places/${g.placeId}/universe`);
        uni[g.placeId] = (await r.json()).universeId;
      } catch {}
    }));
    const ids = Object.values(uni).filter(Boolean);
    if (ids.length) {
      try {
        const r = await fetch(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${ids.join(',')}&size=512x512&format=Png&isCircular=false`);
        const { data = [] } = await r.json();
        for (const [placeId, universeId] of Object.entries(uni)) {
          const hit = data.find(d => d.targetId === universeId && d.imageUrl);
          if (hit) thumbs.set(placeId, { url: hit.imageUrl, at: Date.now() });
        }
      } catch {}
    }
  }
  return games.map(g => ({ ...g, thumbnail: g.thumbnail || thumbs.get(String(g.placeId))?.url || '' }));
}

// ---- Server ------------------------------------------------------------------
function send(res, code, body, type = 'text/plain; charset=utf-8', extra = {}) {
  res.writeHead(code, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', ...extra });
  res.end(body);
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');

  if (url.pathname === '/api/loader') {
    if (!isExecutor(req)) {
      console.log(`[loader] refused  ua="${req.headers['user-agent'] || ''}"`);
      return send(res, 403, '-- ShadyWare: executor only.');
    }
    try {
      const site = JSON.parse(fs.readFileSync(SITE_FILE, 'utf8'));
      const body = site.maintenance
        ? 'game:GetService("StarterGui"):SetCore("SendNotification",{Title="ShadyWare",Text="Under maintenance, check the Discord.",Duration=8})'
        : fs.readFileSync(SCRIPT_FILE, 'utf8');
      return send(res, 200, body, 'text/plain; charset=utf-8', { 'Cache-Control': 'no-store' });
    } catch {
      return send(res, 503, '-- ShadyWare: script not uploaded yet.');
    }
  }

  if (url.pathname === '/api/site') {
    try {
      const site = JSON.parse(fs.readFileSync(SITE_FILE, 'utf8'));
      site.games = await fillThumbs(site.games || []);
      return send(res, 200, JSON.stringify(site), 'application/json', { 'Cache-Control': 'no-store' });
    } catch (e) {
      return send(res, 500, JSON.stringify({ error: 'site.json could not be read: ' + e.message }), 'application/json');
    }
  }

  // Static files from public/ only (private/ and data/ are never served).
  let file;
  try { file = path.join(PUBLIC, path.normalize(decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname))); }
  catch { return send(res, 400, 'Bad request'); }
  if (!file.startsWith(PUBLIC + path.sep)) return send(res, 404, 'Not found');
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, 'Not found');
    send(res, 200, data, TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', { 'Cache-Control': 'no-cache' });
  });
}).listen(PORT, () => console.log(`ShadyWare running on http://localhost:${PORT}`));
