import * as THREE from 'three';
import * as M from './models.js';

export const TRACK_N = 360;
export const ORIGIN = { x: 400, z: 0 };

// ---------- LAYOUT: il locale di partenza è descritto qui; gli ampliamenti sono in EXTRA, più sotto ----------
// Comprando un ampliamento, LAYOUT.bays, LAYOUT.shelves e LAYOUT.bounds crescono durante la partita.
//
//   zona scarico | strada in alto  ------------------------- fork (x 47)
//   magazzino  (x -12..30, z -18.4..-11)                        |
//   officina | passaggio | negozio | posti in alto | lisca      | strada a destra
//   (x -12..1)  (1..6)    (6..20)    (20..32)     (36..41)       |
//            cortile (z 1.5..13.6)                              |
//   marciapiede, arco al neon (x 8.5..17.5) ------- strada in basso
export const LAYOUT = {
  // Dove possono camminare i giocatori: muri, recinti e strade li fermano prima (OBST).
  bounds: { minX: -11.2, maxX: 41, minZ: -25.4, maxZ: 13.5 },
  // Ponti: 'main' = auto da corsa, 'cust...' = auto dei clienti.
  bays: [
    { id: 'main', x: -7.5, z: -4 },
    { id: 'cust', x: -3.5, z: -4 },
  ],
  desks: [
    { id: 'market', x: -10.2, z: -6.5 },
    { id: 'black', x: -10.2, z: 0.5 },
  ],
  cousin: { x: -7.6, z: 2.2 },
  counter: { x: 17.6, z: -0.6 },        // girato verso l'ingresso (-x)
  counterStand: { x: 16, z: -0.6 },     // dove sta chi è al banco
  // Scaffali del negozio. rot = 0 -> fronte verso +z; rot = -PI/2 -> fronte verso -x.
  shelves: [
    { id: 's1', x: 9, z: -10.2, rot: 0 },
    { id: 's2', x: 12.6, z: -10.2, rot: 0 },
    { id: 's3', x: 16.2, z: -10.2, rot: 0 },
  ],
  bowl: { x: -9.5, z: 5.6 },
  hatch: { x: 0, z: -14.6 },            // botola nel magazzino: ci si cammina sopra
  safe: { x: 19.35, z: -3.2 },
  board: { x: -4.5, z: -10.6 },
  window: { x: 14.2, z: 1.5 },          // vetrina del negozio, sul cortile
  shopDoor: { x: 8.5, z: 2.6 },         // appena fuori dalla porta del negozio
  arch: { x: 13, z: 13.6, w: 9.4 },     // ingresso principale
  switch: { x: 7, z: 13.25 },           // interruttore dell'insegna
  plants: [{ x: -11, z: 10.1 }, { x: 19.3, z: 0.9 }, { x: 4.2, z: 12.9 }, { x: 19.6, z: 13 }],
  calendars: [
    { x: -9, z: -10.65, color: 0xd94f3d },
    { x: -1.2, z: -10.65, color: 0x2e86de },
    { x: 6.9, z: -10.65, color: 0x27ae60 },
  ],
};

// Posti auto. kind: 'shop' per chi compra, 'wait' a lisca per chi aspetta un ponte, 'vip' per boss e carabinieri.
export const STALLS = [
  ...[12.6, 15.55, 18.5].map((x, i) => ({ id: `f${i}`, kind: 'shop', area: 'front', x, z: 4.5, h: 0 })),
  ...[21.7, 24.7, 27.7, 30.7].map((x, i) => ({ id: `n${i}`, kind: 'shop', area: 'north', x, z: -8, h: 0 })),
  ...[9.2, 5.5, 1.8, -1.9, -5.6].map((z, i) => ({ id: `w${i}`, kind: 'wait', area: 'wait', x: 38.2, z, h: -Math.PI / 4 })),
  { id: 'vip', kind: 'vip', area: 'vip', x: 24, z: 12.3, h: -Math.PI / 2 },
];

