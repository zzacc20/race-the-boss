// Modelli 3D di arredi, prodotti, attrezzi ed esterno. Le auto sono in cars.js, persone e gatto in people.js, i mattoni comuni in mesh.js.
import * as THREE from 'three';
import { SHOP_ITEMS, TIER_COLOR } from './catalog.js';
import { mesh, bake, canvasTex, label, OUTLINE } from './mesh.js';
import { makeCat } from './people.js';

export * from './mesh.js';
export * from './people.js';
export * from './cars.js';

// ---------- attrezzi e guai ----------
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

// Vetrina trasparente, da mettere nel buco del muro. Rotta si vedono le crepe e un foro.
export function makeWindow(w, h, x, y) {
  const g = new THREE.Group(), flat = { outline: false };
  const pane = new THREE.PlaneGeometry(w, h);
  const glass = new THREE.Mesh(pane, new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
  const shine = new THREE.Mesh(pane, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, map: canvasTex(220, 180, (c, cw, ch) => {
    c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(20, ch); c.lineTo(80, 0); c.lineTo(104, 0); c.lineTo(44, ch); c.fill();
    c.beginPath(); c.moveTo(64, ch); c.lineTo(124, 0); c.lineTo(132, 0); c.lineTo(72, ch); c.fill();
  }).tex }));
  const cracks = new THREE.Mesh(pane, new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, map: canvasTex(220, 180, (c) => {
    const cx = 118, cy = 86;
    c.fillStyle = '#1b1420';
    c.beginPath();
    for (let i = 0; i < 14; i++) {
      const r = i % 2 ? 16 : 40, a = (i / 14) * Math.PI * 2;
      c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    c.fill();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2.5;
    for (let i = 0; i < 11; i++) {
      const a = i * 0.58 + 0.2;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24); c.lineTo(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150); c.stroke();
    }
  }).tex }));
  cracks.visible = false;
  g.add(glass, shine, cracks);
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(w + 0.16, 0.1, 0.5), 0x1f6f8b, 0, (s * h) / 2, 0, flat), mesh(new THREE.BoxGeometry(0.1, h, 0.5), 0x1f6f8b, (s * w) / 2, 0, 0, flat));
  }
  g.add(mesh(new THREE.BoxGeometry(0.06, h, 0.08), 0x1f6f8b, 0, 0, 0, flat));
  g.position.set(x, y, 0);
  g.userData.setBroken = (b) => { cracks.visible = b; shine.visible = !b; };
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

export const makeBillboard = label;   // la stessa scritta, per le insegne della città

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
  const food = mesh(new THREE.CylinderGeometry(0.29, 0.27, 0.05, 14), 0x8a5a2b, 0, 0.15, 0, { outline: false }), empty = mesh(new THREE.CylinderGeometry(0.29, 0.27, 0.02, 14), 0x7a2418, 0, 0.15, 0, { outline: false });
  g.add(food, empty);
  g.userData.fill = (full) => { food.visible = full; empty.visible = !full; };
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

// Un oggetto adattato al suo posto: larghezza, altezza e profondità massime, appoggiato a y = 0.
function fitted(obj, w, h, d) {
  const b = new THREE.Box3().setFromObject(obj), size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const k = Math.min(w / size.x, h / size.y, d / size.z), g = new THREE.Group();
  obj.scale.multiplyScalar(k);
  obj.position.set(-c.x * k, -b.min.y * k, -c.z * k);
  g.add(obj);
  return g;
}

// Dischi e ruote sono modellati di profilo: sullo scaffale si girano verso chi guarda.
const facing = (obj, id) => { if (['dischi', 'freni', 'pneumatici', 'invernali', 'cerchi'].includes(id)) obj.rotation.y = Math.PI / 2; return obj; };

