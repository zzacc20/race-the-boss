import * as THREE from 'three';
import * as M from './models.js';

export const TRACK_N = 360;
export const ORIGIN = { x: 400, z: 0 };

// ---------- LAYOUT: il locale di partenza è descritto qui; gli ampliamenti sono in EXTRA, più sotto ----------
// Comprando un ampliamento, LAYOUT.bays, LAYOUT.shelves e LAYOUT.bounds crescono durante la partita.
//
//   zona scarico | strada in alto (z -31..-20.6) ------------------------------- incrocio
//   magazzino  (x -20..39, z -20..-11)                                              |
//   officina  | passaggio | negozio | lotto libero |  corsie   | attesa | uscita -> | strada a destra
//   (x -20..0)  (0..7)      (7..25)    (25..39)      (41..50)   (53..57)            | (x 62..72)
//     z -11..13             z -11..3  una fila di posti dritti davanti (z 6.6)      |
//   aiuole da arredare (z 17..22), arco al neon (x 4.5..17.5, z 22) -- strada in basso (z 27..37)
export const LAYOUT = {
  // Dove possono camminare i giocatori: muri, recinti e strade li fermano prima (OBST).
  bounds: { minX: -19.2, maxX: 61.4, minZ: -30.4, maxZ: 21.5 },
  // Ponti: 'main' = auto da corsa, 'cust...' = auto dei clienti.
  bays: [
    { id: 'main', x: -14, z: -4.5 },
    { id: 'cust', x: -7, z: -4.5 },
  ],
  cousin: { x: -3.4, z: -14 },          // dove aspetta il cugino, in magazzino, quando lo si chiama
  cousinFrom: { x: -18.5, z: -29 },     // arriva dalla zona di scarico
  counter: { x: 22, z: -1.4 },          // girato verso l'ingresso (-x)
  counterStand: { x: 20.3, z: -1.2 },   // davanti al banco
  till: { x: 23.15, z: -1.4 },          // dietro al banco: chi batte gli scontrini
  // Fila alla cassa, dal primo all'ultimo.
  queue: [{ x: 20.7, z: -2.7 }, { x: 19.6, z: -3.2 }, { x: 18.5, z: -3.4 }, { x: 17.4, z: -3.4 }, { x: 16.3, z: -3.4 }],
  // Scaffali del negozio. rot = 0 -> fronte verso +z; rot = -PI/2 -> fronte verso -x.
  shelves: [
    { id: 's1', x: 10, z: -10.2, rot: 0 },
    { id: 's2', x: 14, z: -10.2, rot: 0 },
    { id: 's3', x: 18, z: -10.2, rot: 0 },
  ],
  bowl: { x: 21.9, z: 1.3 },            // in negozio, di fianco alla cassa
  hatch: { x: 1, z: -15.5 },            // botola nel magazzino: ci si cammina sopra
  safe: { x: 24.2, z: -4.4 },
  store: { x: -2.7, z: -17.9 },         // dove si sistemano i pacchi
  board: { x: -10.5, z: -10.75 },
  calendar: { x: -3.5, z: -10.75 },
  window: { x: 10.7, z: 3 },            // vetrina del negozio, sul cortile
  shopDoor: { x: 15.7, z: 4.3 },        // appena fuori dalla porta del negozio
  arch: { x: 11, z: 22, w: 13 },        // ingresso principale
  switch: { x: 2.8, z: 21.5 },          // interruttore dell'insegna
  sidewalk: 24.5,                       // z del marciapiede, da dove arriva chi è a piedi
  plants: [{ x: -1, z: -10.2 }, { x: 24.2, z: 2.2 }, { x: 0.9, z: 14 }, { x: 19, z: 21.2 }],
  watchers: [{ x: 13, z: 4.2, h: Math.PI - 0.5 }, { x: 18.6, z: 4.2, h: Math.PI + 0.5 }],   // i due «clienti» del boss
  // Dove guardano i carabinieri.
  checkCar: [{ x: -14, z: 0.2 }, { x: -12.4, z: 0.7 }],
  checkParts: [{ x: 6.3, z: -18 }, { x: 7.9, z: -17.8 }],
  fires: [[-3, 2], [-10.5, 2], [-17, 3], [-3, -8], [-10.5, 8], [-3, 8.5], [-18, -9], [-10.5, -8.5], [-17.5, 9], [-6, 5]],
  // Dove gironzola Fanta: officina (due volte), negozio, passaggio, cortile, magazzino.
  roam: [[-18, -1, -10, 12], [-18, -1, -10, 12], [8, 24, -10, 2], [1, 6, -10, 3], [2, 56, 4.5, 21], [-18, 36, -18, -12]],
  // Pacchi lasciati dal furgone, lungo il muro del magazzino.
  drops: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ x: -5.6 + 1.35 * i, z: -21.5 })),
  overview: { x: 19, y: 62, z: 44 },
};

