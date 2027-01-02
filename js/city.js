// La città: il tracciato della gara è un anello di strade vere, con quattro traverse, una piazza e il garage.
// Di sera ci si gira liberamente (race.js). Ogni strada ha marciapiedi rialzati, strisce e palazzi con cui ci si scontra.
import * as THREE from 'three';
import * as M from './models.js';

export const TRACK_N = 360;              // campioni dell'anello
export const ORIGIN = { x: 400, z: 0 };  // lontano dal locale: i due posti non si vedono mai insieme
const SIDE = 2.6, CURB = 0.16;           // marciapiede: larghezza e altezza, in metri
const HOME_AT = 300;                     // campione dell'anello davanti al garage: la partenza è al campione 0

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const V = (x, z) => new THREE.Vector3(x, 0, z);

// ---------- strade ----------
// Ogni strada è una fila di punti a circa 2 metri, con la metà larghezza w. closed: gira in tondo.
function addStreet(streets, pts, w, closed = false) {
  const n = pts.length;
  const side = pts.map((p, i) => {   // direzione di lato, per disegnare a una certa distanza dal centro
    const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return [-(b.z - a.z) / L, (b.x - a.x) / L];
  });
  const s = { pts, side, w, closed };
  streets.push(s);
  return s;
}
const line = (a, b) => { const n = Math.max(2, Math.round(a.distanceTo(b) / 2)); return Array.from({ length: n + 1 }, (_, i) => a.clone().lerp(b, i / n)); };

// Distanza dal bordo della strada più vicina: negativa sull'asfalto. skip: una strada da non contare.
function edge(streets, x, z, skip = null) {
  let best = Infinity;
  for (const s of streets) {
    if (s === skip) continue;
    for (const p of s.pts) best = Math.min(best, Math.hypot(p.x - x, p.z - z) - s.w);
  }
  return best;
}

// Striscia lungo una strada, tra due distanze dal centro. gap: quanto stare lontani dalle altre strade. on(i): quali tratti disegnare.
function strip(group, streets, s, d0, d1, y0, y1, color, gap = null, on = null) {
  const n = s.pts.length, pos = [];
  const at = (i, d, y) => [s.pts[i].x + s.side[i][0] * d, y, s.pts[i].z + s.side[i][1] * d];
  for (let i = 0; i < (s.closed ? n : n - 1); i++) {
    if (on && !on(i)) continue;
    const j = (i + 1) % n, a = at(i, d0, y0), b = at(i, d1, y1), c = at(j, d0, y0), d = at(j, d1, y1);
    if (gap !== null && edge(streets, (a[0] + d[0]) / 2, (a[2] + d[2]) / 2, s) < gap) continue;
    pos.push(...a, ...b, ...c, ...c, ...b, ...d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  group.add(new THREE.Mesh(g, new THREE.MeshToonMaterial({ color, side: THREE.DoubleSide })));
}

function drawStreet(group, streets, s, k) {
  const y = 0.03 + k * 0.003;
  strip(group, streets, s, -s.w, s.w, y, y, 0x4b4f58);
  for (const q of [-1, 1]) {
    strip(group, streets, s, q * s.w, q * s.w, 0, CURB, 0xe8e4da, 0.3);                     // cordolo
    strip(group, streets, s, q * s.w, q * (s.w + SIDE), CURB, CURB, 0xc9c3b5, 0.3);         // marciapiede
    strip(group, streets, s, q * (s.w - 0.45), q * (s.w - 0.3), 0.06, 0.06, 0xf5f0e0, 1.5); // riga di bordo
  }
  strip(group, streets, s, -0.1, 0.1, 0.06, 0.06, 0xf5f0e0, 2.5, (i) => i % 4 < 2);          // mezzeria
  if (s.closed) return;
  // Strisce pedonali ai due capi, appena fuori dall'incrocio.
  for (const list of [s.pts.keys(), [...s.pts.keys()].reverse()]) {
    const i = [...list].find((m) => edge(streets, s.pts[m].x, s.pts[m].z, s) > 2.2);
    if (i === undefined) continue;
    const a = s.pts[i], [nx, nz] = s.side[i];
    for (let d = -s.w + 1; d <= s.w - 1; d += 1.3) {
      const bar = M.mesh(new THREE.PlaneGeometry(0.65, 2.6), 0xf5f0e0, a.x + nx * d, 0.062, a.z + nz * d, { outline: false });
      bar.rotation.set(-Math.PI / 2, 0, Math.atan2(-nz, nx));
      group.add(bar);
    }
  }
}

// ---------- palazzi ----------
// Un ingombro girato: centro, mezze misure e angolo (come rotation.y).
const local = (b, x, z) => { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot); return [dx * c - dz * s, dx * s + dz * c]; };
const corners = (b) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0], [0, 0]].map(([i, j]) => { const c = Math.cos(b.rot), s = Math.sin(b.rot), x = i * b.hw, z = j * b.hd; return [b.x + x * c + z * s, b.z - x * s + z * c]; });
const inside = (b, x, z, m) => { const [u, v] = local(b, x, z); return Math.abs(u) < b.hw + m && Math.abs(v) < b.hd + m; };
function fits(streets, blocks, b) {
  const pts = corners(b);
  return pts.every(([x, z]) => edge(streets, x, z) > SIDE + 0.2)
    && !blocks.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < 30 && (pts.some(([x, z]) => inside(o, x, z, 0.3)) || corners(o).some(([x, z]) => inside(b, x, z, 0.3))));
}

