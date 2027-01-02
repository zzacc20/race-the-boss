// Fanta, il gatto: gira per tutto il locale, cortile compreso, con collisioni vere.
// Quando ha fame va alla ciotola. In gara sta nell'auto (lo gestisce race.js).
import { LAYOUT } from './world.js';
import { G, S, resolve, toast, fanta, pick } from './state.js';
import { say } from './social.js';
import { findPath, isFree } from './nav.js';
import { animate } from './people.js';

// Con la fame miagola e va dietro a un giocatore, finché uno arriva alla ciotola e la trova vuota.
const HUNGRY = 60, MEOW = [5, 9];   // fame da cui comincia, e secondi tra un miagolio e l'altro
const begging = () => S.hunger > HUNGRY && !S.told;
const CRY = ['Miao!', 'Miaooo…', 'Miao miao!', 'MIAO.'];
let meow = 3;
function beg(dt, pos) {
  const near = G.players.filter((p) => !p.driving && !p.asleep).map((p) => ({ p, d: Math.hypot(p.mesh.position.x - pos.x, p.mesh.position.z - pos.z) })).sort((a, b) => a.d - b.d)[0];
  meow -= dt;
  if (meow <= 0) {
    meow = MEOW[0] + Math.random() * (MEOW[1] - MEOW[0]);
    say(G.fanta, pick(CRY), -1);
    fanta('*miao!* (ho fame: guarda la ciotola)');
  }
  const seen = G.players.find((p) => !p.driving && Math.hypot(p.mesh.position.x - LAYOUT.bowl.x, p.mesh.position.z - LAYOUT.bowl.z) < 1.7);
  if (seen) {
    S.told = true;
    toast(S.inv['pappa:1'] > 0 ? 'La ciotola è vuota: riempila con la pappa.' : 'La ciotola è vuota. Ordina la pappa dal tablet, pagina Lavori.', null, 8);
    return LAYOUT.bowl;
  }
  return near ? near.p.mesh.position : null;
}

function pickTarget() {
  if (S.hunger > 55 && Math.random() < 0.7) return { x: LAYOUT.bowl.x + 0.2, z: LAYOUT.bowl.z - 0.9 };
  for (let k = 0; k < 40; k++) {
    const [x0, x1, z0, z1] = LAYOUT.roam[Math.floor(Math.random() * LAYOUT.roam.length)];
    const x = x0 + Math.random() * (x1 - x0), z = z0 + Math.random() * (z1 - z0);
    if (isFree(x, z)) return { x, z };
  }
  return null;
}

const setSitting = (cat, sit) => { cat.userData.sit = sit; };

export function resetFanta() {
  const f = G.fanta;
  f.path = null;
  f.wait = 2;
  f.stuckT = 0;
  if (G.cat) G.cat.userData.sit = false;
}

// Chiamata ogni frame. Non fa nulla se Fanta è in auto.
export function updateFanta(dt) {
  const cat = G.cat;
  if (!cat || cat.parent !== G.garage) return;
  roam(dt, cat);
  animate(cat, dt);
}
function roam(dt, cat) {
  const f = G.fanta;
  const pos = cat.position;
  f.obj = cat;   // per le nuvolette (social.js)
  if (f.bubble && (f.sayT -= dt) <= 0) { f.bubble.removeFromParent(); f.bubble = null; }
  if (begging()) {
    const to = beg(dt, pos), d = to ? Math.hypot(to.x - pos.x, to.z - pos.z) : 0;
    // Si ferma a un passo e guarda in su; se ci si allontana, riparte.
    if (to && d < 1.5) { f.path = null; f.wait = 0.4; cat.rotation.y = Math.atan2(pos.x - to.x, pos.z - to.z); } else if (to) {
      f.wait = 0;
      f.chase = (f.chase || 0) - dt;
      if (!f.path || f.chase <= 0) { f.chase = 1; f.path = findPath(pos, to); f.i = Math.min(1, f.path.length - 1); f.stuckT = 0; f.lastX = pos.x; f.lastZ = pos.z; }
    }
  }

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
  const st = Math.min(d, (begging() ? 3.4 : 1.3) * dt);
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
