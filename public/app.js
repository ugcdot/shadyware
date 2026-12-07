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
  const none = { tint() {}, ignite() {}, kick() {} };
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
      uniform vec2 R; uniform float T; uniform vec2 M; uniform vec3 C; uniform float I, K;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return v; }
      float fbm3(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.07 + vec2(3.1, 5.7); a *= .5; } return v; }
      // the column: domain-warped smoke that sways, widens as it rises, sheds wisps and bends away from the cursor
      float smoke(vec2 p){
        vec2 q = p; q.x += sin(p.y * 2. - T * .6) * .15 * (p.y + 1.);
        vec2 dm = p - M; q.x += dm.x / (abs(dm.x) + .12) * exp(-dot(dm, dm) * 5.) * .13;
        float w = .19 + .29 * (p.y + 1.) + K * .1;
        vec2 wp = vec2(fbm3(q * 1.3 + vec2(0., -T * .35)), fbm3(q * 1.3 + vec2(5.2, 1.3 - T * .3)));
        float f = fbm(vec2(q.x * .65 / w, q.y * 1.7 - T * .5) + wp * 1.5);
        float d = exp(-q.x * q.x / (w * w)) * smoothstep(.28, .8, f) * smoothstep(1.3, -.85, p.y);
        float wisp = smoothstep(.6, .92, fbm3(vec2(q.x * 1.2 + T * .05, q.y * .9 - T * .22) + wp * 1.3)) * exp(-q.x * q.x / (w * w * 7.)) * smoothstep(1.4, -.4, p.y);
        return (d * 1.7 + wisp * .55) * I;
      }
      void main(){
        vec2 uv = gl_FragCoord.xy / R;
        vec2 p0 = (gl_FragCoord.xy * 2. - R) / min(R.x, R.y);
        float sw = sin(T * .11) * .035;                                                  // slow camera sway, and the scene shifts a little against the cursor
        vec2 p = mat2(cos(sw), sin(sw), -sin(sw), cos(sw)) * p0 + vec2(sin(T * .07) * .05, sin(T * .09) * .025) - M * .035;
        float fy = -.74, dep = max(fy - p.y, 0.);                   // a glossy black floor below fy reflects the column
        vec2 sp = p;
        if (dep > 0.) { sp.y = fy + dep; sp.x += (noise(vec2(p.x * 9., dep * 38. - T * 1.4)) - .5) * .05 * min(dep * 5., 1.); }
        float d = smoke(sp);
        vec3 col = vec3(.012, .014, .019);
        col += mix(vec3(.3, .34, .42), vec3(1.), smoothstep(.25, 1.1, d)) * (1. - exp(-d * 1.1)) * .95;   // soft roll-off: the core glows, never clips   // grey edges, white core
        col += vec3(.5, .62, .85) * clamp(d * (1.2 - d), 0., 1.) * .3;                      // cool rim light
        float hz = fbm3(vec2(sp.x * .9 + T * .03, sp.y * 1.6 - T * .05));                   // low haze rolling out across the whole screen
        col += vec3(.16, .18, .23) * smoothstep(.35, .85, hz) * smoothstep(.9, -.8, sp.y) * (.35 + .65 * exp(-sp.x * sp.x * .6)) * .55 * I;
        vec2 lv = sp - vec2(0., 1.4); float ang = atan(lv.x, -lv.y);                       // light shafts from above
        float rays = noise(vec2(ang * 19., T * .15)) * noise(vec2(ang * 7. + 3., T * .07));
        col += vec3(.62, .7, .9) * rays * exp(-ang * ang * 8.) * smoothstep(-.9, 1.3, sp.y) * .26 * (.4 + .6 * I + K);
        col += vec3(.2, .22, .27) * exp(-length(sp - vec2(0., fy)) * 3.) * (I + K * 2.5);  // glow where it meets the floor
        vec2 g = vec2(sp.x * 13., sp.y * 6.5 - T * .8), gi = floor(g), gf = fract(g);       // sparks rising through it
        float r = h21(gi);
        if (r > .925) { vec2 c = vec2(.2 + .6 * h21(gi + 3.1), .2 + .6 * h21(gi + 7.7));
          col += vec3(.9, .95, 1.) * smoothstep(.1, 0., length((gf - c) * vec2(1., 2.2))) * exp(-sp.x * sp.x * 2.2) * (.45 + .55 * sin(T * 3. + r * 50.)) * I; }
        col += vec3(.45, .5, .6) * d * exp(-length(sp - M) * 2.4) * .7;                     // the cursor lights the smoke
        if (dep > 0.) {
          col *= .5 * exp(-dep * 2.4);
          float z = .32 / (dep + .02), gx = abs(fract(p.x * z + .5) - .5), gz = abs(fract(z + T * .5 + .5) - .5);
          float lw = .012 * z, line = max(1. - smoothstep(0., lw, gx), 1. - smoothstep(0., lw * 1.6, gz));
          col += vec3(.55, .65, .85) * line * .09 * exp(-z * .1) * smoothstep(0., .04, dep);            // a faint chrome grid on the floor
          col += vec3(.65, .7, .8) * exp(-dep * 55.) * exp(-p.x * p.x * 1.2) * .35 * (.5 + .5 * I + K);  // horizon light
        }
        for (int i = 0; i < 3; i++) {                                                       // embers drifting out toward you: each layer zooms in, then starts again far away
          float fi = float(i), z = fract(T * .06 + fi / 3.), sc = mix(13., 2.2, z);
          vec2 e = p0 * sc + vec2(fi * 17.3, fi * 9.1 - T * .25), ei = floor(e), ef = fract(e) - .5;
          float r = h21(ei + fi * 31.7);
          if (r > .86) { vec2 o = (vec2(h21(ei + 4.1), h21(ei + 8.3)) - .5) * .6; float dd = length(ef - o), sz = .04 + .06 * z;
            col += vec3(.9, .94, 1.) * (smoothstep(sz, sz * .2, dd) + exp(-dd * dd / (sz * sz * 4.)) * .22)
              * smoothstep(0., .3, z) * smoothstep(1., .8, z) * (.6 + .4 * sin(T * 4. + r * 90.)) * I; }
        }
        vec3 tc = C / max(max(C.r, C.g), max(C.b, .001)); col *= mix(vec3(1.), tc, .55);     // theme tint
        col += vec3(.85, .9, 1.) * K * .12 * exp(-length(p) * 1.4);                           // flash when the site opens
        vec2 vd = uv - .5; col *= 1. - dot(vd, vd) * .95;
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
    const uR = U('R'), uT = U('T'), uM = U('M'), uC = U('C'), uI = U('I'), uK = U('K');
    const scale = touch ? 0.35 : 0.5;          // rendered small and stretched: smooth and cheap
    const size = () => { c.width = Math.ceil(innerWidth * scale); c.height = Math.ceil(innerHeight * scale); gl.viewport(0, 0, c.width, c.height); };
    addEventListener('resize', size); size();
    let tint = [1, 1, 1], goal = [1, 1, 1], mx = 0, my = 0, inten = 1, intenGoal = 1, kick = 0;
    const t0 = performance.now();
    const frame = now => {
      const hc = document.documentElement.classList;
      if (document.documentElement.dataset.theme === 'ocean' || hc.contains('b3-full') || hc.contains('xm-on') || hc.contains('w-on')) return requestAnimationFrame(frame);   // hidden behind the beach, the Christmas scenes or a world
      const k = Math.min(innerWidth, innerHeight);
      mx += ((ptr.x * 2 - innerWidth) / k - mx) * 0.05;
      my += ((innerHeight - ptr.y * 2) / k - my) * 0.05;
      tint = tint.map((v, i) => v + (goal[i] - v) * 0.04);
      gl.uniform2f(uR, c.width, c.height); gl.uniform1f(uT, (now - t0) / 1000);
      inten += (intenGoal - inten) * 0.05; kick *= 0.955;
      gl.uniform2f(uM, mx, my); gl.uniform3f(uC, ...tint); gl.uniform1f(uI, inten); gl.uniform1f(uK, kick);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    c.classList.add('on');
    return {
      ignite(v) { intenGoal = v; },          // loading screen: the column builds up as it loads
      kick(v = 1.4) { kick = Math.max(kick, v); },   // the site opening (and, softer, a tab switch): a burst of light through the smoke
      tint(hex) { const n = parseInt(hex.trim().slice(1), 16); if (!isNaN(n)) goal = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; } };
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
    if (document.documentElement.dataset.theme === 'ocean' || document.documentElement.classList.contains('b3-full') || document.documentElement.classList.contains('w-on')) return requestAnimationFrame(frame);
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

/* ---------- Beach scene (Ocean theme): one SVG sized to the screen, layered sky > sea > sand > palms > chair > birds.
   Built only when Ocean is picked and rebuilt on resize; all motion is CSS (see .b-* in style.css). ---------- */
const beach = (() => {
  const el = $('#beach'), f = n => n.toFixed(1);
  let built = '', timer = 0;
  const wave = (y, P, a, w) => {   // periodic wave line, 2 periods wider than the screen so it can scroll seamlessly
    let d = `M0 ${y}`;
    for (let x = 0; x < w + P * 2; x += P) d += ` q${P / 4} ${-a} ${P / 2} 0 t${P / 2} 0`;
    return d;
  };
  const cloud = (x, y, k) => `<g transform="translate(${f(x)} ${y}) scale(${k})" fill="#fff">
      <ellipse cx="0" cy="0" rx="70" ry="26" opacity=".95"/><ellipse cx="-38" cy="6" rx="44" ry="20"/><ellipse cx="44" cy="8" rx="50" ry="18"/>
      <ellipse cx="6" cy="-18" rx="40" ry="26"/><ellipse cx="0" cy="16" rx="96" ry="12" fill="#e4f4fb"/></g>`;
  const palm = (x, base, h, lean, k, dl) => {
    const cx = x + lean, cy = base - h, qx = x + lean * 0.15, qy = base - h * 0.55, L = [], R = [], rings = [];
    for (let i = 0; i <= 14; i++) {   // tapered trunk along a curve, with ring marks
      const t = i / 14, u = 1 - t;
      const px = u * u * x + 2 * u * t * qx + t * t * cx, py = u * u * base + 2 * u * t * qy + t * t * cy;
      const dx = 2 * u * (qx - x) + 2 * t * (cx - qx), dy = 2 * u * (qy - base) + 2 * t * (cy - qy), n = Math.hypot(dx, dy);
      const w = (15 - 7 * t) * k, nx = -dy / n * w, ny = dx / n * w;
      L.push(`${f(px + nx)},${f(py + ny)}`); R.unshift(`${f(px - nx)},${f(py - ny)}`);
      if (i % 2 && i < 14) rings.push(`<path d="M${f(px + nx)} ${f(py + ny)} L${f(px - nx)} ${f(py - ny)}" stroke="#6b4425" stroke-width="2.2" opacity=".55"/>`);
    }
    const fronds = [-168, -140, -112, -80, -50, -22, 6].map((a, i) => {
      const len = (150 + (i % 3) * 22) * k;
      return `<g class="b-frond" style="transform-origin:${f(cx)}px ${f(cy)}px;--fl:${i % 2 ? 3 : -3}deg;--dl:${-i * 0.37}s">
        <g transform="translate(${f(cx)} ${f(cy)}) rotate(${a})">
          <path d="M0 0 Q${len * 0.45} ${-len * 0.26} ${len} ${len * 0.2} Q${len * 0.5} ${len * 0.02} 0 0Z" fill="url(#leaf)"/>
          <path d="M0 0 Q${len * 0.48} ${-len * 0.13} ${len} ${len * 0.2}" stroke="#155f36" stroke-width="2" fill="none" opacity=".7"/></g></g>`;
    }).join('');
    return `<ellipse cx="${f(x + lean * 0.4)}" cy="${base + 6}" rx="${110 * k}" ry="${14 * k}" fill="#b98f58" opacity=".35"/>
      <g class="b-palm" style="--sw:${lean > 0 ? 1.6 : -1.6}deg;--dl:${dl}s">
        <polygon points="${L.concat(R).join(' ')}" fill="url(#trunk)"/>${rings.join('')}
        ${fronds}
        <circle cx="${f(cx - 8 * k)}" cy="${f(cy + 10 * k)}" r="${9 * k}" fill="#6b4a22"/><circle cx="${f(cx + 9 * k)}" cy="${f(cy + 12 * k)}" r="${8 * k}" fill="#5a3d1b"/></g>`;
  };
  const chair = (x, y, k) => `<g transform="translate(${f(x)} ${y}) scale(${k})">
      <ellipse cx="6" cy="4" rx="78" ry="11" fill="#b98f58" opacity=".45"/>
      <g stroke="#8a5a30" stroke-width="6" stroke-linecap="round"><path d="M-30 -96 L-22 0 M30 -96 L22 0"/></g>
      <path d="M-33 -126 L33 -126 L41 -60 L-41 -60Z" fill="url(#stripe)"/>
      <path d="M-41 -60 L41 -60 L46 -42 L-46 -42Z" fill="url(#stripe)"/><path d="M-41 -60 L41 -60 L46 -42 L-46 -42Z" fill="#000" opacity=".14"/>
      <g stroke="#9c6a3a" stroke-width="7" stroke-linecap="round" fill="none">
        <path d="M-36 -130 L-47 -38 L-52 0 M36 -130 L47 -38 L52 0 M-36 -130 L36 -130"/><path d="M-50 -64 L-64 -60 M50 -64 L64 -60" stroke-width="6"/></g></g>`;
  const bird = (x, y, k, dl) => `<g transform="translate(${x} ${y}) scale(${k})"><g class="b-bob" style="--dl:${dl}s">
      <g class="b-wing" style="--dl:${dl * 0.7}s" stroke="#1f4255" stroke-width="2.6" stroke-linecap="round" fill="none"><path d="M0 0 Q-9 -8 -19 -2 M0 0 Q9 -8 19 -2"/></g></g></g>`;
  const build = () => {
    const W = Math.max(560, Math.round(1000 * innerWidth / innerHeight)), HY = 560, SH = 772, key = W + '';
    if (key === built) return;
    built = key;
    const glints = Array.from({ length: 10 }, (_, i) => `<ellipse class="b-glint" style="--dl:${-i * 0.43}s" cx="${f(W * 0.78 + Math.sin(i * 2.3) * 70)}" cy="${HY + 10 + i * 11}" rx="${6 + (i * 7) % 16}" ry="1.6" fill="#fff"/>`).join('');
    const shore = `M0 ${SH} C${W * 0.25} ${SH - 18} ${W * 0.55} ${SH + 16} ${W} ${SH - 8}`;
    el.innerHTML = `<svg viewBox="0 0 ${W} 1000" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f8fd6"/><stop offset=".55" stop-color="#6cc0ec"/><stop offset="1" stop-color="#d4f0f8"/></linearGradient>
        <radialGradient id="sun"><stop offset="0" stop-color="#fff8dc"/><stop offset=".25" stop-color="#fff3c4" stop-opacity=".8"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></radialGradient>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14709e"/><stop offset=".45" stop-color="#1c9cc0"/><stop offset="1" stop-color="#5fd2cf"/></linearGradient>
        <linearGradient id="sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7e3b6"/><stop offset="1" stop-color="#e9c98f"/></linearGradient>
        <linearGradient id="trunk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a4703f"/><stop offset=".6" stop-color="#8a5a30"/><stop offset="1" stop-color="#6b4425"/></linearGradient>
        <linearGradient id="leaf" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1e7a44"/><stop offset="1" stop-color="#3fae5e"/></linearGradient>
        <pattern id="stripe" width="16" height="10" patternUnits="userSpaceOnUse"><rect width="8" height="10" fill="#ff7a5c"/><rect x="8" width="8" height="10" fill="#fff6ea"/></pattern>
        <pattern id="grain" width="17" height="13" patternUnits="userSpaceOnUse"><circle cx="3" cy="4" r=".9" fill="#c79e62" opacity=".5"/><circle cx="11" cy="10" r=".7" fill="#fff" opacity=".6"/></pattern>
      </defs>
      <rect width="${W}" height="${HY + 2}" fill="url(#sky)"/>
      <circle cx="${f(W * 0.78)}" cy="190" r="230" fill="url(#sun)"/><circle cx="${f(W * 0.78)}" cy="190" r="56" fill="#fffbea"/>
      <g class="b-cloud" style="--d:170s;--dl:-40s">${cloud(0, 120, 1)}</g>
      <g class="b-cloud" style="--d:210s;--dl:-150s">${cloud(0, 230, 0.7)}</g>
      <g class="b-cloud" style="--d:250s;--dl:-90s">${cloud(0, 70, 0.55)}</g>
      <path d="M${f(W * 0.3)} ${HY} q${W * 0.05} -34 ${W * 0.1} -18 q${W * 0.04} -16 ${W * 0.09} 18Z" fill="#4f9fb6" opacity=".55"/>
      <rect y="${HY}" width="${W}" height="${SH - HY + 40}" fill="url(#sea)"/>
      <rect y="${HY}" width="${W}" height="2" fill="#fff" opacity=".35"/>
      ${glints}
      <path class="b-wave" style="--p:180;--d:18s" d="${wave(HY + 48, 180, 5, W)}" stroke="#fff" stroke-width="2" fill="none" opacity=".25"/>
      <path class="b-wave" style="--p:240;--d:14s" d="${wave(HY + 110, 240, 7, W)}" stroke="#fff" stroke-width="2.5" fill="none" opacity=".32"/>
      <path class="b-wave" style="--p:320;--d:11s" d="${wave(HY + 175, 320, 9, W)}" stroke="#fff" stroke-width="3" fill="none" opacity=".4"/>
      <path d="${shore} L${W} 1000 L0 1000Z" fill="#dcbd88"/>
      <path class="b-wash" d="${shore}" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".85"/>
      <g transform="translate(0 24)"><path d="${shore} L${W} 1000 L0 1000Z" fill="url(#sand)"/><path d="${shore} L${W} 1000 L0 1000Z" fill="url(#grain)"/></g>
      ${palm(W * 0.06, 930, 500, 95, 1.05, 0)}
      ${palm(W * 0.2, 960, 360, -45, 0.85, -2.2)}
      ${palm(W * 0.97, 950, 430, -120, 0.95, -4)}
      ${chair(W * 0.68, 918, 1.15)}
      <g class="b-flock" style="--d:52s;--dl:-14s"><g transform="translate(0 150)">${[[0, 0, 1, 0], [-34, 22, 0.9, -0.3], [32, 26, 0.85, -0.6], [-66, 44, 0.8, -0.2], [64, 50, 0.75, -0.5]].map(b => bird(...b)).join('')}</g></g>
      <g class="b-flock" style="--d:70s;--dl:-48s"><g transform="translate(0 300)">${[[0, 0, 0.6, -0.1], [-22, 14, 0.55, -0.4], [24, 18, 0.5, -0.25]].map(b => bird(...b)).join('')}</g></g>
    </svg>`;
  };
  addEventListener('resize', () => { if (built) { clearTimeout(timer); timer = setTimeout(build, 150); } });
  return { build };
})();

/* ---------- Christmas lights ---------- */
$('#lights').innerHTML = Array.from({ length: Math.ceil(innerWidth / 38) }, (_, i) =>
  `<i style="--c:${['#ff4457', '#2fd06b', '#ffcc33', '#6aa8ff'][i % 4]};--i:${i}"></i>`).join('');

/* ---------- Christmas: four Blender scenes re-lit live (xmas.js). Street = loading screen; then you walk into
   the house. Home = living room, Scripts = Santa's workshop, Status = snowy forest with northern lights. ---------- */
const XTAB = { home: 'living', scripts: 'workshop', status: 'forest' };
let xm = null, xmx = null, xmIntro = false;   // xmIntro: the street intro is playing after a switch to Christmas
// xmx: the scene player once it has loaded
const xmas = () => xm ||= import('./xmas.js').then(m => xmx = m.createXmas($('#xmas'))).catch(e => (console.warn('ShadyWare: Christmas scenes unavailable', e), null));
const tabNow = () => $('.page.active')?.id || location.hash.slice(1) || 'home';
function xmasScene() {   // the scene for the open tab (Christmas theme, loading screen over)
  const root = document.documentElement;
  return xmas().then(x => {
    if (!x || root.dataset.theme !== 'christmas') return;
    x.setActive(true);
    const name = XTAB[tabNow()] || 'living';
    return x.load(name).then(() => {
      if (root.dataset.theme !== 'christmas') return;
      root.classList.add('xm-on'); root.classList.remove('xm-street'); snow.toggle(false);   // the scenes have their own snow
      x.show(name, x.scene ? 900 : 1);
    });
  }).catch(e => console.warn('ShadyWare: Christmas scene failed', e));
}
const xmasPreload = () => xm?.then(x => x && ['living', 'workshop', 'forest'].reduce((p, n) => p.then(() => new Promise(r => (window.requestIdleCallback || setTimeout)(r))).then(() => x.load(n)), Promise.resolve()).catch(() => {}));

/* ---------- Themes ---------- */
const THEMES = ['chrome', 'christmas', 'crimson', 'ember', 'gold', 'lime', 'mint', 'ocean', 'ice', 'royal', 'violet', 'sakura', 'map'];
// Anime 3D beach behind the Ocean theme only (beach3d.js), loaded once. Every other theme keeps its own background.
// If it can't load (no WebGL, CDN down) the old backgrounds stay: smoke column, and the flat beach for Ocean.
const BEACH = ['ocean'];
let b3 = null;
const warmBeach = () => b3 ||= import('./beach3d.js').then(m => m.createBeach($('#beach3d'))).catch(e => (console.warn('ShadyWare: 3D background unavailable', e), null));
let enterDone; const afterEnter = new Promise(r => enterDone = r);   // the beach starts loading once the loading screen and the page's entrance are over, so neither stutters
function scene3d(t) {
  const root = document.documentElement;
  return afterEnter.then(warmBeach).then(async b => {
    if (!b || root.dataset.theme !== t) return;
    await b.setTheme(t); await b.setActive(true);
    if (root.dataset.theme !== t) return b.setActive(false);
    root.classList.add('b3-on');
    setTimeout(() => root.classList.contains('b3-on') && root.classList.add('b3-full'), 700);
  });
}
function setTheme(t) {
  if (!THEMES.includes(t)) t = 'chrome';   // Christmas is never the default: visitors switch to it from the theme menu
  const root = document.documentElement;
  root.dataset.theme = t;
  localStorage.setItem('sw-theme', t);
  worlds.set(t);   // a Blender world behind the page for the world themes (worlds.js)
  snow.toggle(t === 'christmas');
  if (t === 'ocean' && !root.classList.contains('b3-on')) beach.build();
  const cs = getComputedStyle(root);
  silk.tint(cs.getPropertyValue('--tint') || cs.getPropertyValue('--accent'));
  $$('.swatch').forEach(b => b.classList.toggle('on', b.dataset.theme === t));
  if (t !== 'christmas') {
    root.classList.remove('xm-on', 'xm-street'); xm?.then(x => x?.setActive(false));
    if (xmIntro) { xmIntro = false; root.classList.remove('xm-intro'); enter.classList.add('gone'); document.body.classList.add('entered'); }
  }
  else if (entered) { root.classList.remove('b3-on', 'b3-full'); b3?.then(b => b?.setActive(false)); if (!xmIntro) return xmasScene(); return; }
  if (BEACH.includes(t)) return scene3d(t);
  root.classList.remove('b3-on', 'b3-full'); b3?.then(b => b?.setActive(false));
}
setTheme(localStorage.getItem('sw-theme'));
const menu = $('#theme-menu'), themeBtn = $('#theme-btn');
themeBtn.onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; themeBtn.setAttribute('aria-expanded', !menu.hidden); if (!menu.hidden) warmBeach(); };   // start loading the beach while the menu is open
// Theme switch: the page rolls away like a die and stays live the whole time (the beach, smoke and snow keep moving).
// The old face tips up and away; while it is edge-on the theme changes; the new face rolls up from below.
let rolling = false;
async function roll(swap) {
  const html = document.documentElement, wrap = $('.wrap'), vh = innerHeight, z = `${-vh / 2}px`;
  const parts = [[$('.bg'), `50% 50% ${z}`, null, true], [wrap, `50% ${vh / 2 - wrap.getBoundingClientRect().top}px ${z}`], [document.body, `50% ${vh / 2}px ${z}`, '::before'], [$('.lights'), `50% ${vh / 2}px ${z}`]];
  const turn = (a, b, ms, ease, dA, dB) => parts.map(([el, o, pe, dim]) => el.animate([
    { transform: `perspective(1500px) rotateX(${a}deg)`, transformOrigin: o, ...(dim && { filter: `brightness(${dA})` }) },
    { transform: `perspective(1500px) rotateX(${b}deg)`, transformOrigin: o, ...(dim && { filter: `brightness(${dB})` }) },
  ], { duration: ms, easing: ease, fill: 'forwards', ...(pe && { pseudoElement: pe }) }));
  const done = as => Promise.all(as.map(a => a.finished)).then(() => as);
  rolling = true; html.classList.add('rolling');
  let anims = await done(turn(0, 90, 170, 'cubic-bezier(.55,0,1,.6)', 1, .45));
  await Promise.race([swap(), new Promise(r => setTimeout(r, 600))]);   // never hold the roll long for a slow load
  anims.forEach(a => a.cancel());
  anims = await done(turn(-90, 0, 240, 'cubic-bezier(0,.5,.35,1)', .45, 1));
  anims.forEach(a => a.cancel()); html.classList.remove('rolling'); rolling = false;
}
const pick = t => {
  menu.hidden = true; themeBtn.setAttribute('aria-expanded', false);
  if (t === document.documentElement.dataset.theme) return;
  if (t === 'christmas' && entered && !xmIntro) return xmasIntro();   // switching to Christmas plays the street and the walk in
  if (worlds.is(t) && entered && !xmIntro) return worldIntro(t);       // switching to a world plays its loading screen and flies you in
  if (rolling) return setTheme(t);
  roll(() => setTheme(t));   // plays even with reduce-motion on: it only runs on a click the user makes
};
$$('.swatch').forEach(b => b.onclick = () => pick(b.dataset.theme));
let wIntro = 0;
async function worldIntro(t) {
  const id = ++wIntro;
  enter.style.transition = 'none'; enter.firstElementChild.style.transition = 'none';   // the loading screen covers the page at once
  enter.classList.remove('gone'); void enter.offsetWidth; enter.style.transition = enter.firstElementChild.style.transition = '';
  scrollTo({ top: 0 }); setTheme(t); document.body.classList.remove('entered');
  await worlds.play(2200);
  if (id !== wIntro || !worlds.is()) return;
  enter.classList.add('gone');
  requestAnimationFrame(() => { document.body.classList.add('entered'); moveInd(); });
}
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
  if (entered && isChrome()) {   // Chrome: a light sweeps across, the smoke pulses, Home's numbers count up again
    let s = $('.ch-sweep'); if (!s) { s = document.createElement('i'); s.className = 'ch-sweep'; document.body.append(s); }
    s.classList.remove('go'); void s.offsetWidth; s.classList.add('go');
    silk.kick(.55); if (tab === 'home') setTimeout(statFx, 450);
  }
  if (entered && document.documentElement.dataset.theme === 'christmas') xm?.then(x => x?.scene && x.scene !== 'street' && x.show(XTAB[tab] || 'living'));
}
addEventListener('scroll', () => {
  document.body.classList.toggle('scrolled', scrollY > 8);
  $('#home').style.setProperty('--sy', (scrollY * .5).toFixed(1) + 'deg');   // Chrome: the shine on the card edges travels as you scroll
}, { passive: true });
// Chrome: the stat numbers count up from zero; words decode out of random characters
function statFx() {
  const CH = '#%&$@01ABCDEFX<>/';
  $$('.sb b').forEach((b, i) => {
    if (b._fx) return; b._fx = true;
    const goal = b.textContent, m = goal.match(/^(\d+)(.*)$/), t0 = performance.now() + i * 120;
    let last = null;
    (function f(now) {
      if (last !== null && b.textContent !== last) return b._fx = false;   // the page updated it meanwhile: keep the new value
      const k = Math.min(1, Math.max(0, (now - t0) / 1100)), e = 1 - (1 - k) ** 3;
      last = b.textContent = k >= 1 ? goal : m ? Math.round(+m[1] * e) + m[2]
        : [...goal].map((c, j) => j < goal.length * e ? c : CH[Math.random() * CH.length | 0]).join('');
      if (k < 1) requestAnimationFrame(f); else b._fx = false;
    })(performance.now());
  });
}
addEventListener('hashchange', () => show(location.hash.slice(1)));
addEventListener('resize', moveInd);
document.fonts?.ready.then(moveInd);
show(location.hash.slice(1));

