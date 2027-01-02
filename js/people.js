// Persone e gatto: corpi arrotondati con uno scheletro, e il modo in cui si muovono.
// Ogni personaggio è una mesh sola (più il contorno) mossa dalle ossa: le forme si costruiscono una volta e si condividono.
import * as THREE from 'three';
import { mesh, merge, sorted, rbox, soft, blob, canvasTex, label, OUTLINE } from './mesh.js';

const ID = new THREE.Matrix4(), flat = { outline: false };
const SKIN = soft({ vertexColors: true });
const box = (w, h, d, r = 0.05) => rbox(w, h, d, r);
const ball = (r, sx = 1, sy = 1, sz = 1) => { const g = new THREE.SphereGeometry(r, 16, 12); g.scale(sx, sy, sz); return g; };
const pill = (r, len) => new THREE.CapsuleGeometry(r, len, 5, 12);
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- scheletro ----------
// Giuntura: un gruppo con un nome. at: dove si trova rispetto al personaggio intero.
function joint(J, name, parent, x, y, z) {
  const g = new THREE.Group(), p = parent ? J[parent] : null;
  g.position.set(x, y, z);
  if (p) g.position.sub(p.userData.at);
  g.userData = { joint: name, at: new THREE.Vector3(x, y, z) };
  J[name] = g;
  if (p) p.add(g);
  return g;
}
// Aggiunge una forma a una giuntura, con le misure del personaggio intero.
const put = (j, geo, c, x, y, z, o) => { const a = j.userData.at, m = mesh(geo, c, x - a.x, y - a.y, z - a.z, o); j.add(m); return m; };

// Trasforma il modello costruito da 'make' in una mesh con le ossa. Con la stessa chiave si riusano le forme.
// Gli oggetti aggiunti al personaggio seguono la testa se sono in alto, altrimenti il busto.
const casts = new Map();
function cast(key, make) {
  if (!casts.has(key)) {
    const p = make(), J = p.userData.joints, names = Object.keys(J), scale = p.scale.x, v = new THREE.Vector3(), b3 = new THREE.Box3();
    p.scale.setScalar(1);
    p.updateMatrixWorld(true);
    for (const o of [...p.children]) if (!o.userData.joint) (b3.setFromObject(o).getCenter(v).y > 1.82 && J.head ? J.head : J.chest).attach(o);
    p.updateMatrixWorld(true);
    const jointOf = (o) => { while (!o.userData.joint) o = o.parent; return o; }, bone = (o) => names.indexOf(jointOf(o).userData.joint);
    const { solid, lines, rest } = sorted(p);
    casts.set(key, {
      skin: merge(solid, ID, { color: 3, bone }), line: merge(lines, ID, { bone }), scale,
      joints: names.map((n) => ({ name: n, parent: J[n].parent.userData.joint, at: J[n].position.clone() })),
      inverses: names.map((n) => J[n].matrixWorld.clone().invert()),
      rest: rest.map((o) => { const j = jointOf(o); return { o, j: j.userData.joint, m: j.matrixWorld.clone().invert().multiply(o.matrixWorld) }; }),
    });
  }
  const T = casts.get(key), p = new THREE.Group(), bones = {};
  for (const { name, parent, at } of T.joints) { const b = new THREE.Bone(); b.position.copy(at); (parent ? bones[parent] : p).add(b); bones[name] = b; }
  const sk = new THREE.Skeleton(Object.values(bones), T.inverses);
  for (const [g, mat] of [[T.skin, SKIN], [T.line, OUTLINE]]) {
    const m = new THREE.SkinnedMesh(g, mat);
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 1.9);
    m.bind(sk, ID);
    p.add(m);
  }
  for (const { o, j, m } of T.rest) { const c = new THREE.Mesh(o.geometry, o.material); m.decompose(c.position, c.quaternion, c.scale); bones[j].add(c); }
  p.scale.setScalar(T.scale);
  p.userData = { bones, skeleton: sk, rest: Object.fromEntries(T.joints.map((j) => [j.name, j.at])), anim: { x: 0, z: 0, yaw: null, v: 0, phase: Math.random() * 6, amt: 0, t: Math.random() * 20, hold: 0, talk: 0, look: 0, blink: 1 + Math.random() * 4, sit: 0 } };
  return p;
}
// Il personaggio esce di scena: libera la memoria delle sue ossa.
export function release(obj) { if (obj.userData.skeleton) obj.userData.skeleton.dispose(); }

