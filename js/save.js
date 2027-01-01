// Salvataggio nel browser: uno solo, scritto all'inizio di ogni nuovo giorno.
// Durante la giornata e la gara non si salva: chi chiude la pagina riparte dal mattino.
import { S, SHOP_ITEMS, XP_CAR, REP_WORK_MAX } from './state.js';
import { loadBoxes } from './delivery.js';
import { addDecor } from './decor.js';
import { build, shelfSlots } from './progress.js';

const VERSION = 1;

// Partite di prova (?prova=boss, ?prova=crescita): hanno un salvataggio loro, quindi non leggono
// né toccano mai quello della partita vera. t: secondi già passati nella prima giornata.
const TESTS = {
  boss: {
    info: 'parte dal giorno 14, con il boss in arrivo.',
    key: 'officina-napoli:prova',
    t: 540,   // sono le 17:00, mancano 3 minuti alla chiusura
    open: true,
    start: {
      version: VERSION, day: 14, money: 3500, dirty: 600, suspicion: 15, cars: 20, xp: 190, wins: 2, hunger: 20, mainCounted: true,
      built: ['scaffale4', 'capannone'],
      inv: { 'motore:1': 1, 'freni:1': 1, 'sospensioni:1': 1, 'marmitta:1': 1, 'olio:1': 4, 'pappa:1': 2 },
      main: { motore: 2, freni: 2, sospensioni: 1, marmitta: 1, turbo: 1, fumo: 1, slick: 0, clacson: 0 },
      drivers: [],
      shelves: { s1: ['olio:1', 'olio:2', 'deo:1'], s2: ['portachiavi:1', 'deo:2'], s3: [] },
    },
  },
  crescita: {
    info: 'livello 7, 7 gare vinte e 60000 € per provare gli ampliamenti.',
    key: 'officina-napoli:prova-crescita',
    t: 0,
    start: {
      version: VERSION, day: 8, money: 60000, dirty: 1500, suspicion: 5, cars: 20, xp: 1130, wins: 7, hunger: 20, mainCounted: true,
      built: [],
      inv: { 'olio:3': 3, 'filtroOlio:1': 3, 'cinghia:2': 3, 'batteria:2': 3, 'dischi:3': 3, 'ammortizzatori:1': 3, 'pappa:1': 2 },
      // Auto adatta a 7 vittorie: con una più debole il rivale non si prende.
      main: { motore: 3, freni: 3, sospensioni: 3, marmitta: 2, pneumatici: 2, cerchi: 2, radiatore: 2, turbo: 2, fumo: 0, slick: 0, clacson: 1 },
      drivers: [],
      shelves: { s1: ['olio:1', 'lavavetri:2', 'kitFrizione:3'], s2: [], s3: [] },
    },
  },
};
export const TEST = TESTS[new URLSearchParams(location.search).get('prova')] || null;

// Il gioco ora si chiama Race the Boss: le chiavi restano quelle vecchie per non perdere i salvataggi.
const KEY = TEST ? TEST.key : 'officina-napoli:save';

const FIELDS = ['shopName', 'money', 'dirty', 'suspicion', 'cars', 'xp', 'wins', 'day', 'hunger', 'letters', 'mainCounted', 'emergencyDay', 'covered', 'safe', 'inspections', 'rep', 'reorder', 'market', 'loyal'];

// Restituisce false se il browser non permette di salvare.
export function saveGame() {
  const data = { version: VERSION, inv: S.inv, hatch: S.hatch, main: S.main, built: S.built, boss: S.boss, trouble: S.trouble, drivers: [...S.driverHistory], works: S.works, staff: S.staff, prices: S.prices, shelves: {} };
  data.boxes = S.boxes.map((b) => b.items);
  data.decor = S.decor.map(({ id, x, z, r }) => ({ id, x, z, r }));
  for (const f of FIELDS) data[f] = S[f];
  for (const sh of S.shelves) data.shelves[sh.id] = sh.items;
  data.fallen = S.shelves.filter((sh) => sh.fallen).map((sh) => sh.id);
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    return false;
  }
}

// Il salvataggio, oppure null se non c'è o non è leggibile.
export function readSave() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return data && data.version === VERSION && data.day >= 1 ? data : null;
  } catch (e) {
    return null;
  }
}

// Partita persa: si riparte da zero.
export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch (e) {
    // senza salvataggi non c'è niente da togliere
  }
}

export function applySave(data) {
  for (const f of FIELDS) if (data[f] !== undefined) S[f] = data[f];
  // Salvataggi di prima dei livelli: i punti si ricavano dalle auto già riparate.
  if (data.xp === undefined) S.xp = S.cars * XP_CAR;
  // Salvataggi di prima della reputazione: valevano le auto riparate.
  if (data.rep === undefined) S.rep = Math.min(REP_WORK_MAX, S.cars * 2);
  for (const id of data.built || []) build(id);
  S.works = { ...data.works };
  S.staff = { ...data.staff };
  S.prices = { ...data.prices };
  for (const d of data.decor || []) addDecor(d.id, d.x, d.z, d.r);
  loadBoxes(data.boxes || []);
  S.inv = { ...data.inv };
  S.hatch = { ...data.hatch };
  Object.assign(S.main, data.main);
  Object.assign(S.boss, data.boss);
  Object.assign(S.trouble, data.trouble);
  S.driverHistory = new Set(data.drivers);
  for (const sh of S.shelves) {
    const items = (data.shelves && data.shelves[sh.id]) || [];
    sh.fallen = (data.fallen || []).includes(sh.id);
    // Prima delle tre qualità c'era solo il nome: vale come pezzotto.
    sh.items = items.map((k) => (k.includes(':') ? k : `${k}:1`)).filter((k) => SHOP_ITEMS[k.split(':')[0]]).slice(0, shelfSlots());
  }
}
