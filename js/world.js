import * as THREE from 'three';
import * as M from './models.js';

export const TRACK_N = 360;
export const ORIGIN = { x: 400, z: 0 };

// ---------- LAYOUT: l'edificio di partenza è descritto qui; gli ampliamenti sono in EXTRA, più sotto ----------
// Comprando un ampliamento, LAYOUT.bays, LAYOUT.shelves e LAYOUT.bounds crescono durante la partita.
// Officina a ovest (x < 1), negozio a est (x > 1), collegati dall'apertura nel muro divisorio.
export const LAYOUT = {
  bounds: { minX: -11.2, maxX: 11.2, minZ: -10.2, maxZ: 10.2 },
  divider: { x: 1, gapZ0: -1.5, gapZ1: 2.5 },
  doors: { officina: -6, negozio: 6, halfW: 2 },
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
  counter: { x: 7, z: 3 },
  // Scaffali del negozio. rot = 0 -> fronte verso +z; rot = -PI/2 -> fronte verso -x.
  // via: punti da cui passa chi compra, per girare attorno al banco.
  shelves: [
    { id: 's1', x: 4, z: -7, rot: 0, via: [{ x: 3.5, z: 5 }] },
    { id: 's2', x: 8.5, z: -7, rot: 0, via: [{ x: 9.8, z: 5 }] },
    { id: 's3', x: 10.9, z: -2.5, rot: -Math.PI / 2, via: [{ x: 9.8, z: 5 }] },
  ],
  bowl: { x: -9.5, z: 6 },
  hatch: { x: -1.2, z: 5.5 },   // botola nel pavimento: ci si cammina sopra
  safe: { x: 10.75, z: 1.2 },
  board: { x: -4.5, z: -10.6 },
  window: { x: 9.6, z: 10.9 },  // vetrina del negozio, accanto alla porta
  plants: [{ x: -10.5, z: 9 }, { x: 10.5, z: 8 }],
  calendars: [
    { x: -9, z: -10.65, rotY: 0, color: 0xd94f3d },
    { x: -1.2, z: -10.65, rotY: 0, color: 0x2e86de },
    { x: 5, z: -10.65, rotY: 0, color: 0x27ae60 },
  ],
  spawn: { carX: -6, walkinX: 6, frontZ: 12.5 },
};

// ---------- ampliamenti (stessi id di UPGRADES in catalog.js) ----------
const ROOM2 = [{ x: 9.8, z: 5 }, { x: 13, z: 5 }];   // strada per la seconda sala del negozio
const EXTRA = {
  scaffale4: { shelves: [{ id: 's4', x: 1.6, z: -5, rot: Math.PI / 2, via: [{ x: 3.5, z: 5 }] }] },
  scaffale5: { shelves: [{ id: 's5', x: 10.9, z: -5.6, rot: -Math.PI / 2, via: [{ x: 9.8, z: 5 }] }] },
  capannone: { bays: [{ id: 'cust2', x: -15.2, z: -4 }] },
  sala: {
    shelves: [
      { id: 's6', x: 14.8, z: -1.35, rot: 0, via: ROOM2 },
      { id: 's7', x: 18.6, z: -1.35, rot: 0, via: ROOM2 },
    ],
  },
  ponte3: { bays: [{ id: 'cust3', x: -19.2, z: -4 }] },
  scaffali89: {
    shelves: [
      { id: 's8', x: 20.85, z: 4.5, rot: -Math.PI / 2, via: ROOM2 },
      { id: 's9', x: 16.5, z: 10.3, rot: Math.PI, via: ROOM2 },
    ],
  },
  ripiani: {},
  insegna: {},
};

// Dove comincia la giornata ogni giocatore: due file da due vicino alla porta dell'officina,
// sfalsate così chi sta dietro non ha davanti la schiena di un compagno.
export function playerStart(i) {
  const row = Math.floor(i / 2);
  return { x: -4 + 2 * (i % 2) - row, z: 7 + 1.8 * row };
}

// Punto davanti a uno scaffale, dove ci si mette per interagire.
export function shelfStand(s) {
  const fx = Math.sin(s.rot), fz = Math.cos(s.rot);
  return { x: s.x + fx * 1.0, z: s.z + fz * 1.0 };
}

// Ingombri a scatola (x0,x1,z0,z1) che i giocatori e Fanta non attraversano.
export const OBST = [];
const addWallBox = (x0, x1, z0, z1) => OBST.push({ x0, x1, z0, z1 });
const addBox = (cx, cz, hx, hz) => addWallBox(cx - hx, cx + hx, cz - hz, cz + hz);

