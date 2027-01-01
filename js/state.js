// Stato condiviso del gioco, costanti di bilancio e collisioni (vedi CLAUDE.md).
import * as THREE from 'three';
import { miao } from './audio.js';
import { LAYOUT, OBST } from './world.js';

export const DAY_LEN = 720;          // secondi reali di una giornata (12 min)
export const LAPS = 2;
export const N = 360;                // campioni del tracciato

// ---------- bilancio (vedi tabella in CLAUDE.md) ----------
export const START_MONEY = 500;
export const EMERGENCY_BELOW = 30;   // sotto questa cifra il sussidio è disponibile
export const EMERGENCY_AMOUNT = 100; // una volta al giorno
// Incasso per tier di pezzo montato sull'auto del cliente (0 = non usato).
export const JOB_REWARD = [0, 120, 200, 380];
export const REPUTATION_STEP = 0.02; // +2% incasso per auto riparata...
export const REPUTATION_MAX = 0.8;   // ...fino a +80%

export const DAY_SKY = new THREE.Color(0xbfe9ff);
export const NIGHT_SKY = new THREE.Color(0x1a1f3d);

export const PARTS = {
  motore: { name: 'Motore', prices: [60, 140, 300] },
  freni: { name: 'Freni', prices: [30, 80, 160] },
  sospensioni: { name: 'Sospensioni', prices: [40, 90, 180] },
  marmitta: { name: 'Marmitta', prices: [20, 50, 110] },
};
export const PART_TYPES = Object.keys(PARTS);
export const TIER = ['economico', 'standard', 'premium'];
export const CUSTOM = ['turbo', 'fumo', 'slick', 'clacson'];
export const CUSTOM_LABEL = { turbo: 'turbina', fumo: 'fumogeno', slick: 'olio lubrificante', clacson: 'clacson enorme' };
export const BLACK_ITEMS = [
  { id: 'turbo', tier: 1, price: 400, label: 'Turbo (tier 1)' },
  { id: 'turbo', tier: 2, price: 900, label: 'Turbo (tier 2)' },
  { id: 'fumo', tier: 1, price: 150, label: 'Fumogeno' },
  { id: 'slick', tier: 1, price: 120, label: 'Olio lubrificante' },
  { id: 'clacson', tier: 1, price: 80, label: 'Clacson enorme' },
];
// Oggetti semplici: si comprano al PC e si vendono dallo scaffale.
export const SHOP_ITEMS = {
  olio: { name: 'Olio motore', cost: 5, price: 12, color: 0x8a2a1c, size: [0.18, 0.3, 0.18] },
  deo: { name: 'Deodorante per auto', cost: 2, price: 6, color: 0x2a9d8f, size: [0.14, 0.2, 0.14] },
  portachiavi: { name: 'Portachiavi Napoli', cost: 3, price: 9, color: 0xffd23f, size: [0.2, 0.12, 0.05] },
};
export const SHELF_SLOTS = 6;
export const PAPPA_COST = 3;
export const CAR_COLORS = [0xe74c3c, 0x3498db, 0xf1c40f, 0x2ecc71, 0xecf0f1, 0x9b59b6, 0xff8fab];
export const SHIRTS = [0xe67e22, 0x1abc9c, 0xfdcb6e, 0x6c5ce7, 0xe17055, 0x00b894];

export const key = (t, tier) => `${t}:${tier}`;
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wrapN = (v) => ((v % N) + N) % N;
// Differenza minima (con giro del tracciato) da a verso b, in campioni.
export function shortestDiff(a, b) {
  let d = (((b - a) % N) + N) % N;
  if (d > N / 2) d -= N;
  return d;
}

// Incasso per un lavoro: base per tier + reputazione (auto riparate).
export function jobReward(tier) {
  const rep = Math.min(REPUTATION_MAX, S.cars * REPUTATION_STEP);
  return Math.round(JOB_REWARD[tier] * (1 + rep));
}

export const S = {
  money: START_MONEY,
  dirty: 0,
  suspicion: 0,
  cars: 0,
  day: 1,
  t: 0,
  phase: 'day',          // 'day' | 'night'
  mix: 0,                // 0 giorno .. 1 notte (per i colori)
  inv: {},               // 'motore:2', 'olio:1' -> quantità
  main: { motore: 0, freni: 1, sospensioni: 0, marmitta: 0, turbo: 0, fumo: 0, slick: 0, clacson: 0 },
  hunger: 40,
  custTimer: 12,
  walkTimer: 10,
  customer: null,        // { npc, type, need, state, waited }
  race: null,
  driverHistory: new Set(),
  letters: 0,
  mainCounted: false,
  nightT: 0,
  subT: 0,
  emergencyDay: 0,       // ultimo giorno in cui è stato usato il sussidio
  shelves: LAYOUT.shelves.map((s) => ({ id: s.id, items: [], x: s.x, z: s.z, rot: s.rot, group: null })),
};

// Riferimenti agli oggetti 3D e ai personaggi, impostati in main.js.
export const G = {
  scene: null, garage: null, city: null, board: null, mainCar: null, cat: null, smoke: null,
  players: [], npcs: [], modal: null,
  // Stato di Fanta (IA che gira nell'edificio).
  fanta: { target: null, wait: 2, stuckT: 0, lastX: 0, lastZ: 0 },
};

