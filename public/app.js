const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STATUS = { working: ['Working', 'ok'], glitching: ['Glitching', 'warn'], maintenance: ['Maintenance', 'maint'], down: ['Down', 'bad'] };
const pill = s => { const [label, cls] = STATUS[s] || STATUS.working; return `<span class="pill ${cls}"><i></i>${label}</span>`; };
const spark = cls => `<svg class="${cls}"><use href="#spark"/></svg>`;
const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
const ptr = { x: innerWidth / 2, y: innerHeight * 0.3 };   // last pointer position, shared by every effect
addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });
let site = null, entered = false;

/* ---------- Background 1: smoke-column shader (WebGL), #82 from the background gallery ---------- */
const silk = (() => {
  const none = { tint() {} };
  const c = $('#silk');
  try {
    const gl = c.getContext('webgl', { antialias: false, depth: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return none;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      uniform vec2 R; uniform float T; uniform vec2 M; uniform vec3 C;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return v; }
      void main(){
        vec2 uv = gl_FragCoord.xy / R;
        vec2 p = (gl_FragCoord.xy * 2. - R) / min(R.x, R.y);
        vec2 q = p; q.x += sin(p.y * 2. - T * .6) * .15 * (p.y + 1.);            // the column sways, more at the top
        float w = .18 + .5 * (p.y + 1.) / 2.;                                      // and widens as it rises
        float f = fbm(vec2(q.x * .6 / w, q.y * 2. - T * .5) + fbm(q * 2. - vec2(0., T * .4)));
        float v = exp(-q.x * q.x / (w * w)) * smoothstep(.25, .75, f) * smoothstep(1.2, -.8, p.y) * 1.8;
        vec3 col = vec3(v * .75 + .03) + vec3(.15) * exp(-length(p - vec2(0., -1.)) * 3.);   // smoke plus a glow at its base
        vec2 d = uv - .5; col *= 1. - dot(d, d) * .9;                                     // vignette
        gl_FragColor = vec4(clamp(col, 0., 1.), 1.);
      }`));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(prog, n);
    const uR = U('R'), uT = U('T'), uM = U('M'), uC = U('C');
    const scale = touch ? 0.35 : 0.5;          // rendered small and stretched: smooth and cheap
    const size = () => { c.width = Math.ceil(innerWidth * scale); c.height = Math.ceil(innerHeight * scale); gl.viewport(0, 0, c.width, c.height); };
    addEventListener('resize', size); size();
    let tint = [1, 1, 1], goal = [1, 1, 1], mx = 0, my = 0;
    const t0 = performance.now();
    const frame = now => {
      const k = Math.min(innerWidth, innerHeight);
      mx += ((ptr.x * 2 - innerWidth) / k - mx) * 0.05;
      my += ((innerHeight - ptr.y * 2) / k - my) * 0.05;
      tint = tint.map((v, i) => v + (goal[i] - v) * 0.04);
      gl.uniform2f(uR, c.width, c.height); gl.uniform1f(uT, (now - t0) / 1000);
      gl.uniform2f(uM, mx, my); gl.uniform3f(uC, ...tint);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    c.classList.add('on');
    return { tint(hex) { const n = parseInt(hex.trim().slice(1), 16); if (!isNaN(n)) goal = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; } };
  } catch (err) {
    console.warn('ShadyWare: shader background off, using the CSS one.', err);
    return none;
  }
})();

/* ---------- Background 2: stars, falling streaks and shooting stars ---------- */
(() => {
  const c = $('#fx'), ctx = c.getContext('2d');
  let w, h, t = 0, stars = [], dashes = [], shot = null, nextShot = 120;
  const newDash = any => ({ x: Math.random() * w * 1.3, y: any ? Math.random() * h : -20, s: Math.random() * 1.6 + 0.8, l: Math.random() * 12 + 5 });
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    w = innerWidth; h = innerHeight; c.width = w * d; c.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    stars = Array.from({ length: w < 760 ? 60 : 140 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.2 + 0.2, v: Math.random() * 0.12 + 0.02, p: Math.random() * 6, f: Math.random() * 1.5 + 0.5, z: Math.random() }));
    dashes = Array.from({ length: w < 760 ? 3 : 7 }, () => newDash(true));
  };
  const frame = () => {
    t += 0.01;
    ctx.clearRect(0, 0, w, h);
    const px = (ptr.x / w - 0.5), py = (ptr.y / h - 0.5);
    ctx.fillStyle = '#fff';
    for (const s of stars) {   // drift up, with parallax from the cursor (near stars move more)
      s.y -= s.v; if (s.y < -2) { s.y = h + 2; s.x = Math.random() * w; }
      ctx.globalAlpha = 0.2 + 0.7 * Math.abs(Math.sin(t * s.f + s.p));
      ctx.beginPath(); ctx.arc(s.x - px * 26 * s.z, s.y - py * 26 * s.z, s.r, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.globalAlpha = 0.35;
    for (const d of dashes) {
      d.x -= d.s * 0.55; d.y += d.s; if (d.y > h + 20 || d.x < -20) Object.assign(d, newDash(false));
      ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.l * 0.55, d.y - d.l); ctx.stroke();
    }
    if (!shot && --nextShot <= 0) shot = { x: w * (0.3 + Math.random() * 0.8), y: -10, v: 9 + Math.random() * 5, life: 1 };
    if (shot) {   // a shooting star every few seconds
      shot.x -= shot.v * 0.8; shot.y += shot.v * 0.5; shot.life -= 0.012;
      const g = ctx.createLinearGradient(shot.x, shot.y, shot.x + 140, shot.y - 88);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = Math.max(shot.life, 0); ctx.strokeStyle = g; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(shot.x, shot.y); ctx.lineTo(shot.x + 140, shot.y - 88); ctx.stroke();
      if (shot.life <= 0 || shot.x < -160 || shot.y > h + 100) { shot = null; nextShot = 240 + Math.random() * 360; }
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  };
  addEventListener('resize', size);
  size(); frame();
})();

/* ---------- Background 3: dot grid lit around the cursor ---------- */
if (!touch) {
  const dots = $('.dots');
  addEventListener('pointermove', e => {
    dots.style.setProperty('--mx', e.clientX + 'px'); dots.style.setProperty('--my', e.clientY + 'px');
  }, { passive: true });
}

/* ---------- Crosshair cursor: exact dot + spinning reticle that locks onto clickable things ---------- */
if (!touch) {
  const html = document.documentElement, dot = $('#xh-dot'), ring = $('#xh-ring');
  const LOCK = 'a, button, input, [role="button"], .card';
  const S = 34, box = { x: ptr.x - S / 2, y: ptr.y - S / 2, w: S, h: S };
  let ang = 0, target = null;
  const setTarget = t => {
    if (t === target) return;
    target = t;
    ring.classList.toggle('lock', !!t); dot.classList.toggle('lock', !!t);
    if (t) { ring.classList.remove('flick'); void ring.offsetWidth; ring.classList.add('flick'); }
  };
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    html.classList.add('xh-on'); html.classList.remove('xh-out');
    dot.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;   // no lag: the dot is the real pointer
    const t = e.target.closest?.(LOCK);
    setTarget(t && t.id !== 'enter' ? t : null);                         // the full-screen splash is not a target
  }, { passive: true });
  addEventListener('mouseout', e => { if (!e.relatedTarget) html.classList.add('xh-out'); });
  const burst = (x, y) => {   // click: shockwave + 8 sparks
    const w = document.createElement('div');
    w.className = 'xh-wave'; w.style.translate = `${x}px ${y}px`;
    document.body.append(w); setTimeout(() => w.remove(), 600);
    for (let i = 0; i < 8; i++) {
      const s = document.createElement('div');
      s.className = 'xh-spark'; s.innerHTML = '<i></i>';
      s.style.transform = `translate(${x}px, ${y}px) rotate(${i * 45 + 22.5}deg)`;
      document.body.append(s); setTimeout(() => s.remove(), 500);
    }
  };
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') return;
    dot.classList.add('press'); ring.classList.add('press'); burst(e.clientX, e.clientY);
  });
  addEventListener('pointerup', () => { dot.classList.remove('press'); ring.classList.remove('press'); });
  (function frame() {
    if (target && !target.isConnected) setTarget(null);   // the element was re-rendered away
    let g;
    if (target) { const r = target.getBoundingClientRect(), p = 6; g = { x: r.left - p, y: r.top - p, w: r.width + p * 2, h: r.height + p * 2 }; }
    else g = { x: ptr.x - S / 2, y: ptr.y - S / 2, w: S, h: S };
    const k = target ? 0.28 : 0.35;
    for (const key in box) box[key] += (g[key] - box[key]) * k;
    ang = target ? ang + (Math.round(ang / 360) * 360 - ang) * 0.25 : (ang + 1.2) % 360;   // spins idle, turns upright on lock
    ring.style.width = box.w + 'px'; ring.style.height = box.h + 'px';
    ring.style.transform = `translate(${box.x}px, ${box.y}px) rotate(${ang}deg)`;
    requestAnimationFrame(frame);
  })();
}

/* ---------- Snow (Christmas theme only) ---------- */
const snow = (() => {
  const c = $('#snow'), ctx = c.getContext('2d');
  let flakes = [], on = false, raf = 0, wind = 0;
  const size = () => {
    const d = devicePixelRatio || 1;
    c.width = innerWidth * d; c.height = innerHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    flakes = Array.from({ length: Math.min(130, Math.round(innerWidth / 10)) }, () => ({
      x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: Math.random() * 2.2 + 0.5, s: Math.random() * 0.6 + 0.3, d: Math.random() * 6,
    }));
  };
  const tick = () => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.fillStyle = '#fff';
    wind += ((ptr.x / innerWidth - 0.5) * 0.8 - wind) * 0.02;
    for (const f of flakes) {
      f.d += 0.01; f.y += f.s + f.r * 0.15; f.x += Math.sin(f.d) * 0.4 + wind * f.r;
      if (f.y > innerHeight + 5) { f.y = -5; f.x = Math.random() * innerWidth; }
      if (f.x > innerWidth + 5) f.x = -5; else if (f.x < -5) f.x = innerWidth + 5;
      ctx.globalAlpha = 0.25 + f.r / 4.5;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill();
    }
    raf = requestAnimationFrame(tick);
  };
  addEventListener('resize', size);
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
  `<i style="--c:${['#ff4457', '#2fd06b', '#ffcc33', '#6aa8ff'][i % 4]}"></i>`).join('');

/* ---------- Themes ---------- */
const THEMES = ['christmas', 'chrome', 'crimson', 'ocean'];
function setTheme(t) {
  if (!THEMES.includes(t)) t = new Date().getMonth() === 11 ? 'christmas' : 'chrome';
  document.documentElement.dataset.theme = t;
  localStorage.setItem('sw-theme', t);
  snow.toggle(t === 'christmas');
  silk.tint(getComputedStyle(document.documentElement).getPropertyValue('--accent'));
  $$('.swatch').forEach(b => b.classList.toggle('on', b.dataset.theme === t));
}
setTheme(localStorage.getItem('sw-theme'));
const menu = $('#theme-menu'), themeBtn = $('#theme-btn');
themeBtn.onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; themeBtn.setAttribute('aria-expanded', !menu.hidden); };
$$('.swatch').forEach(b => b.onclick = () => { setTheme(b.dataset.theme); menu.hidden = true; themeBtn.setAttribute('aria-expanded', false); });
document.addEventListener('click', e => { if (!e.target.closest('.theme-pick')) { menu.hidden = true; themeBtn.setAttribute('aria-expanded', false); } });

/* ---------- Tabs, with a sliding indicator ---------- */
const ind = $('#tab-ind');
function moveInd() {
  const a = $('.tabs a.active'); if (!a) return;
  ind.style.width = a.offsetWidth + 'px';
  ind.style.transform = `translateX(${a.offsetLeft}px)`;
}
function show(tab) {
  const page = document.getElementById(tab);
  if (!page || !page.classList.contains('page')) tab = 'home';
  $$('.page').forEach(p => p.classList.toggle('active', p.id === tab));
  $$('.tabs a').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
  moveInd();
  scrollTo({ top: 0, behavior: 'smooth' });
}
addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 8), { passive: true });
addEventListener('hashchange', () => show(location.hash.slice(1)));
addEventListener('resize', moveInd);
document.fonts?.ready.then(moveInd);
show(location.hash.slice(1));

/* ---------- Click to enter ---------- */
const enter = $('#enter');
const go = () => {
  if (entered) return;
  entered = true; enter.classList.add('gone'); document.body.classList.add('entered');
};
enter.onclick = go;
enter.onkeydown = e => (e.key === 'Enter' || e.key === ' ') && go();

/* ---------- Scroll reveal ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
$$('.rv').forEach(el => io.observe(el));

/* ---------- Motion: 3D logo tilt, magnetic buttons, ripple ---------- */
if (!touch) {
  const mark = $('#mark');
  let tx = 0, ty = 0;
  (function tilt() {
    tx += ((ptr.x / innerWidth - 0.5) - tx) * 0.06; ty += ((ptr.y / innerHeight - 0.5) - ty) * 0.06;
    mark.style.transform = `perspective(1100px) rotateY(${tx * 16}deg) rotateX(${-ty * 12}deg)`;
    requestAnimationFrame(tilt);
  })();
  $$('.mag').forEach(b => {
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.22}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
    });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
}
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.btn'); if (!b) return;
  const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height), x = document.createElement('span');
  x.className = 'ripple'; x.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
  b.append(x); setTimeout(() => x.remove(), 600);
});

// 3D tilt + light spot on cards (mouse only)
function bindTilt(root) {
  if (touch) return;
  $$('.card', root).forEach(el => {
    el.onpointermove = e => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-3px)`;
      el.style.setProperty('--mx', (x + 0.5) * 100 + '%'); el.style.setProperty('--my', (y + 0.5) * 100 + '%');
    };
    el.onpointerleave = () => { el.style.transform = ''; };
  });
}