// Punti d'interazione (raggio in metri).
export const SPOTS = [
  { id: 'market', x: -8.4, z: -6.5, r: 1.9 },
  { id: 'black', x: -8.4, z: 0.5, r: 1.9 },
  { id: 'counter', x: 7, z: 4.6, r: 2.2 },
  { id: 'bowl', x: LAYOUT.bowl.x, z: LAYOUT.bowl.z + 1.2, r: 1.9 },
  { id: 'window', x: 9.3, z: 9.4, r: 1.5 },   // solo quando la vetrina è rotta
  { id: 'hatch', x: LAYOUT.hatch.x, z: LAYOUT.hatch.z, r: 1.5 },
  { id: 'safe', x: LAYOUT.safe.x - 1, z: LAYOUT.safe.z, r: 1.6 },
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
addBox(LAYOUT.counter.x, LAYOUT.counter.z, 1.6, 0.5);
addBox(LAYOUT.safe.x, LAYOUT.safe.z, 0.4, 0.45);
for (const p of LAYOUT.plants) addBox(p.x, p.z, 0.35, 0.35);
addWallBox(LAYOUT.divider.x - 0.2, LAYOUT.divider.x + 0.2, -10.9, LAYOUT.divider.gapZ0);
addWallBox(LAYOUT.divider.x - 0.2, LAYOUT.divider.x + 0.2, LAYOUT.divider.gapZ1, 10.9);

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

function wall(group, x0, x1, z0, z1, h = 4) {
  const w = x1 - x0, d = z1 - z0;
  const m = M.mesh(new THREE.BoxGeometry(w, h, d), 0xf3e6c8, (x0 + x1) / 2, h / 2, (z0 + z1) / 2);
  group.add(m);
  return m;
}

// Pavimenti: officina grigio-sabbia, negozio azzurro.
const GARAGE_FLOOR = 0xd8c7a0, SHOP_FLOOR = 0xbfd8e6;
function floor(group, x0, x1, z0, z1, color) {
  const m = M.mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), color, (x0 + x1) / 2, 0, (z0 + z1) / 2, { outline: false });
  m.rotation.x = -Math.PI / 2;
  group.add(m);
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
  return { id: s.id, x: s.x, z: s.z, rot: s.rot, via: s.via, group: sh };
}
function drawCalendar(group, c) {
  const cal = M.makeCalendar(c.color);
  cal.position.set(c.x, 2.2, c.z);
  group.add(cal);
}

// Muri esterni che spariscono quando si allarga da quella parte.
const sideWalls = {};

// Muri e pavimenti nuovi di ogni ampliamento. Ponti e scaffali li aggiunge buildUpgrade.
const WORKS = {
  // A ovest: si passa da un varco nel vecchio muro, tra il PC nero e la ciotola.
  capannone(group) {
    group.remove(sideWalls.west);
    for (const [z0, z1] of [[-11, 2.2], [7.5, 11]]) {
      wall(group, -12.1, -11.9, z0, z1);
      addWallBox(-12.2, -11.8, z0, z1);
    }
    floor(group, -22, -12, -10.9, 10.9, GARAGE_FLOOR);
    wall(group, -22.1, -21.9, -11, 11);
    wall(group, -22.1, -11.9, -11.1, -10.7);
    wall(group, -22.1, -11.9, 10.7, 11.1);
    drawCalendar(group, { x: -17.2, z: -10.65, color: 0xe67e22 });
    LAYOUT.bounds.minX = -21.2;
  },
  // A est: sala più corta, perché il fondo (z < -2) resta fuori dall'edificio.
  sala(group) {
    group.remove(sideWalls.east);
    for (const [z0, z1] of [[-11, 3], [7.5, 11]]) {
      wall(group, 11.9, 12.1, z0, z1);
      addWallBox(11.8, 12.2, z0, z1);
    }
    floor(group, 12, 21.4, -2, 10.9, SHOP_FLOOR);
    wall(group, 21.3, 21.5, -2.2, 11);
    wall(group, 12.1, 21.5, -2.2, -1.8);
    wall(group, 11.9, 21.5, 10.7, 11.1);
    addWallBox(12, 21.6, -11, -1.8);
    LAYOUT.bounds.maxX = 20.9;
  },
  // Sopra il muro davanti, si legge sia da dentro sia da fuori.
  insegna(group) {
    const sign = M.makeNeonSign('OFFICINA · NAPOLI');
    sign.position.set(0, 5, 10.9);
    group.add(sign);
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

export function buildGarage(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const D = LAYOUT.divider;
  floor(group, -12, D.x, -10.9, 10.9, GARAGE_FLOOR);
  floor(group, D.x, 12, -10.9, 10.9, SHOP_FLOOR);

  // Muri esterni con le due porte sul davanti.
  const dh = LAYOUT.doors.halfW;
  const dO = LAYOUT.doors.officina, dN = LAYOUT.doors.negozio;
  wall(group, -12.1, 12.1, -11.1, -10.7);
  sideWalls.west = wall(group, -12.1, -11.9, -11, 11);
  sideWalls.east = wall(group, 11.9, 12.1, -11, 11);
  wall(group, -12.1, dO - dh, 10.7, 11.1);
  wall(group, dO + dh, dN - dh, 10.7, 11.1);
  wall(group, dN + dh, 12.1, 10.7, 11.1);
  // Muro divisorio con apertura.
  wall(group, D.x - 0.2, D.x + 0.2, -10.9, D.gapZ0);
  wall(group, D.x - 0.2, D.x + 0.2, D.gapZ1, 10.9);

  const sign = (text, color, x) => {
    const tex = M.canvasTex(512, 128, (c, w, h) => {
      c.fillStyle = color;
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffd23f';
      c.font = 'bold 54px Trebuchet MS, sans-serif';
      c.textAlign = 'center';
      c.fillText(text, w / 2, 86);
    }).tex;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: tex }));
    m.position.set(x, 3.3, 11.15);
    group.add(m);
  };
  sign('OFFICINA · NAPOLI', '#d62828', dO);
  sign('NEGOZIO', '#1f6f8b', dN);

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
  group.add(counter);

  for (const b of LAYOUT.bays) drawBay(group, b);
  const shelves = LAYOUT.shelves.map((s) => drawShelf(group, s));

  const win = M.makeWindow();
  win.position.set(LAYOUT.window.x, 0, LAYOUT.window.z);
  group.add(win);
  const fish = M.makeFish();
  fish.position.set(LAYOUT.counter.x - 0.6, 1.1, LAYOUT.counter.z + 0.15);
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

  return { group, board, shelves, cousin, fish, win };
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
