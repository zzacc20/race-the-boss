// Carabinieri: quando il sospetto sale troppo arriva un controllo (al massimo uno al giorno).
// Avviso -> guardano auto, pezzi e cassa -> due domande sulla giornata vera -> verbale.
import * as M from './models.js';
import { LAYOUT, STALLS } from './world.js';
import { sendTo, addPerson, addCar, carToStall, carAway } from './traffic.js';
import { siren } from './audio.js';
import { openParts, has } from './progress.js';
import { closeCounter } from './menu.js';
import { say } from './social.js';
import { S, G, DAY_LEN, PARTS, addInv, CUSTOM, custom, INSPECTION_AT, SPY_AT, RAID_AT, SEEN, suspect, pick, splitKey, toast, fanta } from './state.js';
import { refreshMain, showPaper } from './race.js';
import { startGame } from './minigame.js';
import { sendCousinAway } from './cousin.js';

const WARN = 45;          // secondi per nascondere tutto prima che entrino
const LOOK = 4;           // quanto guardano ogni cosa
const COFFEE = 15;        // tempo guadagnato con il caffè
const ASK = 35;           // tempo per rispondere a una domanda: basta per correre a leggere lo schermetto
const FINE = 60;          // multa per ogni cosa che non va
const RELIEF = 25;        // sospetto tolto da un controllo pulito...
const PER_MISTAKE = 10;   // ...meno questo per ogni cosa che non va

// Dove si fermano i due carabinieri e dove guardano.
const desk = LAYOUT.counterStand;
const COUNTER = { at: [{ ...desk }, { x: desk.x - 1.1, z: desk.z + 1.1 }], face: -Math.PI / 2 };
const STOPS = {
  car: { label: 'l’auto da corsa', at: LAYOUT.checkCar, face: 0 },
  // Il magazzino si sposta quando cresce.
  parts: { label: 'i ricambi in magazzino', get at() { const { x, z } = LAYOUT.store; return [{ x, z }, { x: x + 1.5, z: z + 0.2 }]; }, face: 0 },
  cash: { label: 'la cassa', ...COUNTER },
  coffee: COUNTER,
};

// ---------- prove in vista ----------
// Se l’auto ce l’ha il boss, in officina non c’è niente da vedere.
const customParts = () => (S.boss.hostage || !has('garage') ? [] : CUSTOM.filter((t) => S.main[t] > 0));
const looseParts = () => Object.keys(S.inv).filter((k) => S.inv[k] > 0 && CUSTOM.includes(k.split(':')[0]));

function exposed() {
  const out = [];
  if (customParts().length && !S.covered) out.push('auto');
  const n = looseParts().reduce((sum, k) => sum + S.inv[k], 0);
  if (n) out.push(n === 1 ? '1 pezzo' : `${n} pezzi`);
  if (S.dirty > 0) out.push(`${S.dirty} € sporchi`);
  return out;
}

// Quello che noterebbe chiunque passi: auto truccata senza telo, o mazzette in cassa.
const CASH_SEEN = 200;
const inSight = (expert) => {
  const out = [];
  if (customParts().length && !S.covered) out.push('l’auto truccata senza telo');
  if (S.dirty > (expert ? 0 : CASH_SEEN)) out.push(`${S.dirty} € sporchi in cassa`);
  if (expert && looseParts().length) out.push('i pezzi del cugino in magazzino');
  return out;
};
export const shownText = () => (has('garage') ? inSight(false).join(' e ') : '');
// Qualcuno dà un'occhiata in giro: il sospetto sale al massimo una volta al giorno.
export function glance(who, expert = false) {
  const list = has('garage') && !S.today.seen ? inSight(expert) : [];
  if (!list.length) return false;
  S.today.seen = true;
  suspect(SEEN, `${who} ha visto ${list[0]}`);
  toast(`${who[0].toUpperCase()}${who.slice(1)} ha visto ${list.join(' e ')}: sospetto +${SEEN}%.`);
  return true;
}

