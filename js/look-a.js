// Grafica cyberpunk, quella normale del gioco (main.js). Con ?versione=cartone non si carica.
// Materiali scuri con il bordo acceso, spigoli di luce al posto del contorno nero, neon su facciate e soffitti, cielo vivo,
// strade opache. Ogni vista si disegna con il suo alone luminoso.
import * as THREE from 'three';
import { UnrealBloomPass } from 'https://unpkg.com/three@0.160.0/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OUTLINE, canvasTex, label } from './mesh.js';
import { S, G } from './state.js';
import { has } from './progress.js';

const CYAN = 0x19e3ff, PINK = 0xff2bd6, AMBER = 0xffb02e, VIOLET = 0x9a4dff, ORANGE = 0xff6a1f;
const LED = new Set([0xd62828, 0x1f6f8b, 0xe0a030, 0x8a5a9e]);   // fasce sulle facciate (world.js): qui sono strisce luminose
const shared = { time: { value: 0 }, night: { value: 0 } };   // night: da 0,45 di giorno, un crepuscolo viola, a 1 di notte
let renderer, scene, hemi, sun, sky, bloom, quad, flat, lights = [], envDay = 1;
const made = new Map(), targets = new Map(), edges = new Map();

// ---------- materiali ----------
// Da cartone a realistico: l'asfalto è opaco e sgranato, bagnato solo nelle pozzanghere; i muri hanno sporco e pannelli;
// i palazzi accendono le finestre la sera. Il colore resta quello dell'originale, condiviso, così tinte e stagioni funzionano ancora.
const GLSL = `
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float soft2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return 0.5 * soft2(p) + 0.3 * soft2(p * 2.3 + 7.0) + 0.2 * soft2(p * 5.1 + 3.0); }`;
// big: muri, pavimenti e palazzi, senza bordo acceso.
function convert(m, leaf, big = false) {
  const key = m.uuid + (leaf ? 'f' : big ? 'b' : '');
  if (made.has(key)) return made.get(key);
  let n;
  if (leaf) n = hologram(m);
  else if (m.isMeshToonMaterial) {
    const gloss = !!m.userData.gloss, led = !m.vertexColors && !m.map && LED.has(m.color.getHex());
    n = new THREE.MeshStandardMaterial({ map: m.map, vertexColors: m.vertexColors, transparent: m.transparent, opacity: m.opacity, side: m.side, depthWrite: m.depthWrite, roughness: gloss ? 0.3 : big ? 0.8 : 0.45, metalness: gloss ? 0.45 : big ? 0.06 : 0.3, emissive: m.emissive.clone(), emissiveIntensity: m.emissiveIntensity * 1.6, emissiveMap: m.emissiveMap });
    n.color = m.color;
    n.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uTime: shared.time, uNight: shared.night });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vW = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime, uNight; varying vec3 vW; varying vec3 vWN;${GLSL}\nfloat wetness = 0.0; float shineB = 0.0;`)
        .replace('#include <color_fragment>', `
          #ifdef USE_COLOR_ALPHA
            shineB = vColor.a; diffuseColor.rgb *= vColor.rgb;
          #elif defined(USE_COLOR)
            diffuseColor.rgb *= vColor;
          #endif
          ${led ? '' : `float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          ${gloss ? 'diffuseColor.rgb *= 0.62;' : `
          if (vWN.y > 0.9 && vW.y < 0.25) {
            float grain = hash2(floor(vW.xz * 38.0)), wear = fbm2(vW.xz * 0.35), road = smoothstep(0.34, 0.2, lum);
            diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, 0.55) * (0.1 + 0.09 * wear + 0.05 * grain) * mix(1.0, 0.7, step(0.5, lum));
            float crack = smoothstep(0.03, 0.0, abs(soft2(vW.xz * 0.9 + 3.0 * fbm2(vW.xz * 0.5)) - 0.5)) * road;
            diffuseColor.rgb *= 1.0 - 0.3 * crack;
            wetness = smoothstep(0.66, 0.74, fbm2(vW.xz * 0.16 + 11.0)) * road;
            diffuseColor.rgb *= 1.0 - 0.45 * wetness;
          } else {
            float dirt = fbm2(vec2(vW.x + vW.z, vW.y) * 0.8), low = smoothstep(1.1, 0.0, vW.y) * step(abs(vWN.y), 0.5);
            diffuseColor.rgb = mix(vec3(lum) * vec3(0.9, 0.95, 1.15), diffuseColor.rgb, 0.7) * (${big ? '0.1 + 0.11' : '0.3 + 0.1'} * dirt - 0.04 * low);
          }`}`}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor + 0.1 * (hash2(floor(vW.xz * 38.0)) - 0.5), 0.07, wetness);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          ${led ? 'totalEmissiveRadiance += diffuseColor.rgb * 0.5 * uNight;' : ''}
          ${big ? '' : 'float rimB = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.2); totalEmissiveRadiance += mix(vec3(0.1, 0.75, 1.0), vec3(1.0, 0.15, 0.85), step(0.5, hash2(floor(vW.xz * 0.11)))) * rimB * (0.25 + 0.5 * uNight);'}
          ${gloss ? 'totalEmissiveRadiance += diffuseColor.rgb * step(1.5, shineB) * (0.6 + 2.2 * uNight);' : ''}
          ${m.map && !gloss && !m.transparent ? `#ifdef USE_MAP
            vec2 room = floor(vMapUv * 2.0); float glass = step(texture2D(map, vMapUv).r, 0.3) * step(abs(vWN.y), 0.5), pick2 = hash2(room + floor(vW.xz * 0.05));
            vec3 tint = pick2 < 0.16 ? vec3(1.0, 0.62, 0.25) : pick2 < 0.24 ? vec3(1.0, 0.82, 0.55) : pick2 < 0.30 ? vec3(0.1, 0.8, 1.0) : pick2 < 0.35 ? vec3(1.0, 0.2, 0.8) : vec3(0.0);
            float tv = pick2 > 0.24 && pick2 < 0.35 ? 0.75 + 0.25 * sin(uTime * 7.0 + pick2 * 90.0) : 1.0;
            totalEmissiveRadiance += glass * tint * tv * (0.28 + 1.4 * uNight);
            float floors = smoothstep(0.03, 0.0, abs(fract(vMapUv.y * 0.5) - 0.02)) * step(abs(vWN.y), 0.5) * step(0.72, hash2(floor(vW.xz * 0.05) + 5.0));
            totalEmissiveRadiance += floors * (hash2(floor(vW.xz * 0.05)) > 0.5 ? vec3(0.1, 0.9, 1.0) : vec3(1.0, 0.15, 0.85)) * (0.9 + 1.3 * uNight);
          #endif` : ''}`);
    };
    n.customProgramCacheKey = () => `a${gloss}${led}${big}${!!m.map}${m.transparent}`;
  } else {
    n = m;   // insegne, scritte e luci restano com'erano
    m.userData.b = true;
  }
  n.userData.b = true;
  made.set(key, n);
  return n;
}
// Alberi come proiezioni: reticolo che scorre, bordo acceso, qualche sfarfallio.
function hologram(m) {
  const n = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  n.color = m.color;
  n.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: shared.time, uNight: shared.night });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vN2, vE;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vW = (modelMatrix * vec4(transformed, 1.0)).xyz; vN2 = normalize(normalMatrix * normal); vE = -mvPosition.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime, uNight; varying vec3 vW, vN2, vE;${GLSL}`).replace('#include <opaque_fragment>', `
      float rim = pow(1.0 - abs(dot(normalize(vN2), normalize(vE))), 1.6), scan = 0.55 + 0.45 * sin(vW.y * 42.0 - uTime * 3.0), leaves = smoothstep(0.42, 0.62, fbm2(vec2(vW.x + vW.z, vW.y) * 3.2 + uTime * 0.07));
      float flick = 0.9 + 0.1 * step(0.06, hash2(vec2(floor(uTime * 12.0), 3.0)));
      vec3 glow = mix(outgoingLight, vec3(0.1, 1.0, 0.85), 0.45);
      outgoingLight = glow * (0.9 * rim + 0.75 * leaves) * scan * flick * (0.7 + 0.5 * uNight);
      #include <opaque_fragment>`);
  };
  n.customProgramCacheKey = () => 'b-holo';
  return n;
}
const size = new THREE.Vector3();
function isBig(o) {
  if (o.isSkinnedMesh) return false;
  if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
  return o.geometry.boundingBox.getSize(size).length() > 5.5;
}
// Contorno nero -> spigoli di luce: celeste quasi sempre, a volte magenta o ambra.
const WIRE = [CYAN, CYAN, PINK, CYAN, AMBER].map((c) => new THREE.LineBasicMaterial({ color: new THREE.Color(c).multiplyScalar(0.42), fog: true }));
let wires = 0;
function light(o) {
  const g = o.geometry;
  if (!edges.has(g)) edges.set(g, new THREE.EdgesGeometry(g, 40));
  if (!edges.get(g).attributes.position.count) return;
  const l = new THREE.LineSegments(edges.get(g), WIRE[wires++ % WIRE.length]);
  l.position.copy(o.position); l.quaternion.copy(o.quaternion); l.scale.copy(o.scale);
  o.parent.add(l);
}
function dress(root) {
  const todo = [];
  root.traverse((o) => { if (o.isMesh && o.material) todo.push(o); });
  todo.forEach(dressOne);
}
function dressOne(o) {
  if (o.material === OUTLINE) { if (o.visible && !o.isSkinnedMesh) light(o); o.visible = false; return; }
  if (Array.isArray(o.material)) { if (!o.material[0].userData.b) o.material = o.material.map((m) => convert(m, false, true)); } else if (!o.material.userData.b) o.material = convert(o.material, o.userData.leaf, isBig(o));
}

