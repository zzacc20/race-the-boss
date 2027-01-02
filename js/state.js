// Stato condiviso del gioco, costanti di bilancio e collisioni (vedi CLAUDE.md).
import * as THREE from 'three';
import { miao } from './audio.js';
import { LAYOUT, OBST } from './world.js';
import { PARTS, PART_TYPES, SHOP_ITEMS, TIER, REP_WORK_MAX, JOBS, DECOR, NO_STYLE } from './catalog.js';

export * from './catalog.js';   // pezzi, prodotti, qualità, livelli e ampliamenti

export const DAY_LEN = 720;          // secondi reali di una giornata (12 min)
export const N = 360;                // campioni del tracciato

// ---------- bilancio (vedi tabella in CLAUDE.md) ----------
export const START_MONEY = 500;
export const EMERGENCY_BELOW = 30;   // sotto questa cifra il sussidio è disponibile
export const EMERGENCY_AMOUNT = 100; // una volta al giorno
// Incasso per qualità del pezzo montato sull'auto del cliente (0 = non usato)...
export const JOB_REWARD = [0, 120, 200, 380];
export const JOB_PER_LEVEL = 0.1;   // ...+10% per ogni livello del pezzo sopra il primo
export const REP_INCOME = 0.008;     // +0,8% di incasso per punto di reputazione: +80% a 100

// ---------- sospetto e carabinieri ----------
// Il sospetto comincia con il garage. Sale solo per cause precise, scritte sul tablet, e scende di notte.
export const SPY_AT = 30;              // sospetto (%) da cui passa un carabiniere in borghese...
export const INSPECTION_AT = 60;       // ...arriva un controllo, al massimo uno al giorno...
export const RAID_AT = 85;             // ...e il controllo diventa una perquisizione, anche nei nascondigli
export const SEEN = 5;                 // roba illegale in vista, una volta al giorno
export const QUIET_DAY = 4;            // con meno di così in un giorno, la notte...
export const NIGHT_RELIEF = 5;         // ...il sospetto cala di questo
// I clienti veri di oggi "coprono" una parte dei soldi riciclati.
export const COVER_PER_CAR = 60;
export const COVER_PER_SALE = 10;
export const SUSPICION_COVERED = 0.5;  // % ogni 100 € riciclati dentro la copertura
export const SUSPICION_EXPOSED = 8;    // % ogni 100 € riciclati oltre la copertura
export const SAFE_MAX = 1000;          // capienza della cassaforte
export const HATCH_MAX = 6;            // pezzi che stanno nella botola

export const DAY_SKY = new THREE.Color(0xbfe9ff);
export const NIGHT_SKY = new THREE.Color(0x1a1f3d);

