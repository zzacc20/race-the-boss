// Stato condiviso del gioco, costanti di bilancio e collisioni (vedi CLAUDE.md).
import * as THREE from 'three';
import { miao } from './audio.js';
import { LAYOUT, OBST } from './world.js';
import { PARTS, PART_TYPES, SHOP_ITEMS, TIER } from './catalog.js';

export * from './catalog.js';   // pezzi, prodotti, qualità, livelli e ampliamenti

export const DAY_LEN = 720;          // secondi reali di una giornata (12 min)
export const LAPS = 2;
export const N = 360;                // campioni del tracciato

// ---------- bilancio (vedi tabella in CLAUDE.md) ----------
export const START_MONEY = 500;
export const EMERGENCY_BELOW = 30;   // sotto questa cifra il sussidio è disponibile
export const EMERGENCY_AMOUNT = 100; // una volta al giorno
// Incasso per qualità del pezzo montato sull'auto del cliente (0 = non usato)...
export const JOB_REWARD = [0, 120, 200, 380];
export const JOB_PER_LEVEL = 0.1;   // ...+10% per ogni livello del pezzo sopra il primo
export const REPUTATION_STEP = 0.02; // +2% incasso per auto riparata...
export const REPUTATION_MAX = 0.8;   // ...fino a +80%

// ---------- sospetto e carabinieri ----------
export const INSPECTION_AT = 40;       // sospetto (%) da cui arriva un controllo, al massimo uno al giorno
export const SALE_RELIEF = 0.5;        // ogni vendita vera abbassa un po' il sospetto
// I clienti veri di oggi "coprono" una parte dei soldi riciclati.
export const COVER_PER_CAR = 150;
export const COVER_PER_SALE = 40;
export const SUSPICION_COVERED = 0.5;  // % ogni 100 € riciclati dentro la copertura
export const SUSPICION_EXPOSED = 5;    // % ogni 100 € riciclati oltre la copertura
export const SAFE_MAX = 1000;          // capienza della cassaforte
export const HATCH_MAX = 6;            // pezzi che stanno nella botola

export const DAY_SKY = new THREE.Color(0xbfe9ff);
export const NIGHT_SKY = new THREE.Color(0x1a1f3d);

export const CUSTOM = ['turbo', 'fumo', 'slick', 'clacson'];
export const CUSTOM_LABEL = { turbo: 'turbo', fumo: 'fumogeno', slick: 'olio lubrificante', clacson: 'clacson enorme' };
export const BLACK_ITEMS = [
  { id: 'turbo', tier: 1, price: 400, name: 'Turbo', label: 'Turbo piccolo', text: 'più velocità' },
  { id: 'turbo', tier: 2, price: 900, name: 'Turbo', label: 'Turbo grande', text: 'più velocità' },
  { id: 'fumo', tier: 1, price: 150, name: 'Fumogeno', label: 'Fumogeno', text: 'rallenta la polizia vicina' },
  { id: 'slick', tier: 1, price: 120, name: 'Olio lubrificante', label: 'Olio lubrificante', text: 'rallenta chi ci passa sopra' },
  { id: 'clacson', tier: 1, price: 80, name: 'Clacson enorme', label: 'Clacson enorme', text: 'si fa sentire' },
];
export const PATIENCE = 170;          // secondi di attesa di un cliente, nel posto auto e poi sul ponte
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

// Nomi da mostrare: 'Radiatore · originale'.
export const partLabel = (t, tier) => `${PARTS[t].name} · ${TIER[tier - 1]}`;
export const productLabel = (id, tier) => `${SHOP_ITEMS[id].name} · ${TIER[tier - 1]}`;
export const splitKey = (k) => { const [id, tier] = k.split(':'); return [id, Number(tier)]; };

// Incasso per un lavoro: base per qualità, livello del pezzo e reputazione (auto riparate).
export function jobReward(type, tier) {
  const rep = Math.min(REPUTATION_MAX, S.cars * REPUTATION_STEP);
  return Math.round(JOB_REWARD[tier] * (1 + JOB_PER_LEVEL * (PARTS[type].level - 1)) * (1 + rep));
}

export const newToday = () => ({ cars: 0, sales: 0, laundered: 0, lastPart: null });

export const S = {
  money: START_MONEY,
  dirty: 0,
  suspicion: 0,
  cars: 0,
  xp: 0,                 // punti dell'officina: decidono il livello (progress.js)
  wins: 0,               // gare vinte
  built: [],             // ampliamenti comprati, nell'ordine
  day: 1,
  t: 0,
  phase: 'day',          // 'day' | 'night'
  mix: 0,                // 0 giorno .. 1 notte (per i colori)
  inv: {},               // 'motore:2', 'olio:1' -> quantità
  main: { ...Object.fromEntries(PART_TYPES.map((t) => [t, 0])), freni: 1, turbo: 0, fumo: 0, slick: 0, clacson: 0 },
  hunger: 40,
  custTimer: 12,
  walkTimer: 10,
  customers: [],         // auto da riparare: { npc, bay, type, need, state, waited }
                         // state: 'arriving' | 'parked' | 'moving' (verso il ponte) | 'waiting' (sul ponte)
  race: null,
  driverHistory: new Set(),
  letters: 0,
  mainCounted: false,
  nightT: 0,
  subT: 0,
  open: false,           // insegna accesa: la giornata è in corso
  skip: false,           // tasto K delle prove
  shopName: 'Officina Napoli',
  orders: {},            // pezzi ordinati dal tablet, in arrivo con il furgone
  van: null,             // furgone in viaggio (delivery.js)
  today: newToday(),     // giornata vera: auto consegnate, vendite, soldi riciclati, ultimo pezzo montato
  covered: false,        // telo sull'auto da corsa
  hatch: {},             // pezzi del mercato nero nella botola: 'turbo:1' -> quantità
  safe: 0,               // soldi sporchi in cassaforte
  inspection: null,      // controllo in corso (inspection.js)
  inspectedDay: 0,
  inspections: 0,
  // Boss (boss.js). legs: indice del giocatore -> ultimo giorno con le stampelle.
  boss: { debt: 0, step: 0, visits: 0, visitedDay: 0, hostage: false, firstLeg: null, legs: {} },
  trouble: { fish: false, stink: 0, watchDay: 0, flat: false, window: false, powerDay: 0, fireDay: 0 },
  visit: null,           // visita del boss in corso
  fire: null,            // incendio in corso
  emergencyDay: 0,      // ultimo giorno in cui è stato usato il sussidio
  shelves: LAYOUT.shelves.map((s) => ({ id: s.id, items: [], x: s.x, z: s.z, rot: s.rot, group: null, fallen: false })),
};