// ---------- carabiniere in borghese ----------
// Con il sospetto oltre SPY_AT passa una volta al giorno: entra, guarda in giro, sbircia in garage e se ne va. Chi lo riconosce fa in tempo a nascondere.
function sendSpy() {
  S.today.spy = true;
  const n = addPerson(M.makeSpy(), -44, LAYOUT.sidewalk, { speed: 2, spy: true });
  const look = (line) => () => { n.pause = 3.5; say(n, line); };
  sendTo(n, [
    { ...LAYOUT.shopDoor }, { x: -3.2, z: -3.8, act: look('Bel negozio. Molto… normale.') }, { x: 2.6, z: 0, act: look('Sono un cliente. Un cliente qualunque.') },
    { x: -8, z: 1.7, act: () => { n.pause = 3.5; if (!glance('un carabiniere in borghese', true)) { say(n, 'Niente di strano. Peccato.'); suspect(-3, 'il carabiniere in borghese non ha trovato niente'); } else say(n, 'Interessante. Molto interessante.', -1); } },
  ], () => { sendTo(n, [{ x: -44, z: LAYOUT.sidewalk }], () => true); });
  fanta('*miao?* (quei baffi sono finti)');
}

// ---------- stato, per gli altri moduli ----------
// Da quando scatta l'avviso il cugino se ne va e non risponde (cousin.js).
export const inspectionOn = () => !!S.inspection;
export const officersInside = () => !!S.inspection && S.inspection.stage !== 'warn';
export const asking = () => !!S.inspection && S.inspection.stage === 'ask';
export const canOfferCoffee = () => !!S.inspection && !S.inspection.coffee && ['walk', 'look'].includes(S.inspection.stage);

// Riga in alto, uguale per tutti i giocatori.
export function alertText() {
  const I = S.inspection;
  if (!I) return '';
  const sec = Math.max(0, Math.ceil(I.t));
  const list = exposed();
  const todo = list.length ? ` In vista: ${list.join(', ')}.` : ' Niente in vista.';
  switch (I.stage) {
    case 'warn': return `${I.raid ? 'Perquisizione' : 'Carabinieri'} tra ${sec} s!${todo}`;
    case 'walk': return I.stop === 'coffee' ? 'Il maresciallo viene a prendere il caffè.' : `Controllo: vanno a vedere ${STOPS[I.stop].label}.${todo}`;
    case 'look': return `Controllo: guardano ${STOPS[I.stop].label}…`;
    case 'coffee': return `Pausa caffè: ancora ${sec} s.${todo}`;
    case 'ask': return `«${I.question.text}» Rispondete al banco: ${sec} s`;
  }
  return '';
}

// ---------- movimento ----------
function goTo(I, stop) {
  I.stop = stop;
  I.stage = 'walk';
  const { at, face } = STOPS[stop];
  I.officers.forEach((n, i) => sendTo(n, [at[i]], () => { n.obj.rotation.y = face; }));
}

// Scendono dall'auto parcheggiata nel cortile.
function makeOfficerNPC(i) {
  const { x, z } = S.inspection.car.obj.position;
  return addPerson(M.makeOfficer(), x - 0.9 + i * 1.5, z - 1.5, { speed: 3.2 });
}

// ---------- svolgimento ----------
function begin() {
  S.inspectedDay = S.day;
  S.inspection = {
    raid: S.suspicion >= RAID_AT, stage: 'warn', t: WARN, stop: null, stops: has('garage') ? ['car', 'parts', 'cash'] : ['parts', 'cash'],
    officers: [], car: addCar(M.makeNpcCar(0x1b2747, { police: true, who: { shirt: 0x1b2747, hat: 0x1b2747 } })), coffee: false, notes: [], mistakes: 0, question: null,
    questions: has('officina') ? ['cars', pick(S.today.lastPart ? ['sales', 'part'] : ['sales'])] : ['sales'],
  };
  carToStall(S.inspection.car, STALLS.find((s) => s.kind === 'vip'));
  sendCousinAway('');
  siren();
  fanta('*miao!!* Carabinieri!');
  toast(S.inspection.raid ? 'Stavolta è una perquisizione: cercheranno anche in botola e cassaforte.' : 'Nascondete tutto. Auto: telo. Pezzi: botola. Soldi sporchi: cassaforte.');
}

