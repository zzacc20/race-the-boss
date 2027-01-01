// Carabinieri: quando il sospetto sale troppo arriva un controllo (al massimo uno al giorno).
// Avviso -> guardano auto, pezzi e cassa -> due domande sulla giornata vera -> verbale.
import * as M from './models.js';
import { LAYOUT } from './world.js';
import { siren } from './audio.js';
import { openParts } from './progress.js';
import { S, G, DAY_LEN, PARTS, CUSTOM, CUSTOM_LABEL, INSPECTION_AT, pick, clamp, toast, fanta } from './state.js';
import { refreshMain, showPaper } from './race.js';
import { startGame } from './minigame.js';

const WARN = 45;          // secondi per nascondere tutto prima che entrino
const LOOK = 4;           // quanto guardano ogni cosa
const COFFEE = 15;        // tempo guadagnato con il caffè
const ASK = 35;           // tempo per rispondere a una domanda: basta per correre a leggere lo schermetto
const FINE = 60;          // multa per ogni cosa che non va
const RELIEF = 25;        // sospetto tolto da un controllo pulito...
const PER_MISTAKE = 10;   // ...meno questo per ogni cosa che non va

// Dove si fermano i due carabinieri e dove guardano.
const COUNTER = { at: [{ x: 8.3, z: 4.7 }, { x: 9.2, z: 5.4 }], face: 0 };
const STOPS = {
  car: { label: 'l’auto da corsa', at: [{ x: -7.5, z: 0.7 }, { x: -6.2, z: 1.1 }], face: 0 },
  parts: { label: 'i ricambi', at: [{ x: -8.7, z: 0.5 }, { x: -7.9, z: 1.7 }], face: Math.PI / 2 },
  cash: { label: 'la cassa', ...COUNTER },
  coffee: COUNTER,
};

// ---------- prove in vista ----------
// Se l’auto ce l’ha il boss, in officina non c’è niente da vedere.
const customParts = () => (S.boss.hostage ? [] : CUSTOM.filter((t) => S.main[t] > 0));
const looseParts = () => Object.keys(S.inv).filter((k) => S.inv[k] > 0 && CUSTOM.includes(k.split(':')[0]));

function exposed() {
  const out = [];
  if (customParts().length && !S.covered) out.push('auto');
  const n = looseParts().reduce((sum, k) => sum + S.inv[k], 0);
  if (n) out.push(n === 1 ? '1 pezzo' : `${n} pezzi`);
  if (S.dirty > 0) out.push(`${S.dirty} € sporchi`);
  return out;
}

// ---------- stato, per gli altri moduli ----------
// Da quando scatta l'avviso il cugino non c'è.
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
    case 'warn': return `Carabinieri tra ${sec} s!${todo}`;
    case 'walk': return I.stop === 'coffee' ? 'Il maresciallo viene a prendere il caffè.' : `Controllo: vanno a vedere ${STOPS[I.stop].label}.${todo}`;
    case 'look': return `Controllo: guardano ${STOPS[I.stop].label}…`;
    case 'coffee': return `Pausa caffè: ancora ${sec} s.${todo}`;
    case 'ask': return `«${I.question.text}» Rispondete al banco: ${sec} s`;
  }
  return '';
}

// ---------- movimento ----------
// Da una sezione all'altra si passa dall'apertura nel muro, girando attorno al banco.
function route(from, to) {
  const shop = LAYOUT.divider.x;
  const gate = [{ x: 3.5, z: 5 }, { x: 2.6, z: 0.5 }, { x: -0.6, z: 0.5 }];
  const path = [];
  if (from.z > 10) path.push({ x: LAYOUT.spawn.walkinX, z: 7 });
  if (from.x > shop && to.x < shop) path.push(...gate);
  if (from.x < shop && to.x > shop) path.push(...gate.reverse());
  path.push({ ...to });
  return path;
}

function goTo(I, stop) {
  I.stop = stop;
  I.stage = 'walk';
  I.officers.forEach((n, i) => {
    n.path = route(n.obj.position, STOPS[stop].at[i]);
    n.i = 0;
    n.stage = 'go';
    n.there = false;
  });
}

