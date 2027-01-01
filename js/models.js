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
export function makeDesk() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(1.8, 0.08, 1.2), 0x9c6b3c, 0, 0.8, 0));
  for (const [x, z] of [[-0.8, -0.5], [0.8, -0.5], [-0.8, 0.5], [0.8, 0.5]]) {
    g.add(mesh(new THREE.BoxGeometry(0.08, 0.8, 0.08), 0x6b4a2b, x, 0.4, z));
  }
  return g;
}

export function makeMonitor(title, color) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(1.0, 0.7, 0.08), 0x2b2d33, 0, 1.2, 0));
  const { tex } = canvasTex(256, 160, (c, w, h) => {
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff';
    c.font = 'bold 26px Trebuchet MS, sans-serif';
    c.textAlign = 'center';
    c.fillText(title, w / 2, 60);
    c.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 5; i++) c.fillRect(30, 90 + i * 12, 60 + ((i * 53) % 120), 6);
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.6), new THREE.MeshBasicMaterial({ map: tex }));
  screen.position.set(0, 1.2, -0.045);
  screen.rotation.y = Math.PI;
  g.add(screen);
  return g;
}

export function makeCounter() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(3.2, 1.0, 1.0), 0x9c6b3c, 0, 0.5, 0));
  g.add(mesh(new THREE.BoxGeometry(3.4, 0.1, 1.2), 0xf0dfb8, 0, 1.05, 0));
  g.add(mesh(new THREE.BoxGeometry(0.6, 0.35, 0.5), 0x7aa2c9, 1.0, 1.28, 0));
  g.add(mesh(new THREE.BoxGeometry(3.2, 2.0, 0.3), 0x7a5230, 0, 1.0, -0.8));
  const colors = [0xe74c3c, 0x2ecc71, 0xf1c40f, 0x3498db, 0xe67e22, 0x9b59b6];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 6; i++) {
      g.add(mesh(new THREE.BoxGeometry(0.3, 0.38, 0.22), colors[(i + row) % colors.length], -1.3 + i * 0.52, 0.6 + row * 0.45, -0.8));
    }
  }
  return g;
}

export function makeCalendar(color) {
  const { tex } = canvasTex(160, 200, (c, w, h) => {
    c.fillStyle = '#fffaf0';
    c.fillRect(0, 0, w, h);
    c.fillStyle = color;
    c.fillRect(0, 0, w, 50);
    c.fillStyle = '#ffffff';
    c.font = 'bold 26px Trebuchet MS, sans-serif';
    c.textAlign = 'center';
    c.fillText('2027', w / 2, 36);
    c.fillStyle = '#333333';
    c.font = '14px sans-serif';
    for (let r = 0; r < 5; r++) for (let k = 0; k < 7; k++) c.fillText(String(r * 7 + k + 1), 16 + k * 20, 78 + r * 20);
    c.fillStyle = color;
    c.fillRect(30, 172, 100, 12);
    c.fillStyle = '#222';
    c.beginPath(); c.arc(50, 186, 7, 0, Math.PI * 2); c.arc(110, 186, 7, 0, Math.PI * 2); c.fill();
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.25), new THREE.MeshBasicMaterial({ map: tex }));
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
// Auto di passaggio: senza alettone e turbo, e unita in poche mesh.
export function makeNpcCar(color, opts = {}) {
  const car = makeCar(color, opts);
  car.userData.setParts({ motore: 2, freni: 1, sospensioni: 1, marmitta: 1, cerchi: 0, turbo: 0, clacson: 0 });
  const { bar } = car.userData;
  car.scale.setScalar(0.92);
  bake(car);
  car.userData = { bar };
  return car;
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
