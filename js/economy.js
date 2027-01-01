// Punti d'interazione e soldi: banco, scaffali, ponti, nascondigli, insegna. I mercati sono in tablet.js.
import * as M from './models.js';
import {
  S, PARTS, PART_TYPES, TIER, TIER_COLOR, BLACK_ITEMS, SHOP_ITEMS, SHOP_TYPES, XP_CAR,
  key, splitKey, inv, addInv, takeInv, toast, fanta, jobReward, mainReady, partLabel, productLabel, shopPrice,
  CUSTOM, SAFE_MAX, HATCH_MAX, coverLeft, launderRisk,
} from './state.js';
import { level, addXp, shelfSlots } from './progress.js';
import { refreshMain } from './race.js';
import { startGame } from './minigame.js';
import {
  powerOut, visitItems, debtItems, feedFish, fixWindow, refreshBoss, onShelvesChanged, WINDOW_COST,
} from './boss.js';
import { ordered } from './delivery.js';
import { sendCustomerAway } from './traffic.js';
import { openShop, closeShop, whyOpen } from './customers.js';
import { inspectionOn, officersInside, asking, answerItems, canOfferCoffee, offerCoffee } from './inspection.js';
import { openMenu } from './menu.js';
import { openTablet, orderPart, quality, where, patience } from './tablet.js';

const noPower = { note: 'Manca la corrente: i ponti sono fermi fino a domani.' };

// ---------- punti di interazione ----------
const customerAt = (spotId) => S.customers.find((c) => `bay:${c.bay}` === spotId);

export function spotLabel(s) {
  if (s.id.startsWith('shelf:')) return 'Scaffale';
  if (s.id.startsWith('bay:cust')) {
    const c = customerAt(s.id);
    return c ? `Auto del cliente: ${PARTS[c.type].name}, ${quality(c)}` : 'Ponte clienti (vuoto)';
  }
  switch (s.id) {
    case 'cousin': return 'Parla con il cugino';
    case 'counter': return asking() ? 'Rispondi al maresciallo' : 'Banco del negozio';
    case 'hatch': return 'Botola dei pezzi';
    case 'safe': return 'Cassaforte';
    case 'bowl': return 'Ciotola di Fanta';
    case 'switch': return S.phase !== 'day' ? 'Insegna: riapre domattina' : S.open ? 'Spegni l’insegna e chiudi' : 'Accendi l’insegna e apri';
    case 'window': return `Ripara la vetrina (${WINDOW_COST} €)`;
    case 'bay:main': return S.boss.hostage ? 'Ponte vuoto: l’auto ce l’ha il boss' : 'Auto da corsa';
  }
  return '';
}

export function activate(p, s) {
  if (s.id.startsWith('shelf:')) {
    const sh = S.shelves.find((x) => `shelf:${x.id}` === s.id);
    return openMenu(p, () => `Scaffale <small>${sh.items.length} posti occupati su ${shelfSlots()}</small>`, () => shelfItems(sh));
  }
  if (s.id.startsWith('bay:cust')) {
    if (!customerAt(s.id)) return toast('Nessuna auto del cliente su questo ponte.', p);
    return openMenu(p, 'Auto del cliente', () => custItems(p, customerAt(s.id)));
  }
  switch (s.id) {
    case 'cousin': return openTablet(p, 'cugino');
    case 'counter': return openMenu(p, () => (asking() ? 'Rispondi al maresciallo' : 'Banco del negozio'), () => counterItems(p), { place: 'counter' });
    case 'hatch': return openMenu(p, () => `Botola <small>${hatchCount()} pezzi su ${HATCH_MAX}</small>`, () => hatchItems());
    case 'safe': return openMenu(p, () => `Cassaforte <small>${S.safe} € su ${SAFE_MAX}</small>`, () => safeItems());
    case 'switch':
      if (S.phase !== 'day') return toast('È notte: si riapre domattina.', p);
      return S.open ? openMenu(p, 'Insegna al neon', () => switchItems(p)) : openShop();
    case 'window': return fixWindow();
    case 'bay:main':
      if (S.boss.hostage) return toast('L’auto è in ostaggio: la riavete vincendo la gara di stanotte.', p);
      return openMenu(p, 'Auto da corsa', () => mainItems(p));
    case 'bowl': return feed(p);
  }
}

function feed(p) {
  if (!takeInv('pappa:1')) return toast('Niente pappa. Ordinala dal tablet, pagina Lavori.', p);
  S.hunger = 0;
  fanta('*miao* (gnam!)');
}