// Forma vera di ogni prodotto da scaffale. Quelli che sono anche pezzi usano il modello del pezzo.
function productShape(id, tier) {
  const { color, size: [w, h, d] } = SHOP_ITEMS[id], g = new THREE.Group(), flat = { outline: false };
  const DARK = 0x2a2d33, METAL = 0xb9c0c8, WHITE = 0xf7f3e8, TRIM = TIER_COLOR[tier - 1];
  const add = (geo, c, x = 0, y = 0, z = 0, o = flat) => { const m = mesh(geo, c, x, y, z, o); g.add(m); return m; };
  const box = (a, b, c) => new THREE.BoxGeometry(a, b, c), cyl = (a, b, c, n = 16) => new THREE.CylinderGeometry(a, b, c, n);
  switch (id) {
    case 'olio': case 'lavavetri': case 'refrigerante': // tanica con manico, tappo ed etichetta
      add(box(w, h * 0.72, d), color, 0, h * 0.36, 0, {});
      add(box(w * 0.5, h * 0.14, d * 0.7), color, -w * 0.2, h * 0.77, 0);
      add(box(w * 0.14, h * 0.2, d * 0.3), color, w * 0.38, h * 0.8, 0); add(box(w * 0.5, h * 0.06, d * 0.3), color, w * 0.18, h * 0.9, 0);
      add(cyl(0.032, 0.032, h * 0.13, 12), DARK, -w * 0.2, h * 0.9, 0);
      add(box(w * 0.78, h * 0.36, 0.01), WHITE, 0, h * 0.36, d / 2 + 0.005); add(box(w * 0.78, h * 0.09, 0.012), TRIM, 0, h * 0.42, d / 2 + 0.007);
      break;
    case 'liquidoFreni':
      add(cyl(w / 2, w / 2, h * 0.7), color, 0, h * 0.35, 0, {}); add(cyl(w * 0.22, w / 2, h * 0.14), color, 0, h * 0.77, 0);
      add(cyl(w * 0.24, w * 0.24, h * 0.16), DARK, 0, h * 0.92, 0); add(cyl(w * 0.51, w * 0.51, h * 0.3), WHITE, 0, h * 0.36, 0); add(cyl(w * 0.52, w * 0.52, h * 0.06), TRIM, 0, h * 0.42, 0);
      break;
    case 'deo': // alberello profumato, con il laccio
      for (const [y, r] of [[0.2, 0.5], [0.42, 0.4], [0.64, 0.29]]) { const c = add(new THREE.ConeGeometry(w * r * 1.3, h * 0.34, 3), color, 0, h * y + 0.02, 0, {}); c.scale.z = 0.28; c.rotation.y = Math.PI; }
      add(box(w * 0.2, h * 0.1, 0.02), 0x7a5230, 0, h * 0.04, 0); add(new THREE.TorusGeometry(w * 0.13, 0.006, 6, 14), WHITE, 0, h * 0.92, 0);
      break;
    case 'portachiavi': // anello, targhetta e chiave
      add(new THREE.TorusGeometry(0.05, 0.01, 8, 18), METAL, -0.04, h * 0.95, 0); add(box(0.11, 0.08, 0.02), color, -0.04, h * 0.4, 0.01, {}); add(box(0.07, 0.02, 0.022), TRIM, -0.04, h * 0.4, 0.012);
      add(new THREE.TorusGeometry(0.024, 0.008, 6, 12), METAL, 0.06, h * 0.75, 0); add(box(0.014, 0.08, 0.01), METAL, 0.06, h * 0.26, 0); add(box(0.03, 0.014, 0.01), METAL, 0.07, 0.01, 0);
      break;
    case 'filtroOlio':
      add(cyl(w / 2, w / 2, h * 0.86), color, 0, h * 0.43, 0, {}); add(cyl(w * 0.46, w * 0.5, h * 0.1), DARK, 0, h * 0.9, 0); add(cyl(w * 0.13, w * 0.13, h * 0.12), METAL, 0, h * 0.94, 0);
      add(cyl(w * 0.51, w * 0.51, h * 0.2), WHITE, 0, h * 0.5, 0); add(cyl(w * 0.52, w * 0.52, h * 0.06), TRIM, 0, h * 0.5, 0);
      break;
    case 'filtroAria': case 'filtroAbitacolo': { // pannello a fisarmonica, in piedi
      const H = id === 'filtroAria' ? 0.34 : h;
      for (const y of [0.02, H - 0.02]) add(box(w, 0.04, 0.09), id === 'filtroAria' ? 0xd62828 : DARK, 0, y, 0);
      for (const s of [-1, 1]) add(box(0.04, H, 0.09), id === 'filtroAria' ? 0xd62828 : DARK, (s * w) / 2, H / 2, 0);
      for (let i = 0; i < 11; i++) add(box(w / 15, H - 0.06, 0.05), i % 2 ? color : WHITE, -w / 2 + ((i + 1) * w) / 12, H / 2, 0);
      add(box(0.12, 0.05, 0.1), TRIM, 0, H - 0.02, 0);
      break;
    }
    case 'tergicristalli': // due spazzole sul cartoncino
      add(box(w, 0.3, 0.015), 0x1f6f8b, 0, 0.15, -0.03); add(box(w * 0.5, 0.06, 0.018), TRIM, 0, 0.26, -0.03);
      for (const y of [0.07, 0.17]) { add(box(w * 0.94, 0.02, 0.03), DARK, 0, y, 0); add(box(w * 0.94, 0.012, 0.012), METAL, 0, y + 0.016, 0); add(box(0.07, 0.035, 0.045), DARK, 0, y + 0.014, 0); }
      break;
    case 'lampadine': // due lampadine su un cartoncino
      add(box(w, 0.28, 0.015), 0x23262d, 0, 0.14, -0.05); add(box(w, 0.05, 0.018), TRIM, 0, 0.255, -0.05);
      for (const x of [-0.07, 0.07]) { add(new THREE.SphereGeometry(0.045, 12, 10), color, x, 0.16, 0, { outline: false, emissive: 0x554400 }); add(cyl(0.03, 0.035, 0.07, 10), METAL, x, 0.09, 0); add(cyl(0.014, 0.014, 0.03, 8), DARK, x, 0.045, 0); }
      break;
    case 'filtroCarburante':
      add(cyl(w / 2, w / 2, h * 0.6), color, 0, h * 0.5, 0, {}); for (const s of [-1, 1]) { add(cyl(w * 0.3, w * 0.3, h * 0.08), DARK, 0, h * (0.5 + s * 0.33), 0); add(cyl(0.018, 0.018, h * 0.2, 8), METAL, 0, h * (0.5 + s * 0.42), 0); }
      add(cyl(w * 0.52, w * 0.52, h * 0.1), TRIM, 0, h * 0.5, 0);
      break;
    case 'candele': // tre candele in piedi
      for (const x of [-0.1, 0, 0.1]) { add(cyl(0.02, 0.026, 0.12, 10), color, x, 0.2, 0); add(cyl(0.036, 0.036, 0.045, 6), METAL, x, 0.12, 0, {}); add(cyl(0.02, 0.02, 0.08, 10), 0x8d8478, x, 0.06, 0); add(cyl(0.012, 0.012, 0.04, 6), DARK, x, 0.28, 0); add(cyl(0.022, 0.028, 0.02, 10), TRIM, x, 0.155, 0); }
      add(box(0.3, 0.02, 0.1), 0x7a5230, 0, 0.01, 0);
      break;
    case 'pastiglie': // due pastiglie appoggiate
      for (const s of [-1, 1]) { const q = new THREE.Group(); q.add(mesh(box(0.34, 0.2, 0.03), METAL), mesh(box(0.29, 0.15, 0.045), color, 0, 0, 0.035, flat), mesh(box(0.06, 0.05, 0.032), TRIM, 0, 0.12, 0, flat)); q.position.set(s * 0.03, 0.11, s * 0.06); q.rotation.x = -0.14; g.add(q); }
      break;
    case 'cinghia': { const t = add(new THREE.TorusGeometry(0.17, 0.028, 8, 30), color, 0, 0.21, 0, {}); t.scale.set(1.15, 1, 1.6); const q = add(new THREE.TorusGeometry(0.17, 0.03, 8, 30, 0.9), TRIM, 0, 0.21, 0); q.scale.copy(t.scale); break; }
    case 'batteria':
      add(box(w, h * 0.8, d), color, 0, h * 0.4, 0, {}); add(box(w * 1.02, h * 0.1, d * 1.02), DARK, 0, h * 0.82, 0);
      for (const [x, c] of [[-0.15, 0xd62828], [0.15, 0x111111]]) add(cyl(0.028, 0.032, h * 0.16, 12), c, x, h * 0.93, 0.05);
      add(box(w * 0.7, h * 0.34, 0.01), WHITE, 0, h * 0.4, d / 2 + 0.006); add(box(w * 0.7, h * 0.1, 0.012), TRIM, 0, h * 0.44, d / 2 + 0.008);
      break;
    default: return fitted(facing(makePart(id, tier), id), w * 1.25, h * 1.1, 0.5);
  }
  return g;
}