function makeOfficerNPC(i) {
  const obj = M.makeOfficer();
  const { walkinX, frontZ } = LAYOUT.spawn;
  obj.position.set(walkinX + i * 0.8, 0, frontZ);
  G.garage.add(obj);
  const n = {
    obj, isPerson: true, officer: true, there: false, phase: i,
    path: [], i: 0, speed: 2.2, stage: 'go', timer: 0, waitTime: Infinity,
    leavePath: [{ x: walkinX, z: 7 }, { x: walkinX, z: frontZ }],
  };
  n.onArrive = () => {
    n.there = true;
    obj.rotation.y = STOPS[S.inspection.stop].face;
    M.setWalkPose(obj, 0, 0);
    return false;
  };
  G.npcs.push(n);
  return n;
}

// ---------- svolgimento ----------
function begin() {
  S.inspectedDay = S.day;
  S.inspection = {
    stage: 'warn', t: WARN, stop: null, stops: ['car', 'parts', 'cash'],
    officers: [], coffee: false, notes: [], mistakes: 0, question: null,
    questions: ['cars', pick(S.today.lastPart ? ['sales', 'part'] : ['sales'])],
  };
  G.cousin.visible = false;
  siren();
  fanta('*miao!!* Carabinieri!');
  toast('Il cugino se l’è svignata. Auto: telo. Pezzi: botola. Soldi sporchi: cassaforte.');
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
    const t = pick(parts);
    S.main[t] = 0;
    refreshMain();
    toast(`I carabinieri hanno sequestrato: ${CUSTOM_LABEL[t]}.`);
    note(false, `Auto da corsa: in bella vista. Sequestrato: ${CUSTOM_LABEL[t]}.`);
  },
  parts() {
    const keys = looseParts();
    if (!keys.length) return note(true, 'Ricambi: tutti con lo scontrino. Perfino le viti.');
    const names = keys.map((k) => CUSTOM_LABEL[k.split(':')[0]]);
    for (const k of keys) S.inv[k] = 0;
    toast(`I carabinieri hanno sequestrato i pezzi: ${names.join(', ')}.`);
    note(false, `Ricambi senza fattura, tutti sequestrati: ${names.join(', ')}.`);
  },
  cash() {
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
  for (const p of G.players) p.menu = null;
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
  S.suspicion = clamp(before - RELIEF + PER_MISTAKE * I.mistakes, 0, 100);
  const change = Math.round(S.suspicion - before);
  for (const p of G.players) { p.menu = null; p.game = null; }

  I.stage = 'leave';
  for (const n of I.officers) {
    n.path = n.leavePath;
    n.i = 0;
    n.stage = 'leave';
  }
  showPaper(`Verbale di controllo n. ${S.inspections}`, [
    ...I.notes.map((x) => `${x.ok ? '✔' : '✘'} ${x.text}`),
    `Multa: ${paid} €`,
    `Sospetto sul negozio: ${change > 0 ? '+' : ''}${change}%`,
  ], I.mistakes ? 'il titolare dichiara di non aver mai visto quella roba. Ci era seduto sopra.' : 'tutto in regola. Il gatto ha seguito il controllo con aria colpevole.', 'Firma il verbale');
}

export function updateInspection(dt) {
  const I = S.inspection;
  if (!I) {
    if (S.suspicion >= INSPECTION_AT && S.inspectedDay !== S.day && !S.visit && !S.fire && S.t > 20 && S.t < DAY_LEN - 90) begin();
    return;
  }
  I.t -= dt;
  const next = () => (I.stops.length ? goTo(I, I.stops.shift()) : nextQuestion());
  switch (I.stage) {
    case 'warn':
      if (I.t <= 0) {
        I.officers = [makeOfficerNPC(0), makeOfficerNPC(1)];
        toast('I carabinieri sono entrati dal negozio. Al banco potete offrire un caffè.');
        next();
      }
      break;
    case 'walk':
      if (I.officers[0].there) {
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
        S.inspection = null;
        G.cousin.visible = true;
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
      S.suspicion = clamp(S.suspicion + 2, 0, 100);
      toast('Il caffè era bruciato. Sospetto +2%.');
    }
  });
}
