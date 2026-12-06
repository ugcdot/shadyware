// Anime beach behind the Ocean theme. Loaded by app.js once the loading screen has gone.
// Cel shaded: a painted sky with towering summer clouds, turquoise water with a web of light, foam that runs up the sand,
// cream sand with footprints, palms and deck chairs from Blender (models/beach.glb), a palm forest on the headland,
// islands, a sailboat, dolphins jumping and a crab on the shore.
// Built in small steps with pauses and shaders compiled in the background, so the page never freezes while it loads.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const D2R = Math.PI / 180;
const small = matchMedia('(hover: none), (pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 700;
const pause = () => new Promise(r => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 120 }) : setTimeout(r, 16)));

const LOOK = {
  zen: '#1b6ade', hor: '#8fd5ff', haze: '#e6f7ff', cloudLit: '#ffffff', cloudMid: '#e2ebfa', cloudShade: '#a7bde6', sky: [35, 52],
  light: [150, 50], sun: '#fff4e2', sunI: 2.3, hemiSky: '#b5dcff', hemiGround: '#ffe4c6', hemiI: 1.5,
  shallow: '#6ff5e2', mid: '#14c3da', deep: '#1474d8', far: '#2a7de0', foam: '#ffffff',
  sand: '#fbe6d1', wet: '#e9c1a4', grass: '#79d35f', grass2: '#45a84f', fog: '#bfe5ff',
};

// The beach: the shoreline wanders, and on the right the land runs out into a headland (keep the GLSL copy in step).
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const shoreD = x => 6.2 + Math.sin(x * 0.11 + 1.3) * 0.9 + Math.sin(x * 0.037) * 1.6 + 40 * smooth(8, 34, x);
const sandH = (x, z) => (shoreD(x) + z) * 0.065 + Math.sin(x * 0.9 + z * 0.6) * 0.012 + Math.sin(x * 0.23 - z * 0.31) * 0.05 * Math.min(Math.max(z + shoreD(x), 0), 3) / 3;
const GLSL_BEACH = `
  float shoreD(float x){ return 6.2 + sin(x * .11 + 1.3) * .9 + sin(x * .037) * 1.6 + 40. * smoothstep(8., 34., x); }
  float sandH(vec2 p){ float s = shoreD(p.x); return (s + p.y) * .065 + sin(p.x * .9 + p.y * .6) * .012 + sin(p.x * .23 - p.y * .31) * .05 * clamp(p.y + s, 0., 3.) / 3.; }
  // each wave runs up the sand fast and slides back slowly, arriving along the shore in turn
  float swashPh(float x, float t){ return fract(t / 6.5 + x * .013 + sin(x * .07) * .08); }
  float seaLevel(float x, float t){ float ph = swashPh(x, t);
    float run = ph < .28 ? smoothstep(0., .28, ph) : 1. - smoothstep(.28, 1., ph); return .015 + .07 * run * run; }`;
const GLSL_NOISE = `
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 h22(vec2 p){ vec3 q = fract(p.xyx * vec3(.1031, .103, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }   // no sin(): it loses precision on some GPUs
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + 1.), f.x), f.y); }
  float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + vec2(17.1, 3.7); a *= .5; } return s; }
  // cells that wobble: x = distance to the nearest point, y = to the second nearest, z = a random number for the nearest cell
  vec3 vor(vec2 p, float t){ vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8., id = 0.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = h22(i + g);
      vec2 r = g + .5 + .4 * sin(t + 6.2831 * o) - f; float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = h21(i + g + 3.1); } else if (d < d2) d2 = d; }
    return vec3(sqrt(d1), sqrt(d2), id); }
  float cloudShadow(vec2 p, float t){ return smoothstep(.56, .64, fbm(p * .03 + vec2(t * .018, t * .007))); }`;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const stripes = (cols, n) => canvasTex(256, 256, (g, w, h) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(i * w / n, 0, w / n + 1, h); } });
const dirOf = ([az, el]) => new THREE.Vector3(Math.sin(az * D2R) * Math.cos(el * D2R), Math.sin(el * D2R), -Math.cos(az * D2R) * Math.cos(el * D2R));

