import * as THREE from 'three';
import * as M from './models.js';

// ---------- LAYOUT: si parte dal solo negozio, al centro; il resto si costruisce (EXTRA e WORKS, più sotto) ----------
// Tutto è simmetrico rispetto all'asse x = 0: arco, porta del negozio, magazzino e scarico sono in linea.
//
//                     zona scarico (x -12..12, z -31..-20) | strada in alto -> incrocio
//                     magazzino finale (z -20..-11)                              |
//   carrozzeria | garage  | negozio (x -9..9)     | officina | ponti 2 e 3       | strada a destra
//   (-29..-19)  | (-19..-9)  z -6..3, poi -11..3  |  (9..19) |  (19..29)         | (x 40..50)
//               z -11..3                                       z -11..3          |
//   cortile (x -36..36, z 3..22): corsie in mezzo, posti auto in basso, arco a x = 0 -- strada in basso (z 27..37)
export const LAYOUT = {
  // Dove possono camminare i giocatori: muri, recinti e strade li fermano prima (OBST).
  bounds: { minX: -35.4, maxX: 35.4, minZ: -30.4, maxZ: 21.5 },
  mainBay: { id: 'main', x: -14, z: -4 },   // l'auto da corsa, quando c'è il garage
  bays: [],                                 // ponti costruiti: 'main' = auto da corsa, 'cust...' = auto dei clienti
  cousinFrom: { x: -10, z: -29 },           // arriva dalla zona di scarico
  counter: { x: 5.8, z: -1.5 },             // girato verso l'ingresso (-x)
  counterStand: { x: 4.1, z: -1.3 },        // davanti al banco
  till: { x: 6.95, z: -1.5 },               // dietro al banco: chi batte gli scontrini
  // Fila alla cassa, dal primo all'ultimo.
  queue: [4.5, 3.4, 2.3, 1.2, 0.1].map((x) => ({ x, z: -2.6 })),
  // Scaffali del negozio. rot = 0 -> fronte verso +z; rot = PI/2 -> fronte verso +x.
  shelves: [
    { id: 's1', x: -7.1, z: -5.2, rot: 0 },
    { id: 's2', x: -3.2, z: -5.2, rot: 0 },
    { id: 's3', x: 3.2, z: -5.2, rot: 0 },
  ],
  bowl: { x: 3.1, z: 2.3 },
  safe: { x: 8.35, z: -3.95 },              // arriva con il garage, come la botola
  calendar: { x: 7.6, z: 2.75 },
  board: { x: 14, z: -10.75 },              // schermetto, in officina
  windows: [-5, 5],                         // x delle vetrine, ai lati della porta
  shopDoor: { x: 0, z: 4.3 },               // appena fuori dalla porta del negozio
  arch: { x: 0, z: 22, w: 13 },             // ingresso principale
  switch: { x: -8.2, z: 21.5 },             // interruttore dell'insegna
  sidewalk: 24.5,                           // z del marciapiede, da dove arriva chi è a piedi
  plants: [{ x: -8.5, z: 0.1 }, { x: -2.4, z: 2.45 }],
  watchers: [{ x: -2.7, z: 4.2, h: Math.PI - 0.5 }, { x: 2.7, z: 4.2, h: Math.PI + 0.5 }],   // i due «clienti» del boss
  checkCar: [{ x: -14, z: 0.4 }, { x: -12.3, z: 0.9 }],   // dove guardano i carabinieri
  fires: [[-6, -2], [-2.5, -3], [1, -3.4], [-5.5, 1], [-0.5, 0.5], [2, 1.2], [-3, 1.6], [3, -4]],
  // Dove gironzola Fanta: negozio (due volte) e cortile. Gli ampliamenti aggiungono le loro stanze.
  roam: [[-8, 8, -4, 2], [-8, 8, -4, 2], [-34, 34, 4.5, 21]],
  // Pacchi lasciati dal furgone, davanti alla porta del magazzino.
  drops: [0, 1, -1, 2, -2, 3, -3].map((i) => ({ x: 1.35 * i, z: -21.5 })),
  overview: { x: 0, y: 62, z: 44 },
};

// Il magazzino cresce con la storia: retrobottega, poi largo quanto il negozio, poi un edificio suo dietro la sala grande.
// store: dove si sistemano i pacchi. racks: [x, z, rot].
const STORES = [
  { cot: { x: -3.35, z: -7.1 }, store: { x: -2.5, z: -8.4 }, hatch: { x: 0, z: -7.7 }, cousin: { x: 3.1, z: -7.1 }, back: -10, racks: [[-2.5, -9.4, 0], [2.5, -9.4, 0]] },
  { cot: { x: -8.25, z: -7.2 }, store: { x: -3.2, z: -9.4 }, hatch: { x: 4.6, z: -7.7 }, cousin: { x: 7.4, z: -7.7 }, back: -11, racks: [-7.1, -3.2, 3.2, 7.1].map((x) => [x, -10.4, 0]) },
  { cot: { x: -8.25, z: -12.3 }, store: { x: -3.2, z: -18.4 }, hatch: { x: 4.4, z: -14.5 }, cousin: { x: 7, z: -13.4 }, back: -20, racks: [...[-7.1, -3.2, 3.2, 7.1].map((x) => [x, -19.4, 0]), [-8.45, -15, Math.PI / 2], [8.45, -16.2, -Math.PI / 2]] },
];
Object.assign(LAYOUT, { store: STORES[0].store, hatch: STORES[0].hatch, cousin: STORES[0].cousin });

