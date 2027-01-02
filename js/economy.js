// Punti d'interazione e soldi: banco, scaffali, ponti, nascondigli, insegna. I mercati sono in tablet.js.
import * as M from './models.js';
import { RACKS } from './world.js';
import {
  S, G, PARTS, PART_TYPES, TIER, BLACK_ITEMS, UPGRADES, HOMES, FURNITURE, SHOP_ITEMS, SHOP_TYPES, XP_CAR, CLIENTS, QUALITY, REP,
  key, splitKey, inv, addInv, takeInv, addRep, carPerf, raceWins, pick, toast, fanta, jobReward, mainReady, partLabel, productLabel,
  suspect, isStolen, CUSTOM, custom, SAFE_MAX, HATCH_MAX, coverLeft, launderRisk,
} from './state.js';
import { level, addXp, shelfSlots, tierOpen, unlockText, missing, buyUpgrade, has } from './progress.js';
import { refreshMain, drive, whyNoDrive, passItem } from './race.js';
import { BREAK } from './clock.js';
import { lie, buyFurniture } from './home.js';
import { startGame, startWork } from './minigame.js';
import { placeName } from './mount.js';
import { say, like } from './social.js';
import {
  powerOut, visitItems, debtItems, feedFish, fixWindow, refreshBoss, onShelvesChanged, WINDOW_COST,
} from './boss.js';
import { ordered, inBoxes, boxCount, boxText } from './delivery.js';
import { takeBox, takeCarton, takeGoods, takePart, moveDecor, onShelfFilled, onBoxAtCar, useCarry, CRATE } from './carry.js';
import { decorAt, decorName } from './decor.js';
import { sendCustomerAway } from './traffic.js';
import { openShop, closeShop, whyOpen, queueLength, canServe, serve, goHome, leaveCar } from './customers.js';
import { inspectionOn, officersInside, asking, answerItems, canOfferCoffee, offerCoffee } from './inspection.js';
import { openMenu } from './menu.js';
import { cost, baseCost, sellPrice, jobExtra, LEVELS5, priceLevel, change, willBuy } from './market.js';
import { openTablet, orderPart, where, patience } from './tablet.js';

const noPower = { note: 'Manca la corrente: i ponti sono fermi fino a domani.' };

// Qualcuno sta già montando il pezzo a questo cliente?
export const beingFixed = (c) => G.players.some((p) => (p.game && p.game.job === c) || (p.carry && p.carry.job && p.carry.job.customer === c));

// ---------- punti di interazione ----------
const customerAt = (spotId) => S.customers.find((c) => `bay:${c.bay}` === spotId);
const rackAt = (spotId) => RACKS.find((r) => r.id === spotId);
const lotAt = (spotId) => UPGRADES.find((u) => `lot:${u.id}` === spotId);
const boxAt = (spotId) => S.boxes.find((b) => `box:${b.id}` === spotId);

export function spotLabel(s) {
  if (s.id.startsWith('shelf:')) return 'Scaffale';
  if (s.id === 'fix') return `Monta: ${partLabel(s.c.type, s.tier)}`;
  if (s.id === 'parked') return ownerNear(s.car) ? 'Auto parcheggiata: il padrone è qui vicino' : 'Auto parcheggiata: nessuno guarda…';
  if (s.id.startsWith('bay:cust')) {
    const c = customerAt(s.id);
    return !c ? 'Ponte clienti (vuoto)' : c.state === 'done' ? 'Auto riparata: la ritira il cliente' : `${c.told ? 'Controlla l’auto' : 'Parla con il cliente'}: ${CLIENTS[c.client].name}, ${PARTS[c.type].name}`;
  }
  if (s.id.startsWith('box:')) {
    const b = boxAt(s.id);
    return b ? `Prendi il pacco: ${boxCount(b) > 2 ? `${boxCount(b)} pezzi` : boxText(b)}` : '';
  }
  if (s.id.startsWith('carton:')) return 'Prendi il cartone vuoto';
  if (s.id.startsWith('decor:')) return `Sposta: ${decorName(decorAt(s.id).id)}`;
  if (s.id.startsWith('rack:')) return rackAt(s.id).kind === 'parts' ? 'Scaffale dei ricambi' : 'Magazzino: prepara una cassa per gli scaffali';
  if (s.id.startsWith('lot:')) { const u = lotAt(s.id), why = missing(u); return why ? `${u.name}: serve ${why}` : `Costruisci: ${u.name}, ${u.price} €`; }
  switch (s.id) {
    case 'cousin': return 'Parla con il cugino';
    case 'counter': return asking() ? 'Rispondi al maresciallo' : `Banco del negozio${queueLength() ? ` · ${queueLength()} in fila` : ''}`;
    case 'till': return queueLength() ? `Batti lo scontrino (${queueLength()} in fila)` : 'Cassa: nessuno in fila';
    case 'hatch': return 'Botola dei pezzi';
    case 'safe': return 'Cassaforte';
    case 'dump': return 'Cassone del cartone: 10 € l’uno';
    case 'bowl': return 'Ciotola di Fanta';
    case 'switch': return S.phase !== 'day' ? 'Insegna: riapre domattina' : S.open ? 'Spegni l’insegna e chiudi' : S.shift === 'break' && S.breakT < BREAK ? 'Insegna: si riapre alle 14:30' : 'Accendi l’insegna e apri';
    case 'bed': return S.phase === 'night' ? `Vai a dormire: ${HOMES[S.home.tier].name}` : `${HOMES[S.home.tier].name}: si dorme la sera`;
    case 'pc': return 'Computer: arredi per la casa';
    case 'window': return `Ripara la vetrina (${WINDOW_COST} €)`;
    case 'bay:main': return S.boss.hostage ? 'Ponte vuoto: l’auto ce l’ha il boss' : 'Auto da corsa';
  }
  return '';
}