// ---------- interruttore dell'insegna ----------
function switchItems(p) {
  const why = whyOpen(), left = S.customers.length;
  const items = [];
  if (!S.open) items.push({ note: 'L’insegna è spenta.' });
  else if (why) items.push({ note: `Non si può chiudere: ${why}.` });
  else {
    const lost = left ? ` ${left === 1 ? 'Un’auto non riparata se ne va.' : `${left} auto non riparate se ne vanno.`}` : '';
    items.push({ label: 'Spegni e chiudi la giornata', sub: `Poi viene la notte, con la gara.${lost}`, action: () => { p.menu = null; closeShop(); } });
  }
  return items;
}

// ---------- banco del negozio: riciclaggio ----------
// Il minigioco decide quanto si dà nell'occhio: sospetto moltiplicato secondo i colpi riusciti.
const SKILL = [2, 1.5, 1, 0.5];

function launder(p, amount) {
  startGame(p, 'Batti gli scontrini', (hits) => {
    if (officersInside()) return toast('Non davanti ai carabinieri! Riciclaggio annullato.');
    const sum = Math.min(amount, S.dirty);   // nel frattempo un altro può averne presi
    if (sum <= 0) return;
    const add = launderRisk(sum) * SKILL[hits];
    S.dirty -= sum;
    S.money += Math.round(sum * 0.7);
    S.today.laundered += sum;
    S.suspicion = Math.min(100, S.suspicion + add);
    toast(`Scontrini giusti: ${hits} su 3. Riciclati ${sum} € (ricevi ${Math.round(sum * 0.7)} €). Sospetto +${add.toFixed(1)}%`);
  });
}

function counterItems(p) {
  if (asking()) return answerItems();
  const items = [];
  const boss = [...visitItems(), ...debtItems()];
  if (boss.length) items.push({ head: 'Il boss' }, ...boss);
  if (S.trouble.fish) items.push({ key: 'pesce', label: 'Dai il pesce a Fanta', sub: 'Toglie il pesce dal banco.', action: () => feedFish() });
  if (canOfferCoffee()) items.push({ key: 'caffe', label: 'Offri un caffè ai carabinieri', sub: 'Se riesce, avete 15 secondi in più.', action: () => offerCoffee(p) });
  items.push({ head: 'Ricicla i soldi sporchi' });
  if (officersInside()) return [...items, { note: 'Non davanti ai carabinieri.' }];
  if (S.dirty <= 0) return [...items, { note: 'Nessun soldo sporco in mano.' }];
  for (const n of [...new Set([100, 300, S.dirty])].filter((v) => v <= S.dirty)) {
    const risk = launderRisk(n);
    items.push({
      key: n === S.dirty ? 'tutto' : `r${n}`, label: `${n === S.dirty ? 'Tutti: ' : ''}${n} € → ${Math.round(n * 0.7)} € puliti`,
      sub: `Sospetto da +${(risk * SKILL[3]).toFixed(1)}% a +${(risk * SKILL[0]).toFixed(1)}%, secondo il minigioco.`,
      action: () => launder(p, n),
    });
  }
  items.push({ note: `I clienti di oggi coprono ancora <b>${coverLeft()} €</b>. Oltre, il sospetto sale in fretta.` });
  return items;
}

// ---------- nascondigli ----------
function safeItems() {
  const items = [];
  const room = Math.min(S.dirty, SAFE_MAX - S.safe);
  const put = (n) => { S.dirty -= n; S.safe += n; };
  if (room > 0) items.push({ key: 'metti', label: `Nascondi ${room} €`, sub: `In mano: ${S.dirty} € sporchi.`, action: () => put(Math.min(S.dirty, SAFE_MAX - S.safe)) });
  else items.push({ note: S.dirty > 0 ? 'La cassaforte è piena.' : 'Nessun soldo sporco in mano.' });
  if (S.safe > 100) items.push({ key: 'cento', label: 'Prendi 100 €', action: () => put(-Math.min(100, S.safe)) });
  if (S.safe > 0) items.push({ key: 'prendi', label: `Prendi tutto: ${S.safe} €`, action: () => put(-S.safe) });
  return items;
}

const customKeys = (bag) => Object.keys(bag).filter((k) => bag[k] > 0 && CUSTOM.includes(k.split(':')[0]));
const customName = (k) => BLACK_ITEMS.find((b) => `${b.id}:${b.tier}` === k).label;
const hatchCount = () => customKeys(S.hatch).reduce((n, k) => n + S.hatch[k], 0);