// Corsie (centro), usate dalle auto (traffic.js). Si tiene la destra.
export const LANE = {
  enter: 3, leave: -3,            // x: sotto l'arco, dentro e fuori
  west: 10, east: 13.5,           // z: cortile, verso sinistra e verso destra
  right: 42.5, bottom: 29.5, top: -28.5, topEast: -23.2,   // strade
};

// Posti auto lungo il muretto, muso verso la strada. kind: 'shop' per chi compra, 'wait' per chi aspetta un ponte
// (solo con l'officina), 'vip' per boss e carabinieri.
const SPACES = [11, 14.6, 18.2, 21.8, 25.4, 29];
export const STALLS = [
  ...SPACES.map((x, i) => ({ id: `l${i}`, kind: i === 5 ? 'vip' : 'shop', x: -x, z: 18.9, h: Math.PI })),
  ...SPACES.map((x, i) => ({ id: `r${i}`, kind: 'shop', x, z: 18.9, h: Math.PI })),
];

// Dove passano le auto: qui non si posa niente. [x0, x1, z0, z1]
export const ROADWAY = [[-36, 36, 8.3, 16.4], [-7, 7, 16.4, 22], [-31, -9, 16.4, 21.6], [9, 31, 16.4, 21.6], [10.2, 27.8, -7, 8.3], [-10, 12, -31, -22.5]];
// Dove non si possono piazzare oggetti (decor.js): strade, porte e lotti da costruire.
export const KEEP_CLEAR = [...ROADWAY, [-29, 29, -20, 3.4], [-35, -18, -20, -11], [-2.2, 2.2, 3, 8.4], [-17, -11, 3, 8.4], [-7, 7, -23, -20]];

// ---------- ampliamenti (stessi id di UPGRADES in catalog.js) ----------
const EXTRA = {
  garage: { bays: [LAYOUT.mainBay] },
  scaffali: { shelves: [{ id: 's4', x: 7.1, z: -5.2, rot: 0 }, { id: 's5', x: -8.45, z: -2.2, rot: Math.PI / 2 }] },
  officina: { bays: [{ id: 'cust', x: 13, z: -4 }] },
  ripiani: {},
  ponte2: { bays: [{ id: 'cust2', x: 19, z: -4 }] },
  sala: { shelves: [{ id: 's6', x: -7.1, z: -10.2, rot: 0 }, { id: 's7', x: -3.2, z: -10.2, rot: 0 }] },
  ponte3: { bays: [{ id: 'cust3', x: 25, z: -4 }] },
  scaffali2: { shelves: [{ id: 's8', x: 3.2, z: -10.2, rot: 0 }, { id: 's9', x: 7.1, z: -10.2, rot: 0 }] },
  insegna: {},
};

// Lotti liberi: un cartello dice cosa ci si costruisce. id: l'ampliamento, o null se non si può ancora.
export const LOTS = [
  { id: 'garage', x0: -19, x1: -9 }, { id: 'officina', x0: 9, x1: 19 }, { id: 'ponte2', x0: 19, x1: 29 }, { id: null, x0: -29, x1: -19 },
];

// Dove ci si sveglia, in fila accanto al letto. h: verso dove si guarda, cioè la porta.
export const playerStart = (i) => { const w = LAYOUT.wake; return { x: w.x + w.dx * i, z: w.z, h: w.h }; };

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

// Punti d'interazione (raggio in metri). look: dove sta l'oggetto, se non è il punto stesso: tra due vicini vince quello che si guarda.
// Pacchi, scaffali, ponti e oggetti piazzati aggiungono i loro durante la partita.
export const SPOTS = [
  { id: 'counter', x: LAYOUT.counterStand.x, z: LAYOUT.counterStand.z, r: 1.8, look: LAYOUT.counter },
  { id: 'till', x: LAYOUT.till.x, z: LAYOUT.till.z, r: 1.1, look: LAYOUT.counter },
  { id: 'bowl', x: LAYOUT.bowl.x, z: LAYOUT.bowl.z - 0.3, r: 1.2 },
  { id: 'window', x: LAYOUT.windows[0], z: 1.7, r: 1.5 },   // solo quando la vetrina è rotta
  { id: 'switch', x: LAYOUT.switch.x, z: LAYOUT.switch.z - 1, r: 1.8 },
  // Facciate da imbiancare: solo dopo aver comprato la vernice.
  { id: 'paint:negozio', x: -7.6, z: 4.4, r: 1.6 },
  { id: 'paint:officina', x: 9.9, z: 4.4, r: 1.6 },
];
// Cassone del cartone, nella zona di scarico.
export const DUMP = { x: -9.6, z: -21 };
SPOTS.push({ id: 'dump', x: DUMP.x, z: DUMP.z - 1.3, r: 1.7, look: DUMP });
// Arrivano con il garage; il magazzino li sposta quando cresce.
const COUSIN = { id: 'cousin', r: 1.9 }, HATCH = { id: 'hatch', r: 1.2 }, BED = { id: 'bed', r: 1.5 }, SAFE = { id: 'safe', x: LAYOUT.safe.x - 1, z: LAYOUT.safe.z, r: 1.3, look: LAYOUT.safe };
const PAINT_STORE = { id: 'paint:magazzino', x: 3, r: 2 };
SPOTS.push(PAINT_STORE, BED);

