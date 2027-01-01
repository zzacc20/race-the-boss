// Il tablet: ogni giocatore ha il suo e lo apre dove vuole. Lavori in corso, mercato normale,
// mercato nero del cugino e ampliamenti. Ricorda da solo l'ultima pagina e l'ultima voce.
import {
  S, PARTS, PART_TYPES, TIER, BLACK_ITEMS, SHOP_ITEMS, SHOP_TYPES, UPGRADES, LEVELS, PAPPA_COST, EMERGENCY_BELOW, EMERGENCY_AMOUNT,
  PATIENCE, REPUTATION_STEP, REPUTATION_MAX, key, splitKey, inv, addInv, toast, jobReward, partLabel, productLabel, shopPrice,
} from './state.js';
import { LAYOUT } from './world.js';
import { level, levelName, nextXp, openParts, openProducts, tierOpen, has, missing, buyUpgrade } from './progress.js';
import { order, ordered } from './delivery.js';
import { openMenu, closeMenu, setTab } from './menu.js';
import { powerOut } from './boss.js';
import { inspectionOn } from './inspection.js';

const TABS = [
  { id: 'lavori', name: 'Lavori', build: jobs },
  { id: 'pezzi', name: 'Pezzi', build: () => market(PARTS, openParts(), PART_TYPES, partLabel, partInfo) },
  { id: 'scaffali', name: 'Scaffali', build: () => market(SHOP_ITEMS, openProducts(), SHOP_TYPES, productLabel, productInfo) },
  { id: 'cugino', name: 'Cugino', build: blackMarket },
  { id: 'ampliamenti', name: 'Ampliamenti', build: upgrades },
];

export const tabletOpen = (p) => !!(p.menu && p.menu.tabs);

export function openTablet(p, tab = null) {
  const memory = p.tablet, id = tab || memory.last || 'lavori';
  if (tabletOpen(p)) return setTab(p, id);
  openMenu(p, `Tablet <small>${p.name}</small>`, (m) => TABS.find((t) => t.id === m.tab).build(), {
    memory, tab: id, ...memory[id],
    tabs: () => TABS.map((t) => ({ id: t.id, name: t.name, badge: t.id === 'lavori' ? toOrder() : 0 })),
    head: () => `Puliti <b>${S.money} €</b> · Sporchi <b>${S.dirty} €</b>`,
  });
  memory.last = id;
}

export function toggleTablet(p) {
  if (tabletOpen(p)) closeMenu(p);
  else openTablet(p);
}

// ---------- acquisti ----------
const OFFLINE = 'Manca la corrente, quindi niente Wi-Fi: si ordina di nuovo domani.';

// Il mercato normale consegna con il furgone.
function buyClean(price, k, name) {
  if (powerOut()) return toast(OFFLINE);
  if (S.money < price) return toast(`Ti servono ${price} €`);
  S.money -= price;
  order(k);
  toast(`Ordinato: ${name}. Arriva con il furgone.`);
}
export const orderPart = (t, tier) => buyClean(PARTS[t].prices[tier - 1], key(t, tier), partLabel(t, tier));

// Il cugino invece consegna a mano, subito, e vuole solo soldi sporchi.
function buyDirty(b) {
  if (S.dirty < b.price) return toast(`Servono ${b.price} € sporchi (ne hai ${S.dirty})`);
  S.dirty -= b.price;
  addInv(`${b.id}:${b.tier}`);
  toast(`Dal cugino: ${b.label}`);
}

// ---------- pagina: lavori ----------
// Per ogni auto: il pezzo c'è già, è in arrivo o va ordinato? Un pezzo vale per un'auto sola.
function jobList() {
  const used = {};
  const take = (bag, count, c) => {
    for (let t = c.need; t <= 3; t++) {
      const k = key(c.type, t), id = bag + k;
      if (count(k) > (used[id] || 0)) { used[id] = (used[id] || 0) + 1; return true; }
    }
    return false;
  };
  const rank = { waiting: 0, moving: 1, parked: 2, arriving: 3 };
  return [...S.customers].sort((a, b) => rank[a.state] - rank[b.state] || a.id - b.id)
    .map((c) => ({ c, part: take('ok', inv, c) ? 'ok' : take('van', ordered, c) ? 'van' : 'no' }));
}