// Modello di un oggetto in giacenza, prodotto o pezzo, pronto per uno scaffale. Ogni tipo si costruisce una volta sola e poi si copia.
const ready = new Map();
export function makeItem(id, tier) {
  const k = `${id}:${tier}`;
  if (!ready.has(k)) ready.set(k, bake(SHOP_ITEMS[id] ? productShape(id, tier) : fitted(facing(makePart(id, tier), id), 0.74, 0.56, 0.58)));
  return ready.get(k).clone();
}
// Un prodotto in vendita, con il cartellino colorato secondo la qualità sul bordo del ripiano.
export function makeProduct(id, tier) {
  const g = new THREE.Group();
  g.add(makeItem(id, tier), mesh(new THREE.BoxGeometry(0.34, 0.07, 0.02), TIER_COLOR[tier - 1], 0, -0.03, 0.32, { outline: false }));
  return g;
}

// Attrezzi che si vedono durante il montaggio (mount.js). La punta guarda verso -z, l'impugnatura verso il basso o verso +z.
export function makeTool(id) {
  const g = new THREE.Group(), flat = { outline: false }, STEEL = 0xcfd4da, DARK = 0x2a2d33, RED = 0xd62828;
  const box = (w, h, d, c, x = 0, y = 0, z = 0, o = {}) => { const m = mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, o); g.add(m); return m; };
  const rod = (r, len, c, z, n = 12, o = {}) => { const m = mesh(new THREE.CylinderGeometry(r, r, len, n), c, 0, 0, z, o); m.rotation.x = Math.PI / 2; g.add(m); return m; };
  if (id === 'pistola') { // avvitatore ad aria, con il tubo
    rod(0.085, 0.26, RED, 0.02); rod(0.06, 0.1, DARK, -0.15); rod(0.04, 0.12, STEEL, -0.25, 6);
    box(0.08, 0.24, 0.1, DARK, 0, -0.17, 0.08); box(0.03, 0.06, 0.04, STEEL, 0, -0.1, 0.01, flat);
    const hose = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.28, 0.08), new THREE.Vector3(0.05, -0.5, 0.2), new THREE.Vector3(0.3, -0.62, 0.5), new THREE.Vector3(0.8, -0.6, 0.8)]), 16, 0.022, 6), 0xffd23f, 0, 0, 0, flat);
    g.add(hose);
  } else if (id === 'chiave') { // chiave inglese
    box(0.055, 0.03, 0.46, STEEL, 0, 0, 0.1); box(0.15, 0.035, 0.1, STEEL, 0, 0, -0.14);
    for (const x of [-0.055, 0.055]) box(0.04, 0.035, 0.1, STEEL, x, 0, -0.22);
    box(0.06, 0.034, 0.16, RED, 0, 0, 0.26, flat);
  } else if (id === 'cricchetto') { // chiave a cricchetto con bussola
    rod(0.07, 0.06, STEEL, -0.1); rod(0.045, 0.12, DARK, -0.2, 6); box(0.05, 0.4, 0.04, STEEL, 0, -0.22, -0.08); box(0.06, 0.16, 0.06, 0x1f6f8b, 0, -0.38, -0.08, flat);
  } else { // cacciavite
    rod(0.018, 0.3, STEEL, -0.14, 8); rod(0.055, 0.2, 0xffd23f, 0.1, 10); rod(0.058, 0.05, DARK, 0.19, 10, flat);
  }
  return g;
}

