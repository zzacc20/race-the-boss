// Ordini dal tablet: il furgone lascia dei pacchi nella zona di scarico. La merce si può usare solo
// dopo averli portati agli scaffali del magazzino, a mano (carry.js) o con il magazziniere (staff.js).
import * as M from './models.js';
import { LAYOUT, LANE, SPOTS } from './world.js';
import { S, G, PARTS, SHOP_ITEMS, addInv, splitKey, partLabel, productLabel, toast } from './state.js';
import { addCar, driveTo } from './traffic.js';
import { boxSound } from './audio.js';

const UNLOAD = 1.5;   // secondi fermo a scaricare
const BOX_SIZE = 8;   // pezzi in un pacco

const total = (bag) => Object.values(bag).reduce((a, b) => a + b, 0);
export const inBoxes = (k) => S.boxes.reduce((n, b) => n + (b.items[k] || 0), 0);
// In arrivo: ancora sul furgone, o in un pacco da sistemare.
export const ordered = (k) => (S.orders[k] || 0) + inBoxes(k);
export const boxCount = (b) => total(b.items);
export const itemName = (k) => {
  const [id, tier] = splitKey(k);
  return id === 'pappa' ? 'Pappa per Fanta' : PARTS[id] ? partLabel(id, tier) : SHOP_ITEMS[id] ? productLabel(id, tier) : k;
};
export const boxText = (b) => Object.entries(b.items).map(([k, n]) => `${n} × ${itemName(k)}`).join(', ');

export function order(k, n = 1) {
  S.orders[k] = (S.orders[k] || 0) + n;
}

// ---------- pacchi ----------
let lastBox = 0;

// Mette un pacco a terra: modello e punto d'interazione.
export function placeBox(b, x, z) {
  Object.assign(b, { x, z });
  b.obj.position.set(x, 0, z);
  b.obj.rotation.set(0, 0, 0);
  b.obj.scale.setScalar(1);
  G.garage.add(b.obj);
  b.spot = { id: `box:${b.id}`, x, z, r: 1.6 };
  SPOTS.push(b.spot);
  b.held = false;
}
export function liftBox(b) {
  SPOTS.splice(SPOTS.indexOf(b.spot), 1);
  b.held = true;
  boxSound();
}
// Un pacco vuoto lascia il cartone: buttato nel cassone vale qualcosa.
export const CARTON = 10;
let lastCarton = 0;
export function dropCarton(x, z) {
  const c = { x, z, obj: M.makeCarton(), spot: { id: `carton:${++lastCarton}`, x, z, r: 1.3 } };
  c.obj.position.set(x, 0, z);
  c.obj.rotation.y = (x * 5 + z) % 6.28;
  G.garage.add(c.obj);
  SPOTS.push(c.spot);
  S.cartons.push(c);
}
export function liftCarton(c) {
  S.cartons = S.cartons.filter((x) => x !== c);
  SPOTS.splice(SPOTS.indexOf(c.spot), 1);
  boxSound();
}
// Il contenuto va in magazzino e resta il cartone.
export function storeBox(b, quiet = false) {
  for (const k of Object.keys(b.items)) addInv(k, b.items[k]);
  const o = b.obj.getWorldPosition(b.obj.position.clone());
  dropBox(b);
  dropCarton(o.x, o.z);
  boxSound();
  if (!quiet) toast(`In magazzino: ${boxText(b)}.`);
}
export function dropBox(b) {
  if (!b.held) SPOTS.splice(SPOTS.indexOf(b.spot), 1);
  b.obj.removeFromParent();
  S.boxes = S.boxes.filter((x) => x !== b);
}
function newBox(items) {
  const b = { id: ++lastBox, items, obj: M.makeParcel(), spot: null, held: false };
  const free = LAYOUT.drops.find((d) => !S.boxes.some((o) => !o.held && Math.hypot(o.x - d.x, o.z - d.z) < 0.8));
  // Posti finiti: si aggiunge all'ultimo pacco, che diventa più pieno.
  if (!free) {
    const last = S.boxes[S.boxes.length - 1];
    for (const k of Object.keys(items)) last.items[k] = (last.items[k] || 0) + items[k];
    return;
  }
  S.boxes.push(b);
  placeBox(b, free.x, free.z);
}

// Trasforma tutto quello che è stato ordinato in pacchi da sistemare. Restituisce quanti pezzi sono.
export function deliver() {
  const n = total(S.orders);
  let items = {};
  for (const [k, q] of Object.entries(S.orders)) {
    for (let i = 0; i < q; i++) {
      items[k] = (items[k] || 0) + 1;
      if (total(items) === BOX_SIZE) { newBox(items); items = {}; }
    }
  }
  if (total(items)) newBox(items);
  S.orders = {};
  return n;
}

// Pacchi rimasti in un salvataggio.
export function loadBoxes(list) {
  for (const items of list) newBox({ ...items });
}

// ---------- furgone ----------
export function updateDelivery(dt) {
  const V = S.van;
  if (!V) {
    if (!total(S.orders)) return;
    const npc = addCar(M.makeVan(), { half: 2.8 });
    S.van = { npc, t: UNLOAD };
    // Entra nella zona di scarico, gira e si ferma con il muso già verso l'uscita.
    driveTo(npc, [{ x: -7.5, z: LANE.top }, { x: -7.5, z: LANE.topEast - 0.6 }, { x: 1, z: LANE.topEast - 0.6, h: -Math.PI / 2 }]);
    return;
  }
  if (!V.npc.idle) return;
  V.t -= dt;
  if (V.t > 0) return;
  const before = S.boxes.length, n = deliver();
  toast(`Consegna arrivata: ${n} ${n === 1 ? 'pezzo' : 'pezzi'}, ${Math.max(1, S.boxes.length - before) === 1 ? 'un pacco' : `${S.boxes.length - before} pacchi`} da portare in magazzino.`);
  boxSound();
  driveTo(V.npc, [{ x: 34, z: LANE.topEast, act: () => { S.van = null; } }, { x: 130, z: LANE.topEast }], () => true);
}
