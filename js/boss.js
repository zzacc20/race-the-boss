// Il boss e il pizzo: una visita ogni due settimane, arretrato e scala dei 15 passi.
// Ogni giorno di ritardo fa scattare un passo; pagare l'arretrato fa scendere di 5.
import * as M from './models.js';
import { LAYOUT, STALLS } from './world.js';
import { S, G, PARTS, PART_TYPES, BLACK_ITEMS, partLabel, pick, toast, fanta } from './state.js';
import { refreshMain, showPaper } from './race.js';
import { clearSave } from './save.js';
import { closeCounter } from './menu.js';
import { sendTo, addPerson, addCar, carToStall, carAway } from './traffic.js';
import { boxCount, dropBox } from './delivery.js';
import { level, has } from './progress.js';
import { makeTips, learnTip, names, whenText } from './market.js';
import { buySound } from './audio.js';

const VISIT_EVERY = 14;                       // giorni tra una visita e l'altra
const FEE = { days: 2, min: 2000, max: 30000 };   // il boss vuole due giornate del vostro guadagno medio
const VISIT_WAIT = 120;                       // secondi che il boss aspetta al banco
const LAST_STEP = 15, STEP_BACK = 5;
const LEG_DAYS = 3;                           // giorni di stampelle
const STINK = 120;                            // la puzza resta anche dopo aver tolto il pesce
export const WINDOW_COST = 150;
const LOST_DELIVERY = 150;                    // se non ci sono ricambi da far sparire

// ---------- pizzo ----------
const fee = () => {
  const mean = S.gains.length ? S.gains.reduce((a, b) => a + b, 0) / S.gains.length : 0;
  return Math.round(Math.min(FEE.max, Math.max(FEE.min, FEE.days * mean)) / 50) * 50;
};
const visitDay = (d) => d > 1 && (d - 1) % VISIT_EVERY === 0;
const visitPending = () => visitDay(S.day) && S.boss.visitedDay !== S.day;
function daysToVisit() {
  let d = S.day;
  while (!visitDay(d) || d === S.boss.visitedDay) d++;
  return d - S.day;
}

// La notte aspetta che il boss se ne sia andato e che l'incendio sia finito.
export const bossBusy = () => !!S.visit || !!S.fire || visitPending();

export function bossStatus() {
  const B = S.boss;
  if (B.debt > 0) return `Debito <b>${B.debt} €</b> · passo <b>${B.step}/${LAST_STEP}</b>`;
  const n = S.visit ? 0 : daysToVisit();
  return `Pizzo <b>${S.visit ? S.visit.amount : fee()} €</b> ${n === 0 ? 'oggi' : n === 1 ? 'domani' : `tra ${n} giorni`}`;
}

export function bossAlert() {
  if (S.fire) return `Incendio! Tenete premuto accanto ai fuochi: ne restano ${S.fire.list.length}, ${Math.ceil(S.fire.t)} s`;
  const V = S.visit;
  if (!V || V.stage === 'leave') return '';
  if (V.stage === 'drive') return `L’auto del boss è in strada: vuole ${V.amount} € puliti.`;
  if (V.stage === 'walk') return `Arriva il boss: vuole ${V.amount} € puliti.`;
  return `Il boss aspetta al banco: ${V.amount} € puliti, ne avete ${S.money}. Ancora ${Math.ceil(V.t)} s`;
}

// ---------- visita ----------
// Arriva in auto, parcheggia nel posto "riservato" nel cortile e va al banco con il suo uomo.
function beginVisit() {
  const amount = S.boss.debt + fee();
  S.boss.visitedDay = S.day;
  S.boss.visits++;
  const spot = STALLS.find((s) => s.kind === 'vip'), at = LAYOUT.counterStand;
  const car = addCar(M.makeNpcCar(0x2b1a30, { look: 'boss', who: { shirt: 0x24242a, hair: 0x0e0e0e } }));
  const V = { stage: 'drive', t: VISIT_WAIT, amount, car, npcs: [], tips: makeTips() };
  S.visit = V;
  carToStall(car, spot, () => {
    M.seat(car.obj, false);
    V.npcs = [[M.makeBoss(), 0, at], [M.makeGoon(), 1.4, { x: at.x - 1.2, z: at.z + 1 }]].map(([obj, dx, to]) => {
      const n = addPerson(obj, spot.x - 1 + dx, spot.z - 1.5, { speed: 2 });
      sendTo(n, [to], () => { obj.rotation.y = -Math.PI / 2; });
      return n;
    });
    V.stage = 'walk';
    fanta('*miao…* (è lui)');
  });
}