// ---------- casa e pulizie ----------
// Sporco lasciato dai clienti: impronte di fango, cartacce o una pozza.
export function makeDirt(kind) {
  const g = new THREE.Group(), flat = { outline: false };
  const puddle = (r, c, x, z) => { const m = mesh(new THREE.CircleGeometry(r, 12), c, x, 0.002 * (1 + r), z, { ...flat, transparent: true, opacity: 0.8 }); m.rotation.x = -Math.PI / 2; g.add(m); };
  if (kind === 0) for (let i = 0; i < 5; i++) { puddle(0.1, 0x5b4630, (i % 2 ? 0.13 : -0.13), -0.5 + i * 0.25); puddle(0.065, 0x5b4630, (i % 2 ? 0.13 : -0.13), -0.38 + i * 0.25); }
  else if (kind === 1) for (const [x, z, c, r] of [[0, 0, 0xf5f0e0, 0.3], [0.32, 0.2, 0xd62828, 1.2], [-0.28, 0.24, 0xffd23f, 2.1], [0.1, -0.33, 0xf5f0e0, 0.9]]) { const p = mesh(new THREE.DodecahedronGeometry(0.11, 0), c, x, 0.08, z, {}); p.rotation.set(r, r, 0); g.add(p); }
  else for (const [r, x, z] of [[0.42, 0, 0], [0.24, 0.42, 0.14], [0.2, -0.36, -0.24], [0.1, 0.5, -0.3]]) puddle(r, 0x3b2a1c, x, z);
  return g;
}
// Letto, testata verso -z: 0 branda, 1 singolo, da 2 in su matrimoniale.
export function makeBed(tier) {
  const g = new THREE.Group(), w = tier > 1 ? 1.6 : 0.9, flat = { outline: false };
  g.add(mesh(new THREE.BoxGeometry(w, tier ? 0.3 : 0.12, 1.9), tier ? 0x8a6a45 : 0x6b7a5a, 0, tier ? 0.2 : 0.34, 0));
  if (!tier) for (const [x, z] of [[-0.4, -0.85], [0.4, -0.85], [-0.4, 0.85], [0.4, 0.85]]) g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.32, 8), 0x3a3f47, x, 0.16, z, flat));
  const y = tier ? 0.45 : 0.45;
  g.add(mesh(new THREE.BoxGeometry(w - 0.06, 0.2, 1.84), 0xf7f3e8, 0, y, 0), mesh(new THREE.BoxGeometry(w, 0.1, 1.2), [0x6b7a5a, 0xc0573a, 0x1f6f8b, 0x8a2a6b][tier], 0, y + 0.1, 0.32, flat));
  for (const x of tier > 1 ? [-0.38, 0.38] : [0]) g.add(mesh(new THREE.BoxGeometry(0.58, 0.14, 0.34), 0xffffff, x, y + 0.15, -0.66));
  if (tier) g.add(mesh(new THREE.BoxGeometry(w + 0.1, 0.95, 0.1), 0x6b4a2a, 0, 0.5, -0.97));
  return g;
}
// Scrivania con il computer, fronte verso -z.
export function makeDesk() {
  const g = new THREE.Group(), flat = { outline: false };
  g.add(mesh(new THREE.BoxGeometry(1.4, 0.06, 0.7), 0xc98b4e, 0, 0.76, 0));
  for (const x of [-0.62, 0.62]) g.add(mesh(new THREE.BoxGeometry(0.08, 0.74, 0.6), 0x8a6a45, x, 0.37, 0));
  g.add(mesh(new THREE.BoxGeometry(0.72, 0.46, 0.06), 0x23262d, 0, 1.14, 0.12), mesh(new THREE.BoxGeometry(0.64, 0.38, 0.01), 0x5cc8ff, 0, 1.14, 0.085, { ...flat, emissive: 0x2a7bff, emissiveIntensity: 0.5 }), mesh(new THREE.BoxGeometry(0.1, 0.16, 0.1), 0x23262d, 0, 0.86, 0.14, flat));
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.03, 0.17), 0xd9dde2, 0, 0.81, -0.16, flat), mesh(new THREE.BoxGeometry(0.07, 0.03, 0.11), 0xd9dde2, 0.38, 0.81, -0.16, flat));
  return g;
}
// Arredi di casa (FURNITURE in catalog.js), fronte verso +z.
export function makeFurniture(id) {
  const g = new THREE.Group(), flat = { outline: false };
  const box = (w, h, d, c, x = 0, y = 0, z = 0, o = {}) => { const m = mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, o); g.add(m); return m; };
  const cyl = (a, b, h, c, x = 0, y = 0, z = 0, o = {}) => { const m = mesh(new THREE.CylinderGeometry(a, b, h, 16), c, x, y, z, o); g.add(m); return m; };
  switch (id) {
    case 'tappeto': box(2, 0.02, 1.4, 0xc42032, 0, 0.012, 0, flat); box(1.7, 0.02, 1.1, 0xffd23f, 0, 0.018, 0, flat); box(1.5, 0.02, 0.9, 0x1f6f8b, 0, 0.024, 0, flat); break;
    case 'quadro': {
      box(1.3, 0.9, 0.05, 0x6b4a2a, 0, 1.8, 0);
      const art = canvasTex(240, 160, (c) => {
        c.fillStyle = '#ffb27a'; c.fillRect(0, 0, 240, 90); c.fillStyle = '#2a7fa8'; c.fillRect(0, 90, 240, 70);
        c.fillStyle = '#6b4a6b'; c.beginPath(); c.moveTo(30, 92); c.lineTo(95, 32); c.lineTo(118, 48); c.lineTo(138, 36); c.lineTo(215, 92); c.fill();
        c.fillStyle = '#fff4c2'; c.beginPath(); c.arc(198, 34, 15, 0, 7); c.fill();
      }).tex, m = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.78), new THREE.MeshBasicMaterial({ map: art }));
      m.position.set(0, 1.8, 0.03); g.add(m); break;
    }
    case 'lampada': cyl(0.2, 0.22, 0.05, 0x3a3f47, 0, 0.03); cyl(0.02, 0.02, 1.5, 0x3a3f47, 0, 0.78, 0, flat); cyl(0.14, 0.26, 0.3, 0xfff0a0, 0, 1.6, 0, { ...flat, emissive: 0xffd860, emissiveIntensity: 0.6 }); break;
    case 'cuccia': cyl(0.42, 0.46, 0.2, 0x1f6f8b, 0, 0.1); cyl(0.33, 0.33, 0.06, 0xffd9a0, 0, 0.2, 0, flat); break;
    case 'divano': box(2.2, 0.4, 0.95, 0x2a9d8f, 0, 0.28, 0); box(2.2, 0.6, 0.22, 0x23877b, 0, 0.7, -0.38); for (const x of [-1, 1]) box(0.22, 0.6, 0.95, 0x23877b, x, 0.42, 0); for (const x of [-0.45, 0.45]) box(0.82, 0.14, 0.66, 0x38b5a5, x, 0.53, 0.08); break;
    case 'tv': box(1.8, 0.45, 0.45, 0x8a6a45, 0, 0.23, 0); box(1.5, 0.86, 0.07, 0x17191e, 0, 0.95, -0.05); box(1.4, 0.76, 0.01, 0x3d7bd1, 0, 0.95, -0.01, { ...flat, emissive: 0x2a5bbf, emissiveIntensity: 0.5 }); break;
    case 'ficus': { const p = makeHousePlant(); p.scale.setScalar(1.3); g.add(p); break; }
    case 'cucina': box(3, 0.9, 0.7, 0xf3ead2, 0, 0.45, 0); box(3.05, 0.06, 0.75, 0x4a505c, 0, 0.93, 0, flat); box(0.7, 0.03, 0.5, 0x17191e, 0.9, 0.97, 0, flat); for (const [x, z] of [[0.75, -0.1], [1.05, -0.1], [0.75, 0.13], [1.05, 0.13]]) cyl(0.07, 0.07, 0.02, 0xd62828, x, 0.995, z, flat); cyl(0.13, 0.1, 0.18, 0xb9c0c8, 0.78, 1.08, -0.05); box(0.7, 1.9, 0.7, 0xb9c0c8, -1.2, 0.95, 0); box(1.9, 0.6, 0.4, 0xc42032, 0.4, 1.9, -0.15); break;
    case 'tavolo': cyl(0.7, 0.7, 0.06, 0xc98b4e, 0, 0.76); cyl(0.07, 0.25, 0.74, 0x8a6a45, 0, 0.37); for (const a of [0.8, 2.35, 3.95, 5.5]) { const x = Math.cos(a) * 0.95, z = Math.sin(a) * 0.95; box(0.4, 0.06, 0.4, 0xd62828, x, 0.46, z); cyl(0.03, 0.03, 0.44, 0x3a3f47, x, 0.22, z, flat); } cyl(0.12, 0.08, 0.14, 0xe0a030, 0, 0.86, 0); break;
    case 'libreria': box(1.6, 2, 0.06, 0x6b4a2a, 0, 1, -0.17); for (const y of [0.05, 0.55, 1.05, 1.55, 2]) box(1.6, 0.05, 0.4, 0x8a6a45, 0, y, 0); for (const x of [-0.8, 0.8]) box(0.05, 2, 0.4, 0x8a6a45, x, 1, 0); for (let i = 0; i < 24; i++) box(0.07, 0.28 + (i % 3) * 0.04, 0.24, [0xd62828, 0x1f6f8b, 0xe0a030, 0x2a9d5c, 0x8a5a9e][i % 5], -0.66 + (i % 8) * 0.13, 0.25 + Math.floor(i / 8) * 0.5, 0, flat); break;
  }
  return bake(g);
}

