const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STATUS = { working: ['Working', 'ok'], glitching: ['Glitching', 'warn'], maintenance: ['Maintenance', 'maint'], down: ['Down', 'bad'] };
const pill = s => { const [label, cls] = STATUS[s] || STATUS.working; return `<span class="pill ${cls}"><i></i>${label}</span>`; };
const touch = matchMedia('(hover: none)').matches;
let site = null;

/* ---------- Snow (Christmas theme only) ---------- */
const snow = (() => {
  const c = $('#snow'), ctx = c.getContext('2d');
  let flakes = [], on = false, raf = 0, wind = 0;
  const size = () => {
    const d = devicePixelRatio || 1;
    c.width = innerWidth * d; c.height = innerHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    flakes = Array.from({ length: Math.min(150, Math.round(innerWidth / 9)) }, () => ({
      x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: Math.random() * 2.4 + 0.6, s: Math.random() * 0.7 + 0.3, d: Math.random() * 6,
    }));
  };
  const tick = () => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.fillStyle = '#fff';
    for (const f of flakes) {
      f.d += 0.01; f.y += f.s + f.r * 0.15; f.x += Math.sin(f.d) * 0.4 + wind * f.r;
      if (f.y > innerHeight + 5) { f.y = -5; f.x = Math.random() * innerWidth; }
      if (f.x > innerWidth + 5) f.x = -5; else if (f.x < -5) f.x = innerWidth + 5;
      ctx.globalAlpha = 0.3 + f.r / 4;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill();
    }
    raf = requestAnimationFrame(tick);
  };
  addEventListener('resize', size);
  addEventListener('pointermove', e => { wind = (e.clientX / innerWidth - 0.5) * 0.8; });
  size();
  return {
    toggle(v) {
      if (v === on) return;
      on = v; c.hidden = !v; cancelAnimationFrame(raf); ctx.clearRect(0, 0, innerWidth, innerHeight);
      if (v) tick();
    },
  };
})();

/* ---------- Christmas lights ---------- */
$('#lights').innerHTML = Array.from({ length: Math.ceil(innerWidth / 38) }, (_, i) =>
  `<i style="--c:${['#ff3b4e', '#22c55e', '#facc15', '#60a5fa'][i % 4]}"></i>`).join('');

/* ---------- Themes ---------- */
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem('sw-theme', t);
  snow.toggle(t === 'christmas');
  $$('.swatch').forEach(b => b.classList.toggle('on', b.dataset.theme === t));
}
setTheme(localStorage.getItem('sw-theme') || (new Date().getMonth() === 11 ? 'christmas' : 'midnight'));
const menu = $('#theme-menu'), themeBtn = $('#theme-btn');
themeBtn.onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; themeBtn.setAttribute('aria-expanded', !menu.hidden); };
$$('.swatch').forEach(b => b.onclick = () => { setTheme(b.dataset.theme); menu.hidden = true; });
document.addEventListener('click', e => { if (!e.target.closest('.theme-pick')) menu.hidden = true; });

/* ---------- Tabs ---------- */
function show(tab) {
  const page = document.getElementById(tab);
  if (!page || !page.classList.contains('page')) tab = 'home';
  $$('.page').forEach(p => p.classList.toggle('active', p.id === tab));
  $$('.tabs a').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
  scrollTo({ top: 0, behavior: 'smooth' });
}
addEventListener('hashchange', () => show(location.hash.slice(1)));
show(location.hash.slice(1));

/* ---------- Click to enter ---------- */
const enter = $('#enter');
$$('.reveal').forEach((el, i) => el.style.setProperty('--i', i));
const go = () => { enter.classList.add('gone'); document.body.classList.add('entered'); };
enter.onclick = go;
enter.onkeydown = e => (e.key === 'Enter' || e.key === ' ') && go();

/* ---------- Typed tagline ---------- */
function typeLoop(lines) {
  const el = $('#typed'); let li = 0, ci = 0, del = false;
  (function step() {
    const line = lines[li % lines.length];
    ci += del ? -1 : 1;
    el.textContent = line.slice(0, ci);
    let wait = del ? 35 : 70;
    if (!del && ci === line.length) { del = true; wait = 1800; }
    else if (del && ci === 0) { del = false; li++; wait = 400; }
    setTimeout(step, wait);
  })();
}

/* ---------- Helpers ---------- */
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 1800);
}
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); }
  catch { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  toast('Copied to clipboard');
  if (btn) { btn.classList.add('done'); setTimeout(() => btn.classList.remove('done'), 1600); }
}
const loadstring = () => `loadstring(game:HttpGet("${site.loaderUrl || location.origin + '/api/loader'}"))()`;

// Ripple on every button
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.btn'); if (!b) return;
  const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height), x = document.createElement('span');
  x.className = 'ripple'; x.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
  b.append(x); setTimeout(() => x.remove(), 600);
});