function hatchItems() {
  const items = [];
  const loose = customKeys(S.inv);
  if (loose.length && hatchCount() < HATCH_MAX) {
    items.push({
      key: 'metti', label: 'Nascondi tutti i pezzi del cugino', sub: `In magazzino: ${loose.map(customName).join(', ')}.`,
      action: () => {
        for (const k of customKeys(S.inv)) {
          while (hatchCount() < HATCH_MAX && takeInv(k)) S.hatch[k] = (S.hatch[k] || 0) + 1;
        }
      },
    });
  } else {
    items.push({ note: loose.length ? 'La botola è piena.' : 'Nessun pezzo del cugino da nascondere.' });
  }
  for (const k of customKeys(S.hatch)) {
    items.push({
      key: k, label: `Riprendi ${customName(k)}`, sub: `Nella botola: ${S.hatch[k]}.`,
      action: () => { if (S.hatch[k] > 0) { S.hatch[k]--; addInv(k); } },
    });
  }
  return items;
}

// ---------- scaffali: metti in vendita / ritira ----------
export function redrawShelf(sh) {
  const items = sh.group.getObjectByName('items');
  items.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  items.clear();
  sh.items.forEach((k, i) => {
    const [id, tier] = splitKey(k);
    const box = M.makeProduct(SHOP_ITEMS[id], TIER_COLOR[tier - 1]);
    box.position.set(-0.85 + (i % 3) * 0.85, M.SHELF_TOP[Math.floor(i / 3)], 0.05);
    items.add(box);
  });
}

onShelvesChanged.push(() => S.shelves.forEach(redrawShelf));

function shelfItems(sh) {
  if (sh.fallen) {
    return [{ label: 'Rialza lo scaffale', action: () => { sh.fallen = false; refreshBoss(); } }];
  }
  const items = [];
  const free = shelfSlots() - sh.items.length;
  const stock = SHOP_TYPES.flatMap((id) => [1, 2, 3].map((t) => key(id, t))).filter((k) => inv(k) > 0);
  const put = (k) => {
    if (sh.items.length >= shelfSlots() || !takeInv(k)) return false;
    sh.items.push(k);
    redrawShelf(sh);
    return true;
  };
  if (stock.length && free > 0) {
    // Dal più caro, uno per tipo a giro: lo scaffale resta vario.
    const best = [...stock].sort((x, y) => shopPrice(...splitKey(y)) - shopPrice(...splitKey(x)));
    items.push({ key: 'riempi', label: 'Riempi lo scaffale', sub: 'Dal prodotto più caro, uno per tipo.', action: () => { while (best.filter(put).length); } });
  }
  if (sh.items.length) {
    items.push({
      key: 'svuota', label: 'Ritira tutto', sub: 'La merce torna in magazzino.',
      action: () => {
        while (sh.items.length) addInv(sh.items.pop());
        redrawShelf(sh);
        toast('Merce ritirata dallo scaffale.');
      },
    });
  }
  if (!stock.length) return [...items, { note: 'In magazzino non c’è niente da vendere: ordina dal tablet, pagina Scaffali.' }];
  if (!free) return [...items, { note: 'Lo scaffale è pieno.' }];
  items.push({ cols: TIER });
  for (const id of SHOP_TYPES.filter((x) => stock.some((k) => splitKey(k)[0] === x))) {
    items.push({
      key: id, label: SHOP_ITEMS[id].name,
      cells: [1, 2, 3].map((t) => {
        const k = key(id, t), n = inv(k);
        return n ? { label: `${shopPrice(id, t)} €`, sub: `hai ${n}`, action: () => put(k), info: `Metti in vendita: ${productLabel(id, t)}.` } : { label: '–', lock: true };
      }),
    });
  }
  return items;
}

// ---------- auto da corsa: montaggio ----------
function installMain(type, tier) {
  if (!takeInv(key(type, tier))) return;
  const old = S.main[type];
  if (old > 0) addInv(key(type, old));
  S.main[type] = tier;
  refreshMain();
  toast('Montato sull’auto da corsa.');
  checkMainReady();
}

export function checkMainReady() {
  if (mainReady() && !S.mainCounted) {
    S.mainCounted = true;
    S.cars++;
    toast('L’auto da corsa è pronta! Stanotte si corre.');
  }
}

function setCover(on) {
  S.covered = on;
  refreshMain();
  toast(on ? 'Auto coperta con il telo.' : 'Telo tolto.');
}

