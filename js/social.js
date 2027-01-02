// Battute in nuvoletta, sberle e spinte: ripercussioni piccole, reazioni tante.
import * as M from './models.js';
import { S, G, resolve, pick, clamp, toast, suspect } from './state.js';
import { findPath } from './nav.js';
import { slapSound, pushSound } from './audio.js';

const SAY_TIME = 3.8;

// ---------- nuvolette ----------
// mood: 1 contento, -1 scocciato, 0 neutro (colore del bordo).
export function say(n, text, mood = 0) {
  if (!n || !n.obj || !text) return;
  hush(n);
  n.bubble = M.makeBubble(text, mood);
  n.bubble.position.y = 2.38;
  n.bubble.userData.size = n.bubble.scale.clone();
  fit(n);
  n.obj.add(n.bubble);
  n.sayT = SAY_TIME;
}
// Più piccola da vicino e più grande da lontano: si legge sempre e non esce dallo schermo.
function fit(n) {
  const d = Math.min(...G.players.filter((p) => !p.driving).map((p) => Math.hypot(p.mesh.position.x - n.obj.position.x, p.mesh.position.z - n.obj.position.z)), 12);
  n.bubble.scale.copy(n.bubble.userData.size).multiplyScalar(clamp(d * 0.24, 0.48, 1.7));
}
function hush(n) {
  if (!n.bubble) return;
  n.bubble.removeFromParent();
  n.bubble.material.map.dispose();
  n.bubble.material.dispose();
  n.bubble = null;
}

// Quanto i clienti vi vogliono bene: sposta un po' quanta gente viene.
export const like = (v) => { S.loyal = clamp(S.loyal + v, -10, 10); };

// ---------- chi c'è davanti ----------
export function personAhead(p) {
  let best = null, bd = 2.1;
  const fx = -Math.sin(p.heading), fz = -Math.cos(p.heading);
  for (const n of G.npcs) {
    if (!n.isPerson) continue;
    const dx = n.obj.position.x - p.mesh.position.x, dz = n.obj.position.z - p.mesh.position.z, d = Math.hypot(dx, dz);
    if (d < bd && (dx * fx + dz * fz) / (d || 1) > 0.6) { bd = d; best = n; }
  }
  return best;
}
function roleOf(n) {
  if (n.staff) return 'staff';
  if (S.cousin && S.cousin.npc === n) return 'cousin';
  if (n.spy || (S.inspection && S.inspection.officers.includes(n))) return 'officer';
  if (S.visit && S.visit.npcs.includes(n)) return 'boss';
  if (n.watcher) return 'goon';
  return 'client';
}

const SLAP = {
  client: ['Ahia! Ma siete pazzo?', 'Mia madre mena più forte.', 'Questa la pagate!', 'E che è, il servizio compreso?', 'Ohé! Gli occhiali!', 'Il resto lo volevo in monete.'],
  enough: ['Basta! Lo scrivo su internet!', 'Chiamo mio cugino, quello grosso!', 'Qui dentro non ci torno!'],
  staff: ['Lo dico al sindacato!', 'Questa è straordinaria, la voglio pagata.', 'Capo, ho capito, lavoro!'],
  cousin: ['Cugì! Ma siamo di famiglia!', 'Per questa ti alzo i prezzi. No, scherzo. Forse.'],
  officer: ['Oltraggio a pubblico ufficiale!', 'Questa finisce nel verbale.'],
  boss: ['Questa la metto sul conto.', 'Coraggioso. Stupido, ma coraggioso.'],
  goon: ['Hm.', 'Solletico.'],
};
const PUSH = {
  client: ['Permesso si dice!', 'Piano, che ho il colesterolo!', 'Ma che modi!', 'Scusi, eh! Anzi no.', 'Mi sposto, mi sposto…'],
  staff: ['Sto lavorando, eh!', 'Bastava chiedere.'],
  cousin: ['Cugì, calma.', 'Oh, la maglietta!'],
  officer: ['Favorisca i documenti. E le mani.', 'Si sposti lei.'],
  boss: ['Non ti conviene.', 'Il ragazzo è nervoso.'],
  goon: ['No.', 'Sono cemento.'],
};

