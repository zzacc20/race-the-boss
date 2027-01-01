// Chi si muove da solo: persone (strade di nav.js) e auto (giri fissi tra strada, cortile e ponti).
import * as M from './models.js';
import { honk } from './audio.js';
import { S, G, resolve } from './state.js';
import { STALLS, LAYOUT, LANE } from './world.js';
import { findPath } from './nav.js';

// ---------- comandi ----------
// Persona: va da una meta all'altra; 'act' scatta arrivando a una meta, 'done' alla fine.
// Se 'done' restituisce true il personaggio esce di scena.
export function sendTo(n, goals, done = null) {
  n.goals = [...goals];
  n.path = [];
  n.i = 0;
  n.done = done;
  n.idle = false;
}

// Auto: segue i punti dati, con le curve arrotondate. rev = quel tratto si fa a marcia indietro.
export function driveTo(n, points, done = null) {
  n.goals = [];
  n.path = rounded([{ x: n.obj.position.x, z: n.obj.position.z }, ...points]);
  n.i = 0;
  n.done = done;
  n.idle = false;
}

function rounded(p) {
  const out = [];
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], c = p[i], b = p[i + 1];
    if (!b || !!b.rev !== !!c.rev) { out.push(c); continue; }
    const la = Math.hypot(a.x - c.x, a.z - c.z), lb = Math.hypot(b.x - c.x, b.z - c.z);
    if (la < 0.1 || lb < 0.1) { out.push(c); continue; }
    const r = Math.min(4.5, la / 2, lb / 2);
    const A = { x: c.x + ((a.x - c.x) / la) * r, z: c.z + ((a.z - c.z) / la) * r };
    const B = { x: c.x + ((b.x - c.x) / lb) * r, z: c.z + ((b.z - c.z) / lb) * r };
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, u = 1 - t;
      out.push({ x: u * u * A.x + 2 * u * t * c.x + t * t * B.x, z: u * u * A.z + 2 * u * t * c.z + t * t * B.z, rev: c.rev, act: k === 6 ? c.act : undefined });
    }
  }
  return out;
}

export function addPerson(obj, x, z, extra = {}) {
  obj.position.set(x, 0, z);
  G.garage.add(obj);
  const n = { obj, isPerson: true, speed: 2.4, phase: 0, path: [], goals: [], i: 0, idle: true, done: null, ...extra };
  G.npcs.push(n);
  return n;
}

// Le auto arrivano da est, sulla strada in alto. Se il punto è occupato partono più indietro.
export function addCar(obj, extra = {}) {
  let x = 125;
  while (G.npcs.some((m) => m.isCar && Math.abs(m.obj.position.x - x) < 9 && Math.abs(m.obj.position.z - LANE.top) < 3)) x += 9;
  obj.position.set(x, 0, LANE.top);
  obj.rotation.y = Math.PI / 2;
  G.garage.add(obj);
  const n = { obj, isCar: true, path: [], goals: [], i: 0, idle: true, done: null, blockT: 0, half: 2.05, zone: null, inner: null, ...extra };
  G.npcs.push(n);
  return n;
}

// ---------- posti auto ----------
export const freeStall = (kind) => STALLS.find((s) => s.kind === kind && !G.npcs.some((n) => n.stall === s.id));
const stallOf = (n) => STALLS.find((s) => s.id === n.stall);

// ---------- giri delle auto ----------
// Strada in alto -> a destra -> in basso -> arco. Nel cortile si tiene la destra (corsie in LANE, world.js):
// chi ha finito di comprare o di aspettare esce in alto a destra, le auto riparate escono dall'arco.
const AWAY = { x: -110, z: LANE.bottom };
const ROAD_IN = [{ x: LANE.right, z: LANE.top }, { x: LANE.right, z: LANE.bottom }, { x: LANE.enter, z: LANE.bottom }];
const OUT_EAST = [{ x: LANE.up, z: LANE.exit }, { x: LANE.right, z: LANE.exit }, { x: LANE.right, z: LANE.bottom }, AWAY];
const OUT_ARCH = [{ x: LANE.leave, z: LANE.bayOut }, { x: LANE.leave, z: LANE.bottom }, AWAY];
const gone = () => true;