// Tiene un'auto fuori dai palazzi: di striscio si scivola lungo il muro, di muso ci si ferma.
// Restituisce la forza del colpo, da 0 a 1.
export function hitCity(car) {
  const R = 1.3;
  let hit = 0;
  for (const b of blocksNear(car)) {
    const [u, v] = local(b, car.x, car.z), cu = Math.max(-b.hw, Math.min(b.hw, u)), cv = Math.max(-b.hd, Math.min(b.hd, v)), d = Math.hypot(u - cu, v - cv);
    if (d >= R) continue;
    // Finita dentro il palazzo (molto veloce): esce dal lato più vicino.
    const [nu, nv, push] = d > 1e-6 ? [(u - cu) / d, (v - cv) / d, R - d] : b.hw - Math.abs(u) < b.hd - Math.abs(v) ? [Math.sign(u) || 1, 0, b.hw - Math.abs(u) + R] : [0, Math.sign(v) || 1, b.hd - Math.abs(v) + R];
    const [nx, nz] = back(b, nu, nv), way = Math.sign(car.v) || 1, fx = -Math.sin(car.h) * way, fz = -Math.cos(car.h) * way;
    car.x += nx * push;
    car.z += nz * push;
    const into = Math.max(0, -(fx * nx + fz * nz));
    hit = Math.max(hit, into * Math.min(1, Math.abs(car.v) / 20));
    car.v *= 1 - 0.75 * into * into;
    // Il muso si gira lungo il muro.
    car.h += Math.sign(fz * nx - fx * nz) * into * 0.035;
  }
  return hit;
}
const back = (b, u, v) => { const c = Math.cos(b.rot), s = Math.sin(b.rot); return [u * c + v * s, -u * s + v * c]; };
let city = null;
const blocksNear = (car) => city.blocks.filter((b) => Math.abs(b.x - car.x) < 20 && Math.abs(b.z - car.z) < 20);
// Metri fuori dall'asfalto più vicino (negativi sulla strada).
export const offRoad = (x, z) => edge(city.streets, x, z);