/* ---------- Short loading screen: fills in about a second, waits for the site data (at most 1.6 s), then opens by itself ---------- */
const enter = $('#enter');

/* ---------- Chrome loading screen: the ring fills as it loads, the status line decodes each step, the smoke column builds up ---------- */
const isChrome = () => document.documentElement.dataset.theme === 'chrome';
const CB_MSG = ['Initializing', 'Loading assets', 'Connecting to API', 'Syncing status', 'Ready'];
let cbMsgI = -1, cbScr = 0;
$('#cb-word').innerHTML = [...'SHADYWARE'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('');
function cbSet(p) {
  p = Math.max(0, p);   // the first frame's timestamp can be a hair before t0
  $('#cb-prog').style.strokeDashoffset = (603.2 * (1 - p)).toFixed(1);
  $('#cb-pct').textContent = String(Math.round(p * 100)).padStart(3, '0');
  const mi = p >= 1 ? 4 : Math.min(3, Math.floor(p * 4));
  if (mi !== cbMsgI) {   // the new step decodes out of random characters
    cbMsgI = mi; const el = $('#cb-msg'), txt = CB_MSG[mi], A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/%', t0 = performance.now(); cancelAnimationFrame(cbScr);
    (function scr(now) {
      const k = Math.min(1, (now - t0) / 320), n = Math.floor(k * txt.length);
      el.textContent = txt.slice(0, n) + [...txt.slice(n)].map(c => c === ' ' ? ' ' : A[Math.random() * A.length | 0]).join('');
      if (k < 1) cbScr = requestAnimationFrame(scr);
    })(t0);
  }
  silk.ignite(.25 + .75 * p);
}
(function clock() {   // local time in the corner of the loading screen
  if (enter.classList.contains('gone')) return;
  $('#cb-clock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  setTimeout(clock, 1000);
})();

/* ---------- Christmas loading screen: the title drops in letter by letter, a string of lights switches on bulb by bulb as it loads,
   the camera creeps toward the house, and a ring pulses on the door you fly through. Also replayed when someone switches to Christmas. ---------- */
const XB_MSG = ['Shovelling the path', 'Hanging the lights', 'Lighting the fireplace', 'Wrapping the scripts', 'Opening the front door'];
let xbMsgI = -1, doorStop = 0;
const xbBulbs = (() => {
  $('#xb-word').innerHTML = [...'SHADYWARE'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('');
  const n = innerWidth < 600 ? 12 : 18, per = n / 2, cols = ['#ff3b4e', '#ffc94d', '#3fe08a', '#4db8ff'];
  const now = new Date(), xd = new Date(now.getFullYear(), 11, 25); if (now > xd) xd.setFullYear(xd.getFullYear() + 1);
  const days = Math.ceil((xd - now) / 864e5); $('#xb-days').textContent = days; $('#xb-dword').textContent = days === 1 ? 'night' : 'nights';
  return Array.from({ length: n }, (_, i) => {   // bulbs hang along two swags of wire (the same curve as the SVG)
    const t = ((i % per) + .5) / per, b = document.createElement('div');
    b.className = 'xb-bulb';
    b.style.cssText = `left:${((i < per ? 0 : 1) + t) * 50}%;top:${(88 * t * (1 - t)).toFixed(1)}px;--c:${cols[i % 4]};--a:${(Math.atan(88 * (1 - 2 * t) / 410) * 57.3).toFixed(1)}deg;--dl:${(-i * .37 % 2.2).toFixed(2)}s;animation-delay:${(-i * .61).toFixed(2)}s`;
    b.append(document.createElement('i')); $('#xb-string').append(b); return b;
  });
})();
function xbSet(p) {
  p = Math.max(0, p);
  const lit = Math.floor(p * xbBulbs.length + 1e-3);
  xbBulbs.forEach((b, i) => b.classList.toggle('on', i < lit));
  $('#xb-pct').textContent = Math.round(p * 100);
  const mi = Math.min(4, Math.floor(p * 5));
  if (mi !== xbMsgI) {
    xbMsgI = mi; const m = $('#xb-msg'); m.classList.add('swap');
    setTimeout(() => { m.textContent = XB_MSG[mi] + '…'; m.classList.remove('swap'); }, 220);
  }
  xmx?.approach(p);
}
function trackDoor() {   // keeps the door ring on the house's door while the live street pans and pushes in
  const door = $('#xb-door'), root = document.documentElement;
  doorStop = 0;
  (function f() {
    if (root.dataset.theme !== 'christmas' || (doorStop && performance.now() > doorStop)) return;
    const p = xmx?.scene === 'street' && xmx.toScreen('mainhouse_door');
    if (p) { door.style.transform = `translate(${p[0]}px,${p[1]}px)`; door.classList.add('on'); }
    requestAnimationFrame(f);
  })();
}
async function xmasIntro() {
  const root = document.documentElement;
  xmIntro = true; xbMsgI = -1; xbSet(0); $('#xb-door').classList.remove('on');
  enter.classList.remove('gone'); scrollTo({ top: 0 });
  root.classList.remove('b3-on', 'b3-full'); b3?.then(b => b?.setActive(false));
  setTheme('christmas');
  setTimeout(() => xmIntro && root.classList.add('xm-intro'), 900);   // the page hides once the street poster has faded in over it
  trackDoor();
  const x = await xmas(), stale = () => !xmIntro || root.dataset.theme !== 'christmas';
  if (stale()) return;
  if (!x) { xmIntro = false; root.classList.remove('xm-intro'); enter.classList.add('gone'); return; }
  x.setActive(true);
  let ready = false;
  x.load('street').then(() => { if (stale()) return; root.classList.add('xm-on', 'xm-street'); snow.toggle(false); x.show('street', 600); })
    .catch(() => {}).finally(() => ready = true);
  const into = XTAB[tabNow()] || 'living'; x.load(into).catch(() => {});
  await new Promise(res => { const t0 = performance.now();
    (function tick(now) {
      const t = now - t0, p = Math.min(ready || t > 5000 ? 1 : .92, t / 3000); xbSet(p);
      if (stale()) return res();
      if (p < 1) requestAnimationFrame(tick); else setTimeout(res, 350);
    })(t0); });
  if (stale()) return;
  document.body.classList.remove('entered');   // replays the page's entrance after the walk in
  enter.classList.add('gone'); doorStop = performance.now() + 1500;
  if (x.scene === 'street' && into !== 'forest') await x.enterHouse(into); else await x.show(into, 900);
  if (stale()) return;
  xmIntro = false; root.classList.remove('xm-street', 'xm-intro');
  requestAnimationFrame(() => { document.body.classList.add('entered'); moveInd(); });
  xmasPreload();
}
// Christmas: the loading screen is the snowy street; when it ends you fly in through the house's front door.
const xmBoot = document.documentElement.dataset.theme === 'christmas' ? xmas().then(x => x && x.load('street').then(() => {
  if (entered) return;
  document.documentElement.classList.add('xm-on', 'xm-street'); snow.toggle(false); x.show('street', 500); x.load('living');
})).catch(() => {}) : null;
let streetReady = !xmBoot; xmBoot?.then(() => streetReady = true);
const go = () => {
  if (entered) return;
  entered = true; enter.classList.add('gone'); document.body.classList.add('entered'); setTimeout(enterDone, 1100);
  silk.ignite(1); if (isChrome()) { silk.kick(); setTimeout(statFx, 500); }
  if (document.documentElement.dataset.theme !== 'christmas') return;
  doorStop = performance.now() + 1500;
  xmas().then(async x => {
    if (!x) return;
    const into = XTAB[tabNow()] || 'living';
    if (x.scene === 'street' && into !== 'forest') { await x.enterHouse(into); document.documentElement.classList.remove('xm-street'); }
    else await xmasScene();
    xmasPreload();
  });
};
enter.onclick = go;   // a click skips it
(() => {
  const fill = $('#boot-fill'), pct = $('#boot-pct'), msg = $('#boot-msg'), t0 = performance.now(), dur = xmBoot ? 3000 : isChrome() ? 2400 : worlds.is() ? 2800 : 900;
  if (isChrome()) silk.ignite(.25);
  if (xmBoot) trackDoor();
  (function tick(now) {
    const t = now - t0, ready = (site || t > 1600) && (streetReady || t > 3500), p = Math.min(ready ? 1 : 0.92, t / dur);
    fill.style.scale = p + ' 1';
    pct.textContent = Math.round(p * 100) + '%';
    msg.textContent = p < 0.5 ? 'Loading' : p < 1 ? 'Connecting' : 'Ready';
    if (xmBoot) xbSet(p);
    if (isChrome()) cbSet(p);
    worlds.boot(p);
    if (p < 1) requestAnimationFrame(tick); else setTimeout(go, xmBoot ? 350 : isChrome() || worlds.is() ? 420 : 180);
  })(t0);
})();

/* ---------- Ocean: every click sends a ripple out across the water ---------- */
document.addEventListener('pointerdown', e => {
  if (document.documentElement.dataset.theme !== 'ocean') return;
  const r = document.createElement('i'); r.className = 'wripple'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
  document.body.append(r); setTimeout(() => r.remove(), 1100);
}, { passive: true });

/* ---------- Christmas: every click throws a few gold stars; the feature cards tilt toward the pointer ---------- */
document.addEventListener('pointerdown', e => {
  if (document.documentElement.dataset.theme !== 'christmas') return;
  const b = document.createElement('div'); b.className = 'xm-burst'; b.style.left = e.clientX + 'px'; b.style.top = e.clientY + 'px';
  b.innerHTML = Array.from({ length: 7 }, (_, i) => `<i style="--a:${(i * 51.4 + Math.random() * 20).toFixed(0)}deg"></i>`).join('');
  document.body.append(b); setTimeout(() => b.remove(), 750);
}, { passive: true });
if (!touch) $$('.feat').forEach(f => {
  f.addEventListener('pointermove', e => {
    if (document.documentElement.dataset.theme !== 'christmas') return;
    const r = f.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    f.style.transform = `perspective(700px) rotateY(${(x * 14).toFixed(2)}deg) rotateX(${(-y * 12).toFixed(2)}deg)`;
  });
  f.addEventListener('pointerleave', () => f.style.transform = '');
});

/* ---------- Chrome: each glass panel's spotlight and edge light follow the cursor ---------- */
if (!touch) {
  let pend = false;
  addEventListener('pointermove', () => {
    if (pend || !isChrome()) return; pend = true;
    requestAnimationFrame(() => {
      pend = false;
      for (const el of $$('.panel')) {
        const r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > innerHeight + 200) continue;
        el.style.setProperty('--px', (ptr.x - r.left).toFixed(0) + 'px'); el.style.setProperty('--py', (ptr.y - r.top).toFixed(0) + 'px');
      }
    });
  }, { passive: true });
  $$('.feat').forEach(f => {   // cards tilt toward the pointer (Chrome; Christmas has its own)
    f.addEventListener('pointermove', e => {
      if (!isChrome()) return;
      const r = f.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      f.style.transform = `perspective(800px) rotateY(${(x * 10).toFixed(2)}deg) rotateX(${(-y * 8).toFixed(2)}deg) translate3d(0,-5px,8px)`;
    });
    f.addEventListener('pointerleave', () => f.style.transform = '');
  });
}

/* ---------- Scroll reveal ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
$$('.rv').forEach(el => io.observe(el));
// the coin's milled edge: thin hexagons stacked between its two faces
$('.coin-body').insertAdjacentHTML('afterbegin', Array.from({ length: 9 }, (_, i) => `<i class="coin-e" style="--z:${(i * 1.5 - 6).toFixed(1)}px"></i>`).join(''));

/* ---------- Motion: 3D logo tilt, magnetic buttons, ripple ---------- */
if (!touch) {
  const mark = $('#mark'), hero = $('.hero');
  let tx = 0, ty = 0;
  (function tilt() {
    tx += ((ptr.x / innerWidth - 0.5) - tx) * 0.06; ty += ((ptr.y / innerHeight - 0.5) - ty) * 0.06;
    mark.style.transform = `perspective(1100px) rotateY(${tx * 16}deg) rotateX(${-ty * 12}deg)`;
    hero.style.setProperty('--mx', tx.toFixed(3)); hero.style.setProperty('--my', ty.toFixed(3));   // Chrome: hero layers drift at different depths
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
  if (!site.games.length) { $('#game-grid').innerHTML = emptyState('Scripts are on the way', 'Our scripts will show up here soon.'); return; }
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
  renderHome(); renderGames(); renderStatus();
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