export const CUSTOM = ['turbo', 'fumo', 'slick', 'clacson'];
// Mercato nero: tre versioni per pezzo. name e text valgono per tutte, label e info per la singola versione.
// Numeri usati in gara (race.js). fumo: range = metri, slow = velocità che resta alla polizia.
// slick: size = raggio della macchia, secs = quanto sbanda la polizia. clacson: range = metri, secs = quanto rallenta il rivale.
// Il turbo è in carPerf: +10% di velocità per versione. wins: gare vinte che servono per comprarlo.
const TURBO = { id: 'turbo', name: 'Turbo', text: 'più velocità' };
const FUMO = { id: 'fumo', name: 'Fumogeno', text: 'rallenta la polizia vicina' };
const SLICK = { id: 'slick', name: 'Olio', text: 'rallenta la polizia che ci passa sopra' };
const CLACSON = { id: 'clacson', name: 'Clacson enorme', text: 'spaventa il rivale che hai davanti' };
export const BLACK_ITEMS = [
  { ...TURBO, tier: 1, price: 400, wins: 1, label: 'Turbo piccolo', info: '+10% di velocità' },
  { ...TURBO, tier: 2, price: 900, wins: 4, label: 'Turbo grande', info: '+20% di velocità' },
  { ...TURBO, tier: 3, price: 1600, wins: 7, label: 'Turbo esagerato', info: '+30% di velocità' },
  { ...FUMO, tier: 1, price: 150, wins: 0, label: 'Fumogeno da compleanno', info: 'rallenta la polizia fino a 30 metri', range: 30, slow: 0.45 },
  { ...FUMO, tier: 2, price: 320, wins: 3, label: 'Fumogeno da stadio', info: 'più denso, fino a 40 metri', range: 40, slow: 0.35 },
  { ...FUMO, tier: 3, price: 600, wins: 6, label: 'Fumogeno Vesuvio', info: 'la polizia quasi si ferma, fino a 50 metri', range: 50, slow: 0.25 },
  { ...SLICK, tier: 1, price: 120, wins: 0, label: 'Olio lubrificante', info: 'la polizia sbanda per 2 secondi', size: 2.2, secs: 2, color: 0x111111 },
  { ...SLICK, tier: 2, price: 260, wins: 2, label: 'Olio di frittura', info: 'la polizia sbanda per 3 secondi', size: 2.8, secs: 3, color: 0x9a6a14 },
  { ...SLICK, tier: 3, price: 500, wins: 5, label: 'Frittura di tre giorni', info: 'la polizia sbanda per 5 secondi', size: 3.4, secs: 5, color: 0x4a2c0a },
  { ...CLACSON, tier: 1, price: 80, wins: 0, label: 'Clacson enorme', info: 'il rivale rallenta per 2 secondi, fino a 20 metri. Due colpi a gara', range: 20, secs: 2 },
  { ...CLACSON, tier: 2, price: 220, wins: 2, label: 'Tromba da camion', info: 'il rivale rallenta per 3 secondi, fino a 30 metri. Due colpi a gara', range: 30, secs: 3 },
  { ...CLACSON, tier: 3, price: 450, wins: 5, label: 'Sirena del traghetto', info: 'il rivale rallenta per 4 secondi, fino a 40 metri. Due colpi a gara', range: 40, secs: 4 },
];
// La versione di un pezzo del cugino; senza 'tier', quella montata sull'auto da corsa (undefined se non c'è).
export const custom = (id, tier = S.main[id]) => BLACK_ITEMS.find((b) => b.id === id && b.tier === tier);
export const PATIENCE = 170;          // secondi di attesa di un cliente, nel posto auto e poi sul ponte
export const OUT_TIME = 2 * PATIENCE;  // ...e di chi ha lasciato l'auto ed è andato in giro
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

// Reputazione: lavoro fatto bene, più edificio e oggetti (decor.js).
export const outsideRep = () => JOBS.reduce((n, j) => n + (S.works[j.id] >= 1 ? j.rep : 0), 0)
  + DECOR.reduce((n, d) => n + d.rep * Math.min(d.max, S.decor.filter((x) => x.id === d.id).length), 0);
export const reputation = () => Math.min(100, Math.round(S.rep + outsideRep()));
export function addRep(n) { S.rep = clamp(S.rep + n, 0, REP_WORK_MAX); }

// Incasso per un lavoro: base per qualità, livello del pezzo e reputazione.
export const jobReward = (type, tier) => Math.round(JOB_REWARD[tier] * (1 + JOB_PER_LEVEL * (PARTS[type].level - 1)) * (1 + REP_INCOME * reputation()));

// Gare vinte che servono per montare un pezzo sulla propria auto da corsa.
// Un pezzo rubato non le chiede: isStolen.
export const isStolen = (k) => Math.min(S.stolen[k] || 0, inv(k)) > 0;
export const raceWins = (type, tier) => (PARTS[type] ? PARTS[type].wins + tier - 1 : custom(type, tier).wins);