function endVisit() {
  const V = S.visit, car = V.car.obj.position;
  V.stage = 'leave';
  for (const n of V.npcs) sendTo(n, [{ x: car.x, z: car.z - 1.5 }], () => true);
}

// Paga tutto il dovuto, solo con soldi puliti.
function pay(amount) {
  if (S.money < amount) return toast(`Mancano ${amount - S.money} € puliti. Il boss non accetta soldi sporchi.`);
  S.money -= amount;
  closeCounter();
  if (S.boss.debt > 0) {
    S.boss.step = Math.max(0, S.boss.step - STEP_BACK);
    S.boss.debt = 0;
    toast(`Arretrato pagato. La scala scende al passo ${S.boss.step}.`);
  } else {
    toast('Pizzo pagato. «È sempre un piacere.»');
  }
  if (S.visit) endVisit();
}

function payArrears(left) {
  if (S.money < S.boss.debt) return toast(`Mancano ${S.boss.debt - S.money} € puliti. Il boss non accetta soldi sporchi.`);
  S.money -= S.boss.debt;
  S.boss.step = Math.max(0, S.boss.step - STEP_BACK);
  S.boss.debt = left;
  closeCounter();
  toast(`Arretrato pagato: passo ${S.boss.step}. Restano ${left} €, e da domani la scala riparte.`);
  endVisit();
}

function refuse() {
  S.boss.debt = S.visit.amount;
  closeCounter();
  toast(`Non avete pagato. Da domani, un passo al giorno finché non saldate ${S.boss.debt} €.`);
  endVisit();
}

// Le soffiate si comprano prima di pagare: poi il boss se ne va.
const tipPrice = () => 250 + 100 * level();
function buyTip(t) {
  const price = tipPrice();
  if (t.sold) return;
  if (S.money < price) return toast(`Ti servono ${price} € puliti per la soffiata.`);
  S.money -= price;
  t.sold = true;
  learnTip(t);
  buySound();
  toast(`«${t.text}» ${names(t.groups)}: prezzi ${t.f > 1 ? 'alle stelle' : 'a terra'} ${whenText(t.from)}. È nel giornale del tablet.`, null, 12);
}
function tipItems(V) {
  return V.tips.map((t, i) => ({
    key: `soffiata${i}`, label: t.sold ? `«${t.text}»` : `Compra la soffiata ${i + 1} · ${tipPrice()} €`,
    sub: t.sold ? `${names(t.groups)}: ${t.f > 1 ? 'su' : 'giù'} ${whenText(t.from)}, fino al giorno ${t.to}.` : 'Una notizia che sul giornale non c’è, e che succederà di sicuro.',
    dim: !t.sold && S.money < tipPrice(), action: t.sold ? null : () => { if (S.visit === V && V.stage === 'talk') buyTip(t); },
  })).map((it) => (it.action ? it : { note: `<b>${it.label}</b><br>${it.sub}` }));
}

// Voci del boss nel menu del banco: in visita stanno in cima, l'arretrato in fondo.
export function visitItems() {
  const V = S.visit;
  if (!V || V.stage !== 'talk') return [];
  const ok = S.money >= V.amount;
  const debt = S.boss.debt;
  const items = [
    { label: ok ? `Paga ${V.amount} € puliti` : `Paga ${V.amount} € <small>(mancano ${V.amount - S.money} € puliti)</small>`, action: () => { if (S.visit === V && V.stage === 'talk') pay(V.amount); } },
    { label: 'Non pagare <small>(da domani scatta la scala)</small>', action: () => { if (S.visit === V && V.stage === 'talk') refuse(); } },
  ];
  // Con un debito aperto si può saldare solo quello: la scala scende, ma il pizzo nuovo diventa debito.
  if (debt > 0) {
    items.splice(1, 0, {
      label: `Paga solo l’arretrato: ${debt} € <small>(scala -${STEP_BACK}, restano ${V.amount - debt} € di debito)</small>`,
      action: () => { if (S.visit === V && V.stage === 'talk') payArrears(V.amount - debt); },
    });
  }
  return [...items, { head: 'Soffiate, prima che se ne vada' }, ...tipItems(V)];
}
export function debtItems() {
  if (S.boss.debt <= 0 || S.visit) return [];
  const d = S.boss.debt;
  return [{ label: `Paga l’arretrato al boss: ${d} € puliti <small>(la scala scende di ${STEP_BACK})</small>`, action: () => { if (S.boss.debt === d && !S.visit) pay(d); } }];
}