// Quante auto aspettano un pezzo ancora da ordinare: è il numero accanto al tablet.
export const toOrder = () => jobList().filter((j) => j.part === 'no').length;

export function where(c) {
  if (c.state === 'arriving') return 'in arrivo';
  if (c.state === 'parked') return 'in parcheggio';
  if (c.state === 'moving') return 'va sul ponte';
  return `sul ponte ${LAYOUT.bays.findIndex((b) => b.id === c.bay)}`;
}
export const quality = (c) => `${TIER[c.need - 1]}${c.need < 3 ? ' o meglio' : ''}`;
export const patience = (c) => Math.max(0, 1 - c.waited / PATIENCE);

function jobs() {
  const items = [{ head: 'Auto dei clienti' }];
  const list = jobList();
  for (const { c, part } of list) {
    const price = PARTS[c.type].prices[c.need - 1];
    items.push({
      key: `c${c.id}`, label: PARTS[c.type].name, sub: `${quality(c)} · ${where(c)}`, bar: patience(c),
      cells: [
        part === 'ok' ? { label: 'Pronto', sub: 'da montare', lock: true, ok: true }
          : part === 'van' ? { label: 'In viaggio', sub: 'con il furgone', lock: true }
            : { label: `Ordina`, sub: `${price} €`, dim: S.money < price || powerOut(), action: () => orderPart(c.type, c.need), info: `${partLabel(c.type, c.need)}: il cliente paga ${jobReward(c.type, c.need)} €.` },
      ],
    });
  }
  if (!list.length) items.push({ note: S.open ? 'Nessuna auto, per ora.' : 'Siete chiusi: i clienti arrivano quando accendete l’insegna.' });

  const coming = Object.keys(S.orders).map((k) => {
    const [id, tier] = splitKey(k);
    return `${S.orders[k]} × ${id === 'pappa' ? 'Pappa per Fanta' : PARTS[id] ? partLabel(id, tier) : productLabel(id, tier)}`;
  });
  if (coming.length) items.push({ head: 'Sul furgone' }, { note: coming.join('<br>') });

  items.push({ head: 'Il locale' });
  const next = nextXp(), from = LEVELS[level() - 1].xp;
  items.push({ note: `Livello <b>${level()}</b> · ${levelName()}${next === null ? '' : ` · ${S.xp} punti su ${next}`}`, bar: next === null ? 1 : (S.xp - from) / (next - from) });
  const rep = Math.min(REPUTATION_MAX, S.cars * REPUTATION_STEP);
  items.push({ note: `Gare vinte <b>${S.wins}</b> · Auto riparate <b>${S.cars}</b> · Incassi <b>+${Math.round(rep * 100)}%</b> per la reputazione` });
  const food = ordered('pappa:1');
  items.push({
    key: 'pappa', label: 'Pappa per Fanta', sub: `fame ${Math.round(S.hunger)}% · hai ${inv('pappa:1')}${food ? ` · +${food} in viaggio` : ''}`,
    cells: [{ label: 'Ordina', sub: `${PAPPA_COST} €`, dim: S.money < PAPPA_COST || powerOut(), action: () => buyClean(PAPPA_COST, 'pappa:1', 'Pappa per Fanta'), info: 'Si mette nella ciotola, in officina. Con la fame Fanta sbaglia strada in gara.' }],
  });
  if (emergencyAvailable()) {
    items.push({
      key: 'sussidio', label: 'Sussidio di emergenza', sub: `solo sotto ${EMERGENCY_BELOW} €, una volta al giorno`,
      cells: [{
        label: 'Chiedi', sub: `+${EMERGENCY_AMOUNT} €`,
        action: () => {
          if (!emergencyAvailable()) return;
          S.money += EMERGENCY_AMOUNT;
          S.emergencyDay = S.day;
          toast(`Sussidio ricevuto: +${EMERGENCY_AMOUNT} €`);
        },
      }],
    });
  }
  return items;
}