// Gomme a terra: bastano due colpi buoni di pompa.
function pumpItem(p) {
  return {
    label: 'Gonfia le gomme a mano',
    action: () => startGame(p, 'Pompa le gomme', (hits) => {
      if (!S.trouble.flat) return;
      if (hits < 2) return toast(`Solo ${hits} su 3: le gomme sono ancora a terra.`);
      S.trouble.flat = false;
      refreshBoss();
      toast('Gomme gonfiate.');
    }),
  };
}

// Griglia dell'auto: cosa è montato e cosa si può montare, pezzo per pezzo.
function fitCells(id, tiers, name, info) {
  return tiers.map((tier) => {
    const n = inv(key(id, tier));
    if (S.main[id] === tier) return { label: 'Montato', lock: true, ok: true };
    if (n && S.main[id] < tier) return { label: 'Monta', sub: `hai ${n}`, action: () => installMain(id, tier), info: `${name(tier)}: ${info}.` };
    return { label: '–', sub: n ? `hai ${n}` : '', lock: true };
  });
}

function mainItems(p) {
  const items = [];
  if (S.trouble.flat) items.push(pumpItem(p));
  if (S.covered) return [...items, { key: 'telo', label: 'Togli il telo', sub: 'Serve per montare i pezzi.', action: () => setCover(false) }];
  const cover = { key: 'telo', label: 'Copri l’auto con il telo', sub: 'Nasconde i pezzi del cugino ai carabinieri.', action: () => setCover(true) };
  if (inspectionOn()) items.push(cover);
  if (powerOut()) return [...items, noPower, ...(inspectionOn() ? [] : [cover])];

  const grid = [{ cols: TIER }];
  for (const t of PART_TYPES) {
    if (PARTS[t].customersOnly || (PARTS[t].level > level() && !S.main[t])) continue;
    grid.push({ key: t, label: PARTS[t].name, sub: PARTS[t].race, cells: fitCells(t, [1, 2, 3], (x) => partLabel(t, x), PARTS[t].race) });
  }
  const custom = [{ head: 'Pezzi del cugino' }];
  for (const id of CUSTOM) {
    const kinds = BLACK_ITEMS.filter((b) => b.id === id);
    custom.push({ key: id, label: kinds[0].name, sub: kinds[0].text, cells: fitCells(id, kinds.map((b) => b.tier), (x) => kinds.find((b) => b.tier === x).label, kinds[0].text) });
  }
  if (![...grid, ...custom].some((it) => (it.cells || []).some((c) => c.action))) items.push({ note: 'Niente di nuovo da montare: ordina dal tablet.' });
  return [...items, ...grid, ...custom, ...(inspectionOn() ? [] : [cover])];
}

// ---------- auto del cliente ----------
function finishJob(p, c, tier) {
  // Il cliente può essere già andato via, o servito dall'altro giocatore.
  if (!S.customers.includes(c) || !takeInv(key(c.type, tier))) return;
  p.menu = null;
  const reward = jobReward(c.type, tier);
  S.money += reward;
  S.cars++;
  S.today.cars++;
  S.today.lastPart = c.type;
  toast(`Cliente soddisfatto! +${reward} €`);
  sendCustomerAway(c);
  addXp(XP_CAR);
}

function custItems(p, c) {
  if (!c) return [{ note: 'Il cliente è andato via.' }];
  const items = [{ note: `<b>${PARTS[c.type].name}</b>, ${quality(c)}<br>${where(c)}`, bar: patience(c) }];
  if (c.state !== 'waiting') return [...items, { note: 'L’auto sta salendo sul ponte.' }];
  if (powerOut()) return [...items, noPower];
  let any = false, coming = false;
  for (let tier = c.need; tier <= 3; tier++) {
    const n = inv(key(c.type, tier));
    coming = coming || ordered(key(c.type, tier)) > 0;
    if (!n) continue;
    any = true;
    items.push({ key: `t${tier}`, label: `Monta ${TIER[tier - 1]}`, sub: `Incassi ${jobReward(c.type, tier)} € · hai ${n}`, action: () => finishJob(p, c, tier) });
  }
  if (any) return items;
  if (coming) return [...items, { note: 'Il pezzo è sul furgone: ancora un attimo.' }];
  const price = PARTS[c.type].prices[c.need - 1];
  return [...items, { key: 'ordina', label: `Ordina ${TIER[c.need - 1]} · ${price} €`, sub: `Poi incassi ${jobReward(c.type, c.need)} €.`, dim: S.money < price, action: () => orderPart(c.type, c.need) }];
}