// ---------- persone ----------
// Fronte verso -z, alta circa 2,3 metri: testa grande, da cartone animato.
function body(shirt, opts = {}) {
  const { pants = 0x2b3a55, skin = 0xf2c294, hair = 0x2a1a0e, glasses = false, shoes = 0x2a2320, bald = false, sleeves = shirt } = opts;
  const p = new THREE.Group(), J = {};
  p.add(joint(J, 'hips', null, 0, 0.92, 0));
  joint(J, 'chest', 'hips', 0, 0.96, 0);
  joint(J, 'head', 'chest', 0, 1.76, 0);
  joint(J, 'eyes', 'head', 0, 2.03, -0.25);
  put(J.hips, box(0.58, 0.28, 0.38, 0.12), pants, 0, 0.92, 0);
  put(J.chest, box(0.68, 0.84, 0.42, 0.15), shirt, 0, 1.36, 0);
  put(J.chest, box(0.6, 0.07, 0.395, 0.03), 0x1f1a1c, 0, 1.0, 0, flat);
  put(J.chest, new THREE.CylinderGeometry(0.11, 0.13, 0.16, 12), skin, 0, 1.77, 0, flat);
  // Testa: viso, orecchie, naso, sopracciglia, bocca, capelli.
  put(J.head, ball(0.3, 1, 1.02, 0.98), skin, 0, 2.0, 0);
  for (const s of [-1, 1]) {
    put(J.head, ball(0.062, 0.6, 1, 1), skin, s * 0.3, 1.99, 0.01, flat);
    put(J.eyes, ball(0.042, 0.86, 1.15, 0.6), 0x1b1420, s * 0.105, 2.03, -0.282, flat);
    put(J.head, box(0.1, 0.022, 0.03, 0.01), hair, s * 0.11, 2.115, -0.283, flat).rotation.z = -s * 0.12;
  }
  put(J.head, ball(0.055, 0.9, 0.85, 1), skin, 0, 1.965, -0.31, flat);
  put(J.head, new THREE.TorusGeometry(0.07, 0.013, 6, 12, Math.PI * 0.8), 0x8a3b34, 0, 1.92, -0.272, flat).rotation.set(0.25, 0, Math.PI * 1.1);
  if (!bald) {
    put(J.head, new THREE.SphereGeometry(0.325, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hair, 0, 2.06, 0.02);
    put(J.head, ball(0.3, 0.98, 0.72, 0.5), hair, 0, 2.03, 0.145, flat);
  }
  if (glasses) {
    for (const s of [-1, 1]) put(J.head, box(0.17, 0.1, 0.04, 0.03), 0x14141a, s * 0.108, 2.03, -0.3, flat);
    put(J.head, box(0.08, 0.02, 0.03, 0.01), 0x14141a, 0, 2.045, -0.305, flat);
    for (const s of [-1, 1]) put(J.head, box(0.02, 0.025, 0.3, 0.008), 0x14141a, s * 0.262, 2.045, -0.14, flat);
  }
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    const a = joint(J, `arm${n}`, 'chest', s * 0.4, 1.66, 0), f = joint(J, `fore${n}`, `arm${n}`, s * 0.45, 1.34, 0);
    const up = put(a, pill(0.105, 0.24), sleeves, s * 0.43, 1.52, 0); up.rotation.z = s * 0.14;
    put(f, pill(0.09, 0.2), sleeves, s * 0.46, 1.22, 0);
    put(f, ball(0.095, 0.85, 1.1, 1), skin, s * 0.46, 1.02, -0.01);
    const l = joint(J, `leg${n}`, 'hips', s * 0.16, 0.88, 0), k = joint(J, `shin${n}`, `leg${n}`, s * 0.17, 0.47, 0);
    put(l, pill(0.135, 0.26), pants, s * 0.165, 0.7, 0);
    put(k, pill(0.115, 0.22), pants, s * 0.17, 0.33, 0.005);
    put(k, box(0.22, 0.14, 0.38, 0.06), shoes, s * 0.17, 0.075, -0.06);
  }
  p.userData = { joints: J };
  return p;
}
const person = (key, make) => { const p = cast(key, make), sh = blob(0.4); p.add(sh); return p; };
const wear = (...a) => JSON.stringify(a);