// Corsie (centro), usate dalle auto (traffic.js) e dalle frecce a terra. Si tiene la destra.
export const LANE = {
  enter: 14, leave: 8,            // x: sotto l'arco, dentro e fuori
  west: 11.5, east: 15,           // z: cortile, verso l'officina e verso l'uscita
  down: 43, up: 47.5,             // x: a destra, verso l'officina e verso l'uscita
  exit: -8.5,                     // z: via di uscita
  bayIn: 5.5, bayOut: 10,         // z: dentro l'officina
  right: 64.5, bottom: 29.5, top: -28.5, topEast: -23.2,   // strade
};

// Posti auto, tutti dritti. kind: 'shop' per chi compra, 'wait' per chi aspetta un ponte, 'vip' per boss e carabinieri.
export const STALLS = [
  ...[21.5, 25.1, 28.7, 32.3, 35.9, 39.5].map((x, i) => ({ id: `f${i}`, kind: 'shop', x, z: 6.6, h: 0 })),
  ...[11.5, 7.9, 4.3, 0.7, -2.9].map((z, i) => ({ id: `w${i}`, kind: 'wait', x: 55, z, h: -Math.PI / 2 })),
  { id: 'vip', kind: 'vip', x: 31, z: 17.4, h: -Math.PI / 2 },
];

// Dove non si possono piazzare oggetti (decor.js): corsie, porte, lotto della seconda sala. [x0, x1, z0, z1]
export const KEEP_CLEAR = [
  [4.5, 18.2, 3, 22], [0, 50.5, 9, 16.6], [41, 62, -11.5, 16.6], [26, 36.5, 16, 18.8], [0.8, 4.5, 2.5, 13.5], [19.4, 41.6, 4, 9],
  [25, 39, -11.5, 3.4], [4, 160, -31, -20], [-40, 1.5, 1.2, 13], [0, 7, -2.6, 1.6], [1.4, 6.2, -13, -9], [-14, -6, -31, -18], [-20, 4, -31, -20.5],
];

// ---------- ampliamenti (stessi id di UPGRADES in catalog.js) ----------
const EXTRA = {
  scaffale4: { shelves: [{ id: 's4', x: 11.5, z: -5.6, rot: 0 }] },
  scaffale5: { shelves: [{ id: 's5', x: 16, z: -5.6, rot: 0 }] },
  capannone: { bays: [{ id: 'cust2', x: -21, z: -4.5 }] },
  sala: {
    shelves: [
      { id: 's6', x: 28.5, z: -10.2, rot: 0 },
      { id: 's7', x: 33, z: -10.2, rot: 0 },
    ],
  },
  ponte3: { bays: [{ id: 'cust3', x: -28, z: -4.5 }] },
  scaffali89: {
    shelves: [
      { id: 's8', x: 38.2, z: -4, rot: -Math.PI / 2 },
      { id: 's9', x: 32, z: 2.3, rot: Math.PI },
    ],
  },
  ripiani: {},
  insegna: {},
};

// Dove comincia la giornata ogni giocatore: nel cortile, in riga, rivolti verso l'arco da accendere.
export const START_HEADING = -2.84;
export const playerStart = (i) => ({ x: 5.6 - 1.3 * i, z: 4.6 + 0.5 * i });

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
export const addBox = (cx, cz, hx, hz) => addWallBox(cx - hx, cx + hx, cz - hz, cz + hz);
export function removeBox(b) {
  const i = OBST.indexOf(b);
  if (i >= 0) OBST.splice(i, 1);
}