/* ---------- Helpers ---------- */
function toast(msg) {
  const t = $('#toast'); t.innerHTML = `<svg><use href="#i-check"/></svg>${esc(msg)}`; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 1800);
}
/* ---------- Render ---------- */
const emptyState = (title, text) => `
  <div class="empty panel">${spark('big-spark')}<h3 class="chrome-text">${title}</h3><p>${text}</p>
    <a class="btn discord sm" href="${esc(site.discord)}" target="_blank" rel="noopener"><svg><use href="#i-discord"/></svg>Get notified on Discord</a></div>`;

function renderHome() {
  const n = site.games.length, working = site.games.filter(g => g.status === 'working').length;
  $('#st-games').textContent = n || 'Soon';
  $('#st-working').textContent = n ? `${working}/${n}` : 'Soon';
  $('#st-ping').textContent = site.online ? site.ping + ' ms' : 'offline';
  const API = { working: ['Online', 'ok', 'var(--ok)'], glitching: ['Degraded', 'warn', 'var(--warn)'], maintenance: ['Maintenance', 'maint', 'var(--maint)'], down: ['Offline', 'bad', 'var(--bad)'] };
  const [label, , color] = site.online ? API[site.services[0]?.status] || API.working : API.down;
  const nav = $('#nav-api');
  nav.style.setProperty('--c', color);
  nav.lastChild.textContent = 'API: ' + label;
}