// ---------- percorsi di gara ----------
// Un percorso è un giro chiuso di TRACK_N campioni, con direzioni e curve: race.js li tratta tutti allo stesso modo.
const headsOf = (pts) => pts.map((a, i) => { const b = pts[(i + 1) % pts.length]; return Math.atan2(-(b.x - a.x), -(b.z - a.z)); });
function makeTrack(name, points, target) {
  const curve = new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.5), len = curve.getLength();
  const samples = curve.getSpacedPoints(TRACK_N).slice(0, TRACK_N), heads = headsOf(samples), ds = len / TRACK_N;
  // Curve: dove si gira di oltre ~20 gradi in 24 metri.
  const far = Math.max(4, Math.round(24 / ds)), corners = [];
  let inC = false, start = 0, sum = 0;
  for (let i = 0; i < TRACK_N; i++) {
    const t = wrapAngle(heads[(i + far) % TRACK_N] - heads[i]);
    if (Math.abs(t) > 0.35) {
      if (!inC) { inC = true; start = i; sum = 0; }
      sum += t;
    } else if (inC) {
      inC = false;
      corners.push({ i: start, dir: Math.sign(sum) });
    }
  }
  return { name, samples, heads, ds, corners, len: Math.round(len), laps: Math.max(1, Math.round(target / len)) };
}
// Giro tra due strade a raggiera: un arco dell'anello, dentro fino alla piazza, mezza piazza, e fuori di nuovo.
function wedge(ring, mid, a, b) {
  const pts = [], R = 10, ang = (p) => Math.atan2(p.z - mid.z, p.x - mid.x);
  for (let k = 0; k < (b - a + TRACK_N) % TRACK_N; k += 2) pts.push(ring[(a + k) % TRACK_N]);
  const A = ring[a], B = ring[b], inner = (p) => mid.clone().lerp(p, R / mid.distanceTo(p));
  pts.push(...line(B, inner(B)));
  const turn = wrapAngle(ang(A) - ang(B)), n = Math.max(2, Math.round(Math.abs(turn) * 5));
  for (let k = 1; k < n; k++) pts.push(V(mid.x + Math.cos(ang(B) + (turn * k) / n) * R, mid.z + Math.sin(ang(B) + (turn * k) / n) * R));
  pts.push(...line(inner(A), A).slice(0, -1));
  // Gli spigoli degli incroci si arrotondano facendo la media con i vicini.
  let out = new THREE.CatmullRomCurve3(pts, true).getSpacedPoints(240).slice(0, 240);
  for (let k = 0; k < 5; k++) out = out.map((p, i) => p.clone().add(out[(i + 239) % 240]).add(out[(i + 1) % 240]).multiplyScalar(1 / 3));
  return out;
}

// Frecce sul lato esterno delle curve, e striscione alla partenza. Restituisce il gruppo da togliere a gara finita.
export function dressTrack(track) {
  const g = new THREE.Group();
  for (const { i, dir } of track.corners) {
    const k = (i + Math.round(14 / track.ds)) % TRACK_N, p = track.samples[k], h = track.heads[i], sx = Math.cos(h), sz = -Math.sin(h);   // destra di chi arriva
    let off = 7.4;
    while (off < 16 && offRoad(p.x + sx * dir * off, p.z + sz * dir * off) < 0.8) off += 0.6;
    const sign = M.makeBillboard(dir > 0 ? '◀ ◀ ◀' : '▶ ▶ ▶', 3.4, 1, '#d62828', '#ffffff', 120);
    sign.position.set(p.x + sx * dir * off, 1.5, p.z + sz * dir * off);
    sign.rotation.y = h;
    sign.material.side = THREE.DoubleSide;
    g.add(sign);
  }
  city.gate.visible = true;
  city.gate.position.copy(track.samples[0]);
  city.gate.rotation.y = track.heads[0];
  city.group.add(g);
  return g;
}

