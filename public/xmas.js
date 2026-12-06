// Christmas backgrounds: four scenes rendered in Blender (street, living room, workshop, forest), each split into
// light layers that are added back together live here, so the tree lights chase, the fire and lanterns flicker,
// snow falls and the northern lights move. One WebGL2 canvas; a scene change cross-fades two draws.
// Files: /xmas/<hd|sd>/<scene>_<group>.webp (linear light / H, gamma 2.2), <scene>_mask.webp, /xmas/<scene>.json.

const SCENES = {
  street:   { focus: [.5, .56], expo: 1.25, snow: 2, snowAmt: 1, stars: 0, aurora: 0 },
  living:   { focus: [.6, .52], expo: 1.0, snow: 1, snowAmt: .8, stars: 0, aurora: 0 },
  workshop: { focus: [.5, .55], expo: 1.1, snow: 1, snowAmt: .8, stars: 0, aurora: 0, flame: .3 },
  forest:   { focus: [.56, .6], expo: 1.2, snow: 2, snowAmt: .4, stars: 1, aurora: 1 },
};

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D L0, L1, L2, L3, L4, L5, MK;
uniform float W[6];
uniform vec2 RES, IMG, FOC, ZC, PAN;
uniform vec4 FBOX;
uniform float H, EXPO, T, OPA, ZOOM, SNOW, SNOWMODE, STARS, AURORA, FIRE, FLASH;
out vec4 o;

float h21(vec2 p){ vec3 q = fract(p.xyx * vec3(.1031, .103, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(p.xyx * vec3(.1031, .103, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * vn(p); p = p * 2.02 + 17.3; a *= .5; } return v; }
vec3 dec(vec4 c){ return pow(c.rgb, vec3(2.2)) * H; }

// AgX tone mapping (Blender's default view), minimal fit
vec3 agx(vec3 v){
  const mat3 m = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104);
  const mat3 mi = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116);
  v = m * max(v, vec3(1e-10));
  v = clamp(log2(v), -12.47393, 4.026069); v = (v + 12.47393) / 16.499;
  vec3 x2 = v * v, x4 = x2 * x2;
  v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + .4298 * x2 + .1191 * v - .00232;
  return clamp(mi * v, 0., 1.);
}

vec3 flames(vec2 uv, float m){
  if (m < .01 || FIRE <= 0.) return vec3(0);
  vec2 q = (uv - FBOX.xy) / (FBOX.zw - FBOX.xy);
  float y = 1. - q.y, x = q.x;                         // y: 0 at the hearth, 1 at the top of the opening
  float t = T * 1.;
  float n = fbm(vec2(x * 5., y * 2.2 - t * 2.4)), n2 = fbm(vec2(x * 11. + 3., y * 4.5 - t * 3.6));
  float tongues = .55 + .45 * sin(x * 19. + n * 6. - t * 1.3);
  float d = (n * 1.15 + n2 * .45) * (.75 + .35 * tongues) - y * 1.25 - .12 + .25 * (1. - smoothstep(.0, .55, abs(x - .5)));
  float f = smoothstep(0., .3, d), core = smoothstep(.2, .55, d), hot = smoothstep(.45, .8, d);
  vec3 c = vec3(1., .2, .03) * f * 2.2 + vec3(1., .55, .12) * core * 3.5 + vec3(1., .88, .6) * hot * 5.;
  for (int i = 0; i < 7; i++) {                      // sparks drifting up
    float fi = float(i), s = fract(t * (.22 + .05 * fi) + fi * .37);
    vec2 sp = vec2(.25 + .5 * h21(vec2(fi, floor(t * (.22 + .05 * fi) + fi * .37))) + .05 * sin(s * 9. + fi), s * .95);
    vec2 dd = (vec2(x, y) - sp) * vec2((FBOX.z - FBOX.x) * IMG.x, (FBOX.w - FBOX.y) * IMG.y);
    c += vec3(1., .5, .15) * 6. * smoothstep(2.2, 0., length(dd)) * (1. - s);
  }
  return c * m * FIRE;
}

vec3 aurora(vec2 uv){
  vec3 acc = vec3(0);
  float x = uv.x * IMG.x / IMG.y;
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    float c = .2 + .07 * fk + .05 * sin(x * 1.4 + T * .06 + fk * 1.7) + .07 * (fbm(vec2(x * .7 + T * .025, fk * 3.1)) - .5);
    float dy = uv.y - c;
    float curtain = dy < 0. ? exp(dy / (.09 + .03 * fk)) : exp(-dy / .012);
    float rays = fbm(vec2(x * 26. + fk * 7. + T * .15, T * .08 + fk));
    rays = pow(rays, 1.8) * 2.4;                                            // sharp vertical rays
    float env = smoothstep(.3, .72, fbm(vec2(x * .45 + T * .018 + fk * 3.7, fk * 5.)));   // ribbons fade in and out along their length
    vec3 col = mix(vec3(.08, 1., .42), vec3(.55, .2, 1.), smoothstep(.02, .14, -dy));
    acc += col * curtain * rays * env * (.7 - .2 * fk);
  }
  return acc * (.5 + .15 * sin(T * .3));
}