const intoBay = (b) => [{ x: b.x, z: LANE.bayIn }, { x: b.x, z: b.z, h: 0 }];

// onArch: chiamata quando l'auto passa sotto l'arco (suono dell'arrivo).
export function carToBay(n, b, done, onArch) {
  const s = stallOf(n);
  if (!s) return driveTo(n, [...ROAD_IN, { x: LANE.enter, z: LAYOUT.arch.z, act: onArch }, { x: LANE.enter, z: LANE.bayIn }, ...intoBay(b)], done);
  // Dal posto in attesa: esce in retromarcia sulla corsia che torna verso l'officina.
  n.inner = 'bay';
  driveTo(n, [
    { x: LANE.down, z: s.z, rev: true }, { x: LANE.down, z: s.z - 5, rev: true, act: () => { n.stall = null; } },
    { x: LANE.down, z: LANE.west }, { x: 17, z: LANE.west }, { x: 9, z: LANE.bayIn }, ...intoBay(b),
  ], done);
}

export function carToStall(n, s, done, onArch) {
  n.stall = s.id;
  const end = { x: s.x, z: s.z, h: s.h };
  const way = [...ROAD_IN, { x: LANE.enter, z: LAYOUT.arch.z, act: onArch }, { x: LANE.enter, z: LANE.east }];
  if (s.kind === 'shop') way.push({ x: s.x, z: LANE.east }, end);
  else if (s.kind === 'vip') way.push({ x: s.x - 7, z: LANE.east }, { x: s.x - 3, z: s.z }, end);
  else if (s.z > 9) way.push({ x: 44, z: LANE.east }, { x: 50.5, z: s.z }, end);
  else way.push({ x: LANE.up, z: LANE.east }, { x: LANE.up, z: s.z }, end);
  driveTo(n, way, done);
}

// L'auto se ne va da dovunque si trovi e, arrivata in fondo alla strada, sparisce.
export function carAway(n) {
  const free = () => { n.stall = null; n.bay = null; };
  const p = n.obj.position, s = stallOf(n);
  if (!n.idle) {
    // Ancora in viaggio: dalla strada tira dritto, dal cortile o dall'officina prende l'uscita più vicina.
    free();
    if (p.z > LAYOUT.arch.z + 1.5) return driveTo(n, [AWAY], gone);
    if (p.x > 60) return driveTo(n, [...ROAD_IN.slice(p.z < -20 ? 0 : 1, 2), AWAY], gone);
    if (p.x < 1) return driveTo(n, [{ x: p.x, z: LANE.bayOut }, ...OUT_ARCH], gone);
    if (p.x < 19) return driveTo(n, [{ x: LANE.leave, z: Math.max(LANE.west, p.z) }, ...OUT_ARCH.slice(1)], gone);
    return driveTo(n, [...(p.x < 42 ? [{ x: LANE.up, z: LANE.east }] : []), ...OUT_EAST], gone);
  }
  if (s) {
    const back = {
      // In retromarcia sulla corsia interna, che è quasi sempre vuota; poi si immette in quella di uscita.
      shop: [{ x: s.x, z: LANE.west, rev: true }, { x: s.x - 4, z: LANE.west, rev: true, act: free }, { x: s.x + 1, z: LANE.west }, { x: s.x + 6, z: LANE.east }, { x: LANE.up, z: LANE.east }],
      vip: [{ x: s.x + 4, z: s.z - 0.4, act: free }, { x: s.x + 9, z: LANE.east }, { x: LANE.up, z: LANE.east }],
      wait: [{ x: LANE.up, z: s.z, rev: true }, { x: LANE.up, z: s.z + 3.2, rev: true, act: free }],
    }[s.kind];
    n.inner = s.kind === 'shop' ? 'shop' : null;
    return driveTo(n, [...back, ...OUT_EAST], gone);
  }
  const b = LAYOUT.bays.find((x) => x.id === n.bay);
  driveTo(n, [{ x: b.x, z: LANE.bayOut, rev: true }, { x: b.x - 4.5, z: LANE.bayOut, rev: true }, { x: 1.5, z: LANE.bayOut, act: free }, ...OUT_ARCH], gone);
}