// Sussidio: evita il blocco se hai finito i soldi. Una volta al giorno.
const emergencyAvailable = () => S.money < EMERGENCY_BELOW && S.emergencyDay !== S.day;

// ---------- pagine: pezzi e prodotti ----------
const partInfo = (t, tier) => `${partLabel(t, tier)}: il cliente paga ${jobReward(t, tier)} €.${PARTS[t].race ? ` Sull’auto da corsa: ${PARTS[t].race}.` : ' Solo per i clienti.'}`;
const productInfo = (t, tier) => `${productLabel(t, tier)}: si vende a ${shopPrice(t, tier)} €, guadagno ${shopPrice(t, tier) - SHOP_ITEMS[t].prices[tier - 1]} €.`;

// Una riga per pezzo, una colonna per qualità: si compra con una scelta sola.
function market(defs, open, all, label, info) {
  if (powerOut()) return [{ note: OFFLINE }];
  const items = [{ cols: TIER }];
  for (const id of open) {
    const def = defs[id];
    items.push({
      key: id, label: def.name,
      cells: def.prices.map((price, i) => {
        const tier = i + 1, k = key(id, tier), way = ordered(k);
        if (!tierOpen(def, tier)) return { label: '🔒', sub: def.level === 1 ? '1 vittoria' : `${def.level} vittorie`, lock: true };
        return {
          label: `${price} €`, sub: `hai ${inv(k)}${way ? ` · +${way}` : ''}`, dim: S.money < price,
          action: () => buyClean(price, k, label(id, tier)), info: info(id, tier),
        };
      }),
    });
  }
  const next = all.filter((t) => defs[t].level === level() + 1).map((t) => defs[t].name);
  if (next.length) items.push({ note: `🔒 Al livello ${level() + 1}: ${next.join(', ')}` });
  return items;
}

// ---------- pagina: mercato nero ----------
function blackMarket() {
  if (powerOut()) return [{ note: OFFLINE }];
  if (inspectionOn()) return [{ note: 'Il cugino ha spento il telefono: torna dopo il controllo.' }];
  const items = [{ note: 'Solo soldi sporchi. Il cugino consegna a mano, subito.' }];
  for (const id of new Set(BLACK_ITEMS.map((b) => b.id))) {
    const kinds = BLACK_ITEMS.filter((b) => b.id === id), on = S.main[id];
    items.push({
      key: id, label: kinds[0].name, sub: kinds[0].text,
      cells: kinds.map((b) => ({
        label: `${b.price} €`, sub: on === b.tier ? 'montato' : `hai ${inv(`${b.id}:${b.tier}`)}`, dim: S.dirty < b.price, ok: on === b.tier,
        action: () => buyDirty(b), info: `${b.label}. Si monta dal ponte dell’auto da corsa; se arrivano i carabinieri va nella botola.`,
      })),
    });
  }
  return items;
}

// ---------- pagina: ampliamenti ----------
function upgrades() {
  if (powerOut()) return [{ note: OFFLINE }];
  return [
    { note: `Livello <b>${level()}</b> · Gare vinte <b>${S.wins}</b> · I lavori finiscono subito` },
    ...UPGRADES.map((u) => {
      const miss = missing(u);
      return {
        key: u.id, label: u.name, sub: has(u.id) || !miss ? u.text : `${u.text}<br>Serve: ${miss}`,
        cells: [has(u.id) ? { label: 'Fatto', lock: true, ok: true }
          : miss ? { label: `🔒 ${u.price} €`, lock: true }
            : { label: 'Costruisci', sub: `${u.price} €`, dim: S.money < u.price, action: () => buyUpgrade(u), info: `${u.name}: ${u.text}.` }],
      };
    }),
  ];
}