// Punti d'interazione (raggio in metri). Pacchi e oggetti piazzati aggiungono i loro durante la partita.
export const SPOTS = [
  { id: 'cousin', x: LAYOUT.cousin.x, z: LAYOUT.cousin.z + 1, r: 1.9 },   // solo quando c'è
  { id: 'counter', x: LAYOUT.counterStand.x, z: LAYOUT.counterStand.z, r: 1.8 },
  { id: 'till', x: LAYOUT.till.x, z: LAYOUT.till.z, r: 1.1 },
  { id: 'bowl', x: LAYOUT.bowl.x - 0.2, z: LAYOUT.bowl.z + 0.3, r: 1.2 },
  { id: 'window', x: LAYOUT.window.x, z: 1.7, r: 1.5 },   // solo quando la vetrina è rotta
  { id: 'hatch', x: LAYOUT.hatch.x, z: LAYOUT.hatch.z, r: 1.5 },
  { id: 'safe', x: LAYOUT.safe.x - 1, z: LAYOUT.safe.z, r: 1.3 },
  { id: 'switch', x: LAYOUT.switch.x, z: LAYOUT.switch.z - 1, r: 1.8 },
  { id: 'store', x: LAYOUT.store.x, z: LAYOUT.store.z, r: 2.6 },          // solo con un pacco in mano
  // Facciate da imbiancare: solo dopo aver comprato la vernice.
  { id: 'paint:officina', x: 1.3, z: -6, r: 2 },
  { id: 'paint:negozio', x: 12.9, z: 4.4, r: 1.6 },
  { id: 'paint:magazzino', x: 0.5, z: -22.6, r: 2.2 },
];

function placeBay(b) {
  addBox(b.x, b.z, 1.4, 2.8);
  SPOTS.push({ id: `bay:${b.id}`, x: b.x, z: b.z + 4.4, r: 2.9 });
}
function placeShelf(s) {
  const quarter = Math.abs(Math.abs(s.rot) - Math.PI / 2) < 0.01;
  quarter ? addBox(s.x, s.z, 0.35, 1.3) : addBox(s.x, s.z, 1.3, 0.35);
  const st = shelfStand(s);
  SPOTS.push({ id: `shelf:${s.id}`, x: st.x, z: st.z, r: 1.6 });
}
LAYOUT.bays.forEach(placeBay);
LAYOUT.shelves.forEach(placeShelf);
addBox(LAYOUT.counter.x, LAYOUT.counter.z, 0.6, 1.75);           // banco...
addBox(LAYOUT.counter.x + 2.2, LAYOUT.counter.z, 0.3, 1.7);      // ...e mobile alle spalle
addBox(LAYOUT.safe.x, LAYOUT.safe.z, 0.4, 0.45);
addBox(LAYOUT.switch.x, LAYOUT.switch.z, 0.3, 0.2);
for (const p of LAYOUT.plants) addBox(p.x, p.z, 0.35, 0.35);

// Scaffali del magazzino, lungo il muro in fondo. Si riempiono da soli con la merce in giacenza.
const RACKS = [-4.5, -0.9, 2.7, 6.3, 9.9, 13.5, 17.1, 20.7].map((x) => ({ x, z: -19.4, rot: 0 }));
for (const r of RACKS) addBox(r.x, r.z, 1.3, 0.35);

// Confini con la strada: l'arco, la via di uscita e la zona di scarico.
addWallBox(4.7, 17.3, 21.9, 22.4, true);
addWallBox(61.5, 62, -11.5, -5.2, true);
addWallBox(4, 4.4, -31, -20, true);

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
const WALL = 0xd6c6a0, H = 4;                              // intonaco vecchio: si imbianca (setPaint)
const RED = 0xd62828, BLUE = 0x1f6f8b, OCHRE = 0xe0a030;   // fascia in alto: officina, negozio, magazzino

