// La giornata: sveglia alle 8:30, apertura fino alle 12:30, pausa per pulire, riapertura dalle 14:30 alle 19:30, sera fino alle 2.
// L'orologio aspetta i giocatori al mattino e a fine pausa: scorre ad aprire il negozio. Lo sporco lo lasciano i clienti.
import * as M from './models.js';
import { S, G, DAY_LEN, toast } from './state.js';
import { isFree } from './nav.js';
import { brushSound, doneSound } from './audio.js';

export const HOUR = 80;                 // secondi veri in un'ora di gioco
export const NOON = 4 * HOUR;           // S.t conta solo il tempo di apertura: qui finisce il mattino
export const BREAK = 2 * HOUR;          // pausa
export const NIGHT = 6.5 * HOUR;        // dalle 19:30 alle 2

export const shiftEnd = () => (S.shift === 'morning' ? NOON : DAY_LEN);
export function hour() {
  if (S.phase === 'night') return (19.5 + Math.min(NIGHT, S.nightT) / HOUR) % 24;
  if (S.shift === 'break') return 12.5 + S.breakT / HOUR;
  return S.shift === 'morning' ? 8.5 + S.t / HOUR : 14.5 + (S.t - NOON) / HOUR;
}
export const hhmm = (h = hour()) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60 + 1e-6)).padStart(2, '0')}`;

// ---------- stagioni ----------
// Una settimana di gioco l'una. Cambiano gli alberi, il prato e le gomme richieste.
const SEASONS = ['primavera', 'estate', 'autunno', 'inverno'];
export const season = (day = S.day) => SEASONS[Math.floor((day - 1) / 7) % 4];
export const cold = () => ['autunno', 'inverno'].includes(season());

// ---------- pulizie ----------
const DIRT_MAX = 10, SCRUB = 1.5;        // macchie al massimo, e secondi per toglierne una
const FEWER = 0.07;                      // clienti in meno per ogni macchia
export const dirtFactor = () => 1 - FEWER * S.dirt.length;

function drop(x, z, kind) {
  const d = { x, z, kind, left: 1, obj: M.makeDirt(kind) };
  d.obj.position.set(x, 0.012, z);
  d.obj.rotation.y = (x * 7 + z * 3) % 6.28;
  G.garage.add(d.obj);
  S.dirt.push(d);
}
// A fine turno: più gente è passata, più c'è da pulire.
export function makeMess(sales) {
  const back = S.built.includes('sala') ? -9 : -4, n = Math.min(DIRT_MAX - S.dirt.length, 3 + Math.floor(sales / 6));
  for (let k = 0, i = 0; i < n && k < 200; k++) {
    const x = -8 + Math.random() * 16, z = back + Math.random() * (2.3 - back);
    if (!isFree(x, z) || S.dirt.some((d) => Math.hypot(d.x - x, d.z - z) < 1.6)) continue;
    drop(x, z, i++ % 3);
  }
}
export const loadDirt = (list) => list.forEach(([x, z, kind]) => drop(x, z, kind));
export const nearDirt = (p) => S.dirt.find((d) => Math.hypot(d.x - p.mesh.position.x, d.z - p.mesh.position.z) < 1.35) || null;
let brush = 0;
// Chiamata finché il giocatore tiene premuto sopra una macchia.
export function scrub(d, dt) {
  d.left -= dt / SCRUB;
  d.obj.scale.setScalar(Math.max(0.1, d.left));
  brush -= dt;
  if (brush <= 0) { brush = 0.35; brushSound(); }
  if (d.left > 0) return;
  d.obj.removeFromParent();
  S.dirt = S.dirt.filter((x) => x !== d);
  doneSound();
  if (!S.dirt.length) toast('Negozio pulito: la gente entra volentieri.');
}
