// Fanta, il gatto: gira per tutto il locale, cortile compreso, con collisioni vere.
// Quando ha fame va alla ciotola. In gara sta nell'auto (lo gestisce race.js).
import { LAYOUT } from './world.js';
import { G, S, resolve } from './state.js';
import { findPath, isFree } from './nav.js';

// Dove gli piace stare: officina (due volte), negozio, passaggio, cortile, magazzino.
const PLACES = [[-11, 0, -10, 10], [-11, 0, -10, 10], [7, 19, -10, 0.5], [2, 5, -10, 4], [3, 34, 4, 12.5], [-10, 20, -16.5, -12]];

function pickTarget() {
  if (S.hunger > 55 && Math.random() < 0.7) return { x: LAYOUT.bowl.x + 0.9, z: LAYOUT.bowl.z };
  for (let k = 0; k < 40; k++) {
    const [x0, x1, z0, z1] = PLACES[Math.floor(Math.random() * PLACES.length)];
    const x = x0 + Math.random() * (x1 - x0), z = z0 + Math.random() * (z1 - z0);
    if (isFree(x, z)) return { x, z };
  }
  return null;
}

function setSitting(cat, sit) {
  cat.scale.y = sit ? 0.82 : 1;
}

export function resetFanta() {
  const f = G.fanta;
  f.path = null;
  f.wait = 2;
  f.stuckT = 0;
  if (G.cat) G.cat.scale.set(1, 1, 1);
}

// Chiamata ogni frame. Non fa nulla se Fanta è in auto.
export function updateFanta(dt) {
  const cat = G.cat;
  if (!cat || cat.parent !== G.garage) return;
  const f = G.fanta;
  const pos = cat.position;

  if (f.wait > 0) {
    f.wait -= dt;
    setSitting(cat, true);
    return;
  }
  if (!f.path) {
    const to = pickTarget();
    if (!to) { f.wait = 3; return; }
    f.path = findPath(pos, to);
    f.i = 0;
    f.stuckT = 0;
    f.lastX = pos.x;
    f.lastZ = pos.z;
  }

  const at = f.path[f.i];
  const dx = at.x - pos.x, dz = at.z - pos.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.25) {
    if (++f.i < f.path.length) return;
    f.path = null;
    f.wait = 2 + Math.random() * 5;
    setSitting(cat, true);
    return;
  }

  setSitting(cat, false);
  const st = Math.min(d, 1.3 * dt);
  pos.x += (dx / d) * st;
  pos.z += (dz / d) * st;
  resolve(pos, 0.3, f);
  cat.rotation.y = Math.atan2(-dx, -dz);

  // Bloccato contro un mobile o un muro: dopo 2 secondi cambia meta.
  f.stuckT += dt;
  if (f.stuckT > 2) {
    const moved = Math.hypot(pos.x - f.lastX, pos.z - f.lastZ);
    f.stuckT = 0;
    f.lastX = pos.x;
    f.lastZ = pos.z;
    if (moved < 0.3) f.path = null;
  }
}
