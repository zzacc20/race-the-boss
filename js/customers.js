// Clienti e giornata: auto da riparare, gente in negozio, apertura e chiusura con l'insegna.
import * as M from './models.js';
import { LAYOUT, shelfStand } from './world.js';
import {
  S, G, DAY_LEN, PARTS, TIER, CAR_COLORS, SHIRTS, SALE_RELIEF, XP_SALE, pick, toast, fanta, splitKey, productLabel, shopPrice,
} from './state.js';
import { startNight } from './race.js';
import { updateInspection } from './inspection.js';
import { redrawShelf } from './economy.js';
import { level, openParts, tierOpen, has, addXp } from './progress.js';
import { updateBoss, bossBusy, powerOut, stinks, walkinSlow, carSlow } from './boss.js';
import { sendTo, addPerson, addCar, freeStall, carToBay, carToStall, carAway, sendCustomerAway } from './traffic.js';
import { neonSwitch } from './audio.js';

const PATIENCE = 170;   // secondi di attesa, nel posto auto e poi di nuovo sul ponte
const CAR_SHARE = 0.7;  // quanti di chi compra arrivano in auto, se c'è posto

const custBays = () => LAYOUT.bays.filter((b) => b.id !== 'main');
// Ponte clienti libero: nessuna auto sopra, né in arrivo o in uscita.
const freeBay = () => custBays().find((b) => !G.npcs.some((n) => n.bay === b.id));

// ---------- auto da riparare ----------
// Qualità minima richiesta: crescendo arrivano clienti più esigenti. Solo qualità già sbloccate.
function pickNeed(type) {
  const r = Math.random(), L = level();
  const race = L >= 6 ? 0.25 : L >= 4 ? 0.15 : 0;
  if (r < race && tierOpen(PARTS[type], 3)) return 3;
  return r < race + 0.4 ? 2 : 1;
}

function takeBay(c, b) {
  c.bay = c.npc.bay = b.id;
  c.state = 'moving';
  carToBay(c.npc, b, () => { c.state = 'waiting'; c.waited = 0; });
}

// Va dritto su un ponte libero; se sono tutti occupati aspetta in un posto a lisca.
function spawnCustomer() {
  const queue = S.customers.some((c) => c.state === 'parked' || c.state === 'arriving');
  const bay = queue ? null : freeBay();
  const stall = bay ? null : freeStall('wait');
  if (!bay && !stall) return;
  const type = pick(openParts());
  const need = pickNeed(type);
  const c = { npc: addCar(M.makeNpcCar(pick(CAR_COLORS))), bay: null, type, need, state: 'arriving', waited: 0 };
  S.customers.push(c);
  if (bay) takeBay(c, bay);
  else carToStall(c.npc, stall, () => { c.state = 'parked'; });
  toast(`Cliente in arrivo: ${PARTS[type].name}, qualità ${TIER[need - 1]}${need < 3 ? ' o meglio' : ''}.`);
}

// ---------- chi compra in negozio ----------
// Entra, prende un oggetto da uno scaffale, paga al banco e torna da dove è venuto.
function spawnWalkin() {
  const shelves = S.shelves.filter((s) => s.items.length > 0);
  if (!shelves.length) return;
  const shelf = pick(shelves);
  const stall = Math.random() < CAR_SHARE ? freeStall('shop') : null;
  if (!stall) {
    const x = Math.random() < 0.7 ? -34 : 40;
    return shop(addPerson(M.makePerson(pick(SHIRTS)), x, 15.5), shelf, { x, z: 15.5 });
  }
  const car = addCar(M.makeNpcCar(pick(CAR_COLORS)), { shopper: true });
  carToStall(car, stall, () => {
    const door = { x: stall.x - 1.4, z: stall.z };
    shop(addPerson(M.makePerson(pick(SHIRTS)), door.x, door.z), shelf, door, car);
  });
}

function shop(n, shelf, home, car = null) {
  n.shopper = true;
  n.home = home;
  n.car = car;
  n.carry = null;
  sendTo(n, [
    { ...LAYOUT.shopDoor, act: fleeIfStinks },
    { ...shelfStand(shelf), act: () => takeFromShelf(n, shelf) },
    { ...LAYOUT.counterStand, act: payAtCounter },
  ], goHome);
}

// Torna alla propria auto, o al marciapiede, e sparisce.
function goHome(n) {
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

function takeFromShelf(n, sh) {
  if (!sh.items.length) return;
  n.carry = sh.items.pop();
  redrawShelf(sh);
}

function payAtCounter(n) {
  if (!n.carry) return;
  const [id, tier] = splitKey(n.carry), price = shopPrice(id, tier);
  n.carry = null;
  S.money += price;
  S.today.sales++;
  S.suspicion = Math.max(0, S.suspicion - SALE_RELIEF);
  toast(`Venduto: ${productLabel(id, tier)} (+${price} €)`);
  addXp(XP_SALE);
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
    if (c.waited > PATIENCE) {
      sendCustomerAway(c);
      toast('Il cliente si stanca di aspettare e se ne va.');
    }
  }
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
  const totem = has('insegna') ? 1.25 : 1;
  S.custTimer -= dt;
  if (S.custTimer <= 0) {
    if (!powerOut()) spawnCustomer();
    // Più ponti, più auto.
    S.custTimer = ((45 + Math.random() * 35) * carSlow()) / (1 + 0.6 * (custBays().length - 1)) / totem;
  }
  S.walkTimer -= dt;
  if (S.walkTimer <= 0) {
    // Più scaffali, più gente in negozio. Un'auto e chi la guida contano per uno.
    const extra = S.shelves.length - 3;
    const inside = G.npcs.filter((n) => n.shopper && (n.isPerson || !G.npcs.some((p) => p.car === n))).length;
    if (inside < 3 + Math.floor(extra / 2)) spawnWalkin();
    S.walkTimer = ((20 + Math.random() * 14) * walkinSlow()) / (1 + 0.1 * extra) / totem;
  }
}
