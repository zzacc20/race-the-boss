// Gamepad (Xbox, PlayStation e compatibili), accanto a tastiera e mouse.
// Un pad entra in gioco alla prima pressione di un tasto. Va prima ai giocatori 3 e 4, che non hanno
// tasti sulla tastiera, poi al 2 e per ultimo all'1, che ha già mouse e WASD.
import { G, toast } from './state.js';
import { stopMount } from './mount.js';

const DEAD = 0.18;                                        // zona morta delle levette
// Il tasto 3 fa da clacson in gara e da tablet a piedi. Il 10 è la levetta sinistra premuta: si corre.
const BUTTONS = { interact: 0, cancel: 1, trick: 2, horn: 3, tablet: 3, prev: 4, next: 5, push: 5, run: 10 };
// Con qualunque pad i testi usano i nomi dei tasti Xbox.
const NAMES = { interact: 'A', cancel: 'B', tablet: 'Y', horn: 'Y', run: 'L3', pages: 'LB/RB', trick: 'X', push: 'RB', up: '↑', down: '↓', left: '←', right: '→' };
export const PAD_RACE = 'RT gas · LT freno · X trucco · Y clacson';
const KEYS = [
  { interact: 'E', cancel: 'Esc', tablet: 'Q', horn: 'F', run: 'R', pages: '1-6', trick: 'Spazio', push: 'F', up: 'W', down: 'S', left: 'A', right: 'D' },
  { interact: 'Invio', cancel: 'Backspace', tablet: '-', horn: ',', run: 'M', pages: '', trick: '.', push: ',', up: '↑', down: '↓', left: '←', right: '→' },
];
const DIRS = ['up', 'down', 'left', 'right'];
const REPEAT_FIRST = 0.35, REPEAT_NEXT = 0.1;             // scorrimento dei menu tenendo premuto

const PAD_ORDER = [2, 3, 1, 0];                           // indici dei giocatori

// I giocatori 3 e 4 possono giocare solo con il pad.
export const needsPad = (p) => p.index >= 2 && !p.pad;

const joined = [];   // indici dei pad attivati, in ordine di pressione

function readPads() {
  try {
    return [...navigator.getGamepads()].filter((g) => g && g.connected);
  } catch (e) {
    return []; // browser senza gamepad o pagina che li vieta
  }
}

// Levetta con zona morta: 0 al centro, fino a 1 a fondo corsa.
function stick(gp, ix, iy) {
  const x = gp.axes[ix] || 0, y = gp.axes[iy] || 0;
  const len = Math.hypot(x, y);
  if (len < DEAD) return { x: 0, y: 0 };
  const k = Math.min(1, (len - DEAD) / (1 - DEAD)) / len;
  return { x: x * k, y: y * k };
}

// Da chiamare a ogni frame, prima di aggiornare il gioco.
export function pollPads(dt) {
  const list = readPads();

  for (const gp of list) {
    if (!joined.includes(gp.index) && gp.buttons.some((b) => b.pressed)) joined.push(gp.index);
  }
  for (const i of [...joined]) {
    if (list.some((g) => g.index === i)) continue;
    joined.splice(joined.indexOf(i), 1);
    const p = G.players.find((q) => q.pad && q.pad.index === i);
    if (p) {
      p.pad = null;
      p.usingPad = false;
      stopMount(p);
      p.menu = p.game = null;
      toast(`Pad del ${p.name.toLowerCase()} scollegato.`);
    }
  }

  for (const k of PAD_ORDER) {
    const p = G.players[k];
    if (!p || p.pad) continue;
    const i = joined.find((j) => !G.players.some((q) => q.pad && q.pad.index === j));
    if (i === undefined) break;
    // 'fresh': la pressione usata per entrare non deve anche aprire un menu.
    p.pad = { index: i, held: {}, pressed: {}, value: {}, move: null, look: null, wait: 0, fresh: true };
    p.usingPad = true;
    toast(`Pad collegato al ${p.name.toLowerCase()}: A interagisci · B chiudi · Y tablet · levetta sinistra premuta: corri.`, p, 8);
  }

  for (const p of G.players) {
    if (p.pad) readPad(p, list.find((g) => g.index === p.pad.index), dt);
  }
}

function readPad(p, gp, dt) {
  const pad = p.pad;
  const btn = (i) => (gp.buttons[i] ? Math.max(gp.buttons[i].value, gp.buttons[i].pressed ? 1 : 0) : 0);
  pad.move = stick(gp, 0, 1);
  pad.look = stick(gp, 2, 3);

  // Guida: grilletti per gas e freno, levetta sinistra o croce per sterzare.
  pad.value = {
    up: btn(7),
    down: btn(6),
    left: Math.max(-pad.move.x, btn(14), 0),
    right: Math.max(pad.move.x, btn(15), 0),
    interact: btn(0),      // tenuto premuto: estintore
  };

  // Pressioni singole: tasti, più le direzioni per i menu (croce o levetta).
  const held = {
    up: btn(12) > 0.5 || pad.move.y < -0.6,
    down: btn(13) > 0.5 || pad.move.y > 0.6,
    left: btn(14) > 0.5 || pad.move.x < -0.6,
    right: btn(15) > 0.5 || pad.move.x > 0.6,
  };
  for (const [name, i] of Object.entries(BUTTONS)) held[name] = btn(i) > 0.5;
  pad.pressed = {};
  for (const name of Object.keys(held)) pad.pressed[name] = held[name] && !pad.held[name] && !pad.fresh;
  const dir = DIRS.find((d) => held[d]);
  if (DIRS.some((d) => pad.pressed[d])) {
    pad.wait = REPEAT_FIRST;
    pad.again = false;
  } else if (dir) {
    pad.wait -= dt;
    if (pad.wait <= 0) {
      pad.pressed[dir] = pad.again = true;   // ripetizione: nei minigiochi non conta
      pad.wait = REPEAT_NEXT;
    }
  }
  pad.held = held;
  pad.fresh = false;

  if (pad.move.x || pad.move.y || pad.look.x || pad.look.y || gp.buttons.some((b) => b.pressed)) p.usingPad = true;
}

const STILL = { x: 0, y: 0 };
export const padMove = (p) => (p.pad && p.pad.move) || STILL;
export const padLook = (p) => (p.pad && p.pad.look) || STILL;
export const padValue = (p, a) => (p.pad && p.pad.value[a]) || 0;
export const padPressed = (p, a) => !!(p.pad && p.pad.pressed[a]);

// Nome del tasto da mostrare: quello del dispositivo usato per ultimo.
export function buttonName(p, action) {
  return p.usingPad && p.pad ? NAMES[action] : KEYS[Math.min(p.index, 1)][action];
}

// Riga sullo stato dei pad nella schermata iniziale.
export function padStatus() {
  const n = joined.length;
  const need = 'In 3 ne serve almeno 1, in 4 almeno 2.';
  return n ? `Pad attivi: ${n}. In 2 giocatori il primo pad va al giocatore 2, il secondo all’1. ${need}` : `Pad: collegalo e premi un tasto per attivarlo. ${need}`;
}
