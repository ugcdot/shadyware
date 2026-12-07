/* World themes. Each colour theme is its own place, rendered in Blender (shadyware-src/worlds) and brought to life here:
   the picture drifts and follows the cursor, its lights glow and flicker, a particle layer moves over it (rain, embers,
   coins, fireflies, fireworks, crystals, snow, petals, dust, leaves), clicks throw that world's own burst, and the loading
   screen flies you into the world. Loaded before app.js, which calls set(), boot() and play(). Styles: worlds.css. */
const worlds = (() => {
  // hot: [x %, y %, size % of width, colour, animation, seconds] glows laid over the picture's own lights
  const W = {
    crimson: { name: 'Neon District', fx: 'rain', icon: 'bolt',
      msg: ['Powering the neon', 'Hacking the grid', 'Syncing the city', 'Lighting the signs', 'Welcome to the district'],
      hot: [[51, 22, 16, '#ff2a44', 'wpulse', 5], [14, 36, 14, '#ff6f9c', 'wflick', 7], [27, 34, 9, '#ffc58a', 'wflick', 5.3], [51, 50, 6, '#ff3d6e', 'wpulse', 2.4]], wind: 1 },
    ember: { name: 'The Forge', fx: 'embers', icon: 'flame',
      msg: ['Stoking the forge', 'Melting the ore', 'Pouring the lava', 'Tempering the steel', 'Rising from the ash'],
      hot: [[50, 21, 12, '#ff7a1a', 'wpulse', 3.2], [62, 92, 22, '#ff5a10', 'wpulse', 4.6], [54, 50, 18, '#ff4a0a', 'wpulse', 6]], wind: 1 },
    gold: { name: 'Treasure Vault', fx: 'gold', icon: 'coin',
      msg: ['Opening the vault', 'Counting the coins', 'Polishing the idol', 'Lighting the torches', 'The treasure is yours'],
      hot: [[50, 46, 13, '#ffd27a', 'wpulse', 4], [31, 55, 3, '#ffb347', 'wcandle', 1.7], [69, 51, 3, '#ffb347', 'wcandle', 2.1], [30, 82, 10, '#ffb04a', 'wpulse', 5], [61, 76, 8, '#ffb04a', 'wpulse', 6]], wind: 1 },
    lime: { name: 'Toxic Swamp', fx: 'fireflies', icon: 'drop',
      msg: ['Brewing the toxin', 'Growing the spores', 'Waking the fireflies', 'Charging the glow', 'Into the swamp'],
      hot: [[50, 33, 20, '#b6ff3a', 'wpulse', 5.5], [33, 56, 10, '#9cff2a', 'wpulse', 4.2], [86, 60, 10, '#9cff2a', 'wpulse', 6.3], [50, 88, 24, '#a8ff30', 'wpulse', 7]], fog: 1, wind: 1 },
    royal: { name: 'The Royal Court', fx: 'royal', icon: 'crown',
      msg: ['Raising the banners', 'Lowering the bridge', 'Lighting the towers', 'Summoning the court', 'Long live the king'],
      hot: [[93, 44, 22, '#c9d8ff', 'wpulse', 8], [50, 52, 18, '#ffc977', 'wpulse', 5], [2, 61, 3, '#ffd59a', 'wcandle', 1.9], [17, 68, 2.5, '#ffd59a', 'wcandle', 2.3]], fog: 1, wind: 1 },
    violet: { name: 'Planet Violet', fx: 'stars', icon: 'crystal',
      msg: ['Charting the stars', 'Aligning the rings', 'Growing the crystals', 'Bending gravity', 'Landing on Violet'],
      hot: [[54, 64, 16, '#b45cff', 'wpulse', 4.5], [44, 32, 30, '#a35cff', 'wpulse', 9], [10, 72, 7, '#c27bff', 'wpulse', 3.3], [70, 69, 7, '#c27bff', 'wpulse', 5.1]], wind: 1 },
    ice: { name: 'Glacier Cave', fx: 'snow', icon: 'snow',
      msg: ['Freezing the core', 'Carving the cave', 'Growing the icicles', 'Calling the aurora', 'Stay frosty'],
      hot: [[52, 52, 34, '#6dffc4', 'wpulse', 6], [20, 75, 8, '#7ac7ff', 'wpulse', 4], [64, 70, 6, '#7ac7ff', 'wpulse', 5.2]], aurora: 1, wind: 1 },
    sakura: { name: 'Sakura Garden', fx: 'petals', icon: 'petal',
      msg: ['Planting the trees', 'Painting the sunset', 'Lighting the lanterns', 'Letting the petals fall', 'Welcome to the garden'],
      hot: [[23, 60, 6, '#ffbe6e', 'wcandle', 2.2], [91, 61, 6, '#ffbe6e', 'wcandle', 1.8], [5, 66, 3.5, '#ffbe6e', 'wcandle', 2.6], [57, 62, 5, '#ffb070', 'wcandle', 2]], wind: 1 },
    map: { name: 'Explorer’s Chart', fx: 'dust', icon: 'ship',
      msg: ['Unrolling the chart', 'Plotting the course', 'Raising the island', 'Setting sail', 'X marks the spot'],
      hot: [[80, 27, 7, '#ffb347', 'wcandle', 1.6], [80, 30, 60, '#ff9c3a', 'wcandle', 2.3], [52, 52, 26, '#3ff0e0', 'wpulse', 5], [83, 66, 5, '#ff3a2a', 'wpulse', 1.8]], wind: 1 },
    mint: { name: 'Mint Garden', fx: 'mint', icon: 'leaf',
      msg: ['Watering the mint', 'Mowing the path', 'Opening the gate', 'Waking the butterflies', 'Welcome to the garden'],
      hot: [[70, 6, 26, '#fff6d8', 'wpulse', 7], [70, 6, 7, '#ffffff', 'wpulse', 3.5]], wind: 1 },
  };
  const ICON = {
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    flame: '<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-1 1-3 0-9z"/>',
    coin: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/>',
    drop: '<path d="M12 2s7 8 7 13a7 7 0 0 1-14 0c0-5 7-13 7-13z"/>',
    crown: '<path d="M3 18h18l1-11-5 4-5-7-5 7-5-4z"/><path d="M4 21h16"/>',
    crystal: '<path d="M12 2 19 9 12 22 5 9z"/><path d="M5 9h14M9 9l3 13 3-13"/>',
    snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9.5 3.5l2.5 2 2.5-2M9.5 20.5l2.5-2 2.5 2"/>',
    petal: '<path d="M12 3c4 3 6 7 3 12-1 2-2 3-3 6-1-3-2-4-3-6-3-5-1-9 3-12z"/>',
    ship: '<path d="M3 15h18l-3 5H6zM12 3v12M12 4l6 8h-6M12 6l-5 6h5"/>',
    leaf: '<path d="M5 19C5 9 11 4 20 4c0 9-5 15-15 15z"/><path d="M5 19 14 10"/>',
  };
  const root = document.documentElement, bg = document.querySelector('.bg'), enter = document.getElementById('enter');
  const scene = document.createElement('div'); scene.className = 'wscene';
  scene.innerHTML = '<div class="wimg"></div><div class="whot"></div><div class="wfog"></div><div class="waur"></div>';
  bg.insertBefore(scene, document.getElementById('fx'));
  const cv = document.createElement('canvas'); cv.id = 'wfx'; bg.insertBefore(cv, bg.querySelector('.vignette'));
  enter.insertAdjacentHTML('afterbegin', `<div class="wb run" aria-hidden="true"><div class="wb-art"></div><div class="wb-shade"></div>
    <div class="wb-mid"><div class="wb-tag"><i></i><span id="wb-tag"></span><i></i></div>
      <div class="wb-word">${[...'SHADYWARE'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</div>
      <div class="wb-sub">Premium Roblox Scripts</div>
      <div class="wb-bar" id="wb-bar"><i></i><b><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" id="wb-icon"></svg></b></div>
      <div class="wb-line"><span id="wb-msg"></span><b id="wb-pct">0%</b></div></div></div>`);
  const $id = id => document.getElementById(id);
  let cur = null, msgI = -1;

  /* ---------- particle layer ---------- */
  const ctx = cv.getContext('2d'), R = Math.random;
  let w = 1, h = 1, parts = [], pops = [], ev = [], t = 0, raf = 0, nextEv = 0, px = 0, py = 0, gx = 0, gy = 0;
  const sprites = {};
  const glow = col => sprites[col] ||= (() => {   // soft round glow, drawn once per colour
    const s = document.createElement('canvas'); s.width = s.height = 64; const g = s.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, '#fff'); r.addColorStop(.18, col); r.addColorStop(.5, col + '55'); r.addColorStop(1, col + '00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return s;
  })();
  const dot = (x, y, s, col, a) => { ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.drawImage(glow(col), x - s, y - s, s * 2, s * 2); };
  const star4 = (x, y, s, col, a) => {   // a four-point twinkle
    ctx.globalAlpha = Math.max(0, a); ctx.strokeStyle = col; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x + s, y); ctx.moveTo(x, y - s); ctx.lineTo(x, y + s); ctx.stroke(); dot(x, y, s * .7, col, a);
  };
  const pick = a => a[R() * a.length | 0];
  // each world: n particles, make(any) for a new one, draw(p) moves and draws it, tick() for timed events, pop(x, y) for a click
  const FX = {
    rain: { n: 160, make: any => ({ x: R() * w * 1.2, y: any ? R() * h : -40, v: 15 + R() * 11, l: 12 + R() * 22, a: .12 + R() * .28 }),
      draw(p) { p.y += p.v; p.x -= p.v * .16; if (p.y > h + 40) Object.assign(p, this.make()); ctx.globalAlpha = p.a; ctx.strokeStyle = '#ffd0de'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.l * .16, p.y - p.l); ctx.stroke(); },
      tick() { if (t > nextEv) { nextEv = t + 3 + R() * 4; const d = R() < .5 ? 1 : -1;   // a flying car crosses the sky
        ev.push({ k: 'car', x: d > 0 ? -60 : w + 60, y: h * (.12 + R() * .25), v: d * (3 + R() * 3), c: d > 0 ? '#ff3048' : '#fff4e0' }); } },
      pop: (x, y) => [{ k: 'ring', x, y, r: 6, vr: 5, life: 1, dec: .04, c: '#ff3d6e' }, ...Array.from({ length: 12 }, (_, i) => ({ k: 'spark', x, y, vx: Math.cos(i * .52) * 5, vy: Math.sin(i * .52) * 5, g: 0, drag: .9, life: 1, dec: .035, s: 7, c: pick(['#ff3d6e', '#ffffff', '#ff8ab0']) }))] },
    embers: { n: 110, make: any => ({ x: R() * w, y: any ? R() * h : h + 10, vy: -(.5 + R() * 1.4), s: 2 + R() * 4, ph: R() * 6, a: .4 + R() * .6 }),
      draw(p) { p.y += p.vy; p.x += Math.sin(t * 1.6 + p.ph) * .5 + gx * .3; if (p.y < -20) Object.assign(p, this.make());
        dot(p.x, p.y, p.s * 2.2, '#ff7a1a', p.a * (.55 + .45 * Math.sin(t * 7 + p.ph)) * Math.min(1, p.y / (h * .25))); },
      pop: (x, y) => Array.from({ length: 22 }, () => ({ k: 'spark', x, y, vx: (R() - .5) * 7, vy: -2 - R() * 6, g: .16, drag: .985, life: 1, dec: .018 + R() * .012, s: 5 + R() * 4, c: pick(['#ff7a1a', '#ffb347', '#ff4a0a']) })) },
    gold: { n: 70, make: any => ({ x: R() * w, y: any ? R() * h : h + 10, vy: -(.1 + R() * .35), s: 1.5 + R() * 2.5, ph: R() * 6, a: .2 + R() * .45 }),
      draw(p) { p.y += p.vy; p.x += Math.sin(t * .5 + p.ph) * .25; if (p.y < -10) Object.assign(p, this.make()); dot(p.x, p.y, p.s * 2, '#ffd27a', p.a); },
      tick() { if (t > nextEv) { nextEv = t + .15 + R() * .5; ev.push({ k: 'glint', x: R() * w, y: h * (.62 + R() * .36), life: 1, s: 5 + R() * 9 }); } },   // coins catching the light
      pop: (x, y) => Array.from({ length: 11 }, () => ({ k: 'coin', x, y, vx: (R() - .5) * 8, vy: -4 - R() * 6, g: .32, drag: .99, life: 1, dec: .012, s: 6 + R() * 3, ph: R() * 6, vp: .2 + R() * .3 })) },
    fireflies: { n: 70, make: () => ({ x: R() * w, y: h * (.2 + R() * .75), a: R() * 6, v: .3 + R() * .7, s: 3 + R() * 4, ph: R() * 6, f: .8 + R() * 1.6, spore: R() < .35 }),
      draw(p) { if (p.spore) { p.y -= p.v * .6; p.x += Math.sin(t + p.ph) * .3; if (p.y < -10) { p.y = h + 10; p.x = R() * w; } dot(p.x, p.y, 3, '#d9ff8a', .35); return; }
        p.a += (R() - .5) * .25; p.x += Math.cos(p.a) * p.v; p.y += Math.sin(p.a) * p.v * .6;
        if (p.x < -20) p.x = w + 20; if (p.x > w + 20) p.x = -20; if (p.y < h * .1 || p.y > h + 10) p.a += Math.PI;
        dot(p.x, p.y, p.s * 2.4, '#c6ff3a', Math.max(0, Math.sin(t * p.f + p.ph)) ** 2); },
      pop: (x, y) => [{ k: 'ring', x, y, r: 4, vr: 3.5, life: 1, dec: .03, c: '#b6ff3a' }, ...Array.from({ length: 14 }, () => ({ k: 'spark', x, y, vx: (R() - .5) * 6, vy: -3 - R() * 4, g: .22, drag: .99, life: 1, dec: .022, s: 5, c: '#b6ff3a' }))] },
    royal: { n: 130, make: () => ({ x: R() * w, y: R() * h * .55, s: .5 + R() * 1.3, ph: R() * 6, f: .5 + R() * 2 }),
      draw(p) { ctx.globalAlpha = .25 + .7 * Math.abs(Math.sin(t * p.f + p.ph)); ctx.fillStyle = '#e8eeff'; ctx.fillRect(p.x - p.s / 2 - gx * 6, p.y - p.s / 2 - gy * 4, p.s, p.s); },
      tick() { if (t > nextEv) { nextEv = t + 2.2 + R() * 3.5;   // a firework goes up over the castle
        ev.push({ k: 'rocket', x: w * (.3 + R() * .4), y: h * .66, ty: h * (.1 + R() * .2), c: pick(['#ffd36b', '#8fb0ff', '#ffffff', '#c9a0ff', '#ff8fb5']) }); } },
      pop: (x, y) => burst(x, y, pick(['#ffd36b', '#8fb0ff', '#ffffff']), 36, 4) },
    stars: { n: 110, make: () => ({ x: R() * w, y: R() * h * .85, s: 2 + R() * 4, ph: R() * 6, f: .4 + R() * 1.4, c: pick(['#e2b6ff', '#ffb6f2', '#ffffff']) }),
      draw(p) { const a = Math.sin(t * p.f + p.ph); if (a > 0) star4(p.x - gx * 8, p.y - gy * 5, p.s * a, p.c, a * .8); },
      tick() { if (t > nextEv) { nextEv = t + 2.5 + R() * 4; ev.push({ k: 'shoot', x: w * (.3 + R() * .8), y: -10, v: 10 + R() * 6, life: 1 }); } },
      pop: (x, y) => Array.from({ length: 12 }, (_, i) => ({ k: 'shard', x, y, vx: Math.cos(i * .52) * (3 + R() * 3), vy: Math.sin(i * .52) * (3 + R() * 3), g: 0, drag: .93, life: 1, dec: .025, s: 7 + R() * 6, rot: R() * 6, vr: (R() - .5) * .3, c: pick(['#c27bff', '#ff8ff0', '#9fd8ff']) })) },
    snow: { n: 170, make: any => { const r = .6 + R() * 2.4; return { x: R() * w, y: any ? R() * h : -10, r, v: .3 + r * .5, ph: R() * 6, a: .45 + R() * .5 }; },
      draw(p) { p.y += p.v; p.x += Math.sin(t * .8 + p.ph) * .5 + gx * .4; if (p.y > h + 10) Object.assign(p, this.make());
        ctx.globalAlpha = p.a; ctx.fillStyle = '#eef8ff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); },
      pop: (x, y) => [{ k: 'ring', x, y, r: 5, vr: 4, life: 1, dec: .035, c: '#bfeaff' }, ...Array.from({ length: 10 }, (_, i) => ({ k: 'flake', x, y, vx: Math.cos(i * .63) * 4, vy: Math.sin(i * .63) * 4, g: .03, drag: .94, life: 1, dec: .02, s: 5 + R() * 3, rot: R() * 6, vr: .05 }))] },
    petals: { n: 64, make: any => ({ x: any ? R() * w : w * (.2 + R() * 1.1), y: any ? R() * h : -20, vx: -(.6 + R() * 1.2), vy: .6 + R() * 1.1, s: 5 + R() * 6, rot: R() * 6, vr: (R() - .5) * .06, fl: R() * 6, vf: .03 + R() * .05, c: pick(['#ffb7cf', '#ff8fb5', '#ffd9e6']) }),
      draw(p) { p.x += p.vx + Math.sin(t * .4) * .8; p.y += p.vy; p.rot += p.vr; p.fl += p.vf; if (p.y > h + 20 || p.x < -30) Object.assign(p, this.make()); petal(p, .85); },
      pop: (x, y) => Array.from({ length: 16 }, () => ({ k: 'petal', x, y, vx: (R() - .5) * 8, vy: -2 - R() * 5, g: .06, drag: .97, life: 1, dec: .011, s: 5 + R() * 5, rot: R() * 6, vr: (R() - .5) * .2, fl: R() * 6, vf: .1, c: pick(['#ffb7cf', '#ff8fb5', '#ffd9e6']) })) },
    dust: { n: 80, make: () => ({ x: R() * w, y: R() * h, a: R() * 6, v: .1 + R() * .25, s: 1 + R() * 2.2, ph: R() * 6, o: .15 + R() * .45 }),
      draw(p) { p.a += (R() - .5) * .1; p.x += Math.cos(p.a) * p.v; p.y += Math.sin(p.a) * p.v - .05; if (p.x < -10 || p.x > w + 10 || p.y < -10 || p.y > h + 10) Object.assign(p, this.make());
        dot(p.x, p.y, p.s * 2.2, '#ffcf8a', p.o * (.6 + .4 * Math.sin(t * 2 + p.ph))); },
      pop: (x, y) => [{ k: 'ring', x, y, r: 6, vr: 3, life: 1, dec: .03, c: '#e0b25a' }, ...Array.from({ length: 12 }, (_, i) => ({ k: 'spark', x, y, vx: Math.cos(i * .52) * 3.5, vy: Math.sin(i * .52) * 3.5, g: 0, drag: .92, life: 1, dec: .03, s: 6, c: i % 2 ? '#ffd27a' : '#3ff0e0' }))] },
    mint: { n: 90, make(any) { return R() < .35   // a third are mint leaves drifting down, the rest pollen floating in the sunlight
        ? { lf: 1, x: any ? R() * w : w * (-.1 + R() * 1.2), y: any ? R() * h : -20, vx: .3 + R() * .8, vy: .5 + R() * .8, s: 7 + R() * 6, rot: R() * 6, vr: (R() - .5) * .05, fl: R() * 6, vf: .03 + R() * .04, c: pick(['#5fd98a', '#3ebf6e', '#8ff0b0']) }
        : { x: R() * w, y: any ? R() * h : h + 10, vy: -(.08 + R() * .3), s: 1 + R() * 2.2, ph: R() * 6, a: .25 + R() * .5 }; },
      draw(p) { if (p.lf) { p.x += p.vx + Math.sin(t * .6 + p.fl) * .7; p.y += p.vy; p.rot += p.vr; p.fl += p.vf; if (p.y > h + 20 || p.x > w + 30) Object.assign(p, this.make()); return leaf(p, .9); }
        p.y += p.vy; p.x += Math.sin(t * .7 + p.ph) * .3 + gx * .2; if (p.y < -10) Object.assign(p, this.make()); dot(p.x, p.y, p.s * 2.2, '#fff0b8', p.a * (.6 + .4 * Math.sin(t * 2.4 + p.ph))); },
      tick() { if (t > nextEv) { nextEv = t + .25 + R() * .6;   // dew catching the sun on the lawn, and now and then a butterfly
        ev.push({ k: 'glint', x: R() * w, y: h * (.55 + R() * .42), life: 1, s: 4 + R() * 6, c: '#e8fff6' });
        if (R() < .12 && ev.filter(e => e.k === 'fly').length < 2) { const d = R() < .5 ? 1 : -1; ev.push({ k: 'fly', x: d > 0 ? -30 : w + 30, y: h * (.35 + R() * .4), v: d * (1.2 + R()), ph: R() * 6, c: pick(['#f4fff9', '#ffe98a', '#9ff5d0']) }); } } },
      pop: (x, y) => [{ k: 'ring', x, y, r: 5, vr: 3.5, life: 1, dec: .035, c: '#bfffe6' }, ...Array.from({ length: 9 }, () => ({ k: 'leaf', x, y, vx: (R() - .5) * 7, vy: -2 - R() * 5, g: .08, drag: .97, life: 1, dec: .012, s: 6 + R() * 5, rot: R() * 6, vr: (R() - .5) * .25, fl: R() * 6, vf: .12, c: pick(['#5fd98a', '#3ebf6e', '#8ff0b0']) })),
        ...Array.from({ length: 8 }, (_, i) => ({ k: 'spark', x, y, vx: Math.cos(i * .785) * 3.5, vy: Math.sin(i * .785) * 3.5, g: .05, drag: .93, life: 1, dec: .03, s: 5, c: '#dffff2' }))] },
  };
  function leaf(p, a) {   // a mint leaf, solid (not glowing), turning over as it falls
    ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, .3 + .7 * Math.abs(Math.cos(p.fl))); ctx.globalAlpha = a;
    ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(-p.s, 0); ctx.quadraticCurveTo(-p.s * .1, -p.s * .75, p.s, 0); ctx.quadraticCurveTo(-p.s * .1, p.s * .75, -p.s, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(230,255,240,.55)'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(-p.s, 0); ctx.lineTo(p.s * .85, 0); ctx.stroke(); ctx.restore(); }
  function burst(x, y, c, n, sp) { return Array.from({ length: n }, () => { const a = R() * 6.283, v = sp * (.4 + R() * .6); return { k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .045, drag: .975, life: 1, dec: .011 + R() * .008, s: 5, c: R() < .2 ? '#ffffff' : c }; }); }
  function petal(p, a) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, .35 + .65 * Math.abs(Math.cos(p.fl))); ctx.globalAlpha = a; ctx.fillStyle = p.c;
    ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * .55, 0, 0, 7); ctx.fill(); ctx.restore(); }
  function drawPop(q) {   // click bursts and timed events
    const a = q.life;
    if (q.k === 'spark') dot(q.x, q.y, q.s * (.5 + a * .5), q.c, a);
    else if (q.k === 'ring') { ctx.globalAlpha = a; ctx.strokeStyle = q.c; ctx.lineWidth = 2 * a + .5; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 7); ctx.stroke(); }
    else if (q.k === 'coin') { const c = Math.cos(q.ph += q.vp); ctx.globalAlpha = Math.min(1, a * 2); ctx.fillStyle = c > 0 ? '#ffd257' : '#c98a1c';
      ctx.beginPath(); ctx.ellipse(q.x, q.y, q.s * Math.abs(c) + .6, q.s, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff3c0'; ctx.lineWidth = .8; ctx.stroke(); }
    else if (q.k === 'shard') { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot += q.vr); ctx.globalAlpha = a; ctx.fillStyle = q.c;
      ctx.beginPath(); ctx.moveTo(0, -q.s); ctx.lineTo(q.s * .35, 0); ctx.lineTo(0, q.s * .6); ctx.lineTo(-q.s * .35, 0); ctx.fill(); ctx.restore(); dot(q.x, q.y, q.s, q.c, a * .5); }
    else if (q.k === 'flake') { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot += q.vr); ctx.globalAlpha = a; ctx.strokeStyle = '#eef8ff'; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let i = 0; i < 3; i++) { const c = Math.cos(i * 1.047) * q.s, s = Math.sin(i * 1.047) * q.s; ctx.moveTo(-c, -s); ctx.lineTo(c, s); } ctx.stroke(); ctx.restore(); }
    else if (q.k === 'petal') { q.rot += q.vr; q.fl += q.vf; petal(q, a); }
    else if (q.k === 'leaf') { q.rot += q.vr; q.fl += q.vf; leaf(q, a); }
    else if (q.k === 'glint') { star4(q.x, q.y, q.s * Math.sin(Math.PI * (1 - a)), q.c || '#fff3c4', Math.sin(Math.PI * (1 - a))); }
  }
  /* ---------- wind: bends the plants in the picture (worlds with wind: 1). The wind map, <name>_wind.webp, comes from
     shadyware-src/worlds/windmask.py: R = sway (tree crowns, bushes, vines), G = flutter (grass, flowers), B = bob (big front leaves). ---------- */
  const wind = (() => {
    const c = document.createElement('canvas'); c.className = 'wgl'; scene.querySelector('.wimg').append(c);
    const gl = c.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl) return null;
    const VS = 'attribute vec2 p; varying vec2 uv; void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
    const FS = `precision mediump float; uniform sampler2D img, wmap; uniform float t; varying vec2 uv;
      float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }   // Hoskins hash (sin hashes break on some GPUs)
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main() {
        vec3 m = texture2D(wmap, uv).rgb;
        float g = n(vec2(uv.x * 1.6 - t * .45, uv.y * 1.3 + t * .05)) * (.7 + .6 * n(vec2(t * .12, 3.)));   // gusts rolling in from the left
        vec2 sw = vec2(g * 1.1 + .3 * sin(t * 1.3 + uv.y * 5. + uv.x * 3.), .22 * sin(t * 1.1 + uv.x * 6.))
                + (vec2(n(uv * vec2(14., 10.) + t * vec2(1.1, .5)), n(uv * vec2(10., 14.) - t * vec2(.6, 1.))) - .5) * .7;   // crowns lean and rustle
        float ph = uv.x * 16. + uv.y * 9. - t * 2.6 + n(uv * vec2(5., 12.) + vec2(t * .5, 0.)) * 3.;
        vec2 fl = vec2(sin(ph) * .6 + g * .9, .15 * cos(ph));                                                 // ripples running through the grass
        vec2 bb = vec2(sin(t * .8 + uv.x * 3.) * .7 + g * .6, cos(t * 1.15 + uv.x * 2.4) * .5);               // the big leaves bob
        gl_FragColor = texture2D(img, uv - (m.r * sw * .0055 + m.g * fl * .0028 + m.b * bb * .005));
      }`;
    const pr = gl.createProgram();
    for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(pr, o); }
    gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(gl.getUniformLocation(pr, 'img'), 0); gl.uniform1i(gl.getUniformLocation(pr, 'wmap'), 1);
    const uT = gl.getUniformLocation(pr, 't'), tex = [gl.createTexture(), gl.createTexture()];
    let on = null, ready = false;
    const fit = () => { const W = Math.min(1600, Math.round(c.parentNode.offsetWidth * Math.min(devicePixelRatio || 1, 2))); c.width = W; c.height = Math.round(W * 9 / 16); gl.viewport(0, 0, c.width, c.height); };
    return {
      set(name) {   // the world's picture and wind map, or null to turn it off
        on = name; ready = false; c.classList.remove('on'); if (!name) return;
        let got = 0;
        [`/worlds/${name}.webp`, `/worlds/${name}_wind.webp`].forEach((src, i) => { const im = new Image(); im.onload = () => {
          if (on !== name) return;
          gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, i ? gl.NONE : gl.BROWSER_DEFAULT_WEBGL);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
          if (++got === 2) { ready = true; fit(); }
        }; im.src = src; });
      },
      fit() { if (on) fit(); },
      draw() { if (!ready) return; gl.uniform1f(uT, performance.now() / 1000 % 3600); gl.drawArrays(gl.TRIANGLES, 0, 3); c.classList.add('on'); },
    };
  })();
  function frame() {
    raf = requestAnimationFrame(frame);
    if (document.hidden) return;
    wind?.draw();
    t += 1 / 60;
    gx += (px - gx) * .04; gy += (py - gy) * .04;
    scene.style.setProperty('--wx', gx.toFixed(3)); scene.style.setProperty('--wy', gy.toFixed(3));
    const f = FX[W[cur].fx];
    ctx.clearRect(0, 0, w, h); ctx.globalCompositeOperation = 'lighter';
    for (const p of parts) f.draw(p);
    f.tick?.();
    for (let i = ev.length - 1; i >= 0; i--) {   // timed events: cars, rockets, shooting stars, glints
      const e = ev[i];
      if (e.k === 'car') { e.x += e.v; for (let k = 0; k < 14; k++) dot(e.x - e.v * k * 3, e.y + Math.sin(t * 2) * 2, 5 - k * .3, e.c, (1 - k / 14) * .8); if (e.x < -80 || e.x > w + 80) ev.splice(i, 1); }
      else if (e.k === 'rocket') { e.y -= 6; dot(e.x, e.y, 4, '#fff1c8', 1); dot(e.x, e.y + 10, 3, e.c, .5); if (e.y <= e.ty) { pops.push(...burst(e.x, e.y, e.c, 80, 5)); ev.splice(i, 1); } }
      else if (e.k === 'shoot') { e.x -= e.v * .8; e.y += e.v * .5; e.life -= .012; const g = ctx.createLinearGradient(e.x, e.y, e.x + 150, e.y - 94);
        g.addColorStop(0, 'rgba(255,235,255,.95)'); g.addColorStop(1, 'rgba(255,200,255,0)'); ctx.globalAlpha = Math.max(e.life, 0); ctx.strokeStyle = g; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + 150, e.y - 94); ctx.stroke(); if (e.life <= 0 || e.y > h) ev.splice(i, 1); }
      else if (e.k === 'fly') { e.x += e.v; e.y += Math.sin(t * 2 + e.ph) * 1.1; const f = Math.abs(Math.sin(t * 13 + e.ph)) * .85 + .15;   // a butterfly flapping across
        ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.translate(e.x, e.y); ctx.scale(e.v > 0 ? 1 : -1, 1); ctx.globalAlpha = .9; ctx.fillStyle = e.c;
        for (const sy of [-1, 1]) { ctx.beginPath(); ctx.ellipse(-1, sy * 5 * f, 6, 5 * f, sy * .5, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(3, sy * 3.5 * f, 3.5, 3 * f, -sy * .4, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#20402e'; ctx.fillRect(-4, -.8, 9, 1.6); ctx.restore(); dot(e.x, e.y, 10, e.c, .25); if (e.x < -60 || e.x > w + 60) ev.splice(i, 1); }
      else if (e.k === 'glint') { e.life -= .03; drawPop(e); if (e.life <= 0) ev.splice(i, 1); }
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      const q = pops[i];
      if (q.k === 'ring') q.r += q.vr; else { q.vx *= q.drag; q.vy = q.vy * q.drag + q.g; q.x += q.vx; q.y += q.vy; }
      q.life -= q.dec; if (q.life <= 0) { pops.splice(i, 1); continue; }
      drawPop(q);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  function size() {
    const d = Math.min(devicePixelRatio || 1, 1.5); w = innerWidth; h = innerHeight;
    cv.width = w * d; cv.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    if (cur) { const f = FX[W[cur].fx], n = w < 760 ? Math.round(f.n * .55) : f.n; parts = Array.from({ length: n }, () => f.make(true)); }
  }
  addEventListener('resize', () => { size(); wind?.fit(); });
  addEventListener('pointermove', e => { px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5; }, { passive: true });
  addEventListener('pointerdown', e => { if (cur && !e.target.closest?.('#enter')) pops.push(...FX[W[cur].fx].pop(e.clientX, e.clientY)); }, { passive: true });

  return {
    is: (t = root.dataset.theme) => t in W,
    set(t) {   // called by setTheme(): shows this world (or none)
      const on = t in W; root.classList.toggle('w-on', on);
      if (!on) { cur = null; wind?.set(null); cancelAnimationFrame(raf); raf = 0; ctx.clearRect(0, 0, w, h); return; }
      if (t === cur) return;
      cur = t; const d = W[t]; msgI = -1; pops = []; ev = []; nextEv = 0; wind?.set(d.wind ? t : null);
      root.style.setProperty('--wimg', `url(/worlds/${t}.webp)`);
      scene.querySelector('.whot').innerHTML = d.hot.map(([x, y, s, c, an, dur], i) => `<i style="--x:${x}%;--y:${y}%;--s:${s}%;--c:${c};--an:${an};--d:${dur}s;--dl:${(-i * 1.3).toFixed(1)}s"></i>`).join('');
      scene.classList.toggle('fog', !!d.fog); scene.classList.toggle('aur', !!d.aurora);
      $id('wb-tag').textContent = d.name; $id('wb-icon').innerHTML = ICON[d.icon]; $id('wb-msg').textContent = d.msg[0];
      size(); if (!raf) frame();
    },
    boot(p) {   // loading progress 0..1
      if (!cur) return;
      p = Math.max(0, Math.min(1, p));
      $id('wb-bar').style.setProperty('--p', p.toFixed(3)); $id('wb-pct').textContent = Math.round(p * 100) + '%';
      const mi = Math.min(4, Math.floor(p * 5));
      if (mi !== msgI) { msgI = mi; const m = $id('wb-msg'); m.classList.add('swap'); setTimeout(() => { m.textContent = W[cur].msg[mi] + (mi < 4 ? '…' : ''); m.classList.remove('swap'); }, 180); }
    },
    play(ms) {   // runs the loading screen from 0 to 100 % (used when someone switches to a world)
      const wb = enter.querySelector('.wb'); wb.classList.remove('run'); void wb.offsetWidth; wb.classList.add('run');   // restarts its entrance animations
      return new Promise(res => { const t0 = performance.now(); (function f(now) { const p = Math.min(1, (now - t0) / ms); worlds.boot(p); if (p < 1) requestAnimationFrame(f); else setTimeout(res, 380); })(t0); });
    },
  };
})();