export async function createBeach(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.25));
  renderer.toneMapping = THREE.NoToneMapping;   // flat, bright cartoon colours
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  host.append(renderer.domElement);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, 0.05, 6000);
  const [barkD, gltf] = await Promise.all([
    new THREE.TextureLoader().loadAsync('/scene/tex/palm_bark_diff.webp').then(t => { t.colorSpace = THREE.SRGBColorSpace; renderer.initTexture(t); return t; }),
    new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/')).loadAsync('/models/beach.glb'),
  ]);
  await pause();

  // Cel shading: faces turned from the sun get one flat shadow tone (blue from the sky light), lit faces two steps.
  const grad = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255, 0, 0, 0, 255, 170, 170, 170, 255, 255, 255, 255, 255]), 4, 1);
  grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  const toon = o => new THREE.MeshToonMaterial({ gradientMap: grad, ...o });

  const col = k => ({ value: new THREE.Color(LOOK[k]) });
  const U = {   // uniforms shared by sky, sea and sand
    uT: { value: 0 }, uPR: { value: renderer.getPixelRatio() }, uSkyDir: { value: dirOf(LOOK.sky) },
    uZen: col('zen'), uHor: col('hor'), uHaze: col('haze'), uCloudLit: col('cloudLit'), uCloudMid: col('cloudMid'), uCloudShade: col('cloudShade'),
    uShallow: col('shallow'), uMid: col('mid'), uDeep: col('deep'), uFar: col('far'), uFoam: col('foam'),
    uSand: col('sand'), uWet: col('wet'), uGrass: col('grass'), uGrass2: col('grass2'),
  };

  // ---- Sky: painted gradient, wispy clouds drifting overhead, big round summer clouds piled on the horizon ----
  const GLSL_SKY = `
    uniform float uT; uniform vec3 uZen, uHor, uHaze, uCloudLit, uCloudMid, uCloudShade, uSkyDir;
    vec3 tone(float l){ return mix(uCloudShade, mix(uCloudMid, uCloudLit, step(.55, l)), step(.12, l)); }
    vec3 skyCol(vec3 d){
      d = normalize(d); float el = d.y, az = atan(d.x, -d.z), fw = length(fwidth(vec2(az, el)));   // (derivatives taken here, outside any branch)
      vec3 c = mix(uHor, uZen, smoothstep(0., .62, pow(max(el, 0.), .8)));
      c = mix(c, uHaze, exp(-max(el, 0.) * 13.) * .8);
      c = mix(c, vec3(1.), exp(-max(el, 0.) * 300.) * .35);                                    // crisp bright horizon line
      if (el > .03) {                                                                           // wispy clouds overhead
        vec2 uv = d.xz / (el + .12) * .7 + vec2(uT * .012, uT * .005), L = normalize(uSkyDir.xz + 1e-4);
        float n = fbm(uv * vec2(1., 1.6)), m = smoothstep(.54, .575, n) * smoothstep(.03, .22, el);
        float l = clamp((n - fbm((uv - L * .08) * vec2(1., 1.6))) * 12. + .5, 0., 1.);
        c = mix(c, tone(l), m);
      }
      if (el > -.02 && el < .32) {                                                              // summer cumulus: a pile of round puffs
        vec2 q = vec2(az, el); float best = 0., inside = -1.; vec3 N = vec3(0., 0., 1.);
        for (int i = 0; i < 70; i++) {                                                       // 4 towers and a low bank along the horizon
          float k = mod(float(i), 5.); vec2 h = h22(vec2(float(i) * 1.37, 4.1)); float hr = h21(vec2(float(i), 9.3));
          vec3 tw = k < .5 ? vec3(-.42, .24, .26) : k < 1.5 ? vec3(.12, .16, .11) : k < 2.5 ? vec3(.82, .28, .17) : k < 3.5 ? vec3(-1.15, .26, .1) : vec3(0., 1.7, .03);
          float t = pow(h.y, 1.3), r = (.28 + .2 * hr) * tw.z * (1. - .45 * t) + .01;
          vec2 dq = (q - vec2(tw.x + (h.x * 2. - 1.) * tw.y * (1. - .55 * t) + uT * .0012, t * tw.z + r * .1 - .01)) / r; float dd = dot(dq, dq);
          inside = max(inside, (1. - sqrt(dd)) * r);
          if (dd < 1.) { float z = sqrt(1. - dd) * r; if (z > best) { best = z; N = vec3(dq, sqrt(1. - dd)); } }
        }
        float m = smoothstep(0., fw * 1.5, inside);
        float l = dot(N, normalize(vec3(.5, .62, .6))) * .5 + .5;
        vec3 cc = tone(l * 1.15 - .15 + step(N.z, .3) * step(.55, l) * .3);                        // lit rim on the sunny side
        cc = mix(cc, uHaze, .2 * (1. - smoothstep(0., .05, el)));                               // hazy toward the sea
        c = mix(c, cc, m);
      }
      return c; }`;
  const skyMat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `${GLSL_NOISE} ${GLSL_SKY} varying vec3 vD; void main(){ gl_FragColor = vec4(skyCol(vD), 1.);
      #include <colorspace_fragment>
    }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), skyMat); sky.renderOrder = -1; sky.frustumCulled = false;
  scene.add(sky);

  // ---- Light ----
  const sunL = new THREE.DirectionalLight(LOOK.sun, LOOK.sunI); sunL.castShadow = true;
  sunL.shadow.mapSize.set(2048, 2048); sunL.shadow.bias = -0.0004; sunL.shadow.normalBias = 0.02;
  Object.assign(sunL.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 120 });
  sunL.target.position.set(0, 0, -7); sunL.position.copy(dirOf(LOOK.light)).multiplyScalar(60).add(sunL.target.position);
  const hemi = new THREE.HemisphereLight(LOOK.hemiSky, LOOK.hemiGround, LOOK.hemiI);
  scene.add(sunL, sunL.target, hemi);
  scene.fog = new THREE.Fog(LOOK.fog, 90, 1300);

  // ---- Sand: cream with coloured grains and ripples, wet and shiny where a wave just ran back, footprints down to the water, cloud shadows ----
  const sandGeo = new THREE.PlaneGeometry(300, 150, 300, 220); sandGeo.rotateX(-Math.PI / 2); sandGeo.translate(0, 0, -60);
  { const p = sandGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, sandH(p.getX(i), p.getZ(i))); sandGeo.computeVertexNormals(); }
  const sandMat = toon({ color: '#ffffff' });
  sandMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uT: U.uT, uSand: U.uSand, uWet: U.uWet, uGrass: U.uGrass, uGrass2: U.uGrass2 });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform float uT; uniform vec3 uSand, uWet, uGrass, uGrass2; ${GLSL_NOISE} ${GLSL_BEACH}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = vW.xz; float h = vW.y, g1 = h21(floor(q * 60.)), g2 = h21(floor(q * 26.) + 7.);
        vec3 sc = uSand * (.965 + .05 * g1);
        sc = mix(sc, uSand * vec3(1., .82, .84), step(.965, g2) * .7);                        // pink grains
        sc = mix(sc, vec3(1.), step(.985, g1) * .6);                                          // white grains
        sc *= 1. - .035 * smoothstep(.75, 1., sin(dot(q, vec2(.3, 1.)) * 8. + vn(q * .5) * 4.));   // wind ripples
        // footprints from where you sit down to the water, washed away near the sea
        float k = floor(q.y / .55), zk = (k + .5) * .55, xk = -1.25 + .35 * sin(zk * .35) + (mod(k, 2.) < 1. ? -.11 : .11);
        vec2 fd = vec2((q.x - xk) / .065, (q.y - zk) / .14); float fl = length(fd);
        float onPath = step(-shoreD(q.x) + 1.6, q.y) * step(q.y, -1.2) * smoothstep(.2, .12, h);
        sc *= 1. - .1 * smoothstep(1., .7, fl) * onPath; sc += .05 * (smoothstep(1.25, 1.05, fl) - smoothstep(1., .85, fl)) * step(fd.y, 0.) * onPath;
        float lvl = seaLevel(q.x, uT), ph = swashPh(q.x, uT);
        sc = mix(sc, uWet, smoothstep(.17, .08, h) * (.9 + .1 * vn(q * 3.)));                 // wet sand
        float back = ph < .28 ? 0. : 1. - (ph - .28) / .72;                                      // a wave just slid back: a shiny film
        float film = back * smoothstep(lvl - .002, lvl + .006, h) * smoothstep(.09, .078, h);
        sc = mix(sc, vec3(.86, .95, 1.), film * .5);
        float inl = q.y + shoreD(q.x), gm = smoothstep(4.5, 6., inl + (vn(q * .3) - .5) * 5.) * smoothstep(10., 15., q.x);
        sc = mix(sc, mix(uGrass2, uGrass, step(.48, vn(q * .5))), gm);
        sc *= 1. - .14 * cloudShadow(q, uT);
        diffuseColor.rgb *= sc;`);
  };
  const sand = new THREE.Mesh(sandGeo, sandMat); sand.receiveShadow = true; scene.add(sand);
  await pause();

  // ---- Sea: the surface near the shore really rises and falls with each wave (so the foam never slips under the sand),
  //      a flat sheet beyond. Turquoise to deep blue, a web of light drifting in, waves rolling to the shore, thick foam with bubbles. ----
  const seaShader = far => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: U, defines: far ? { FAR: 1 } : {},
    vertexShader: `${GLSL_BEACH} uniform float uT; varying vec3 vW;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.);
        #ifndef FAR
        w.y = seaLevel(w.x, uT);
        #endif
        vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      ${GLSL_NOISE} ${GLSL_BEACH}
      uniform float uT, uPR; uniform vec3 uShallow, uMid, uDeep, uFar, uFoam, uHor; varying vec3 vW;
      float aaLine(float d, float w){ float f = fwidth(d); return 1. - smoothstep(w, w + f * 1.5, d); }
      void main(){
        vec2 p = vW.xz;
        #ifdef FAR
        if (abs(p.x) < 149. && p.y > -129.) discard;
        #endif
        float lvl = seaLevel(p.x, uT), depth = lvl - sandH(p);
        if (depth < 0.) discard;
        float dist = length(cameraPosition - vW); vec3 V = normalize(cameraPosition - vW);
        vec3 c = mix(uShallow, uMid, smoothstep(.0, .55, depth));
        c = mix(c, uDeep, smoothstep(.45, 3., depth));
        c = mix(c, uFar, smoothstep(50., 700., dist));
        float shal = 1. - smoothstep(.05, .6, depth);
        c *= 1. - .06 * shal * smoothstep(.6, 1., sin(dot(p, vec2(.35, 1.)) * 7. + vn(p * .6) * 3.));   // sand ripples under the water
        float sw = sin(p.y * .8 - uT * 1.6 + sin(p.x * .1) * 1.5);                                 // swell rolling in
        c += vec3(.03, .06, .06) * smoothstep(.4, 1., sw) * smoothstep(.3, 1.2, depth) * (1. - smoothstep(30., 90., dist));
        // a web of light drifting in to the shore (two layers); it fades out before the cells get too small to draw cleanly
        vec2 cq = p * vec2(1.15, 1.5) - vec2(0., uT * .45); float cf = length(fwidth(cq)), near = 1. - smoothstep(.07, .25, cf);
        vec3 v = vor(cq, uT * .7);
        c += (smoothstep(.7, .05, v.x) * .09 + .03) * near * (1. - smoothstep(.3, 2.5, depth));
        float web = aaLine(v.y - v.x, .045) * near * mix(1., .4, smoothstep(.15, 1.8, depth));
        vec2 cq2 = p * 2.4 + vec2(uT * .25, -uT * .7); float cf2 = length(fwidth(cq2));
        vec3 v2 = vor(cq2, uT * 1.1);
        web = max(web, aaLine(v2.y - v2.x, .035) * (1. - smoothstep(.07, .25, cf2)) * .4 * shal);
        // waves: a white crest line rolls in over the shallows, broken into pieces that stay with their wave
        float ph = p.y * .55 - uT * 1.1 + sin(p.x * .13) * .9 + vn(p * .2) * 1.2, wv = ph / 6.2831853;
        float crest = aaLine(abs(fract(wv) - .5), .012) * smoothstep(.12, .4, depth) * smoothstep(3.5, 1.2, depth)
          * step(.35, vn(vec2(p.x * .35, floor(wv) * 7.))) * (1. - smoothstep(.06, .15, fwidth(wv)));
        // the shore: a dark wet line, thick wavy foam with round bubbles, a second lacy line behind it
        float wob = sin(p.x * 2.2 + uT * 1.5) * .012 + sin(p.x * 5.3 - uT * 1.1) * .006 + (vn(p * 3. + uT * .3) - .5) * .02;
        float band = smoothstep(.058 + wob, .049 + wob, depth);
        float rim = smoothstep(.078 + wob, .062 + wob, depth) - band;
        c = mix(c, c * vec3(.7, .88, .94), rim * .55);
        float line2 = aaLine(abs(depth - (.115 + wob * 1.6)), .004) * (1. - smoothstep(14., 32., dist));
        vec2 bq = p * 8. - vec2(0., uT * .5); vec3 bv = vor(bq, uT * 1.3); float bn = 1. - smoothstep(.12, .35, length(fwidth(bq)));
        float hole = smoothstep(.27, .21, bv.x) * step(.5, bv.z) * bn;
        float ring = (smoothstep(.2, .17, bv.x) - smoothstep(.13, .1, bv.x)) * step(.72, bv.z) * bn * smoothstep(.13, .07, depth) * (1. - band);
        float foam = max(band * (1. - hole * .9), max(line2 * .9, ring));
        foam = max(foam, max(web, crest * .9));
        c = mix(c, uFoam, foam);
        c *= 1. - .12 * cloudShadow(p, uT) * (1. - foam * .5);
        c = mix(c, uHor, pow(1. - max(V.y, 0.), 8.) * .5);                                        // haze toward the horizon
        // sparkles: each one fades in and out in its own spot, then moves on
        vec2 sc = gl_FragCoord.xy / (13. * uPR), si = floor(sc); float r0 = h21(si * 1.7), life = uT * .3 + r0, ep = floor(life);
        float sh = h21(si + ep * 3.1); vec2 sf = (fract(sc) - .25 - .5 * h22(si + ep)) * 13.;    // pixels from the sparkle
        float star = max(smoothstep(1.3, 0., abs(sf.x)) * smoothstep(6., 0., abs(sf.y)), smoothstep(1.3, 0., abs(sf.y)) * smoothstep(6., 0., abs(sf.x)));
        float sp = max(star, smoothstep(2.4, 0., length(sf))) * pow(max(sin(fract(life) * 3.1416), 0.), 6.) * step(.84, sh) * smoothstep(5., 14., dist) * (1. - foam);
        c += sp * .9;
        float a = max(mix(.58, 1., smoothstep(.0, .7, depth)), foam) * smoothstep(0., .003, depth);
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
  });
  const seaNear = new THREE.Mesh(new THREE.PlaneGeometry(300, 140, 150, 70).rotateX(-Math.PI / 2).translate(0, 0, -60), seaShader(false));
  const seaFar = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2).translate(0, .015, 0), seaShader(true));
  seaNear.renderOrder = seaFar.renderOrder = 1; seaNear.frustumCulled = false;
  scene.add(seaNear, seaFar);

  // ---- Palms and deck chairs from Blender, cel shaded ----
  const props = gltf.scene, byName = n => props.getObjectByName(n);
  const leafMat = toon({ vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color(.9, 1.38, .69) });   // pushes the Blender leaf colours to a bright cartoon green
  const barkMat = toon({ map: barkD, color: '#f2dcc0' }), nutMat = toon({ color: '#6f7a1f' }), woodMat = toon({ color: '#d99a5c' });
  const canvasA = toon({ side: THREE.DoubleSide, map: stripes(['#ff8fb3', '#fff4ec'], 9) }), canvasB = toon({ side: THREE.DoubleSide, map: stripes(['#a98bff', '#fff4ec'], 9) });
  const MATS = { Leaf: leafMat, Bark: barkMat, Nut: nutMat, Wood: woodMat, Canvas: canvasA };
  props.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    o.userData.mat = o.material?.name || ''; o.material = MATS[o.userData.mat] || o.material;
  });
  const palmA = byName('PalmA'), palmB = byName('PalmB'), chair = byName('Chair');
  byName('PalmA_frond15').visible = false;   // the near palm's dead frond would hang right behind the page title

  // The palm forest: palm B baked into one mesh per material, then drawn many times at once; the crowns sway.
  const bake = root => {
    root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), by = {};
    root.traverse(o => {
      if (!o.isMesh || !o.visible) return;
      const keep = { Leaf: ['position', 'normal', 'color'], Bark: ['position', 'normal', 'uv'] }[o.userData.mat] || ['position', 'normal'];
      let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed();
      for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); (by[o.userData.mat] ||= []).push(g);
    });
    return Object.entries(by).map(([n, gs]) => [n, mergeGeometries(gs)]).filter(([, g]) => g);
  };
  const swaying = m => { const c = m.clone();
    c.onBeforeCompile = s => { s.uniforms.uT = U.uT;
      s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float sw = max(position.y - 3.5, 0.) * .035; vec3 ip = instanceMatrix[3].xyz;
        transformed.x += sin(uT * 1.1 + ip.x * .7 + ip.z * .3) * sw; transformed.z += cos(uT * .8 + ip.x) * sw * .5;`); };
    return c; };
  const TN = small ? 26 : 50;
  const forest = bake(palmB).map(([n, g]) => { const m = new THREE.InstancedMesh(g, swaying(MATS[n] || nutMat), TN); m.frustumCulled = false; scene.add(m); return [n, m]; });
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const trees = [];
  for (let tries = 0; trees.length < TN - 3 && tries < 4000; tries++) {    // on the headland, inland from its shore (the first 3 go beside palm B)
    const x = 11 + rnd() * 70, s = shoreD(x), inl = 2.5 + rnd() * Math.min(30, s - 9), z = -s + inl;
    if (x > -z * 1.05 + 3 || inl > s - 9 || trees.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < 5)) continue;
    trees.push({ x, z, r: rnd() * 6.28, s: .7 + rnd() * .55, lean: (rnd() - .5) * .25 });
  }
  const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), tv = new THREE.Vector3(), ts = new THREE.Vector3(), tc = new THREE.Color();
  function plant(i, t) {
    tm.compose(tv.set(t.x, sandH(t.x, t.z) - .05, t.z), tq.setFromEuler(te.set(t.lean, t.r, t.lean * .6)), ts.setScalar(t.s));
    for (const [n, m] of forest) { m.setMatrixAt(i, tm); if (n === 'Leaf') m.setColorAt(i, tc.setHSL(.27 + (i * .37 % 1) * .08, .2 + (i * .61 % 1) * .3, .9 + (i * .53 % 1) * .2)); }
  }
  trees.forEach((t, i) => plant(i + 3, t));
  for (const [, m] of forest) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }

  for (const o of [palmA, palmB, chair]) { o.removeFromParent(); scene.add(o); }
  const chair2 = chair.clone(); chair2.traverse(o => { if (o.isMesh && o.userData.mat === 'Canvas') o.material = canvasB; }); scene.add(chair2);
  const fronds = []; scene.traverse(o => { if (/_frond\d+$/.test(o.name)) fronds.push({ o, rx: o.rotation.x, rz: o.rotation.z, ph: Math.random() * 6.28, a: .02 + Math.random() * .03 }); });
  await pause();

  // ---- Beach things: umbrella, surfboard, ball, float ring, starfish, shells, grass tufts ----
  const umbrella = new THREE.Group();
  { const cream = toon({ color: '#fff1dc', side: THREE.DoubleSide }), coral = toon({ color: '#ff7a6b', side: THREE.DoubleSide });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 2.4, 8), toon({ color: '#fff7ea' })); pole.position.y = 1.2;
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.25, .45, 40, 1, true), cream); top.position.y = 2.3;
    const skirtG = new THREE.CylinderGeometry(1.25, 1.25, .1, 160, 1, true), sp = skirtG.attributes.position;
    for (let i = 0; i < sp.count; i++) if (sp.getY(i) < 0) sp.setY(i, -.05 - .08 * Math.abs(Math.sin(Math.atan2(sp.getZ(i), sp.getX(i)) * 8)));   // scalloped edge
    skirtG.computeVertexNormals();
    const skirt = new THREE.Mesh(skirtG, coral); skirt.position.y = 2.3 - .225 - .045;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), coral); knob.position.y = 2.55;
    umbrella.add(pole, top, skirt, knob); umbrella.traverse(o => { o.castShadow = true; o.receiveShadow = true; });
  }
  const board = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16).scale(.27, 1.05, .045), toon({ map: canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = '#35c9da'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(0, h * .3, w, h * .08); g.fillStyle = '#ff7a6b'; g.fillRect(0, h * .39, w, h * .03);
  }) }));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.17, 32, 16), toon({ map: stripes(['#ff4d5e', '#ffffff', '#3a86ff', '#ffd23f', '#ffffff', '#2ec27e'], 6) }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.3, .1, 14, 40).rotateX(-Math.PI / 2), toon({ map: stripes(['#ff6f61', '#ffffff'], 8) }));
  const starShape = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? .04 : .11; starShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const starfish = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape, { depth: .015, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 2 }).rotateX(-Math.PI / 2), toon({ color: '#ffb02e' }));
  for (const o of [board, ball, ring, starfish]) { o.castShadow = true; o.receiveShadow = true; }
  const SN = 26, shells = new THREE.InstancedMesh(new THREE.SphereGeometry(.045, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .55, 1.25), toon({ color: '#ffffff' }), SN);
  for (let i = 0; i < SN; i++) {
    const z = -2 - rnd() * 4.5, x = (rnd() - .5) * 2 * Math.tan(36 * D2R) * -z * 1.6;
    tm.compose(tv.set(x, sandH(x, z), z), tq.setFromEuler(te.set(0, rnd() * 6.28, 0)), ts.setScalar(.6 + rnd() * .8)); shells.setMatrixAt(i, tm);
    shells.setColorAt(i, tc.set(['#ffd6cc', '#fff1e6', '#ffc2d1', '#f7e0c4'][i % 4]));
  }
  const tuft = seedT => {   // a clump of grass blades, darker at the root
    const pos = [], cl = [], dark = new THREE.Color('#2a7a3a'), light = new THREE.Color('#a6ea6c'); seed = seedT;
    for (let i = 0; i < 46; i++) {
      const a = rnd() * 6.28, r = rnd() * .3, x = Math.cos(a) * r, z = Math.sin(a) * r * .5, h = .2 + rnd() * .38, w = .02 + rnd() * .02, ang = rnd() * 3.14, bend = (rnd() - .5) * .3;
      const pt = (t, side) => [x + Math.cos(ang) * w * (1 - t) * side + bend * t * t, h * t, z + Math.sin(ang) * w * (1 - t) * side];
      const L = [pt(0, -1), pt(0, 1), pt(.5, -1), pt(.5, 1), pt(1, 0)], T = [0, 0, .5, .5, 1];
      for (const k of [0, 1, 2, 1, 3, 2, 2, 3, 4]) { pos.push(...L[k]); const c = dark.clone().lerp(light, T[k]); cl.push(c.r, c.g, c.b); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); return g;
  };
  const grassMat = toon({ vertexColors: true, side: THREE.DoubleSide });
  grassMat.onBeforeCompile = s => { s.uniforms.uT = U.uT;
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.x += sin(uT * 2.2 + position.x * 5. + position.z * 3.) * .09 * position.y * position.y * 3.;`); };
  const tufts = [tuft(11), tuft(29)].map(g => new THREE.Mesh(g, grassMat));
  scene.add(umbrella, board, ball, ring, starfish, shells, ...tufts);

  // ---- A crab that scuttles sideways along the wet sand, stops, looks around, and goes on ----
  const crab = new THREE.Group(), crabLegs = [];
  { const red = toon({ color: '#ff5b45' }), white = toon({ color: '#ffffff' }), black = toon({ color: '#1b1b22' });
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12).scale(.1, .05, .075), red); body.position.y = .07;
    crab.add(body);
    for (const s of [-1, 1]) {
      const claw = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8).scale(.045, .03, .035), red); claw.position.set(s * .1, .08, .09); claw.rotation.y = s * .5; crab.add(claw);
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .05, 6), red); stalk.position.set(s * .03, .13, .05); crab.add(stalk);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.017, 10, 8), white); eye.position.set(s * .03, .16, .05); crab.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(.009, 8, 6), black); pupil.position.set(s * .03, .162, .065); crab.add(pupil);
      for (let k = 0; k < 3; k++) {
        const leg = new THREE.Group(), seg = new THREE.Mesh(new THREE.CylinderGeometry(.007, .005, .09, 5), red);
        seg.position.x = s * .045; seg.rotation.z = s * -.9; leg.add(seg); leg.position.set(s * .085, .06, (k - 1) * .035);
        crab.add(leg); crabLegs.push({ leg, s, k });
      }
    }
    crab.traverse(o => { if (o.isMesh) o.castShadow = true; });
    crab.scale.setScalar(1.4); scene.add(crab);
  }
  const crabS = { x: -1.2, dir: 1, wait: 1, go: 0 };

  // ---- Dolphins: a pair leaps out far off every few seconds, with splashes ----
  const dolphinGeo = (() => {
    const prof = [[0, -1.02], [.035, -.98], [.07, -.85], [.15, -.55], [.24, -.15], [.27, .2], [.24, .5], [.16, .72], [.08, .85], [.055, .97], [0, 1.03]].map(([r, y]) => new THREE.Vector2(r, y));
    const body = new THREE.LatheGeometry(prof, 18).rotateZ(-Math.PI / 2).scale(1, .85, 1);                  // nose at +x
    const fin = new THREE.ShapeGeometry(new THREE.Shape([[-.17, 0], [.14, 0], [.02, .1], [-.13, .27]].map(([x, y]) => new THREE.Vector2(x, y)))).translate(0, .19, 0);
    const fluke = new THREE.ShapeGeometry(new THREE.Shape([[.05, 0], [-.12, .3], [-.22, .28], [-.1, 0], [-.22, -.28], [-.12, -.3]].map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(Math.PI / 2).translate(-.98, 0, 0);
    const g = mergeGeometries([body, fin, fluke].map(x => { x.deleteAttribute('uv'); return x.index ? x.toNonIndexed() : x; }));
    const p = g.attributes.position, cl = [], top = new THREE.Color('#4e86c8'), belly = new THREE.Color('#eef6fc');
    for (let i = 0; i < p.count; i++) { const c = p.getY(i) < -.06 && p.getX(i) > -.8 ? belly : top; cl.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); return g;
  })();
  const dolphinMat = toon({ vertexColors: true, side: THREE.DoubleSide });
  const dolphins = [0, 1].map(() => { const m = new THREE.Mesh(dolphinGeo, dolphinMat); m.visible = false; scene.add(m); return m; });
  const DROPS = 28, splashMat = toon({ color: '#ffffff' });
  const splashes = [0, 1, 2, 3].map(() => {
    const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(.08, 6, 4), splashMat, DROPS); drops.visible = false; drops.frustumCulled = false;
    const ringM = new THREE.Mesh(new THREE.RingGeometry(.7, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, fog: false }));
    ringM.renderOrder = 2; ringM.visible = false; scene.add(drops, ringM);
    return { drops, ringM, t: 9, big: 1, v: Array.from({ length: DROPS }, () => new THREE.Vector3()), p: Array.from({ length: DROPS }, () => new THREE.Vector3()) };
  });
  let jump = null, nextJump = 3;
  const splash = (x, z, big) => {
    const s = splashes.find(s => s.t > 1.6) || splashes[0]; s.t = 0; s.big = big; s.drops.visible = s.ringM.visible = true; s.ringM.position.set(x, .03, z);
    s.p.forEach((p, i) => { p.set(x, 0, z); const a = Math.random() * 6.28, sp = (1 + Math.random() * 2) * big; s.v[i].set(Math.cos(a) * sp, (3 + Math.random() * 3.5) * big, Math.sin(a) * sp * .6); });
  };

  // ---- Sailboat drifting along the horizon ----
  const boat = new THREE.Group();
  { const hull = new THREE.Mesh(new THREE.CylinderGeometry(.7, .45, 5, 10, 1).rotateZ(Math.PI / 2).scale(1, .55, .5), toon({ color: '#ffffff' }));
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.6, .1, .74), toon({ color: '#ff7a6b' })); stripe.position.y = .18;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 7.5, 6), toon({ color: '#e9dcc4' })); mast.position.set(.3, 3.9, 0);
    const sailMat = toon({ color: '#fffaf0', side: THREE.DoubleSide });
    const main = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[0, 0], [0, 7], [-2.8, .3]].map(([x, y]) => new THREE.Vector2(x, y)))), sailMat); main.position.set(.2, .6, 0);
    const jib = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[0, 0], [0, 5.6], [2.1, .2]].map(([x, y]) => new THREE.Vector2(x, y)))), sailMat); jib.position.set(.45, .7, 0);
    boat.add(hull, stripe, mast, main, jib); boat.position.set(-45, .1, -210); scene.add(boat);
  }

  // ---- Islands far out: a big green mountain on the right, little ones on the left ----
  const isleMat = toon({ vertexColors: true });
  const island = (sx, sy, sz, sd) => {
    let g = new THREE.IcosahedronGeometry(1, 5); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
    const p = g.attributes.position, cl = [], top = new THREE.Color('#62c86a'), base = new THREE.Color('#2f9150'), beach = new THREE.Color('#f4e0c2');
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const bump = 1 + .12 * Math.sin(x * 5 + sd) * Math.sin(z * 4 + sd * 2) + .06 * Math.sin(x * 11 + z * 9 + sd);
      y = y < 0 ? -.03 : y ** 1.25 * bump; x *= bump; z *= bump; p.setXYZ(i, x * sx, y * sy, z * sz);
      const c = y < .045 ? beach : base.clone().lerp(top, Math.min(1, y * 1.3)); cl.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.computeVertexNormals();
    return new THREE.Mesh(g, isleMat);
  };
  for (const [x, y, z, sx, sy, sz, sd] of [[160, -1.5, -360, 120, 80, 95, 1], [-230, -1, -560, 55, 24, 40, 3], [-95, -1, -760, 40, 15, 28, 5], [330, -1, -700, 70, 30, 50, 8]]) {
    const m = island(sx, sy, sz, sd); m.position.set(x, y, z); scene.add(m);
  }

  // ---- Gulls fly straight across, never in circles ----
  const gullMat = toon({ color: '#ffffff', side: THREE.DoubleSide }), gullTip = toon({ color: '#3a4250', side: THREE.DoubleSide });
  const shape = pts => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(-Math.PI / 2);
  const wing = shape([[0, 0], [.32, .1], [.62, .06], [.78, -.02], [.5, -.1], [0, -.12]]), tipG = shape([[.58, .065], [.78, -.02], [.55, -.08]]).translate(0, .002, 0);
  const gulls = Array.from({ length: 5 }, () => {
    const g = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 6), gullMat); body.scale.set(1, .8, 3.2); g.add(body);
    const ws = [1, -1].map(s => { const w = new THREE.Group(); w.add(new THREE.Mesh(wing, gullMat), new THREE.Mesh(tipG, gullTip)); w.scale.x = s; g.add(w); return w; });
    g.scale.setScalar(1.6); g.visible = false; scene.add(g);
    return { g, ws, t: -Math.random() * 12 };
  });
  const launch = b => { const dir = Math.random() < .5 ? 1 : -1;
    Object.assign(b, { dir, x: -dir * 90, y: 9 + Math.random() * 14, z: -30 - Math.random() * 55, v: 5 + Math.random() * 3, t: 0, ph: Math.random() * 6 }); };

  // ---- Layout: you sit on the sand a few metres from the water; chairs and umbrella right beside you, palms either side ----
  const camPos = new THREE.Vector3(), look = new THREE.Vector3();
  function layout() {
    const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; renderer.setSize(w, h, false); U.uPR.value = renderer.getPixelRatio();
    camera.aspect = w / h; const portrait = camera.aspect < 1;
    camera.fov = portrait ? 70 : 56; camera.updateProjectionMatrix();
    const half = d => Math.tan(camera.fov / 2 * D2R) * d * camera.aspect;
    camPos.set(0, sandH(0, 0) + .95, 0); look.set(0, camPos.y + 1.05, -20);                          // eye level, tilted up a touch
    const on = (o, x, z, y = 0) => o.position.set(x, sandH(x, z) + y, z);
    const cd = portrait ? 1.7 : 1.9; on(chair, half(cd) * (portrait ? .72 : .62), -cd, -.03); chair.rotation.y = Math.PI + (portrait ? .55 : .62);
    on(chair2, half(2.4) * .3, -2.4, -.03); chair2.rotation.y = Math.PI + .3; chair2.visible = !portrait;   // a phone has room for one chair
    const ud = portrait ? 4.6 : 3.1; on(umbrella, half(ud) * (portrait ? .9 : .5), -ud, -.3); umbrella.rotation.set(-.05, 0, .14);
    const ad = portrait ? 3.9 : 4.6; on(palmA, half(ad) * (portrait ? .95 : .8), -ad, -.03); palmA.rotation.y = Math.PI * 1.05;   // young palm, leaning in over the chair
    let bd = 14, bx = 0; for (let i = 0; i < 4; i++) { bx = -half(bd) * (portrait ? .7 : .62); bd = Math.min(14, shoreD(bx) - 2.5); }   // tall palm, on dry sand on the left
    on(palmB, bx, -bd, -.03); palmB.rotation.y = -.25;
    [[-1.8, -1.4, .85, 2.2], [-3.6, .6, 1.1, 4.1], [-5.4, -2.4, .75, 1]].forEach(([dx, dz, s, r], i) => plant(i, { x: bx + dx, z: -bd + dz, r, s, lean: .08 * (i - 1) }));   // more palms behind it
    for (const [, m] of forest) m.instanceMatrix.needsUpdate = true;
    const bdd = portrait ? 3.8 : 3.4; on(board, -half(bdd) * (portrait ? .72 : .48), -bdd, .62); board.rotation.set(-.08, .5, -.14);
    on(ball, -half(2.3) * (portrait ? .5 : .6), -2.3, .16);
    on(ring, -half(2.7) * .18, -2.7, .04); ring.rotation.set(.06, 0, -.05);
    on(starfish, half(2.2) * .12, -2.2, .01); starfish.rotation.y = .4;
    const td = portrait ? 1.8 : 1.35; on(tufts[0], -half(td) * .95, -td); on(tufts[1], half(td) * .97, -td);
  }
  addEventListener('resize', layout); layout();
  // Warm up without freezing the page: compile every shader in the background (hidden things too, like the dolphins),
  // then draw the scene into a single pixel one part at a time, so uploads and driver work are spread over many frames.
  renderer.debug.checkShaderErrors = false;   // reading shader logs blocks the page; the shaders are fixed
  const hidden = scene.children.filter(o => !o.visible); hidden.forEach(o => { o.visible = true; });
  await pause();
  await renderer.compileAsync(scene, camera);
  const parts = scene.children.filter(o => !o.isLight); parts.forEach(o => { o.visible = false; });
  renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1);
  for (const o of parts) { o.visible = true; renderer.render(scene, camera); await pause(); }
  renderer.setScissorTest(false); hidden.forEach(o => { o.visible = false; }); layout();

  // ---- Loop (runs only while showing) ----
  let on = false, raf = 0, mx = 0, my = 0, waiters = [], last = performance.now();
  const t0 = performance.now();
  addEventListener('pointermove', ev => { mx = ev.clientX / innerWidth - .5; my = ev.clientY / innerHeight - .5; }, { passive: true });
  const drawn = () => new Promise(r => { waiters.push(r); if (!on) r(); });
  function frame(now) {
    const t = (now - t0) / 1000, dt = Math.min(.05, (now - last) / 1000); last = now;
    U.uT.value = t;
    for (const f of fronds) { f.o.rotation.x = f.rx + Math.sin(t * 1.3 + f.ph) * f.a; f.o.rotation.z = f.rz + Math.sin(t * .9 + f.ph * 1.7) * f.a * .7; }
    ball.rotation.z = Math.sin(t * .7) * .12;
    for (const b of gulls) {                                                                           // gulls: straight passes
      b.t += dt; if (b.t < 0) { b.g.visible = false; continue; }
      if (!b.g.visible) { launch(b); b.g.visible = true; }
      b.x += b.dir * b.v * dt; const glide = Math.sin(b.t * .6 + b.ph) > .2;
      b.g.position.set(b.x, b.y + Math.sin(b.t * 1.3 + b.ph) * .5, b.z); b.g.rotation.set(0, b.dir > 0 ? -Math.PI / 2 : Math.PI / 2, Math.sin(b.t * .8) * .12);
      const fl = glide ? .08 : Math.sin(b.t * 9 + b.ph) * .55; b.ws[0].rotation.z = fl; b.ws[1].rotation.z = -fl;
      if (Math.abs(b.x) > 95) b.t = -6 - Math.random() * 20;
    }
    // crab: walk a few steps sideways, stop, then walk on (turns round at the ends of its stretch of beach)
    if (crabS.go > 0) { crabS.go -= dt; crabS.x += crabS.dir * .32 * dt; if (crabS.x > -.2 || crabS.x < -2.6) crabS.dir *= -1; if (crabS.go <= 0) crabS.wait = .6 + Math.random() * 1.8; }
    else if ((crabS.wait -= dt) <= 0) { crabS.go = 1 + Math.random() * 2; if (Math.random() < .3) crabS.dir *= -1; }
    { const z = -shoreD(crabS.x) + 1.25; crab.position.set(crabS.x, sandH(crabS.x, z) - .01, z); crab.rotation.y = crabS.go > 0 ? 0 : Math.sin(t * 2) * .2;
      for (const l of crabLegs) l.leg.rotation.x = crabS.go > 0 ? Math.sin(t * 22 + l.k * 2.1 + (l.s > 0 ? 1.5 : 0)) * .5 : 0; }
    // dolphins: two leap together along an arc and dive back in
    if (!jump && (nextJump -= dt) <= 0) jump = { t: 0, dir: Math.random() < .5 ? 1 : -1, x: (Math.random() - .5) * 30, z: -42 - Math.random() * 40, vy: 6 + Math.random() * 1.2, out: [false, false], in: [false, false] };
    if (jump) {
      jump.t += dt; let done = true;
      dolphins.forEach((d, i) => {
        const tt = jump.t - i * .32; if (tt < 0) { done = false; return; }
        const y = -.9 + jump.vy * tt - 4.9 * tt * tt, vy = jump.vy - 9.8 * tt, vx = 4.2 * jump.dir;
        d.visible = y > -1; d.position.set(jump.x + vx * tt - i * 1.4 * jump.dir, y, jump.z + i * 1.6); d.rotation.set(0, jump.dir > 0 ? 0 : Math.PI, Math.atan2(vy, Math.abs(vx)));
        d.scale.setScalar(1.1 - i * .15);
        if (!jump.out[i] && y > 0) { jump.out[i] = true; splash(d.position.x, d.position.z, .7); }
        if (jump.out[i] && !jump.in[i] && y < 0 && vy < 0) { jump.in[i] = true; splash(d.position.x, d.position.z, 1); }
        if (y > -1) done = false;
      });
      if (done && jump.t > 1) { jump = null; nextJump = 6 + Math.random() * 7; dolphins.forEach(d => { d.visible = false; }); }
    }
    for (const s of splashes) {
      if (s.t > 1.6) { s.drops.visible = s.ringM.visible = false; continue; }
      s.t += dt;
      for (let i = 0; i < DROPS; i++) { s.v[i].y -= 9.8 * dt; s.p[i].addScaledVector(s.v[i], dt);
        tm.compose(s.p[i], tq.identity(), ts.setScalar(s.p[i].y > -.05 ? (1 - s.t / 1.6) * (.6 + (i % 4) * .25) * s.big : 0)); s.drops.setMatrixAt(i, tm); }
      s.drops.instanceMatrix.needsUpdate = true;
      s.ringM.scale.setScalar(.6 + s.t * 2.4 * s.big); s.ringM.material.opacity = .85 * (1 - s.t / 1.6);
    }
    boat.position.x += dt * .35; if (boat.position.x > 140) boat.position.x = -140;                 // the sailboat drifts by, rocking
    boat.rotation.set(Math.sin(t * .8) * .03, 0, Math.sin(t * .6) * .04); boat.position.y = .1 + Math.sin(t * .9) * .08;
    camera.position.set(camPos.x + mx * .25 + Math.sin(t * .11) * .06, camPos.y - my * .08 + Math.sin(t * .4) * .006, camPos.z);
    camera.lookAt(look.x + mx * .6, look.y - my * .4, look.z);
    renderer.render(scene, camera);
    if (waiters.length) waiters.splice(0).forEach(r => r());
    if (on) raf = requestAnimationFrame(frame);
  }
  return {
    setTheme() { return Promise.resolve(); },   // one look only (Ocean)
    jump() { nextJump = 0; },                   // dolphins now, for checking
    setActive(v) {   // resolves after the first frame is drawn
      if (v === on) return Promise.resolve();
      on = v; cancelAnimationFrame(raf);
      if (!v) { waiters.splice(0).forEach(r => r()); return Promise.resolve(); }
      last = performance.now(); raf = requestAnimationFrame(frame); return drawn();
    },
  };
}
