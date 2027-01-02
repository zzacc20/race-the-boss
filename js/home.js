// Casa dei giocatori: dalla branda nel retrobottega all'appartamento grande. Ci si dorme la sera, per chiudere la giornata;
// il computer serve solo a comprare arredi. Dormire bene fa camminare più svelti il giorno dopo.
import * as M from './models.js';
import { S, G, HOMES, FURNITURE, toast, fanta } from './state.js';
import { SPOTS, buildHouse, placeFurniture } from './world.js';
import { navChanged } from './nav.js';
import { needsPad } from './pad.js';
import { buySound } from './audio.js';

// Allinea la casa allo stato: al caricamento e dopo un acquisto.
export function setHome({ tier, items }) {
  S.home = { tier, items: [] };
  buildHouse(G.garage, tier);
  for (const id of items) furnish(id);
  navChanged();
}
function furnish(id) {
  const f = FURNITURE.find((x) => x.id === id);
  if (!f || S.home.items.includes(id)) return;
  S.home.items.push(id);
  placeFurniture(G.garage, M.makeFurniture(id), f);
  navChanged();
}

export const nextHome = () => HOMES[S.home.tier + 1] || null;
export function buyHome() {
  const h = nextHome();
  if (!h) return;
  if (S.money < h.price) return toast(`Ti servono ${h.price} € puliti`);
  S.money -= h.price;
  setHome({ tier: S.home.tier + 1, items: S.home.items });
  buySound();
  toast(`Casa nuova: ${h.name}, ${h.text}. È dietro il garage.`);
  fanta('*miao* (il divano è mio)');
}
export function buyFurniture(f) {
  if (S.home.items.includes(f.id) || S.home.tier < f.tier) return;
  if (S.money < f.price) return toast(`Ti servono ${f.price} € puliti`);
  S.money -= f.price;
  furnish(f.id);
  buySound();
  toast(`${f.name}: consegnato e montato.`);
}

// ---------- dormire ----------
const awake = () => G.players.filter((p) => !needsPad(p) && !p.asleep);
export const sleepers = () => { const n = G.players.filter((p) => !needsPad(p)).length; return n > 1 ? `${n - awake().length} su ${n} a letto` : ''; };
export const allAsleep = () => !awake().length;
export function lie(p) {
  p.menu = null;
  p.asleep = true;
  const b = SPOTS.find((s) => s.id === 'bed');
  p.mesh.position.set(b.x, 0, b.z);
  if (!allAsleep()) toast(`${p.name} va a dormire. La notte finisce quando sono tutti a letto.`);
}
export const wake = (p) => { p.asleep = false; };