// Un cliente con l'auto da riparare se ne va, servito o no.
// Se il cliente era sceso, prima risale in auto.
export function sendCustomerAway(c, wait = 0) {
  S.customers = S.customers.filter((x) => x !== c);
  const d = c.driver;
  if (!d || !G.npcs.includes(d)) return carAway(c.npc);
  const o = c.npc.obj.position;
  if (c.marker) c.marker.visible = false;
  // wait: secondi fermo a dire la sua, prima di muoversi.
  const go = () => sendTo(d, [{ x: o.x + 1.7, z: o.z + 2.6 }], () => { carAway(c.npc); return true; });
  if (!wait) return go();
  d.pause = wait;
  d.then = go;
}

// ---------- movimento ----------
// Davanti all'auto c'è una persona o il gatto?
function inTheWay(n, ux, uz) {
  const o = n.obj.position;
  const ahead = (p, far, side) => {
    const dx = p.x - o.x, dz = p.z - o.z, f = dx * ux + dz * uz;
    return f > 0.3 && f < far && Math.abs(dx * uz - dz * ux) < side;
  };
  if (G.players.some((p) => !p.driving && ahead(p.mesh.position, 3.9, 1.5))) return 'player';
  if (G.cat.parent === G.garage && ahead(G.cat.position, 3.5, 1.3)) return 'cat';
  if (G.npcs.some((m) => m.isPerson && ahead(m.obj.position, 3.5, 1.2))) return 'npc';
  return null;
}

// Due auto si toccano? Rettangoli ruotati, mezza larghezza un po' abbondante.
const WIDE = 1.02;
function touch(ax, az, ah, al, bx, bz, bh, bl) {
  const dx = bx - ax, dz = bz - az;
  if (dx * dx + dz * dz > (al + bl + 2) ** 2) return false;
  const axes = [[-Math.sin(ah), -Math.cos(ah)], [Math.cos(ah), -Math.sin(ah)], [-Math.sin(bh), -Math.cos(bh)], [Math.cos(bh), -Math.sin(bh)]];
  const c = Math.abs(Math.cos(ah - bh)), s = Math.abs(Math.sin(ah - bh));
  const ra = [al, WIDE, al * c + WIDE * s, al * s + WIDE * c], rb = [bl * c + WIDE * s, bl * s + WIDE * c, bl, WIDE];
  return axes.every(([x, z], i) => Math.abs(dx * x + dz * z) < ra[i] + rb[i]);
}
export const carsTouch = (a, b) => touch(a.obj.position.x, a.obj.position.z, a.obj.rotation.y, a.half, b.obj.position.x, b.obj.position.z, b.obj.rotation.y, b.half);

// Dove sarà un'auto in marcia tra poco: serve a chi fa retromarcia, che dà la precedenza.
function soon(m) {
  if (m.idle || m.blockT > 0 || !m.path[m.i] || m.path[m.i].rev) return [];
  const out = [];
  let { x, z } = m.obj.position, left = 7.5;
  for (let i = m.i; i < m.path.length && left > 0; i++) {
    const t = m.path[i], len = Math.hypot(t.x - x, t.z - z);
    if (len < 0.01) continue;
    const ux = (t.x - x) / len, uz = (t.z - z) / len, go = Math.min(len, left);
    for (let d = 1.5; d <= go; d += 2) out.push([x + ux * d, z + uz * d, Math.atan2(-ux, -uz)]);
    out.push([x + ux * go, z + uz * go, Math.atan2(-ux, -uz)]);
    x = t.x;
    z = t.z;
    left -= len;
  }
  return out;
}