export function buildCity(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const cps = [[0, -120], [90, -130], [140, -60], [110, 0], [160, 70], [90, 120], [0, 100], [-60, 140], [-130, 60], [-110, -40], [-160, -110], [-60, -160]]
    .map(([x, z]) => V(ORIGIN.x + x * 0.7, ORIGIN.z + z * 0.7));
  const curve = new THREE.CatmullRomCurve3(cps, true, 'catmullrom', 0.5);
  const samples = curve.getSpacedPoints(TRACK_N).slice(0, TRACK_N);
  const heads = headsOf(samples);
  // Anello, piazza al centro, cinque strade a raggiera e tre traverse.
  const streets = [], mid = V(ORIGIN.x, ORIGIN.z);
  addStreet(streets, samples, 6.2, true);
  addStreet(streets, Array.from({ length: 32 }, (_, i) => V(mid.x + Math.cos(i * Math.PI / 16) * 10, mid.z + Math.sin(i * Math.PI / 16) * 10)), 4.5, true);
  const spokes = [0.35, 1.6, 2.85, 4.1, 5.35].map((a) => samples.reduce((best, s) => { const off = (p) => Math.abs(wrapAngle(Math.atan2(p.z - mid.z, p.x - mid.x) - a)); return off(s) < off(best) ? s : best; }));
  for (const end of spokes) addStreet(streets, line(mid.clone().lerp(end, 10 / mid.distanceTo(end)), end), 5);
  const half = spokes.map((s) => mid.clone().lerp(s, 0.56));
  for (const i of [0, 2, 3]) addStreet(streets, line(half[i], half[i + 1]), 4.5);

  const ground = M.mesh(new THREE.PlaneGeometry(900, 900), 0xa79d84, 0, 0, 0, { outline: false });
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(ORIGIN.x, -0.01, 0);
  group.add(ground);
  const paint = new THREE.Group();
  streets.forEach((s, k) => drawStreet(paint, streets, s, k));
  M.bake(paint).children.forEach((m) => { m.material.side = THREE.DoubleSide; });   // le strisce non hanno un verso
  group.add(paint);
  const statue = M.makeDecor('fontana');
  statue.position.copy(mid);
  statue.scale.setScalar(2);
  group.add(statue);

  let seed = 7;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const palette = [0xe7b96b, 0xf0a7a0, 0xf4e3a1, 0xc97c5d, 0x8fb7c9, 0xd9c6a5, 0xb9d3a0];
  const blocks = [{ x: mid.x, z: mid.z, hw: 2, hd: 2, rot: 0 }], extras = new THREE.Group();

  // Il garage, sull'anello poco prima della partenza.
  const ids = spokes.map((p) => samples.indexOf(p));
  const home = { i: HOME_AT, ...homeSpot(streets[0], HOME_AT, streets, blocks, heads) };
  group.add(makeHome(home));

  // Palazzi lungo le strade, con le tende dei negozi verso il marciapiede; più lontano, altri a riempire l'orizzonte.
  const put = (b, h, awning) => {
    if (!fits(streets, blocks, b)) return;
    blocks.push(b);
    const m = M.makeBuilding(b.hw * 2, h, b.hd * 2, palette[Math.floor(rnd() * palette.length)]);
    m.position.set(b.x, h / 2, b.z);
    m.rotation.y = b.rot;
    group.add(m);
    if (!awning) return;
    const t = M.mesh(new THREE.BoxGeometry(1.1, 0.12, b.hd * 1.5), [0xd62828, 0x1f6f8b, 0x2a9d5c, 0xe0a030][Math.floor(rnd() * 4)], 0, 0, 0, { outline: false }), [x, z] = back(b, awning * (b.hw + 0.5), 0);
    t.position.set(b.x + x, 3.1, b.z + z);
    t.rotation.set(0, b.rot, 0);
    extras.add(t);
  };
  for (const s of streets) {
    for (let i = 3; i < s.pts.length; i += 7) {
      for (const q of [-1, 1]) {
        const hw = 4 + rnd() * 1.5, hd = 5 + rnd() * 1.6, off = q * (s.w + SIDE + 0.5 + hw), [nx, nz] = s.side[i];
        // Con rot = atan2(-nz, nx) l'asse x del palazzo punta nella direzione di lato della strada.
        put({ x: s.pts[i].x + nx * off, z: s.pts[i].z + nz * off, hw, hd, rot: Math.atan2(-nz, nx) }, 10 + rnd() * 16, rnd() < 0.55 ? -q : 0);
      }
    }
  }
  for (let gx = -210; gx <= 210; gx += 30) for (let gz = -210; gz <= 210; gz += 30) {
    const b = { x: ORIGIN.x + gx + (rnd() - 0.5) * 8, z: ORIGIN.z + gz + (rnd() - 0.5) * 8, hw: 5 + rnd() * 4, hd: 5 + rnd() * 4, rot: 0 };
    if (edge(streets, b.x, b.z) > 18) put(b, 14 + rnd() * 26, 0);
  }

  // Lampioni e alberi sul marciapiede.
  for (const s of streets) {
    for (let i = 5; i < s.pts.length; i += 11) {
      const q = i % 2 ? 1 : -1, x = s.pts[i].x + s.side[i][0] * q * (s.w + 1.7), z = s.pts[i].z + s.side[i][1] * q * (s.w + 1.7);
      if (edge(streets, x, z, s) < SIDE) continue;
      const o = i % 3 ? M.makeTree() : M.makeLamp();
      o.position.set(x, CURB, z);
      extras.add(o);
    }
  }
  // Traguardo: striscione a scacchi da un marciapiede all'altro.
  const gate = new THREE.Group(), flag = M.canvasTex(1024, 128, (c, w, h) => {
    for (let x = 0; x < w / 32; x++) for (let y = 0; y < 4; y++) { c.fillStyle = (x + y) % 2 ? '#1b1420' : '#ffffff'; c.fillRect(x * 32, y * 32, 32, 32); }
    c.fillStyle = '#d62828'; c.fillRect(w / 2 - 230, 0, 460, h);
    c.fillStyle = '#ffffff'; c.font = 'bold 84px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.fillText('PARTENZA', w / 2, 94);
  }).tex;
  for (const q of [-7.4, 7.4]) gate.add(M.mesh(new THREE.BoxGeometry(0.4, 7, 0.4), 0xd62828, q, 3.5, 0));
  for (const q of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(14.6, 1.8), new THREE.MeshBasicMaterial({ map: flag })); m.position.set(0, 6, q * 0.05); if (q < 0) m.rotation.y = Math.PI; gate.add(m); }
  gate.visible = false;   // compare quando si accetta una gara (dressTrack)
  group.add(M.bake(extras), gate);

  const xs = samples.map((s) => s.x), zs = samples.map((s) => s.z);
  const bbox = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  // Percorsi, dal più facile ai vicoli. Il secondo numero è quanto si corre in tutto, circa.
  // pace: dove le curve sono strette anche il rivale va più piano.
  const tracks = [makeTrack('Giro largo', cps, 1500)];
  for (const [name, a, b] of [['Lungomare e piazza', 0, 2], ['Quartieri alti', 2, 4], ['Porto e vicoli', 3, 0], ['Vicoli stretti', 1, 2], ['Salita della stazione', 4, 1]]) tracks.push(makeTrack(name, wedge(samples, mid, ids[a], ids[b]), 1300));
  for (const t of tracks) t.pace = t.name === 'Vicoli stretti' ? 0.9 : t.name === 'Giro largo' ? 1 : 0.97;
  city = { group, samples, heads, bbox, streets, blocks, home, tracks, gate };
  return city;
}