// ---------- guai in corso, letti dagli altri moduli ----------
export const powerOut = () => S.trouble.powerDay === S.day;
export const watched = () => S.trouble.watchDay === S.day;
export const stinks = () => S.trouble.fish || S.trouble.stink > 0;
export const hurt = (p) => (S.boss.legs[p.index] || 0) >= S.day;
// Moltiplicatori dell'attesa tra un cliente e l'altro.
export const walkinSlow = () => (watched() ? 2 : 1) * (S.trouble.window ? 1.7 : 1);
export const carSlow = () => (watched() ? 1.5 : 1);

export function feedFish() {
  if (!S.trouble.fish) return;
  S.trouble.fish = false;
  S.trouble.stink = STINK;
  S.hunger = 0;
  S.told = false;
  refreshBoss();
  fanta('*miao!* (il pesce era buonissimo)');
  toast(`Fanta ha mangiato il pesce. La puzza resta per altri ${STINK / 60} minuti.`);
}

export function fixWindow() {
  if (!S.trouble.window) return;
  if (S.money < WINDOW_COST) return toast(`Ti servono ${WINDOW_COST} €`);
  S.money -= WINDOW_COST;
  S.trouble.window = false;
  refreshBoss();
  toast('Vetrina riparata.');
}

// Allinea gli oggetti 3D allo stato: a ogni nuovo giorno, al caricamento e dopo ogni riparazione.
export function refreshBoss() {
  const T = S.trouble;
  G.mainCar.visible = has('garage') && (!S.boss.hostage || !!S.race);
  setFlat(G.mainCar, T.flat);
  G.fish.visible = T.fish;
  G.window.userData.setBroken(T.window);
  for (const sh of S.shelves) {
    sh.group.rotation.order = 'YXZ';
    sh.group.rotation.x = sh.fallen ? 1.3 : 0;
  }
  for (const p of G.players) {
    const u = p.mesh.userData;
    if (!u.crutches) p.mesh.add((u.crutches = M.makeCrutches()), (u.extinguisher = M.makeExtinguisher()));
    u.crutches.visible = hurt(p);
    u.extinguisher.visible = !!S.fire;
  }
  const here = G.npcs.filter((n) => n.watcher);
  if (watched() && !here.length) {
    // Ai due lati della porta del negozio.
    for (const w of LAYOUT.watchers) addPerson(M.makeGoon(), w.x, w.z, { watcher: true }).obj.rotation.y = w.h;
  } else if (!watched() && here.length) {
    for (const n of here) G.garage.remove(n.obj);
    G.npcs = G.npcs.filter((n) => !n.watcher);
  }
}

function setFlat(car, flat) {
  for (const w of car.userData.wheels) {
    w.scale.y = flat ? 0.72 : 1;
    w.position.y = M.WHEEL.y * w.scale.y;
  }
}

// ---------- i 15 passi ----------
function breakLeg(except) {
  const others = G.players.filter((p) => p.index !== except);
  const p = pick(others.length ? others : G.players);
  S.boss.legs[p.index] = S.day + LEG_DAYS - 1;
  return p;
}

// Toglie il pezzo montato che vale di più. Restituisce il nome, o null se non c'è niente.
function takeBestPart() {
  let best = null;
  for (const t of PART_TYPES) {
    const tier = S.main[t];
    if (tier) best = better(best, { t, value: PARTS[t].prices[tier - 1], name: partLabel(t, tier) });
  }
  for (const b of BLACK_ITEMS) {
    if (S.main[b.id] === b.tier) best = better(best, { t: b.id, value: b.price, name: b.label });
  }
  if (best) S.main[best.t] = 0;
  return best && best.name;
}
const better = (a, b) => (!a || b.value > a.value ? b : a);