// Percorre con la fantasia i prossimi metri: restituisce la prima auto che ci si trova, se c'è.
function carAhead(n, v) {
  const rev = n.path[n.i].rev;
  const o = n.obj.position, far = (rev ? 4.5 : 2.6) + v * 0.45;
  const near = G.npcs.filter((m) => m !== n && m.isCar && Math.hypot(m.obj.position.x - o.x, m.obj.position.z - o.z) < far + (rev ? 13 : 7) && !carsTouch(n, m));
  if (!near.length) return null;
  const next = rev ? new Map(near.map((m) => [m, soon(m)])) : null;
  let x = o.x, z = o.z, left = far;
  for (let i = n.i; i < n.path.length && left > 0; i++) {
    const t = n.path[i], len = Math.hypot(t.x - x, t.z - z);
    if (len < 0.01) continue;
    const ux = (t.x - x) / len, uz = (t.z - z) / len, h = Math.atan2(-ux, -uz);
    const go = Math.min(len, left);
    for (let d = Math.min(0.5, go); ; d = Math.min(go, d + 0.6)) {
      const hit = near.find((m) => touch(x + ux * d, z + uz * d, h, n.half, m.obj.position.x, m.obj.position.z, m.obj.rotation.y, m.half)
        || (rev && next.get(m).some(([mx, mz, mh]) => touch(x + ux * d, z + uz * d, h, n.half, mx, mz, mh, m.half))));
      if (hit) return hit;
      if (d >= go) break;
    }
    x = t.x;
    z = t.z;
    left -= len;
  }
  return null;
}

// Dove passa un'auto alla volta. In officina le altre aspettano fuori dal portone, o ferme sul ponte;
// sulla corsia interna si alternano chi esce dai posti del negozio e chi, dall'attesa, torna verso l'officina:
// quest'ultimo la tiene occupata da quando lascia il posto.
const ZONES = [
  { id: 'officina', inside: (x, z) => x < 2.5 && z > -11 && z < 13, who: () => true },
  { id: 'interna', inside: (x, z, n) => x > 16 && (n.inner === 'bay' || (x < 45.5 && z > 8.5 && z < 13.3)), who: (n) => n.inner },
];
function mayEnter(n, ux, uz) {
  const o = n.obj.position;
  const at = ZONES.find((q) => q.who(n) && (q.inside(o.x, o.z, n) || q.inside(o.x + ux * 4, o.z + uz * 4, n)));
  if (!at) { n.zone = null; return true; }
  if (n.zone === at.id) return true;
  if (G.npcs.some((m) => m !== n && m.zone === at.id && !m.idle)) return false;
  n.zone = at.id;
  return true;
}

const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function carSpeed(p, rev) {
  if (rev) return 3;
  if (p.z < -20) return p.x < 9 ? 4 : 11;
  if (p.x > 60 || p.z > LAYOUT.arch.z + 2) return 11;
  return p.x < 1 ? 3.5 : 5.2;
}

function moveCar(n, tgt, d, ux, uz, dt) {
  const o = n.obj.position, rot = n.obj.rotation;
  const v = carSpeed(o, tgt.rev);
  if (!mayEnter(n, ux, uz)) return;
  const who = inTheWay(n, ux, uz) || (carAhead(n, v) ? 'car' : null);
  if (who) {
    n.blockT += dt;
    if (who === 'player' && n.blockT > 2.5 && !n.honked) { n.honked = true; honk(); }
    // Dopo un po' passa comunque, così il cortile non si blocca mai.
    if (n.blockT < (who === 'car' ? 15 : who === 'npc' ? 4 : 7)) return;
    n.forced = (n.forced || 0) + dt;
  } else {
    n.blockT = 0;
    n.honked = false;
  }
  const st = Math.min(d, v * dt);
  o.x += ux * st;
  o.z += uz * st;
  const want = Math.atan2(-ux, -uz) + (tgt.rev ? Math.PI : 0);
  const k = Math.max(2.2, v * 0.55) * dt;
  rot.y += Math.max(-k, Math.min(k, turn(want - rot.y)));
}