// Facciate: muri di ogni edificio, colore nuovo e macchie da coprire.
const FACADES = {
  officina: { band: RED, fresh: 0xffe2a8, meshes: [], stains: [] },
  negozio: { band: BLUE, fresh: 0xe4f4ff, meshes: [], stains: [] },
  magazzino: { band: OCHRE, fresh: 0xffd3b0, meshes: [], stains: [] },
};
const paintLevel = { officina: 0, negozio: 0, magazzino: 0 };
const OLD = new THREE.Color(WALL), NEW = new THREE.Color();

// k da 0 (intonaco vecchio) a 1 (imbiancato).
export function setPaint(id, k) {
  const f = FACADES[id];
  paintLevel[id] = k;
  NEW.set(f.fresh);
  for (const m of f.meshes) m.material.color.copy(OLD).lerp(NEW, k);
  f.stains.forEach((s, i) => { s.visible = (i + 0.5) / f.stains.length > k; });
}

// Macchia d'umido su un muro. rotY come i cartelli.
function stain(group, id, x, y, z, rotY, s) {
  const g = new THREE.Group();
  for (const [dx, dy, r, c] of [[0, 0, 0.5, 0xa8946b], [0.42, -0.18, 0.34, 0xb5a27a], [-0.36, 0.2, 0.3, 0x9a875f]]) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r * s, 9), new THREE.MeshToonMaterial({ color: c }));
    m.position.set(dx * s, dy * s, r * 0.01);
    g.add(m);
  }
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  group.add(g);
  FACADES[id].stains.push(g);
}

// Muro con porte. along: 'x' o 'z'; at: dove sta sull'altro asse; gaps: [da, a] di ogni porta.
// Restituisce mesh e ingombri, per poterlo togliere quando si allarga da quella parte.
function wall(group, along, at, from, to, color, gaps = []) {
  const made = { meshes: [], boxes: [] };
  const id = Object.keys(FACADES).find((k) => FACADES[k].band === color), facade = FACADES[id];
  const block = (a, b, y0, y1, c, t) => {
    const len = b - a, mid = (a + b) / 2, y = (y0 + y1) / 2;
    const m = along === 'x'
      ? M.mesh(new THREE.BoxGeometry(len, y1 - y0, t), c, mid, y, at, { outline: c === WALL })
      : M.mesh(new THREE.BoxGeometry(t, y1 - y0, len), c, at, y, mid, { outline: c === WALL });
    group.add(m);
    made.meshes.push(m);
    if (c === WALL) facade.meshes.push(m);
  };
  let a = from;
  for (const [g0, g1] of [...gaps, [to, to]]) {
    if (g0 > a) {
      block(a, g0, 0, H, WALL, 0.4);
      made.boxes.push(along === 'x' ? addWallBox(a, g0, at - 0.2, at + 0.2) : addWallBox(at - 0.2, at + 0.2, a, g0));
    }
    if (g1 > g0) block(g0, g1, 3.1, H, WALL, 0.4);   // sopra la porta
    a = g1;
  }
  block(from, to, H - 0.45, H + 0.05, color, 0.5);
  setPaint(id, paintLevel[id]);
  return made;
}

function removeWall(group, w) {
  for (const m of w.meshes) group.remove(m);
  for (const b of w.boxes) removeBox(b);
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
  m.position.set(x, 3.45, z);
  m.rotation.y = rotY;
  group.add(m);
  return m;
}

// Muri e oggetti che spariscono quando si allarga da quella parte.
const open = {};

