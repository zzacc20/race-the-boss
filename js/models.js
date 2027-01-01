import * as THREE from 'three';

// Contorno cartoon: guscio scuro rovesciato sotto ogni mesh.
const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x1b1420, side: THREE.BackSide });

export function mesh(geom, color, x = 0, y = 0, z = 0, opts = {}) {
  const { outline = true, ...mopts } = opts;
  const m = new THREE.Mesh(geom, new THREE.MeshToonMaterial({ color, ...mopts }));
  m.position.set(x, y, z);
  if (outline) {
    const o = new THREE.Mesh(geom, OUTLINE);
    o.scale.setScalar(1.045);
    m.add(o);
  }
  return m;
}

// Unisce le mesh ferme di un gruppo in due sole (colori e contorni): il cortile pieno di auto resta fluido.
// Restano separate le parti con disegni, trasparenti, luminose o nascoste.
export function bake(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const solid = [], lines = [];
  root.traverseVisible((o) => {
    const m = o.material;
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(m) || m.map || m.transparent) return;
    if (m === OUTLINE) lines.push(o);
    else if (!m.emissive || m.emissive.getHex() === 0) solid.push(o);
  });
  const merge = (list, colored) => {
    const pos = [], nor = [], col = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(), mx = new THREE.Matrix4();
    for (const o of list) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
      mx.multiplyMatrices(inv, o.matrixWorld);
      nm.getNormalMatrix(mx);
      const p = g.attributes.position, n = g.attributes.normal, c = o.material.color;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(mx);
        pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
        nor.push(v.x, v.y, v.z);
        if (colored) col.push(c.r, c.g, c.b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    if (colored) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };
  const a = solid.length && new THREE.Mesh(merge(solid, true), new THREE.MeshToonMaterial({ vertexColors: true }));
  const b = lines.length && new THREE.Mesh(merge(lines, false), OUTLINE);
  for (const o of [...lines, ...solid]) o.removeFromParent();
  if (a) root.add(a);
  if (b) root.add(b);
  return root;
}

export function blob(r) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(r, 18),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  return m;
}

export function canvasTex(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (draw) draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, tex };
}

// ---------- auto ----------
// Origine a terra, il muso guarda verso -z.
export function makeCar(color, opts = {}) {
  const car = new THREE.Group();
  const add = (g, c, x, y, z, o) => {
    const m = mesh(g, c, x, y, z, o);
    car.add(m);
    return m;
  };
  const body = add(new THREE.BoxGeometry(2.0, 0.75, 4.2), color, 0, 0.75, 0);
  add(new THREE.BoxGeometry(1.7, 0.62, 2.1), 0xa8dcff, 0, 1.45, 0.3);
  const engine = add(new THREE.BoxGeometry(1.3, 0.2, 1.0), 0x3b434d, 0, 1.28, -1.3);
  for (const x of [-0.65, 0.65]) {
    add(new THREE.SphereGeometry(0.16, 10, 8), 0xfff3b0, x, 0.85, -2.12, { emissive: 0xffe680, emissiveIntensity: 0.6 });
    add(new THREE.BoxGeometry(0.36, 0.18, 0.08), 0xff3344, x, 0.85, 2.12);
  }
  const exhaust = add(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 10), 0x9aa0a6, 0.55, 0.38, 2.28);
  exhaust.rotation.x = Math.PI / 2;
  const turbo = add(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 12), 0xff8a2b, 1.02, 0.95, -0.6);
  turbo.rotation.z = Math.PI / 2;
  const spoiler = add(new THREE.BoxGeometry(1.9, 0.12, 0.45), 0x222222, 0, 1.45, 2.0);
  const horn = add(new THREE.BoxGeometry(0.5, 0.22, 0.3), 0xffd84a, 0.45, 1.72, 0.6);

  const wheels = [];
  for (const [x, z] of [[-1.05, -1.3], [1.05, -1.3], [-1.05, 1.3], [1.05, 1.3]]) {
    const w = new THREE.Group();
    w.position.set(x, 0.45, z);
    const tyre = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.4, 14), 0x1d1d1d);
    tyre.rotation.z = Math.PI / 2;
    const rim = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.42, 10), 0xd9dde2, 0, 0, 0, { outline: false });
    rim.rotation.z = Math.PI / 2;
    const disc = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.44, 8), 0xe0523a, 0, 0, 0, { outline: false });
    disc.rotation.z = Math.PI / 2;
    w.add(tyre, rim, disc);
    car.add(w);
    wheels.push(w);
  }

  let bar = null;
  if (opts.police) {
    const a = add(new THREE.BoxGeometry(0.45, 0.2, 0.3), 0xff2a2a, -0.25, 1.98, 0.3, { emissive: 0xff2a2a, emissiveIntensity: 0.6 });
    const b = add(new THREE.BoxGeometry(0.45, 0.2, 0.3), 0x2a7bff, 0.25, 1.98, 0.3, { emissive: 0x2a7bff, emissiveIntensity: 0.6 });
    bar = [a, b];
  }

  const sh = blob(1.1);
  sh.scale.set(1, 2.1, 1);
  car.add(sh);

  const setParts = (s) => {
    const tiers = [0x2a2a2a, 0x4c5a6b, 0x3d7bd1, 0xf0b429];
    engine.material.color.set(tiers[s.motore] ?? tiers[0]);
    body.position.y = s.sospensioni === 0 ? 0.6 : 0.75;
    exhaust.material.color.set(s.marmitta ? 0xc8ccd2 : 0x444444);
    wheels.forEach((w) => {
      w.children[2].visible = s.freni > 0;
      w.children[1].material.color.set([0xd9dde2, 0xaab0b6, 0x3d7bd1, 0xf0b429][s.cerchi || 0]);
    });
    turbo.visible = spoiler.visible = s.turbo > 0;
    horn.visible = !!s.clacson;
    // Le versioni più forti dei pezzi del cugino si vedono: sono più grosse.
    turbo.scale.setScalar(1 + 0.25 * Math.max(0, s.turbo - 1));
    horn.scale.setScalar(1 + 0.45 * Math.max(0, s.clacson - 1));
    horn.position.y = 1.61 + 0.11 * horn.scale.y;
    car.userData.smoking = s.motore === 0;
  };

  car.userData = { body, engine, wheels, bar, setParts, smoking: false };
  return car;
}

// Telo grigio: figlio dell'auto da corsa, visibile quando è coperta.
export function makeCover() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(2.55, 1.15, 4.75), 0x9a958a, 0, 0.72, 0.05));
  g.add(mesh(new THREE.BoxGeometry(2.0, 0.62, 2.5), 0xa8a397, 0, 1.55, 0.35));
  for (const z of [-1.5, 1.6]) g.add(mesh(new THREE.BoxGeometry(2.62, 1.18, 0.1), 0xc26a3a, 0, 0.73, z, { outline: false }));
  g.visible = false;
  return g;
}

// ---------- persone ----------
export function makePerson(shirt, opts = {}) {
  const { pants = 0x2b3a55, skin = 0xf2c294, hair = 0x2a1a0e, glasses = false } = opts;
  const p = new THREE.Group();
  p.add(mesh(new THREE.BoxGeometry(0.7, 0.85, 0.42), shirt, 0, 1.35, 0));
  p.add(mesh(new THREE.SphereGeometry(0.3, 16, 12), skin, 0, 2.0, 0));
  p.add(mesh(new THREE.SphereGeometry(0.33, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hair, 0, 2.06, -0.02));
  if (glasses) p.add(mesh(new THREE.BoxGeometry(0.46, 0.1, 0.05), 0x111111, 0, 2.02, -0.3, { outline: false }));

  const armL = new THREE.Group();
  armL.position.set(-0.47, 1.72, 0);
  armL.add(mesh(new THREE.BoxGeometry(0.2, 0.75, 0.22), shirt, 0, -0.36, 0));
  const armR = new THREE.Group();
  armR.position.set(0.47, 1.72, 0);
  armR.add(mesh(new THREE.BoxGeometry(0.2, 0.75, 0.22), shirt, 0, -0.36, 0));
  const legL = new THREE.Group();
  legL.position.set(-0.18, 0.85, 0);
  legL.add(mesh(new THREE.BoxGeometry(0.26, 0.85, 0.28), pants, 0, -0.42, 0));
  const legR = new THREE.Group();
  legR.position.set(0.18, 0.85, 0);
  legR.add(mesh(new THREE.BoxGeometry(0.26, 0.85, 0.28), pants, 0, -0.42, 0));
  p.add(armL, armR, legL, legR, blob(0.4));
  p.userData = { armL, armR, legL, legR };
  return p;
}

export function setWalkPose(obj, phase, amt) {
  const u = obj.userData;
  if (!u || !u.legL) return;
  const s = Math.sin(phase) * amt;
  u.legL.rotation.x = s * 0.6;
  u.legR.rotation.x = -s * 0.6;
  u.armL.rotation.x = -s * 0.5;
  u.armR.rotation.x = s * 0.5;
}

export function makeCousin() {
  const p = makePerson(0x2e8b3a, { hair: 0x111111, glasses: true });
  const emblem = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#1d4d22';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffd23f';
    c.beginPath();
    c.moveTo(72, 14); c.lineTo(36, 74); c.lineTo(62, 74); c.lineTo(50, 116);
    c.lineTo(96, 50); c.lineTo(70, 50); c.lineTo(84, 14);
    c.closePath();
    c.fill();
  }).tex;
  const em = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: emblem }));
  em.position.set(0, 1.4, -0.216);
  em.rotation.y = Math.PI;
  p.add(em);
  return p;
}

