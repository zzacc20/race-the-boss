// Mouse: visuale del giocatore 1, menu e lettera cliccabili.
// Camminando il mouse è catturato dal gioco; con un menu o la lettera aperti torna il puntatore.
import { G, clamp } from './state.js';
import { chooseItem, closeMenu, renderMenu } from './economy.js';
import { closeModal } from './race.js';

const SPEED = 0.0024;      // radianti per pixel
export const MAX_PITCH = 1.2;
const canvas = document.getElementById('c');
const hint = document.getElementById('mousehint');
let relock = false;        // ricatturare il mouse quando si chiude il menu

const locked = () => document.pointerLockElement === canvas;
const needsPointer = () => !!(G.modal || (G.players[0] && G.players[0].menu));

export function lockMouse() {
  if (locked() || !canvas.requestPointerLock) return;
  // Il browser può rifiutare (per esempio subito dopo Esc): resta l'avviso e basta un clic.
  const r = canvas.requestPointerLock();
  if (r && r.catch) r.catch(() => {});
}

// Ogni frame: libera o ricattura il puntatore secondo cosa c'è sullo schermo.
export function syncMouse() {
  const free = needsPointer();
  if (free) {
    if (locked()) {
      relock = true;
      document.exitPointerLock();
    }
  } else if (relock && !locked()) {
    relock = false;
    lockMouse();
  }
  hint.hidden = free || locked() || G.players[0].driving || G.players[0].usingPad;
}

// Eventi di un menu. Si ascolta il contenitore perché le voci vengono ridisegnate.
export function bindMenuMouse(p) {
  const itemAt = (e) => {
    const el = e.target.closest('.mi');
    return el && p.menu ? Number(el.dataset.i) : -1;
  };
  p.menuEl.addEventListener('mousemove', (e) => {
    // Senza movimento vero non si tocca la scelta fatta da tastiera.
    if (!e.movementX && !e.movementY) return;
    const i = itemAt(e);
    if (i >= 0 && i !== p.menu.sel) {
      p.menu.sel = i;
      renderMenu(p);
    }
  });
  p.menuEl.addEventListener('mousedown', (e) => {
    const i = itemAt(e);
    if (e.button !== 0 || i < 0 || G.modal) return;
    p.menu.sel = i;
    chooseItem(p);
  });
}

canvas.addEventListener('click', () => {
  if (G.players.length && !needsPointer()) lockMouse();
});

addEventListener('mousemove', (e) => {
  const p = G.players[0];
  // Dove la cattura non è permessa ci si guarda intorno trascinando col tasto sinistro.
  const dragging = e.buttons === 1 && e.target === canvas;
  if (!p || !(locked() || dragging) || p.driving || p.game || needsPointer()) return;
  // Alcuni browser ogni tanto mandano salti enormi: si ignorano.
  if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
  p.usingPad = false;
  p.heading -= e.movementX * SPEED;
  p.pitch = clamp(p.pitch - e.movementY * SPEED, -MAX_PITCH, MAX_PITCH);
});

// Tasto sinistro tenuto premuto: per il giocatore 1 vale come il tasto per interagire (estintore).
let held = false;
export const mouseHeld = () => held;
addEventListener('mousedown', (e) => { if (e.button === 0) held = true; });
addEventListener('mouseup', () => { held = false; });
addEventListener('blur', () => { held = false; });

// Nel minigioco un clic vale come il tasto.
addEventListener('mousedown', (e) => {
  const p = G.players[0];
  if (e.button === 0 && p && p.game) p.game.click = true;
});

document.getElementById('modal').addEventListener('click', (e) => {
  if (G.modal && e.target.closest('.btn')) closeModal();
});

// Con un menu aperto il mouse è libero, quindi Esc arriva al gioco e torna indietro di un menu.
addEventListener('keydown', (e) => {
  if (e.code !== 'Escape' || !G.players[0]) return;
  G.players[0].game = null;
  closeMenu(G.players[0]);
});