function placeBay(b) {
  addBox(b.x, b.z, 1.4, 2.8);
  SPOTS.push({ id: `bay:${b.id}`, x: b.x, z: b.z + 4.4, r: 2.9, look: b });
}
const shelfBox = (s) => (Math.abs(Math.sin(s.rot)) > 0.9 ? addBox(s.x, s.z, 0.35, 1.3) : addBox(s.x, s.z, 1.3, 0.35));
function placeShelf(s) {
  shelfBox(s);
  SPOTS.push({ id: `shelf:${s.id}`, ...shelfStand(s), r: 1.6, look: s });
}
LAYOUT.shelves.forEach(placeShelf);
addBox(LAYOUT.counter.x, LAYOUT.counter.z, 0.6, 1.75);           // banco...
addBox(LAYOUT.counter.x + 2.2, LAYOUT.counter.z, 0.3, 1.7);      // ...e mobile alle spalle
addBox(LAYOUT.switch.x, LAYOUT.switch.z, 0.3, 0.2);
for (const p of LAYOUT.plants) addBox(p.x, p.z, 0.3, 0.3);

// Scaffali delle scorte: merce in magazzino, ricambi in officina. Si riempiono da soli con la giacenza (economy.js).
// kind: 'store' o 'parts'. group: il modello, con dentro 'items'.
export const RACKS = [];
let rackId = 0;
function addRack(group, kind, [x, z, rot]) {
  const r = { id: `rack:${++rackId}`, kind, x, z, rot };
  r.group = drawShelf(group, r).group;
  r.box = shelfBox(r);
  r.spot = { id: r.id, ...shelfStand(r), r: 1.6, look: r };
  SPOTS.push(r.spot);
  RACKS.push(r);
}
function removeRacks(group, kind) {
  for (const r of RACKS.filter((x) => x.kind === kind)) {
    group.remove(r.group);
    removeBox(r.box);
    SPOTS.splice(SPOTS.indexOf(r.spot), 1);
    RACKS.splice(RACKS.indexOf(r), 1);
  }
}

// Confini con la strada: l'arco e la zona di scarico.
addWallBox(-6.3, 6.3, 21.9, 22.4, true);
addWallBox(12, 12.4, -31, -20, true);

// ---------- muri ----------
const WALL = 0xd6c6a0, H = 4;                              // intonaco vecchio: si imbianca (setPaint)
const RED = 0xd62828, BLUE = 0x1f6f8b, OCHRE = 0xe0a030, LILAC = 0x8a5a9e;   // fascia in alto: garage e officina, negozio, magazzino

// Facciate: muri di ogni edificio, colore nuovo e macchie da coprire.
const FACADES = {
  officina: { band: RED, fresh: 0xffe2a8, meshes: [], stains: [] },
  negozio: { band: BLUE, fresh: 0xe4f4ff, meshes: [], stains: [] },
  magazzino: { band: OCHRE, fresh: 0xffd3b0, meshes: [], stains: [] },
  casa: { band: LILAC, fresh: 0xfbe3ef, meshes: [], stains: [] },
};
const paintLevel = { officina: 0, negozio: 0, magazzino: 0, casa: 0 };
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

// Muro con porte e vetrine. along: 'x' o 'z'; at: dove sta sull'altro asse; gaps e windows: [da, a] di ogni apertura.
// Restituisce mesh e ingombri, per poterlo togliere quando si allarga da quella parte.
function wall(group, along, at, from, to, color, gaps = [], windows = []) {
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
  const solid = (a, b) => made.boxes.push(along === 'x' ? addWallBox(a, b, at - 0.2, at + 0.2) : addWallBox(at - 0.2, at + 0.2, a, b));
  const holes = [...gaps.map((g) => [...g, false]), ...windows.map((w) => [...w, true]), [to, to, false]].sort((p, q) => p[0] - q[0]);
  let a = from;
  for (const [g0, g1, glass] of holes) {
    if (g0 > a) { block(a, g0, 0, H, WALL, 0.4); solid(a, g0); }
    if (g1 > g0) block(g0, g1, glass ? WINDOW[1] : 3.1, H, WALL, 0.4);   // sopra l'apertura
    if (glass) { block(g0, g1, 0, WINDOW[0], WALL, 0.4); solid(g0, g1); }
    a = g1;
  }
  block(from, to, H - 0.45, H + 0.05, color, 0.5);
  setPaint(id, paintLevel[id]);
  return made;
}
const WINDOW = [0.9, 2.9];   // altezza da terra di una vetrina, da sotto a sopra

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

// Pavimenti: garage e officina grigio-sabbia, negozio azzurro, magazzino cemento.
const GARAGE_FLOOR = 0xd8c7a0, SHOP_FLOOR = 0xbfd8e6, STORE_FLOOR = 0xb9b4a8, GRASS = 0x9db27c;
function floor(group, x0, x1, z0, z1, color, y = 0) {
  const m = M.mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), color, (x0 + x1) / 2, y, (z0 + z1) / 2, { outline: false });
  m.rotation.x = -Math.PI / 2;
  group.add(m);
  return m;
}