// Carabiniere di fantasia: divisa scura, banda rossa, bandoliera bianca e berretto. Nessuno stemma vero.
export function makeOfficer() {
  const navy = 0x1b2747, red = 0xc8202f;
  const p = makePerson(navy, { pants: navy, hair: navy });
  p.add(mesh(new THREE.CylinderGeometry(0.4, 0.34, 0.14, 16), navy, 0, 2.34, 0));
  p.add(mesh(new THREE.BoxGeometry(0.44, 0.04, 0.24), 0x111111, 0, 2.24, -0.36, { outline: false }));
  p.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 16), red, 0, 2.27, 0, { outline: false }));
  for (const z of [-0.222, 0.222]) {
    const band = mesh(new THREE.BoxGeometry(0.1, 1.02, 0.02), 0xf5f5f5, 0, 1.35, z, { outline: false });
    band.rotation.z = z < 0 ? 0.62 : -0.62;
    p.add(band);
  }
  for (const [leg, x] of [[p.userData.legL, -0.135], [p.userData.legR, 0.135]]) {
    leg.add(mesh(new THREE.BoxGeometry(0.02, 0.85, 0.08), red, x, -0.42, 0, { outline: false }));
  }
  return p;
}

// Il boss: completo viola, panama, occhiali e catena d'oro. Personaggio di fantasia.
export function makeBoss() {
  const p = makePerson(0x5a2a6b, { pants: 0x4a2058, hair: 0x1a1a1a, glasses: true });
  p.add(mesh(new THREE.SphereGeometry(0.44, 16, 12), 0x5a2a6b, 0, 1.2, -0.12));
  p.add(mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.04, 18), 0xf3ead2, 0, 2.2, 0));
  p.add(mesh(new THREE.CylinderGeometry(0.29, 0.33, 0.24, 18), 0xf3ead2, 0, 2.34, 0));
  p.add(mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.07, 18), 0x2b1a30, 0, 2.25, 0, { outline: false }));
  const chain = mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 20), 0xffd23f, 0, 1.68, -0.24, { outline: false });
  chain.rotation.x = 0.35;
  p.add(chain);
  p.scale.setScalar(1.12);
  return p;
}

// Uomo del boss: abito nero e occhiali scuri.
export function makeGoon() {
  const p = makePerson(0x24242a, { pants: 0x1a1a1f, hair: 0x0e0e0e, glasses: true });
  p.add(mesh(new THREE.BoxGeometry(0.12, 0.5, 0.02), 0xf5f5f5, 0, 1.5, -0.222, { outline: false }));
  return p;
}

export function makeCrutches() {
  const g = new THREE.Group();
  for (const x of [-0.66, 0.66]) {
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 8), 0xc9ccd1, x, 0.75, -0.12));
    g.add(mesh(new THREE.BoxGeometry(0.1, 0.06, 0.26), 0x444444, x, 1.5, -0.12, { outline: false }));
  }
  g.visible = false;
  return g;
}

export function makeExtinguisher() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 12), 0xd62828, 0.5, 1.0, -0.3));
  g.add(mesh(new THREE.ConeGeometry(0.07, 0.22, 10), 0x222222, 0.5, 1.28, -0.42, { outline: false }));
  g.visible = false;
  return g;
}

// Pesce sul banco, appoggiato su un fianco.
export function makeFish() {
  const g = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(0.3, 14, 10), 0x8fb3c4, 0, 0.06, 0);
  body.scale.set(1.5, 0.28, 0.62);
  const tail = mesh(new THREE.ConeGeometry(0.2, 0.3, 4), 0x6d93a6, 0.58, 0.06, 0);
  tail.rotation.z = Math.PI / 2;
  tail.scale.z = 0.35;
  g.add(body, tail, mesh(new THREE.SphereGeometry(0.035, 8, 6), 0x111111, -0.3, 0.13, 0.05, { outline: false }));
  g.visible = false;
  return g;
}

// Vetrina del negozio, da mettere a cavallo del muro. setBroken(true) mostra il vetro rotto.
export function makeWindow() {
  const pane = (broken) => canvasTex(220, 160, (c, w, h) => {
    c.fillStyle = '#a9dcf2';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.beginPath(); c.moveTo(30, h); c.lineTo(90, 0); c.lineTo(125, 0); c.lineTo(65, h); c.fill();
    if (!broken) return;
    const cx = 118, cy = 78;
    c.fillStyle = '#1b1420';
    c.beginPath();
    for (let i = 0; i < 14; i++) {
      const r = i % 2 ? 22 : 52, a = (i / 14) * Math.PI * 2;
      c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    c.fill();
    c.strokeStyle = '#f5fbff';
    c.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + 0.2;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30); c.lineTo(cx + Math.cos(a) * 140, cy + Math.sin(a) * 140); c.stroke();
    }
  }).tex;
  const whole = pane(false), broken = pane(true);
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(2.4, 1.8, 0.46), 0x1f6f8b, 0, 1.9, 0));
  const mat = new THREE.MeshBasicMaterial({ map: whole });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), mat);
    m.position.set(0, 1.9, s * 0.245);
    if (s < 0) m.rotation.y = Math.PI;
    g.add(m);
  }
  g.userData.setBroken = (b) => { mat.map = b ? broken : whole; };
  return g;
}

export function makeFire() {
  const g = new THREE.Group();
  for (const [x, z, h, c] of [[0, 0, 1.7, 0xff6a1f], [0.35, 0.15, 1.1, 0xff8f1f], [-0.32, 0.1, 1.2, 0xff8f1f], [0.05, -0.3, 1.0, 0xff8f1f], [0, 0, 1.0, 0xffe066]]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(c === 0xffe066 ? 0.42 : 0.34, h, 9), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.92 }));
    f.position.set(x, h / 2, z);
    g.add(f);
  }
  return g;
}

// ---------- gatto Fanta ----------
export function makeCat() {
  const c = new THREE.Group();
  const orange = 0xff8a2b;
  c.add(mesh(new THREE.SphereGeometry(0.28, 16, 12), orange, 0, 0.3, 0));
  c.add(mesh(new THREE.SphereGeometry(0.2, 16, 12), orange, 0, 0.62, -0.22));
  for (const x of [-0.12, 0.12]) {
    c.add(mesh(new THREE.ConeGeometry(0.08, 0.18, 8), orange, x, 0.86, -0.22));
    c.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), 0x111111, x * 0.6, 0.66, -0.41, { outline: false }));
  }
  c.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), 0xff7aa2, 0, 0.6, -0.43, { outline: false }));
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.2, 0.3), new THREE.Vector3(0, 0.3, 0.6),
    new THREE.Vector3(0, 0.75, 0.65), new THREE.Vector3(0, 0.95, 0.45),
  ]);
  c.add(mesh(new THREE.TubeGeometry(curve, 12, 0.06, 8), orange, 0, 0, 0));
  return c;
}

// ---------- arredo officina ----------
// Tablet in mano a un giocatore: lo vedono gli altri quando lo sta usando.
export function makeTablet(color) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.62, 0.44, 0.04), 0x17132b));
  g.add(mesh(new THREE.BoxGeometry(0.54, 0.36, 0.01), 0x9fe3ff, 0, 0, 0.025, { outline: false, emissive: 0x5cc8ff, emissiveIntensity: 0.6 }));
  g.add(mesh(new THREE.BoxGeometry(0.64, 0.06, 0.05), color, 0, -0.22, 0, { outline: false }));
  g.position.set(0, 1.5, -0.55);
  g.rotation.x = -0.5;
  g.visible = false;
  return g;
}