// ---------- ampliamenti (stessi id di UPGRADES in catalog.js) ----------
const EXTRA = {
  scaffale4: { shelves: [{ id: 's4', x: 10.4, z: -5.4, rot: 0 }] },
  scaffale5: { shelves: [{ id: 's5', x: 14.2, z: -5.4, rot: 0 }] },
  capannone: { bays: [{ id: 'cust2', x: -15.2, z: -4 }] },
  sala: {
    shelves: [
      { id: 's6', x: 23, z: -10.2, rot: 0 },
      { id: 's7', x: 26.8, z: -10.2, rot: 0 },
    ],
  },
  ponte3: { bays: [{ id: 'cust3', x: -19.2, z: -4 }] },
  scaffali89: {
    shelves: [
      { id: 's8', x: 29.3, z: -4.5, rot: -Math.PI / 2 },
      { id: 's9', x: 25, z: 0.9, rot: Math.PI },
    ],
  },
  ripiani: {},
  insegna: {},
};

// Dove comincia la giornata ogni giocatore: nel cortile, in riga, rivolti verso l'arco da accendere.
export const START_HEADING = -2.43;
export const playerStart = (i) => ({ x: 6.6 - 1.5 * i, z: 2.8 + 1.3 * i });

// Punto davanti a uno scaffale, dove ci si mette per interagire.
export function shelfStand(s) {
  const fx = Math.sin(s.rot), fz = Math.cos(s.rot);
  return { x: s.x + fx * 1.0, z: s.z + fz * 1.0 };
}

// Ingombri a scatola (x0,x1,z0,z1). players: ferma solo i giocatori e Fanta (sono i confini con la strada).
export const OBST = [];
const addWallBox = (x0, x1, z0, z1, players = false) => {
  const b = { x0, x1, z0, z1, players };
  OBST.push(b);
  return b;
};
const addBox = (cx, cz, hx, hz) => addWallBox(cx - hx, cx + hx, cz - hz, cz + hz);

// Punti d'interazione (raggio in metri).
export const SPOTS = [
  { id: 'market', x: -8.4, z: -6.5, r: 1.9 },
  { id: 'black', x: -8.4, z: 0.5, r: 1.9 },
  { id: 'counter', x: LAYOUT.counterStand.x, z: LAYOUT.counterStand.z, r: 1.9 },
  { id: 'bowl', x: LAYOUT.bowl.x, z: LAYOUT.bowl.z + 1.2, r: 1.9 },
  { id: 'window', x: LAYOUT.window.x - 1.2, z: 0.2, r: 1.5 },   // solo quando la vetrina è rotta
  { id: 'hatch', x: LAYOUT.hatch.x, z: LAYOUT.hatch.z, r: 1.5 },
  { id: 'safe', x: LAYOUT.safe.x - 1, z: LAYOUT.safe.z, r: 1.4 },
  { id: 'switch', x: LAYOUT.switch.x, z: LAYOUT.switch.z - 1, r: 1.8 },
];

function placeBay(b) {
  addBox(b.x, b.z, 1.4, 2.8);
  SPOTS.push({ id: `bay:${b.id}`, x: b.x, z: 0.4, r: 2.4 });
}
function placeShelf(s) {
  const quarter = Math.abs(Math.abs(s.rot) - Math.PI / 2) < 0.01;
  quarter ? addBox(s.x, s.z, 0.35, 1.3) : addBox(s.x, s.z, 1.3, 0.35);
  const st = shelfStand(s);
  SPOTS.push({ id: `shelf:${s.id}`, x: st.x, z: st.z, r: 1.6 });
}
LAYOUT.bays.forEach(placeBay);
LAYOUT.shelves.forEach(placeShelf);
for (const d of LAYOUT.desks) addBox(d.x, d.z, 0.6, 0.9);
addBox(LAYOUT.counter.x + 0.25, LAYOUT.counter.z, 0.8, 1.6);
addBox(LAYOUT.safe.x, LAYOUT.safe.z, 0.4, 0.45);
addBox(LAYOUT.switch.x, LAYOUT.switch.z, 0.3, 0.2);
for (const p of LAYOUT.plants) addBox(p.x, p.z, 0.35, 0.35);

