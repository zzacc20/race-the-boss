// Montaggio di un pezzo, sull'auto di un cliente o sulla propria: si prende il pezzo, si va nel punto dell'auto
// dove sta davvero, l'inquadratura si avvicina e si preme una sequenza di tasti. A ogni tasto giusto il pezzo avanza.
import * as THREE from 'three';
import * as M from './models.js';
import { G, PARTS } from './state.js';
import { wrenchSound, doneSound, wrongSound } from './audio.js';

// Zone dell'auto (muso verso -z). stand: dove ci si mette; at: dove va il pezzo; from: da dove arriva;
// cam: da dove si guarda; lift: quanto si alza l'auto; where: come si spiega a parole.
const ZONES = {
  cofano: { stand: [0, -3.5], from: [0, 2.3, -2.3], cam: [1.5, 2.75, -3.7], lift: 0, where: 'davanti, nel cofano', hood: true },
  ruota: { stand: [2.5, -1.3], at: [0.98, 0.44, -1.3], from: [2.3, 0.6, -1.3], cam: [3.9, 1.3, -0.3], lift: 0.55, where: 'alla ruota davanti, sul lato destro', wheel: 1 },
  ruotaDietro: { stand: [2.5, 1.3], at: [0.88, 0.62, 1.3], from: [2.3, 0.7, 1.3], cam: [3.9, 1.3, 0.3], lift: 0.55, where: 'alla ruota dietro, sul lato destro', wheel: 3 },
  sotto: { stand: [-2.5, 0], from: [-2.1, -0.1, 0.1], cam: [-3.5, 0.15, 1.7], lift: 1.25, where: 'sotto l’auto, dal lato sinistro' },
  dietro: { stand: [0, 3.5], at: [0.55, 0.34, 2.05], from: [0.55, 0.42, 3.1], cam: [2.1, 1.25, 4.3], lift: 0.45, where: 'dietro, allo scarico' },
};
const PLACE = {
  motore: ['cofano', [0, 1.0, -1.35]], radiatore: ['cofano', [0, 0.96, -1.78]], alternatore: ['cofano', [0.45, 1.0, -1.4]], pompa: ['cofano', [-0.45, 1.0, -1.5]], iniettori: ['cofano', [0, 1.12, -1.25]],
  turbina: ['cofano', [0.45, 1.05, -1.15]], turbo: ['cofano', [0.45, 1.05, -1.15]], clacson: ['cofano', [-0.45, 1.05, -1.65]],
  freni: ['ruota'], pneumatici: ['ruota'], invernali: ['ruota'], cerchi: ['ruota'], sospensioni: ['ruotaDietro'],
  cambio: ['sotto', [0, 0.3, 0.3]], frizione: ['sotto', [0, 0.3, -0.4]], semiassi: ['sotto', [0, 0.3, -1.2]], sterzo: ['sotto', [0, 0.35, -1]], braccetti: ['sotto', [-0.6, 0.28, -1.1]],
  marmitta: ['dietro'], fumo: ['dietro'], slick: ['dietro'],
};
// Attrezzo che si vede lavorare: solo per bellezza. Senza, la chiave inglese.
const TOOL = { pneumatici: 'pistola', invernali: 'pistola', cerchi: 'pistola', motore: 'cricchetto', radiatore: 'cricchetto', pompa: 'cricchetto', turbina: 'cricchetto', turbo: 'cricchetto', frizione: 'cricchetto', freni: 'cricchetto', iniettori: 'cacciavite', alternatore: 'cacciavite', clacson: 'cacciavite', slick: 'cacciavite' };
const zoneOf = (type) => ZONES[PLACE[type][0]];
const goalOf = (type) => PLACE[type][1] || zoneOf(type).at;
export const placeName = (type) => zoneOf(type).where;
// Punto del pavimento dove mettersi, e punto dell'auto dove sta il pezzo.
export const standAt = (car, type) => { const [x, z] = zoneOf(type).stand; return { x: car.position.x + x, z: car.position.z + z }; };
export const markerAt = (type) => { const z = zoneOf(type), g = goalOf(type); return z.hood ? [g[0], 1.25, g[2]] : z.where.startsWith('sotto') ? [-1.1, 0.5, g[2]] : [g[0] + (z.wheel ? 0.12 : 0), g[1], g[2] + (z.wheel ? 0 : 0.3)]; };

// Tasti possibili: uguali per tastiera e pad, con il loro nome (buttonName in pad.js). Senza B, che annulla.
const KEYS = ['up', 'down', 'left', 'right', 'interact', 'trick'];
// Difficoltà dal livello del pezzo: 4, 5 o 6 tasti.
export function sequenceFor(type) {
  const L = PARTS[type] ? PARTS[type].level : 4, n = L <= 2 ? 4 : L <= 5 ? 5 : 6, out = [];
  while (out.length < n) { const k = KEYS[Math.floor(Math.random() * KEYS.length)]; if (k !== out[out.length - 1]) out.push(k); }
  return out;
}