// Tetto: soffitto chiaro e falde di tegole, con il colmo parallelo alla facciata. rise = 0: tetto piano.
// Stanno tutti in 'roofs', che si nasconde quando si guarda il locale dall'alto.
const roofs = new THREE.Group();
function roof(x0, x1, z0, z1, rise = 3) {
  const g = new THREE.Group(), w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  g.add(M.mesh(new THREE.BoxGeometry(w, 0.1, d), 0xf1e8d4, x, H + 0.06, z, { outline: false }));
  if (rise) {
    const r = d / 2 + 0.55, tri = new THREE.Shape([[-r, 0], [r, 0], [0, rise]].map(([a, b]) => new THREE.Vector2(a, b)));
    const geo = new THREE.ExtrudeGeometry(tri, { depth: w + 0.04, bevelEnabled: false }).center();
    const m = M.mesh(geo, 0xc0573a, x, H + 0.12 + rise / 2, z);
    m.rotation.y = -Math.PI / 2;
    g.add(m);
    for (const s of [-1, 1]) for (let k = 1; k < 5; k++) {
      const t = k / 5, row = M.mesh(new THREE.BoxGeometry(w, 0.05, 0.12), 0x9c4229, x, H + 0.14 + rise * (1 - t), z + s * r * t, { outline: false });
      row.rotation.x = s * Math.atan2(rise, r);
      g.add(row);
    }
  } else {
    g.add(M.mesh(new THREE.BoxGeometry(w + 0.5, 0.3, d + 0.5), 0xb9a98a, x, H + 0.26, z));
  }
  roofs.add(g);
  return g;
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
  m.position.set(x, 3.5, z);
  m.rotation.y = rotY;
  group.add(m);
  return m;
}

// ---------- costruzione a tappe ----------
// Muri, tetti e oggetti che cambiano quando si allarga da quella parte.
const open = { lots: {} };
const PI = Math.PI;
// Porta interna tra il negozio e le stanze ai lati.
const SIDE_DOOR = [[0.7, 2.7]];

// Sposta il magazzino alla tappa n: scaffali delle scorte, botola, cugino, macchie sul muro di fondo.
function setStore(group, n) {
  const s = STORES[n], f = FACADES.magazzino;
  removeRacks(group, 'store');
  for (const r of s.racks) addRack(group, 'store', r);
  Object.assign(LAYOUT, { store: s.store, hatch: s.hatch, cousin: s.cousin });
  Object.assign(HATCH, s.hatch);
  Object.assign(COUSIN, { x: s.cousin.x - 0.9, z: s.cousin.z });
  PAINT_STORE.z = s.back - 1.6;
  open.cotAt = s.cot;
  if (!open.house) placeCot(group);
  open.hatch.position.set(s.hatch.x, 0, s.hatch.z);
  open.storeSign.position.z = s.back - 0.32;
  LAYOUT.roam[3] = [-8, 8, s.back + 1, n === 2 ? -12 : -6.6];
  for (const g of f.stains) group.remove(g);
  f.stains = [];
  for (const [x, y, k] of [[-2.6, 1.4, 1], [2.3, 2.2, 0.8], [3.2, 1, 0.7]]) stain(group, 'magazzino', x, y, s.back - 0.22, PI, k);
  setPaint('magazzino', paintLevel.magazzino);
}

// Branda nel retrobottega, finché non c'è una casa.
function placeCot(group) {
  const { x, z } = open.cotAt;
  if (!open.cot) { open.cot = M.makeBed(0); group.add(open.cot); } else removeBox(open.cotBox);
  open.cot.position.set(x, 0, z);
  open.cotBox = addBox(x, z, 0.45, 0.95);
  Object.assign(BED, { x: x + 0.95, z, look: { x, z } });
  LAYOUT.wake = { x: x + 1.5, z: z + 0.1, dx: 0.85, h: Math.atan2(x + 1.5, -1.1) };   // verso la porta del negozio
}

// Casa dietro il garage, con la porta verso il passaggio sul retro. A ogni salto si butta giù e si rifà più grande.
const HOUSE = [null, [-25.2, -18.6, -13.4], [-29.2, -19, -12.6], [-34.4, -19, -12.6]];   // x a sinistra, z dietro, z davanti
const DOOR_X = -19.6;
export function buildHouse(group, tier) {
  if (!tier) return;
  if (open.cot) { group.remove(open.cot); removeBox(open.cotBox); open.cot = null; }
  if (open.house) {
    for (const w of open.house.walls) removeWall(group, w);
    for (const b of open.house.boxes) removeBox(b);
    group.remove(...open.house.things);
    roofs.remove(open.house.roof);
  } else SPOTS.push({ id: 'pc', x: -21.4, z: -15, r: 1.3, look: { x: -21.4, z: -14 } });
  const [x0, z0, z1] = HOUSE[tier];
  const h = open.house = { things: [floor(group, x0, DOOR_X, z0, z1, tier === 1 ? 0x9a8f7c : 0xc98b4e)], boxes: [], walls: [], roof: null };
  paintLevel.casa = tier === 1 ? 0 : 1;
  h.walls.push(
    wall(group, 'z', DOOR_X, z0, z1, LILAC, [[-16.9, -15.1]]), wall(group, 'z', x0, z0, z1, LILAC),
    wall(group, 'x', z0, x0, DOOR_X, LILAC), wall(group, 'x', z1, x0, DOOR_X, LILAC, [], tier > 1 ? [[-27.6, -25.4]] : []),
  );
  h.roof = roof(x0, DOOR_X, z0, z1, tier === 1 ? 1.2 : 2);
  const bed = M.makeBed(tier), desk = M.makeDesk();
  bed.position.set(-21, 0, -17.55);
  desk.position.set(-21.4, 0, -13.95);
  group.add(bed, desk);
  h.things.push(bed, desk);
  h.boxes.push(addBox(-21, -17.55, tier === 1 ? 0.5 : 0.85, 0.95), addBox(-21.4, -13.95, 0.7, 0.35));
  Object.assign(BED, { x: -22.3, z: -17, look: { x: -21, z: -17.5 } });
  LAYOUT.wake = { x: -21.6, z: -15.9, dx: -0.9, h: -Math.PI / 2 };
}
// Un arredo al suo posto fisso (FURNITURE in catalog.js).
export function placeFurniture(group, obj, { at: [x, z, r], box }) {
  obj.position.set(x, 0, z);
  obj.rotation.y = r;
  group.add(obj);
  open.house.things.push(obj);
  if (box) open.house.boxes.push(addBox(x, z, ...box));
}