export function makePerson(shirt, opts = {}) { return person(wear(shirt, opts), () => body(shirt, opts)); }

export function makeCousin() {
  return person('cugino', () => {
    const p = body(0x2e8b3a, { hair: 0x111111, glasses: true });
    const emblem = canvasTex(128, 128, (c, w, h) => {
      c.fillStyle = '#1d4d22';
      c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill();
      c.fillStyle = '#ffd23f';
      c.beginPath();
      c.moveTo(72, 14); c.lineTo(36, 74); c.lineTo(62, 74); c.lineTo(50, 116);
      c.lineTo(96, 50); c.lineTo(70, 50); c.lineTo(84, 14);
      c.closePath();
      c.fill();
    }).tex;
    const em = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: emblem, transparent: true }));
    em.position.set(0, 1.42, -0.218);
    em.rotation.y = Math.PI;
    p.add(em);
    // Catena d'oro: il cugino ci tiene.
    const chain = mesh(new THREE.TorusGeometry(0.17, 0.02, 8, 20), 0xffd23f, 0, 1.7, -0.14, flat);
    chain.rotation.x = 1.1;
    p.add(chain);
    return p;
  });
}

// Carabiniere di fantasia: divisa scura, banda rossa, bandoliera bianca e berretto. Nessuno stemma vero.
export function makeOfficer() {
  return person('carabiniere', () => {
    const navy = 0x1b2747, red = 0xc8202f, p = body(navy, { pants: navy, hair: navy, shoes: 0x111114 }), J = p.userData.joints;
    p.add(mesh(new THREE.CylinderGeometry(0.4, 0.34, 0.14, 20), navy, 0, 2.34, 0));
    p.add(mesh(box(0.44, 0.04, 0.24, 0.02), 0x111111, 0, 2.24, -0.36, flat));
    p.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 20), red, 0, 2.27, 0, flat));
    for (const z of [-0.222, 0.222]) {
      const band = mesh(new THREE.BoxGeometry(0.1, 0.94, 0.02), 0xf5f5f5, 0, 1.37, z, flat);
      band.rotation.z = z < 0 ? 0.58 : -0.58;
      p.add(band);
    }
    for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
      put(J[`leg${n}`], box(0.02, 0.44, 0.07, 0.008), red, s * 0.298, 0.69, 0, flat);
      put(J[`shin${n}`], box(0.02, 0.34, 0.07, 0.008), red, s * 0.284, 0.32, 0, flat);
    }
    return p;
  });
}

// Carabiniere in borghese: impermeabile, baffi palesemente finti e giornale con due buchi.
export function makeSpy() {
  return person('spia', () => {
    const coat = 0xb89b6a, p = body(coat, { pants: 0x1b2747, hair: 0x1b2747, glasses: true }), J = p.userData.joints;
    put(J.hips, box(0.72, 0.52, 0.46, 0.1), coat, 0, 0.78, 0);
    p.add(mesh(box(0.72, 0.08, 0.46, 0.03), 0x6b4a2a, 0, 1.08, 0, flat));
    p.add(mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 20), 0x5b4630, 0, 2.2, 0), mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.22, 20), 0x5b4630, 0, 2.32, 0));
    for (const s of [-1, 1]) { put(J.head, ball(0.1, 1, 0.42, 0.4), 0xd98a2b, s * 0.08, 1.9, -0.31, flat).rotation.z = -s * 0.3; }
    const paper = label('CORRIERE', 0.62, 0.44, '#f5f0e0', '#1b1420', 20);
    paper.position.set(0.5, 1.3, -0.36);
    paper.rotation.y = Math.PI;
    p.add(paper);
    return p;
  });
}

