// Clienti e giornata: auto da riparare, gente in negozio, apertura e chiusura con l'insegna.
import * as M from './models.js';
import { LAYOUT, shelfStand } from './world.js';
import { needSound, carSound, tillSound, neonSwitch } from './audio.js';
import {
  S, G, DAY_LEN, PARTS, SHOP_ITEMS, CLIENTS, LEVELS, RACE_SHARE, REP, CAR_COLORS, SHIRTS, SALE_RELIEF, XP_SALE, PATIENCE,
  key, inv, addInv, addRep, reputation, pick, toast, fanta, splitKey, partLabel, productLabel,
} from './state.js';
import { startNight } from './race.js';
import { updateInspection } from './inspection.js';
import { redrawShelf, beingFixed } from './economy.js';
import { level, openParts, tierOpen, has, addXp } from './progress.js';
import { updateBoss, bossBusy, powerOut, stinks, walkinSlow, carSlow } from './boss.js';
import { sendTo, addPerson, addCar, freeStall, carToBay, carToStall, carAway, sendCustomerAway } from './traffic.js';
import { ordered, order } from './delivery.js';
import { cashierOn } from './staff.js';
import { cost, baseCost, sellPrice, willBuy, priceLevel, rumor } from './market.js';
import { markerAt } from './mount.js';
import { say, like } from './social.js';
import { attraction } from './decor.js';

const CAR_SHARE = 0.7;  // quanti di chi compra arrivano in auto, se c'è posto
const QUEUE_TIME = 75;  // secondi che chi compra aspetta in cassa
const CASHIER_TIME = 2.5;
// Quanta gente arriva: dipende da quanti giocano e da quanto è cresciuta l'officina (livello 1-8).
const BY_PLAYERS = [0.85, 1.15, 1.45, 1.7];
const flow = () => BY_PLAYERS[G.players.length - 1] * (0.8 + (0.5 * (level() - 1)) / (LEVELS.length - 1)) * (1 + S.loyal * 0.03);

const custBays = () => LAYOUT.bays.filter((b) => b.id !== 'main');
// Ponte clienti libero: nessuna auto sopra, né in arrivo o in uscita.
const freeBay = () => custBays().find((b) => !G.npcs.some((n) => n.bay === b.id));

// ---------- auto da riparare ----------
let lastId = 0;

function weighted(list, weight) {
  let r = Math.random() * list.reduce((n, x) => n + weight(x), 0);
  return list.find((x) => (r -= weight(x)) <= 0) || list[list.length - 1];
}

// Chi arriva e cosa vuole. Le auto normali chiedono riparazioni, in qualità pezzotto o originale secondo il cliente;
// la qualità da corsa la chiedono solo i piloti, con la loro auto riconoscibile.
function newRequest() {
  const prep = openParts().filter((t) => PARTS[t].prep && tierOpen(PARTS[t], 3));
  if (prep.length && Math.random() < RACE_SHARE) return { client: 'pilota', type: pick(prep), need: 3 };
  const client = weighted(Object.keys(CLIENTS), (k) => CLIENTS[k].weight);
  return { client, type: weighted(openParts(), (t) => PARTS[t].fix), need: CLIENTS[client].tier };
}

// Tre pezzi che si potrebbero smontare di nascosto: uno da poco, uno medio, uno buono.
function lootFor({ client, type }) {
  const tier = client === 'pilota' ? 3 : CLIENTS[client].tier;
  const list = openParts().filter((t) => t !== type).sort((a, b) => baseCost(a, tier) - baseCost(b, tier));
  return [...new Set([list[0], list[Math.floor(list.length / 2)], list[list.length - 1]])].filter(Boolean).map((t) => key(t, tier));
}

// Il pezzo richiesto non è in magazzino né in arrivo: suona il campanello e lo dice.
function checkPart(c) {
  const k = key(c.type, c.need);
  if (inv(k) > 0 || ordered(k) > 0) return;
  needSound();
  toast(`Serve un pezzo: ${partLabel(c.type, c.need)}. Ordinalo dal tablet.`);
}

function takeBay(c, b) {
  c.bay = c.npc.bay = b.id;
  c.state = 'moving';
  carToBay(c.npc, b, () => onBay(c, b), () => carSound());
}