// Muri e pavimenti di ogni ampliamento. Ponti e scaffali li aggiunge buildUpgrade.
const WORKS = {
  garage(group) {
    removeWall(group, open.west);
    floor(group, -19, -9, -11, 3, GARAGE_FLOOR);
    wall(group, 'z', -9, -11, 3, BLUE, SIDE_DOOR);
    wall(group, 'x', 3, -19, -9, RED, [[-16.5, -11.5]]);
    wall(group, 'z', -19, -11, 3, RED);
    wall(group, 'x', -11, -19, -9, RED);
    roof(-19, -9, -11, 3);
    drawSign(group, 'GARAGE', '#d62828', -14, 3.3, 0);
    for (const [x, y, s] of [[-17.9, 1.3, 0.9], [-10.3, 2.1, 0.8]]) stain(group, 'officina', x, y, 3.22, 0, s);
    // Con il garage cominciano i traffici: botola, cassaforte e cugino.
    open.hatch.visible = open.safe.visible = true;
    addBox(LAYOUT.safe.x, LAYOUT.safe.z, 0.4, 0.45);
    SPOTS.push(COUSIN, HATCH, SAFE);
    LAYOUT.roam.push([-18, -10, -10, 2]);
    LAYOUT.fires.push([-17.5, 1.4], [-10.6, 1.6], [-17.6, -8.6], [-10.6, -8.6]);
  },
  // Un ponte per i clienti, e il magazzino largo quanto il negozio: un solo edificio, tutto allineato.
  officina(group) {
    removeWall(group, open.east);
    floor(group, 9, 19, -11, 3, GARAGE_FLOOR);
    wall(group, 'z', 9, -11, 3, BLUE, SIDE_DOOR);
    open.front = wall(group, 'x', 3, 9, 19, RED, [[10.6, 15.4]]);
    open.right = wall(group, 'z', 19, -11, 3, RED);
    wall(group, 'x', -11, 9, 19, RED);
    roof(9, 19, -11, 3);
    drawSign(group, 'OFFICINA', '#d62828', 13, 3.3, 0);
    stain(group, 'officina', 9.9, 1.5, 3.22, 0, 0.9);
    for (const x of [11, 17]) addRack(group, 'parts', [x, -10.4, 0]);
    open.board.visible = true;
    for (const w of open.annex.walls) removeWall(group, w);
    group.remove(open.annex.floor);
    roofs.remove(open.annex.roof, open.shopRoof);
    floor(group, -9, 9, -11, -6, STORE_FLOOR);
    wall(group, 'x', -11, -9, 9, OCHRE, [[-1, 1]]);
    roof(-9, 9, -11, 3);
    setStore(group, 1);
    LAYOUT.roam.push([10, 18, -10, 2]);
    LAYOUT.fires.push([10.4, 1.4], [17.6, 1.6], [10.4, -8.4], [17.6, -8.6]);
    for (const s of STALLS) if (['r0', 'r1', 'r2', 'r3'].includes(s.id)) s.kind = 'wait';
  },
  // Il muro in mezzo sparisce: un solo ambiente, con un portone per ogni ponte.
  ponte2(group) {
    removeWall(group, open.right);
    removeWall(group, open.front);
    floor(group, 19, 29, -11, 3, GARAGE_FLOOR);
    wall(group, 'x', 3, 9, 29, RED, [[10.6, 15.4], [16.6, 21.4], [22.6, 27.4]]);
    wall(group, 'z', 29, -11, 3, RED);
    wall(group, 'x', -11, 19, 29, RED);
    roof(19, 29, -11, 3);
    for (const x of [22, 26.6]) addRack(group, 'parts', [x, -10.4, 0]);
    LAYOUT.roam.push([20, 28, -10, 2]);
  },
  // Il negozio prende il posto del magazzino, che si trasferisce in un edificio suo, sul retro.
  sala(group) {
    removeWall(group, open.back);
    floor(group, -9, 9, -11, -5.8, SHOP_FLOOR, 0.004);
    floor(group, -9, 9, -20, -11, STORE_FLOOR);
    for (const x of [-9, 9]) wall(group, 'z', x, -20, -11, OCHRE);
    wall(group, 'x', -20, -9, 9, OCHRE, [[-1.5, 1.5]]);
    roof(-9, 9, -20, -11.2, 0);
    drawSign(group, 'MAGAZZINO', '#a8701c', 0, -10.7, 0);
    setStore(group, 2);
  },
  // Sul marciapiede, vicino all'incrocio.
  insegna(group) {
    const totem = M.makeTotem();
    totem.position.set(33, 0, 24.5);
    totem.rotation.y = -0.5;
    group.add(totem);
  },
};