// ---------- esterno ----------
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
    case 'pneumatici': case 'invernali': {
      // Le invernali hanno i tasselli e una fascia azzurra.
      if (id === 'invernali') for (let i = 0; i < 14; i++) { const a = (i * Math.PI) / 7, k = add(box(0.24, 0.05, 0.07), 0x2f3a44, 0, Math.cos(a) * 0.42, Math.sin(a) * 0.42, flat); k.rotation.x = a; }
      if (id === 'invernali') lie(add(cyl(0.235, 0.235, 0.17, 20), 0x7fd0f5, 0, 0, 0, flat));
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

// Cartone vuoto, schiacciato.
export function makeCarton() {
  const g = new THREE.Group();
  const flap = (w, d, x, y, z, r) => { const f = mesh(new THREE.BoxGeometry(w, 0.03, d), 0xc9a06a, x, y, z); f.rotation.z = r; g.add(f); };
  flap(0.8, 0.62, 0, 0.03, 0, 0); flap(0.34, 0.6, 0.5, 0.1, 0, 0.45); flap(0.34, 0.6, -0.5, 0.1, 0, -0.45);
  g.add(mesh(new THREE.BoxGeometry(0.12, 0.035, 0.62), 0xe8d3a8, 0, 0.035, 0, { outline: false }));
  return g;
}
// Cassone del cartone, aperto verso +z.
export function makeDumpster() {
  const g = new THREE.Group(), C = 0x1f6f8b;
  g.add(mesh(new THREE.BoxGeometry(2, 0.12, 1.1), C, 0, 0.14, 0), mesh(new THREE.BoxGeometry(2, 1.15, 0.1), C, 0, 0.7, -0.5), mesh(new THREE.BoxGeometry(2, 0.85, 0.1), C, 0, 0.55, 0.5));
  for (const x of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.1, 1.05, 1.1), C, x, 0.65, 0));
  for (const [x, z, r] of [[-0.4, 0.05, 0.2], [0.35, -0.1, -0.3]]) { const c = makeCarton(); c.position.set(x, 0.75, z); c.rotation.set(0.3, r, 0.2); g.add(c); }
  const tag = label('CARTONE', 1.4, 0.4, '#1f6f8b', '#ffffff', 60);
  tag.position.set(0, 0.6, 0.56);
  g.add(tag);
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
      const cat = makeCat(true);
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
    neonText(c, 'RICAMBI  ·  ACCESSORI  ·  NAPOLI', W / 2, 334, 44, '#36d6ff', on, 760, '"Trebuchet MS", sans-serif');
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

