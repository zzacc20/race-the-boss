// Gamepad (Xbox, PlayStation e compatibili), accanto a tastiera e mouse.
// Un pad entra in gioco alla prima pressione di un tasto. Va prima ai giocatori 3 e 4, che non hanno
// tasti sulla tastiera, poi al 2 e per ultimo all'1, che ha già mouse e WASD.
import { G, toast } from './state.js';

const DEAD = 0.18;                                        // zona morta delle levette
// Il tasto 3 fa da clacson in gara e da tablet a piedi.
const BUTTONS = { interact: 0, cancel: 1, trick: 2, horn: 3, tablet: 3, prev: 4, next: 5 };
const NAMES = {
  xbox: { interact: 'A', cancel: 'B', tablet: 'Y', pages: 'LB/RB' },
  ps: { interact: '✕', cancel: '○', tablet: '△', pages: 'L1/R1' },
};
const KEYS = [
  { interact: 'E', cancel: 'Esc', tablet: 'Q', pages: '1-5' },
  { interact: 'Invio', cancel: 'Backspace', tablet: '-', pages: '' },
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

const isPlayStation = (gp) => /054c|sony|dualshock|dualsense|playstation/i.test(gp.id);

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
      p.menu = p.game = null;
      toast(`Pad del ${p.name.toLowerCase()} scollegato.`);
    }
  }

  for (const k of PAD_ORDER) {
    const p = G.players[k];
    if (!p || p.pad) continue;
    const i = joined.find((j) => !G.players.some((q) => q.pad && q.pad.index === j));
    if (i === undefined) break;
    const gp = list.find((g) => g.index === i);
    // 'fresh': la pressione usata per entrare non deve anche aprire un menu.
    p.pad = { index: i, names: isPlayStation(gp) ? NAMES.ps : NAMES.xbox, held: {}, pressed: {}, value: {}, move: null, look: null, wait: 0, fresh: true };
    p.usingPad = true;
    toast(`Pad collegato al ${p.name.toLowerCase()}.`);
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
  } else if (dir) {
    pad.wait -= dt;
    if (pad.wait <= 0) {
      pad.pressed[dir] = true;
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
  return p.usingPad && p.pad ? p.pad.names[action] : KEYS[Math.min(p.index, 1)][action];
}

// Riga sullo stato dei pad nella schermata iniziale.
export function padStatus() {
  const n = joined.length;
  const need = 'In 3 ne serve almeno 1, in 4 almeno 2.';
  return n ? `Pad attivi: ${n}. ${need}` : `Pad: collegalo e premi un tasto per attivarlo. ${need}`;
}