// ---------- cielo ----------
// Gira intorno a chi guarda: nuvole, stelle, Vesuvio, stormi e aerei in lontananza.
function makeSky() {
  const g = new THREE.Group(), dome = new THREE.Mesh(new THREE.SphereGeometry(760, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTime: shared.time, uNight: shared.night },
    vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uNight; varying vec3 vD;${GLSL}
      void main() {
        float h = max(vD.y, 0.0);
        vec3 day = mix(vec3(0.62, 0.42, 0.60), vec3(0.10, 0.17, 0.42), pow(h, 0.5)), dark = mix(vec3(0.16, 0.05, 0.22), vec3(0.012, 0.014, 0.05), pow(h, 0.45));
        vec3 c = mix(day, dark, uNight);
        vec2 p = vD.xz / (h + 0.12);
        float cloud = smoothstep(0.46, 0.78, fbm2(p * 1.1 + uTime * vec2(0.012, 0.004)) * 0.8 + 0.2 * fbm2(p * 3.4 - uTime * 0.01)) * smoothstep(0.0, 0.16, h);
        c = mix(c, mix(vec3(0.82, 0.62, 0.78), vec3(0.13, 0.06, 0.2) + vec3(0.25, 0.05, 0.22) * (1.0 - h), uNight), cloud * 0.75);
        vec3 q = floor(vD * 300.0); float pick = hash2(q.xy + q.z * 17.3), star = step(0.9982, pick) * (0.55 + 0.45 * sin(uTime * 2.0 + pick * 9000.0)) * smoothstep(0.6, 1.0, uNight);
        c += star * uNight * (1.0 - cloud) * smoothstep(0.05, 0.3, h);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  dome.renderOrder = -10;
  g.add(dome);
  // Vesuvio, con il bagliore che si vede di più la sera.
  const shape = [], far = { fog: false, depthWrite: false };
  for (let i = 0; i <= 90; i++) { const t = (i / 90) * 2 - 1, a = Math.abs(t); shape.push(new THREE.Vector2(t * 330, Math.max(Math.min(128 * (1 - a) ** 1.7, 107 - 4 * Math.cos(t * 60)), 74 * Math.max(0, 1 - Math.abs(t - 0.36) / 0.55) ** 1.1) + Math.sin(i * 2.3))); }
  shape.push(new THREE.Vector2(330, -80), new THREE.Vector2(-330, -80));
  const soft = canvasTex(256, 256, (c) => { const q = c.createRadialGradient(128, 128, 2, 128, 128, 128); for (const [s, a] of [[0, 1], [0.15, 0.55], [0.4, 0.2], [0.7, 0.05], [1, 0]]) q.addColorStop(s, `rgba(255,255,255,${a})`); c.fillStyle = q; c.fillRect(0, 0, 256, 256); }).tex;
  const v = new THREE.Group(), halo = new THREE.Mesh(new THREE.PlaneGeometry(620, 400), new THREE.MeshBasicMaterial({ map: soft, color: PINK, transparent: true, blending: THREE.AdditiveBlending, ...far })), mount = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(shape)), new THREE.MeshBasicMaterial({ color: 0x1a1038, fog: false }));   // copre il bagliore che ha dietro
  halo.position.set(0, 118, -8);
  halo.renderOrder = -9; mount.renderOrder = -8;
  v.add(halo, mount);
  v.position.set(-90, 10, -650);
  v.scale.setScalar(2.1);
  g.add(v);
  // Stormi: due ali che battono, ogni uccello con il suo ritmo.
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.35, 0, 0, 0.35, 1.5, 0, 0.1], 3));
  const N = 42, feather = new THREE.MeshBasicMaterial({ color: 0x14121f, side: THREE.DoubleSide, fog: false }), wings = [1, -1].map(() => new THREE.InstancedMesh(wing, feather, N));
  wings.forEach((w) => { w.frustumCulled = false; g.add(w); });
  const birds = Array.from({ length: N }, (_, i) => ({ flock: i % 3, a: Math.random() * 6.28, r: 2 + Math.random() * 13, y: Math.random() * 7, beat: 7 + Math.random() * 3 }));
  // Aerei: sagoma, luci che lampeggiano, scia.
  const trail = canvasTex(256, 8, (c) => { const q = c.createLinearGradient(0, 0, 256, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(255,255,255,.75)'); c.fillStyle = q; c.fillRect(0, 2, 256, 4); }).tex;
  const planes = [[250, -520, 26, 1, 0], [170, -430, 38, -1, 700], [330, 380, 30, 1, 300]].map(([y, z, speed, dir, at]) => {
    const p = new THREE.Group(), grey = new THREE.MeshBasicMaterial({ color: 0x6f7690, fog: false }), dot = (c, x, yy, s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: c, transparent: true, blending: THREE.AdditiveBlending, ...far })); m.scale.setScalar(s); m.position.set(x, yy, 0); p.add(m); return m; };
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.6, 16, 8), grey), wg = new THREE.Mesh(new THREE.BoxGeometry(3, 0.3, 17), grey), tail = new THREE.Mesh(new THREE.BoxGeometry(2, 3.4, 0.3), grey);
    body.rotation.z = Math.PI / 2; tail.position.set(-7, 1.8, 0);
    const t = new THREE.Mesh(new THREE.PlaneGeometry(190, 3.4), new THREE.MeshBasicMaterial({ map: trail, transparent: true, opacity: 0.5, side: THREE.DoubleSide, ...far })); t.position.x = -103;
    p.add(body, wg, tail, t);
    p.scale.x = dir;
    g.add(p);
    return { p, y, z, speed, dir, at, t, red: dot(0xff3030, -6, 4, 14), white: dot(0xffffff, 6, -1, 18) };
  });
  const mx = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  g.userData.update = (t, night) => {
    birds.forEach((b, i) => {
      const k = t * (0.055 + b.flock * 0.012) + b.flock * 2.1, R = 90 + b.flock * 45, x = Math.cos(k) * R + Math.cos(b.a + t * 0.3) * b.r, z = -70 + Math.sin(k) * R * 0.7 + Math.sin(b.a) * b.r, y = 34 + b.flock * 13 + b.y + Math.sin(t * 0.7 + b.a) * 2;
      const head = Math.atan2(Math.sin(k) * R, Math.cos(k) * R * 0.7), flap = Math.sin(t * b.beat + b.a) * (0.45 + 0.35 * Math.sin(t * 0.5 + b.a));
      wings.forEach((w, s) => { e.set(0, head + (s ? Math.PI : 0), flap, 'YXZ'); w.setMatrixAt(i, mx.compose(pos.set(x, y, z), q.setFromEuler(e), one)); });
    });
    wings.forEach((w) => { w.instanceMatrix.needsUpdate = true; w.visible = night < 0.95; });
    for (const p of planes) { p.p.position.set(p.dir * (((t * p.speed + p.at) % 1500) - 750), p.y, p.z); p.red.material.opacity = (t * 1.1 + p.at) % 1 < 0.14 ? 1 : 0.06; p.white.material.opacity = (t * 0.9 + p.at * 0.3) % 1 < 0.08 ? 1 : 0.1 + 0.25 * night; p.t.material.opacity = 0.5 - 0.38 * night; }
    halo.material.opacity = 0.18 + 0.62 * night;
    mount.material.color.setRGB(0.2 - 0.17 * night, 0.17 - 0.155 * night, 0.34 - 0.27 * night);
  };
  return g;
}