// Cartello di un lotto da costruire: titolo, prezzo e cosa manca. Fronte verso +z.
export function makeLotSign() {
  const g = new THREE.Group(), { ctx: c, tex } = canvasTex(600, 360);
  for (const x of [-1.25, 1.25]) g.add(mesh(new THREE.BoxGeometry(0.12, 1.5, 0.12), 0x7a5230, x, 0.75, -0.08));
  g.add(mesh(new THREE.BoxGeometry(3.1, 1.9, 0.1), 0x23262d, 0, 1.95, -0.06));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.8), new THREE.MeshBasicMaterial({ map: tex }));
  face.position.set(0, 1.95, 0);
  g.add(face);
  let last = '';
  // ready: si può comprare adesso.
  g.userData.paint = ({ title, price, text, ready: on }) => {
    const now = [title, price, text, on].join('|');
    if (now === last) return;
    last = now;
    c.fillStyle = on ? '#1e9e57' : '#1f6f8b';
    c.fillRect(0, 0, 600, 360);
    c.strokeStyle = '#ffffff';
    c.lineWidth = 8;
    c.strokeRect(12, 12, 576, 336);
    c.textAlign = 'center';
    c.fillStyle = '#ffffff';
    c.font = 'bold 34px "Trebuchet MS", sans-serif';
    c.fillText(on ? 'SI PUÒ COSTRUIRE' : price ? 'QUI SI COSTRUISCE' : 'UN GIORNO, QUI', 300, 64);
    c.fillStyle = '#ffd23f';
    c.font = 'bold 66px "Trebuchet MS", sans-serif';
    c.fillText(title, 300, 142, 550);
    c.fillStyle = '#ffffff';
    c.font = 'bold 60px "Trebuchet MS", sans-serif';
    if (price) c.fillText(price, 300, 222);
    c.font = 'bold 32px "Trebuchet MS", sans-serif';
    c.fillText(text, 300, price ? 300 : 230, 550);
    tex.needsUpdate = true;
  };
  return g;
}