// Sul ponte: il cliente scende e aspetta accanto all'auto, con una freccia sul pezzo da cambiare.
function onBay(c, b) {
  c.state = 'waiting';
  c.waited = 0;
  c.driver = addPerson(M.makeClient(c.client), b.x + 1.9, b.z + 2.8);
  sendTo(c.driver, [{ x: b.x + 2.9, z: b.z + 3 }], (n) => { n.obj.rotation.y = Math.PI * 0.85; });
  c.marker = M.makeMarker();
  c.marker.position.set(...markerAt(c.type));
  c.npc.obj.add(c.marker);
  // Le sberle fanno passare la pazienza, e alla terza si perde un po' di reputazione.
  c.driver.onSlap = (enough) => { c.waited += enough ? 20 : 6; if (enough) addRep(-1); };
  setTimeout(() => { if (S.customers.includes(c)) say(c.driver, c.says); }, 900);
  checkPart(c);
}

// Va dritto su un ponte libero; se sono tutti occupati aspetta in un posto a destra.
function spawnCustomer() {
  const queue = S.customers.some((c) => c.state === 'parked' || c.state === 'arriving');
  const bay = queue ? null : freeBay();
  const stall = bay ? null : freeStall('wait');
  if (!bay && !stall) return;
  const ask = newRequest(), def = CLIENTS[ask.client];
  const color = def.look === 'taxi' ? 0xf5f5f5 : pick(CAR_COLORS);
  const c = { id: ++lastId, npc: addCar(M.makeNpcCar(color, { look: def.look })), ...ask, says: pick(def.says), loot: lootFor(ask), bay: null, state: 'arriving', waited: 0, driver: null, marker: null };
  S.customers.push(c);
  if (bay) takeBay(c, bay);
  else carToStall(c.npc, stall, () => { c.state = 'parked'; checkPart(c); }, () => carSound());
  toast(`Cliente in arrivo: ${def.name}. Vuole: ${partLabel(c.type, c.need)}.`);
}

// ---------- chi compra in negozio ----------
// Entra, prende un oggetto da uno scaffale, fa la fila in cassa, paga e torna da dove è venuto.
// Lo scontrino lo batte un giocatore, o la cassiera (staff.js).
function spawnWalkin() {
  const shelves = S.shelves.filter((s) => s.items.length > 0);
  if (!shelves.length) return;
  const shelf = pick(shelves);
  const stall = Math.random() < CAR_SHARE ? freeStall('shop') : null;
  if (!stall) {
    const x = Math.random() < 0.7 ? -44 : 50;
    return shop(addPerson(M.makePerson(pick(SHIRTS)), x, LAYOUT.sidewalk), shelf, { x, z: LAYOUT.sidewalk });
  }
  const car = addCar(M.makeNpcCar(pick(CAR_COLORS)), { shopper: true });
  carToStall(car, stall, () => {
    const door = { x: stall.x - 1.4, z: stall.z };
    shop(addPerson(M.makePerson(pick(SHIRTS)), door.x, door.z), shelf, door, car);
  });
}

function shop(n, shelf, home, car = null) {
  n.shopper = true;
  n.onSlap = (enough) => { if (enough) { S.loyal -= 0.5; goHome(n); } };
  n.home = home;
  n.car = car;
  n.carry = null;
  sendTo(n, [
    { ...LAYOUT.shopDoor, act: fleeIfStinks },
    { ...shelfStand(shelf), act: () => takeFromShelf(n, shelf) },
  ], () => (n.carry ? joinQueue(n) : goHome(n)));
}

// ---------- cassa ----------
// Chi è in fila, dal primo. Ognuno avanza quando si libera il posto davanti.
const line = () => G.npcs.filter((n) => n.queue).sort((a, b) => a.queue - b.queue);
let ticket = 0;

function joinQueue(n) {
  n.queue = ++ticket;
  n.waited = 0;
}
// Pronto a pagare: il primo della fila, arrivato al banco.
const firstInLine = () => { const n = line()[0]; return n && n.place === 0 && n.idle ? n : null; };
export const queueLength = () => line().length;
export const canServe = () => !!firstInLine();

