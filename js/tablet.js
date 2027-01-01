// Il tablet: ogni giocatore ha il suo e lo apre dove vuole. Lavori in corso, mercato normale,
// cugino e locale (dipendenti, abbellimenti, ampliamenti). Ricorda da solo l'ultima pagina e l'ultima voce.
import {
  S, PARTS, PART_TYPES, TIER, BLACK_ITEMS, SHOP_ITEMS, SHOP_TYPES, UPGRADES, LEVELS, CLIENTS, STAFF, JOBS, DECOR, REP_INCOME,
  PAPPA_COST, EMERGENCY_BELOW, EMERGENCY_AMOUNT, PATIENCE,
  key, splitKey, inv, addInv, toast, reputation, jobReward, partLabel, productLabel,
} from './state.js';
import { LAYOUT } from './world.js';
import { level, levelName, nextXp, openParts, openProducts, tierOpen, unlockText, has, missing, buyUpgrade } from './progress.js';
import { order, ordered, inBoxes, itemName } from './delivery.js';
import { openMenu, closeMenu, setTab } from './menu.js';
import { powerOut } from './boss.js';
import { callCousin, cousinHere, cousinNear, whyNoCousin } from './cousin.js';
import { hire, fire, staffLocked, wages } from './staff.js';
import { buyJob, painting, countDecor } from './decor.js';
import { buyDecor } from './carry.js';
import { buySound, paperSound } from './audio.js';
import { thumb } from './thumbs.js';
import { priceRows } from './economy.js';
import { cost, baseCost, change, sellPrice, movers, names, whenText } from './market.js';
import { FEE_PER_WORK } from './boss.js';

// look: aspetto della pagina (index.html). icon: disegnino sopra il nome.
const TABS = [
  { id: 'lavori', icon: '🔧', name: 'Lavori', build: jobs },
  { id: 'pezzi', icon: '⚙️', name: 'Ricambi', look: 'shop', build: (p) => market(p, PARTS, openParts(), PART_TYPES, partLabel, partInfo) },
  { id: 'scaffali', icon: '🛒', name: 'Bottega', look: 'shop', build: (p) => shopPage(p) },
  { id: 'cugino', icon: '🕶️', name: 'Cugino', build: blackMarket },
  { id: 'locale', icon: '🏪', name: 'Locale', look: 'shop', build: premises },
  { id: 'giornale', icon: '📰', name: 'Giornale', look: 'news', build: newspaper },
];

export const tabletOpen = (p) => !!(p.menu && p.menu.tabs);

export function openTablet(p, tab = null) {
  const memory = p.tablet, id = tab || memory.last || 'lavori';
  if (tabletOpen(p)) return setTab(p, id);
  openMenu(p, `Tablet <small>${p.name}</small>`, (m) => TABS.find((t) => t.id === m.tab).build(p), {
    memory, tab: id, ...memory[id],
    look: (m) => TABS.find((t) => t.id === m.tab).look,
    tabs: () => TABS.map((t) => ({ id: t.id, icon: t.icon, name: t.name, badge: t.id === 'lavori' ? toOrder() : t.id === 'giornale' && memory.read !== S.day ? '!' : 0 })),
    head: () => { const n = Object.values(S.orders).reduce((a, b) => a + b, 0); return `${n ? `🚚 <b>${n}</b> · ` : ''}Puliti <b>${S.money} €</b> · Sporchi <b>${S.dirty} €</b>`; },
  });
  memory.last = id;
}

export function toggleTablet(p) {
  if (tabletOpen(p)) closeMenu(p);
  else openTablet(p);
}

// ---------- acquisti ----------
const OFFLINE = 'Manca la corrente, quindi niente Wi-Fi: si ordina di nuovo domani.';

// Il mercato normale consegna con il furgone, in pacchi. n: quanti pezzi uguali.
function buyClean(price, k, name, n = 1) {
  if (powerOut()) return toast(OFFLINE);
  if (S.money < price * n) return toast(`Ti servono ${price * n} €`);
  S.money -= price * n;
  order(k, n);
  buySound();
  toast(`Ordinato: ${n > 1 ? `${n} × ` : ''}${name}. Arriva con il furgone.`);
  return true;
}