// Il boss: completo viola, panama, occhiali e catena d'oro. Personaggio di fantasia.
export function makeBoss() {
  return person('boss', () => {
    const suit = 0x5a2a6b, p = body(suit, { pants: 0x4a2058, hair: 0x1a1a1a, glasses: true }), J = p.userData.joints;
    put(J.chest, ball(0.44, 1, 0.95, 0.92), suit, 0, 1.2, -0.1);
    put(J.chest, box(0.16, 0.5, 0.05, 0.02), 0xf7efe0, 0, 1.38, -0.47, flat).rotation.x = -0.12;
    put(J.chest, box(0.07, 0.42, 0.04, 0.02), 0xc42032, 0, 1.38, -0.505, flat).rotation.x = -0.12;
    for (const y of [1.06, 1.18]) put(J.chest, ball(0.025), 0xffd23f, 0.13, y, -0.49, flat);
    p.add(mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.04, 22), 0xf3ead2, 0, 2.2, 0));
    p.add(mesh(new THREE.CylinderGeometry(0.29, 0.33, 0.24, 22), 0xf3ead2, 0, 2.34, 0));
    p.add(mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.07, 22), 0x2b1a30, 0, 2.25, 0, flat));
    const chain = put(J.chest, new THREE.TorusGeometry(0.2, 0.025, 8, 22), 0xffd23f, 0, 1.66, -0.2, flat);
    chain.rotation.x = 0.9;
    put(J.head, box(0.16, 0.035, 0.035, 0.015), 0x1a1a1a, 0, 1.905, -0.3, flat);
    p.scale.setScalar(1.12);
    return p;
  });
}

// Uomo del boss: abito nero e occhiali scuri.
export function makeGoon() {
  return person('scagnozzo', () => {
    const p = body(0x24242a, { pants: 0x1a1a1f, hair: 0x0e0e0e, glasses: true });
    p.add(mesh(box(0.2, 0.5, 0.03, 0.01), 0xf5f5f5, 0, 1.52, -0.208, flat), mesh(box(0.07, 0.46, 0.03, 0.01), 0x0e0e0e, 0, 1.5, -0.222, flat));
    return p;
  });
}