// Dove sta il garage: sul lato della strada dove c'è posto. door: il punto davanti al portone, sulla carreggiata.
function homeSpot(s, i, streets, blocks, heads) {
  const [nx, nz] = s.side[i], p = s.pts[i];
  const at = (q) => { const off = q * (s.w + SIDE + 5.8); return { x: p.x + nx * off, z: p.z + nz * off, hw: 5, hd: 7, rot: Math.atan2(-nz, nx), q }; };
  const b = [at(1), at(-1)].find((o) => fits(streets, blocks, o)) || at(1);
  blocks.push(b);
  return { block: b, x: p.x + nx * b.q * (s.w - 2.4), z: p.z + nz * b.q * (s.w - 2.4), h: heads[i] };
}
// Il vostro garage visto dalla strada: portone aperto, tegole, insegna e un cerchio dove fermarsi.
function makeHome({ block: b, x, z }) {
  const g = new THREE.Group(), box = new THREE.Group(), front = -b.q * b.hw;
  box.add(M.mesh(new THREE.BoxGeometry(b.hw * 2, 4.4, b.hd * 2), 0xffe2a8, 0, 2.2, 0), M.mesh(new THREE.BoxGeometry(b.hw * 2 + 0.3, 0.5, b.hd * 2 + 0.3), 0xd62828, 0, 4.3, 0));
  box.add(M.mesh(new THREE.BoxGeometry(b.hw * 2 + 1, 0.5, b.hd * 2 + 1), 0xc0573a, 0, 4.8, 0), M.mesh(new THREE.BoxGeometry(b.hw + 1, 0.5, b.hd * 2), 0xc0573a, 0, 5.3, 0));
  box.add(M.mesh(new THREE.BoxGeometry(0.1, 3, 5), 0x2b2d33, front, 1.5, 0, { outline: false }));
  const sign = M.makeBillboard('GARAGE', 4.4, 0.95, '#d62828', '#ffd23f', 130);
  sign.position.set(front * 1.03, 3.65, 0);
  sign.rotation.y = (front > 0 ? 1 : -1) * Math.PI / 2;
  box.add(sign);
  box.position.set(b.x, 0, b.z);
  box.rotation.y = b.rot;
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3, 36), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.8 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.08, z);
  g.add(box, ring);
  return g;
}
