// Chi si muove da solo: persone (strade di nav.js) e auto (giri fissi tra strada, cortile e ponti).
import * as M from './models.js';
import { honk } from './audio.js';
import { S, G, resolve } from './state.js';
import { STALLS, LAYOUT } from './world.js';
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
    const r = Math.min(3.4, la / 2, lb / 2);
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

const ENTER = { x: 95, z: -24.2 };   // le auto arrivano da est, sulla strada in alto
export function addCar(obj, extra = {}) {
  obj.position.set(ENTER.x, 0, ENTER.z);
  obj.rotation.y = Math.PI / 2;
  G.garage.add(obj);
  const n = { obj, isCar: true, path: [], goals: [], i: 0, idle: true, done: null, blockT: 0, ...extra };
  G.npcs.push(n);
  return n;
}

// ---------- posti auto ----------
export const freeStall = (kind) => STALLS.find((s) => s.kind === kind && !G.npcs.some((n) => n.stall === s.id));
const stallOf = (n) => STALLS.find((s) => s.id === n.stall);

// ---------- giri delle auto ----------
// Strada in alto -> strada a destra -> strada in basso -> arco. Nel cortile si va in senso antiorario.
const ROAD_IN = [{ x: 45, z: -24.2 }, { x: 45, z: 19.5 }, { x: 15, z: 19.5 }];
const OUT_EAST = [{ x: 34, z: -9.4 }, { x: 45, z: -9.4 }, { x: 45, z: 19.5 }, { x: -75, z: 19.5 }];
const OUT_ARCH = [{ x: 7, z: 8 }, { x: 11, z: 11 }, { x: 11, z: 19.5 }, { x: -75, z: 19.5 }];
const gone = () => true;

const intoBay = (b) => [{ x: 6, z: 7.9 }, { x: b.x, z: 8 }, { x: b.x, z: b.z, h: 0 }];

export function carToBay(n, b, done) {
  const s = stallOf(n);
  if (!s) return driveTo(n, [...ROAD_IN, { x: 15, z: 12 }, { x: 11, z: 8.4 }, ...intoBay(b)], done);
  // Dal posto a lisca: esce in retromarcia girando il muso verso l'officina.
  driveTo(n, [
    { x: s.x - 2.6, z: s.z + 2.6, rev: true }, { x: 33, z: s.z + 1, rev: true },
    { x: 33, z: s.z - 3, rev: true, act: () => { n.stall = null; } },
    { x: 33, z: 7.9 }, ...intoBay(b),
  ], done);
}

export function carToStall(n, s, done) {
  n.stall = s.id;
  const end = { x: s.x, z: s.z, h: s.h };
  const way = [...ROAD_IN];
  if (s.area === 'front') way.push({ x: 15, z: 13 }, { x: s.x, z: 9.5 }, end);
  else if (s.area === 'vip') way.push({ x: 15, z: 11.5 }, { x: 19, z: 12.3 }, end);
  else if (s.area === 'north') way.push({ x: 15, z: 10.2 }, { x: 34, z: 10.2 }, { x: 34, z: -2.2 }, { x: s.x, z: -2.2 }, end);
  else if (s.z > 8) way.push({ x: 15, z: 10.2 }, { x: 30, z: 10.2 }, { x: 33.2, z: 12.1 }, { x: s.x - 2.9, z: 12.1 }, end);
  else if (s.z > 5) way.push({ x: 15, z: 10.2 }, { x: s.x - (10.2 - s.z), z: 10.2 }, end);
  else way.push({ x: 15, z: 10.2 }, { x: 34, z: 10.2 }, { x: 34, z: s.z + 4.2 }, end);
  driveTo(n, way, done);
}

// L'auto se ne va da dovunque si trovi e, arrivata in fondo alla strada, sparisce.
export function carAway(n) {
  const free = () => { n.stall = null; n.bay = null; };
  const p = n.obj.position, s = stallOf(n);
  if (!n.idle) {
    // Ancora in viaggio: dalla strada tira dritto, dal cortile o dall'officina esce dall'arco.
    free();
    const onRoad = p.x > 42 || p.z > 17 || p.z < -19;
    if (!onRoad) return driveTo(n, p.x > 28 ? OUT_EAST : p.x > 7 ? OUT_ARCH.slice(1) : [{ x: Math.min(p.x, 1), z: 8 }, ...OUT_ARCH], gone);
    const rest = p.z > 17 ? [] : p.z < -19 ? ROAD_IN.slice(0, 2) : ROAD_IN.slice(1, 2);
    return driveTo(n, [...rest, { x: -75, z: 19.5 }], gone);
  }
  if (s) {
    const back = {
      front: [{ x: s.x, z: 8.2, rev: true }, { x: s.x - 2.6, z: 10.2, rev: true, act: free }, { x: 34, z: 10.2 }],
      vip: [{ x: 29, z: 10.6, act: free }, { x: 34, z: 8 }],
      north: [{ x: s.x, z: -4.2, rev: true }, { x: s.x - 1.5, z: -2.3, rev: true, act: free }, { x: 34, z: -2.2 }],
      wait: [{ x: s.x - 2.6, z: s.z + 2.6, rev: true, act: free }, { x: 34.2, z: s.z - 2 }],
    }[s.area];
    return driveTo(n, [...back, ...OUT_EAST], gone);
  }
  const b = LAYOUT.bays.find((x) => x.id === n.bay);
  driveTo(n, [{ x: b.x, z: 4.5, rev: true }, { x: b.x - 1.2, z: 7.6, rev: true }, { x: 1.5, z: 8, act: free }, ...OUT_ARCH], gone);
}

// Un cliente con l'auto da riparare se ne va, servito o no.
export function sendCustomerAway(c) {
  S.customers = S.customers.filter((x) => x !== c);
  carAway(c.npc);
}

// ---------- movimento ----------
// Davanti all'auto c'è qualcuno (o un'altra auto in marcia)?
function inTheWay(n, ux, uz) {
  const o = n.obj.position;
  const ahead = (p, far, side) => {
    const dx = p.x - o.x, dz = p.z - o.z, f = dx * ux + dz * uz;
    return f > 0.3 && f < far && Math.abs(dx * uz - dz * ux) < side;
  };
  if (G.players.some((p) => !p.driving && ahead(p.mesh.position, 3.9, 1.5))) return 'player';
  if (G.cat.parent === G.garage && ahead(G.cat.position, 3.5, 1.3)) return 'cat';
  if (G.npcs.some((m) => m !== n && (m.isPerson ? ahead(m.obj.position, 3.5, 1.2) : !m.idle && ahead(m.obj.position, 5.4, 1.8)))) return 'npc';
  return null;
}

const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function carSpeed(p, rev) {
  if (rev) return p.z < -18.4 ? 5 : 2.8;
  if (p.x > 42 || p.z > 17 || p.z < -18.4) return 11;
  return p.x < 1 ? 3.2 : 4.8;
}

function moveCar(n, tgt, d, ux, uz, dt) {
  const o = n.obj.position, rot = n.obj.rotation;
  const who = inTheWay(n, ux, uz);
  if (who) {
    n.blockT += dt;
    if (who === 'player' && n.blockT > 2.5 && !n.honked) { n.honked = true; honk(); }
    // Dopo un po' passa comunque, così il cortile non si blocca mai.
    if (n.blockT < (who === 'npc' ? 3 : 7)) return;
  } else {
    n.blockT = 0;
    n.honked = false;
  }
  const v = carSpeed(o, tgt.rev);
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
