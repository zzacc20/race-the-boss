// Progressione: punti e livelli, gare vinte, ampliamenti dell'edificio.
import { S, G, toast, fanta } from './state.js';
import { PARTS, PART_TYPES, SHOP_ITEMS, SHOP_TYPES, LEVELS, UPGRADES } from './catalog.js';
import { buildUpgrade, STALLS } from './world.js';
import { navChanged } from './nav.js';

const NEWS = 10;   // secondi: le novità sono lunghe da leggere

export const level = () => LEVELS.filter((l) => S.xp >= l.xp).length;
export const levelName = () => LEVELS[level() - 1].name;
// Punti che servono per il prossimo livello, oppure null all'ultimo.
export const nextXp = () => (LEVELS[level()] ? LEVELS[level()].xp : null);
export const levelText = () => `${level()}${nextXp() === null ? '' : ` (${S.xp}/${nextXp()})`}`;

export const openParts = () => PART_TYPES.filter((t) => PARTS[t].level <= level());
export const openProducts = () => SHOP_TYPES.filter((t) => SHOP_ITEMS[t].level <= level());
const namesAt = (n) => [...Object.values(PARTS), ...Object.values(SHOP_ITEMS)].filter((d) => d.level === n).map((d) => d.name);

// La qualità "da corsa" si guadagna in gara: servono tante vittorie quanto il livello del pezzo.
export const tierOpen = (def, tier) => tier < 3 || S.wins >= def.level;

export function addXp(n) {
  const before = level();
  S.xp += n;
  if (level() === before) return;
  fanta('*miao!* (siamo saliti di livello)');
  toast(`Livello ${level()}: ${levelName()}!`, null, NEWS);
  const news = namesAt(level());
  toast(news.length ? `Novità al PC: ${news.join(', ')}.` : 'Novità al PC, tra gli ampliamenti.', null, NEWS);
}

export function addWin() {
  S.wins++;
  const news = S.wins <= level() ? namesAt(S.wins) : [];
  toast(`Gare vinte: ${S.wins}.${news.length ? ` Qualità da corsa sbloccata: ${news.join(', ')}.` : ''}`, null, NEWS);
}

// ---------- ampliamenti ----------
export const has = (id) => S.built.includes(id);
export const shelfSlots = () => (has('ripiani') ? 9 : 6);

// Cosa manca per comprare un ampliamento, oppure '' se si può.
export function missing(u) {
  const out = [];
  if (level() < u.level) out.push(`livello ${u.level}`);
  if (S.wins < u.wins) out.push(u.wins === 1 ? '1 gara vinta' : `${u.wins} gare vinte`);
  if (u.needs && !has(u.needs)) out.push(UPGRADES.find((x) => x.id === u.needs).name);
  return out.join(', ');
}

// Costruisce davvero: usata dall'acquisto e dal caricamento della partita.
export function build(id) {
  if (has(id)) return;
  S.built.push(id);
  for (const sh of buildUpgrade(G.garage, id)) S.shelves.push({ ...sh, items: [], fallen: false });
  navChanged();
  // Auto rimaste dove ora c'è la seconda sala: il carro attrezzi è già passato.
  for (const n of G.npcs.filter((x) => x.stall && !STALLS.some((s) => s.id === x.stall))) {
    G.garage.remove(n.obj);
    G.npcs = G.npcs.filter((x) => x !== n);
    for (const p of G.npcs) if (p.car === n) { p.car = null; p.home = { x: -34, z: 15.5 }; }
  }
}

export function buyUpgrade(u) {
  if (has(u.id) || missing(u)) return;
  if (S.money < u.price) return toast(`Ti servono ${u.price} € puliti`);
  S.money -= u.price;
  build(u.id);
  toast(`Lavori finiti: ${u.name}, ${u.text}.`);
  fanta('*miao* (bello grande!)');
}