// Il tipo di cliente si riconosce da com'è vestito (CLIENTS in catalog.js). Gli stessi colori servono a chi è al volante (cars.js).
export const CLIENT_WEAR = {
  studente: { shirt: 0x9b59b6, pants: 0x4a6fa5, hair: 0x5b3a1e },
  tirchio: { shirt: 0xb08d57, pants: 0x5d5343, hair: 0x777777, hat: 0x6b5a3a },
  pensionata: { shirt: 0xd98fb0, pants: 0x6d5a7a, hair: 0xd9d9de, glasses: true },
  tassista: { shirt: 0xf5f5f5, pants: 0x23262d, hair: 0x2a1a0e, hat: 0x4a505c },
  pilota: { shirt: 0xd62828, pants: 0xd62828, hair: 0xf5f5f5, hat: 0xf5f5f5 },
  vanitoso: { shirt: 0xff4f9a, pants: 0xf5f5f5, hair: 0xe8c34a, glasses: true },
};
export function makeClient(type) {
  return person(`cliente:${type}`, () => {
    const { shirt, ...w } = CLIENT_WEAR[type], p = body(shirt, { ...w, sleeves: type === 'vanitoso' ? 0xf2c294 : shirt }), J = p.userData.joints, add = (geo, c, x, y, z, o) => { const m = mesh(geo, c, x, y, z, o); p.add(m); return m; };
    if (type === 'studente') {
      add(box(0.5, 0.62, 0.24, 0.09), 0x2ecc71, 0, 1.38, 0.32); add(box(0.34, 0.24, 0.06, 0.03), 0x1f9d55, 0, 1.25, 0.46, flat);
      for (const s of [-1, 1]) add(box(0.07, 0.56, 0.03, 0.01), 0x1f9d55, s * 0.2, 1.48, -0.212, flat);
      add(new THREE.TorusGeometry(0.33, 0.035, 8, 20, Math.PI), 0x222222, 0, 2.06, 0, flat);
      for (const s of [-1, 1]) add(ball(0.085, 0.5, 1, 1), 0xd62828, s * 0.33, 2.02, 0, flat);
    } else if (type === 'tirchio') {
      add(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 20), 0x6b5a3a, 0, 2.2, 0); add(new THREE.CylinderGeometry(0.26, 0.3, 0.24, 20), 0x6b5a3a, 0, 2.33, 0);
      put(J.head, box(0.26, 0.06, 0.06, 0.025), 0x555555, 0, 1.91, -0.3, flat);
      add(box(0.18, 0.1, 0.05, 0.02), 0x3a2a1c, 0.2, 1.15, -0.22, flat);
    } else if (type === 'pensionata') {
      add(ball(0.17), 0xd9d9de, 0, 2.38, 0.1); add(box(0.74, 0.3, 0.5, 0.13), 0x8e6bb0, 0, 1.64, 0);
      put(J.hips, new THREE.CylinderGeometry(0.3, 0.38, 0.46, 18), 0x6d5a7a, 0, 0.74, 0);
      put(J.foreR, box(0.34, 0.26, 0.15, 0.05), 0x6b3f2a, 0.5, 0.84, -0.03); put(J.foreR, new THREE.TorusGeometry(0.1, 0.015, 6, 14), 0x6b3f2a, 0.48, 1.0, -0.03, flat);
    } else if (type === 'tassista') {
      add(box(0.72, 0.84, 0.46, 0.15), 0x23262d, 0, 1.33, 0); add(box(0.16, 0.66, 0.03, 0.01), 0xf5f5f5, 0, 1.38, -0.228, flat);
      add(new THREE.CylinderGeometry(0.34, 0.36, 0.13, 20), 0x4a505c, 0, 2.24, 0); add(box(0.4, 0.04, 0.22, 0.02), 0x4a505c, 0, 2.18, -0.34, flat);
    } else if (type === 'pilota') { // tuta e casco
      add(box(0.14, 0.86, 0.44, 0.03), 0xffffff, 0, 1.35, 0, flat); add(ball(0.39), 0xffffff, 0, 2.05, 0.03); add(box(0.56, 0.17, 0.2, 0.07), 0x12305a, 0, 2.05, -0.28, flat);
      add(new THREE.TorusGeometry(0.392, 0.03, 6, 26), 0xd62828, 0, 2.05, 0.03, flat).rotation.y = Math.PI / 2;
    } else { // vanitoso: ciuffo, camicia aperta, catena e borsello
      add(ball(0.2, 1.1, 0.62, 0.9), 0xe8c34a, 0, 2.36, -0.14); add(box(0.2, 0.34, 0.03, 0.01), 0xf2c294, 0, 1.58, -0.212, flat);
      const ch = put(J.chest, new THREE.TorusGeometry(0.14, 0.018, 8, 20), 0xffd23f, 0, 1.66, -0.16, flat); ch.rotation.x = 0.9;
      add(box(0.3, 0.22, 0.1, 0.04), 0x8a4b23, 0.36, 1.02, -0.16); const strap = add(box(0.05, 0.98, 0.02, 0.008), 0x8a4b23, 0, 1.38, -0.225, flat); strap.rotation.z = 0.62;
    }
    return p;
  });
}

export function makeStaff(role) {
  return person(`staff:${role}`, () => {
    const cashier = role === 'cassiere';
    const p = body(cashier ? 0xf5f5f5 : 0xe0a030, { pants: cashier ? 0x23262d : 0x4a5a3a, hair: cashier ? 0x7a2e12 : 0x1a1a1a }), J = p.userData.joints;
    p.add(mesh(box(0.54, 0.62, 0.04, 0.02), cashier ? 0xd62828 : 0x5b4630, 0, 1.28, -0.215, flat));
    put(J.hips, box(0.52, 0.42, 0.04, 0.02), cashier ? 0xd62828 : 0x5b4630, 0, 0.8, -0.215, flat);
    if (cashier) put(J.head, ball(0.15), 0x7a2e12, 0, 2.22, 0.24);
    else p.add(mesh(new THREE.CylinderGeometry(0.33, 0.35, 0.14, 20), 0xd62828, 0, 2.24, 0), mesh(box(0.4, 0.04, 0.24, 0.02), 0xd62828, 0, 2.19, -0.36, flat));
    return p;
  });
}