// Riferimenti agli oggetti 3D e ai personaggi, impostati in main.js.
export const G = {
  scene: null, garage: null, city: null, board: null, arch: null, sw: null, stock: null, mainCar: null, cover: null, cousin: null, fish: null, window: null, cat: null, smoke: null,
  players: [], npcs: [], modal: null,
  // Stato di Fanta (IA che gira nell'edificio).
  fanta: { path: null, i: 0, wait: 2, stuckT: 0, lastX: 0, lastZ: 0 },
};

export const inv = (k) => S.inv[k] || 0;
export const addInv = (k, n = 1) => { S.inv[k] = inv(k) + n; };
export function takeInv(k) {
  if (inv(k) <= 0) return false;
  S.inv[k]--;
  return true;
}

// Quanti soldi si possono ancora riciclare oggi senza dare nell'occhio.
export function coverLeft() {
  return Math.max(0, S.today.cars * COVER_PER_CAR + S.today.sales * COVER_PER_SALE - S.today.laundered);
}
// Sospetto che si prende riciclando 'amount' adesso (prima del minigioco).
export function launderRisk(amount) {
  const covered = Math.min(amount, coverLeft());
  return (covered * SUSPICION_COVERED + (amount - covered) * SUSPICION_EXPOSED) / 100;
}

export function mainReady() {
  const m = S.main;
  return m.motore > 0 && m.freni > 0 && m.sospensioni > 0 && m.marmitta > 0;
}

// Prestazioni dell'auto da corsa: ogni pezzo montato conta, secondo la qualità (0-3).
export function carPerf() {
  const m = S.main;
  return {
    vmax: 24 * (1 + 0.08 * Math.max(0, m.motore - 1)) * (1 + 0.1 * m.turbo) * (1 + 0.005 * (m.cambio + m.iniettori + m.radiatore + m.pompa)),
    accel: 16 * (1 + 0.03 * (m.frizione + m.cambio + m.semiassi + m.iniettori) + 0.01 * m.cerchi),
    brake: 14 + 6 * m.freni + m.pneumatici,
    steer: 1.5 + 0.3 * m.sospensioni + 0.04 * (m.sterzo + m.braccetti + m.pneumatici),
    offroad: 1.4 - 0.25 * m.pneumatici,       // quanto si rallenta fuori strada
    cooldown: 1 - 0.15 * m.alternatore,       // attesa tra un trucco e l'altro
  };
}

// Fisica semplice dell'auto da corsa. I comandi vanno da 0 a 1 (il pad è graduale).
export function drive(car, inp, dt, off, pf) {
  if (inp.up) car.v += pf.accel * inp.up * dt * (1 - Math.max(car.v, 0) / pf.vmax);
  if (inp.down) car.v -= (car.v > 0 ? pf.brake : 6) * inp.down * dt;
  if (!inp.up && !inp.down) car.v *= 1 - 0.6 * dt;
  car.v = clamp(car.v, -8, pf.vmax);
  if (off) car.v *= 1 - pf.offroad * dt;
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
  // Auto nel cortile: tre cerchi in fila, così non ci si passa attraverso.
  for (const n of G.npcs) {
    if (!n.isCar || n === skip) continue;
    const o = n.obj.position, h = n.obj.rotation.y;
    for (const k of [-1.35, 0, 1.35]) out.push({ x: o.x - Math.sin(h) * k, z: o.z - Math.cos(h) * k, r: 0.9, ref: n });
  }
  return out;
}

function pushStatic(pos, r, person) {
  for (const b of OBST) {
    if (b.players && person) continue;   // i confini con la strada valgono solo per i giocatori e Fanta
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

// Tiene 'pos' dentro il locale (edifici e cortile) e fuori da muri, mobili, altri personaggi.
export function resolve(pos, r, skip) {
  const B = LAYOUT.bounds;
  // I clienti a piedi arrivano dal marciapiede: per loro il limite non vale.
  if (!skip.isPerson) {
    pos.x = clamp(pos.x, B.minX, B.maxX);
    pos.z = clamp(pos.z, B.minZ, B.maxZ);
  }
  pushStatic(pos, r, skip.isPerson);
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
export function toast(text, only = null, seconds = 4) {
  for (const p of (only ? [only] : G.players)) p.toasts.push({ text, t: seconds });
}

export function fanta(text) {
  const el = document.getElementById('subs');
  el.textContent = text;
  el.classList.add('on');
  S.subT = 3;
  miao();
}