function movePerson(n, tgt, d, ux, uz, dt) {
  const o = n.obj.position;
  // Strada sbarrata: prova ad aggirare l'ostacolo, un lato e poi l'altro.
  if (n.stuckT > 0.5) {
    const a = Math.floor(n.stuckT / 1.5) % 2 ? -1.2 : 1.2;
    const c = Math.cos(a), s = Math.sin(a);
    [ux, uz] = [ux * c - uz * s, ux * s + uz * c];
  }
  const st = Math.min(d, n.speed * dt);
  o.x += ux * st;
  o.z += uz * st;
  n.obj.rotation.y = Math.atan2(-ux, -uz);
  n.phase += dt * 9;
  M.setWalkPose(n.obj, n.phase, 1);
  // Ultima risorsa: dopo 10 secondi passa comunque, così il negozio non si blocca mai.
  if (n.stuckT < 10) resolve(o, 0.35, n);
}

// Un passo. Restituisce true quando il personaggio esce di scena.
function updateNPC(n, dt) {
  if (n.pause > 0) {
    n.pause -= dt;
    if (n.pause <= 0) { const go = n.then; n.then = null; if (go) go(); }
    return false;
  }
  if (n.idle) return false;
  const o = n.obj.position;
  if (n.i >= n.path.length) {
    if (n.goals.length) {
      const g = n.goals.shift();
      n.path = findPath(o, g);
      n.path[n.path.length - 1].act = g.act;
      n.i = 0;
      return false;
    }
    n.idle = true;
    n.zone = null;
    if (n.isPerson) M.setWalkPose(n.obj, 0, 0);
    const done = n.done;
    n.done = null;
    return !!done && done(n) === true;
  }
  const tgt = n.path[n.i];
  const dx = tgt.x - o.x, dz = tgt.z - o.z, d = Math.hypot(dx, dz);
  // Secondi passati senza avvicinarsi alla meta (qualcuno sbarra la strada).
  if (n.goal !== tgt || d < n.bestD - 0.05) {
    n.goal = tgt;
    n.bestD = d;
    n.stuckT = 0;
  } else {
    n.stuckT += dt;
  }
  // Arrivato, oppure la meta è occupata da un altro e ci è accanto.
  if (d < 0.12 || (n.isPerson && n.stuckT > 1 && d < 1.3)) {
    // Un'auto finisce di raddrizzarsi prima di fermarsi.
    if (tgt.h !== undefined) {
      const diff = turn(tgt.h - n.obj.rotation.y);
      if (Math.abs(diff) > 0.02) {
        n.obj.rotation.y += Math.max(-2 * dt, Math.min(2 * dt, diff));
        return false;
      }
    }
    const path = n.path;
    if (tgt.act) tgt.act(n);
    if (n.path === path) n.i++;   // 'act' può aver dato un'altra meta
    return false;
  }
  (n.isPerson ? movePerson : moveCar)(n, tgt, d, dx / d, dz / d, dt);
  return false;
}

// Muove tutti e toglie dal mondo chi ha finito.
export function tickNPCs(dt) {
  // Durante il giro può entrare qualcuno di nuovo (chi scende da un'auto): si tolgono solo quelli usciti.
  const out = [...G.npcs].filter((n) => updateNPC(n, dt));
  if (!out.length) return;
  for (const n of out) G.garage.remove(n.obj);
  G.npcs = G.npcs.filter((n) => !out.includes(n));
}

// Mattina nuova: cortile e negozio vuoti.
export function clearNPCs() {
  for (const n of G.npcs) G.garage.remove(n.obj);
  G.npcs = [];
  S.customers = [];
}
