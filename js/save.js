// Salvataggio nel browser: uno solo, scritto all'inizio di ogni nuovo giorno.
// Durante la giornata e la gara non si salva: chi chiude la pagina riparte dal mattino.
import { S, SHOP_ITEMS, SHELF_SLOTS } from './state.js';

// Partita di prova (?prova=boss): parte dalla sera prima della visita del boss e ha un salvataggio suo,
// quindi non legge né tocca mai quello della partita vera.
export const TEST = new URLSearchParams(location.search).get('prova') === 'boss';

// Il gioco ora si chiama Race the Boss: la chiave resta quella vecchia per non perdere i salvataggi.
const KEY = TEST ? 'officina-napoli:prova' : 'officina-napoli:save';
const VERSION = 1;

export const TEST_T = 540;   // secondi già passati: sono le 17:00, mancano 3 minuti alla notte
export const TEST_START = {
  version: VERSION, day: 14, money: 3500, dirty: 600, suspicion: 15, cars: 20, hunger: 20, mainCounted: true,
  inv: { 'motore:1': 1, 'freni:1': 1, 'sospensioni:1': 1, 'marmitta:1': 1, 'olio:1': 4, 'pappa:1': 2 },
  main: { motore: 2, freni: 2, sospensioni: 1, marmitta: 1, turbo: 1, fumo: 1, slick: 0, clacson: 0 },
  drivers: [],
  shelves: { s1: ['olio', 'olio', 'deo'], s2: ['portachiavi', 'deo'], s3: [] },
};
const FIELDS = ['money', 'dirty', 'suspicion', 'cars', 'day', 'hunger', 'letters', 'mainCounted', 'emergencyDay', 'covered', 'safe', 'inspections'];

// Restituisce false se il browser non permette di salvare.
export function saveGame() {
  const data = { version: VERSION, inv: S.inv, hatch: S.hatch, main: S.main, boss: S.boss, trouble: S.trouble, drivers: [...S.driverHistory], shelves: {} };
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
  S.inv = { ...data.inv };
  S.hatch = { ...data.hatch };
  Object.assign(S.main, data.main);
  Object.assign(S.boss, data.boss);
  Object.assign(S.trouble, data.trouble);
  S.driverHistory = new Set(data.drivers);
  for (const sh of S.shelves) {
    const items = (data.shelves && data.shelves[sh.id]) || [];
    sh.fallen = (data.fallen || []).includes(sh.id);
    sh.items = items.filter((id) => SHOP_ITEMS[id]).slice(0, SHELF_SLOTS);
  }
}