const NO_CAR = ['Cercavano la vostra auto. Non ne avete nemmeno una: se ne sono andati delusi.'];
// Ogni passo applica il suo effetto e restituisce le righe da mostrare.
const STEPS = [
  () => [`«Buongiorno. Volevo sapere come stanno ${pick(['zia Carmela e il piccolo Ciro', 'nonna Titina e Gennaro', 'zio Pasquale e Assuntina'])}.»`,
    'Non ha chiesto dei soldi. Ha chiesto solo della famiglia, per nome.'],
  () => { S.trouble.fish = true; return ['Sul banco c’è un pesce. La puzza fa scappare chi entra.', 'Dal banco potete darlo a Fanta.']; },
  () => { S.trouble.watchDay = S.day; return ['Due «clienti» fissano chi entra, tutto il giorno. Non comprano niente.', 'Oggi arriverà meno gente.']; },
  () => {
    if (!has('garage')) return NO_CAR;
    S.trouble.flat = true;
    return ['Gomme a terra all’auto da corsa, tutte e quattro.', 'Gonfiatele dal ponte, o stanotte non si corre.'];
  },
  () => { S.trouble.window = true; return ['Vetrina rotta: meno gente entra in negozio.', `Si ripara accanto alla vetrina, per ${WINDOW_COST} €.`]; },
  () => {
    let lost = 0;
    for (const sh of S.shelves) { lost += sh.items.length; sh.items = []; sh.fallen = true; }
    return [`Scaffali ribaltati. Merce persa: ${lost} pezzi.`, 'Rialzateli prima di rimettere la merce.'];
  },
  () => { S.trouble.powerDay = S.day; return ['Luce tagliata: oggi i ponti sono fermi e il tablet è senza Wi-Fi.', 'Il negozio può vendere lo stesso.']; },
  () => {
    let n = 0;
    for (const k of Object.keys(S.inv)) if (PART_TYPES.includes(k.split(':')[0])) { n += S.inv[k]; S.inv[k] = 0; }
    for (const b of [...S.boxes]) { n += boxCount(b); dropBox(b); }   // anche i pacchi non ancora sistemati
    if (n) return [`Sparita la consegna di ricambi: ${n} pezzi dal magazzino.`];
    const paid = Math.min(S.money, LOST_DELIVERY);
    S.money -= paid;
    return [`Sparita una consegna di ricambi già pagata: ${paid} €.`];
  },
  () => {
    const p = breakLeg(null);
    S.boss.firstLeg = p.index;
    return [`${p.name}: gamba rotta. «È caduto dalle scale.» Qui dentro non ci sono scale.`, `Stampelle per ${LEG_DAYS} giorni: cammina piano e non può correre.`];
  },
  () => { const m = S.money; S.money = 0; return [`Cassa svuotata: ${m} € puliti in meno.`, 'I soldi in cassaforte erano sporchi: non li hanno voluti.']; },
  () => { if (!has('garage')) return NO_CAR; const name = takeBestPart(); return [name ? `Hanno portato via il pezzo migliore dell’auto: ${name}.` : 'Cercavano il pezzo migliore dell’auto. Non ce n’era nemmeno uno.']; },
  () => { const p = breakLeg(S.boss.firstLeg); return [`${p.name}: gamba rotta. Le stesse scale che non ci sono.`, `Stampelle per ${LEG_DAYS} giorni: cammina piano e non può correre.`]; },
  () => { S.trouble.fireDay = S.day; return ['Il locale va a fuoco!', 'Prendete gli estintori: avvicinatevi alle fiamme e tenete premuto il tasto per interagire.']; },
  () => { if (!has('garage')) return [...NO_CAR, 'Domani, senza pagare, confiscano il negozio.']; S.boss.hostage = true; S.covered = false; return ['L’auto è in ostaggio.', 'Stanotte si corre per il boss: se arrivate primi la riavete.', 'Domani, senza pagare, confiscano il locale.']; },
  () => ['Il locale è confiscato. I lucchetti sono nuovi, la scritta «Affittasi» pure.', `Avete resistito ${S.day} giorni e raggiunto il livello ${level()}.`],
];
const PHASES = ['Avvertimento', 'Danni', 'Si fa sul serio', 'Ultima chiamata'];
const REMARKS = [
  'riattacca lui. Sempre lui.', 'era anche fresco. Uno spreco.', 'uno dei due ha chiesto il bagno. Due volte.', 'anche quella di scorta, per sicurezza.',
  'un pallone, dicono. Di tre chili.', 'il portachiavi Napoli è l’unico rimasto in piedi.', 'il contatore è stato «spostato». Nel golfo.', 'il corriere ha firmato con una X.',
  'referto: «scale». Al plurale.', 'hanno lasciato lo scontrino.', 'hanno anche richiuso il cofano. Gente educata.', 'il medico ha chiesto se vi fanno lo sconto.',
  'Fanta è al sicuro, e si lamenta del fumo.', 'il boss ha spostato il sedile. Non si rimette più a posto.', 'Fanta ha già trovato un altro negozio.',
];

// Chiamata all'inizio di ogni nuovo giorno. Restituisce true se la partita è persa.
export function newDayBoss() {
  const B = S.boss;
  let over = false;
  if (B.debt > 0) {
    B.step = Math.min(LAST_STEP, B.step + 1);
    over = B.step === LAST_STEP;
    const lines = STEPS[B.step - 1]();
    const phase = PHASES[Math.min(3, Math.floor((B.step - 1) / 4))];
    if (!over) lines.push(`Debito: ${B.debt} € puliti, si paga al banco. La scala scende di ${STEP_BACK} passi.`);
    showPaper(`${phase} · passo ${B.step} di ${LAST_STEP}`, lines, REMARKS[B.step - 1], over ? 'Ricomincia da capo' : 'Ho capito');
    if (over) {
      G.modal.type = 'over';
      clearSave();
    }
  }
  refreshMain();
  refreshBoss();
  return over;
}