// Scaffali del magazzino, lungo il muro in fondo. Si riempiono da soli con la merce in giacenza.
const RACKS = [4.5, 7.7, 10.9, 14.1, 17.3, 20.5, 23.7].map((x) => ({ x, z: -17.8, rot: 0 }));
for (const r of RACKS) addBox(r.x, r.z, 1.3, 0.35);

// Confini con la strada: l'arco, l'uscita e la zona di scarico.
addWallBox(8.3, 17.7, 13.5, 14, true);
addWallBox(41.2, 41.6, -11, -7.8, true);
addWallBox(2, 2.4, -26, -18.4, true);

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

// Striscia piatta lungo il percorso chiuso.
function ribbon(pts, halfW, y, color) {
  const n = pts.length;
  const pos = new Float32Array(n * 6);
  const idx = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    const p = pts[i];
    let tx = b.x - a.x;
    let tz = b.z - a.z;
    const L = Math.hypot(tx, tz) || 1;
    tx /= L;
    tz /= L;
    const nx = -tz * halfW;
    const nz = tx * halfW;
    pos.set([p.x + nx, y, p.z + nz, p.x - nx, y, p.z - nz], i * 6);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    idx.push(2 * i, 2 * j, 2 * i + 1, 2 * i + 1, 2 * j, 2 * j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshToonMaterial({ color, side: THREE.DoubleSide }));
}

// ---------- muri ----------
const WALL = 0xf3e6c8, H = 4;
const RED = 0xd62828, BLUE = 0x1f6f8b, OCHRE = 0xe0a030;   // fascia in alto: officina, negozio, magazzino

// Muro con porte. along: 'x' o 'z'; at: dove sta sull'altro asse; gaps: [da, a] di ogni porta.
// Restituisce mesh e ingombri, per poterlo togliere quando si allarga da quella parte.
function wall(group, along, at, from, to, color, gaps = []) {
  const made = { meshes: [], boxes: [] };
  const block = (a, b, y0, y1, c, t) => {
    const len = b - a, mid = (a + b) / 2, y = (y0 + y1) / 2;
    const m = along === 'x'
      ? M.mesh(new THREE.BoxGeometry(len, y1 - y0, t), c, mid, y, at, { outline: c === WALL })
      : M.mesh(new THREE.BoxGeometry(t, y1 - y0, len), c, at, y, mid, { outline: c === WALL });
    group.add(m);
    made.meshes.push(m);
  };
  let a = from;
  for (const [g0, g1] of [...gaps, [to, to]]) {
    if (g0 > a) {
      block(a, g0, 0, H, WALL, 0.4);
      made.boxes.push(along === 'x' ? addWallBox(a, g0, at - 0.2, at + 0.2) : addWallBox(at - 0.2, at + 0.2, a, g0));
    }
    if (g1 > g0) block(g0, g1, 2.9, H, WALL, 0.4);   // sopra la porta
    a = g1;
  }
  block(from, to, H - 0.45, H + 0.05, color, 0.5);
  return made;
}

function removeWall(group, w) {
  for (const m of w.meshes) group.remove(m);
  for (const b of w.boxes) OBST.splice(OBST.indexOf(b), 1);
}

// Muretto del cortile.
function fence(group, along, at, from, to) {
  const len = to - from, mid = (from + to) / 2;
  const size = along === 'x' ? [len, 0.9, 0.3] : [0.3, 0.9, len];
  const cap = along === 'x' ? [len + 0.1, 0.12, 0.42] : [0.42, 0.12, len + 0.1];
  const [x, z] = along === 'x' ? [mid, at] : [at, mid];
  group.add(M.mesh(new THREE.BoxGeometry(...size), 0xe8dcc0, x, 0.45, z), M.mesh(new THREE.BoxGeometry(...cap), 0xb5653a, x, 0.95, z, { outline: false }));
  along === 'x' ? addWallBox(from, to, at - 0.2, at + 0.2) : addWallBox(at - 0.2, at + 0.2, from, to);
}

// Pavimenti: officina grigio-sabbia, negozio azzurro, magazzino cemento.
const GARAGE_FLOOR = 0xd8c7a0, SHOP_FLOOR = 0xbfd8e6, STORE_FLOOR = 0xb9b4a8;
function floor(group, x0, x1, z0, z1, color, y = 0) {
  const m = M.mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), color, (x0 + x1) / 2, y, (z0 + z1) / 2, { outline: false });
  m.rotation.x = -Math.PI / 2;
  group.add(m);
  return m;
}