// ---------- movimento delle persone ----------
// Da chiamare a ogni frame dopo aver spostato il personaggio: capisce da solo quanto corre e dove si gira.
// hold: ha qualcosa in mano. talk: sta parlando, quindi gesticola. look: punto verso cui girare la testa.
export function animate(obj, dt, { hold = false, talk = false, look = null } = {}) {
  const u = obj.userData, A = u.anim, B = u.bones;
  if (!A || dt <= 0) return;
  if (B.tail0) return animateCat(obj, dt);
  const far = Math.hypot(obj.position.x - A.x, obj.position.z - A.z), yaw = obj.rotation.y;
  A.x = obj.position.x; A.z = obj.position.z;
  if (A.yaw === null) A.yaw = yaw;
  const ease = (r) => 1 - Math.exp(-dt * r);
  A.v += ((far > 2 ? 0 : far / dt) - A.v) * ease(12);
  const speed = A.v, run = clamp((speed - 4.9) / 1.6, 0, 1);
  // Passo lungo quanto la velocità: i piedi non scivolano.
  const stride = clamp(0.9 + 0.42 * speed, 1.1, 3.1);
  A.phase = (A.phase + (speed * dt * 2 * Math.PI) / stride) % (Math.PI * 2);
  A.t += dt;
  A.amt += ((speed > 0.15 ? 1 : 0) - A.amt) * ease(9);
  A.hold += ((hold ? 1 : 0) - A.hold) * ease(9);
  A.talk += ((talk ? 1 : 0) - A.talk) * ease(7);
  // Il corpo segue la direzione con un attimo di ritardo, invece di scattare.
  A.yaw += turn(yaw - A.yaw) * ease(11);
  const lag = turn(A.yaw - yaw), sw = Math.min(0.78, Math.asin(Math.min(0.72, stride / 3.5))) * A.amt, s = Math.sin(A.phase), idle = 1 - A.amt, breath = Math.sin(A.t * 1.7);
  const gy = look ? clamp(turn(Math.atan2(obj.position.x - look.x, obj.position.z - look.z) - A.yaw), -1, 1) : 0;
  A.look += ((Math.abs(gy) >= 1 ? 0 : gy) * idle - A.look) * ease(5);

  B.hips.position.y = u.rest.hips.y + A.amt * (0.028 + 0.03 * run) * (Math.cos(2 * A.phase) - 0.6) + idle * breath * 0.004;
  B.hips.rotation.set(0, lag + s * 0.07 * A.amt, idle * Math.sin(A.t * 0.55) * 0.018);
  B.chest.rotation.set(-0.03 * A.amt - 0.2 * run + idle * breath * 0.012, -s * 0.16 * A.amt, -idle * Math.sin(A.t * 0.55) * 0.02);
  B.head.rotation.set(0.14 * run + A.talk * Math.sin(A.t * 7) * 0.06, s * 0.08 * A.amt + A.look - lag * 0.5, A.talk * Math.sin(A.t * 4.1) * 0.07);
  for (const [n, k] of [['L', 1], ['R', -1]]) {
    const c = Math.sin(A.phase + (k > 0 ? 0 : Math.PI)), lift = Math.max(0, Math.cos(A.phase + (k > 0 ? 0 : Math.PI) + 0.3));
    B[`leg${n}`].rotation.x = c * sw + 0.12 * run;
    B[`shin${n}`].rotation.x = -A.amt * (0.12 + (0.75 + 0.55 * run) * lift);
    const swing = -c * sw * 0.85, free = 1 - A.hold;
    B[`arm${n}`].rotation.set(free * (swing + idle * breath * 0.02) + A.hold * 0.85, 0, -k * (0.05 + idle * 0.02 * breath) * free + k * 0.12 * A.hold);
    B[`fore${n}`].rotation.set(free * (0.16 + A.amt * 0.2 + run * 1.15 + Math.max(0, swing) * 0.35) + A.hold * 0.75, 0, 0);
  }
  // Mani che parlano: la destra sale con le dita a pigna, la sinistra dà ragione.
  if (A.talk > 0.01 && A.hold < 0.5) {
    const w = Math.sin(A.t * 8.5), k = A.talk;
    B.armR.rotation.x += (0.55 - B.armR.rotation.x) * k; B.armR.rotation.z += 0.2 * k;
    B.foreR.rotation.x += (1.55 + w * 0.3 - B.foreR.rotation.x) * k;
    B.armL.rotation.x += (0.2 - B.armL.rotation.x) * k; B.foreL.rotation.x += (0.9 - w * 0.16 - B.foreL.rotation.x) * k;
  }
  A.blink -= dt;
  if (A.blink < -0.13) A.blink = 1.5 + Math.random() * 4;
  B.eyes.scale.y = A.blink < 0 ? 0.12 : 1;
}