// car: oggetto 3D dell'auto. onEnd(errori) a lavoro finito, onStop() se si annulla.
export function startMount(p, car, type, tier, title, onEnd, onStop) {
  const z = zoneOf(type), goal = goalOf(type), k = car.scale.x;
  const rig = new THREE.Group();
  const part = M.makePart(type, tier);
  part.scale.setScalar(0.95 / k);
  rig.add(part);
  const tool = M.makeTool(TOOL[type] || 'chiave'), side = new THREE.Vector3(...z.cam).sub(new THREE.Vector3(...goal)).normalize().multiplyScalar(0.62);
  tool.scale.setScalar(1.15 / k);
  rig.add(tool);
  const block = (w, h, d, c, x, y, zz) => { const m = M.mesh(new THREE.BoxGeometry(w, h, d), c, x, y, zz, { outline: false }); rig.add(m); return m; };
  if (z.hood) {
    // Cofano aperto: vano scuro con qualcosa dentro, e il coperchio alzato, del colore dell'auto.
    const put = (w, h, d, c, x, y, zz, r) => { const m = M.mesh(M.rbox(w, h, d, r), c, x, y, zz); rig.add(m); return m; };
    put(1.5, 0.16, 1.06, 0x17191e, 0, 0.94, -1.38, 0.05);
    for (const [x, zz, w, d, c] of [[-0.55, -1.02, 0.26, 0.22, 0x4a505c], [0.56, -1.74, 0.24, 0.2, 0x27348b], [-0.56, -1.74, 0.26, 0.18, 0xd9dde2], [0.56, -1.02, 0.2, 0.2, 0xd62828]]) put(w, 0.12, d, c, x, 1.05, zz, 0.03);
    const lid = put(1.5, 0.05, 1.12, car.userData.color, 0, 1.44, -0.56, 0.024);
    lid.rotation.x = -1.15;
  } else if (z.wheel) {
    // Ruota smontata: restano il mozzo e le colonnette.
    car.userData.wheels[z.wheel].visible = false;
    const drum = (r, w, c, x) => { const m = M.mesh(new THREE.CylinderGeometry(r, r, w, 22), c, x, 0.45, goal[2], { outline: false }); m.rotation.z = Math.PI / 2; rig.add(m); };
    drum(0.24, 0.14, 0x8d8478, 0.76);
    for (let i = 0; i < 5; i++) block(0.14, 0.05, 0.05, 0xd9dde2, 0.88, 0.45 + Math.cos(i * 1.257) * 0.13, goal[2] + Math.sin(i * 1.257) * 0.13);
  }
  car.add(rig);
  // Con il cofano aperto, quello che ci sta sopra si toglie di mezzo.
  const hid = z.hood ? (car.userData.onHood || []).filter((m) => m.visible) : [];
  for (const m of hid) m.visible = false;
  p.menu = null;
  p.game = {
    mount: true, title, seq: sequenceFor(type), at: 0, errors: 0, shake: 0, turn: 0, pos: 0, out: 0, car, rig, hid, part, tool, side, z, goal: new THREE.Vector3(...goal), from: new THREE.Vector3(...z.from), onEnd, onStop,
    eye: p.cam.position.clone(), look: new THREE.Vector3(), look2: new THREE.Vector3(), t: 0,
  };
}

// Toglie le aggiunte e rimette l'auto a terra.
function clean(g) {
  g.rig.removeFromParent();
  if (g.z.wheel) g.car.userData.wheels[g.z.wheel].visible = true;
  for (const m of g.hid) m.visible = true;
  g.car.position.y = 0;
}
export function stopMount(p) {
  const g = p.game;
  if (!g || !g.mount) return;
  p.game = null;
  clean(g);
  if (g.onStop) g.onStop();
}

export function mountStep(p, dt, wasPressed) {
  const g = p.game;
  g.t += dt;
  g.shake = Math.max(0, g.shake - dt);
  g.car.position.y += (g.z.lift - g.car.position.y) * Math.min(1, dt * 5);
  const want = g.at / g.seq.length;
  g.pos += (want - g.pos) * Math.min(1, dt * 9);
  g.part.position.lerpVectors(g.from, g.goal, g.pos);
  g.part.position.x += Math.sin(g.shake * 60) * g.shake * 0.25;
  g.part.rotation.z = (1 - g.pos) * 0.5;
  // L'attrezzo sta accanto al pezzo, puntato contro; a ogni tasto giusto lavora: la pistola vibra, gli altri girano.
  g.turn = Math.max(0, g.turn - dt);
  const busy = g.turn > 0 ? 1 : 0;
  g.tool.position.copy(g.part.position).addScaledVector(g.side, 1 - 0.25 * busy);
  g.tool.position.y += 0.1 + Math.sin(g.t * 3) * 0.015 + busy * Math.sin(g.t * 90) * 0.02;
  g.tool.lookAt(g.rig.localToWorld(g.look2.copy(g.part.position)));
  g.tool.rotateY(Math.PI);
  g.tool.rotateZ(busy * Math.sin(g.t * 24) * 0.7);
  if (g.out) {
    // Montato: si guarda un attimo il risultato, poi si torna in piedi.
    g.out -= dt;
    if (g.out <= 0) { p.game = null; clean(g); g.onEnd(g.errors); }
    return;
  }
  if (g.t < 0.35) return;   // il tasto che ha aperto il lavoro non conta
  const hit = KEYS.filter((k) => wasPressed(p, k));
  if (!hit.length) return;
  if (hit.includes(g.seq[g.at])) {
    g.at++;
    wrenchSound();
    g.turn = 0.35;
    if (g.at === g.seq.length) { g.out = 0.75; doneSound(); }
  } else {
    // Tasto sbagliato: il pezzo torna indietro di un passo.
    g.errors++;
    g.at = Math.max(0, g.at - 1);
    g.shake = 0.35;
    wrongSound();
  }
}

// Inquadratura del lavoro: si avvicina in mezzo secondo.
const eye = new THREE.Vector3(), aim = new THREE.Vector3();
export function mountCamera(p, dt) {
  const g = p.game;
  eye.set(...g.z.cam);
  g.car.localToWorld(eye);
  aim.copy(g.goal).lerp(g.part.position, 0.35);
  g.car.localToWorld(aim);
  if (!g.looked) { g.look.copy(aim); g.looked = true; }
  const k = Math.min(1, dt * 6);
  g.eye.lerp(eye, k);
  g.look.lerp(aim, k);
  p.cam.position.copy(g.eye);
  p.cam.lookAt(g.look);
}