function renderGames() {
  const q = $('#game-search').value.trim().toLowerCase();
  if (!site.games.length) { $('#game-grid').innerHTML = emptyState('Games are on the way', 'Our supported games will show up here soon.'); return; }
  const list = site.games.filter(g => g.name.toLowerCase().includes(q));
  $('#game-grid').innerHTML = list.map((g, i) => `
    <article class="card panel game" style="--i:${i}">
      <div class="thumb"><b>${esc(g.name[0])}</b>${g.thumbnail ? `<img loading="lazy" src="${esc(g.thumbnail)}" alt="${esc(g.name)}" onerror="this.remove()">` : ''}${pill(g.status)}</div>
      <div class="body">
        <h3>${esc(g.name)}</h3>
        <div class="chips">${(g.features || []).map(f => `<span>${esc(f)}</span>`).join('')}</div>
        ${g.note ? `<p class="note">${esc(g.note)}</p>` : ''}
        <div class="row">
          ${g.placeId ? `<a class="btn glass sm" href="https://www.roblox.com/games/${esc(g.placeId)}" target="_blank" rel="noopener">Play</a>` : ''}
        </div>
      </div>
    </article>`).join('') || '<div class="srow none" style="grid-column:1/-1">No games match that search.</div>';
  bindTilt($('#game-grid'));
}