// ---------- gatto Fanta ----------
// Arancione a strisce, petto e zampe chiare. gold: la statua da mettere in cortile.
export function makeCat(gold = false) {
  const c = cast(gold ? 'statua' : 'gatto', () => {
    const p = new THREE.Group(), J = {}, paint = (k) => (gold ? [0xffd23f, 0xe0b22a, 0xfff0a8][k] : [0xff8a2b, 0xd9641a, 0xfff1dc][k]), OR = paint(0), ST = paint(1), WH = paint(2), INK = gold ? 0x9a7414 : 0x1b1420;
    p.add(joint(J, 'chest', null, 0, 0.36, 0.16));
    joint(J, 'head', 'chest', 0, 0.5, -0.24);
    joint(J, 'eyes', 'head', 0, 0.65, -0.47);
    put(J.chest, pill(0.165, 0.3), OR, 0, 0.37, 0.02).rotation.x = Math.PI / 2;
    put(J.chest, ball(0.15, 0.94, 1, 0.9), WH, 0, 0.35, -0.16, flat);
    for (const z of [-0.06, 0.06, 0.18]) put(J.chest, new THREE.TorusGeometry(0.155, 0.018, 6, 16, Math.PI), ST, 0, 0.375, z, flat);
    put(J.head, ball(0.19, 1.08, 0.94, 0.95), OR, 0, 0.63, -0.3);
    put(J.head, ball(0.1, 1.15, 0.72, 0.75), WH, 0, 0.575, -0.44, flat);
    put(J.head, ball(0.026, 1.2, 0.8, 1), gold ? INK : 0xff7aa2, 0, 0.603, -0.514, flat);
    for (const x of [-0.05, 0, 0.05]) put(J.head, box(0.018, 0.014, 0.11, 0.006), ST, x, 0.806, -0.32, flat);
    for (const s of [-1, 1]) {
      const ear = put(J.head, new THREE.ConeGeometry(0.078, 0.17, 10), OR, s * 0.118, 0.825, -0.27); ear.rotation.z = -s * 0.22; ear.scale.z = 0.6;
      const inn = put(J.head, new THREE.ConeGeometry(0.045, 0.11, 8), gold ? ST : 0xffb3c4, s * 0.118, 0.812, -0.295, flat); inn.rotation.z = -s * 0.22; inn.scale.z = 0.5;
      put(J.eyes, ball(0.046, 0.85, 1.1, 0.55), gold ? WH : 0xb7e36a, s * 0.082, 0.655, -0.462, flat);
      put(J.eyes, ball(0.03, 0.5, 1.25, 0.6), INK, s * 0.08, 0.655, -0.483, flat);
      for (const k of [-0.25, 0.1]) { const w = put(J.head, box(0.19, 0.007, 0.007, 0.003), WH, s * 0.17, 0.575 + k * 0.05, -0.46, flat); w.rotation.z = s * k; w.rotation.y = s * 0.25; }
      for (const [z, n] of [[-0.14, 'F'], [0.2, 'B']]) {
        const l = joint(J, `${n}${s < 0 ? 'L' : 'R'}`, 'chest', s * 0.09, 0.3, z);
        put(l, pill(n === 'B' ? 0.062 : 0.05, 0.16), OR, s * 0.09, 0.19, z);
        put(l, ball(0.062, 1, 0.72, 1.25), WH, s * 0.09, 0.048, z - 0.018);
      }
    }
    // Coda a segmenti: ondeggia da sola.
    let prev = 'chest';
    for (let i = 0; i < 6; i++) { const t = joint(J, `tail${i}`, prev, 0, 0.42 + i * 0.012, 0.32 + i * 0.085); put(t, pill(0.047 - i * 0.003, 0.085), i % 2 ? ST : OR, 0, 0.424 + i * 0.012, 0.36 + i * 0.085, { outline: i % 2 === 0 }).rotation.x = Math.PI / 2; prev = `tail${i}`; }
    p.userData = { joints: J };
    return p;
  });
  c.userData.anim.sit = gold ? 1 : 0;
  c.userData.sit = gold;
  animateCat(c, 1e-3);
  return c;
}

