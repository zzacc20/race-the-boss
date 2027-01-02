// Salvataggio nel browser: uno solo, scritto all'inizio di ogni nuovo giorno.
// Durante la giornata e la gara non si salva: chi chiude la pagina riparte dal mattino.
import { S, SHOP_ITEMS } from './state.js';
import { loadBoxes, dropCarton } from './delivery.js';
import { addDecor } from './decor.js';
import { loadDirt } from './clock.js';
import { setHome } from './home.js';
import { saveCustomers, loadCustomers } from './overnight.js';
import { build, shelfSlots } from './progress.js';

const VERSION = 2;   // 2: pianta simmetrica, si parte dal solo negozio

// Partite di prova (?prova=boss, ?prova=crescita): hanno un salvataggio loro, quindi non leggono
// né toccano mai quello della partita vera. t: secondi già passati nella prima giornata.
const TESTS = {
  boss: {
    info: 'parte dal pomeriggio del giorno 14, con il boss in arrivo.',
    key: 'officina-napoli:prova',
    t: 540,   // sono le 17:15: mancano 3 minuti alla chiusura
    shift: 'afternoon',
    open: true,
    start: {
      version: VERSION, day: 14, money: 3500, dirty: 600, suspicion: 15, cars: 20, xp: 190, wins: 2, hunger: 20, mainCounted: true,
      built: ['garage', 'scaffali', 'officina'], gains: [1850],
      inv: { 'motore:1': 1, 'freni:1': 1, 'sospensioni:1': 1, 'marmitta:1': 1, 'olio:1': 4, 'pappa:1': 2 },
      main: { motore: 2, freni: 2, sospensioni: 1, marmitta: 1, turbo: 1, fumo: 1, slick: 0, clacson: 0 },
      shelves: { s1: ['olio:1', 'olio:2', 'deo:1'], s2: ['portachiavi:1', 'deo:2'], s3: [] },
    },
  },
  crescita: {
    info: 'livello 7, 7 gare vinte e 60000 € per provare gli ampliamenti.',
    key: 'officina-napoli:prova-crescita',
    t: 0,
    start: {
      version: VERSION, day: 8, money: 60000, dirty: 1500, suspicion: 5, cars: 20, xp: 1130, wins: 7, hunger: 20, mainCounted: true,
      built: ['garage', 'officina'], gains: [3000],
      inv: { 'olio:3': 3, 'filtroOlio:1': 3, 'cinghia:2': 3, 'batteria:2': 3, 'dischi:3': 3, 'ammortizzatori:1': 3, 'pappa:1': 2 },
      // Auto adatta a 7 vittorie: con una più debole il rivale non si prende.
      main: { motore: 3, freni: 3, sospensioni: 3, marmitta: 2, pneumatici: 2, cerchi: 2, radiatore: 2, turbo: 2, fumo: 0, slick: 0, clacson: 1 },
      shelves: { s1: ['olio:1', 'lavavetri:2', 'kitFrizione:3'], s2: [], s3: [] },
    },
  },
};
export const TEST = TESTS[new URLSearchParams(location.search).get('prova')] || null;

// Il gioco ha cambiato nome: le chiavi restano quelle vecchie per non perdere i salvataggi.
const KEY = TEST ? TEST.key : 'officina-napoli:save';

const FIELDS = ['shopName', 'money', 'dirty', 'suspicion', 'cars', 'xp', 'wins', 'day', 'hunger', 'letters', 'mainCounted', 'emergencyDay', 'covered', 'safe', 'inspections', 'rep', 'reorder', 'market', 'loyal', 'gains', 'causes', 'stolen', 'rested', 'look', 'looks', 'drove'];

// Restituisce false se il browser non permette di salvare.
export function saveGame() {
  const data = { version: VERSION, inv: S.inv, hatch: S.hatch, main: S.main, built: S.built, boss: S.boss, trouble: S.trouble, home: S.home, dirt: S.dirt.map((d) => [d.x, d.z, d.kind]), cartons: S.cartons.map((c) => [c.x, c.z]), works: S.works, staff: S.staff, prices: S.prices, shelves: {} };
  data.boxes = S.boxes.map((b) => b.items);
  data.customers = saveCustomers();   // auto rimaste sui ponti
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

// Il salvataggio, oppure null se non c'è o non è leggibile. old: c'è, ma è di una versione con un'altra pianta.
export function readSave(old = false) {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return data && (data.version === VERSION) !== old && data.day >= 1 ? data : null;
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
  loadDirt(data.dirt || []);
  for (const [x, z] of data.cartons || []) dropCarton(x, z);
  if (data.home) setHome(data.home);
  loadCustomers(data.customers || []);
  for (const sh of S.shelves) {
    const items = (data.shelves && data.shelves[sh.id]) || [];
    sh.fallen = (data.fallen || []).includes(sh.id);
    sh.items = items.filter((k) => SHOP_ITEMS[k.split(':')[0]]).slice(0, shelfSlots());
  }
}