export function activate(p, s) {
  if (s.id.startsWith('shelf:')) {
    const sh = S.shelves.find((x) => `shelf:${x.id}` === s.id);
    return openMenu(p, () => `Scaffale <small>${sh.items.length} posti occupati su ${shelfSlots()}</small>`, () => shelfItems(p, sh));
  }
  if (s.id.startsWith('bay:cust')) {
    const c = customerAt(s.id);
    if (!c) return toast('Nessuna auto del cliente su questo ponte.', p);
    openMenu(p, CLIENTS[c.client].name, () => custItems(p, customerAt(s.id)), { want: c.need - 1 });
    if (c.state === 'waiting') leaveCar(c);   // ha spiegato tutto: esce, e torna quando l'auto è pronta
    return;
  }
  if (s.id.startsWith('box:')) return takeBox(p, boxAt(s.id));
  if (s.id === 'fix') { if (powerOut()) return toast('Manca la corrente: i ponti sono fermi fino a domani.', p); startJob(p, s.c, s.tier); return p.carry && useCarry(p); }
  if (s.id === 'parked') return openMenu(p, 'Auto parcheggiata', () => [{ note: ownerNear(s.car) ? 'Il padrone è qui vicino: il rischio raddoppia.' : 'Il padrone è in negozio.' }, ...lootRows(p, s.car)]);
  if (s.id.startsWith('carton:')) return takeCarton(p, S.cartons.find((c) => c.spot === s));
  if (s.id.startsWith('decor:')) return moveDecor(p, decorAt(s.id));
  if (s.id.startsWith('lot:')) return openMenu(p, lotAt(s.id).name, () => lotItems(p, lotAt(s.id)));
  if (s.id.startsWith('rack:')) {
    if (rackAt(s.id).kind === 'parts') return openMenu(p, 'Scaffale dei ricambi', () => rackItems(p));
    p.crate = [];
    return openMenu(p, () => `Cassa per gli scaffali <small>${p.crate.length} su ${CRATE}</small>`, () => storeItems(p));
  }
  switch (s.id) {
    case 'cousin': return openTablet(p, 'cugino');
    case 'counter': return openMenu(p, () => (asking() ? 'Rispondi al maresciallo' : 'Banco del negozio'), () => counterItems(p), { place: 'counter' });
    case 'till': return canServe() ? serve() : toast(queueLength() ? 'Un attimo: il cliente sta arrivando al banco.' : 'Nessuno in fila.', p);
    case 'hatch': return openMenu(p, () => `Botola <small>${hatchCount()} pezzi su ${HATCH_MAX}</small>`, () => hatchItems());
    case 'safe': return openMenu(p, () => `Cassaforte <small>${S.safe} € su ${SAFE_MAX}</small>`, () => safeItems());
    case 'switch':
      if (S.phase !== 'day') return toast('È notte: si riapre domattina.', p);
      return S.open ? openMenu(p, 'Insegna al neon', () => switchItems(p)) : openShop();
    case 'window': return fixWindow();
    case 'bay:main':
      if (S.boss.hostage) return toast('L’auto è in ostaggio: la riavete vincendo la gara di stanotte.', p);
      return openMenu(p, 'Auto da corsa', () => mainItems(p));
    case 'dump': return toast('Porta qui i cartoni vuoti: valgono 10 € l’uno.', p);
    case 'bowl': return feed(p);
    case 'bed': return S.phase === 'night' ? lie(p) : toast('Adesso si lavora: a letto ci si va la sera.', p);
    case 'pc': return openMenu(p, 'Arredi per la casa', () => furnitureItems());
  }
}