// 3D tilt + glow on cards (mouse only)
function bindTilt(root) {
  if (touch) return;
  $$('.card', root).forEach(el => {
    el.onpointermove = e => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateY(-4px)`;
      el.style.setProperty('--mx', (x + 0.5) * 100 + '%'); el.style.setProperty('--my', (y + 0.5) * 100 + '%');
    };
    el.onpointerleave = () => { el.style.transform = ''; };
  });
}

// Cursor glow
const glow = $('.cursor-glow');
if (!touch) addEventListener('pointermove', e => { glow.style.left = e.clientX + 'px'; glow.style.top = e.clientY + 'px'; });

/* ---------- Render ---------- */
function renderHome() {
  const url = site.loaderUrl || location.origin + '/api/loader';
  $('#ls-code').innerHTML = `<span class="k">loadstring</span>(game:HttpGet(<span class="s">"${esc(url)}"</span>))()`;
  const working = site.games.filter(g => g.status === 'working').length;
  $('#st-games').textContent = site.games.length;
  $('#st-working').textContent = `${working}/${site.games.length}`;
  $('#st-ping').textContent = site.online ? site.ping + ' ms' : 'offline';
  const api = $('#api-pill');
  api.className = 'pill live ' + (site.online ? (STATUS[site.services[0]?.status] || STATUS.working)[1] : 'bad');
  api.lastChild.textContent = site.online ? 'API ' + (STATUS[site.services[0]?.status] || STATUS.working)[0].toLowerCase() : 'API offline';
}

function renderGames() {
  const q = $('#game-search').value.trim().toLowerCase();
  const list = site.games.filter(g => g.name.toLowerCase().includes(q));
  $('#game-grid').innerHTML = list.map((g, i) => `
    <article class="card game" style="--i:${i}">
      <div class="thumb"><b>${esc(g.name[0])}</b>${g.thumbnail ? `<img loading="lazy" src="${esc(g.thumbnail)}" alt="${esc(g.name)}" onerror="this.remove()">` : ''}${pill(g.status)}</div>
      <div class="body">
        <h3>${esc(g.name)}</h3>
        <div class="chips">${(g.features || []).map(f => `<span>${esc(f)}</span>`).join('')}</div>
        ${g.note ? `<p class="note">${esc(g.note)}</p>` : ''}
        <div class="row">
          <button class="btn sm" data-copy><svg><use href="#i-copy"/></svg>Copy script</button>
          ${g.placeId ? `<a class="btn ghost sm" href="https://www.roblox.com/games/${esc(g.placeId)}" target="_blank" rel="noopener">Play</a>` : ''}
        </div>
      </div>
    </article>`).join('') || '<p class="empty">No games match that search.</p>';
  bindTilt($('#game-grid'));
}

function renderProducts() {
  $('#product-grid').innerHTML = (site.products || []).map((p, i) => `
    <article class="card product" style="--i:${i}">
      <div class="body">
        <div class="top"><span class="mono">${esc(p.name[0])}</span>${pill(p.status)}</div>
        <h3>${esc(p.name)}</h3>
        <div class="chips">${[p.type, p.game, p.platform].filter(Boolean).map(t => `<span>${esc(t)}</span>`).join('')}</div>
        <p>${esc(p.description)}</p>
        <div class="row" style="align-items:center">
          <span class="price">${esc(p.price)}</span>
          <a class="btn sm" href="${esc(p.url || site.discord)}" target="_blank" rel="noopener">Get it</a>
        </div>
      </div>
    </article>`).join('') || '<p class="empty">Nothing here yet.</p>';
  bindTilt($('#product-grid'));
}

function renderStatus() {
  const all = [...site.services, ...site.games];
  const worst = site.online ? ['down', 'maintenance', 'glitching'].find(s => all.some(x => x.status === s)) || 'ok' : 'offline';
  const [title, msg, c] = {
    ok: ['All systems operational', 'Every script is working.', 'var(--ok)'],
    glitching: ['Some scripts are glitching', 'Check the list below. Fixes are on the way.', 'var(--warn)'],
    maintenance: ['Maintenance in progress', 'Some scripts are being updated.', 'var(--maint)'],
    down: ['Some scripts are down', 'Join the Discord for updates.', 'var(--bad)'],
    offline: ['API unreachable', 'We could not reach the API. Try again soon.', 'var(--bad)'],
  }[worst];
  const banner = $('#banner'); banner.style.setProperty('--c', c);
  banner.innerHTML = `<span class="big-dot"></span><div><h3>${title}</h3><p>${msg}</p></div>
    <div class="meta">${site.online ? `API ${site.ping} ms` : ''}<br>Updated ${esc(site.updated || '')}</div>`;
  const row = (x, img) => `<div class="srow">${img}<div class="info"><b>${esc(x.name)}</b><span>${esc(x.note || '')}</span></div>${pill(x.status)}</div>`;
  $('#svc-list').innerHTML = site.services.map(s => row(s, '<span class="mini"></span>')).join('');
  $('#script-list').innerHTML = site.games.map(g => row(g, g.thumbnail ? `<img src="${esc(g.thumbnail)}" alt="">` : '<span class="mini"></span>')).join('');
}

function render() {
  if (!site) return;
  $$('.js-discord').forEach(a => a.href = site.discord);
  if (site.background) {
    const bg = $('#bg-media');
    bg.innerHTML = /\.(mp4|webm)$/i.test(site.background) ? `<video src="${esc(site.background)}" autoplay muted loop playsinline></video>` : '';
    if (!bg.innerHTML) bg.style.backgroundImage = `url("${site.background.replace(/"/g, '%22')}")`;
  }
  renderHome(); renderGames(); renderProducts(); renderStatus();
}

/* ---------- Data ---------- */
let lastJson = '';
async function load() {
  const t = performance.now();
  try {
    const r = await fetch('/api/site', { cache: 'no-store' });
    if (!r.ok) throw 0;
    const text = await r.text();
    site = { ...JSON.parse(text), ping: Math.round(performance.now() - t), online: true };
    if (text === lastJson) return renderHome(), renderStatus(); // nothing changed: just update ping/status
    lastJson = text;
  } catch {
    if (!site) return;
    site.online = false;
    return renderHome(), renderStatus();
  }
  render();
}

$('#ls-copy').onclick = e => site && copy(loadstring(), e.currentTarget);
$('#game-grid').addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b && site) copy(loadstring(), b); });
$('#game-search').oninput = () => site && renderGames();
$('#year').textContent = new Date().getFullYear();
load().then(() => site && typeLoop(site.taglines || [site.name]));
setInterval(load, 30000);