// ---------- luci e insegne ----------
const SIGNS = ['PIZZA', 'CAFFÈ', 'BAR', 'RICAMBI', 'SFOGLIATE', 'TABACCHI', 'ALBERGO', 'PESCE', 'GIOCO', 'RADIO'], TINT = ['#ff4fe0', '#3fe6ff', '#ffb02e', '#b48cff'];
const signs = new Map();
function neonSign(text, color, w) {
  const k = text + color;
  if (!signs.has(k)) { const m = label(text, 5, 1.5, '#0b0a1c', color, 150); m.material.side = THREE.DoubleSide; m.material.color.setScalar(1.9); signs.set(k, m); }
  const m = signs.get(k).clone();
  m.scale.setScalar(w / 5);
  return m;
}
// Insegne sui palazzi, sopra il piano terra: una ogni tre o quattro.
function addSigns(root, every) {
  let n = 0;
  const list = [];
  root.traverse((o) => { if (o.isMesh && Array.isArray(o.material) && o.geometry.type === 'BoxGeometry' && o.geometry.parameters.height > 7) list.push(o); });
  list.forEach((o, i) => {
    if (i % every) return;
    const q = o.geometry.parameters;
    o.getWorldPosition(size);
    for (const [ry, d] of root === G.garage ? [[size.z < 0 ? 0 : Math.PI, q.depth]] : [[0, q.depth], [Math.PI, q.depth], [Math.PI / 2, q.width], [-Math.PI / 2, q.width]]) {
      n++;
      const g = new THREE.Group(), s = neonSign(SIGNS[(n * 7) % SIGNS.length], TINT[n % 4], 4.6);
      g.rotation.y = ry;
      s.position.set(((n % 3) - 1) * 1.2, root === G.garage ? q.height / 2 - 2.2 : -q.height / 2 + 4.4 + (n % 3), d / 2 + 0.3);
      g.add(s);
      o.add(g);
    }
  });
}
// Barre al neon su facciate, soffitti, ponti e posti auto. need: ampliamento che deve esserci già.
const bars = [];
function makeBars() {
  const g = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1), mats = new Map();
  const mat = (c, k) => { const q = `${c}:${k}`; if (!mats.has(q)) mats.set(q, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), userData: { b: true } })); return mats.get(q); };
  const bar = (need, c, k, x, y, z, w, h, d) => { const m = new THREE.Mesh(box, mat(c, k)); m.scale.set(w, h, d); m.position.set(x, y, z); g.add(m); bars.push([m, need]); };
  for (const [need, x0, x1, c] of [['garage', -19, -9, PINK], ['', -9, 9, CYAN], ['officina', 9, 19, PINK], ['ponte2', 19, 29, PINK]]) {
    const x = (x0 + x1) / 2, w = x1 - x0 - 0.3;
    bar(need, c, 2, x, 4.03, 3.33, w, 0.07, 0.07); bar(need, c, 1.1, x, 0.09, 3.28, w, 0.04, 0.04);
  }
  bar('', CYAN, 2, 0, 3.9, -2.2, 16.5, 0.05, 0.07); for (const s of [-1, 1]) bar('', PINK, 1.5, s * 8.75, 3.3, -1.5, 0.05, 0.05, 8);
  for (const [need, x, c] of [['garage', -14, PINK], ['officina', 13, CYAN], ['ponte2', 19, PINK], ['ponte3', 25, AMBER]]) { bar(need, c, 1.9, x, 3.9, -4, 0.09, 0.05, 6); for (const s of [-1.95, 1.95]) bar(need, c, 1, x + s, 0.035, -4, 0.05, 0.03, 5.6); }
  for (const s of [-1, 1]) { bar('', PINK, 1.5, s * 21.5, 1.03, 21.84, 29, 0.05, 0.05); for (let i = 0; i <= 6; i++) bar('', i > 4 && s < 0 ? AMBER : CYAN, 0.8, s * (9.2 + 3.6 * i), 0.02, 19.05, 0.07, 0.025, 4.8); }
  for (const y of [6.8, 9.3]) bar('', CYAN, 1.8, 0, y, 22.5, 11, 0.07, 0.07);
  return g;
}
// Otto luci colorate in tutto, spostate a ogni vista dove servono: nel locale o intorno a chi guida.
const PLACES = [[0, 3.1, -1, CYAN, 17], [-14, 3.1, -3, PINK, 16], [14, 3.1, -3, CYAN, 16], [22, 3.1, -3, PINK, 16], [-16, 5, 11, VIOLET, 46], [2, 5.5, 13, CYAN, 42], [18, 5, 11, PINK, 46], [0, 3, -9, AMBER, 12]];
function placeLights(driving) {
  const R = S.race;
  lights.forEach((l, i) => {
    const [x, y, z, c, p] = PLACES[i];
    if (!driving || !R) { l.position.set(x, y, z); l.color.set(c); l.intensity = p * (0.5 + 0.9 * shared.night.value); return; }
    // In città: una luce ogni 18 metri lungo la strada davanti, ferma rispetto ai palazzi.
    const cell = 18, along = Math.floor((-Math.sin(R.car.h) * R.car.x - Math.cos(R.car.h) * R.car.z) / cell);
    const d = (i - 1.5) * cell, fx = -Math.sin(R.car.h), fz = -Math.cos(R.car.h), side = (along + i) % 2 ? 7 : -7;
    l.position.set(R.car.x + fx * d + Math.cos(R.car.h) * side, 5, R.car.z + fz * d - Math.sin(R.car.h) * side);
    l.color.set([CYAN, PINK, AMBER, VIOLET, ORANGE][(((along + i) % 5) + 5) % 5]);
    l.intensity = 34 * shared.night.value;
  });
}
// Riflessi di vetri, carrozzerie e pozzanghere: una stanza finta con pannelli colorati, fotografata una volta.
function makeEnv() {
  const s = new THREE.Scene(), put = (c, k, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color(0x1a1f38);
  put(0xbfd0ff, 1.6, 0, 14, 0, 26, 26); put(CYAN, 3, -14, 3, -4, 3, 9); put(PINK, 3, 14, 4, 3, 3, 9); put(AMBER, 2, 3, 2, 15, 8, 3); put(0xdfe8ff, 1.2, -4, 5, -15, 14, 4);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture;
  p.dispose();
  return t;
}

// ---------- avvio, ogni fotogramma, disegno ----------
export function start(r, sc, h, su) {
  renderer = r; scene = sc; hemi = h; sun = su;
  scene.environment = makeEnv();
  sky = makeSky();
  scene.add(sky);
  lights = PLACES.map(([x, y, z, c]) => { const l = new THREE.PointLight(c, 0, 26, 1.8); l.position.set(x, y, z); scene.add(l); return l; });
  G.garage.add(makeBars());
  addSigns(G.garage, 2);
  addSigns(G.city.group, 3);
  dress(scene);
  bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.55, 0.66);
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { map: { value: null }, uNight: shared.night }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float uNight; varying vec2 vUv;
      vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      void main() {
        vec3 c = film(texture2D(map, vUv).rgb * (1.0 + 0.35 * uNight));
        c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.12);
        c *= 1.0 - 0.22 * dot(vUv - 0.5, vUv - 0.5) * 2.0;
        gl_FragColor = vec4(pow(c, vec3(1.0 / 2.2)), 1.0);
      }`,
  }));
  flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
}

let sweep = 0;
export function tick(dt) {
  const night = 0.45 + 0.55 * S.mix;
  shared.time.value += dt;
  shared.night.value = night;
  // Chi entra in scena si veste subito; il giro completo serve per quello che cambia dentro agli oggetti.
  for (const root of [scene, G.garage, G.roofs]) for (const o of root.children) if (!o.userData.dressed) { o.userData.dressed = true; dress(o); }
  sweep -= dt;
  if (sweep <= 0) { sweep = 0.35; dress(scene); }
  for (const [m, need] of bars) m.visible = !need || has(need);
  hemi.color.setRGB(0.78 - 0.3 * night, 0.8 - 0.25 * night, 1);
  hemi.groundColor.setRGB(0.42 - 0.2 * night, 0.34 - 0.22 * night, 0.46 - 0.16 * night);
  hemi.intensity = 1.9 - 1.25 * night;
  sun.color.setRGB(1, 0.9 - 0.3 * night, 0.82 + 0.1 * night);
  sun.intensity = 2.3 - 1.85 * night;
  scene.fog.color.setRGB(0.42 - 0.35 * night, 0.38 - 0.35 * night, 0.52 - 0.4 * night);
  scene.fog.near = 90 - 45 * night;
  scene.fog.far = 620 - 260 * night;
  const env = 0.75 - 0.2 * night;
  if (Math.abs(env - envDay) > 0.02) { envDay = env; for (const m of made.values()) if (m.isMeshStandardMaterial) m.envMapIntensity = env; }
  sky.userData.update(shared.time.value, night);
}

// Una vista: la scena in alta gamma, l'alone delle luci, poi il riquadro sullo schermo. x, y dal basso, come in Three.js.
export function draw(cam, i, x, y, w, h, driving) {
  const k = Math.min(renderer.getPixelRatio(), G.players.length > 1 ? 0.8 : 1.25), W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k));
  let t = targets.get(i);
  if (!t) { t = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: G.players.length > 1 ? 2 : 4 }); targets.set(i, t); } else if (t.width !== W || t.height !== H) t.setSize(W, H);
  sky.position.set(cam.position.x, 0, cam.position.z);
  placeLights(driving);
  renderer.setScissorTest(false);
  renderer.setRenderTarget(t);
  renderer.clear();
  renderer.render(scene, cam);
  if (bloom.w !== W || bloom.h !== H) { bloom.setSize(W, H); bloom.w = W; bloom.h = H; }
  bloom.render(renderer, null, t, 0, false);
  renderer.setRenderTarget(null);
  renderer.setScissorTest(true);
  renderer.setViewport(x, y, w, h);
  renderer.setScissor(x, y, w, h);
  quad.material.uniforms.map.value = t.texture;
  renderer.render(quad, flat);
}