function feed(p) {
  if (!takeInv('pappa:1')) return toast('Niente pappa. Ordinala dal tablet, pagina Lavori.', p);
  S.hunger = 0;
  S.told = false;
  fanta('*miao* (gnam!)');
}

// ---------- computer di casa ----------
function furnitureItems() {
  return [{ note: 'Solo per dare colore alla casa: ogni arredo ha il suo posto.' }, ...FURNITURE.map((f) => {
    const on = S.home.items.includes(f.id), small = S.home.tier < f.tier;
    return { key: f.id, label: f.name, sub: small ? `Serve: ${HOMES[f.tier].name}` : '', cells: [on ? { label: 'In casa', lock: true, ok: true } : small ? { label: '🔒', sub: `${f.price} €`, lock: true } : { label: 'Compra', sub: `${f.price} €`, dim: S.money < f.price, action: () => buyFurniture(f) }] };
  })];
}

// ---------- interruttore dell'insegna ----------
function switchItems(p) {
  const why = whyOpen(), left = S.customers.filter((c) => c.state !== 'waiting' && c.state !== 'done').length;
  const items = [];
  if (!S.open) items.push({ note: 'L’insegna è spenta.' });
  else if (why) items.push({ note: `Non si può chiudere: ${why}.` });
  else {
    const lost = `${left ? ` ${left === 1 ? 'Un’auto in parcheggio se ne va.' : `${left} auto in parcheggio se ne vanno.`}` : ''} Quelle sui ponti restano.`;
    if (S.shift === 'morning') items.push({ label: 'Chiudi prima per il pranzo', sub: 'Si riapre comunque alle 14:30. Le auto restano sui ponti.', action: () => { p.menu = null; closeShop(); } });
    else items.push({ label: 'Chiudi prima per la sera', sub: `Alle 19:30 chiude da sé.${lost}`, action: () => { p.menu = null; closeShop(); } });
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
    const add = launderRisk(sum) * SKILL[hits], cover = coverLeft();
    S.dirty -= sum;
    S.money += Math.round(sum * 0.7);
    S.today.gain += Math.round(sum * 0.7);
    S.today.laundered += sum;
    suspect(add, sum > cover ? 'riciclati più soldi di quanti ne giustifichi la giornata' : 'soldi riciclati');
    toast(`Scontrini giusti: ${hits} su 3. Riciclati ${sum} € (ricevi ${Math.round(sum * 0.7)} €). Sospetto +${add.toFixed(1)}%`);
  });
}