function drawBay(group, b) {
  const bay = M.makeBay();
  bay.position.set(b.x, 0, b.z);
  group.add(bay);
}
function drawShelf(group, s) {
  const sh = M.makeShelf();
  sh.position.set(s.x, 0, s.z);
  sh.rotation.y = s.rot;
  group.add(sh);
  return { id: s.id, x: s.x, z: s.z, rot: s.rot, group: sh };
}
function drawCalendar(group, c) {
  const cal = M.makeCalendar(c.color);
  cal.position.set(c.x, 2.2, c.z);
  group.add(cal);
}
function drawSign(group, text, color, x, z, rotY) {
  const tex = M.canvasTex(512, 128, (c, w, h) => {
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffd23f';
    c.font = 'bold 64px Trebuchet MS, sans-serif';
    c.textAlign = 'center';
    c.fillText(text, w / 2, 86);
  }).tex;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), new THREE.MeshBasicMaterial({ map: tex }));
  m.position.set(x, 3.3, z);
  m.rotation.y = rotY;
  group.add(m);
}

// Muri che spariscono quando si allarga da quella parte, e righe dei posti in alto.
const open = {};

// Muri e pavimenti nuovi di ogni ampliamento. Ponti e scaffali li aggiunge buildUpgrade.
const WORKS = {
  // A ovest dell'officina: si passa da un portone nel vecchio muro, tra il PC nero e la ciotola.
  capannone(group) {
    removeWall(group, open.west);
    wall(group, 'z', -12, -11, 11, RED, [[6, 10.6]]);
    floor(group, -22, -12, -11, 11, GARAGE_FLOOR);
    wall(group, 'z', -22, -11, 11, RED);
    wall(group, 'x', -11, -22, -12, RED);
    wall(group, 'x', 11, -22, -12, RED);
    drawCalendar(group, { x: -17.2, z: -10.65, color: 0xe67e22 });
    LAYOUT.bounds.minX = -21.2;
  },
  // A est del negozio: prende il posto dei parcheggi in alto.
  sala(group) {
    removeWall(group, open.east);
    group.remove(open.stalls);
    for (let i = STALLS.length - 1; i >= 0; i--) if (STALLS[i].area === 'north') STALLS.splice(i, 1);
    wall(group, 'z', 20, -11, 1.5, BLUE, [[-8.5, -4.5]]);
    floor(group, 20, 30, -11, 1.5, SHOP_FLOOR);
    wall(group, 'z', 30, -11, 1.5, BLUE);
    wall(group, 'x', 1.5, 20, 30, BLUE);
  },
  // Sul marciapiede, vicino all'incrocio.
  insegna(group) {
    const totem = M.makeTotem();
    totem.position.set(39, 0, 15.6);
    totem.rotation.y = -0.5;
    group.add(totem);
  },
};

// Costruisce un ampliamento già pagato. Restituisce gli scaffali nuovi, da collegare allo stato.
export function buildUpgrade(group, id) {
  const { bays = [], shelves = [] } = EXTRA[id];
  if (WORKS[id]) WORKS[id](group);
  for (const b of bays) {
    LAYOUT.bays.push(b);
    placeBay(b);
    drawBay(group, b);
  }
  return shelves.map((s) => {
    LAYOUT.shelves.push(s);
    placeShelf(s);
    return drawShelf(group, s);
  });
}