function renderProducts() {
  const items = site.products || [];
  $('#product-grid').innerHTML = items.length ? items.map((p, i) => `
    <article class="card panel product" style="--i:${i}">
      <div class="body">
        <div class="top"><span class="mono">${esc(p.name[0])}</span>${pill(p.status)}</div>
        <h3>${esc(p.name)}</h3>
        <div class="chips">${[p.type, p.game, p.platform].filter(Boolean).map(t => `<span>${esc(t)}</span>`).join('')}</div>
        <p>${esc(p.description)}</p>
        <div class="row"><span class="price chrome-text">${esc(p.price)}</span>
          <a class="btn sm" href="${esc(p.url || site.discord)}" target="_blank" rel="noopener">Get it</a></div>
      </div>
    </article>`).join('') : emptyState('Products coming soon', 'Our game cheats and tools will be listed here.');
  bindTilt($('#product-grid'));
}

function renderStatus() {
  const all = [...site.services, ...site.games];
  const worst = site.online ? ['down', 'maintenance', 'glitching'].find(s => all.some(x => x.status === s)) || 'ok' : 'offline';
  const [title, msg, c] = {
    ok: ['All systems operational', 'Everything is running normally.', 'var(--ok)'],
    glitching: ['Something is glitching', 'Check the list below. Fixes are on the way.', 'var(--warn)'],
    maintenance: ['Maintenance in progress', 'Some parts are being updated.', 'var(--maint)'],
    down: ['Something is down', 'Join the Discord for updates.', 'var(--bad)'],
    offline: ['API unreachable', 'We could not reach the API. Try again soon.', 'var(--bad)'],
  }[worst];
  const banner = $('#banner'); banner.style.setProperty('--c', c);
  banner.innerHTML = `<span class="big-dot"></span><div><h3>${title}</h3><p>${msg}</p></div>
    <div class="meta">${site.online ? `API ${site.ping} ms` : ''}<br>Updated ${esc(site.updated || '')}</div>`;
  const chip = $('#status-chip'); chip.style.setProperty('--c', c);
  chip.lastChild.innerHTML = `<b>${title}</b>`;
  const row = (x, img) => `<div class="srow">${img}<div class="info"><b>${esc(x.name)}</b><span>${esc(x.note || '')}</span></div>${pill(x.status)}</div>`;
  $('#svc-list').innerHTML = site.services.map(s => row(s, `<span class="mini">${spark('')}</span>`)).join('');
  $('#script-list').innerHTML = site.games.length
    ? site.games.map(g => row(g, g.thumbnail ? `<img src="${esc(g.thumbnail)}" alt="">` : `<span class="mini">${spark('')}</span>`)).join('')
    : '<div class="srow none">No games listed yet. They will show up here when they release.</div>';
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
    if (text === lastJson) { renderHome(); renderStatus(); }   // nothing changed: just update ping and status
    else { lastJson = text; render(); }
  } catch {
    if (site) { site.online = false; renderHome(); renderStatus(); }
  }
}
$('#game-search').oninput = () => site && renderGames();
$('#year').textContent = new Date().getFullYear();
load();
setInterval(load, 30000);