function note(ok, text) {
  const I = S.inspection;
  I.notes.push({ ok, text });
  if (!ok) I.mistakes++;
}

const CHECKS = {
  car() {
    if (S.boss.hostage) return note(true, 'Auto da corsa: non c’è. «L’abbiamo prestata a un amico.»');
    const parts = customParts();
    if (!parts.length) return note(true, 'Auto da corsa: di serie. Stavolta sul serio.');
    if (S.covered) return note(true, 'Auto da corsa: sotto un telo. «È una sorpresa per mia suocera.»');
    const t = pick(parts), name = custom(t).label;
    S.main[t] = 0;
    refreshMain();
    toast(`I carabinieri hanno sequestrato: ${name}.`);
    note(false, `Auto da corsa: in bella vista. Sequestrato: ${name}.`);
  },
  parts() {
    // In una perquisizione ogni pezzo nella botola ha una probabilità su due di essere trovato.
    if (S.inspection.raid) for (const k of Object.keys(S.hatch)) while (S.hatch[k] > 0 && Math.random() < 0.5) { S.hatch[k]--; addInv(k); }
    const keys = looseParts();
    if (!keys.length) return note(true, 'Ricambi: tutti con lo scontrino. Perfino le viti.');
    const names = keys.map((k) => custom(...splitKey(k)).label);
    for (const k of keys) S.inv[k] = 0;
    toast(`I carabinieri hanno sequestrato i pezzi: ${names.join(', ')}.`);
    note(false, `Ricambi senza fattura, tutti sequestrati: ${names.join(', ')}.`);
  },
  cash() {
    // ...e dalla cassaforte salta fuori la metà.
    if (S.inspection.raid) { const half = Math.ceil(S.safe / 2); S.safe -= half; S.dirty += half; }
    if (S.dirty <= 0) return note(true, 'Cassa: torna al centesimo. Sospetto, ma non è reato.');
    const sum = S.dirty;
    S.dirty = 0;
    toast(`I carabinieri hanno sequestrato ${sum} € sporchi.`);
    note(false, `Cassa: ${sum} € «della tombola». Sequestrati.`);
  },
};

// Le risposte giuste seguono la giornata anche mentre si risponde.
const QUESTIONS = {
  cars: { text: 'Quante auto avete consegnato oggi?', truth: () => S.today.cars },
  sales: { text: 'Quanti clienti hanno comprato in negozio oggi?', truth: () => S.today.sales },
  part: { text: 'Che pezzo avete montato all’ultimo cliente?', truth: () => S.today.lastPart, parts: true },
};

const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);

function nextQuestion() {
  const I = S.inspection;
  const q = QUESTIONS[I.questions.shift()];
  const wrong = shuffle([-2, -1, 1, 2, 3].filter((o) => q.parts || q.truth() + o >= 0)).slice(0, 2);
  I.question = { ...q, options: shuffle(q.parts ? [q.truth(), ...shuffle(openParts().filter((t) => t !== q.truth())).slice(0, 3)] : [0, ...wrong]) };
  I.stage = 'ask';
  I.t = ASK;
  // Chi aveva un menu aperto al banco non deve rispondere per sbaglio.
  closeCounter();
}

// Voci del banco mentre il maresciallo aspetta una risposta.
export function answerItems() {
  const q = S.inspection.question;
  // Se nel frattempo si consegna un'altra auto, la risposta giusta cambia e deve esserci.
  if (q.parts && !q.options.includes(q.truth())) q.options[0] = q.truth();
  return q.options.map((o) => ({
    label: q.parts ? PARTS[o].name : String(q.truth() + o),
    action: () => { if (S.inspection && S.inspection.question === q) answer(q.parts ? o === q.truth() : o === 0); },
  }));
}