// ---------- esterno ----------
// Riga dipinta a terra.
function stripe(group, x0, z0, x1, z1, w, color = 0xf5f0e0, y = 0.012) {
  const m = M.mesh(new THREE.PlaneGeometry(w, Math.hypot(x1 - x0, z1 - z0)), color, (x0 + x1) / 2, y, (z0 + z1) / 2, { outline: false });
  m.rotation.set(-Math.PI / 2, 0, Math.atan2(x1 - x0, z1 - z0));
  group.add(m);
}
// Freccia a terra; h come le auto (0 = verso -z).
function paintArrow(group, x, z, h) {
  const s = new THREE.Shape([[-0.16, -1.1], [0.16, -1.1], [0.16, 0.2], [0.5, 0.2], [0, 1.1], [-0.5, 0.2], [-0.16, 0.2]].map(([a, b]) => new THREE.Vector2(a, b)));
  const m = M.mesh(new THREE.ShapeGeometry(s), 0xf5f0e0, x, 0.012, z, { outline: false });
  m.rotation.set(-Math.PI / 2, 0, h);
  group.add(m);
}
function dashes(group, x0, z0, x1, z1) {
  const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
  for (let d = 1; d < len - 2; d += 5) stripe(group, x0 + ux * d, z0 + uz * d, x0 + ux * (d + 2.4), z0 + uz * (d + 2.4), 0.22, 0xf5f0e0, -0.02);
}

function buildOutside(group) {
  const g = new THREE.Group();
  const ASPHALT = 0x6f737b, ROAD = 0x4b4f58, PAVE = 0xc9c3b5;
  floor(g, -120, 130, -90, 90, 0xb3a98f, -0.08);
  // Strade: in alto fino alla zona di scarico, a destra, in basso.
  floor(g, 2, 130, -26, -18.6, ROAD, -0.04);
  floor(g, 43, 51, -18.6, 17.4, ROAD, -0.04);
  floor(g, -120, 51, 17.4, 25.4, ROAD, -0.04);
  dashes(g, 4, -22.3, 128, -22.3);
  dashes(g, 47, -18, 47, 17);
  dashes(g, 44, 21.4, -118, 21.4);
  // Marciapiedi e passi carrabili.
  floor(g, -60, 43, 13.6, 17.4, PAVE, -0.01);
  floor(g, 41.4, 43, -18.6, 17.4, PAVE, -0.012);
  floor(g, -60, 51, 25.4, 28, PAVE, -0.01);
  floor(g, 51, 53.5, -18.6, 28, PAVE, -0.012);
  floor(g, 8.5, 17.5, 13.5, 17.4, ASPHALT, -0.005);
  floor(g, 41.3, 43, -11, -7.8, ASPHALT, -0.005);
  // Cortile, passaggio e zona di scarico.
  floor(g, 1, 41.4, -11, 13.6, ASPHALT, -0.02);
  floor(g, -12, 2, -26, -18.4, 0x8b8f96, -0.01);
  for (let x = -11; x < 1; x += 1.6) stripe(g, x, -25.4, x + 1.1, -24.2, 0.35, 0xffd23f);
  stripe(g, 1.8, -26, 1.8, -18.6, 0.25, 0xffd23f);

  // Posti auto: davanti al negozio, a lisca lungo la strada, posto "riservato" lungo il muretto.
  for (const x of [11.1, 14.08, 17.02, 20]) stripe(g, x, 2.3, x, 6.8, 0.14);
  for (let i = 0; i <= 5; i++) {
    const z = 11.05 - 3.7 * i;
    stripe(g, 36.4, z + 1.85, 40.1, z - 1.85, 0.14);
  }
  for (const [x0, z0, x1, z1] of [[21.4, 11, 26.6, 11], [21.4, 11, 21.4, 13.4], [26.6, 11, 26.6, 13.4]]) stripe(g, x0, z0, x1, z1, 0.14, 0xffd23f);
  // Senso di marcia.
  for (const [x, z, h] of [[15.2, 12, 0], [25, 9.4, -Math.PI / 2], [34, 3, 0], [34, -5, 0], [38.5, -9.4, -Math.PI / 2], [10.9, 12, Math.PI], [5, 8, Math.PI / 2], [26, 7.4, Math.PI / 2]]) paintArrow(g, x, z, h);
  stripe(g, 8.6, 13.3, 12.8, 13.3, 0.3);

  // Recinto del cortile e della zona di scarico.
  fence(g, 'z', 1, 11.2, 13.8);
  fence(g, 'x', 13.6, 1, 8.1);
  fence(g, 'x', 13.6, 17.9, 41.6);
  fence(g, 'z', 41.4, -7.8, 13.6);
  fence(g, 'x', -11, 30.2, 41.6);
  fence(g, 'z', -12, -26, -18.6);
  fence(g, 'x', -26, -12, 2);

  for (const [x, z] of [[2.2, 12.6], [28.6, 12.7], [40.5, 12.6], [32.2, -10.2], [-11.2, -25.2], [-20, 15.5], [52.3, 0]]) {
    const lamp = M.makeLamp();
    lamp.position.set(x, 0, z);
    g.add(lamp);
  }
  for (const [x, z] of [[-28, 15.6], [-10, 15.6], [30, 15.6], [42.3, 4], [42.3, -15], [-30, 26.8], [-8, 26.8], [14, 26.8], [36, 26.8], [52.4, 12], [52.4, -12]]) {
    const tree = M.makeTree();
    tree.position.set(x, 0, z);
    g.add(tree);
  }
  // Panchina e bidoni: il passaggio deve sembrare usato.
  g.add(M.mesh(new THREE.BoxGeometry(0.5, 0.1, 1.8), 0x9c6b3c, 1.6, 0.5, -5.5), M.mesh(new THREE.BoxGeometry(0.4, 0.45, 1.5), 0x5b6b7a, 1.6, 0.22, -5.5, { outline: false }));
  addBox(1.6, -5.5, 0.3, 0.9);
  for (const [x, z, c] of [[5.3, -9.9, 0x2a9d8f], [4.4, -10, 0x566573]]) {
    g.add(M.mesh(new THREE.CylinderGeometry(0.36, 0.3, 1, 12), c, x, 0.5, z));
    addBox(x, z, 0.34, 0.34);
  }

  // Palazzi attorno, dall'altra parte delle strade.
  const palette = [0xe7b96b, 0xf0a7a0, 0xf4e3a1, 0xc97c5d, 0x8fb7c9, 0xd9c6a5, 0xb9d3a0];
  const block = (x, z, w, d, h, i) => {
    const b = M.makeBuilding(w, h, d, palette[i % palette.length]);
    b.position.set(x, h / 2, z);
    g.add(b);
  };
  for (let i = 0; i < 12; i++) block(-68 + i * 12, 35 + (i % 3) * 1.5, 10.6, 11, 11 + ((i * 7) % 5) * 3.2, i);
  for (let i = 0; i < 4; i++) block(61 + (i % 2), -9 + i * 11.5, 12, 10, 12 + ((i * 5) % 4) * 4, i + 3);
  for (let i = 0; i < 15; i++) block(-68 + i * 12, -37 - (i % 2) * 2, 10.6, 12, 12 + ((i * 11) % 6) * 3, i + 1);
  for (let i = 0; i < 3; i++) block(-34, -14 + i * 11.5, 9, 10, 9 + i * 4, i + 5);
  group.add(M.bake(g));

  // Righe dei posti in alto: spariscono con la seconda sala.
  open.stalls = new THREE.Group();
  for (const x of [20.3, 23.2, 26.2, 29.2, 32.2]) stripe(open.stalls, x, -10.6, x, -5.8, 0.14);
  group.add(M.bake(open.stalls));
}