function updateQueue(dt) {
  line().forEach((n, i) => {
    const spot = LAYOUT.queue[Math.min(i, LAYOUT.queue.length - 1)];
    if (n.place !== i) { n.place = i; sendTo(n, [spot], () => { n.obj.rotation.y = -Math.PI / 2; }); }
    n.waited += dt;
    if (n.waited > 35 && !n.moaned) { n.moaned = true; say(n, pick(['Ma c’è qualcuno in cassa?', 'Ho lasciato il sugo sul fuoco!']), -1); }
    if (n.waited > QUEUE_TIME) {
      say(n, 'Basta, me ne vado!', -1);
      like(-0.5);
      addInv(n.carry);
      addRep(REP.fila);
      toast('Un cliente si stufa della fila: lascia la merce e se ne va.');
      leaveQueue(n);
    }
  });
  const n = firstInLine();
  served = n && cashierOn() ? served + dt : 0;
  if (served > CASHIER_TIME) { served = 0; serve(); }
}
let served = 0;

function leaveQueue(n) {
  n.queue = 0;
  n.carry = null;
  goHome(n);
}

// Batte lo scontrino al primo della fila.
export function serve() {
  const n = firstInLine();
  if (!n) return;
  const [id, tier] = splitKey(n.carry), price = sellPrice(id, tier);
  S.money += price;
  S.today.sales++;
  S.suspicion = Math.max(0, S.suspicion - SALE_RELIEF);
  tillSound();
  toast(`Venduto: ${productLabel(id, tier)} (+${price} €)`);
  addXp(XP_SALE);
  sayBye(n, id);
  // Riordino automatico del magazziniere: la stessa merce, se restano soldi per le emergenze.
  const again = cost(id, tier);
  if (S.reorder && S.staff.magazziniere && !powerOut() && S.money > again + 200 && ordered(key(id, tier)) + inv(key(id, tier)) < 3) {
    S.money -= again;
    order(key(id, tier));
  }
  leaveQueue(n);
}

// Torna alla propria auto, o al marciapiede, e sparisce. Quello che non ha pagato resta in negozio.
function goHome(n) {
  if (n.carry) addInv(n.carry);
  n.carry = null;
  n.queue = 0;
  sendTo(n, [n.home], () => {
    if (n.car) carAway(n.car);
    return true;
  });
}

// Il pesce del boss: chi entra sente la puzza e gira i tacchi.
function fleeIfStinks(n) {
  if (!stinks()) return;
  goHome(n);
  toast('Un cliente scappa: in negozio c’è puzza di pesce.');
}

// Guarda il prezzo: se non gli va prova un altro prodotto, poi rinuncia.
const TOO_MUCH = ['Quanto?! Ma è d’oro?', 'A questo prezzo lo faccio da me.', 'Dal mio amico costa la metà. Arrivederci.', 'Ladri! Qui non ci torno.'];
function takeFromShelf(n, sh) {
  if (!sh.items.length) return say(n, 'Scaffale vuoto. Ripasso, forse.', -1);
  let refused = null;
  for (let i = 0; i < 2 && sh.items.length; i++) {
    const at = Math.floor(Math.random() * sh.items.length), [id, tier] = splitKey(sh.items[at]);
    if (Math.random() < willBuy(id)) {
      n.carry = sh.items.splice(at, 1)[0];
      redrawShelf(sh);
      if (priceLevel(id) < 2) say(n, pick(['In sconto? Lo prendo!', `Solo ${sellPrice(id, tier)} €? Mio!`]), 1);
      return;
    }
    refused = [id, tier];
  }
  say(n, Math.random() < 0.5 ? `${sellPrice(...refused)} € per ${SHOP_ITEMS[refused[0]].name.toLowerCase()}? No, grazie.` : pick(TOO_MUCH), -1);
  like(-0.25);
}

// Cosa dice uscendo: si capisce se tornerà. Ogni tanto lascia una voce sul mercato.
const BYE = [
  [['Che affare! Domani porto mia sorella.', 'A questo prezzo torno ogni giorno!'], 0.4], [['Prezzo onesto. Ci rivediamo.', 'Bravi, torno presto.'], 0.25], [['Grazie, alla prossima.', 'Tutto a posto. Ciao!'], 0.1],
  [['Mh. Caro, ma mi serviva.', 'La prossima volta guardo in giro.'], -0.1], [['Mi avete spennato. Non torno.', 'Ladri col sorriso. Addio.'], -0.45],
];
function sayBye(n, id) {
  const [lines, v] = BYE[priceLevel(id)], news = Math.random() < 0.18 && rumor();
  like(v);
  if (news) say(n, news);
  else say(n, pick(lines), v > 0.05 ? 1 : v < 0 ? -1 : 0);
}

