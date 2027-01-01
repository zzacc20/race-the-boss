// Salvataggio nel browser: uno solo, scritto all'inizio di ogni nuovo giorno.
// Durante la giornata e la gara non si salva: chi chiude la pagina riparte dal mattino.
import { S, SHOP_ITEMS, SHELF_SLOTS } from './state.js';

const KEY = 'officina-napoli:save';
const VERSION = 1;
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