// Muri e pavimenti nuovi di ogni ampliamento. Ponti e scaffali li aggiunge buildUpgrade.
const WORKS = {
  // A ovest dell'officina: il vecchio muro sparisce e resta un unico ambiente.
  capannone(group) {
    removeWall(group, open.west);
    floor(group, -36, -20, -11, 13, GARAGE_FLOOR);
    wall(group, 'z', -36, -11, 13, RED);
    wall(group, 'x', -11, -36, -20, RED);
    wall(group, 'x', 13, -36, -20, RED);
    LAYOUT.bounds.minX = -35.2;
  },
  // A est del negozio, sul lotto libero: anche qui nessun muro in mezzo.
  sala(group) {
    removeWall(group, open.east);
    group.remove(open.lot);
    floor(group, 25, 39, -11, 3, SHOP_FLOOR);
    wall(group, 'z', 39, -11, 3, BLUE);
    wall(group, 'x', 3, 25, 39, BLUE);
  },
  // Sul marciapiede, vicino all'incrocio.
  insegna(group) {
    const totem = M.makeTotem();
    totem.position.set(56, 0, 24.5);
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
function dashes(group, x0, z0, x1, z1, y = -0.02) {
  const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
  for (let d = 1; d < len - 2; d += 5) stripe(group, x0 + ux * d, z0 + uz * d, x0 + ux * (d + 2.4), z0 + uz * (d + 2.4), 0.22, 0xf5f0e0, y);
}

// Cortile: asfalto vecchio, oppure nuovo con il lavoro 'asfalto' (decor.js).
const ASPHALT = 0x6f737b, ASPHALT_NEW = 0x43474f;
let yard = null;
export const setAsphalt = (fresh) => { yard.material.color.set(fresh ? ASPHALT_NEW : ASPHALT); };

function buildOutside(group) {
  const g = new THREE.Group();
  const ROAD = 0x4b4f58, PAVE = 0xc9c3b5;
  const PI = Math.PI;
  floor(g, -150, 160, -110, 110, 0xb3a98f, -0.08);
  // Strade: in alto fino alla zona di scarico, a destra, in basso. Due corsie larghe 5 metri.
  floor(g, 4, 160, -31, -20.6, ROAD, -0.04);
  floor(g, 62, 72, -20.6, 27, ROAD, -0.04);
  floor(g, -150, 72, 27, 37, ROAD, -0.04);
  dashes(g, 6, -25.8, 158, -25.8);
  dashes(g, 67, -20, 67, 27);
  dashes(g, 62, 32, -148, 32);
  // Marciapiedi e passi carrabili.
  floor(g, -80, 62, 22, 27, PAVE, -0.01);
  floor(g, 58, 62, -20.6, 27, PAVE, -0.012);
  floor(g, 39, 58, -20.6, -11.5, 0x9db27c, -0.014);
  floor(g, -80, 72, 37, 39.6, PAVE, -0.01);
  floor(g, 72, 74.6, -20.6, 39.6, PAVE, -0.012);
  floor(g, 4.8, 17.2, 21.8, 27, ASPHALT, -0.005);
  // Aiuole lungo il muretto: il posto giusto per fontana, panchine e statua.
  for (const [x0, x1, z0] of [[18.6, 26.5, 17.2], [26.5, 36, 19.2], [36, 57.8, 17.2]]) floor(g, x0, x1, z0, 21.9, 0x9db27c, -0.006);
  floor(g, 57.8, 62, -11.5, -5.2, ASPHALT, -0.005);
  // Zona di scarico.
  floor(g, -20, 4, -31, -20, 0x8b8f96, -0.01);
  for (let x = -19; x < 3; x += 1.6) stripe(g, x, -30.4, x + 1.1, -29.4, 0.35, 0xffd23f);
  stripe(g, 3.8, -31, 3.8, -20.6, 0.25, 0xffd23f);
  for (const [x0, z0, x1, z1] of [[-6.4, -20.7, -6.4, -22.3], [3.2, -20.7, 3.2, -22.3], [-6.4, -22.3, 3.2, -22.3]]) stripe(g, x0, z0, x1, z1, 0.14, 0xffd23f);

  // Posti auto: davanti al negozio, in attesa lungo il muretto a destra, posto "riservato" in basso.
  for (let i = 0; i <= 6; i++) stripe(g, 19.7 + 3.6 * i, 4.1, 19.7 + 3.6 * i, 9, 0.14);
  for (let i = 0; i <= 5; i++) stripe(g, 52.5, 13.3 - 3.6 * i, 57.6, 13.3 - 3.6 * i, 0.14);
  for (const [x0, z0, x1, z1] of [[28.4, 16.3, 33.6, 16.3], [28.4, 16.3, 28.4, 18.7], [33.6, 16.3, 33.6, 18.7]]) stripe(g, x0, z0, x1, z1, 0.14, 0xffd23f);
  // Corsie e senso di marcia.
  dashes(g, 19.5, 13.25, 42, 13.25, 0.012);
  dashes(g, 45.25, 12, 45.25, -5, 0.012);
  for (const [x, z, h] of [
    [LANE.enter, 20, 0], [LANE.leave, 20, PI], [24, LANE.east, -PI / 2], [38, LANE.east, -PI / 2], [30, LANE.west, PI / 2], [3, LANE.bayIn, PI / 2], [3, LANE.bayOut, -PI / 2],
    [LANE.up, 9, 0], [LANE.up, -1, 0], [LANE.down, 5, PI], [54, LANE.exit, -PI / 2], [59.5, LANE.exit, -PI / 2],
  ]) paintArrow(g, x, z, h);
  stripe(g, 5, 21.6, 10.8, 21.6, 0.3);
  stripe(g, 57.7, -11, 57.7, -5.8, 0.3);

  // Recinto del cortile e della zona di scarico.
  fence(g, 'z', 0, 13.2, 22.2);
  fence(g, 'x', 22, 0, 4.1);
  fence(g, 'x', 22, 17.9, 58.2);
  fence(g, 'z', 58, -5.2, 22);
  fence(g, 'x', -5.2, 58, 61.6);
  fence(g, 'x', -11.6, 39.2, 61.6);
  fence(g, 'z', -20, -31, -20.2);
  fence(g, 'x', -31, -20, 4);

  for (const [x, z] of [[20.4, 21.3], [45, 21.3], [57.2, 15.5], [41, -10.8], [-19.2, -30.2], [-26, 24.5], [73.3, 0], [5.8, 2.2]]) {
    const lamp = M.makeLamp();
    lamp.position.set(x, 0, z);
    g.add(lamp);
  }
  for (const [x, z] of [[-36, 24.6], [-12, 24.6], [26, 24.6], [42, 24.6], [60, 8], [60, -16], [44, -16], [52, -15], [-38, 38.4], [-10, 38.4], [16, 38.4], [44, 38.4], [73.4, 16], [73.4, -14]]) {
    const tree = M.makeTree();
    tree.position.set(x, 0, z);
    g.add(tree);
  }
  // Panchina e bidoni: il passaggio deve sembrare usato.
  g.add(M.mesh(new THREE.BoxGeometry(0.5, 0.1, 1.8), 0x9c6b3c, 6.2, 0.5, -5.5), M.mesh(new THREE.BoxGeometry(0.4, 0.45, 1.5), 0x5b6b7a, 6.2, 0.22, -5.5, { outline: false }));
  addBox(6.2, -5.5, 0.3, 0.9);
  for (const [x, z, c] of [[6.3, -9.9, 0x2a9d8f], [6.3, -8.9, 0x566573]]) {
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
  for (let i = 0; i < 15; i++) block(-90 + i * 12, 47 + (i % 3) * 1.5, 10.6, 11, 11 + ((i * 7) % 5) * 3.2, i);
  for (let i = 0; i < 5; i++) block(82 + (i % 2), -12 + i * 11.5, 12, 10, 12 + ((i * 5) % 4) * 4, i + 3);
  for (let i = 0; i < 18; i++) block(-90 + i * 12, -42 - (i % 2) * 2, 10.6, 12, 12 + ((i * 11) % 6) * 3, i + 1);
  for (let i = 0; i < 4; i++) block(-50, -18 + i * 11.5, 9, 10, 9 + i * 4, i + 5);
  group.add(M.bake(g));
  // Asfalto di cortile e passaggio: a parte, perché si può rifare.
  yard = floor(group, 0, 58, -11.5, 22, ASPHALT, -0.02);

  // Lotto libero accanto al negozio: prato e cartello, finché non ci si costruisce.
  open.lot = new THREE.Group();
  floor(open.lot, 25.2, 39, -11, 3, 0x9db27c, -0.005);
  for (const [x, z] of [[28, -8.6], [36.4, -7.4], [31.5, -3.5]]) {
    const t = M.makeTree();
    t.position.set(x, 0, z);
    t.scale.setScalar(0.8);
    open.lot.add(t);
  }
  const sale = drawSign(open.lot, 'IN VENDITA', '#1f6f8b', 32, 2.4, 0);
  sale.position.y = 1.7;
  for (const x of [30.5, 33.5]) open.lot.add(M.mesh(new THREE.BoxGeometry(0.12, 1.5, 0.12), 0x7a5230, x, 0.75, 2.32));
  group.add(open.lot);
}

export function buildGarage(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const PI = Math.PI;

  // Officina: portone largo sul cortile e porta sul passaggio.
  floor(group, -20, 0, -11, 13, GARAGE_FLOOR);
  wall(group, 'x', -11, -20, 0, RED);
  wall(group, 'x', 13, -20, 0, RED);
  wall(group, 'z', 0, -11, 13, RED, [[-2, 1], [3.2, 12.2]]);
  open.west = wall(group, 'z', -20, -11, 13, RED);
  // Negozio: porta sul passaggio, di fronte a quella dell'officina, e porta sul cortile.
  floor(group, 7, 25, -11, 3, SHOP_FLOOR);
  wall(group, 'z', 7, -11, 3, BLUE, [[-2, 1]]);
  wall(group, 'x', 3, 7, 25, BLUE, [[14, 17.5]]);
  open.east = wall(group, 'z', 25, -11, 3, BLUE);
  // Magazzino: porta sul passaggio e portone verso la zona di scarico.
  floor(group, -20, 39, -20, -11, STORE_FLOOR);
  wall(group, 'x', -11, 0, 39, OCHRE, [[2, 5.5]]);
  wall(group, 'x', -20, -20, 39, OCHRE, [[-13, -7]]);
  wall(group, 'z', -20, -20, -11, OCHRE);
  wall(group, 'z', 39, -20, -11, OCHRE);

  // Macchie d'umido, finché non si imbianca.
  for (const [z, y, s] of [[-8.6, 1.2, 1.1], [-5.4, 2.3, 0.9], [-3.2, 0.9, 0.8], [2, 1.4, 0.7]]) stain(group, 'officina', 0.22, y, z, PI / 2, s);
  for (const [x, y, s] of [[8.2, 1, 0.9], [13, 2.1, 0.7], [19.4, 1.3, 1.1], [22.6, 2.3, 0.9]]) stain(group, 'negozio', x, y, 3.22, 0, s);
  for (const [x, y, s] of [[-17.5, 1.5, 1.1], [-4.6, 2.3, 0.9], [-1, 1.3, 1.1], [2.4, 2.1, 0.8]]) stain(group, 'magazzino', x, y, -20.22, PI, s);

  drawSign(group, 'OFFICINA', '#d62828', 0.3, 7.7, PI / 2);
  drawSign(group, 'NEGOZIO', '#1f6f8b', 15.75, 3.3, 0);
  drawSign(group, 'MAGAZZINO', '#a8701c', 3.75, -10.7, 0);
  drawSign(group, 'SCARICO MERCI', '#a8701c', -10, -20.3, PI);

  const calendar = M.makeCalendar();
  calendar.position.set(LAYOUT.calendar.x, 1.95, LAYOUT.calendar.z);
  group.add(calendar);
  const board = M.makeCounterBoard();
  board.position.set(LAYOUT.board.x, 2.6, LAYOUT.board.z);
  group.add(board);

  const counter = M.makeCounter();
  counter.position.set(LAYOUT.counter.x, 0, LAYOUT.counter.z);
  counter.rotation.y = -PI / 2;
  group.add(counter);

  for (const b of LAYOUT.bays) drawBay(group, b);
  const shelves = LAYOUT.shelves.map((s) => drawShelf(group, s));

  const win = M.makeWindow();
  win.position.set(LAYOUT.window.x, 0, LAYOUT.window.z);
  group.add(win);
  const fish = M.makeFish();
  fish.position.set(LAYOUT.counter.x - 0.1, 1.12, LAYOUT.counter.z - 0.9);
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
  for (const s of [-1, 1]) addBox(LAYOUT.arch.x + (s * LAYOUT.arch.w) / 2, LAYOUT.arch.z, 0.45, 0.45);
  const sw = M.makeSwitch();
  sw.position.set(LAYOUT.switch.x, 0, LAYOUT.switch.z);
  group.add(sw);

  return { group, board, calendar, shelves, fish, win, arch, sw, stock };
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