// ---------- apertura e chiusura ----------
export function openShop() {
  if (S.open || S.phase !== 'day') return;
  S.open = true;
  S.custTimer = 2;
  S.walkTimer = 6;
  neonSwitch(true);
  toast(powerOut() ? 'Manca la corrente: si apre lo stesso, con l’insegna al buio.' : `${S.shopName} è aperto!`);
  fanta('*miao!* (si lavora)');
}

// Perché adesso non si può chiudere, oppure ''.
export function whyOpen() {
  if (S.fire) return 'prima si spegne l’incendio';
  if (S.inspection) return 'ci sono i carabinieri';
  if (bossBusy()) return 'oggi passa il boss';
  return '';
}

// Insegna spenta: i clienti se ne vanno e comincia la notte.
export function closeShop() {
  if (S.phase !== 'day' || whyOpen()) return;
  S.open = false;
  S.skip = false;
  neonSwitch(false);
  for (const c of [...S.customers]) sendCustomerAway(c);
  for (const n of [...G.npcs]) {
    if (!n.shopper) continue;
    if (n.isPerson) goHome(n);
    else if (!G.npcs.some((p) => p.car === n)) carAway(n);
  }
  startNight();
}

// Riga in alto quando l'insegna aspetta qualcuno.
export function signAlert() {
  if (S.phase !== 'day') return '';
  if (!S.open) return 'Siete chiusi: accendete l’insegna sotto l’arco per cominciare la giornata.';
  if (S.t >= DAY_LEN) return 'Sono le 20: spegnete l’insegna per chiudere e passare alla notte.';
  return '';
}

export function updateDay(dt) {
  if (S.open) {
    S.t = Math.min(DAY_LEN, S.t + dt);
    if (S.t < DAY_LEN && !S.fire) arrivals(dt);
  }
  const b = freeBay();
  const next = b && S.customers.find((c) => c.state === 'parked');
  if (next) takeBay(next, b);
  for (const c of [...S.customers]) {
    if (c.state !== 'waiting' && c.state !== 'parked') continue;
    c.waited += dt;
    if (c.marker) {
      const k = 0.5 + 0.5 * Math.sin(performance.now() / 380);
      c.marker.material.opacity = 0.25 + 0.4 * k;
      c.marker.scale.setScalar(0.34 + 0.07 * k);
      c.marker.visible = !G.players.some((p) => p.game && p.game.mount && p.game.job === c);
    }
    if (beingFixed(c)) { c.waited -= dt; continue; }   // ci state già lavorando: aspetta
    if (c.waited > PATIENCE) {
      addRep(REP.perso);
      sendCustomerAway(c);
      toast('Il cliente si stanca di aspettare e se ne va.');
    }
  }
  updateQueue(dt);
  updateInspection(dt);
  updateBoss(dt);
  // Tasto K delle prove: chiude appena si può.
  if (S.skip) {
    if (!S.open) openShop();
    S.t = DAY_LEN;
    closeShop();
  }
}

function arrivals(dt) {
  const more = flow() * (has('insegna') ? 1.25 : 1) * (1 + reputation() * 0.0025);
  const pull = attraction();
  S.custTimer -= dt;
  if (S.custTimer <= 0) {
    if (!powerOut()) spawnCustomer();
    // Più ponti, più auto.
    S.custTimer = ((45 + Math.random() * 35) * carSlow()) / (1 + 0.6 * (custBays().length - 1)) / more / (1 + (pull - 1) / 2);
  }
  S.walkTimer -= dt;
  if (S.walkTimer <= 0) {
    // Più scaffali, più gente in negozio. Un'auto e chi la guida contano per uno.
    const extra = S.shelves.length - 3;
    const inside = G.npcs.filter((n) => n.shopper && (n.isPerson || !G.npcs.some((p) => p.car === n))).length;
    if (inside < 1 + G.players.length + Math.floor(extra / 2)) spawnWalkin();
    S.walkTimer = ((20 + Math.random() * 14) * walkinSlow()) / (1 + 0.1 * extra) / more / pull;
  }
}
