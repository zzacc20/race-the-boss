// Progressione: punti e livelli, gare vinte, ampliamenti dell'edificio.
import { S, G, BLACK_ITEMS, raceWins, toast, fanta } from './state.js';
import { PARTS, PART_TYPES, TIER, SHOP_ITEMS, SHOP_TYPES, LEVELS, UPGRADES } from './catalog.js';
import { buildUpgrade, freeLots } from './world.js';
import { navChanged } from './nav.js';
import { refreshBoss } from './boss.js';

const NEWS = 10;   // secondi: le novità sono lunghe da leggere

export const level = () => LEVELS.filter((l) => S.xp >= l.xp).length;
export const levelName = () => LEVELS[level() - 1].name;
// Punti che servono per il prossimo livello, oppure null all'ultimo.
export const nextXp = () => (LEVELS[level()] ? LEVELS[level()].xp : null);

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
  toast(news.length ? `Novità sul tablet: ${news.join(', ')}.` : 'Novità sul tablet, tra gli ampliamenti.', null, NEWS);
}

// Pezzi dell'auto da corsa che si sbloccano alla vittoria numero n.
export const unlocksAt = (n) => [
  ...PART_TYPES.filter((t) => !PARTS[t].customersOnly).flatMap((t) => [1, 2, 3].filter((q) => raceWins(t, q) === n).map((q) => `${PARTS[t].name} ${TIER[q - 1]}`)),
  ...BLACK_ITEMS.filter((b) => b.wins === n).map((b) => b.label),
];

// Lo stesso elenco in poche parole.
export function unlockText(n) {
  const all = unlocksAt(n);
  return all.length > 4 ? `${all.slice(0, 3).join(', ')} e altri ${all.length - 3}` : all.join(', ');
}

export function addWin() {
  S.wins++;
  const news = unlocksAt(S.wins);
  toast(`Gare vinte: ${S.wins}.${news.length ? ` Sbloccati per la vostra auto: ${news.join(', ')}.` : ''}`, null, NEWS);
  const shop = S.wins <= level() ? namesAt(S.wins) : [];
  if (shop.length) toast(`Da vendere in qualità da corsa: ${shop.join(', ')}.`, null, NEWS);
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
  paintLots();
}

// Cartelli dei lotti ancora liberi: cosa ci si costruisce, quanto costa, cosa manca.
export function paintLots() {
  for (const { id, paint } of freeLots()) {
    const u = UPGRADES.find((x) => x.id === id), why = u && missing(u);
    if (!u) paint({ title: 'Carrozzeria', price: '', text: 'per ora è un prato', ready: false });
    else paint({ title: u.name, price: `${u.price} €`, text: why ? `Serve: ${why}` : S.money < u.price ? `Mancano ${u.price - S.money} €` : 'Avvicinati per costruire', ready: !why && S.money >= u.price });
  }
}

export function buyUpgrade(u) {
  if (has(u.id) || missing(u)) return;
  if (S.money < u.price) return toast(`Ti servono ${u.price} € puliti`);
  S.money -= u.price;
  build(u.id);
  refreshBoss();
  toast(`Lavori finiti: ${u.name}, ${u.text}.`);
  fanta('*miao* (bello grande!)');
}