// ---------- sberla ----------
export function slap(p) {
  const n = personAhead(p);
  if (!n || p.slapT > 0) return;
  p.slapT = 0.55;
  if (!p.hand) p.hand = M.makeHand();
  G.garage.add(p.hand);
  slapSound();
  const role = roleOf(n);
  n.hitT = 0.7;
  n.slaps = (n.slaps || 0) + 1;
  if (role === 'client') {
    const enough = n.slaps >= 3;
    say(n, pick(enough ? SLAP.enough : SLAP.client), -1);
    like(enough ? -0.6 : -0.2);
    if (n.onSlap) n.onSlap(enough);
    if (enough) n.slaps = 0;
    return;
  }
  say(n, pick(SLAP[role]), -1);
  if (role === 'officer') { suspect(3, 'sberla a un carabiniere'); toast('Sberla a un carabiniere: sospetto +3%.'); }
  if (role === 'boss' && S.visit.stage === 'talk' && !S.visit.slapped) { S.visit.slapped = true; S.visit.amount += 100; toast('Il boss aggiunge 100 € al conto.'); }
  if (role === 'boss' || role === 'goon') p.knock = { x: Math.sin(p.heading) * 5, z: Math.cos(p.heading) * 5, t: 0.35 };
}

// ---------- spinta ----------
export function push(p) {
  const n = personAhead(p);
  if (!n || p.slapT > 0) return;
  p.slapT = 0.45;
  pushSound();
  const role = roleOf(n), still = role === 'boss' || role === 'goon';
  say(n, pick(PUSH[role]), still ? 0 : -1);
  if (still) { p.knock = { x: Math.sin(p.heading) * 3, z: Math.cos(p.heading) * 3, t: 0.25 }; return; }
  n.pushed = { x: -Math.sin(p.heading) * 7, z: -Math.cos(p.heading) * 7, t: 0.3 };
  n.hitT = 0.35;
  if (role === 'client') like(-0.08);
  if (role === 'officer') suspect(1, 'spinta a un carabiniere');
}

// Dopo una spinta riprende la strada da dove si trova, o torna al suo posto.
function resume(n) {
  const last = n.path[n.path.length - 1];
  if (!n.idle && last) {
    n.path = findPath(n.obj.position, last);
    Object.assign(n.path[n.path.length - 1], { act: last.act });
    n.i = 0;
  } else if (n.queue) n.place = -1;   // in fila: la cassa lo rimanda al suo posto
}

// Ogni frame: nuvolette, chi traballa, chi viene spinto, la mano della sberla.
export function updateSocial(dt) {
  for (const n of G.npcs) {
    if (n.bubble) {
      fit(n);
      if ((n.sayT -= dt) <= 0) hush(n);
    }
    if (n.hitT > 0) {
      n.hitT = Math.max(0, n.hitT - dt);
      n.obj.rotation.z = Math.sin(n.hitT * 26) * n.hitT * 0.35;
    }
    if (n.pushed) {
      n.obj.position.x += n.pushed.x * dt;
      n.obj.position.z += n.pushed.z * dt;
      resolve(n.obj.position, 0.35, n);
      if ((n.pushed.t -= dt) <= 0) { n.pushed = null; resume(n); }
    }
  }
  for (const p of G.players) {
    if (p.knock) {
      p.mesh.position.x += p.knock.x * dt;
      p.mesh.position.z += p.knock.z * dt;
      resolve(p.mesh.position, 0.35, p);
      if ((p.knock.t -= dt) <= 0) p.knock = null;
    }
    if (!(p.slapT > 0)) continue;
    p.slapT -= dt;
    if (!p.hand || !p.hand.parent) continue;
    // La mano passa da destra a sinistra davanti agli occhi.
    const k = clamp(1 - (p.slapT - 0.2) / 0.35, 0, 1), side = 0.75 - 1.4 * k, a = p.heading, o = p.mesh.position;
    p.hand.position.set(o.x - Math.sin(a) * 0.95 + Math.cos(a) * side, 1.72 + Math.sin(k * Math.PI) * 0.12, o.z - Math.cos(a) * 0.95 - Math.sin(a) * side);
    p.hand.rotation.set(0, a + 0.6 - k * 1.4, 0.5 - k);
    if (p.slapT <= 0.2) p.hand.removeFromParent();
  }
}