function answer(ok) {
  const I = S.inspection, q = I.question;
  const truth = q.parts ? PARTS[q.truth()].name : q.truth();
  toast(ok ? 'Il maresciallo annuisce. Risposta giusta.' : `Risposta sbagliata: era ${truth}.`);
  note(ok, ok ? `«${q.text}» Risposta esatta e senza sudare.` : `«${q.text}» Risposta sbagliata: era ${truth}.`);
  if (I.questions.length) nextQuestion();
  else finish();
}

function finish() {
  const I = S.inspection;
  S.inspections++;
  const paid = Math.min(S.money, I.mistakes * FINE);
  S.money -= paid;
  const before = S.suspicion;
  suspect(PER_MISTAKE * I.mistakes - RELIEF, I.mistakes ? `controllo con ${I.mistakes} ${I.mistakes === 1 ? 'problema' : 'problemi'}` : 'controllo superato');
  const change = Math.round(S.suspicion - before);
  closeCounter();
  for (const p of G.players) if (p.game && !p.game.work && !p.game.mount) p.game = null;

  I.stage = 'leave';
  const { x, z } = I.car.obj.position;
  for (const n of I.officers) sendTo(n, [{ x, z: z - 1.5 }], () => true);
  showPaper(`Verbale di controllo n. ${S.inspections}`, [
    ...I.notes.map((x) => `${x.ok ? '✔' : '✘'} ${x.text}`),
    `Multa: ${paid} €`,
    `Sospetto sul negozio: ${change > 0 ? '+' : ''}${change}%`,
  ], I.mistakes ? 'il titolare dichiara di non aver mai visto quella roba. Ci era seduto sopra.' : 'tutto in regola. Il gatto ha seguito il controllo con aria colpevole.', 'Firma il verbale');
}

export function updateInspection(dt) {
  const I = S.inspection;
  if (!I) {
    if (S.open && S.suspicion >= SPY_AT && S.suspicion < INSPECTION_AT && !S.today.spy && !S.visit && !S.fire && S.t > 120 && S.t < DAY_LEN - 150) sendSpy();
    if (S.open && S.suspicion >= INSPECTION_AT && S.inspectedDay !== S.day && !S.visit && !S.fire && S.t > 20 && S.t < DAY_LEN - 90) begin();
    return;
  }
  I.t -= dt;
  const next = () => (I.stops.length ? goTo(I, I.stops.shift()) : nextQuestion());
  switch (I.stage) {
    case 'warn':
      // Scendono quando l'auto è parcheggiata. Se resta bloccata nel traffico, dopo un po' scendono lo stesso.
      if (I.t <= 0 && (I.car.idle || I.t < -30)) {
        I.officers = [makeOfficerNPC(0), makeOfficerNPC(1)];
        M.seat(I.car.obj, false);
        toast('I carabinieri sono scesi dall’auto. Al banco potete offrire un caffè.');
        next();
      }
      break;
    case 'walk':
      if (I.officers[0].idle) {
        I.stage = I.stop === 'coffee' ? 'coffee' : 'look';
        I.t = I.stop === 'coffee' ? COFFEE : LOOK;
      }
      break;
    case 'look':
      if (I.t <= 0) {
        CHECKS[I.stop]();
        next();
      }
      break;
    case 'coffee':
      if (I.t <= 0) next();
      break;
    case 'ask':
      if (I.t <= 0) answer(false);
      break;
    case 'leave':
      if (!I.officers.some((n) => G.npcs.includes(n))) {
        carAway(I.car);
        S.inspection = null;
      }
      break;
  }
}

// Il caffè: se riesce, interrompono il giro e vengono al banco. Un tentativo a controllo.
export function offerCoffee(p) {
  const I = S.inspection;
  I.coffee = true;
  startGame(p, 'Un caffè per il maresciallo', (hits) => {
    if (S.inspection !== I || !['walk', 'look'].includes(I.stage)) return;
    if (hits >= 2) {
      toast(`Caffè perfetto: avete ${COFFEE} secondi in più.`);
      I.stops.unshift(I.stop);
      goTo(I, 'coffee');
    } else {
      suspect(2, 'caffè bruciato al maresciallo');
      toast('Il caffè era bruciato. Sospetto +2%.');
    }
  });
}
