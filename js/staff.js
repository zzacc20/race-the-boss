// Dipendenti: la cassiera batte gli scontrini, il magazziniere sistema i pacchi e riempie gli scaffali.
// Lavorano a insegna accesa e si pagano ogni mattina in soldi puliti.
import * as M from './models.js';
import { LAYOUT, shelfStand } from './world.js';
import { S, G, STAFF, SHOP_TYPES, key, inv, takeInv, splitKey, toast } from './state.js';
import { sellPrice } from './market.js';
import { level, shelfSlots } from './progress.js';
import { addPerson, sendTo } from './traffic.js';
import { liftBox, storeBox, placeBox } from './delivery.js';
import { buySound } from './audio.js';

const LOAD = 4;           // prodotti che il magazziniere porta in un giro
const team = {};          // ruolo -> personaggio presente in questo momento

export const staffLocked = (role) => (level() < STAFF[role].level ? `livello ${STAFF[role].level}` : '');
export const wages = () => Object.keys(S.staff).filter((r) => S.staff[r]).reduce((n, r) => n + STAFF[r].wage, 0);
export const cashierOn = () => !!team.cassiere && team.cassiere.idle;

export function hire(role) {
  const d = STAFF[role];
  if (S.staff[role] || staffLocked(role)) return;
  if (S.money < d.wage) return toast(`Ti servono ${d.wage} € puliti per la prima giornata.`);
  S.money -= d.wage;
  S.staff[role] = true;
  buySound();
  toast(`${d.name}: assunzione fatta. ${d.wage} € al giorno.`);
}
export function fire(role) {
  delete S.staff[role];
  leave(role);
  toast(`${STAFF[role].name}: da oggi non lavora più con voi.`);
}

// Ogni mattina. Chi non viene pagato se ne va. Restituisce la riga da mostrare, o ''.
export function payStaff() {
  const due = wages();
  if (!due) return '';
  if (S.money >= due) {
    S.money -= due;
    return `Paghe di oggi: ${due} €.`;
  }
  S.staff = {};
  return `Mancavano ${due - S.money} € per le paghe: i dipendenti se ne sono andati.`;
}

// ---------- presenza ----------
function arrive(role) {
  const at = role === 'cassiere' ? { x: LAYOUT.till.x, z: LAYOUT.till.z } : { x: LAYOUT.store.x + 2, z: LAYOUT.store.z + 1.4 };
  const n = addPerson(M.makeStaff(role), at.x, at.z, { speed: 3, staff: role, job: null });
  n.obj.rotation.y = role === 'cassiere' ? Math.PI / 2 : Math.PI;
  team[role] = n;
}
function leave(role) {
  const n = team[role];
  if (!n) return;
  drop(n);
  delete team[role];
  G.garage.remove(n.obj);
  G.npcs = G.npcs.filter((m) => m !== n);
}
// Lascia quello che ha in mano: il pacco a terra, la merce di nuovo in magazzino.
function drop(n) {
  if (!n.job) return;
  if (n.job.box && n.job.box.held) { n.hands = null; placeBox(n.job.box, n.obj.position.x, n.obj.position.z); }
  for (const k of n.job.goods || []) S.inv[k] = inv(k) + 1;
  if (n.hands) n.hands.removeFromParent();
  n.hands = null;
  n.job = null;
}

export const sendStaffHome = () => Object.keys(team).forEach(leave);

export function updateStaff(redrawShelf) {
  for (const role of Object.keys(STAFF)) {
    const here = team[role] && G.npcs.includes(team[role]);
    if (team[role] && !here) { drop(team[role]); delete team[role]; }
    if (S.open && S.staff[role] && !here) arrive(role);
    else if ((!S.open || !S.staff[role]) && here) leave(role);
  }
  const n = team.magazziniere;
  if (n && n.idle && !n.job) newJob(n, redrawShelf);
  if (n && n.hands) n.hands.position.set(0, 1.0, -0.62);
}

// ---------- magazziniere ----------
function newJob(n, redrawShelf) {
  const store = { x: LAYOUT.store.x, z: LAYOUT.store.z };
  const box = S.boxes.find((b) => !b.held);
  if (box) {
    n.job = { box };
    sendTo(n, [{ x: box.x, z: box.z, act: () => {
      if (box.held || !S.boxes.includes(box)) { n.job = null; return sendTo(n, [store]); }   // l'ha preso un giocatore
      liftBox(box);
      n.obj.add(box.obj);
      box.obj.scale.setScalar(0.8);
      box.obj.rotation.set(0, 0, 0);
      n.hands = box.obj;
    } }, store], () => {
      if (n.job && n.hands) { storeBox(box, true); n.hands = null; }
      n.job = null;
    });
    return;
  }
  // Scaffale più vuoto, riempito con la merce più cara, un prodotto per tipo.
  const sh = S.shelves.filter((s) => !s.fallen && s.items.length < shelfSlots()).sort((a, b) => a.items.length - b.items.length)[0];
  const stock = SHOP_TYPES.flatMap((id) => [1, 2, 3].map((t) => key(id, t))).filter((k) => inv(k) > 0)
    .sort((a, b) => sellPrice(...splitKey(b)) - sellPrice(...splitKey(a)));
  if (!sh || !stock.length) return;
  n.job = { goods: [] };
  sendTo(n, [{ ...store, act: () => {
    const room = Math.min(LOAD, shelfSlots() - sh.items.length);
    for (let i = 0; n.job.goods.length < room && i < 12; i++) {
      const left = stock.filter((k) => inv(k) > 0);
      if (!left.length) break;
      const k = left[i % left.length];
      if (takeInv(k)) n.job.goods.push(k);
    }
    n.hands = M.makeParcel();
    n.hands.scale.setScalar(0.65);
    n.obj.add(n.hands);
  } }, shelfStand(sh)], () => {
    while (n.job.goods.length && sh.items.length < shelfSlots() && !sh.fallen) sh.items.push(n.job.goods.pop());
    redrawShelf(sh);
    drop(n);
  });
}