// heat: sospetto preso oggi. seen: qualcuno ha già visto qualcosa. spy: il carabiniere in borghese è già passato.
// gain: guadagno pulito di oggi (incassi meno costo della merce): il pizzo si calcola da lì.
export const newToday = () => ({ cars: 0, sales: 0, swept: 0, laundered: 0, gain: 0, heat: 0, seen: false, spy: false, lastPart: null });

// Unico modo di cambiare il sospetto: ogni volta resta scritto il perché.
export function suspect(n, why) {
  S.suspicion = clamp(S.suspicion + n, 0, 100);
  S.today.heat += Math.max(0, n);
  S.causes = [{ day: S.day, n: Math.round(n * 10) / 10, why }, ...S.causes].slice(0, 6);
}

export const S = {
  money: START_MONEY,
  dirty: 0,
  suspicion: 0,
  causes: [],            // ultime variazioni del sospetto: { day, n, why }
  stolen: {},            // pezzi rubati ancora in giacenza: sulla propria auto si montano senza vittorie
  cars: 0,
  xp: 0,                 // punti dell'officina: decidono il livello (progress.js)
  wins: 0,               // gare vinte
  rep: 0,                // reputazione guadagnata lavorando (0-60); il resto viene da works e decor
  works: {},             // lavori sull'edificio: id -> quanto è fatto, da 0 a 1
  decor: [],             // oggetti piazzati: { id, x, z, r, ... }
  staff: {},             // dipendenti assunti: 'cassiere', 'magazziniere' -> true
  reorder: false,        // il magazziniere riordina la merce venduta
  market: null,          // prezzi, notizie e soffiate (market.js)
  prices: {},            // fascia di prezzo scelta per ogni prodotto, da 0 (sconto) a 4; senza è 2
  loyal: 0,              // clienti contenti (+) o scocciati (-), da -10 a 10: sposta un po' quanta gente viene
  boxes: [],             // pacchi consegnati e non ancora sistemati: { items, x, z, ... } (delivery.js)
  cartons: [],           // cartoni vuoti a terra: { x, z, obj, spot }
  cousin: null,          // il cugino, quando lo si chiama (cousin.js)
  built: [],             // ampliamenti comprati, nell'ordine
  gains: [],             // guadagno degli ultimi giorni, al massimo 14
  day: 1,
  t: 0,
  phase: 'day',          // 'day' | 'night'
  mix: 0,                // 0 giorno .. 1 notte (per i colori)
  inv: {},               // 'motore:2', 'olio:1' -> quantità
  main: { ...Object.fromEntries(PART_TYPES.map((t) => [t, 0])), freni: 1, turbo: 0, fumo: 0, slick: 0, clacson: 0 },
  look: { ...NO_STYLE },  // estetica della propria auto: sezione -> scelta (STYLES in catalog.js)
  looks: [],             // estetica già comprata: 'strisce:fiamme'. Si rimonta gratis
  hunger: 40,
  told: false,           // qualcuno ha già visto la ciotola vuota: Fanta smette di seguirlo
  custTimer: 12,
  walkTimer: 10,
  customers: [],         // auto da riparare: { npc, client, bay, type, need, state, waited, driver, marker, told, result }
                         // state: 'arriving' | 'parked' | 'moving' (verso il ponte) | 'waiting' (sul ponte) | 'done' (riparata, da ritirare)
                         // told: il cliente ha spiegato tutto ed è uscito; driver: dov'è, se è accanto all'auto
  race: null,
  letters: 0,
  mainCounted: false,
  nightT: 0,
  shift: 'morning',      // 'morning' | 'break' | 'afternoon' (clock.js)
  breakT: 0,             // secondi di pausa già passati
  wrapT: 0,              // secondi da quando si aspetta che escano gli ultimi clienti
  dirt: [],              // macchie sul pavimento del negozio: { x, z, kind, left, obj }
  phoned: false,         // il telefono ha già squillato stanotte
  rested: 0,             // quanto si cammina più svelti oggi, secondo dove si è dormito
  drove: [],             // chi ha già guidato in questo giro di turni (indici dei giocatori)
  offers: [],            // gare proposte stanotte dal cugino, o dal boss
  home: { tier: 0, items: [] },   // casa dei giocatori (home.js): 0 = branda nel retrobottega
  subT: 0,
  open: false,           // insegna accesa: la giornata è in corso
  skip: false,           // tasto K delle prove
  shopName: 'Officina Napoli',
  orders: {},            // pezzi ordinati dal tablet, in arrivo con il furgone
  van: null,             // furgone in viaggio (delivery.js)
  today: newToday(),     // giornata vera: auto consegnate, vendite, soldi riciclati, ultimo pezzo montato
  covered: true,         // telo sull'auto da corsa: ogni mattina la si ritrova coperta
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
  scene: null, garage: null, city: null, board: null, calendar: null, arch: null, sw: null, tower: null, roofs: null, mainCar: null, cover: null, fish: null, window: null, cat: null, smoke: null,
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
export function carPerf(m = S.main) {
  return {
    vmax: 24 * (1 + 0.08 * Math.max(0, m.motore - 1)) * (1 + 0.1 * m.turbo) * (1 + 0.005 * (m.cambio + m.iniettori + m.radiatore + m.pompa)),
    accel: 16 * (1 + 0.03 * (m.frizione + m.cambio + m.semiassi + m.iniettori) + 0.01 * m.cerchi),
    brake: 14 + 6 * m.freni + m.pneumatici,
    steer: 1.5 + 0.3 * m.sospensioni + 0.04 * (m.sterzo + m.braccetti + m.pneumatici),
    offroad: 1.4 - 0.25 * m.pneumatici,       // quanto si rallenta fuori strada
    cooldown: 1 - 0.15 * m.alternatore,       // attesa tra un trucco e l'altro
    shift: 0.12 - 0.03 * m.cambio,             // secondi persi a ogni cambiata
  };
}

// Cambio automatico a cinque marce. A ogni cambiata il motore stacca un attimo: meno, con un cambio migliore.
const GEARS = [0.18, 0.35, 0.54, 0.76, 1.02];   // velocità massima di ogni marcia, rispetto a quella dell'auto
function shift(car, dt, pf) {
  const v = Math.abs(car.v) / pf.vmax;
  car.cut = Math.max(0, (car.cut || 0) - dt);
  let g = car.g || 0;
  if (v > GEARS[g] * 0.97 && g < GEARS.length - 1) { g++; car.cut = pf.shift; }
  while (g > 0 && v < GEARS[g - 1] * 0.8) g--;
  car.g = g;
  car.gear = car.v < -0.3 ? 'R' : v < 0.01 ? 'N' : String(g + 1);
  car.rpm = clamp(v < 0.01 ? 0.1 : 0.2 + 0.8 * (v / GEARS[g]), 0, 1);
}

// Fisica semplice dell'auto da corsa. I comandi vanno da 0 a 1 (il pad è graduale).
export function drive(car, inp, dt, off, pf) {
  shift(car, dt, pf);
  if (inp.up && !(car.cut > 0)) car.v += pf.accel * inp.up * dt * (1 - Math.max(car.v, 0) / pf.vmax);
  if (inp.down) car.v -= (car.v > 0 ? pf.brake : 6) * inp.down * dt;
  if ((!inp.up || car.cut > 0) && !inp.down) car.v *= 1 - 0.6 * dt;
  car.v = clamp(car.v, -8, pf.vmax);
  if (off) car.v *= 1 - pf.offroad * dt;
  if (Math.abs(car.v) > 0.5) {
    const s = inp.left - inp.right;
    car.h += s * pf.steer * dt * Math.sign(car.v) * Math.min(1, Math.abs(car.v) / 9);
  }
  car.x += -Math.sin(car.h) * car.v * dt;
  car.z += -Math.cos(car.h) * car.v * dt;
}

export function nearest(x, z, samples) {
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