// Costruisce un ampliamento già pagato. Restituisce gli scaffali nuovi, da collegare allo stato.
export function buildUpgrade(group, id) {
  const { bays = [], shelves = [] } = EXTRA[id];
  if (WORKS[id]) WORKS[id](group);
  if (open.lots[id]) {
    group.remove(open.lots[id]);
    delete open.lots[id];
    SPOTS.splice(SPOTS.findIndex((s) => s.id === `lot:${id}`), 1);
  }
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

// Lotto libero: prato, paletti con la corda e un cartello che dice cosa ci si costruisce (testo in paintLots, progress.js).
function drawLot(group, { id, x0, x1 }) {
  const g = new THREE.Group(), x = (x0 + x1) / 2;
  floor(g, x0 + 0.3, x1 - 0.3, -10.8, 2.8, GRASS, -0.008);
  for (const [px, pz] of [[x0 + 0.5, 2.6], [x1 - 0.5, 2.6], [x0 + 0.5, -10.6], [x1 - 0.5, -10.6]]) g.add(M.mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 8), 0xd62828, px, 0.45, pz));
  for (const s of [-1, 1]) g.add(M.mesh(new THREE.BoxGeometry(2.6, 0.05, 0.05), 0xf3ead2, x + s * 3.1, 0.78, 2.6, { outline: false }));
  const sign = M.makeLotSign();
  sign.position.set(x, 0, 2.6);
  g.add(sign);
  g.userData.paint = sign.userData.paint;
  group.add(g);
  open.lots[id] = g;
  if (id) SPOTS.push({ id: `lot:${id}`, x, z: 3.9, r: 2 });
}
// Lotti ancora liberi: id dell'ampliamento -> funzione che ridipinge il cartello.
export const freeLots = () => Object.entries(open.lots).map(([id, g]) => ({ id, paint: g.userData.paint }));

// ---------- esterno ----------
// Riga dipinta a terra.
function stripe(group, x0, z0, x1, z1, w, color = 0xf5f0e0, y = 0.012) {
  const m = M.mesh(new THREE.PlaneGeometry(w, Math.hypot(x1 - x0, z1 - z0)), color, (x0 + x1) / 2, y, (z0 + z1) / 2, { outline: false });
  m.rotation.set(-Math.PI / 2, 0, Math.atan2(x1 - x0, z1 - z0));
  group.add(m);
}
function dashes(group, x0, z0, x1, z1, y = -0.02) {
  const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
  for (let d = 1; d < len - 2; d += 5) stripe(group, x0 + ux * d, z0 + uz * d, x0 + ux * (d + 2.4), z0 + uz * (d + 2.4), 0.22, 0xf5f0e0, y);
}

// Cortile: asfalto vecchio, oppure nuovo con il lavoro 'asfalto' (decor.js).
const ASPHALT = 0x6f737b, ASPHALT_NEW = 0x43474f;
let yard = null, lawn = null;
// Prato e alberi della stagione.
const LAWN = { primavera: 0xa5c97c, estate: 0x9db27c, autunno: 0xb5a268, inverno: 0xe3e8ea };
export function setSeason(name) {
  M.setSeason(name);
  lawn.material.color.set(LAWN[name]);
}
export const setAsphalt = (fresh) => { yard.material.color.set(fresh ? ASPHALT_NEW : ASPHALT); };