export function buildGarage(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // Officina: portone sul cortile e porta sul passaggio.
  floor(group, -12, 1, -11, 11, GARAGE_FLOOR);
  wall(group, 'x', -11, -12, 1, RED);
  wall(group, 'x', 11, -12, 1, RED);
  wall(group, 'z', 1, -11, 11, RED, [[-1.8, 0.4], [5.5, 10.5]]);
  open.west = wall(group, 'z', -12, -11, 11, RED);
  // Negozio: porta sul passaggio, di fronte a quella dell'officina, e porta sul cortile.
  floor(group, 6, 20, -11, 1.5, SHOP_FLOOR);
  wall(group, 'z', 6, -11, 1.5, BLUE, [[-1.8, 0.4]]);
  wall(group, 'x', 1.5, 6, 20, BLUE, [[7, 10]]);
  open.east = wall(group, 'z', 20, -11, 1.5, BLUE);
  // Magazzino: porta sul passaggio e porta verso la zona di scarico.
  floor(group, -12, 30, -18.4, -11, STORE_FLOOR);
  wall(group, 'x', -11, 1, 30, OCHRE, [[2.2, 4.8]]);
  wall(group, 'x', -18.4, -12, 30, OCHRE, [[-7, -3]]);
  wall(group, 'z', -12, -18.4, -11, OCHRE);
  wall(group, 'z', 30, -18.4, -11, OCHRE);

  drawSign(group, 'OFFICINA', '#d62828', 1.3, 8, Math.PI / 2);
  drawSign(group, 'NEGOZIO', '#1f6f8b', 8.5, 1.8, 0);
  drawSign(group, 'MAGAZZINO', '#a8701c', 3.5, -10.7, 0);
  drawSign(group, 'SCARICO MERCI', '#a8701c', -5, -18.7, Math.PI);

  for (const c of LAYOUT.calendars) drawCalendar(group, c);
  const board = M.makeCounterBoard();
  board.position.set(LAYOUT.board.x, 2.6, LAYOUT.board.z);
  group.add(board);

  const kb = () => M.mesh(new THREE.BoxGeometry(0.7, 0.03, 0.25), 0x444850, 0, 0.88, -0.3);
  const monTitles = { market: ['MERCATO NORMALE', '#1f6f8b'], black: ['MERCATO NERO', '#5a1020'] };
  for (const d of LAYOUT.desks) {
    const desk = M.makeDesk();
    desk.position.set(d.x, 0, d.z);
    desk.rotation.y = -Math.PI / 2;
    const [title, col] = monTitles[d.id];
    const mon = M.makeMonitor(title, col);
    mon.position.set(0, 0, 0.3);
    desk.add(mon, kb());
    group.add(desk);
  }

  const cousin = M.makeCousin();
  cousin.position.set(LAYOUT.cousin.x, 0, LAYOUT.cousin.z);
  cousin.rotation.y = Math.PI / 2;
  group.add(cousin);

  const counter = M.makeCounter();
  counter.position.set(LAYOUT.counter.x, 0, LAYOUT.counter.z);
  counter.rotation.y = -Math.PI / 2;
  group.add(counter);

  for (const b of LAYOUT.bays) drawBay(group, b);
  const shelves = LAYOUT.shelves.map((s) => drawShelf(group, s));

  const win = M.makeWindow();
  win.position.set(LAYOUT.window.x, 0, LAYOUT.window.z);
  group.add(win);
  const fish = M.makeFish();
  fish.position.set(LAYOUT.counter.x - 0.1, 1.1, LAYOUT.counter.z + 0.7);
  group.add(fish);

  const hatch = M.makeHatch();
  hatch.position.set(LAYOUT.hatch.x, 0, LAYOUT.hatch.z);
  group.add(hatch);
  const safe = M.makeSafe();
  safe.position.set(LAYOUT.safe.x, 0, LAYOUT.safe.z);
  group.add(safe);

  const bowl = M.makeBowl();
  bowl.position.set(LAYOUT.bowl.x, 0, LAYOUT.bowl.z);
  group.add(bowl);

  for (const p of LAYOUT.plants) {
    const pl = M.makePlant();
    pl.position.set(p.x, 0, p.z);
    group.add(pl);
  }

  for (const r of RACKS) drawShelf(group, r);
  const spots = RACKS.flatMap((r) => M.SHELF_TOP.flatMap((y) => [-0.85, 0, 0.85].map((dx) => ({ x: r.x + dx, y, z: r.z + 0.05 }))));
  const stock = M.makeStock(spots);
  group.add(stock);

  buildOutside(group);

  const arch = M.makeArch(LAYOUT.arch.w);
  arch.position.set(LAYOUT.arch.x, 0, LAYOUT.arch.z);
  group.add(arch);
  const sw = M.makeSwitch();
  sw.position.set(LAYOUT.switch.x, 0, LAYOUT.switch.z);
  group.add(sw);

  return { group, board, shelves, cousin, fish, win, arch, sw, stock };
}