export const inv = (k) => S.inv[k] || 0;
export const addInv = (k, n = 1) => { S.inv[k] = inv(k) + n; };
export function takeInv(k) {
  if (inv(k) <= 0) return false;
  S.inv[k]--;
  return true;
}

export function mainReady() {
  const m = S.main;
  return m.motore > 0 && m.freni > 0 && m.sospensioni > 0 && m.marmitta > 0;
}

export function carPerf() {
  const m = S.main;
  return {
    vmax: 24 * (1 + 0.08 * Math.max(0, m.motore - 1)) * (1 + 0.1 * m.turbo),
    brake: 14 + 6 * m.freni,
    steer: 1.5 + 0.3 * Math.min(3, m.sospensioni),
  };
}

// Fisica semplice dell'auto da corsa. I comandi vanno da 0 a 1 (il pad è graduale).
export function drive(car, inp, dt, off, pf) {
  if (inp.up) car.v += 16 * inp.up * dt * (1 - Math.max(car.v, 0) / pf.vmax);
  if (inp.down) car.v -= (car.v > 0 ? pf.brake : 6) * inp.down * dt;
  if (!inp.up && !inp.down) car.v *= 1 - 0.6 * dt;
  car.v = clamp(car.v, -8, pf.vmax);
  if (off) car.v *= 1 - 1.4 * dt;
  if (Math.abs(car.v) > 0.5) {
    const s = inp.left - inp.right;
    car.h += s * pf.steer * dt * Math.sign(car.v) * Math.min(1, Math.abs(car.v) / 9);
  }
  car.x += -Math.sin(car.h) * car.v * dt;
  car.z += -Math.cos(car.h) * car.v * dt;
}

export function nearest(x, z) {
  const samples = G.city.samples;
  let best = 0, bd = Infinity;
  for (let i = 0; i < N; i++) {
    const s = samples[i];
    const dx = s.x - x, dz = s.z - z;
    const d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = i; }
  }
  return { i: best, d: Math.sqrt(bd) };
}

// ---------- collisioni a piedi ----------
// Cerchi mobili: altri giocatori, Fanta (in officina), clienti a piedi.
// 'skip' è l'oggetto che si muove, da non confrontare con se stesso.
function dynamicCircles(skip) {
  const out = [];
  for (const p of G.players) {
    if (p === skip || p.driving) continue;
    out.push({ x: p.mesh.position.x, z: p.mesh.position.z, r: 0.35, ref: p });
  }
  if (G.cat && G.cat.parent === G.garage && G.fanta !== skip) {
    out.push({ x: G.cat.position.x, z: G.cat.position.z, r: 0.3, ref: G.fanta });
  }
  for (const n of G.npcs) {
    if (!n.isPerson || n === skip) continue;
    out.push({ x: n.obj.position.x, z: n.obj.position.z, r: 0.35, ref: n });
  }
  return out;
}

function pushStatic(pos, r) {
  for (const b of OBST) {
    const cx = clamp(pos.x, b.x0, b.x1);
    const cz = clamp(pos.z, b.z0, b.z1);
    const dx = pos.x - cx, dz = pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-9) {
      const d = Math.sqrt(d2);
      const push = (r - d) / d;
      pos.x += dx * push;
      pos.z += dz * push;
    } else {
      // Dentro la scatola: spinge verso il lato più vicino.
      const left = pos.x - b.x0, right = b.x1 - pos.x, top = pos.z - b.z0, bot = b.z1 - pos.z;
      const m = Math.min(left, right, top, bot);
      if (m === left) pos.x = b.x0 - r;
      else if (m === right) pos.x = b.x1 + r;
      else if (m === top) pos.z = b.z0 - r;
      else pos.z = b.z1 + r;
    }
  }
}

// Tiene 'pos' dentro l'edificio e fuori da muri, mobili, altri personaggi.
export function resolve(pos, r, skip) {
  const B = LAYOUT.bounds;
  // I clienti a piedi entrano ed escono dalla porta: per loro il limite non vale.
  if (!skip.isPerson) {
    pos.x = clamp(pos.x, B.minX, B.maxX);
    pos.z = clamp(pos.z, B.minZ, B.maxZ);
  }
  pushStatic(pos, r);
  for (let it = 0; it < 2; it++) {
    for (const c of dynamicCircles(skip)) {
      const dx = pos.x - c.x, dz = pos.z - c.z;
      const d = Math.hypot(dx, dz);
      const min = r + c.r;
      if (d < min && d > 1e-6) {
        const push = (min - d) / d;
        pos.x += dx * push;
        pos.z += dz * push;
      }
    }
  }
}

// ---------- messaggi ----------
export function toast(text, only = null) {
  for (const p of (only ? [only] : G.players)) p.toasts.push({ text, t: 4 });
}

export function fanta(text) {
  const el = document.getElementById('subs');
  el.textContent = text;
  el.classList.add('on');
  S.subT = 3;
  miao();
}