function buildOutside(group) {
  const g = new THREE.Group();
  const ROAD = 0x4b4f58, PAVE = 0xc9c3b5;
  floor(g, -150, 160, -110, 110, 0xb3a98f, -0.08);
  // Strade: in alto fino alla zona di scarico, a destra, in basso. Due corsie larghe 5 metri.
  floor(g, 12, 160, -31, -20.6, ROAD, -0.04);
  floor(g, 40, 50, -20.6, 27, ROAD, -0.04);
  floor(g, -150, 50, 27, 37, ROAD, -0.04);
  dashes(g, 14, -25.8, 158, -25.8);
  dashes(g, 45, -20, 45, 27);
  dashes(g, 40, 32, -148, 32);
  // Righe di bordo, strisce pedonali davanti all'arco e cordoli rialzati.
  for (const z of [27.35, 36.65]) stripe(g, -148, z, 49.6, z, 0.14, 0xf5f0e0, -0.02);
  for (const x of [40.35, 49.65]) stripe(g, x, -20, x, 26.6, 0.14, 0xf5f0e0, -0.02);
  for (let z = 27.9; z < 36.6; z += 1.25) stripe(g, -12, z, -9.2, z, 0.62, 0xf5f0e0, -0.018);
  const curb = (x0, x1, z0, z1) => g.add(M.mesh(new THREE.BoxGeometry(x1 - x0, 0.14, z1 - z0), 0xe8e4da, (x0 + x1) / 2, 0.05, (z0 + z1) / 2, { outline: false }));
  for (const [x0, x1, z0, z1] of [[-80, -6.4, 26.8, 27.05], [6.4, 40, 26.8, 27.05], [-80, 50, 36.95, 37.2], [39.8, 40.05, -20.6, 26.8], [49.95, 50.2, -20.6, 37]]) curb(x0, x1, z0, z1);
  // Marciapiedi e passo carrabile.
  floor(g, -80, 40, 22, 27, PAVE, -0.01);
  floor(g, 36, 40, -20.6, 27, PAVE, -0.012);
  floor(g, -80, 50, 37, 39.6, PAVE, -0.01);
  floor(g, 50, 52.6, -20.6, 39.6, PAVE, -0.012);
  floor(g, -6.3, 6.3, 21.8, 27, ASPHALT, -0.005);
  // Prato dietro e ai lati, con il passaggio verso lo scarico; due aiuole davanti alle vetrine, per piante e panchine.
  floor(g, -6, 6, -20, -9.8, 0xa8a59c, -0.014);
  for (const s of [-1, 1]) floor(g, s < 0 ? -9 : 2.4, s < 0 ? -2.4 : 9, 3.4, 7.8, GRASS, -0.006);
  // Zona di scarico.
  floor(g, -12, 12, -31, -20, 0x8b8f96, -0.01);
  for (let x = -11; x < 11; x += 1.6) stripe(g, x, -30.4, x + 1.1, -29.4, 0.35, 0xffd23f);
  for (const [x0, z0, x1, z1] of [[-5, -20.7, -5, -22.3], [5, -20.7, 5, -22.3], [-5, -22.3, 5, -22.3], [11.8, -31, 11.8, -20.6]]) stripe(g, x0, z0, x1, z1, 0.16, 0xffd23f);

  // Posti auto ai due lati dell'arco; quello "riservato" è in giallo.
  for (const s of [-1, 1]) for (let i = 0; i <= 6; i++) stripe(g, s * (9.2 + 3.6 * i), 16.6, s * (9.2 + 3.6 * i), 21.5, 0.14);
  for (const [x0, z0, x1, z1] of [[-30.8, 16.6, -27.2, 16.6], [-30.8, 16.6, -30.8, 21.5], [-27.2, 16.6, -27.2, 21.5]]) stripe(g, x0, z0, x1, z1, 0.18, 0xffd23f, 0.014);
  for (const s of [-1, 1]) dashes(g, s * 7, 11.75, s * 34, 11.75, 0.012);
  stripe(g, -6, 21.6, -0.4, 21.6, 0.3);

  // Recinto del cortile e della zona di scarico.
  for (const s of [-1, 1]) {
    fence(g, 'x', 22, s < 0 ? -36.2 : 6.9, s < 0 ? -6.9 : 36.2);
    fence(g, 'z', s * 36, -20, 22);
    fence(g, 'x', -20, s < 0 ? -36.2 : 12.2, s < 0 ? -12 : 36.2);
  }
  fence(g, 'z', -12, -31, -20);
  fence(g, 'x', -31, -12, 12);

  for (const [x, z] of [[8.4, 21.2], [-34.8, 6], [34.8, 6], [-34.8, -12], [34.8, -12], [-11.2, -30.2], [11.2, -20.8], [51.3, 0]]) {
    const lamp = M.makeLamp();
    lamp.position.set(x, 0, z);
    g.add(lamp);
  }
  for (const [x, z] of [[31, -16], [24, -16], [-52, 24.6], [-26, 24.6], [20, 24.6], [38, 10], [38, -10], [-44, 38.4], [-16, 38.4], [10, 38.4], [34, 38.4], [51.4, 16], [51.4, -14]]) {
    const tree = M.makeTree();
    tree.position.set(x, 0, z);
    g.add(tree);
  }

  // Palazzi attorno, dall'altra parte delle strade.
  const palette = [0xe7b96b, 0xf0a7a0, 0xf4e3a1, 0xc97c5d, 0x8fb7c9, 0xd9c6a5, 0xb9d3a0];
  const block = (x, z, w, d, h, i) => {
    const b = M.makeBuilding(w, h, d, palette[i % palette.length]);
    b.position.set(x, h / 2, z);
    g.add(b);
  };
  for (let i = 0; i < 15; i++) block(-90 + i * 12, 47 + (i % 3) * 1.5, 10.6, 11, 11 + ((i * 7) % 5) * 3.2, i);
  for (let i = 0; i < 5; i++) block(60 + (i % 2), -12 + i * 11.5, 12, 10, 12 + ((i * 5) % 4) * 4, i + 3);
  for (let i = 0; i < 18; i++) block(-90 + i * 12, -42 - (i % 2) * 2, 10.6, 12, 12 + ((i * 11) % 6) * 3, i + 1);
  for (let i = 0; i < 4; i++) block(-50, -18 + i * 11.5, 9, 10, 9 + i * 4, i + 5);
  group.add(M.bake(g));
  // Asfalto del cortile e prato: a parte, perché cambiano.
  lawn = floor(group, -36, 36, -20.6, 3, GRASS, -0.029);
  yard = floor(group, -36, 36, 3, 22, ASPHALT, -0.02);
}

