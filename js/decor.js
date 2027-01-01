// Lavori sull'edificio: facciate da imbiancare a mano, asfalto nuovo, oggetti da piazzare dove si vuole.
// Ogni cosa alza la reputazione (outsideRep in state.js).
import * as M from './models.js';
import { LAYOUT, SPOTS, OBST, KEEP_CLEAR, addBox, removeBox, setPaint, setAsphalt } from './world.js';
import { S, G, JOBS, DECOR, splitKey, toast, fanta } from './state.js';
import { priceLevel } from './market.js';
import { navChanged } from './nav.js';
import { buySound, brushSound, doneSound } from './audio.js';

const PAINT_TIME = 9;   // secondi per una facciata, tenendo premuto
const defOf = (id) => DECOR.find((d) => d.id === id);

// ---------- facciate e asfalto ----------
export const painting = (id) => S.works[id] !== undefined && S.works[id] < 1;

export function buyJob(j) {
  if (S.works[j.id] !== undefined) return;
  if (S.money < j.price) return toast(`Ti servono ${j.price} € puliti`);
  S.money -= j.price;
  buySound();
  S.works[j.id] = j.paint ? 0 : 1;
  if (j.paint) return toast(`Vernice comprata. ${j.name}: andate davanti al muro e tenete premuto.`);
  applyWorks();
  toast(`${j.name}: fatto. Reputazione +${j.rep}.`);
}

let brush = 0;
// Chiamata finché il giocatore tiene premuto davanti al muro.
export function paint(id, dt) {
  const j = JOBS.find((x) => x.id === id);
  S.works[id] = Math.min(1, S.works[id] + dt / PAINT_TIME);
  setPaint(id, S.works[id]);
  brush -= dt;
  if (brush <= 0) { brush = 0.42; brushSound(); }
  if (S.works[id] < 1) return;
  doneSound();
  toast(`Muro come nuovo! Reputazione +${j.rep}.`);
  fanta('*miao* (che bel colore)');
}

// Allinea muri e asfalto allo stato, al caricamento e dopo un acquisto.
export function applyWorks() {
  for (const j of JOBS) if (j.paint) setPaint(j.id, S.works[j.id] || 0);
  setAsphalt(S.works.asfalto >= 1);
}

// ---------- oggetti ----------
let lastId = 0;

export const countDecor = (id) => S.decor.filter((d) => d.id === id).length;

// Si può mettere qui? Lontano da corsie, porte, mobili, muri e punti dove si lavora.
export function canPlace(id, x, z) {
  const r = defOf(id).size + 0.15, B = LAYOUT.bounds;
  if (x - r < B.minX || x + r > B.maxX || z - r < B.minZ || z + r > B.maxZ) return false;
  if (KEEP_CLEAR.some(([x0, x1, z0, z1]) => x + r > x0 && x - r < x1 && z + r > z0 && z - r < z1)) return false;
  if (OBST.some((b) => x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1)) return false;
  return !SPOTS.some((s) => !s.id.startsWith('decor:') && !s.id.startsWith('box:') && !s.id.startsWith('paint:') && Math.hypot(s.x - x, s.z - z) < r + 0.9);
}

export function addDecor(id, x, z, r) {
  const size = defOf(id).size, d = { id, x, z, r, n: ++lastId };
  d.obj = M.makeDecor(id);
  d.obj.position.set(x, 0, z);
  d.obj.rotation.y = r;
  G.garage.add(d.obj);
  d.box = addBox(x, z, size, size);
  d.spot = { id: `decor:${d.n}`, x, z, r: size + 0.9 };
  SPOTS.push(d.spot);
  S.decor.push(d);
  navChanged();
  return d;
}

export function removeDecor(d) {
  d.obj.removeFromParent();
  removeBox(d.box);
  SPOTS.splice(SPOTS.indexOf(d.spot), 1);
  S.decor = S.decor.filter((x) => x !== d);
  navChanged();
}
export const decorAt = (spotId) => S.decor.find((d) => `decor:${d.n}` === spotId);
export const decorName = (id) => defOf(id).name;
export const decorSize = (id) => defOf(id).size;

// ---------- attrazioni ----------
// Cartelloni e gonfiabili portano gente; il cartello degli sconti funziona solo se c'è davvero uno sconto.
export function attraction() {
  const onSale = S.shelves.some((sh) => sh.items.some((k) => priceLevel(splitKey(k)[0]) < 2));
  return 1 + DECOR.reduce((n, d) => n + (d.draw || 0) * Math.min(d.max, countDecor(d.id)) * (d.id === 'sconti' && !onSale ? 0 : 1), 0);
}
// Pupazzi ad aria che si agitano, a insegna accesa.
let clock = 0;
export function updateDecor(dt) {
  clock += dt;
  for (const d of S.decor) if (d.obj.userData.update) d.obj.userData.update(S.open ? clock * 1.4 : Math.sin(clock * 0.3) * 0.2);
}