function counterItems(p) {
  if (asking()) return answerItems();
  const items = [];
  const boss = [...visitItems(), ...debtItems()];
  if (boss.length) items.push({ head: 'Il boss' }, ...boss);
  if (queueLength()) items.push({ key: 'fila', label: 'Batti lo scontrino', sub: `In fila: ${queueLength()}. Più comodo da dietro il banco.`, dim: !canServe(), action: () => serve() });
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
const customName = (k) => custom(...splitKey(k)).label;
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
// Nove posti su tre ripiani: i modelli veri di quello che c'è sopra.
function fill(group, keys, make) {
  const items = group.getObjectByName('items');
  items.clear();
  keys.forEach((k, i) => {
    const obj = make(...splitKey(k));
    obj.position.set(-0.85 + (i % 3) * 0.85, M.SHELF_TOP[Math.floor(i / 3)], 0.05);
    items.add(obj);
  });
}
export const redrawShelf = (sh) => fill(sh.group, sh.items, M.makeProduct);

// Scaffali delle scorte: si vede quello che c'è davvero. I ricambi stanno in officina, quando c'è; il resto in magazzino.
// Se i posti non bastano si mostra almeno un esemplare di tutto, finché ci sta.
let stocked = '';
export function updateStock() {
  const now = JSON.stringify(S.inv) + RACKS.map((r) => r.id).join();
  if (now === stocked) return;
  stocked = now;
  const keys = Object.keys(S.inv).filter((k) => S.inv[k] > 0 && k !== 'pappa:1');
  const shop = RACKS.some((r) => r.kind === 'parts'), isPart = (k) => shop && !!PARTS[splitKey(k)[0]];
  for (const kind of ['store', 'parts']) {
    const racks = RACKS.filter((r) => r.kind === kind), mine = keys.filter((k) => isPart(k) === (kind === 'parts')), room = racks.length * 9, list = [];
    for (let n = 1; list.length < room && mine.some((k) => S.inv[k] >= n); n++) list.push(...mine.filter((k) => S.inv[k] >= n));
    list.length = Math.min(room, list.length);
    // Uguali accanto: si legge meglio.
    list.sort();
    racks.forEach((r, i) => fill(r.group, list.slice(i * 9, i * 9 + 9), M.makeItem));
  }
}

onShelvesChanged.push(() => S.shelves.forEach(redrawShelf));
onShelfFilled(redrawShelf);

function shelfItems(p, sh) {
  if (sh.fallen) {
    return [{ label: 'Rialza lo scaffale', action: () => { sh.fallen = false; refreshBoss(); } }];
  }
  const items = [];
  if (!sh.items.length) return [{ note: 'Scaffale vuoto. Porta qui un pacco della consegna, o una cassa preparata in magazzino.' }];
  items.push({ note: `${sh.items.length} prodotti su ${shelfSlots()}. Scegli a quanto venderli:` }, ...priceRows([...new Set(sh.items)]));
  items.push({
    key: 'svuota', label: 'Metti tutto in una cassa', sub: 'Te la ritrovi in mano: la porti altrove o la rimetti in magazzino.',
    action: () => { if (p.carry) return; const all = sh.items.splice(0); redrawShelf(sh); takeGoods(p, all); },
  });
  return items;
}

// ---------- prezzi di vendita ----------
// Una riga per prodotto, cinque fasce dallo sconto all'esoso. Sotto al nome: quanto costa comprarlo, di base e oggi.
const HOW = ['comprano tutti, e contenti', 'comprano quasi tutti', 'comprano in tanti', 'qualcuno rinuncia', 'molti rinunciano e si lamentano'];
export function priceRows(keys) {
  return [{ cols: LEVELS5.map((l) => l.name), five: true }, ...keys.map((k) => {
    const [id, tier] = splitKey(k), now = cost(id, tier), base = baseCost(id, tier), pct = change(id);
    return {
      key: `p${k}`, five: true, label: productLabel(id, tier), sub: `lo compri a <b>${base} €</b>${now === base ? '' : ` · oggi ${now} € ${pct > 0 ? '▲' : '▼'}`}`,
      cells: LEVELS5.map((l, i) => {
        const price = sellPrice(id, tier, i);
        return { label: `${price} €`, ok: priceLevel(id) === i, action: () => { S.prices[id] = i; }, info: `${l.name}: guadagni ${price - base} €, ${HOW[i]}.${pct > 20 ? ' Ora è raro: accettano di più.' : pct < -20 ? ' Ora se ne trova tanto: accettano meno.' : ''}` };
      }),
    };
  })];
}

// ---------- cartello di un lotto ----------
function lotItems(p, u) {
  if (!u) return [{ note: 'Lavori finiti.' }];
  const why = missing(u), short = S.money < u.price;
  return [
    { note: `<b>${u.name}</b>, ${u.text}.` },
    why ? { note: `🔒 Serve: <b>${why}</b>. Costerà ${u.price} €.` }
      : { label: `Costruisci · ${u.price} €`, sub: short ? `Mancano ${u.price - S.money} € puliti.` : 'I lavori finiscono subito.', dim: short, action: () => { buyUpgrade(u); if (!short) p.menu = null; } },
  ];
}

// ---------- scaffale dei ricambi ----------
// Chi aspetta quel pezzo: un cliente sul ponte che lo ha chiesto, o la propria auto se lo si può montare.
const waitingFor = (id, tier) => S.customers.find((c) => c.state === 'waiting' && c.type === id && tier >= c.need && !beingFixed(c));
const fitsMain = (id, tier) => has('garage') && !S.covered && !S.boss.hostage && !(PARTS[id] && PARTS[id].customersOnly) && S.main[id] < tier && (S.wins >= raceWins(id, tier) || isStolen(key(id, tier)));
function grab(p, id, tier) {
  const c = waitingFor(id, tier);
  if (c) startJob(p, c, tier);
  else if (fitsMain(id, tier)) installMain(p, id, tier);
}
function rackItems(p) {
  const stock = PART_TYPES.filter((id) => [1, 2, 3].some((t) => inv(key(id, t)) > 0));
  if (!stock.length) return [{ note: 'Nessun ricambio. Ordinali dal tablet e riponi qui il pacco, oppure aprilo direttamente accanto all’auto.' }];
  return [{ note: 'Prendi il pezzo che serve: si monta subito.' }, { cols: TIER }, ...stock.map((id) => ({
    key: id, label: PARTS[id].name,
    cells: [1, 2, 3].map((t) => {
      const n = inv(key(id, t)), c = n && waitingFor(id, t);
      if (!n) return { label: '–', lock: true };
      if (c) return { label: 'Prendi', sub: `hai ${n}`, action: () => grab(p, id, t), info: `${partLabel(id, t)}: per ${CLIENTS[c.client].name}.` };
      if (!powerOut() && fitsMain(id, t)) return { label: 'Prendi', sub: `hai ${n}`, action: () => grab(p, id, t), info: `${partLabel(id, t)}: per la vostra auto.` };
      return { label: `${n}`, sub: 'di scorta', lock: true };
    }),
  }))];
}

// Pacco in mano accanto a un'auto: il primo pezzo che serve lì.
onBoxAtCar((p, b) => {
  if (S.race || powerOut()) return null;
  const o = p.mesh.position, at = (obj) => Math.hypot(o.x - obj.position.x, o.z - obj.position.z) < 5;
  const keys = Object.keys(b.items).filter((k) => !SHOP_ITEMS[splitKey(k)[0]] && k !== 'pappa:1').sort();
  for (const k of keys) {
    const [id, tier] = splitKey(k), c = waitingFor(id, tier);
    if (c && at(c.npc.obj)) return { k, go: () => startJob(p, c, tier) };
    if (fitsMain(id, tier) && at(G.mainCar)) return { k, go: () => installMain(p, id, tier) };
  }
  return null;
});

// ---------- magazzino: cassa per gli scaffali ----------
function storeItems(p) {
  const left = (k) => inv(k) - p.crate.filter((x) => x === k).length;
  const stock = SHOP_TYPES.flatMap((id) => [1, 2, 3].map((t) => key(id, t))).filter((k) => inv(k) > 0);
  if (!stock.length) return [{ note: 'Nessun prodotto da scaffale in magazzino. Ordinali dal tablet: il pacco si ripone qui, o si apre direttamente a uno scaffale del negozio.' }];
  const items = [], room = CRATE - p.crate.length;
  const go = () => {
    const keys = p.crate.filter((k) => takeInv(k));   // un altro può averne presi nel frattempo
    p.crate = [];
    if (keys.length) takeGoods(p, keys);
  };
  if (p.crate.length) items.push({ key: 'prendi', label: `Prendi la cassa (${p.crate.length})`, sub: 'Portala a uno scaffale del negozio.', action: go });
  else {
    items.push({
      key: 'mista', label: 'Cassa mista', sub: 'Un po’ di tutto, dal prodotto più caro: la prendi subito in mano.',
      action: () => {
        const best = [...stock].sort((x, y) => sellPrice(...splitKey(y)) - sellPrice(...splitKey(x)));
        for (let i = 0; p.crate.length < CRATE && i < 30; i++) { const k = best[i % best.length]; if (left(k) > 0) p.crate.push(k); }
        go();
      },
    });
  }
  items.push({ cols: TIER });
  for (const id of SHOP_TYPES.filter((x) => stock.some((k) => splitKey(k)[0] === x))) {
    items.push({
      key: id, label: SHOP_ITEMS[id].name,
      cells: [1, 2, 3].map((t) => {
        const k = key(id, t), n = left(k), put = p.crate.length && p.crate.filter((x) => x === k).length;
        if (!inv(k)) return { label: '–', lock: true };
        return { label: put ? `+${put}` : `${n}`, sub: put ? `restano ${n}` : 'in magazzino', ok: !!put, lock: !n || !room, action: () => p.crate.push(k), info: `${productLabel(id, t)}: aggiungine uno alla cassa. Si vende a ${sellPrice(id, t)} €.` };
      }),
    });
  }
  return items;
}

// ---------- auto da corsa: montaggio ----------
// Si prende il pezzo in mano e lo si porta nel punto giusto dell'auto (carry.js, mount.js).
function installMain(p, type, tier) {
  takePart(p, type, tier, {
    car: G.mainCar,
    ok: () => !S.covered && !S.boss.hostage && !S.race && S.main[type] < tier,
    done: () => {
      const old = S.main[type];
      if (S.stolen[key(type, tier)]) S.stolen[key(type, tier)]--;
      if (old > 0) {
        addInv(key(type, old));
        // Il pezzo tolto si può rimontare, anche se era rubato.
        if (S.wins < raceWins(type, old)) markStolen(key(type, old));
      }
      S.main[type] = tier;
      refreshMain();
      toast('Montato sull’auto da corsa.');
      checkMainReady();
    },
  });
}

// Cosa cambia davvero montando quel pezzo: valori prima e dopo.
const FACTS = [['vmax', 'velocità', 3.6, ' km/h'], ['accel', 'scatto', 1, ''], ['brake', 'freni', 1, ''], ['steer', 'sterzo', 10, ''], ['offroad', 'freno fuori strada', 10, ''], ['cooldown', 'ricarica trucchi', 100, '%']];
function partInfo(type, tier) {
  if (custom(type, tier) && type !== 'turbo') return custom(type, tier).info;
  const now = carPerf(), then = carPerf({ ...S.main, [type]: tier });
  const out = FACTS.filter(([k]) => Math.abs(now[k] - then[k]) > 1e-6).map(([k, n, by, unit]) => `${n} ${Math.round(now[k] * by)} → ${Math.round(then[k] * by)}${unit}`);
  return out.length ? out.join(', ') : type === 'marmitta' ? 'serve per correre, ma non cambia la guida' : 'nessuna differenza alla guida';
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
function fitCells(p, id, name) {
  return [1, 2, 3].map((tier) => {
    const n = inv(key(id, tier)), wins = raceWins(id, tier);
    if (S.main[id] === tier) return { label: 'Montato', lock: true, ok: true };
    if (S.wins < wins && S.main[id] < tier && !isStolen(key(id, tier))) return { label: '🔒', sub: wins === 1 ? '1 vittoria' : `${wins} vittorie`, lock: true };
    if (n && S.main[id] < tier) return { label: 'Monta', sub: `hai ${n}`, action: () => installMain(p, id, tier), info: `${name(tier)}: ${partInfo(id, tier)}. Si monta ${placeName(id)}.` };
    return { label: '–', sub: n ? `hai ${n}` : '', lock: true };
  });
}

function mainItems(p) {
  const items = [];
  if (S.trouble.flat) items.push(pumpItem(p));
  if (S.phase === 'night') {
    const why = whyNoDrive(p);
    items.push(why ? { note: why } : { key: 'esci', label: 'Esci in città', sub: S.offers.length ? 'Giro libero. Per correre accettate una gara dal tablet, pagina Cugino.' : 'Giro libero: si torna quando si vuole.', action: () => drive(p) });
    const pass = passItem(p);
    if (pass) items.push(pass);
  }
  if (S.covered) return [...items, { key: 'telo', label: 'Togli il telo', sub: 'Serve per montare i pezzi.', action: () => setCover(false) }];
  const cover = { key: 'telo', label: 'Copri l’auto con il telo', sub: 'Nasconde i pezzi del cugino ai carabinieri.', action: () => setCover(true) };
  if (inspectionOn()) items.push(cover);
  if (powerOut()) return [...items, noPower, ...(inspectionOn() ? [] : [cover])];

  const next = unlockText(S.wins + 1);
  const grid = [{ note: `Gare vinte <b>${S.wins}</b>${next ? ` · con la prossima: ${next}` : ' · avete sbloccato tutto'}` }, { cols: TIER }];
  for (const t of PART_TYPES) {
    if (PARTS[t].customersOnly || (PARTS[t].level > level() && !S.main[t])) continue;
    grid.push({ key: t, label: PARTS[t].name, sub: PARTS[t].race, cells: fitCells(p, t, (x) => partLabel(t, x)) });
  }
  const fromCousin = [{ head: 'Pezzi del cugino' }];
  for (const id of CUSTOM) {
    const kinds = BLACK_ITEMS.filter((b) => b.id === id);
    fromCousin.push({ key: id, label: kinds[0].name, sub: kinds[0].text, cells: fitCells(p, id, (x) => custom(id, x).label) });
  }
  if (![...grid, ...fromCousin].some((it) => (it.cells || []).some((c) => c.action))) items.push({ note: 'Niente di nuovo da montare: ordina dal tablet.' });
  return [...items, ...grid, ...fromCousin, ...(inspectionOn() ? [] : [cover])];
}

// ---------- auto del cliente ----------
// Quanto paga con quella qualità: di più di quello che ha chiesto non paga, con meno si arrabbia.
const payFor = (c, tier) => (tier < c.need ? Math.round(jobReward(c.type, tier) * 0.6) : jobReward(c.type, c.need) + jobExtra(c.type, c.need));

const HAPPY = ['Perfetto, proprio questo! Vi mando mia cugina.', 'Cammina che è una bellezza. Ci rivediamo!', 'Bravi. Torno per il tagliando.'];
const RICH = ['Pure troppo bello! Grazie!', 'Ma così faccio invidia al quartiere!'];
const ANGRY = ['Ma questo non è quello che ho chiesto! Qui non ci torno.', 'Mi avete preso per scemo? Addio.'];

function startJob(p, c, tier) {
  takePart(p, c.type, tier, { customer: c, car: c.npc.obj, ok: () => S.customers.includes(c) && c.state === 'waiting', done: (errors) => finishJob(c, tier, errors) });
}
// errori: tasti sbagliati nel montaggio. Senza errori c'è la mancia.
function finishJob(c, tier, errors) {
  const rep = tier === c.need ? REP.giusto : tier > c.need ? REP.meglio : REP.peggio;
  const tip = errors || rep < 0 ? 0 : Math.round(payFor(c, tier) * 0.1), reward = payFor(c, tier) + tip;
  S.today.lastPart = c.type;
  c.result = { tier, rep, tip, reward };
  if (c.driver) return settle(c);
  // Il cliente è in giro: paga quando torna.
  c.state = 'done';
  toast(`Auto pronta: ${PARTS[c.type].name}. ${S.open ? 'Il cliente torna a prenderla.' : 'Il cliente torna e paga dopo la riapertura.'}`);
}
// Il cliente è accanto all'auto riparata: paga e se ne va.
export function settle(c) {
  if (noticed(c)) return;
  const { tier, rep, tip, reward } = c.result;
  S.money += reward;
  S.today.gain += reward - baseCost(c.type, tier);
  S.cars++;
  S.today.cars++;
  addRep(rep);
  like(rep > 0 ? 0.5 : -0.8);
  say(c.driver, pick(rep < 0 ? ANGRY : tier === c.need ? HAPPY : RICH), rep < 0 ? -1 : 1);
  toast(rep > 0 ? `+${reward} €${tip ? `, mancia di ${tip} € per il lavoro pulito` : ''}. Reputazione +${rep}` : `Non era il pezzo richiesto: solo ${reward} €, reputazione ${rep}`);
  sendCustomerAway(c, 1.6);
  addXp(XP_CAR);
}

// Torna e l'auto è ancora da riparare: la porta altrove.
export function giveUp(c) {
  if (noticed(c)) return;
  addRep(REP.perso);
  say(c.driver, pick(['Ancora niente? La porto da un altro.', 'Ho girato tutta Napoli e voi niente!']), -1);
  toast(`Il cliente torna e trova l’auto ancora rotta: se ne va. Reputazione ${REP.perso}.`);
  sendCustomerAway(c, 1.6);
}
// Mancava dall'auto un pezzo rubato mentre era in giro: se ne accorge adesso.
function noticed(c) {
  if (!c.caught) return false;
  suspect(6, 'furto scoperto');
  addRep(-5);
  like(-1);
  say(c.driver, pick(CAUGHT), -1);
  toast('Il cliente torna e si accorge che manca un pezzo: non paga. Reputazione -5, sospetto +6%.');
  sendCustomerAway(c, 1.6);
  return true;
}

// ---------- mani lunghe: un pezzo smontato di nascosto, dal ponte o nel parcheggio ----------
// c: il cliente sul ponte, oppure l'auto parcheggiata di chi sta comprando. Più il pezzo vale, più è facile essere scoperti.
// Un compagno che parla con il padrone dimezza il rischio; se il padrone è accanto alla sua auto parcheggiata raddoppia.
const ownerOf = (c) => c.driver || c.owner;
const gap = (o, obj) => Math.hypot(obj.position.x - o.x, obj.position.z - o.z);
const distracted = (p, c) => G.players.some((q) => q !== p && !q.driving && ownerOf(c) && gap(q.mesh.position, ownerOf(c).obj) < 2.6);
const ownerNear = (car) => gap(car.obj.position, car.owner.obj) < 9;
const theftRisk = (p, c, k) => Math.min(0.9, Math.min(0.8, 0.1 + baseCost(...splitKey(k)) / 420) * (distracted(p, c) ? 0.5 : c.isCar && ownerNear(c) ? 2 : 1));
const stillHere = (c) => (c.isCar ? G.npcs.includes(c) && c.idle && G.npcs.includes(c.owner) : S.customers.includes(c));
const CAUGHT = ['Ma che fate?! Ladri! Vado a dirlo a tutti!', 'Quello è il mio pezzo! Non mi vedete più!'];
const markStolen = (k) => { S.stolen[k] = (S.stolen[k] || 0) + 1; };

function steal(p, c, k) {
  startWork(p, 'Smonti di nascosto…', c.isCar ? 3.4 : 2.4, () => {
    if (!stillHere(c) || c.robbed) return false;
    c.robbed = true;
    // Se il padrone è in giro nessuno vi vede, ma al ritorno può accorgersene.
    if (Math.random() < theftRisk(p, c, k)) {
      if (!ownerOf(c)) { c.caught = true; addInv(k); markStolen(k); return void toast(`In tasca: ${partLabel(...splitKey(k))}. Però si vede che manca qualcosa: speriamo che il cliente non guardi.`); }
      suspect(6, 'furto scoperto');
      addRep(-5);
      like(-1);
      say(ownerOf(c), pick(CAUGHT), -1);
      toast('Scoperti! Il cliente se ne va: reputazione -5, sospetto +6%.');
      c.isCar ? goHome(c.owner) : sendCustomerAway(c, 1.6);
      return false;
    }
    addInv(k);
    markStolen(k);
    suspect(1, 'un pezzo «perso» da un cliente');
    toast(`In tasca: ${partLabel(...splitKey(k))}. Sulla vostra auto si monta subito, senza vittorie.`);
  });
  p.game.job = c;
}
const lootRows = (p, c) => (c.robbed ? [] : c.loot.map((k) => ({
  key: `ruba${k}`, label: `Smonta di nascosto: ${partLabel(...splitKey(k))}`, sub: `Vale ${baseCost(...splitKey(k))} € · rischio ${Math.round(theftRisk(p, c, k) * 100)}%${distracted(p, c) ? ', il cliente è distratto' : ''}`, action: () => steal(p, c, k),
})));

// Chi è, cosa vuole e le tre qualità a confronto.
function custItems(p, c) {
  if (!c) return [{ note: 'Il cliente è andato via.' }];
  if (c.state === 'done') return [{ note: `Auto riparata: <b>${PARTS[c.type].name}</b>. ${S.open ? 'Il cliente sta tornando a prenderla.' : 'Il cliente torna e paga dopo la riapertura.'}` }];
  const items = [{ note: `«${c.says}»<br>Da cambiare: <b>${PARTS[c.type].name}</b> · vuole <b>${TIER[c.need - 1]}</b>`, bar: patience(c) }];
  if (c.state !== 'waiting') return [...items, { note: 'L’auto sta salendo sul ponte.' }];
  if (powerOut()) return [...items, noPower];
  if (beingFixed(c)) return [...items, { note: 'Qualcuno ci sta già lavorando.' }];
  const def = PARTS[c.type];
  const facts = (label, f) => ({ label, cells: [1, 2, 3].map((t) => ({ label: f(t), lock: true, plain: true })) });
  items.push({ cols: TIER }, {
    key: 'monta', label: def.name, sub: 'scegli cosa montare',
    cells: [1, 2, 3].map((t) => {
      const k = key(c.type, t), n = inv(k), price = cost(c.type, t);
      const info = `${partLabel(c.type, t)}: ${t === c.need ? 'è quello che vuole il cliente' : t > c.need ? 'va bene, ma paga come quello richiesto' : 'non è quello che ha chiesto: paga meno e la reputazione scende'}.`;
      if (n) return { label: 'Prendi', sub: `hai ${n}`, action: () => startJob(p, c, t), info: `${info} Si monta ${placeName(c.type)}.` };
      if (inBoxes(k)) return { label: 'Nel pacco', sub: 'da sistemare', lock: true };
      if (ordered(k)) return { label: 'In viaggio', sub: 'con il furgone', lock: true };
      if (!tierOpen(def, t)) return { label: '🔒', sub: def.level === 1 ? '1 vittoria' : `${def.level} vittorie`, lock: true };
      return { label: 'Ordina', sub: `${price} €`, dim: S.money < price, action: () => orderPart(c.type, t), info };
    }),
  }, facts('Il cliente paga', (t) => `${payFor(c, t)} €`), facts('Quanto dura', (t) => QUALITY[t - 1].dura), facts('Com’è', (t) => QUALITY[t - 1].pregio));
  const loot = lootRows(p, c);
  if (loot.length) items.push({ head: 'Mani lunghe' }, ...(c.driver ? [] : [{ note: 'Il cliente è in giro: adesso non vi vede nessuno, ma quando torna può accorgersene.' }]), ...loot);
  return items;
}