// Cartello con una scritta, da appoggiare davanti a un mobile.
function label(text, w, h, bg, fg, size) {
  const { tex } = canvasTex(Math.round(w * 200), Math.round(h * 200), (c, cw, ch) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = fg;
    c.font = `bold ${size}px "Trebuchet MS", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, cw / 2, ch / 2 + 2);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}

// Banco del negozio, fronte verso +z: bancone a doghe, registratore di cassa e mobile alle spalle.
// Tra banco e mobile c'è il posto di chi batte gli scontrini.
export function makeCounter() {
  const g = new THREE.Group(), solid = new THREE.Group();
  const add = (geo, c, x, y, z, o) => { const m = mesh(geo, c, x, y, z, o); solid.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const flat = { outline: false };
  const TEAL = 0x17566e, WOOD = 0xc98b4e, TOP = 0xfbf3df, DARK = 0x23262d;
  // Bancone.
  add(box(3.3, 0.12, 0.85), DARK, 0, 0.06, -0.03, flat);
  add(box(3.4, 0.88, 0.9), TEAL, 0, 0.56, 0);
  for (let i = 0; i < 13; i++) add(box(0.17, 0.72, 0.05), i % 2 ? WOOD : 0xb87a40, -1.5 + i * 0.25, 0.54, 0.47, flat);
  add(box(3.42, 0.05, 0.07), 0xffd23f, 0, 0.95, 0.47, flat);
  add(box(3.62, 0.09, 1.16), TOP, 0, 1.045, 0.02);
  // Registratore: cassetto, corpo inclinato con i tasti, schermo per chi batte e display per il cliente.
  add(box(0.78, 0.14, 0.62), 0x3a3f49, -0.55, 1.16, 0);
  add(box(0.3, 0.035, 0.02), 0xd0d3d6, -0.55, 1.16, 0.32, flat);
  const body = add(box(0.66, 0.16, 0.42), 0xd62828, -0.55, 1.33, -0.05);
  body.rotation.x = -0.28;
  for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) {
    const key = add(box(0.085, 0.03, 0.07), i === 3 ? 0xffd23f : 0xf5f0e0, -0.75 + i * 0.13, 1.4 + k * 0.03, -0.17 + k * 0.1, flat);
    key.rotation.x = -0.28;
  }
  add(box(0.06, 0.34, 0.06), DARK, -0.55, 1.55, 0.14, flat);
  add(box(0.56, 0.3, 0.06), DARK, -0.55, 1.79, 0.15);
  // Lettore di carte, scontrino che esce, barattolo delle mance.
  const pos = add(box(0.17, 0.06, 0.27), DARK, -1.25, 1.13, 0.3);
  pos.rotation.x = 0.2;
  add(box(0.12, 0.012, 0.1), 0x8ff0b0, -1.25, 1.175, 0.25, flat);
  add(box(0.24, 0.17, 0.26), 0x4a505c, 0.08, 1.17, -0.1);
  add(box(0.15, 0.2, 0.015), 0xffffff, 0.08, 1.34, -0.05, flat);
  add(new THREE.CylinderGeometry(0.1, 0.085, 0.22, 14), 0xa9dcf2, 0.95, 1.2, 0.25);
  add(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 12), 0xf1c40f, 0.95, 1.15, 0.25, flat);
  // Espositore con i profumini.
  add(box(0.5, 0.05, 0.3), WOOD, 1.38, 1.11, 0.2);
  for (let i = 0; i < 4; i++) add(new THREE.ConeGeometry(0.06, 0.2, 5), [0x2ecc71, 0xe74c3c, 0x3498db, 0xf1c40f][i], 1.2 + i * 0.12, 1.23, 0.2, flat);
  // Mobile alle spalle, ordinato: barattoli sotto, flaconi in mezzo, scatole in alto.
  const B = -2.2;
  add(box(3.4, 2.3, 0.08), 0x0f4256, 0, 1.15, B - 0.2);
  for (const x of [-1.68, 0, 1.68]) add(box(0.07, 2.3, 0.45), TEAL, x, 1.15, B);
  add(box(3.44, 0.1, 0.5), TEAL, 0, 0.05, B);
  for (const y of [0.72, 1.3, 1.88]) add(box(3.36, 0.06, 0.42), WOOD, 0, y, B + 0.01, flat);
  add(box(3.44, 0.1, 0.52), TEAL, 0, 2.32, B);
  for (let i = 0; i < 10; i++) {
    const x = -1.5 + i * 0.3 + (i > 4 ? 0.3 : 0);
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.3, 12), i < 5 ? 0xe67e22 : 0x2a9d8f, x, 0.25, B + 0.04, flat);
    add(box(0.16, 0.34, 0.14), i < 5 ? 0x3498db : 0xf1c40f, x, 0.92, B + 0.04, flat);
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 8), DARK, x, 1.12, B + 0.04, flat);
    add(box(0.24, 0.28, 0.2), i % 2 ? 0xf3ead2 : 0xd62828, x, 1.47, B + 0.04, flat);
  }
  g.add(bake(solid));
  const sign = label('CASSA', 2.1, 0.5, '#d62828', '#ffd23f', 74);
  sign.position.set(0, 2.66, B + 0.1);
  const back = mesh(box(2.2, 0.6, 0.08), 0x17132b, 0, 2.66, B + 0.05);
  const total = label('€ 0,00', 0.48, 0.22, '#0d1b12', '#7dff9a', 24);
  total.position.set(-0.55, 1.79, 0.185);
  const screen = label('● ● ●', 0.48, 0.22, '#12305a', '#9fe3ff', 20);
  screen.position.set(-0.55, 1.79, 0.115);
  screen.rotation.y = Math.PI;
  g.add(back, sign, total, screen);
  return g;
}

// Il boss in posa da calendario: mutandoni di pizzo della nonna, canottiera a fiori, bigodini e ciabatte.
function drawBossPose(c, ink, page) {
  c.fillStyle = '#ffc9da';
  c.fillRect(0, 0, 420, 600);
  c.fillStyle = '#ffffff66';
  for (let y = 0; y < 9; y++) for (let x = 0; x < 7; x++) { c.beginPath(); c.arc(30 + x * 62 + (y % 2) * 31, 30 + y * 62, 9, 0, Math.PI * 2); c.fill(); }
  const skin = '#e9b48a', dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  const oval = (x, y, a, b, col, rot = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, rot, 0, Math.PI * 2); c.fill(); };
  c.save();
  if (page % 2) { c.translate(420, 0); c.scale(-1, 1); }   // ogni pagina cambia lato
  // Gambe pelose e ciabatte con il pompon.
  for (const [x, t] of [[172, 0.1], [248, -0.16]]) {
    oval(x, 330, 21, 52, skin, t);
    c.strokeStyle = '#5b3a1e'; c.lineWidth = 2;
    for (let k = 0; k < 9; k++) { c.beginPath(); c.moveTo(x - 12 + (k % 3) * 11, 305 + k * 6); c.lineTo(x - 7 + (k % 3) * 11, 311 + k * 6); c.stroke(); }
    oval(x + 6, 383, 32, 12, '#ff4f9a'); dot(x + 20, 374, 10, '#fff');
  }
  // Mutandoni fino al ginocchio, con il pizzo in fondo.
  c.fillStyle = '#fffdf8';
  c.beginPath(); c.moveTo(138, 212); c.lineTo(284, 212); c.quadraticCurveTo(300, 270, 282, 312); c.lineTo(218, 312); c.lineTo(211, 262); c.lineTo(202, 312); c.lineTo(140, 312); c.quadraticCurveTo(122, 268, 138, 212); c.fill();
  for (const [a, b] of [[141, 202], [219, 283]]) for (let x = a; x <= b; x += 10) { dot(x, 314, 7, '#fffdf8'); dot(x, 315, 2.5, '#e58fb0'); }
  for (let x = 150; x < 280; x += 24) dot(x, 246, 3, '#e58fb0');
  // Pancia in canottiera a fiori, con il fiocco.
  oval(211, 172, 84, 76, ink);
  for (const [x, y] of [[160, 150], [200, 130], [245, 142], [180, 190], [225, 182], [264, 190], [208, 222], [150, 205]]) { for (let k = 0; k < 5; k++) dot(x + Math.cos(k * 1.257) * 7, y + Math.sin(k * 1.257) * 7, 5, '#fff'); dot(x, y, 4, '#ffd23f'); }
  c.fillStyle = '#ff4f9a';
  c.beginPath(); c.moveTo(211, 112); c.lineTo(188, 100); c.lineTo(188, 125); c.fill(); c.beginPath(); c.moveTo(211, 112); c.lineTo(234, 100); c.lineTo(234, 125); c.fill();
  // Braccia: una sul fianco, una dietro la testa.
  c.strokeStyle = skin; c.lineWidth = 27; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(146, 128); c.lineTo(98, 178); c.lineTo(138, 210); c.stroke();
  c.beginPath(); c.moveTo(274, 126); c.lineTo(322, 84); c.lineTo(266, 50); c.stroke();
  // Faccia: occhiali scuri, baffi, bacio. Bigodini sotto il panama.
  oval(210, 66, 41, 43, skin);
  for (const [x, y] of [[172, 48], [180, 30], [240, 30], [249, 48]]) { oval(x, y, 13, 9, '#ff8fab'); dot(x, y, 3, '#fff'); }
  oval(210, 30, 62, 11, '#f3ead2'); c.fillStyle = '#f3ead2'; c.fillRect(176, 2, 68, 28); c.fillStyle = '#2b1a30'; c.fillRect(176, 20, 68, 9);
  c.fillStyle = '#111'; c.fillRect(178, 56, 28, 15); c.fillRect(214, 56, 28, 15); c.fillRect(204, 60, 12, 4);
  c.beginPath(); c.moveTo(210, 80); c.quadraticCurveTo(186, 76, 180, 91); c.quadraticCurveTo(198, 92, 210, 86); c.quadraticCurveTo(222, 92, 240, 91); c.quadraticCurveTo(234, 76, 210, 80); c.fill();
  dot(210, 95, 5, '#d62828');
  c.strokeStyle = '#ffd23f'; c.lineWidth = 6; c.beginPath(); c.arc(210, 104, 30, 0.35, Math.PI - 0.35); c.stroke();
  c.restore();
}

// Calendario dell'officina: il boss in posa come sfondo, tre settimane, giorni passati sbarrati, oggi cerchiato,
// visita del boss segnata. Cambia pagina e colore ogni due settimane; a ogni nuovo giorno dondola.
export function makeCalendar() {
  const { ctx: c, tex } = canvasTex(420, 600);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 2.5), new THREE.MeshBasicMaterial({ map: tex }));
  const INKS = ['#8e44ad', '#2e86de', '#27ae60', '#d94f3d', '#e67e22'];
  let day = 0, swing = 0;
  m.userData.paint = (today) => {
    if (today === day) return;
    swing = day ? 1.4 : 0;
    day = today;
    const page = Math.floor((today - 1) / 14), first = page * 14 + 1, ink = INKS[page % INKS.length];
    drawBossPose(c, ink, page);
    c.fillStyle = ink;
    c.fillRect(0, 396, 420, 40);
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 25px "Trebuchet MS", sans-serif';
    c.fillText(`PIZZO D’AUTORE · GIORNO ${today}`, 210, 417);
    c.fillStyle = '#fffaf0ee';
    c.fillRect(0, 436, 420, 164);
    for (let i = 0; i < 21; i++) {
      const d = first + i, x = 42 + (i % 7) * 56, y = 464 + Math.floor(i / 7) * 53;
      const boss = d > 1 && (d - 1) % 14 === 0;
      if (boss) { c.fillStyle = '#5a2a6b'; c.fillRect(x - 26, y - 24, 52, 50); }
      if (d === today) { c.strokeStyle = ink; c.lineWidth = 5; c.beginPath(); c.arc(x, y - 1, 23, 0, Math.PI * 2); c.stroke(); }
      c.fillStyle = boss ? '#ffd23f' : d < today ? '#b9b2a4' : '#333';
      c.font = 'bold 24px "Trebuchet MS", sans-serif';
      c.fillText(String(d), x, boss ? y - 6 : y);
      if (boss) { c.font = 'bold 13px "Trebuchet MS", sans-serif'; c.fillText('PIZZO', x, y + 15); }
      if (d < today) { c.strokeStyle = '#d94f3d'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 14, y - 14); c.lineTo(x + 14, y + 14); c.moveTo(x + 14, y - 14); c.lineTo(x - 14, y + 14); c.stroke(); }
    }
    tex.needsUpdate = true;
  };
  m.userData.update = (dt) => {
    if (swing <= 0) return;
    swing = Math.max(0, swing - dt);
    m.rotation.z = Math.sin(swing * 16) * 0.09 * swing;
  };
  return m;
}

// Schermetto dell'officina: auto consegnate oggi (serve per rispondere ai carabinieri) e totale.
export function makeCounterBoard() {
  const { canvas, ctx, tex } = canvasTex(256, 128);
  const paint = (today, total) => {
    ctx.fillStyle = '#0d1b12';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#7dff9a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px monospace';
    ctx.fillText('CONSEGNATE OGGI', 128, 30);
    ctx.font = 'bold 60px monospace';
    ctx.fillText(String(today).padStart(2, '0'), 128, 88);
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`RIPARATE IN TUTTO ${total}`, 128, 116);
    tex.needsUpdate = true;
  };
  paint(0, 0);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshBasicMaterial({ map: tex }));
  m.userData.paint = paint;
  m.userData.canvas = canvas;
  return m;
}

export function makeBay() {
  const g = new THREE.Group();
  const floor = mesh(new THREE.PlaneGeometry(5.6, 6.4), 0xffd23f, 0, 0.012, 0, { outline: false, transparent: true, opacity: 0.35 });
  floor.rotation.x = -Math.PI / 2;
  g.add(floor);
  for (const x of [-1.6, 1.6]) {
    for (const z of [-2.2, 2.2]) g.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.6, 8), 0x5b6b7a, x, 1.3, z));
  }
  return g;
}

// Botola nel pavimento per i pezzi del mercato nero.
export function makeHatch() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(1.3, 0.05, 1.3), 0x5b4630, 0, 0.025, 0));
  g.add(mesh(new THREE.BoxGeometry(1.1, 0.03, 1.1), 0x8a6a45, 0, 0.055, 0, { outline: false }));
  const ring = mesh(new THREE.TorusGeometry(0.13, 0.03, 8, 16), 0xd0d3d6, 0, 0.085, 0.35, { outline: false });
  ring.rotation.x = -Math.PI / 2;
  g.add(ring);
  return g;
}

// Cassaforte, fronte verso -x.
export function makeSafe() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.8, 1.2, 0.9), 0x4a545e, 0, 0.6, 0));
  g.add(mesh(new THREE.BoxGeometry(0.06, 1.0, 0.72), 0x66727d, -0.42, 0.6, 0, { outline: false }));
  const dial = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 16), 0xffd23f, -0.48, 0.72, 0, { outline: false });
  dial.rotation.z = Math.PI / 2;
  g.add(dial);
  g.add(mesh(new THREE.BoxGeometry(0.08, 0.05, 0.28), 0xd0d3d6, -0.48, 0.42, 0, { outline: false }));
  return g;
}

export function makeBowl() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.35, 0.25, 0.15, 14), 0xe0523a, 0, 0.08, 0));
  return g;
}

// Altezze dei piani su cui si appoggia la merce. Il terzo si usa con l'ampliamento 'ripiani'.
export const SHELF_TOP = [0.53, 1.23, 1.93];

// Scaffale da negozio, fronte verso +z. Il gruppo 'items' contiene la merce in vendita.
export function makeShelf() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(2.6, 1.9, 0.05), 0xc9a878, 0, 0.95, -0.33, { outline: false }));
  for (const x of [-1.27, 1.27]) g.add(mesh(new THREE.BoxGeometry(0.08, 1.9, 0.7), 0x8a6a45, x, 0.95, 0));
  for (const y of [0.5, 1.2, 1.9]) g.add(mesh(new THREE.BoxGeometry(2.6, 0.06, 0.7), 0x8a6a45, 0, y, 0));
  const items = new THREE.Group();
  items.name = 'items';
  g.add(items);
  return g;
}

// Un prodotto sullo scaffale, appoggiato a y = 0, con il cartellino colorato secondo la qualità.
export function makeProduct(def, tierColor) {
  const [w, h, d] = def.size;
  const g = new THREE.Group();
  const geo = def.round ? new THREE.CylinderGeometry(w / 2, w / 2, def.round === 'z' ? d : h, 14) : new THREE.BoxGeometry(w, h, d);
  const box = mesh(geo, def.color, 0, h / 2, 0, { outline: false });
  if (def.round === 'z') box.rotation.x = Math.PI / 2;
  g.add(box, mesh(new THREE.BoxGeometry(0.34, 0.07, 0.02), tierColor, 0, -0.03, 0.32, { outline: false }));
  return g;
}

// ---------- esterno ----------
// Auto di passaggio, unita in poche mesh. look: 'vecchia', 'taxi' o 'corsa'; senza è un'utilitaria normale.
export function makeNpcCar(color, opts = {}) {
  const { look } = opts, race = look === 'corsa';
  const car = makeCar(color, opts);
  const add = (w, h, d, c, x, y, z, o = { outline: false }) => { const m = mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, o); car.add(m); return m; };
  car.userData.setParts({ motore: race ? 3 : 2, freni: 1, sospensioni: race ? 0 : 1, marmitta: 1, cerchi: race ? 3 : 0, turbo: 0, clacson: 0 });
  if (race) {
    // Da corsa: assetto basso, alettone alto, strisce, parafanghi larghi e presa d'aria.
    for (const x of [-0.28, 0.28]) { add(0.3, 0.02, 4.22, 0xffffff, x, 0.99, 0); add(0.3, 0.02, 2.12, 0xffffff, x, 1.77, 0.3); }
    for (const x of [-1.02, 1.02]) for (const z of [-1.3, 1.3]) add(0.34, 0.3, 1.15, 0x23262d, x, 0.98, z);
    add(2.1, 0.1, 0.5, 0x23262d, 0, 1.95, 1.95, {});
    for (const x of [-0.75, 0.75]) add(0.08, 0.85, 0.3, 0x23262d, x, 1.5, 1.95);
    add(2.1, 0.12, 0.5, 0xffd23f, 0, 0.32, -2.1, {});
    add(0.7, 0.2, 0.6, 0x23262d, 0, 1.44, -1.3);
  } else if (look === 'vecchia') {
    // Scassata: portiera e cofano di un altro colore, ruggine e paraurti storto.
    add(0.04, 0.6, 1.0, 0xd9c6a5, 1.0, 0.8, 0.2);
    add(1.5, 0.03, 1.1, 0x8a8f96, 0, 1.14, -1.45);
    for (const [x, y, z] of [[-1.01, 0.62, 1.1], [1.01, 0.6, -1.0], [-1.01, 0.9, -0.5]]) add(0.03, 0.3, 0.5, 0x8a4b23, x, y, z);
    add(2.0, 0.16, 0.12, 0x6b6f76, 0, 0.5, -2.16).rotation.z = 0.09;
  } else if (look === 'taxi') {
    add(0.04, 0.22, 3.2, 0xffd23f, 1.01, 0.75, 0);
    add(0.04, 0.22, 3.2, 0xffd23f, -1.01, 0.75, 0);
  }
  const { bar } = car.userData;
  car.scale.setScalar(0.92);
  bake(car);
  if (race) {
    for (const s of [-1, 1]) {
      const n = label(String(7 + Math.floor(Math.random() * 90)), 0.62, 0.5, '#ffffff', '#1b1420', 66);
      n.position.set(s * 1.03, 0.68, 0.2);
      n.rotation.y = (s * Math.PI) / 2;
      car.add(n);
    }
  }
  if (look === 'taxi') {
    for (const s of [-1, 1]) {
      const n = label('TAXI', 0.7, 0.26, '#ffd23f', '#1b1420', 40);
      n.position.set(0, 1.92, 0.3 + s * 0.09);
      if (s < 0) n.rotation.y = Math.PI;
      car.add(n);
    }
  }
  car.userData = { bar };
  return car;
}

// Anello sottile sul pezzo da cambiare: si vede da ogni lato e pulsa piano, senza coprire l'auto.
let ringTex = null;
export function makeMarker() {
  if (!ringTex) {
    ringTex = canvasTex(96, 96, (c) => {
      c.strokeStyle = '#ffffff';
      c.lineWidth = 7;
      c.beginPath(); c.arc(48, 48, 36, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(48, 48, 7, 0, Math.PI * 2); c.fill();
    }).tex;
  }
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, color: 0xffd23f, transparent: true, opacity: 0.6, depthTest: false }));
  m.scale.setScalar(0.42);
  return m;
}

// ---------- pezzi in 3D ----------
// Si tengono in mano, si montano (mount.js) e fanno da immagine nel tablet. Centro nell'origine, circa 60-80 cm.
export function makePart(id, tier = 1) {
  const g = new THREE.Group(), flat = { outline: false };
  const METAL = [0x8d8478, 0xb9c0c8, 0xe3e6ea][tier - 1], TRIM = [0x8a5a35, 0x2f7fd1, 0xf0b429][tier - 1], DARK = 0x2a2d33;
  const add = (geo, c, x = 0, y = 0, z = 0, o) => { const m = mesh(geo, c, x, y, z, o); g.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n);
  const lie = (m, ax = 'z') => { m.rotation[ax] = Math.PI / 2; return m; };
  switch (id) {
    case 'motore':
      add(box(0.66, 0.4, 0.46), METAL); add(box(0.58, 0.12, 0.34), TRIM, 0, 0.26, 0);
      for (let i = 0; i < 4; i++) add(cyl(0.05, 0.05, 0.12, 10), DARK, -0.21 + i * 0.14, 0.38, 0, flat);
      lie(add(cyl(0.14, 0.14, 0.07), DARK, 0, -0.04, 0.27), 'x'); lie(add(cyl(0.08, 0.08, 0.07), DARK, 0.2, 0.1, 0.27, flat), 'x');
      break;
    case 'freni': case 'dischi':
      lie(add(cyl(0.34, 0.34, 0.05, 26), METAL)); lie(add(cyl(0.14, 0.14, 0.1, 18), DARK, 0, 0, 0, flat));
      add(box(0.15, 0.3, 0.2), TRIM, 0, 0.19, 0.16);
      break;
    case 'sospensioni': case 'ammortizzatori':
      add(cyl(0.05, 0.05, 0.84, 10), METAL);
      for (let i = 0; i < 6; i++) { const t = add(new THREE.TorusGeometry(0.14, 0.032, 8, 18), TRIM, 0, -0.2 + i * 0.1, 0, flat); t.rotation.x = Math.PI / 2 + 0.16; }
      add(cyl(0.16, 0.16, 0.05), DARK, 0, 0.37, 0); add(cyl(0.16, 0.16, 0.05), DARK, 0, -0.28, 0);
      break;
    case 'marmitta': case 'terminale': {
      lie(add(cyl(0.18, 0.18, 0.52), METAL, 0, 0, 0), 'x'); lie(add(cyl(0.06, 0.06, 0.34, 12), TRIM, 0.06, -0.04, 0.4), 'x'); lie(add(cyl(0.05, 0.05, 0.3, 12), DARK, -0.05, 0.05, -0.38), 'x');
      break;
    }
    case 'pneumatici': {
      const t = add(new THREE.TorusGeometry(0.3, 0.13, 12, 26), 0x1d1d1d); t.rotation.y = Math.PI / 2;
      lie(add(cyl(0.19, 0.19, 0.16, 18), METAL, 0, 0, 0, flat)); lie(add(cyl(0.06, 0.06, 0.2, 12), TRIM, 0, 0, 0, flat));
      break;
    }
    case 'cerchi':
      { const t = add(new THREE.TorusGeometry(0.31, 0.05, 10, 26), METAL); t.rotation.y = Math.PI / 2; }
      for (let i = 0; i < 5; i++) { const sp = add(box(0.06, 0.6, 0.08), TRIM, 0, 0, 0, flat); sp.rotation.x = (i * Math.PI) / 5; }
      lie(add(cyl(0.08, 0.08, 0.12, 14), DARK, 0, 0, 0, flat));
      break;
    case 'radiatore':
      add(box(0.8, 0.46, 0.08), DARK); add(box(0.84, 0.07, 0.13), TRIM, 0, 0.25, 0); add(box(0.84, 0.07, 0.13), TRIM, 0, -0.25, 0);
      for (let i = 0; i < 9; i++) add(box(0.025, 0.42, 0.1), METAL, -0.34 + i * 0.085, 0, 0, flat);
      break;
    case 'alternatore': case 'alternatoreScatola': case 'motorino':
      lie(add(cyl(0.22, 0.22, 0.32), METAL), 'x'); lie(add(cyl(0.13, 0.13, 0.07), DARK, 0, 0, 0.21), 'x'); lie(add(cyl(0.235, 0.235, 0.05), TRIM, 0, 0, 0.05, flat), 'x');
      add(box(0.12, 0.14, 0.12), DARK, 0, 0.25, 0);
      break;
    case 'pompa':
      lie(add(cyl(0.2, 0.24, 0.16), METAL), 'x'); lie(add(cyl(0.17, 0.17, 0.05), TRIM, 0, 0, 0.14), 'x'); lie(add(cyl(0.06, 0.06, 0.3, 12), DARK, 0.26, 0.06, -0.02));
      break;
    case 'braccetti':
      for (const a of [-0.42, 0.42]) { const m = add(box(0.09, 0.07, 0.72), METAL, a * 0.42, 0, 0); m.rotation.y = a; }
      add(cyl(0.1, 0.1, 0.13), TRIM, 0, 0, -0.33); for (const x of [-0.32, 0.32]) add(cyl(0.07, 0.07, 0.12), DARK, x, 0, 0.32);
      break;
    case 'iniettori':
      lie(add(cyl(0.045, 0.045, 0.76, 12), METAL, 0, 0.16, 0));
      for (let i = 0; i < 4; i++) { add(cyl(0.05, 0.03, 0.26, 10), TRIM, -0.28 + i * 0.187, 0, 0); add(cyl(0.015, 0.015, 0.1, 6), DARK, -0.28 + i * 0.187, -0.17, 0, flat); }
      break;
    case 'semiassi':
      lie(add(cyl(0.045, 0.045, 0.86, 12), METAL)); for (const x of [-0.36, 0.36]) { lie(add(cyl(0.1, 0.13, 0.16), DARK, x, 0, 0)); lie(add(cyl(0.06, 0.06, 0.1, 12), TRIM, x * 1.3, 0, 0, flat)); }
      break;
    case 'frizione': case 'kitFrizione':
      lie(add(cyl(0.34, 0.34, 0.04, 26), DARK), 'x'); lie(add(cyl(0.2, 0.2, 0.07), METAL, 0, 0, 0.02), 'x');
      for (let i = 0; i < 4; i++) lie(add(cyl(0.035, 0.035, 0.09, 10), TRIM, Math.cos(i * 1.57) * 0.13, Math.sin(i * 1.57) * 0.13, 0.05, flat), 'x');
      break;
    case 'sterzo':
      lie(add(cyl(0.07, 0.07, 0.74, 14), METAL)); add(box(0.2, 0.2, 0.18), TRIM, -0.14, 0.05, 0); add(cyl(0.035, 0.035, 0.3, 10), DARK, -0.14, 0.26, 0); for (const x of [-0.42, 0.42]) add(new THREE.SphereGeometry(0.06, 10, 8), DARK, x, 0, 0);
      break;
    case 'cambio':
      lie(add(cyl(0.26, 0.16, 0.5, 10), METAL, 0, 0, 0), 'x'); add(box(0.34, 0.14, 0.3), TRIM, 0, 0.18, -0.02); add(cyl(0.025, 0.025, 0.34, 8), DARK, 0, 0.38, 0.02, flat); add(new THREE.SphereGeometry(0.055, 10, 8), DARK, 0, 0.56, 0.02, flat); lie(add(cyl(0.05, 0.05, 0.26, 10), DARK, 0, -0.02, 0.36, flat), 'x');
      break;
    case 'turbina': case 'turbo':
      { const t = add(new THREE.TorusGeometry(0.19, 0.11, 12, 22), METAL); t.scale.z = 1.1; } lie(add(cyl(0.13, 0.15, 0.2), TRIM, 0, 0, 0.12), 'x'); lie(add(cyl(0.09, 0.09, 0.34, 12), DARK, 0.24, 0.17, 0));
      break;
    case 'fumo':
      lie(add(cyl(0.15, 0.15, 0.56), TRIM), 'x'); lie(add(cyl(0.08, 0.15, 0.1), DARK, 0, 0, 0.32), 'x'); add(box(0.32, 0.05, 0.2), METAL, 0, 0.14, 0);
      break;
    case 'slick':
      add(box(0.42, 0.5, 0.26), [0x2b2d33, 0xd9a520, 0x6b3f12][tier - 1]); add(cyl(0.06, 0.06, 0.1, 10), METAL, 0.12, 0.3, 0); add(box(0.3, 0.2, 0.27), 0xf3ead2, 0, -0.03, 0, flat);
      break;
    case 'clacson':
      lie(add(new THREE.ConeGeometry(0.22, 0.34, 18, 1, true), TRIM, 0, 0, 0.3), 'x').rotation.x = -Math.PI / 2; lie(add(cyl(0.05, 0.05, 0.5, 12), METAL, 0, 0, -0.06), 'x'); add(new THREE.SphereGeometry(0.11, 12, 10), DARK, 0, 0, -0.34);
      break;
    default:
      add(box(0.5, 0.4, 0.4), METAL);
  }
  return g;
}

// ---------- clienti e dipendenti ----------
// Il tipo di cliente si riconosce da com'è vestito (CLIENTS in catalog.js).
export function makeClient(type) {
  const flat = { outline: false };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  if (type === 'studente') {
    const p = makePerson(0x9b59b6, { pants: 0x4a6fa5, hair: 0x5b3a1e });
    p.add(mesh(box(0.5, 0.62, 0.24), 0x2ecc71, 0, 1.38, 0.32), mesh(box(0.34, 0.24, 0.06), 0x1f9d55, 0, 1.25, 0.46, flat));
    p.add(mesh(new THREE.TorusGeometry(0.33, 0.035, 8, 18, Math.PI), 0x222222, 0, 2.06, 0, flat));
    return p;
  }
  if (type === 'tirchio') {
    const p = makePerson(0xb08d57, { pants: 0x5d5343, hair: 0x777777 });
    p.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 16), 0x6b5a3a, 0, 2.2, 0), mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.24, 16), 0x6b5a3a, 0, 2.33, 0));
    p.add(mesh(box(0.3, 0.07, 0.05), 0x444444, 0, 1.92, -0.3, flat));
    return p;
  }
  if (type === 'pensionata') {
    const p = makePerson(0xd98fb0, { pants: 0x6d5a7a, hair: 0xd9d9de, glasses: true });
    p.add(mesh(new THREE.SphereGeometry(0.17, 12, 10), 0xd9d9de, 0, 2.38, 0.1), mesh(box(0.78, 0.26, 0.5), 0x8e6bb0, 0, 1.68, 0));
    p.add(mesh(box(0.36, 0.28, 0.16), 0x6b3f2a, 0.56, 0.95, -0.05));
    return p;
  }
  if (type === 'tassista') {
    const p = makePerson(0xf5f5f5, { pants: 0x23262d, hair: 0x2a1a0e });
    p.add(mesh(box(0.72, 0.7, 0.44), 0x23262d, 0, 1.3, 0), mesh(box(0.16, 0.7, 0.02), 0xf5f5f5, 0, 1.36, -0.23, flat));
    p.add(mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.13, 16), 0x4a505c, 0, 2.24, 0), mesh(box(0.4, 0.04, 0.22), 0x4a505c, 0, 2.18, -0.34, flat));
    return p;
  }
  // Pilota della domenica: tuta e casco.
  const p = makePerson(0xd62828, { pants: 0xd62828, hair: 0xd62828 });
  p.add(mesh(box(0.14, 0.86, 0.44), 0xffffff, 0, 1.35, 0, flat), mesh(new THREE.SphereGeometry(0.39, 16, 12), 0xffffff, 0, 2.05, 0.03), mesh(box(0.56, 0.17, 0.2), 0x12305a, 0, 2.05, -0.28, flat));
  return p;
}

// Nuvoletta con una battuta, da mettere sopra la testa. mood: 1 contento, -1 scocciato, 0 neutro.
export function makeBubble(text, mood = 0) {
  const probe = canvasTex(8, 8).ctx, font = 'bold 30px "Trebuchet MS", sans-serif';
  probe.font = font;
  const lines = [];
  for (const w of text.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && probe.measureText(`${last} ${w}`).width < 400) lines[lines.length - 1] = `${last} ${w}`;
    else lines.push(w);
  }
  const w = Math.ceil(Math.max(...lines.map((l) => { probe.font = font; return probe.measureText(l).width; })) + 56), h = lines.length * 38 + 30;
  const { tex } = canvasTex(w, h + 22, (c) => {
    c.fillStyle = '#fffdf6';
    c.strokeStyle = mood > 0 ? '#2fa866' : mood < 0 ? '#d94f3d' : '#1b1420';
    c.lineWidth = 6;
    c.beginPath();
    c.roundRect(4, 4, w - 8, h - 8, 22);
    c.fill(); c.stroke();
    c.beginPath(); c.moveTo(w / 2 - 15, h - 8); c.lineTo(w / 2, h + 17); c.lineTo(w / 2 + 15, h - 8); c.fill();
    c.beginPath(); c.moveTo(w / 2 - 15, h - 5); c.lineTo(w / 2, h + 17); c.lineTo(w / 2 + 15, h - 5); c.stroke();
    c.fillStyle = '#1b1420';
    c.font = font;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    lines.forEach((l, k) => c.fillText(l, w / 2, 32 + k * 38));
  });
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.scale.set(w / 190, (h + 22) / 190, 1);
  m.center.set(0.5, 0);
  return m;
}

// Mano aperta per la sberla, vista da chi la dà.
export function makeHand(skin = 0xf2c294) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.2, 0.24, 0.07), skin));
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.BoxGeometry(0.042, 0.19, 0.055), skin, -0.075 + i * 0.05, 0.2, 0));
  const thumb = mesh(new THREE.BoxGeometry(0.05, 0.14, 0.055), skin, 0.13, 0.04, 0);
  thumb.rotation.z = -0.7;
  g.add(thumb, mesh(new THREE.BoxGeometry(0.17, 0.3, 0.1), 0x2f6fd1, 0, -0.26, 0));
  return g;
}

export function makeStaff(role) {
  const cashier = role === 'cassiere';
  const p = makePerson(cashier ? 0xf5f5f5 : 0xe0a030, { pants: cashier ? 0x23262d : 0x4a5a3a, hair: cashier ? 0x7a2e12 : 0x1a1a1a });
  p.add(mesh(new THREE.BoxGeometry(0.56, 0.95, 0.04), cashier ? 0xd62828 : 0x5b4630, 0, 1.1, -0.24, { outline: false }));
  if (!cashier) p.add(mesh(new THREE.CylinderGeometry(0.33, 0.35, 0.14, 16), 0xd62828, 0, 2.24, 0), mesh(new THREE.BoxGeometry(0.4, 0.04, 0.24), 0xd62828, 0, 2.19, -0.36, { outline: false }));
  return p;
}

// Pacco della consegna. Origine a terra.
export function makeParcel() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.8, 0.58, 0.62), 0xc9a06a, 0, 0.29, 0));
  g.add(mesh(new THREE.BoxGeometry(0.14, 0.59, 0.63), 0xe8d3a8, 0, 0.295, 0, { outline: false }));
  const tag = label('FRAGILE', 0.3, 0.14, '#ffffff', '#d62828', 15);
  tag.position.set(0.24, 0.36, 0.315);
  const back = tag.clone();
  back.position.set(-0.24, 0.36, -0.315);
  back.rotation.y = Math.PI;
  g.add(tag, back);
  return g;
}

// Cassa di merce aperta, con dentro i prodotti.
export function makeCrate(products) {
  const g = new THREE.Group(), flat = { outline: false };
  g.add(mesh(new THREE.BoxGeometry(0.86, 0.05, 0.56), 0xb98a55, 0, 0.03, 0));
  for (const z of [-0.28, 0.28]) g.add(mesh(new THREE.BoxGeometry(0.9, 0.24, 0.04), 0xc98b4e, 0, 0.14, z));
  for (const x of [-0.44, 0.44]) g.add(mesh(new THREE.BoxGeometry(0.04, 0.24, 0.56), 0xc98b4e, x, 0.14, 0, flat));
  products.forEach((p, i) => { p.scale.setScalar(0.62); p.position.set(-0.27 + (i % 3) * 0.27, 0.06, i < 3 ? -0.12 : 0.13); g.add(p); });
  return g;
}

// ---------- oggetti da piazzare (DECOR in catalog.js) ----------
export function makeDecor(id) {
  const g = new THREE.Group(), flat = { outline: false };
  const add = (geo, c, x, y, z, o) => { const m = mesh(geo, c, x, y, z, o); g.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  switch (id) {
    case 'pianta': return makePlant();
    case 'lampione': return makeLamp();
    case 'fioriera':
      add(box(1.5, 0.45, 0.55), 0xb5653a, 0, 0.23, 0);
      add(box(1.36, 0.06, 0.42), 0x5b4630, 0, 0.45, 0, flat);
      for (let i = 0; i < 6; i++) {
        add(new THREE.SphereGeometry(0.16, 8, 6), 0x3fae5a, -0.55 + i * 0.22, 0.56, 0, flat);
        add(new THREE.SphereGeometry(0.09, 8, 6), [0xe74c3c, 0xffd23f, 0xff8fab][i % 3], -0.55 + i * 0.22, 0.74, i % 2 ? 0.07 : -0.07, flat);
      }
      break;
    case 'panchina':
      for (const x of [-0.6, 0.6]) add(box(0.1, 0.45, 0.5), 0x3a3f47, x, 0.22, 0);
      for (const z of [-0.18, 0, 0.18]) add(box(1.5, 0.06, 0.15), 0xc98b4e, 0, 0.48, z);
      for (const y of [0.72, 0.9]) add(box(1.5, 0.13, 0.05), 0xc98b4e, 0, y, 0.26);
      for (const x of [-0.6, 0.6]) add(box(0.07, 0.55, 0.05), 0x3a3f47, x, 0.72, 0.3, flat);
      break;
    case 'statua': {
      add(box(0.95, 0.7, 0.95), 0xe8dcc0, 0, 0.35, 0);
      add(box(1.1, 0.12, 1.1), 0xc9b48a, 0, 0.72, 0);
      const cat = makeCat();
      cat.traverse((o) => { if (o.isMesh && o.material.color && o.material.type === 'MeshToonMaterial') o.material.color.set(0xffd23f); });
      cat.position.y = 0.78;
      cat.scale.setScalar(1.5);
      g.add(cat);
      break;
    }
    case 'cartellone': {
      for (const x of [-1, 1]) add(box(0.12, 2.5, 0.12), 0x3a3f47, x, 1.25, 0);
      add(box(2.7, 1.5, 0.12), 0x23262d, 0, 2.5, 0);
      const art = canvasTex(520, 280, (c, w, h) => {
        c.fillStyle = '#ffd23f'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#d62828'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, 170); c.lineTo(w, 90); c.lineTo(w, h); c.fill();
        c.fillStyle = '#1b1420'; c.textAlign = 'center'; c.font = 'bold 58px "Trebuchet MS", sans-serif'; c.fillText('FA RUMORE?', w / 2, 76);
        c.fillStyle = '#fff'; c.font = 'bold 50px "Trebuchet MS", sans-serif'; c.fillText('Pensateci noi!', w / 2, 215);
      }).tex;
      for (const k of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 1.38), new THREE.MeshBasicMaterial({ map: art })); m.position.set(0, 2.5, k * 0.07); if (k < 0) m.rotation.y = Math.PI; g.add(m); }
      break;
    }
    case 'sconti': {
      for (const k of [-1, 1]) {
        const p = new THREE.Group();
        p.add(mesh(box(0.8, 1.15, 0.05), 0xd62828));
        const l = label('SCONTI', 0.7, 0.3, '#d62828', '#ffd23f', 36), q = label('veri!', 0.6, 0.28, '#d62828', '#ffffff', 34);
        l.position.set(0, 0.25, 0.03); q.position.set(0, -0.12, 0.03);
        p.add(l, q);
        p.position.set(0, 0.56, k * 0.2);
        p.rotation.set(-k * 0.3, k < 0 ? Math.PI : 0, 0, 'YXZ');
        p.rotation.x = -0.3;
        g.add(p);
      }
      break;
    }
    case 'gonfiabile': {
      // Pupazzo ad aria: segmenti che ondeggiano (userData.update).
      add(box(0.6, 0.35, 0.6), 0x3a3f47, 0, 0.18, 0);
      const parts = [];
      let parent = new THREE.Group();
      parent.position.y = 0.35;
      g.add(parent);
      for (let i = 0; i < 6; i++) {
        const seg = new THREE.Group();
        seg.position.y = i ? 0.5 : 0;
        seg.add(mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.54, 12), i % 2 ? 0xff4f9a : 0xff8a2b, 0, 0.25, 0));
        if (i === 4) for (const k of [-1, 1]) { const a = mesh(new THREE.CylinderGeometry(0.07, 0.09, 1, 8), 0xffd23f, k * 0.62, 0.35, 0); a.rotation.z = -k * 1.15; seg.add(a); }
        parent.add(seg);
        parts.push(seg);
        parent = seg;
      }
      const head = new THREE.Group();
      head.position.y = 0.66;
      head.add(mesh(new THREE.SphereGeometry(0.3, 14, 12), 0xffd23f), mesh(box(0.26, 0.07, 0.05), 0x1b1420, 0, -0.08, 0.28, flat));
      for (const k of [-0.11, 0.11]) head.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), 0x1b1420, k, 0.08, 0.27, flat));
      parent.add(head);
      g.userData.update = (t) => parts.forEach((q, i) => { q.rotation.z = Math.sin(t * 3.1 + i * 0.9) * 0.2; q.rotation.x = Math.sin(t * 2.3 + i * 1.3) * 0.14; });
      break;
    }
    case 'fontana':
      add(new THREE.CylinderGeometry(1, 1.1, 0.5, 20), 0xd9d2c0, 0, 0.25, 0);
      add(new THREE.CylinderGeometry(0.86, 0.86, 0.04, 20), 0x5cc8ff, 0, 0.5, 0, flat);
      add(new THREE.CylinderGeometry(0.16, 0.22, 1.1, 12), 0xd9d2c0, 0, 0.8, 0);
      add(new THREE.CylinderGeometry(0.5, 0.25, 0.2, 16), 0xd9d2c0, 0, 1.4, 0);
      add(new THREE.SphereGeometry(0.2, 12, 10), 0x9fe3ff, 0, 1.56, 0, flat);
      break;
  }
  return g;
}

// Furgone delle consegne, muso verso -z come le auto.
export function makeVan() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(2.2, 2.1, 3.7), 0xf3ead2, 0, 1.6, 0.85));
  g.add(mesh(new THREE.BoxGeometry(2.1, 1.0, 1.7), 0xe67e22, 0, 1.0, -1.8));
  g.add(mesh(new THREE.BoxGeometry(1.95, 0.8, 1.0), 0xa8dcff, 0, 1.85, -1.4));
  for (const x of [-1, 1]) for (const z of [-1.7, 1.6]) {
    const w = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.35, 14), 0x1d1d1d, x, 0.45, z);
    w.rotation.z = Math.PI / 2;
    g.add(w);
  }
  bake(g);
  const { tex } = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#e67e22';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff';
    c.font = 'bold 42px Trebuchet MS, sans-serif';
    c.textAlign = 'center';
    c.fillText('CONSEGNE', w / 2, 78);
  });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.2), new THREE.MeshBasicMaterial({ map: tex }));
    m.position.set(s * 1.13, 1.7, 0.85);
    m.rotation.y = (s * Math.PI) / 2;
    g.add(m);
  }
  g.add(Object.assign(blob(1.2), {}));
  g.children[g.children.length - 1].scale.set(1, 2.3, 1);
  return g;
}

// Scritta al neon: accesa ha l'alone colorato, spenta restano i tubi grigi.
function neonText(c, text, x, y, size, color, on, maxW, font = '"Brush Script MT", "Segoe Script", "Snell Roundhand", cursive') {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `italic bold ${size}px ${font}`;
  const k = Math.min(1, maxW / c.measureText(text).width);
  c.font = `italic bold ${Math.floor(size * k)}px ${font}`;
  c.lineJoin = 'round';
  if (on) {
    c.shadowColor = color;
    c.shadowBlur = 38;
    c.strokeStyle = color;
    c.lineWidth = 9;
    c.strokeText(text, x, y);
    c.strokeText(text, x, y);
    c.shadowBlur = 0;
    c.fillStyle = '#fff6fb';
    c.fillText(text, x, y);
  } else {
    c.strokeStyle = '#6f6a7c';
    c.lineWidth = 5;
    c.strokeText(text, x, y);
    c.fillStyle = '#3a3546';
    c.fillText(text, x, y);
  }
}

// Insegna ad arco sopra l'ingresso, da strada americana: tabellone, nome al neon, freccia e lampadine che corrono.
// Origine al centro del varco, a terra; w = distanza tra i due pilastri.
export function makeArch(w) {
  const g = new THREE.Group(), frame = new THREE.Group();
  const H = 4.9, rise = 1.3;
  for (const s of [-1, 1]) {
    frame.add(mesh(new THREE.BoxGeometry(0.55, H, 0.55), 0xd62828, (s * w) / 2, H / 2, 0));
    for (let k = 0; k < 4; k++) frame.add(mesh(new THREE.BoxGeometry(0.58, 0.28, 0.58), 0xf3ead2, (s * w) / 2, 0.7 + k * 1.1, 0, { outline: false }));
    frame.add(mesh(new THREE.BoxGeometry(0.9, 0.3, 0.9), 0x3a3f47, (s * w) / 2, 0.15, 0));
  }
  const R = (w * w / 4 + rise * rise) / (2 * rise), half = Math.asin(w / 2 / R);
  for (const r of [R, R + 0.55]) {
    const arc = mesh(new THREE.TorusGeometry(r, 0.11, 8, 28, half * 2), 0x3a3f47, 0, H + rise - R, 0, { outline: false });
    arc.rotation.z = Math.PI / 2 - half;
    frame.add(arc);
  }
  frame.add(mesh(new THREE.BoxGeometry(7.9, 2.9, 0.16), 0x17132b, 0, H + 2.5, 0));
  for (const x of [-2.6, 2.6]) frame.add(mesh(new THREE.BoxGeometry(0.14, 1.2, 0.14), 0x3a3f47, x, H + 0.9, 0, { outline: false }));
  g.add(bake(frame));

  const faces = [0, 1, 2].map(() => canvasTex(1024, 376));   // spenta, accesa A, accesa B
  const mat = new THREE.MeshBasicMaterial({ map: faces[0].tex });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 2.8), mat);
    m.position.set(0, H + 2.5, s * 0.1);
    if (s < 0) m.rotation.y = Math.PI;
    g.add(m);
  }
  const paint = ({ ctx: c, tex }, mode, name) => {
    const on = mode > 0, W = 1024, h = 376;
    c.fillStyle = on ? '#1c1440' : '#17132b';
    c.fillRect(0, 0, W, h);
    // Fasce da cartello stradale.
    c.fillStyle = on ? '#d62828' : '#4a1d22';
    c.fillRect(0, 292, W, 84);
    c.fillStyle = on ? '#ffd23f' : '#5a4f2a';
    c.fillRect(0, 282, W, 10);
    neonText(c, name, W / 2, 158, 190, '#ff3b8d', on, 830);
    neonText(c, 'OFFICINA  ·  RICAMBI  ·  NAPOLI', W / 2, 334, 44, '#36d6ff', on, 760, '"Trebuchet MS", sans-serif');
    // Due frecce che indicano l'ingresso.
    for (const s of [-1, 1]) {
      const x = W / 2 + s * 450;
      c.fillStyle = on ? '#ffd23f' : '#5a4f2a';
      c.beginPath();
      c.moveTo(x - 30, 312); c.lineTo(x + 30, 312); c.lineTo(x, 358);
      c.fill();
    }
    // Lampadine sul bordo: nelle due versioni accese si alternano.
    const bulbs = [];
    for (let x = 22; x <= W - 22; x += 49) bulbs.push([x, 18], [x, h - 12]);
    for (let y = 64; y < h - 40; y += 46) bulbs.push([20, y], [W - 20, y]);
    bulbs.forEach(([x, y], i) => {
      const lit = on && (i + mode) % 2 === 0;
      c.shadowColor = '#ffe28a';
      c.shadowBlur = lit ? 22 : 0;
      c.fillStyle = lit ? '#fff4c2' : on ? '#a5843a' : '#4d4636';
      c.beginPath();
      c.arc(x, y, 9, 0, Math.PI * 2);
      c.fill();
    });
    c.shadowBlur = 0;
    tex.needsUpdate = true;
  };
  let t = 0, warm = 0, wasOn = false;
  g.userData = {
    setName(name) { faces.forEach((f, i) => paint(f, i, name)); },
    // All'accensione sfarfalla per un secondo, poi le lampadine corrono.
    update(dt, on) {
      if (on && !wasOn) warm = 1.1;
      wasOn = on;
      t += dt;
      warm = Math.max(0, warm - dt);
      const k = !on ? 0 : warm > 0 && Math.sin(t * 47) > 0.1 ? 0 : 1 + (Math.floor(t * 2.5) % 2);
      mat.map = faces[k].tex;
    },
  };
  g.userData.setName('');
  return g;
}

// Interruttore dell'insegna, su un paletto. Il lato con il pulsante guarda verso -z.
export function makeSwitch() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.16, 1.2, 0.16), 0x3a3f47, 0, 0.6, 0));
  g.add(mesh(new THREE.BoxGeometry(0.75, 0.75, 0.2), 0xffd23f, 0, 1.45, 0));
  const { ctx, tex } = canvasTex(128, 128);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), new THREE.MeshBasicMaterial({ map: tex }));
  face.position.set(0, 1.45, -0.11);
  face.rotation.y = Math.PI;
  g.add(face);
  let last = null;
  g.userData.set = (on) => {
    if (on === last) return;
    last = on;
    ctx.fillStyle = '#1b1420';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = on ? '#38c172' : '#d62828';
    ctx.beginPath();
    ctx.arc(64, 50, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(on ? 'APERTO' : 'CHIUSO', 64, 114);
    tex.needsUpdate = true;
  };
  g.userData.set(false);
  return g;
}

// Totem luminoso sul marciapiede (ampliamento): si vede da lontano.
export function makeTotem() {
  const { tex } = canvasTex(256, 512, (c, w, h) => {
    c.fillStyle = '#1c1440';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#ffd23f';
    c.lineWidth = 10;
    c.strokeRect(12, 12, w - 24, h - 24);
    const sans = '"Trebuchet MS", sans-serif';
    neonText(c, 'AUTO', w / 2, 90, 74, '#36d6ff', true, 200, sans);
    neonText(c, 'OFFICINA', w / 2, 190, 60, '#ff3b8d', true, 200, sans);
    neonText(c, 'RICAMBI', w / 2, 280, 60, '#ff3b8d', true, 200, sans);
    c.fillStyle = '#ffd23f';
    c.beginPath();
    c.moveTo(w / 2 - 70, 350); c.lineTo(w / 2 + 70, 350); c.lineTo(w / 2, 460);
    c.fill();
  });
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.4, 9, 0.4), 0xd62828, 0, 4.5, 0));
  g.add(mesh(new THREE.BoxGeometry(2.5, 4.9, 0.4), 0x2b2d33, 0, 7.6, 0));
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.6), new THREE.MeshBasicMaterial({ map: tex }));
    m.position.set(0, 7.6, s * 0.22);
    if (s < 0) m.rotation.y = Math.PI;
    g.add(m);
  }
  return g;
}

// Scatoloni del magazzino: se ne vedono tanti quanti sono i pezzi in giacenza, fino a riempire gli scaffali.
export function makeStock(spots) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.46, 0.46), new THREE.MeshToonMaterial(), spots.length);
  const mx = new THREE.Matrix4(), c = new THREE.Color();
  const tint = [0xc9a06a, 0xb98a55, 0xd8b480, 0xa9784a];
  spots.forEach((p, i) => {
    m.setMatrixAt(i, mx.makeTranslation(p.x, p.y + 0.23, p.z));
    m.setColorAt(i, c.set(tint[i % 4]));
  });
  m.count = 0;
  m.frustumCulled = false;
  return m;
}

export function makePlant() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.25, 0.5, 10), 0xb5653a, 0, 0.25, 0));
  for (const [x, z, s] of [[0, 0, 0.6], [0.2, 0.15, 0.45], [-0.18, -0.1, 0.5]]) {
    g.add(mesh(new THREE.SphereGeometry(s, 10, 8), 0x3fae5a, x, 0.9, z));
  }
  return g;
}

// ---------- città ----------
let winTex = null;
function windowTexture() {
  if (!winTex) {
    const { tex, ctx } = canvasTex(64, 64, (c) => {
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, 64, 64);
      c.fillStyle = '#2c3b52';
      for (const [x, y] of [[8, 10], [40, 10], [8, 38], [40, 38]]) c.fillRect(x, y, 16, 18);
    });
    void ctx;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    winTex = tex;
  }
  return winTex;
}

// Palazzo con finestre. L'origine è al centro: chi chiama lo appoggia a y = h/2.
export function makeBuilding(w, h, d, color) {
  const tex = windowTexture().clone();
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(h / 4)));
  tex.needsUpdate = true;
  const side = new THREE.MeshToonMaterial({ color, map: tex });
  const roof = new THREE.MeshToonMaterial({ color: 0xcfc6b8 });
  const geo = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, [side, side, roof, roof, side, side]);
  const o = new THREE.Mesh(geo, OUTLINE);
  o.scale.setScalar(1.03);
  m.add(o);
  return m;
}

export function makeLamp() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 4, 6), 0x3a3f47, 0, 2, 0));
  g.add(mesh(new THREE.SphereGeometry(0.25, 10, 8), 0xfff0a0, 0, 4.1, 0, { emissive: 0xffd860, emissiveIntensity: 0.8, outline: false }));
  return g;
}

export function makeTree() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.6, 6), 0x7a5230, 0, 0.8, 0));
  g.add(mesh(new THREE.SphereGeometry(1.0, 10, 8), 0x3fae5a, 0, 2.3, 0));
  return g;
}

// ---------- fumo (particelle a sfera che salgono e svaniscono) ----------
export class Smoke {
  constructor(scene) {
    this.scene = scene;
    this.puffs = [];
    this.geo = new THREE.SphereGeometry(0.6, 8, 6);
  }
  emit(pos, n = 1, spread = 0.6, color = 0xeeeeee) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false }));
      m.position.copy(pos);
      m.position.x += (Math.random() - 0.5) * spread;
      m.position.z += (Math.random() - 0.5) * spread;
      m.scale.setScalar(0.6 + Math.random() * 0.4);
      this.scene.add(m);
      this.puffs.push({ m, life: 1.4 + Math.random() * 0.6 });
    }
  }
  update(dt) {
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.life -= dt;
      p.m.position.y += dt * 1.1;
      p.m.scale.multiplyScalar(1 + dt * 0.7);
      p.m.material.opacity = Math.max(0, Math.min(0.85, p.life));
      if (p.life <= 0) {
        this.scene.remove(p.m);
        p.m.material.dispose();
        this.puffs.splice(i, 1);
      }
    }
  }
}