float stars(vec2 uv){
  vec2 g = uv * vec2(IMG.x / IMG.y, 1.) * 110.;
  vec2 i = floor(g), f = fract(g);
  float r = h21(i);
  if (r < .965) return 0.;
  vec2 c = .2 + .6 * h22(i);
  float tw = .55 + .45 * sin(T * (1. + 3. * r) + r * 40.);
  return smoothstep(.09, 0., length(f - c)) * tw * (r - .965) * 30.;
}

float snowLayer(vec2 p, float scale, float speed, float size, float seed){
  p *= scale;
  p.y -= T * speed * scale;
  p.x += sin(p.y * .35 + seed + T * .5) * .35 + T * .08 * scale;
  vec2 i = floor(p), f = fract(p);
  vec2 hh = h22(i + seed);
  if (hh.y < .35) return 0.;
  vec2 d = f - (.15 + .7 * hh);
  d.y *= .6;                                         // a little motion streak
  float r = size * (.45 + .55 * hh.x);
  return smoothstep(r, r * .25, length(d));
}

void main(){
  vec2 s = gl_FragCoord.xy / RES; s.y = 1. - s.y;
  float ra = RES.x / RES.y, ia = IMG.x / IMG.y;
  vec2 span = (ra > ia ? vec2(1., ia / ra) : vec2(ra / ia, 1.)) * .975;
  vec2 c = clamp(FOC, span * .5, 1. - span * .5);
  vec2 uv = c + (s - .5) * span + PAN * (1. - span) * .5;
  uv = ZC + (uv - ZC) / ZOOM;

  vec3 col = dec(texture(L0, uv)) * W[0] + dec(texture(L1, uv)) * W[1] + dec(texture(L2, uv)) * W[2]
           + dec(texture(L3, uv)) * W[3] + dec(texture(L4, uv)) * W[4] + dec(texture(L5, uv)) * W[5];
  vec3 mk = texture(MK, uv).rgb;
  col += flames(uv, mk.b);
  if (STARS > 0. && mk.r > .05) col += vec3(.8, .87, 1.) * stars(uv) * mk.r;
  if (AURORA > 0. && mk.r > .05) col += aurora(uv) * mk.r * AURORA;
  col = agx(col * EXPO);
  col = mix(col, col * col * (3. - 2. * col), .3);                     // a little punch: S-curve + saturation
  col = mix(vec3(dot(col, vec3(.2126, .7152, .0722))), col, 1.12);

  if (SNOW > 0.) {                                   // falling snow, in screen space so it keeps its size
    vec2 p = vec2(gl_FragCoord.x, RES.y - gl_FragCoord.y) / max(max(RES.x, RES.y) * .55, 420.);   // flakes sized to the long side
    float a = 0.;
    if (SNOWMODE > 1.5) {
      a += snowLayer(p, 5., .09, .095, 1.) * .8;
      a += snowLayer(p + 3.1, 9., .075, .11, 7.) * .7;
    }
    a += snowLayer(p + 1.7, 16., .06, .12, 13.) * .6;
    a += snowLayer(p + 5.3, 30., .045, .11, 29.) * .45;
    float where = SNOWMODE > 1.5 ? 1. : smoothstep(.3, .8, mk.g);
    col = mix(col, vec3(.96, .96, 1.), clamp(a * SNOW * where, 0., 1.));
  }
  vec2 vd = s - .5; col *= 1. - dot(vd, vd) * .55;     // soft vignette
  col = mix(col, vec3(1., .86, .66), FLASH);
  o = vec4(col, OPA);
}`;

const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeIn = t => t * t * t;

export function createXmas(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('no WebGL2');
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pl = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(pl); gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ['L0', 'L1', 'L2', 'L3', 'L4', 'L5', 'MK', 'W', 'RES', 'IMG', 'FOC', 'ZC', 'PAN', 'FBOX', 'H', 'EXPO', 'T', 'OPA', 'ZOOM', 'SNOW', 'SNOWMODE', 'STARS', 'AURORA', 'FIRE', 'FLASH']) U[n] = gl.getUniformLocation(prog, n);
  ['L0', 'L1', 'L2', 'L3', 'L4', 'L5', 'MK'].forEach((n, i) => gl.uniform1i(U[n], i));
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const black = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, black);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

  const dir = '/xmas/' + (Math.max(screen.width, screen.height) * Math.min(devicePixelRatio || 1, 2) > 1700 ? 'hd' : 'sd') + '/';
  const lowGPU = matchMedia('(hover: none), (pointer: coarse)').matches;
  const size = () => {
    const k = Math.min(devicePixelRatio || 1, lowGPU ? 1 : 1.25), max = lowGPU ? 1400 : 2200;
    const sc = Math.min(k, max / Math.max(innerWidth, innerHeight));
    canvas.width = Math.round(innerWidth * sc); canvas.height = Math.round(innerHeight * sc);
  };
  addEventListener('resize', size); size();

  // Uploads happen one per frame so a scene never lands as one long hitch.
  const uploads = [];
  const tex = bmp => new Promise(res => uploads.push(() => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
    bmp.close?.(); res(t);
  }));
  const bitmap = url => fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.blob(); })
    .then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }));
  const fireBox = async url => {   // bounding box of the flame area (blue in the mask), from a small copy
    const b = await createImageBitmap(await (await fetch(url)).blob(), { resizeWidth: 192, resizeHeight: 108, colorSpaceConversion: 'none' });
    const c = new OffscreenCanvas(192, 108), x = c.getContext('2d'); x.drawImage(b, 0, 0);
    const d = x.getImageData(0, 0, 192, 108).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 120 && d[i] < 100) { const p = i / 4, px = p % 192, py = (p / 192) | 0; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
    return x1 < 0 ? [0, 0, 0, 0] : [x0 / 192, y0 / 108, (x1 + 1) / 192, (y1 + 1) / 108];
  };
  const cache = {};
  const load = name => cache[name] ||= (async () => {
    const r = await fetch(`/xmas/${name}.json`);
    if (!r.ok) throw new Error(`${name}.json ${r.status}`);
    const meta = await r.json();
    meta.size ||= [1920, 1080];
    const [layers, mask, fbox] = await Promise.all([
      Promise.all(meta.groups.map(g => bitmap(`${dir}${name}_${g}.webp`).then(tex))),
      bitmap(`${dir}${name}_mask.webp`).then(tex),
      fireBox(`${dir}${name}_mask.webp`),
    ]);
    return { name, meta, layers, mask, fbox, cfg: SCENES[name], t0: performance.now() };
  })().catch(e => { delete cache[name]; throw e; });   // a failed scene can be tried again later

  // Light programmes: the tree / string lights cycle twinkle -> chase -> steady glow; fire and lanterns flicker.
  const flick = (t, s) => .78 + .14 * Math.sin(t * 7.3 + s) * Math.sin(t * 3.1 + s * 2) + .08 * Math.sin(t * 17.7 + s * 5) + .06 * Math.sin(t * 1.3 + s);
  const weight = (g, i, n, t) => {
    if (g === 'base') return 1;
    if (g === 'fire') return flick(t, 0) * 1.05;
    if (g === 'lantern') return .86 + .1 * Math.sin(t * 5.1) * Math.sin(t * 2.3 + 1) + .04 * Math.sin(t * 13.7);
    const k = 'ABC'.indexOf(g), m = Math.max(1, n);
    const cyc = t / 9, mode = Math.floor(cyc) % 3, f = Math.min(1, (cyc % 1) / .15), prev = (mode + 2) % 3;
    const prog = md => md === 0 ? .55 + .45 * Math.sin(t * 1.7 + k * 2.1)
      : md === 1 ? .2 + .95 * Math.pow(Math.max(0, Math.cos((t * 1.6 - k / m) * Math.PI * 2)), 3)
      : .9 + .1 * Math.sin(t * .9 + k);
    return lerp(prog(prev), prog(mode), ease(f));
  };

  let cur = null, prev = null, fade = 1, fadeMs = 900, fadeT0 = 0, active = true, raf = 0;
  let zoom = 1, zc = [.5, .5], flash = 0, anim = null;
  const pan = [0, 0], panGoal = [0, 0];
  addEventListener('pointermove', e => { panGoal[0] = (e.clientX / innerWidth - .5) * 2; panGoal[1] = (e.clientY / innerHeight - .5) * 2; }, { passive: true });

  const draw = (S, opa, now, z, zcen) => {
    const t = (now - S.t0) / 1000, n = S.meta.groups.filter(g => 'ABC'.includes(g)).length;
    const w = new Float32Array(6);
    S.layers.forEach((tx, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx); w[i] = weight(S.meta.groups[i], i, n, t); });
    for (let i = S.layers.length; i < 6; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, black); }
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, S.mask);
    const c = S.cfg;
    gl.uniform1fv(U.W, w);
    gl.uniform2f(U.RES, canvas.width, canvas.height); gl.uniform2f(U.IMG, ...S.meta.size); gl.uniform2f(U.FOC, ...c.focus);
    gl.uniform2f(U.ZC, ...zcen); gl.uniform1f(U.ZOOM, z); gl.uniform2f(U.PAN, pan[0] * .5, pan[1] * .35);
    gl.uniform4f(U.FBOX, ...S.fbox); gl.uniform1f(U.H, S.meta.H); gl.uniform1f(U.EXPO, c.expo); gl.uniform1f(U.T, t);
    gl.uniform1f(U.OPA, opa); gl.uniform1f(U.SNOW, c.snowAmt); gl.uniform1f(U.SNOWMODE, c.snow);
    gl.uniform1f(U.STARS, c.stars); gl.uniform1f(U.AURORA, c.aurora); gl.uniform1f(U.FIRE, S.meta.groups.includes('fire') ? flick(t, 2) * (c.flame ?? 1) : 0);
    gl.uniform1f(U.FLASH, flash);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const frame = now => {
    raf = active ? requestAnimationFrame(frame) : 0;
    if (uploads.length) uploads.shift()();
    if (!cur) return;
    pan[0] += (panGoal[0] - pan[0]) * .03; pan[1] += (panGoal[1] - pan[1]) * .03;
    if (anim) anim(now);
    fade = Math.min(1, (now - fadeT0) / fadeMs);
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (prev && fade < 1) draw(prev, 1, now, 1, [.5, .5]);
    draw(cur, prev && fade < 1 ? ease(fade) : 1, now, zoom, zc);
    if (fade >= 1) prev = null;
  };
  raf = requestAnimationFrame(frame);

  const api = {
    load,
    /** Cross-fade to a scene (loads it first). */
    async show(name, ms = 900) {
      const S = await load(name);
      if (cur === S) return;
      prev = cur; cur = S; fadeMs = ms; fadeT0 = performance.now(); zoom = 1; zc = [.5, .5];
      await new Promise(r => setTimeout(r, ms));
    },
    /** Loading screen -> inside: fly at the street house's door, flash warm, land in the living room. */
    async enterHouse(into = 'living') {
      const inside = load(into);
      if (!cur || cur.name !== 'street') return api.show(into, 700);
      zc = cur.meta.focus?.mainhouse_door || [.5, .6];
      const t0 = performance.now(), A = 1300, z0 = zoom;
      await new Promise(res => { anim = now => {
        const k = Math.min(1, (now - t0) / A);
        zoom = z0 + (4.2 - z0) * easeIn(k); flash = Math.max(0, (k - .55) / .45) ** 2;
        if (k >= 1) { anim = null; res(); }
      }; });
      const S = await inside;
      prev = null; cur = S; zc = [.5, .5]; fadeT0 = performance.now(); fadeMs = 1;
      const t1 = performance.now(), B = 1100;
      await new Promise(res => { anim = now => {
        const k = Math.min(1, (now - t1) / B);
        zoom = 1.18 - .18 * ease(k); flash = (1 - k) ** 2;
        if (k >= 1) { anim = null; zoom = 1; flash = 0; res(); }
      }; });
    },
    /** Loading screen: a slow push toward the street house's door as loading goes from 0 to 1. */
    approach(k) {
      if (cur?.name !== 'street' || anim) return;
      zc = cur.meta.focus?.mainhouse_door || [.5, .6]; zoom = 1 + .07 * ease(Math.min(1, Math.max(0, k)));
    },
    /** Where a point of the current scene's image (0..1 UV) is on screen, in CSS px (follows pan and zoom). */
    toScreen(name) {
      const S = cur, p = S?.meta.focus?.[name]; if (!p) return null;
      const ra = innerWidth / innerHeight, ia = S.meta.size[0] / S.meta.size[1];
      const span = (ra > ia ? [1, ia / ra] : [ra / ia, 1]).map(v => v * .975);
      const pv = [pan[0] * .5, pan[1] * .35];
      return [0, 1].map(i => {
        const c = Math.min(Math.max(S.cfg.focus[i], span[i] * .5), 1 - span[i] * .5);
        const uv = zc[i] + (p[i] - zc[i]) * zoom;
        return ((uv - c - pv[i] * (1 - span[i]) * .5) / span[i] + .5) * (i ? innerHeight : innerWidth);
      });
    },
    setActive(v) {
      if (v === active) return;
      active = v;
      if (v && !raf) raf = requestAnimationFrame(frame);
    },
    get scene() { return cur?.name; },
  };
  return api;
}