// Il prodotto comprato vola dal pulsante verso il furgoncino in alto.
function fly(p, id) {
  const from = p.menuEl.querySelector('.sel'), to = p.menuEl.querySelector('.mstat');
  if (!from || !to) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), el = document.createElement('i');
  el.className = `fly ${thumb(id)}`;
  document.body.append(el);
  const x = a.x + a.width / 2 - 31, y = a.y + a.height / 2 - 31, dx = b.x + 10 - x, dy = b.y - 20 - y;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.animate([
    { transform: 'scale(.6)', opacity: 0 }, { transform: 'translateY(-26px) scale(1.25) rotate(-8deg)', opacity: 1, offset: 0.25 },
    { transform: `translate(${dx}px, ${dy}px) scale(.3) rotate(14deg)`, opacity: 0.9 },
  ], { duration: 620, easing: 'cubic-bezier(.4,0,.5,1)' }).onfinish = () => el.remove();
}
export const orderPart = (t, tier) => buyClean(cost(t, tier), key(t, tier), partLabel(t, tier));

// Il cugino invece consegna a mano, subito, e vuole solo soldi sporchi.
function buyDirty(p, b) {
  if (!cousinNear(p)) return toast('Il cugino vende solo di persona: raggiungilo in magazzino.', p);
  if (S.dirty < b.price) return toast(`Servono ${b.price} € sporchi (ne hai ${S.dirty})`);
  S.dirty -= b.price;
  addInv(`${b.id}:${b.tier}`);
  buySound();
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
export const patience = (c) => Math.max(0, 1 - c.waited / PATIENCE);

function jobs() {
  const items = [{ head: 'Auto dei clienti' }];
  const list = jobList(), lost = list.filter((j) => j.part === 'no');
  for (const { c, part } of list) {
    const price = cost(c.type, c.need), k = key(c.type, c.need);
    items.push({
      th: thumb(c.type), key: `c${c.id}`, label: `${PARTS[c.type].name} · ${TIER[c.need - 1]}`, sub: `${CLIENTS[c.client].name}, ${where(c)}`, bar: patience(c),
      cells: [
        part === 'ok' ? { label: 'Pronto', sub: 'da montare', lock: true, ok: true }
          : part === 'van' ? (inBoxes(k) ? { label: 'Nel pacco', sub: 'da sistemare', lock: true } : { label: 'In viaggio', sub: 'con il furgone', lock: true })
            : { label: 'Ordina', sub: `${price} €`, dim: S.money < price || powerOut(), action: () => orderPart(c.type, c.need), info: `${partLabel(c.type, c.need)}: il cliente paga ${jobReward(c.type, c.need)} €.` },
      ],
    });
  }
  if (lost.length > 1) {
    const sum = lost.reduce((n, { c }) => n + cost(c.type, c.need), 0);
    items.push({ key: 'tutti', label: `Ordina i ${lost.length} pezzi che mancano · ${sum} €`, dim: S.money < sum || powerOut(), action: () => lost.forEach(({ c }) => orderPart(c.type, c.need)) });
  }
  if (!list.length) items.push({ note: S.open ? 'Nessuna auto, per ora.' : 'Siete chiusi: i clienti arrivano quando accendete l’insegna.' });

  const coming = Object.keys(S.orders).map((k) => `${S.orders[k]} × ${itemName(k)}`);
  if (coming.length) items.push({ head: 'Sul furgone' }, { note: coming.join('<br>') });
  if (S.boxes.length) items.push({ head: 'Pacchi da sistemare' }, { note: `${S.boxes.length === 1 ? 'Un pacco' : `${S.boxes.length} pacchi`} nella zona di scarico, dietro il magazzino. Vanno portati agli scaffali per usare i pezzi.` });

  items.push({ head: 'Il locale' });
  const next = nextXp(), from = LEVELS[level() - 1].xp;
  items.push({ note: `Livello <b>${level()}</b> · ${levelName()}${next === null ? '' : ` · ${S.xp} punti su ${next}`}`, bar: next === null ? 1 : (S.xp - from) / (next - from) });
  const rep = reputation(), prize = unlockText(S.wins + 1);
  items.push({ note: `Reputazione <b>${rep}</b> su 100 · incassi <b>+${Math.round(rep * REP_INCOME * 100)}%</b> · Auto riparate <b>${S.cars}</b>`, bar: rep / 100 });
  items.push({ note: `Gare vinte <b>${S.wins}</b>${prize ? ` · la prossima sblocca: ${prize}` : ''}` });
  const food = ordered('pappa:1');
  items.push({
    th: thumb('pappa'), key: 'pappa', label: 'Pappa per Fanta', sub: `fame ${Math.round(S.hunger)}% · hai ${inv('pappa:1')}${food ? ` · +${food} in viaggio` : ''}`,
    cells: [{ label: 'Ordina', sub: `${PAPPA_COST} €`, dim: S.money < PAPPA_COST || powerOut(), action: () => buyClean(PAPPA_COST, 'pappa:1', 'Pappa per Fanta'), info: 'Si mette nella ciotola, in officina. Con la fame Fanta sbaglia strada più spesso.' }],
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

// ---------- pagine: ricambi e bottega ----------
const partInfo = (t, tier) => `${partLabel(t, tier)}: il cliente paga circa ${jobReward(t, tier)} €.${PARTS[t].race ? ` Sulla vostra auto: ${PARTS[t].race}.` : ' Solo per i clienti.'}`;
const productInfo = (t, tier) => `${productLabel(t, tier)}: oggi la vendi a ${sellPrice(t, tier)} €, guadagno ${sellPrice(t, tier) - cost(t, tier)} €.`;
// Quanto è cambiato il prezzo rispetto al solito.
function trend(id) {
  if (S.market.deal === id) return [`OCCASIONE ${change(id)}%`, 'deal'];
  const pct = change(id);
  return Math.abs(pct) < 8 ? null : [`${pct > 0 ? '▲ +' : '▼ '}${pct}%`, pct > 0 ? 'up' : 'down'];
}

// Una scheda per prodotto, un cartellino per qualità: si compra con una scelta sola, nella quantità scelta in alto.
// L'occasione del giorno sta per prima.
const AMOUNTS = [1, 3, 6];
function market(p, defs, open, all, label, info, top = []) {
  if (powerOut()) return [{ note: OFFLINE }];
  const many = p.tablet.many || 1, deal = S.market.deal;
  const items = [
    ...top,
    { key: 'quanti', label: 'Quanti per volta?', cells: AMOUNTS.map((n) => ({ label: `× ${n}`, ok: many === n, action: () => { p.tablet.many = n; }, info: n === 1 ? 'Ogni scelta ordina un pezzo.' : `Ogni scelta ordina ${n} pezzi uguali, nello stesso pacco.` })) },
    { cols: TIER },
  ];
  for (const id of [...open].sort((a, b) => (b === deal) - (a === deal))) {
    const def = defs[id];
    items.push({
      key: id, label: def.name, th: thumb(id), chip: trend(id), hot: id === deal,
      cells: def.prices.map((_, i) => {
        const tier = i + 1, k = key(id, tier), way = ordered(k), price = cost(id, tier);
        if (!tierOpen(def, tier)) return { label: '🔒', sub: def.level === 1 ? '1 vittoria' : `${def.level} vittorie`, lock: true };
        return {
          label: `${price * many} €`, sub: `hai ${inv(k)}${way ? ` · +${way}` : ''}`, dim: S.money < price * many,
          action: () => { if (buyClean(price, k, label(id, tier), many)) fly(p, id); }, info: `${many > 1 ? `${many} × ` : ''}${info(id, tier)}${price !== baseCost(id, tier) ? ` Di solito costa ${baseCost(id, tier)} €.` : ''}`,
        };
      }),
    });
  }
  const next = all.filter((t) => defs[t].level === level() + 1).map((t) => defs[t].name);
  if (next.length) items.push({ note: `🔒 Al livello ${level() + 1}: ${next.join(', ')}` });
  return items;
}

// Bottega: comprare la merce, oppure decidere a quanto venderla.
function shopPage(p) {
  const pricing = !!p.tablet.pricing;
  const mode = { key: 'modo', label: 'Che si fa?', cells: [{ label: 'Compra', ok: !pricing, action: () => { p.tablet.pricing = false; } }, { label: 'Prezzi', ok: pricing, action: () => { p.tablet.pricing = true; }, info: 'Scegli a quanto vendere ogni prodotto, dallo sconto all’esoso.' }] };
  if (!pricing) return market(p, SHOP_ITEMS, openProducts(), SHOP_TYPES, productLabel, productInfo, [mode]);
  const have = (k) => inv(k) > 0 || S.shelves.some((sh) => sh.items.includes(k));
  const keys = openProducts().flatMap((id) => [1, 2, 3].map((t) => key(id, t))).filter(have);
  return [mode, ...(keys.length ? priceRows(keys) : [{ note: 'Non hai ancora prodotti da prezzare: comprane qualcuno.' }])];
}

// ---------- pagina: il giornale ----------
function newspaper(p) {
  if (p.tablet.read !== S.day) { p.tablet.read = S.day; paperSound(); }
  const m = S.market, now = movers();
  const items = [{ note: `<h3>Il Corriere del Bullone</h3><small>Giorno ${S.day} · tre notizie su quattro si avverano, le altre le scrive il direttore</small>` }];
  for (const n of m.paper) items.push({ note: `<b>${n.title}</b><br>Prezzi di ${names(n.groups)} ${n.up ? 'in salita' : 'in discesa'} ${whenText(n.when)}.` });
  if (!m.paper.length) items.push({ note: '<b>Oggi non succede niente</b><br>Il direttore è andato al mare.' });
  items.push({ head: 'Oggi sul mercato' });
  items.push({ note: now.length ? now.map((g) => `${g.pct > 0 ? '▲' : '▼'} ${g.name}: ${g.pct > 0 ? '+' : ''}${g.pct}%, fino al giorno ${g.to}`).join('<br>') : 'Prezzi tranquilli, come Fanta dopo pranzo.' });
  if (m.tips.length) items.push({ head: 'Soffiate del boss, non le ha nessun altro' });
  for (const t of m.tips) items.push({ note: `<b>«${t.text}»</b><br>${names(t.groups)}: ${t.f > 1 ? 'prezzi alle stelle' : 'prezzi a terra'} ${whenText(t.from)}, fino al giorno ${t.to}.` });
  return items;
}

// ---------- pagina: il cugino ----------
// Il listino si legge sempre; per comprare bisogna chiamarlo e raggiungerlo.
function blackMarket(p) {
  if (powerOut()) return [{ note: OFFLINE }];
  const C = S.cousin, near = cousinNear(p), why = whyNoCousin();
  const items = [];
  if (why) items.push({ note: why });
  else if (!C) items.push({ key: 'chiama', label: 'Chiama il cugino', sub: 'Arriva in magazzino, accanto alla botola, e aspetta un minuto e mezzo.', action: callCousin });
  else items.push({ note: near ? 'Solo soldi sporchi, consegna a mano. Si monta dal ponte, si nasconde nella botola.' : cousinHere() ? `Il cugino ti aspetta in magazzino, accanto alla botola: ancora ${Math.ceil(C.t)} s.` : 'Il cugino sta arrivando in magazzino.' });
  for (const id of new Set(BLACK_ITEMS.map((b) => b.id))) {
    const kinds = BLACK_ITEMS.filter((b) => b.id === id), on = S.main[id];
    items.push({
      key: id, label: kinds[0].name, sub: kinds[0].text, th: thumb(id),
      cells: kinds.map((b) => {
        if (on === b.tier) return { label: `${b.price} €`, sub: 'montato', lock: true, ok: true };
        if (S.wins < b.wins) return { label: '🔒', sub: b.wins === 1 ? '1 vittoria' : `${b.wins} vittorie`, lock: true };
        return { label: `${b.price} €`, sub: `hai ${inv(`${b.id}:${b.tier}`)}`, dim: !near || S.dirty < b.price, action: () => buyDirty(p, b), info: `${b.label}: ${b.info}.` };
      }),
    });
  }
  return items;
}

// ---------- pagina: il locale ----------
function premises(p) {
  if (powerOut()) return [{ note: OFFLINE }];
  const pay = wages();
  const items = [{ head: 'Dipendenti' }];
  for (const [role, d] of Object.entries(STAFF)) {
    const on = S.staff[role], why = staffLocked(role);
    items.push({
      th: thumb(role), key: role, label: d.name, sub: `${d.text} · ${d.wage} € al giorno${!on && why ? `<br>Serve: ${why}` : ''}`,
      // Per licenziare servono due scelte: la prima potrebbe essere un tasto premuto due volte.
      cells: [on ? (p.tablet.fire === role
        ? { label: 'Licenzia?', sub: 'sicuro', action: () => { p.tablet.fire = null; fire(role); }, info: `${d.name}: smette subito, la paga di oggi è già andata.` }
        : { label: 'Al lavoro', ok: true, action: () => { p.tablet.fire = role; }, info: `Scegli di nuovo per licenziare: ${d.name}.` })
        : why ? { label: '🔒', lock: true }
          : { label: 'Assumi', sub: `${d.wage} €`, dim: S.money < d.wage, action: () => { p.tablet.fire = null; hire(role); }, info: `${d.name}: la prima giornata si paga subito, poi ogni mattina in soldi puliti.` }],
    });
  }
  if (S.staff.magazziniere) {
    items.push({
      key: 'riordino', label: 'Riordino automatico', sub: 'riordina la merce venduta, se restano almeno 200 €',
      cells: [{ label: S.reorder ? 'Acceso' : 'Spento', ok: S.reorder, action: () => { S.reorder = !S.reorder; } }],
    });
  }
  if (pay) items.push({ note: `Domattina: <b>${pay} €</b> di paghe. Se non bastano i soldi se ne vanno.` });

  items.push({ head: 'Abbellimenti' }, { note: `Alzano la reputazione, ora <b>${reputation()}</b> su 100.` });
  for (const j of JOBS) {
    const state = S.works[j.id];
    items.push({
      key: j.id, label: j.name, sub: `${j.text} · reputazione +${j.rep}`,
      cells: [state === undefined ? { label: 'Compra', sub: `${j.price} €`, dim: S.money < j.price, action: () => buyJob(j), info: j.paint ? `${j.name}: comprate la vernice e poi tenete premuto davanti al muro.` : `${j.name}: ${j.text}.` }
        : painting(j.id) ? { label: `${Math.round(state * 100)}%`, sub: 'da imbiancare', lock: true }
          : { label: 'Fatto', lock: true, ok: true }],
    });
  }
  for (const d of DECOR) {
    const n = countDecor(d.id);
    items.push({
      th: thumb(d.id), key: d.id, label: d.name, sub: `${d.draw ? `porta il ${Math.round(d.draw * 100)}% di gente in più${d.id === 'sconti' ? ', se c’è uno sconto' : ''}` : `reputazione +${d.rep}`} · ${n} su ${d.max}`,
      cells: [n >= d.max ? { label: 'Al completo', lock: true, ok: true }
        : { label: 'Piazza', sub: `${d.price} €`, dim: S.money < d.price, action: () => buyDecor(p, d.id), info: `${d.name}: te la ritrovi in mano. Scegli il posto e conferma.` }],
    });
  }

  items.push({ head: 'Ampliamenti' }, { note: `Livello <b>${level()}</b> · Gare vinte <b>${S.wins}</b> · I lavori finiscono subito. Il boss lo nota: ogni ampliamento alza il pizzo di ${FEE_PER_WORK} €.` });
  for (const u of UPGRADES) {
    const miss = missing(u);
    items.push({
      key: u.id, label: u.name, sub: has(u.id) || !miss ? u.text : `${u.text}<br>Serve: ${miss}`,
      cells: [has(u.id) ? { label: 'Fatto', lock: true, ok: true }
        : miss ? { label: `🔒 ${u.price} €`, lock: true }
          : { label: 'Costruisci', sub: `${u.price} €`, dim: S.money < u.price, action: () => { buyUpgrade(u); if (has(u.id)) buySound(); }, info: `${u.name}: ${u.text}.` }],
    });
  }
  return items;
}