// userData.sit: seduto. userData.still: in auto, niente passi.
function animateCat(obj, dt) {
  const u = obj.userData, A = u.anim, B = u.bones, ease = (r) => 1 - Math.exp(-dt * r);
  const far = u.still ? 0 : Math.hypot(obj.position.x - A.x, obj.position.z - A.z);
  A.x = obj.position.x; A.z = obj.position.z;
  if (A.yaw === null) A.yaw = obj.rotation.y;
  A.v += ((far > 2 ? 0 : far / dt) - A.v) * ease(12);
  A.t += dt;
  A.amt += ((A.v > 0.1 ? 1 : 0) - A.amt) * ease(10);
  A.sit += ((u.sit ? 1 : 0) - A.sit) * ease(7);
  A.yaw += turn(obj.rotation.y - A.yaw) * ease(9);
  const stride = clamp(0.35 + 0.22 * A.v, 0.4, 1.1), q = A.sit, sw = clamp(0.45 + 0.12 * A.v, 0, 0.85) * A.amt;
  A.phase = (A.phase + (A.v * dt * 2 * Math.PI) / stride) % (Math.PI * 2);
  const ph = A.phase, lift = 0.72 * q, lag = turn(A.yaw - obj.rotation.y);
  B.chest.position.y = u.rest.chest.y - 0.13 * q + Math.abs(Math.sin(ph)) * 0.03 * A.amt;
  B.chest.rotation.set(lift + Math.sin(ph * 2) * 0.05 * A.amt, lag, Math.sin(ph) * 0.04 * A.amt);
  B.head.rotation.set(-lift * 0.92 + Math.sin(A.t * 1.3) * 0.03 - Math.sin(ph * 2) * 0.05 * A.amt, Math.sin(A.t * 0.6) * 0.32 * q - lag * 0.5, Math.sin(A.t * 0.43) * 0.06);
  // Al passo le zampe si muovono in diagonale; da seduto quelle davanti restano dritte e quelle dietro si piegano.
  for (const [n, k] of [['FL', 0], ['BR', 0.35], ['FR', Math.PI], ['BL', Math.PI + 0.35]]) {
    const front = n[0] === 'F';
    B[n].rotation.x = Math.sin(ph + k) * sw + (front ? -lift : q * 0.62);
    B[n].scale.y = front ? 1 + 0.3 * q : 1 - 0.3 * q;
  }
  for (let i = 0; i < 6; i++) B[`tail${i}`].rotation.set(-(i < 2 ? 0.5 : 0.2) * (1 - q) - (i === 0 ? lift * 0.9 : 0) - 0.04 * q * i, Math.sin(A.t * 2.1 - i * 0.55) * (0.1 + 0.05 * i) + q * 0.3, 0);
  A.blink -= dt;
  if (A.blink < -0.12) A.blink = 2 + Math.random() * 4;
  B.eyes.scale.y = A.blink < 0 ? 0.1 : 1;
}