// Torre dell'orologio: quattro quadranti con l'ora del gioco, in lancette e in cifre.
export function makeClockTower() {
  const g = new THREE.Group(), { ctx: c, tex } = canvasTex(256, 256);
  const stone = new THREE.Group();
  stone.add(mesh(new THREE.BoxGeometry(1.9, 0.5, 1.9), 0xb9a98a, 0, 0.25, 0), mesh(new THREE.BoxGeometry(1.5, 7.2, 1.5), 0xe8dcc0, 0, 3.7, 0));
  for (const y of [4.9, 7.3]) stone.add(mesh(new THREE.BoxGeometry(1.75, 0.2, 1.75), 0xb5653a, 0, y, 0));
  const top = mesh(new THREE.ConeGeometry(1.35, 1.5, 4), 0xc0573a, 0, 8.15, 0);
  top.rotation.y = Math.PI / 4;
  stone.add(top);
  g.add(bake(stone));
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), mat), a = (i * Math.PI) / 2;
    f.position.set(Math.sin(a) * 0.765, 6.1, Math.cos(a) * 0.765);
    f.rotation.y = a;
    g.add(f);
  }
  let last = -1;
  // h: ora con i decimali. Si ridisegna ogni 5 minuti di gioco. Di notte il quadrante è scuro.
  g.userData.set = (h, night) => {
    const step = Math.floor(h * 12) + (night ? 1000 : 0);
    if (step === last) return;
    last = step;
    const m = (Math.floor(h * 12) * 5) % 60, hh = Math.floor(h), ink = night ? '#fff4c2' : '#1b1420';
    c.fillStyle = '#b5653a'; c.fillRect(0, 0, 256, 256);
    c.fillStyle = night ? '#1a1f3d' : '#fffaf0';
    c.beginPath(); c.arc(128, 128, 118, 0, Math.PI * 2); c.fill();
    c.strokeStyle = c.fillStyle = ink;
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; c.lineWidth = i % 3 ? 5 : 11; c.beginPath(); c.moveTo(128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); c.lineTo(128 + Math.sin(a) * 110, 128 - Math.cos(a) * 110); c.stroke(); }
    c.font = 'bold 38px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.fillText(`${String(hh).padStart(2, '0')}:${String(m).padStart(2, '0')}`, 128, 196);
    c.lineCap = 'round';
    for (const [a, len, w] of [[((hh % 12) + m / 60) * (Math.PI / 6), 52, 13], [(m * Math.PI) / 30, 82, 8]]) { c.lineWidth = w; c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + Math.sin(a) * len, 128 - Math.cos(a) * len); c.stroke(); }
    c.fillStyle = '#d62828'; c.beginPath(); c.arc(128, 128, 9, 0, Math.PI * 2); c.fill();
    tex.needsUpdate = true;
  };
  return g;
}

