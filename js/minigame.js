// Minigioco di tempismo, uno per giocatore: fermare la lancetta nel verde per tre volte.
// Serve a riciclare (battere gli scontrini) e a distrarre i carabinieri (fare il caffè).
import { buttonName, padPressed } from './pad.js';

const ROUNDS = 3;
const SPEED = [0.8, 1.05, 1.3];   // passate della barra al secondo, sempre più veloci
const ZONE = 0.2;                 // larghezza del verde
const ROUND_TIME = 6;             // senza premere, il colpo è perso
const DELAY = 0.3;                // la pressione che apre il minigioco non conta come colpo

const newZone = () => 0.1 + Math.random() * (0.8 - ZONE);

// onEnd riceve i colpi riusciti, da 0 a 3. Se il giocatore annulla non viene chiamata.
export function startGame(p, title, onEnd) {
  p.menu = null;
  p.game = { title, onEnd, hits: [], pos: 0, dir: 1, zone: newZone(), t: 0, age: 0, click: false };
}

export function gameStep(p, dt, wasPressed) {
  const g = p.game;
  if (padPressed(p, 'cancel')) {
    p.game = null;
    return;
  }
  g.age += dt;
  g.t += dt;
  g.pos += g.dir * SPEED[g.hits.length] * dt;
  if (g.pos > 1) { g.pos = 1; g.dir = -1; }
  if (g.pos < 0) { g.pos = 0; g.dir = 1; }

  const press = g.age > DELAY && (g.click || wasPressed(p, 'interact'));
  g.click = false;
  if (!press && g.t < ROUND_TIME) return;

  g.hits.push(press && g.pos >= g.zone && g.pos <= g.zone + ZONE);
  g.t = 0;
  g.zone = newZone();
  if (g.hits.length === ROUNDS) {
    p.game = null;
    g.onEnd(g.hits.filter(Boolean).length);
  }
}

export function drawGame(p) {
  const g = p.game, el = p.gameEl;
  el.hidden = !g;
  if (!g) return;
  el.querySelector('.gt').textContent = g.title;
  el.querySelector('.zone').style.left = `${g.zone * 100}%`;
  el.querySelector('.zone').style.width = `${ZONE * 100}%`;
  el.querySelector('.cur').style.left = `${g.pos * 100}%`;
  el.querySelector('.dots').textContent = Array.from({ length: ROUNDS }, (_, i) => (i < g.hits.length ? (g.hits[i] ? '✔' : '✘') : '·')).join('  ');
  const click = p.index === 0 && !p.usingPad ? ' o clic' : '';
  el.querySelector('.gh').textContent = `[${buttonName(p, 'interact')}]${click} quando la lancetta è nel verde`;
}