export function buildGarage(scene) {
  const group = new THREE.Group();
  scene.add(group);
  group.add(roofs);

  // Il negozio, da solo: porta e due vetrine sul cortile, retrobottega sull'asse.
  floor(group, -9, 9, -6, 3, SHOP_FLOOR);
  wall(group, 'x', 3, -9, 9, BLUE, [[-1.6, 1.6]], LAYOUT.windows.map((x) => [x - 1.2, x + 1.2]));
  open.west = wall(group, 'z', -9, -6, 3, BLUE);
  open.east = wall(group, 'z', 9, -6, 3, BLUE);
  open.back = wall(group, 'x', -6, -9, 9, BLUE, [[-1, 1]]);
  open.shopRoof = roof(-9, 9, -6, 3, 2.4);
  open.annex = {
    floor: floor(group, -4, 4, -10, -6, STORE_FLOOR),
    walls: [wall(group, 'x', -10, -4, 4, OCHRE, [[-1, 1]]), wall(group, 'z', -4, -10, -6, OCHRE), wall(group, 'z', 4, -10, -6, OCHRE)],
    roof: roof(-4, 4, -10, -6.2, 0),
  };
  for (const [x, y, s] of [[-7.7, 1, 0.9], [-2.7, 2.1, 0.7], [2.6, 1.3, 0.8], [7.8, 2.2, 0.9]]) stain(group, 'negozio', x, y, 3.22, 0, s);
  drawSign(group, 'NEGOZIO', '#1f6f8b', 0, 3.3, 0);
  open.storeSign = drawSign(group, 'SCARICO MERCI', '#a8701c', 0, 0, PI);

  const calendar = M.makeCalendar();
  calendar.position.set(LAYOUT.calendar.x, 1.95, LAYOUT.calendar.z);
  calendar.rotation.y = PI;
  group.add(calendar);
  const board = open.board = M.makeCounterBoard();
  board.position.set(LAYOUT.board.x, 2.7, LAYOUT.board.z);
  board.visible = false;
  group.add(board);

  const counter = M.makeCounter();
  counter.position.set(LAYOUT.counter.x, 0, LAYOUT.counter.z);
  counter.rotation.y = -PI / 2;
  group.add(counter);

  const shelves = LAYOUT.shelves.map((s) => drawShelf(group, s));

  const win = new THREE.Group(), panes = LAYOUT.windows.map((x) => M.makeWindow(2.4, WINDOW[1] - WINDOW[0], x, (WINDOW[0] + WINDOW[1]) / 2));
  win.position.z = 3;
  win.add(...panes);
  win.userData.setBroken = (b) => panes.forEach((p) => p.userData.setBroken(b));
  group.add(win);
  const fish = M.makeFish();
  fish.position.set(LAYOUT.counter.x - 0.1, 1.12, LAYOUT.counter.z - 0.9);
  group.add(fish);

  const hatch = open.hatch = M.makeHatch();
  const safe = open.safe = M.makeSafe();
  safe.position.set(LAYOUT.safe.x, 0, LAYOUT.safe.z);
  hatch.visible = safe.visible = false;
  group.add(hatch, safe);
  setStore(group, 0);

  const bowl = M.makeBowl();
  bowl.position.set(LAYOUT.bowl.x, 0, LAYOUT.bowl.z);
  group.add(bowl);

  for (const p of LAYOUT.plants) {
    const pl = M.makeHousePlant();
    pl.position.set(p.x, 0, p.z);
    group.add(pl);
  }

  buildOutside(group);
  for (const l of LOTS) drawLot(group, l);
  // Alberi grandi lungo il muretto e ai lati del cortile: cambiano con le stagioni.
  for (const [x, z, k] of [[33.6, 19.4, 1.15], [-32.6, 5.5, 1], [32.6, 5.5, 1], [-32.4, -6, 0.9], [32.4, -6, 0.95], [-7.9, 6.2, 0.72], [7.9, 6.2, 0.72]]) {
    const t = M.makeBigTree(k);
    t.position.set(x, 0, z);
    t.rotation.y = x;
    addBox(x, z, 0.4, 0.4);
    group.add(t);
  }
  const bin = M.makeDumpster();
  bin.position.set(DUMP.x, 0, DUMP.z);
  bin.rotation.y = PI;
  addBox(DUMP.x, DUMP.z, 1.05, 0.55);
  group.add(bin);

  const arch = M.makeArch(LAYOUT.arch.w);
  arch.position.set(LAYOUT.arch.x, 0, LAYOUT.arch.z);
  group.add(arch);
  for (const s of [-1, 1]) addBox(LAYOUT.arch.x + (s * LAYOUT.arch.w) / 2, LAYOUT.arch.z, 0.45, 0.45);
  const sw = M.makeSwitch();
  sw.position.set(LAYOUT.switch.x, 0, LAYOUT.switch.z);
  group.add(sw);
  // Torre con l'ora del giorno, nell'angolo del parcheggio.
  const tower = M.makeClockTower();
  tower.position.set(-33.8, 0, 19.6);
  addBox(-33.8, 19.6, 0.95, 0.95);
  group.add(tower);

  return { group, board, calendar, shelves, fish, win, arch, sw, tower, roofs, bowl };
}