export function makePlant() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.25, 0.5, 10), 0xb5653a, 0, 0.25, 0));
  for (const [x, z, s] of [[0, 0, 0.6], [0.2, 0.15, 0.45], [-0.18, -0.1, 0.5]]) {
    g.add(mesh(new THREE.SphereGeometry(s, 10, 8), 0x3fae5a, x, 0.9, z));
  }
  return g;
}

// Pianta d'arredo per il negozio: vaso alto e foglie lunghe.
export function makeHousePlant() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.55, 16), 0xf3ead2, 0, 0.28, 0), mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.04, 16), 0x5b4630, 0, 0.55, 0, { outline: false }));
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, lean = 0.12 + (i % 4) * 0.13, h = 1.15 - (i % 4) * 0.17, leaf = mesh(new THREE.ConeGeometry(0.075, h, 5), i % 3 ? 0x2f8f4e : 0x4fb36a, Math.cos(a) * (0.05 + lean * 0.35), 0.55 + h / 2, Math.sin(a) * (0.05 + lean * 0.35), {});
    leaf.rotation.set(Math.sin(a) * lean, 0, -Math.cos(a) * lean);
    leaf.scale.z = 0.5;
    g.add(leaf);
  }
  return bake(g);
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

// Albero grande del parcheggio: la chioma cambia con la stagione (setSeason vale per tutti insieme).
const LEAF = new THREE.MeshToonMaterial({ color: 0x3fae5a }), BLOOM = new THREE.MeshToonMaterial({ color: 0xffb3cf }), SNOW = new THREE.MeshToonMaterial({ color: 0xffffff });
const crowns = [], blooms = [], snows = [];
export function makeBigTree(k = 1) {
  const g = new THREE.Group(), wood = new THREE.Group(), crown = new THREE.Group(), bloom = new THREE.Group(), snow = new THREE.Group();
  wood.add(mesh(new THREE.CylinderGeometry(0.22, 0.38, 3.4, 9), 0x6b4a2a, 0, 1.7, 0));
  for (const [a, l, y] of [[0.3, 1.9, 2.9], [2.3, 2.1, 3.1], [4.3, 1.8, 2.8], [5.4, 1.5, 3.5]]) { const b = mesh(new THREE.CylinderGeometry(0.07, 0.13, l, 7), 0x6b4a2a, Math.cos(a) * 0.62, y + l * 0.36, Math.sin(a) * 0.62); b.rotation.set(Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8); wood.add(b); }
  for (const [x, y, z, r] of [[0, 5, 0, 1.55], [1.2, 4.3, 0.3, 1.15], [-1.15, 4.4, 0.5, 1.2], [0.2, 4.2, -1.2, 1.1], [0.1, 4.1, 1.2, 1.05]]) {
    const geo = new THREE.SphereGeometry(r, 12, 9), ball = new THREE.Mesh(geo, LEAF), edge = new THREE.Mesh(geo, OUTLINE);
    ball.position.set(x, y, z);
    ball.userData.leaf = true;   // nella grafica cyberpunk è un ologramma
    edge.scale.setScalar(1.03);
    ball.add(edge);
    crown.add(ball);
    for (let i = 0; i < 5; i++) { const a = i * 1.9 + x, e = 0.4 + (i % 3) * 0.4, f = new THREE.Mesh(new THREE.SphereGeometry(0.17, 7, 5), BLOOM); f.position.set(x + Math.cos(a) * Math.cos(e) * r, y + Math.sin(e) * r, z + Math.sin(a) * Math.cos(e) * r); bloom.add(f); }
  }
  for (const [x, y, z, r] of [[0, 3.45, 0, 0.3], [0.95, 3.75, 0.3, 0.2], [-0.95, 4.05, 0.95, 0.22], [-0.5, 3.7, -1, 0.2]]) { const c = new THREE.Mesh(new THREE.SphereGeometry(r, 9, 6), SNOW); c.scale.y = 0.5; c.position.set(x, y, z); snow.add(c); }
  g.add(bake(wood), crown, bloom, snow);
  g.scale.setScalar(k);
  crowns.push(crown); blooms.push(bloom); snows.push(snow);
  return g;
}
export function setSeason(name) {
  LEAF.color.set({ primavera: 0x7cc96a, estate: 0x2f9a4c, autunno: 0xd9822b }[name] || 0x3fae5a);
  for (const c of crowns) c.visible = name !== 'inverno';
  for (const b of blooms) b.visible = name === 'primavera';
  for (const s of snows) s.visible = name === 'inverno';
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