export function buildCity(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const cps = [[0, -120], [90, -130], [140, -60], [110, 0], [160, 70], [90, 120], [0, 100], [-60, 140], [-130, 60], [-110, -40], [-160, -110], [-60, -160]]
    .map(([x, z]) => new THREE.Vector3(ORIGIN.x + x * 0.7, 0, ORIGIN.z + z * 0.7));
  const curve = new THREE.CatmullRomCurve3(cps, true, 'catmullrom', 0.5);
  const samples = curve.getSpacedPoints(TRACK_N).slice(0, TRACK_N);
  const ds = curve.getLength() / TRACK_N;

  const heads = new Float64Array(TRACK_N);
  for (let i = 0; i < TRACK_N; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % TRACK_N];
    heads[i] = Math.atan2(-(b.x - a.x), -(b.z - a.z));
  }

  // Curve: dove il tracciato gira di oltre ~20 gradi in 12 campioni.
  const corners = [];
  let inC = false, start = 0, sum = 0;
  for (let i = 0; i < TRACK_N; i++) {
    const t = wrapAngle(heads[(i + 12) % TRACK_N] - heads[i]);
    if (Math.abs(t) > 0.35) {
      if (!inC) { inC = true; start = i; sum = 0; }
      sum += t;
    } else if (inC) {
      inC = false;
      corners.push({ i: start, dir: Math.sign(sum) });
    }
  }

  const ground = M.mesh(new THREE.PlaneGeometry(900, 900), 0x9a9079, 0, 0, 0, { outline: false });
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(ORIGIN.x, -0.01, 0);
  group.add(ground);

  group.add(ribbon(samples, 6.6, 0.025, 0xe9e2cf));
  group.add(ribbon(samples, 6.2, 0.03, 0x4b4f58));
  for (let i = 0; i < TRACK_N; i += 9) {
    const s = samples[i];
    const dash = M.mesh(new THREE.BoxGeometry(0.25, 0.02, 2.5), 0xf5f0e0, s.x, 0.05, s.z, { outline: false });
    dash.rotation.y = heads[i];
    group.add(dash);
  }

  // Palazzi sulla griglia, lontano dalla strada.
  let seed = 7;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const palette = [0xe7b96b, 0xf0a7a0, 0xf4e3a1, 0xc97c5d, 0x8fb7c9, 0xd9c6a5, 0xb9d3a0];
  for (let gx = -300; gx <= 300; gx += 28) {
    for (let gz = -300; gz <= 300; gz += 28) {
      const cx = ORIGIN.x + gx + (rnd() - 0.5) * 8;
      const cz = ORIGIN.z + gz + (rnd() - 0.5) * 8;
      let minD = Infinity;
      for (let i = 0; i < TRACK_N; i += 2) {
        const s = samples[i];
        const d = Math.hypot(s.x - cx, s.z - cz);
        if (d < minD) minD = d;
      }
      if (minD < 22) continue;
      const w = 8 + rnd() * 7, d = 8 + rnd() * 7, h = 10 + rnd() * 26;
      const b = M.makeBuilding(w, h, d, palette[Math.floor(rnd() * palette.length)]);
      b.position.set(cx, h / 2, cz);
      group.add(b);
    }
  }

  // Lampioni e alberi ai lati della strada.
  for (let i = 0; i < TRACK_N; i += 24) {
    const s = samples[i];
    const n = samples[(i + 1) % TRACK_N];
    const tx = n.x - s.x, tz = n.z - s.z;
    const L = Math.hypot(tx, tz) || 1;
    const nx = -tz / L, nz = tx / L;
    const lamp = M.makeLamp();
    lamp.position.set(s.x + nx * 8.5, 0, s.z + nz * 8.5);
    group.add(lamp);
    if (i % 48 === 0) {
      const tree = M.makeTree();
      tree.position.set(s.x - nx * 9, 0, s.z - nz * 9);
      group.add(tree);
    }
  }

  const bbox = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (const s of samples) {
    bbox.minX = Math.min(bbox.minX, s.x);
    bbox.maxX = Math.max(bbox.maxX, s.x);
    bbox.minZ = Math.min(bbox.minZ, s.z);
    bbox.maxZ = Math.max(bbox.maxZ, s.z);
  }

  return { group, samples, ds, heads, corners, bbox };
}
