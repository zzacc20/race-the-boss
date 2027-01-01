// Fanta, il gatto: gira nell'edificio (officina e negozio) con collisioni vere.
// Quando ha fame va alla ciotola. In gara sta nell'auto (lo gestisce race.js).
import { LAYOUT, OBST } from './world.js';
import { G, S, resolve, clamp } from './state.js';

const B = LAYOUT.bounds;

function insideObstacle(x, z, margin) {
  for (const b of OBST) {
    if (x > b.x0 - margin && x < b.x1 + margin && z > b.z0 - margin && z < b.z1 + margin) return true;
  }
  return false;
}

function pickTarget() {
  if (S.hunger > 55 && Math.random() < 0.7) {
    return { x: LAYOUT.bowl.x + 0.6, z: LAYOUT.bowl.z };
  }
  for (let k = 0; k < 40; k++) {
    const x = B.minX + 1 + Math.random() * (B.maxX - B.minX - 2);
    const z = B.minZ + 1 + Math.random() * (B.maxZ - B.minZ - 2);
    if (!insideObstacle(x, z, 0.6)) return { x, z };
  }
  return null;
}

function setSitting(cat, sit) {
  cat.scale.y = sit ? 0.82 : 1;
}

export function resetFanta() {
  const f = G.fanta;
  f.target = null;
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
  if (!f.target) {
    f.target = pickTarget();
    if (!f.target) { f.wait = 3; return; }
    f.stuckT = 0;
    f.lastX = pos.x;
    f.lastZ = pos.z;
  }

  const dx = f.target.x - pos.x, dz = f.target.z - pos.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.25) {
    f.target = null;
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
    if (moved < 0.3) f.target = null;
  }
  pos.x = clamp(pos.x, B.minX, B.maxX);
  pos.z = clamp(pos.z, B.minZ, B.maxZ);
}