// ---------- incendio ----------
const FIRE_TIME = 90, FIRE_SPREAD = 12, FIRE_MAX = 9, FIRE_RANGE = 2.2;
const SPRAY = 0.55;                           // quanto si spegne al secondo, su una fiamma da 1
const FIRE_LOSS = 300;

function addFire() {
  const free = LAYOUT.fires.filter(([x, z]) => !S.fire.list.some((f) => f.x === x && f.z === z));
  if (!free.length || S.fire.list.length >= FIRE_MAX) return;
  const [x, z] = pick(free);
  const obj = M.makeFire();
  obj.position.set(x, 0, z);
  G.garage.add(obj);
  S.fire.list.push({ x, z, hp: 1, obj });
}

function startFire() {
  S.fire = { t: FIRE_TIME, spread: FIRE_SPREAD, list: [] };
  for (let i = 0; i < 3 + G.players.length; i++) addFire();
  refreshBoss();
}

function endFire(saved) {
  for (const f of S.fire.list) G.garage.remove(f.obj);
  S.fire = null;
  S.trouble.fireDay = 0;
  if (saved) {
    toast('Incendio spento! Non si è bruciato niente.');
  } else {
    for (const k of Object.keys(S.inv)) S.inv[k] = 0;
    for (const sh of S.shelves) sh.items = [];
    const paid = Math.min(S.money, FIRE_LOSS);
    S.money -= paid;
    toast(`Il fuoco ha bruciato ricambi e merce, più ${paid} € di danni. I pezzi nella botola si sono salvati.`);
  }
  refreshBoss();
  for (const fn of onShelvesChanged) fn();
}
// Chi disegna la merce sugli scaffali (economy.js) si registra qui.
export const onShelvesChanged = [];

export function nearFire(p) {
  if (!S.fire) return null;
  let best = null, bd = FIRE_RANGE;
  for (const f of S.fire.list) {
    const d = Math.hypot(p.mesh.position.x - f.x, p.mesh.position.z - f.z);
    if (d < bd) { bd = d; best = f; }
  }
  return best;
}

// Chiamata finché il giocatore tiene premuto accanto a una fiamma.
export function spray(f, dt) {
  f.hp -= SPRAY * dt;
  if (Math.random() < 0.5) G.smoke.emit(f.obj.position.clone().setY(0.8), 1, 0.9, 0xffffff);
  if (f.hp <= 0) {
    G.garage.remove(f.obj);
    S.fire.list = S.fire.list.filter((x) => x !== f);
  }
}

function updateFire(dt) {
  const F = S.fire;
  if (!F.list.length) return endFire(true);
  F.t -= dt;
  if (F.t <= 0) return endFire(false);
  F.spread -= dt;
  if (F.spread <= 0) {
    F.spread = FIRE_SPREAD;
    addFire();
  }
  for (const f of F.list) {
    f.hp = Math.min(1.4, f.hp + 0.03 * dt);
    const s = 0.45 + 0.6 * f.hp;
    f.obj.scale.set(s, s * (0.9 + 0.2 * Math.sin(F.t * 14 + f.x)), s);
    if (Math.random() < dt * 1.5) G.smoke.emit(f.obj.position.clone().setY(1.6), 1, 0.5, 0x555555);
  }
}

// ---------- ogni frame, di giorno ----------
export function updateBoss(dt) {
  if (S.trouble.stink > 0) S.trouble.stink = Math.max(0, S.trouble.stink - dt);
  if (S.trouble.fireDay === S.day && !S.fire) startFire();
  if (S.fire) updateFire(dt);

  const V = S.visit;
  if (!V) {
    if (S.open && visitPending() && S.t > 15 && !S.inspection && !S.fire) beginVisit();
    return;
  }
  if (V.stage === 'walk' && V.npcs[0].idle) {
    V.stage = 'talk';
    // Chi aveva un menu aperto al banco non deve pagare o rifiutare per sbaglio.
    closeCounter();
  } else if (V.stage === 'talk') {
    V.t -= dt;
    if (V.t <= 0) refuse();
  } else if (V.stage === 'leave' && !V.npcs.some((n) => G.npcs.includes(n))) {
    carAway(V.car);
    S.visit = null;
  }
}
