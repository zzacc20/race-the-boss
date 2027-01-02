// Auto e furgone: carrozzerie modellate per sezioni, livree disegnate su tela, ruote che girano e sterzano.
// Origine a terra, il muso guarda verso -z. Ingombro 2 × 4,2 metri, ruote a z ±1,3.
// Ogni sagoma si costruisce una volta sola: le auto uguali condividono le forme, così crearne una costa poco.
import * as THREE from 'three';
import { mesh, merge, sorted, rbox, swell, soft, glossy, blob, canvasTex, label, OUTLINE, TRIM } from './mesh.js';
import { STYLES, NO_STYLE, styleOf } from './catalog.js';

export const WHEEL = { x: 0.86, y: 0.44, z: 1.3, r: 0.44 };
const ARCH = 0.52;                       // raggio del passaruota
const LONG = 4.4, TALL = 1.8, WIDE = 2.2;   // metri coperti dalla tela della livrea: due fianchi e la vista dall'alto
const DARK = 0x24272e, CHROME = 0xdfe4ea, INSIDE = 0x2f333c;

const cache = new Map();
const once = (k, make) => { if (!cache.has(k)) cache.set(k, make()); return cache.get(k); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ID = new THREE.Matrix4();

// Curva liscia per i punti [z, valore], senza gobbe tra un punto e l'altro.
function curve(pts) {
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (z) => {
    if (z <= pts[0][0]) return pts[0][1];
    if (z >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0;
    while (z > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], t = (z - pts[i][0]) / h, u = t * t, w = u * t;
    return (2 * w - 3 * u + 1) * pts[i][1] + (w - 2 * u + t) * h * m[i] + (3 * u - 2 * w) * pts[i + 1][1] + (w - u) * h * m[i + 1];
  };
}

// ---------- sagome ----------
// top: altezza di cofano, fianchi e baule. half: mezza larghezza. low: bordo sotto. round: quanto è morbida la spalla.
// cab: abitacolo. a, b = base e cima del parabrezza; c, d = cima e base del lunotto; h = altezza; in = quanto rientra il tetto; p = montante.
const SHAPES = {
  utilitaria: {
    top: [[-2.1, 0.62], [-2.02, 0.76], [-1.75, 0.87], [-1, 0.97], [0, 1], [1.7, 1.02], [2.02, 0.98], [2.1, 0.86]],
    half: [[-2.1, 0.74], [-1.98, 0.88], [-1.6, 0.95], [0, 0.97], [1.5, 0.96], [2, 0.9], [2.1, 0.8]],
    low: [[-2.1, 0.42], [-1.9, 0.32], [0, 0.27], [1.9, 0.33], [2.1, 0.44]],
    round: 0.15, cab: { a: -1.02, b: -0.38, c: 1.5, d: 2.0, h: 0.66, in: 0.15, p: 0.42, end: 1.42 },
  },
  berlina: {
    top: [[-2.1, 0.6], [-2.02, 0.75], [-1.7, 0.86], [-0.9, 0.95], [0, 0.98], [1.4, 1.0], [1.95, 1.0], [2.05, 0.93], [2.1, 0.82]],
    half: [[-2.1, 0.76], [-1.98, 0.9], [-1.6, 0.96], [0, 0.97], [1.6, 0.97], [2, 0.9], [2.1, 0.8]],
    low: [[-2.1, 0.4], [-1.9, 0.3], [0, 0.26], [1.9, 0.32], [2.1, 0.42]],
    round: 0.16, cab: { a: -0.85, b: -0.22, c: 0.78, d: 1.42, h: 0.6, in: 0.17, p: 0.3, end: 0.98 },
  },
  coupe: {
    top: [[-2.1, 0.55], [-2.02, 0.68], [-1.65, 0.8], [-1.2, 0.88], [-0.6, 0.93], [0.4, 0.95], [1.4, 1.02], [1.9, 1.04], [2.04, 0.99], [2.1, 0.86]],
    half: [[-2.1, 0.72], [-1.98, 0.88], [-1.5, 0.97], [-0.5, 0.94], [0.4, 0.94], [1.3, 1], [1.9, 0.95], [2.1, 0.82]],
    low: [[-2.1, 0.34], [-1.9, 0.27], [0, 0.24], [1.9, 0.3], [2.1, 0.42]],
    round: 0.2, cab: { a: -0.72, b: 0.06, c: 0.6, d: 1.66, h: 0.58, in: 0.2, p: 0.5, end: 0.9 },
  },
  vecchia: {
    top: [[-2.1, 0.7], [-2.04, 0.84], [-1.85, 0.93], [-1, 0.98], [0, 1], [1.8, 1], [2.04, 0.95], [2.1, 0.86]],
    half: [[-2.1, 0.82], [-2.02, 0.9], [-1.7, 0.94], [0, 0.95], [1.7, 0.94], [2.02, 0.9], [2.1, 0.82]],
    low: [[-2.1, 0.42], [-1.9, 0.34], [0, 0.3], [1.9, 0.34], [2.1, 0.44]],
    round: 0.09, cab: { a: -0.98, b: -0.58, c: 1.5, d: 1.94, h: 0.68, in: 0.1, p: 0.36, end: 1.44 },
  },
};
const profiles = (id) => once(`curve:${id}`, () => {
  const s = SHAPES[id], { a, b, c, d, h } = s.cab;
  return {
    ...s, top: curve(s.top), half: curve(s.half), low: curve(s.low),
    roof: curve([[a, 0], [(a + b) / 2, h * 0.53], [b - 0.04, h * 0.93], [b + 0.14, h], [(b + c) / 2, h + 0.025], [c - 0.12, h], [c + 0.06, h * 0.93], [(c + d) / 2, h * 0.52], [d, 0]]),
  };
});

// Reticolo di punti (sezioni × colonne) in triangoli, con le normali lisce di tutta la forma.
// kind(i, j): in che gruppo finisce quel quadrato, o null per saltarlo. Restituisce gruppo -> [posizioni, normali, tele].
function grid(rows, kind, uvOf) {
  const nc = rows[0].length, pos = [], idx = [];
  for (const r of rows) for (const p of r) pos.push(...p);
  const at = (i, j) => i * nc + j;
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < nc - 1; j++) idx.push(at(i, j), at(i + 1, j), at(i, j + 1), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const nor = g.attributes.normal, out = {};
  let t = 0;
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < nc - 1; j++, t += 6) {
    const k = kind(i, j);
    if (!k) continue;
    const o = (out[k] = out[k] || [[], [], []]), side = uvOf(i, j);
    for (let q = 0; q < 6; q++) {
      const v = idx[t + q], x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      o[0].push(x, y, z);
      o[1].push(nor.getX(v), nor.getY(v), nor.getZ(v));
      o[2].push(...project(x, y, z, side));
    }
  }
  return out;
}
// Punto della carrozzeria -> punto della tela. side: -1 fianco sinistro, 1 destro, 0 visto dall'alto.
function project(x, y, z, side) {
  const u = side > 0 ? LONG / 2 - z : z + LONG / 2, v = side ? (side > 0 ? TALL : 0) + TALL - y : 2 * TALL + WIDE / 2 + x;
  return [u / LONG, 1 - v / (2 * TALL + WIDE)];
}
const geometry = ([p, n, uv]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
};
const join = (...all) => all.reduce((a, b) => a.map((x, i) => x.concat(b[i])));
// Metà sezione -> sezione intera, da sinistra in basso a destra in basso, passando per il tetto.
const whole = (half) => [...half.map(([x, y, z]) => [-x, y, z]), ...half.slice(0, -1).reverse()];

const SIDE = [0, 0.1, 0.34, 0.6, 0.66, 0.84, 1], ARC = [0.3, 0.62, 0.95, 1.28], FLAT = [1, 0.7, 0.36, 0];
function bodyRows(P) {
  const zs = [-2.1, -2.09, -2.06, -2.0, -1.92, 2.1, 2.09, 2.06, 2.0, 1.92];
  for (let z = -0.6; z <= 0.6; z += 0.2) zs.push(z);
  for (const c of [-WHEEL.z, WHEEL.z]) {
    zs.push(c - ARCH - 0.004, c + ARCH + 0.004);
    for (let k = 0; k <= 12; k++) zs.push(c - ARCH * Math.cos((k * Math.PI) / 12));
  }
  zs.sort((a, b) => a - b);
  return zs.map((z) => {
    const c = z < 0 ? -WHEEL.z : WHEEL.z, off = Math.abs(z - c), low = P.low(z), top = P.top(z), half = P.half(z);
    const y0 = off <= ARCH ? Math.max(low, WHEEL.y + Math.sqrt(Math.max(0, ARCH * ARCH - off * off))) : low;
    // Sopra le ruote il parafango fa la gobba, se il cofano è basso.
    const hump = Math.max(0, WHEEL.y + ARCH + 0.05 - top) * clamp(1 - (off / 0.95) ** 2, 0, 1) ** 1.5, peak = top + hump;
    const r = Math.min(P.round, (top - low) * 0.45), ry = Math.min(r, (peak - y0) * 0.8), y1 = peak - ry;
    const wide = (y) => {
      const t = clamp((y - low) / Math.max(0.05, top - r - low), 0, 1), near = Math.hypot(off, y - WHEEL.y) - ARCH;
      const waist = t > 0.63 ? -0.018 : 0;   // piega lungo il fianco
      return half * (1 - 0.09 * (1 - t) ** 3 - 0.03 * t * t) + waist + 0.05 * clamp(1 - near / 0.2, 0, 1) ** 2;
    };
    const out = SIDE.map((f) => { const y = y0 + (y1 - y0) * f; return [wide(y), y, z]; });
    const xs = wide(y1);
    for (const a of ARC) out.push([xs - r + r * Math.cos(a), y1 + ry * Math.sin(a), z]);
    for (const f of FLAT) out.push([(xs - r) * f, top + hump * f ** 2.6 + 0.03 * (1 - f * f), z]);
    return whole(out);
  });
}
const COLS = SIDE.length + ARC.length, TOTAL = (COLS + FLAT.length) * 2 - 1;
// Colonna della sezione -> faccia della tela: fianchi fino a metà della spalla, poi il tetto.
const sideOf = (edge, total) => (i, j) => (j < edge ? -1 : j >= total - 1 - edge ? 1 : 0);

// Muso e coda: la sezione chiusa da un ventaglio.
function cap(row, back) {
  const z = row[0][2], cy = row.reduce((n, p) => n + p[1], 0) / row.length, o = [[], [], []];
  for (let j = 0; j < row.length; j++) {
    const a = row[j], b = row[(j + 1) % row.length];
    for (const p of back ? [[0, cy, z], b, a] : [[0, cy, z], a, b]) { o[0].push(...p); o[1].push(0, 0, back ? 1 : -1); o[2].push(...project(p[0], p[1], p[2], 0)); }
  }
  return o;
}

const SIDE2 = [0, 0.07, 0.5, 0.94, 1], ARC2 = [0.45, 0.95, 1.4];
function cabRows(P) {
  const { a, b, c, d, p, end } = P.cab, zs = [a, a + 0.05, b - 0.03, b + 0.06, p - 0.05, p + 0.05, end, end + 0.06, c - 0.06, c + 0.04, d - 0.06, d];
  for (let k = 1; k < 5; k++) { zs.push(a + ((b - a) * k) / 5); zs.push(c + ((d - c) * k) / 5); }
  for (let z = b + 0.2; z < c - 0.1; z += 0.22) zs.push(z);
  const rows = [...new Set(zs)].sort((x, y) => x - y).filter((z, i, all) => !i || z - all[i - 1] > 0.004);
  return rows.map((z) => {
    const h = Math.max(0.004, P.roof(z)), base = P.top(z) - 0.012, wb = P.half(z) - 0.13, r = Math.min(0.12, h * 0.45);
    const x = (y) => wb - P.cab.in * ((y / P.cab.h) ** 1.3);
    const out = SIDE2.map((f) => [x((h - r) * f), base + (h - r) * f, z]), xs = x(h - r);
    for (const k of ARC2) out.push([xs - r + r * Math.cos(k), base + h - r + r * Math.sin(k), z]);
    for (const f of FLAT) out.push([(xs - r) * f, base + h + 0.03 * (1 - f * f) * Math.min(1, h / 0.3), z]);
    return whole(out);
  });
}

// Lamiera, vetri e contorno di una sagoma.
const shell = (id) => once(`shell:${id}`, () => {
  const P = profiles(id), body = bodyRows(P), cab = cabRows(P), { a, b, c, d, p, end } = P.cab;
  const edge = SIDE2.length + ARC2.length, total = (edge + FLAT.length) * 2 - 1;
  const A = grid(body, () => 'paint', sideOf(COLS - 2, TOTAL));
  const B = grid(cab, (i, j) => {
    const z = (cab[i][0][2] + cab[i + 1][0][2]) / 2, k = j < total / 2 ? j : total - 2 - j, h = P.roof(z);
    if (k >= 1 && k < SIDE2.length - 2) return h > 0.16 && Math.abs(z - p) > 0.05 && z < end ? 'glass' : 'paint';
    return k >= edge && ((z > a + 0.05 && z < b - 0.03) || (z > c + 0.04 && z < d - 0.06)) ? 'glass' : 'paint';
  }, sideOf(edge - 2, total));
  const paint = geometry(join(A.paint, B.paint, cap(body[0], false), cap(body[body.length - 1], true)));
  return { paint, glass: geometry(B.glass), line: swell(paint) };
});

// Interno del passaruota, visto da sotto.
function lining() {
  const g = new THREE.CylinderGeometry(ARCH + 0.01, ARCH + 0.01, 0.42, 16, 1, true, -Math.PI / 2, Math.PI), i = g.index.array, n = g.attributes.normal;
  for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]];
  for (let k = 0; k < n.count; k++) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k));
  g.rotateZ(Math.PI / 2);
  g.rotateX(-Math.PI / 2);
  return g;
}

// ---------- pezzi fissi ----------
// Unisce quello che 'build' aggiunge, una volta per ogni chiave. add(forma, colore, x, y, z, opzioni).
function pack(key, build) {
  return once(key, () => {
    const g = new THREE.Group();
    build((geo, c, x = 0, y = 0, z = 0, o = {}) => { const m = mesh(geo, c, x, y, z, { shine: 1, ...o }); g.add(m); return m; });
    g.updateMatrixWorld(true);
    const { solid, lines } = sorted(g);
    return { trim: merge(solid, ID, { color: 4 }), line: lines.length ? merge(lines, ID) : null };
  });
}
function place(parent, { trim, line }) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(trim, TRIM));
  if (line) g.add(new THREE.Mesh(line, OUTLINE));
  parent.add(g);
  return g;
}
const flat = { outline: false }, dull = { shine: 0 }, lamp = { outline: false, shine: 2 };
const cyl = (r, h, n = 14) => new THREE.CylinderGeometry(r, r, h, n);
const ball = (sx, sy, sz) => { const g = new THREE.SphereGeometry(1, 14, 10); g.scale(sx, sy, sz); g.computeVertexNormals(); return g; };

function trims(add, id, look) {
  const P = profiles(id), { a, b, c, d } = P.cab, old = id === 'vecchia', race = look === 'corsa', bumper = old ? CHROME : DARK;
  const rod = (r, len, col, x, y, z, ax, o) => { const m = add(cyl(r, len), col, x, y, z, o); m.rotation[ax] = Math.PI / 2; return m; };
  // Sotto: pianale scuro, albero e tubo di scarico; dentro i passaruota non si vede attraverso.
  add(rbox(1.26, 0.36, 3.7, 0.1), 0x17191e, 0, 0.48, 0, { ...flat, ...dull });
  add(rbox(1.72, 0.08, 1.36, 0.03), 0x1d2026, 0, 0.3, 0, { ...flat, ...dull });
  rod(0.05, 2.5, 0x6b6f76, 0, 0.28, 0.1, 'x', flat); rod(0.045, 3.3, 0x8d8478, 0.42, 0.27, 0.35, 'x', flat);
  for (const z of [-WHEEL.z, WHEEL.z]) { rod(0.05, 1.5, 0x4a505c, 0, 0.42, z, 'z', flat); for (const s of [-1, 1]) add(lining(), 0x131519, s * 0.77, WHEEL.y, z, { ...flat, ...dull }); }
  // Paraurti, mascherina e targhe.
  add(rbox(2 * P.half(-1.95) + 0.02, old ? 0.13 : 0.2, 0.2, 0.07), bumper, 0, old ? 0.5 : 0.4, -2.03);
  add(rbox(2 * P.half(1.95) + 0.02, old ? 0.13 : 0.2, 0.2, 0.07), bumper, 0, old ? 0.5 : 0.44, 2.03);
  add(rbox(old ? 1.1 : 0.96, old ? 0.2 : 0.13, 0.05, 0.03), 0x15171b, 0, old ? 0.72 : 0.6, -2.1, flat);
  for (let i = -1; i <= 1; i++) add(rbox(old ? 1.06 : 0.92, 0.014, 0.02, 0.005), CHROME, 0, (old ? 0.72 : 0.6) + i * (old ? 0.055 : 0.036), -2.126, flat);
  for (const s of [-1, 1]) {
    add(rbox(0.46, 0.11, 0.02, 0.01), 0xf7f7f2, 0, s < 0 ? 0.41 : 0.66, s * 2.14, { ...flat, ...dull });
    for (const x of [-0.205, 0.205]) add(rbox(0.045, 0.108, 0.022, 0.005), 0x2a5bbf, x, s < 0 ? 0.41 : 0.66, s * 2.141, { ...flat, ...dull });
  }
  // Fari, frecce e stop.
  for (const s of [-1, 1]) {
    if (old) {
      rod(0.15, 0.07, CHROME, s * 0.62, 0.73, -2.09, 'x', {}); rod(0.118, 0.09, 0xfff2bf, s * 0.62, 0.73, -2.1, 'x', lamp);
      add(rbox(0.14, 0.26, 0.05, 0.02), 0xe5262f, s * 0.74, 0.76, 2.09, lamp);
    } else {
      const f = add(ball(0.21, 0.092, 0.1), 0xfff2bf, s * 0.62, P.top(-2) - 0.02, -2.0, { shine: 2 });
      f.rotation.set(0.15, -s * 0.42, -s * 0.12);
      add(rbox(0.42, 0.1, 0.06, 0.03), 0xe5262f, s * 0.58, P.top(2) - 0.17, 2.09, { shine: 2 });
      add(rbox(0.1, 0.1, 0.062, 0.02), 0xffb02e, s * 0.84, P.top(2) - 0.17, 2.05, lamp);
    }
    add(rbox(0.13, 0.05, 0.03, 0.015), 0xffb02e, s * 0.7, old ? 0.5 : 0.44, -2.13, lamp);
    // Fiancate: portiere, maniglie, specchietto e minigonna.
    const wall = (z) => P.half(z) * 0.985;
    for (const z of [P.cab.a + 0.34, P.cab.p]) add(rbox(0.012, 0.5, 0.018, 0.004), 0x15171b, s * (wall(z) - 0.002), 0.64, z, { ...flat, ...dull });
    add(rbox(0.03, 0.03, 0.15, 0.012), CHROME, s * (wall(0.2) - 0.006), 0.84, P.cab.p - 0.16, flat);
    if (!old) add(rbox(0.1, 0.09, 1.46, 0.03), DARK, s * (P.half(0) - 0.05), 0.28, 0, { ...flat, ...dull });
    add(rbox(0.16, 0.11, 0.1, 0.045), old ? CHROME : DARK, s * (P.half(a) + 0.04), P.top(a) + 0.13, a + 0.3);
  }
  // Abitacolo: cruscotto, volante, sedili.
  const base = P.top(0) + 0.02, wb = P.half(0) - 0.17, seat = old ? 0x7a4a2c : race ? 0xb3202c : 0x50555f, row = (b + c) / 2;
  const deck = [];
  for (let k = 0; k < 10; k++) { const z = a + 0.1 + ((d - a - 0.2) * k) / 9, w = P.half(z) - 0.17; deck.push([[-w, P.top(z) + 0.026, z], [0, P.top(z) + 0.036, z], [w, P.top(z) + 0.026, z]]); }
  add(geometry(grid(deck, () => 'all', () => 0).all.slice(0, 2)), INSIDE, 0, 0, 0, { ...flat, ...dull });
  add(rbox(2 * wb - 0.06, 0.12, 0.3, 0.05), 0x1d2026, 0, base + 0.06, a + 0.42, { ...flat, ...dull });
  const wheel = add(new THREE.TorusGeometry(0.13, 0.02, 8, 18), 0x15171b, -0.36, base + 0.17, a + 0.64, { ...flat, ...dull });
  wheel.rotation.x = -0.4;
  for (const x of [-0.36, 0.36]) {
    add(rbox(0.46, 0.36, 0.13, 0.06), seat, x, base + 0.16, Math.min(row, b + 0.72), { ...flat, ...dull });
    if (!race) add(rbox(0.2, 0.1, 0.09, 0.04), seat, x, base + 0.38, Math.min(row, b + 0.72), { ...flat, ...dull });
  }
  if (c - b > 0.9) add(rbox(2 * wb - 0.1, 0.3, 0.14, 0.06), seat, 0, base + 0.14, c - 0.08, { ...flat, ...dull });
  if (look !== 'mia') rod(0.06, 0.24, 0x8d9299, 0.55, 0.32, 2.1, 'x', {});

  if (race) { // parafanghi larghi, splitter e presa d'aria
    add(rbox(2.02, 0.05, 0.4, 0.02), 0x17191e, 0, 0.27, -2.06); add(rbox(0.56, 0.11, 0.5, 0.05), 0x17191e, 0, P.top(-1.2) + 0.06, -1.2);
    add(rbox(0.42, 0.06, 0.03, 0.01), 0x6b6f76, 0, P.top(-1.45) + 0.08, -1.46, flat);
    for (const s of [-1, 1]) add(rbox(0.1, 0.05, 1.5, 0.02), 0xd62828, s * 0.95, 0.24, 0, flat);
  }
  if (old) { // portapacchi con il materasso e una valigia
    roofRack(add, P);
    const y = P.top(0) + P.cab.h;
    add(rbox(1.0, 0.16, 1.24, 0.07), 0xe9dfc8, 0, y + 0.22, 0.42, dull);
    for (const z of [0.1, 0.44, 0.78]) add(rbox(1.02, 0.17, 0.07, 0.03), 0x4a7fb5, 0, y + 0.22, z, { ...flat, ...dull });
    add(rbox(0.6, 0.2, 0.42, 0.04), 0x8a4b23, 0.05, y + 0.4, 0.5, dull); add(rbox(0.62, 0.03, 0.05, 0.01), 0xd9a520, 0.05, y + 0.42, 0.3, flat);
  }
  if (look === 'taxi') add(rbox(0.62, 0.2, 0.2, 0.05), 0xffd23f, 0, P.top(0) + P.cab.h + 0.13, 0.1, { shine: 2 });
}
function roofRack(add, P) {
  const y = P.top(0) + P.cab.h, z = (P.cab.b + P.cab.c) / 2, len = Math.min(1.5, P.cab.c - P.cab.b + 0.1);
  for (const s of [-1, 1]) { const m = add(cyl(0.022, len, 8), 0x2b2e35, s * 0.54, y + 0.12, z); m.rotation.x = Math.PI / 2; for (const k of [-0.42, 0.42]) add(cyl(0.02, 0.14, 8), 0x2b2e35, s * 0.54, y + 0.05, z + k * len, flat); }
  for (let i = 0; i < 4; i++) { const m = add(cyl(0.018, 1.08, 8), 0x8d9299, 0, y + 0.12, z + (i / 3 - 0.5) * len * 0.9, flat); m.rotation.z = Math.PI / 2; }
}

// ---------- ruote ----------
const TYRE = [[0.26, -0.15], [0.37, -0.165], [0.42, -0.135], [0.44, -0.07], [0.44, 0.07], [0.42, 0.135], [0.37, 0.165], [0.26, 0.15]];
// rim: colore dei cerchi. band: fascia colorata sulla gomma, o 0. disc: freni in vista.
const wheelShape = (rim, band = 0, disc = true) => pack(`wheel:${rim}:${band}:${disc}`, (add) => {
  const t = new THREE.LatheGeometry(TYRE.map(([r, x]) => new THREE.Vector2(r, x)), 24);
  add(t, 0x1b1c20, 0, 0, 0, { ...flat, shine: 0 }).rotation.z = -Math.PI / 2;
  const disk = (r, w, c, n = 20, o = flat) => { const m = add(cyl(r, w, n), c, 0, 0, 0, o); m.rotation.z = Math.PI / 2; return m; };
  disk(0.27, 0.2, 0x23262d);
  if (disc) disk(0.17, 0.215, 0xa9aeb5);
  if (band) for (const s of [-1, 1]) { const m = add(new THREE.TorusGeometry(0.335, 0.03, 6, 26), band, s * 0.15, 0, 0, { ...flat, shine: 0 }); m.rotation.y = Math.PI / 2; m.scale.z = 0.5; }
  for (const s of [-1, 1]) {
    const ring = add(new THREE.TorusGeometry(0.262, 0.024, 8, 26), rim, s * 0.13, 0, 0, flat);
    ring.rotation.y = Math.PI / 2;
    for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5, m = add(rbox(0.035, 0.25, 0.075, 0.015, 1), rim, s * 0.125, Math.cos(a) * 0.13, Math.sin(a) * 0.13, flat); m.rotation.x = a; }
    const hub = add(cyl(0.055, 0.03, 12), 0xdfe4ea, s * 0.145, 0, 0, flat); hub.rotation.z = Math.PI / 2;
  }
});
const RIMS = [0xc9ced5, 0xaab0b6, 0x3d7bd1, 0xf0b429];   // secondo la qualità dei cerchi montati

function addWheels(car, { rim = RIMS[0], band = 0, disc = true, x = WHEEL.x, z = [-WHEEL.z, WHEEL.z], k = 1 } = {}) {
  const wheels = [];
  for (const [sx, sz] of [[-1, z[0]], [1, z[0]], [-1, z[1]], [1, z[1]]]) {
    const w = new THREE.Group(), spin = new THREE.Mesh(wheelShape(rim, band, disc).trim, TRIM);
    w.position.set(sx * x, WHEEL.y, sz);
    spin.scale.setScalar(k);
    w.add(spin);
    w.userData.spin = spin;
    car.add(w);
    wheels.push(w);
  }
  return wheels;
}

// ---------- livree ----------
// La vernice è un disegno: due fianchi e la vista dall'alto, in metri. side(fn): (z, y) con y verso l'alto; top(fn): (z, x).
const WHITE = '#fdfbf4', INK = '#1b1420';
const css = (c) => (typeof c === 'string' ? c : `#${c.toString(16).padStart(6, '0')}`);
const light = (c) => { const k = new THREE.Color(c); return 0.3 * k.r + 0.59 * k.g + 0.11 * k.b > 0.5; };
function paintTex(key, px, draw) {
  return once(`tex:${key}`, () => {
    const H = 2 * TALL + WIDE, { tex } = canvasTex(Math.round(LONG * px), Math.round(H * px), (c) => {
      c.scale(px, px);
      const area = (y, h, fn) => { c.save(); c.beginPath(); c.rect(0, y, LONG, h); c.clip(); fn(); c.restore(); };
      draw(c, {
        fill: (col) => { c.fillStyle = css(col); c.fillRect(0, 0, LONG, H); },
        side: (fn) => { for (const s of [1, -1]) area(s > 0 ? 0 : TALL, TALL, () => { c.translate(LONG / 2, s > 0 ? TALL : 2 * TALL); c.scale(s, -1); fn(c, s); }); },
        top: (fn) => area(2 * TALL, WIDE, () => { c.translate(LONG / 2, 2 * TALL + WIDE / 2); fn(c); }),
      });
    });
    tex.anisotropy = 4;
    return tex;
  });
}
const rects = (c, col, list) => { c.fillStyle = css(col); for (const r of list) c.fillRect(...r); };
const checks = (c, x, y, n, rows, s) => { for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { c.fillStyle = (i + j) % 2 ? WHITE : INK; c.fillRect(x + i * s, y + j * s, s + 0.003, s + 0.003); } };
// Lingue di fuoco da sinistra a destra: list di [inizio, fine, mezzo spessore, centro].
function flames(c, x, tongues) {
  for (const [col, k] of [['#ffd23f', 1], ['#ff8a1f', 0.74], ['#e5262f', 0.46]]) {
    c.fillStyle = col;
    for (const [len, w, y] of tongues) {
      const l = len * (0.45 + 0.55 * k), h = w * k;
      c.beginPath();
      c.moveTo(x, y - h);
      c.bezierCurveTo(x + l * 0.35, y - h * 1.1, x + l * 0.5, y - h * 0.1, x + l, y + h * 0.35);
      c.bezierCurveTo(x + l * 0.6, y + h * 0.5, x + l * 0.45, y + h * 1.05, x, y + h);
      c.fill();
    }
  }
}
// Il testo sui fianchi si raddrizza: la tela lì è capovolta, e su un lato anche specchiata.
function write(c, s, text, x, y, size, col) {
  c.save();
  c.translate(x, y);
  c.scale(s * 0.01, -0.01);
  c.fillStyle = col;
  c.font = `bold ${size * 100}px "Trebuchet MS", sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, 0, 3);
  c.restore();
}

const STRIPES = {
  doppia(c, t, col, P) { const ink = light(col) ? '#c42032' : WHITE; t.top(() => rects(c, ink, [[-2.2, -0.36, 4.4, 0.25], [-2.2, 0.11, 4.4, 0.25]])); },
  fianco(c, t, col) {
    const ink = light(col) ? INK : WHITE;
    t.side(() => {
      c.fillStyle = ink; c.beginPath(); c.moveTo(-2.2, 0.52); c.lineTo(0.9, 0.6); c.lineTo(2.2, 0.86); c.lineTo(2.2, 0.62); c.lineTo(0.95, 0.46); c.lineTo(-2.2, 0.42); c.fill();
      c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(-2.2, 0.38); c.lineTo(0.97, 0.415); c.lineTo(2.2, 0.56); c.lineTo(2.2, 0.51); c.lineTo(0.98, 0.37); c.lineTo(-2.2, 0.345); c.fill();
    });
  },
  fiamme(c, t) {
    t.side(() => flames(c, -2.2, [[2.5, 0.2, 0.38], [3.2, 0.22, 0.62], [2.3, 0.2, 0.88]]));
    t.top(() => flames(c, -2.2, [[1.35, 0.3, -0.72], [1.9, 0.27, -0.3], [1.9, 0.27, 0.3], [1.35, 0.3, 0.72], [1.2, 0.26, 0]]));
  },
  scacchi(c, t) {
    t.side(() => { checks(c, -2.2, 0.42, 36, 2, 0.123); rects(c, '#ffd23f', [[-2.2, 0.39, 4.4, 0.03], [-2.2, 0.667, 4.4, 0.03]]); });
    t.top(() => checks(c, -2.2, -0.246, 36, 4, 0.123));
  },
};
// Livree di chi passa: taxi, forze dell'ordine, auto scassate, piloti.
const LIVERY = {
  taxi(c, t) { t.side(() => { rects(c, '#ffd23f', [[-2.2, 0.56, 4.4, 0.17]]); checks(c, -2.2, 0.5, 74, 1, 0.06); }); },
  polizia(c, t) { t.side(() => { rects(c, '#2a6fd1', [[-2.2, 0.3, 4.4, 0.42]]); rects(c, WHITE, [[-2.2, 0.52, 4.4, 0.05]]); }); t.top(() => rects(c, '#2a6fd1', [[-2.2, -1.1, 1.2, 2.2], [1.45, -1.1, 0.8, 2.2]])); },
  militare(c, t) { t.side(() => { rects(c, '#c8202f', [[-2.2, 0.6, 4.4, 0.1]]); rects(c, '#f4f4f4', [[-2.2, 1.02, 4.4, 0.8]]); }); t.top(() => rects(c, '#f4f4f4', [[-0.72, -0.82, 2.1, 1.64]])); },
  boss(c, t) { t.side(() => rects(c, '#d9a520', [[-2.2, 0.7, 4.4, 0.022], [-2.2, 0.66, 4.4, 0.01]])); t.top(() => rects(c, '#d9a520', [[-2.2, -0.62, 4.4, 0.016], [-2.2, 0.604, 4.4, 0.016]])); },
  vecchia(c, t, col, P, seed) {
    const rust = (x, y, r) => { for (const [k, q] of [['#a8683a', 1], ['#7c4222', 0.62]]) { c.fillStyle = k; c.beginPath(); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28, d = r * q * (0.7 + 0.4 * Math.sin(i * 2.3 + seed)); c.lineTo(x + Math.cos(a) * d * 1.3, y + Math.sin(a) * d); } c.fill(); } };
    t.side((_, s) => { if (s > 0 === seed % 2 > 0) rects(c, '#d9c6a5', [[P.cab.a + 0.35, 0.3, P.cab.p - P.cab.a - 0.36, 0.72]]); rust(1.95, 0.5, 0.22); rust(-1.9, 0.48, 0.14); rust(0.62, 0.36, 0.13); });
    t.top(() => { rects(c, '#8f959c', [[-2.2, -0.66, 1.16, 1.32]]); rust(-1.5, 0.3, 0.16); rust(1.7, -0.5, 0.14); });
  },
  corsa(c, t, col, P, seed) {
    STRIPES.doppia(c, t, col, P);
    t.side((_, s) => {
      rects(c, INK, [[-2.2, 0.2, 4.4, 0.16]]);
      c.fillStyle = WHITE; c.beginPath(); c.ellipse(-0.08, 0.66, 0.27, 0.25, 0, 0, 7); c.fill();
      write(c, s, String(seed), -0.08, 0.66, 0.34, INK);
      write(c, s, 'DA ZIO', 1.3, 0.94, 0.1, light(col) ? INK : WHITE);
    });
  },
};
// Vernice completa: colore, strisce, tetto. Senza disegni basta una tinta.
function coat(id, color, { stripes = null, roof = 0, livery = null, seed = 0 } = {}) {
  const key = [id, color, stripes, roof, livery, seed].join('|');
  return once(`coat:${key}`, () => {
    if (!stripes && !roof && !livery) return glossy({ color });
    const P = profiles(id);
    return glossy({ map: paintTex(key, livery ? 110 : 170, (c, t) => {
      t.fill(color);
      if (livery) LIVERY[livery](c, t, color, P, seed);
      if (stripes) STRIPES[stripes](c, t, color, P);
      if (roof) { t.top(() => rects(c, roof, [[P.cab.a + 0.06, -0.8, P.cab.d - P.cab.a - 0.1, 1.6]])); t.side(() => rects(c, roof, [[P.cab.a, P.top(0) + 0.05, P.cab.d - P.cab.a, 0.8]])); }
    }) });
  });
}

const GLASS = glossy({ color: 0x9fd0e6, transparent: true, opacity: 0.34, depthWrite: false });

// ---------- chi guida ----------
// Mezzo busto al volante. who: { shirt, skin, hair, hat }.
const bust = ({ shirt = 0x3d7bd1, skin = 0xf2c294, hair = 0x2a1a0e, hat = 0 }) => pack(`bust:${[shirt, skin, hair, hat].join()}`, (add) => {
  const o = { ...flat, ...dull };
  add(rbox(0.44, 0.34, 0.24, 0.1), shirt, 0, 0.13, 0.02, o);
  for (const s of [-1, 1]) { const arm = add(new THREE.CapsuleGeometry(0.055, 0.26, 4, 8), shirt, s * 0.2, 0.15, -0.17, o); arm.rotation.set(-1.25, 0, s * -0.25); add(ball(0.055, 0.055, 0.055), skin, s * 0.13, 0.19, -0.33, o); }
  add(ball(0.155, 0.165, 0.155), skin, 0, 0.42, 0, { ...dull });
  const h = add(new THREE.SphereGeometry(0.17, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), hat || hair, 0, 0.445, 0.012, o);
  h.scale.set(1, 1.05, 1.02);
  if (hat) add(rbox(0.22, 0.02, 0.12, 0.01), hat, 0, 0.47, -0.17, o);
  for (const x of [-0.055, 0.055]) add(ball(0.02, 0.026, 0.02), 0x1b1420, x, 0.43, -0.145, o);
});
// Mostra o nasconde chi guida: quando scende a piedi, in auto non c'è più.
export function seat(car, on) { if (car.userData.driver) car.userData.driver.visible = on; }
// Fa sedere qualcuno al volante, vestito a modo suo; senza 'who' il posto resta vuoto.
export function setDriver(car, who) {
  const u = car.userData, P = profiles(u.shape);
  if (u.driver) u.driver.removeFromParent();
  u.driver = who ? place(u.hull, bust(who)) : null;
  if (who) u.driver.position.set(-0.36, P.top(0) + P.cab.h - 0.66, P.cab.a + 0.98);
}

// ---------- pezzi dell'estetica (STYLES in catalog.js) ----------
const wing = (id) => pack(`wing:${id}`, (add) => {
  const P = profiles('coupe'), y = P.top(1.9), black = 0x1d2026;
  const blade = (w, d, z, h, tilt, c = black) => { const m = add(rbox(w, 0.05, d, 0.022), c, 0, y + h, z); m.rotation.x = tilt; };
  const posts = (h, z, x = 0.6) => { for (const s of [-1, 1]) add(rbox(0.05, h, 0.16, 0.02), black, s * x, y + h / 2 - 0.02, z, flat); };
  const plates = (h, z, c = 0xd62828, t = 0.24) => { for (const s of [-1, 1]) add(rbox(0.035, t, 0.4, 0.014), c, s * 0.95, y + h, z); };
  if (id === 'labbro') blade(1.5, 0.22, 1.98, 0.035, 0.22);
  if (id === 'classico') { posts(0.2, 1.9); blade(1.66, 0.3, 1.94, 0.2, 0.12); for (const s of [-1, 1]) add(rbox(0.07, 0.2, 0.28, 0.03), black, s * 0.8, y + 0.12, 1.93); }
  if (id === 'alto') { posts(0.52, 1.86, 0.5); blade(1.9, 0.38, 1.94, 0.54, 0.16); plates(0.54, 1.94); }
  if (id === 'doppio') { posts(0.66, 1.84, 0.46); blade(1.9, 0.4, 1.94, 0.44, 0.14); blade(1.9, 0.26, 2.02, 0.7, 0.34, 0xd62828); plates(0.58, 1.96, 0xffd23f, 0.42); }
});
const roofThing = (id) => pack(`roof:${id}`, (add) => {
  const P = profiles('coupe'), y = P.top(0.3) + P.cab.h, z = 0.33;
  if (id === 'portapacchi') {
    roofRack(add, P);
    add(rbox(0.62, 0.24, 0.42, 0.05), 0x8a4b23, -0.16, y + 0.27, z, dull); add(rbox(0.64, 0.035, 0.05, 0.01), 0xd9a520, -0.16, y + 0.3, z - 0.2, flat);
    add(rbox(0.34, 0.3, 0.36, 0.04), 0x1f6f8b, 0.33, y + 0.3, z, dull); add(rbox(0.36, 0.04, 0.37, 0.01), 0xf3ead2, 0.33, y + 0.3, z, { ...flat, ...dull });
  } else if (id === 'cornetto') { // portafortuna gigante
    const pts = [[-0.1, 0], [0.06, 0.12], [0.24, 0.14], [0.42, 0.02], [0.5, -0.16]].map(([a, b]) => new THREE.Vector3(0, b, -a));
    const path = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(path, 22, 0.15, 12), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 13) / 22, c = path.getPointAt(Math.min(1, t)); v.fromBufferAttribute(p, i).sub(c).multiplyScalar(1 - 0.94 * t ** 1.25).add(c); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals();
    const horn = add(g, 0xe01f2d, 0, y + 0.2, z + 0.12); horn.scale.setScalar(1.15);
    add(cyl(0.18, 0.09), 0xffd23f, 0, y + 0.2, z + 0.27, {}).rotation.x = Math.PI / 2;
    add(cyl(0.05, 0.16), 0x2b2e35, 0, y + 0.06, z + 0.1, flat);
  } else if (id === 'pizza') {
    add(cyl(0.05, 0.16), 0x2b2e35, 0, y + 0.06, z, flat);
    const tilt = (m) => { m.rotation.x = -0.42; return m; }, at = (r, a, h) => { const c = Math.cos(0.42), s = Math.sin(0.42), px = Math.cos(a) * r, pz = Math.sin(a) * r; return [px, y + 0.3 + h * c + pz * s, z + pz * c - h * s]; };
    tilt(add(cyl(0.47, 0.06, 26), 0xd99a4a, 0, y + 0.3, z)); tilt(add(cyl(0.4, 0.075, 24), 0xd62f22, 0, y + 0.3, z, flat));
    for (let i = 0; i < 6; i++) tilt(add(cyl(0.075, 0.09, 10), 0xfff6df, ...at(0.25, i * 1.05, 0), flat));
    for (let i = 0; i < 3; i++) { const m = tilt(add(ball(0.075, 0.03, 0.045), 0x2f9e4f, ...at(0.12, i * 2.1 + 0.5, 0.05), flat)); m.rotation.y = i; }
  }
});
// Alone colorato a terra: neon sotto l'auto e luce dei fari.
const halo = (kind) => once(`halo:${kind}`, () => canvasTex(128, 128, (c) => {
  const g = kind === 'neon' ? c.createRadialGradient(64, 64, 18, 64, 64, 64) : c.createRadialGradient(64, 118, 4, 64, 66, 62);
  for (const [k, a] of kind === 'neon' ? [[0, 0.95], [0.45, 0.8], [1, 0]] : [[0, 0.85], [0.35, 0.4], [1, 0]]) g.addColorStop(k, `rgba(255,255,255,${a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
}).tex);
function glow(kind, color, w, d, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: halo(kind), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, 0.05, z);
  return m;
}

// ---------- auto ----------
// color: vernice. id: sagoma. look: allestimento. who: chi guida, o null. police: con il lampeggiante.
function build(color, { id = 'utilitaria', look = '', livery = null, seed = 0, who = null, police = false, rim, band, disc } = {}) {
  const car = new THREE.Group(), hull = new THREE.Group(), s = shell(id), P = profiles(id);
  const paint = new THREE.Mesh(s.paint, coat(id, color, { livery, seed })), glass = new THREE.Mesh(s.glass, GLASS);
  glass.renderOrder = 2;
  hull.add(paint, new THREE.Mesh(s.line, OUTLINE), glass);
  place(hull, pack(`trim:${id}:${look}`, (add) => trims(add, id, look)));
  car.add(hull);
  const wheels = addWheels(car, { rim, band, disc }), sh = blob(1.1);
  sh.scale.set(1, 2.1, 1);
  car.add(sh);
  let bar = null;
  if (police) {
    const y = P.top(0) + P.cab.h + 0.07;
    bar = [[-0.25, 0xff2a2a], [0.25, 0x2a7bff]].map(([x, c]) => { const m = mesh(rbox(0.46, 0.15, 0.24, 0.05), c, x, y, 0.15, { emissive: c, emissiveIntensity: 0.6 }); hull.add(m); return m; });
  }
  car.userData = { hull, paint, color, shape: id, wheels, bar, driver: null, move: { x: 0, z: 0, h: 0, v: 0, spin: 0, steer: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0, t: Math.random() * 9 } };
  setDriver(car, who);
  return car;
}

// Auto sportiva dei giocatori, del rivale e di chi vuole farsi bella: pezzi montati ed estetica si cambiano quando si vuole.
export function makeCar(color, opts = {}) {
  const car = build(color, { id: 'coupe', look: 'mia', ...opts }), u = car.userData, { hull, wheels } = u, P = profiles('coupe');
  const add = (key, fn) => place(hull, pack(key, fn));
  const TIERS = [0x2a2a2a, 0x4c5a6b, 0x3d7bd1, 0xf0b429];
  // Presa d'aria sul cofano: cresce con il motore.
  const scoops = [1, 2, 3].map((n) => add(`scoop:${n}`, (a) => {
    const w = 0.34 + 0.14 * n, h = 0.05 + 0.05 * n, y = P.top(-1.2);
    a(rbox(w, h, 0.5, 0.04), TIERS[n], 0, y + h / 2 + 0.01, -1.2);
    a(rbox(w - 0.08, h * 0.5, 0.03, 0.01), 0x101114, 0, y + h * 0.55 + 0.01, -1.452, { outline: false, shine: 0 });
    if (n === 3) for (const x of [-0.16, 0, 0.16]) a(cyl(0.05, 0.1, 10), CHROME, x, y + h + 0.05, -1.14, { outline: false });
  }));
  const pipes = [0x3a3d44, 0xd5dae0].map((c, i) => add(`pipe:${i}`, (a) => { for (const x of i ? [-0.55, 0.55] : [0.55]) { const m = a(cyl(i ? 0.085 : 0.065, 0.3), c, x, 0.33, 2.1); m.rotation.x = Math.PI / 2; const k = a(cyl(i ? 0.06 : 0.045, 0.31), 0x101114, x, 0.33, 2.102, { outline: false, shine: 0 }); k.rotation.x = Math.PI / 2; } }));
  const turbo = add('turbo', (a) => {
    for (const s of [-1, 1]) { const m = a(cyl(0.11, 0.34), 0xff8a2b, s * 0.52, P.top(-0.85) + 0.05, -1.0); m.rotation.x = Math.PI / 2; const k = a(cyl(0.085, 0.345), 0x15171b, s * 0.52, P.top(-0.85) + 0.05, -1.002, { outline: false }); k.rotation.x = Math.PI / 2; }
  });
  const horn = add('horn', (a) => {
    for (const [x, k] of [[-0.11, 1], [0.1, 0.8]]) {
      const c = a(new THREE.CylinderGeometry(0.05, 0.13, 0.34 * k, 14, 1, true), 0xffd84a, x, 0, -0.2); c.rotation.x = Math.PI / 2; c.material.side = THREE.DoubleSide;
      const r = a(cyl(0.035, 0.4 * k, 10), 0xd9a520, x, 0, 0.1, { outline: false }); r.rotation.x = Math.PI / 2;
    }
  });
  horn.position.set(0.42, P.top(0) + P.cab.h + 0.12, 0.2);
  // Tettuccio aperto per Fanta, quando è a bordo.
  const hole = add('hole', (a) => a(rbox(0.56, 0.05, 0.54, 0.02), 0x15171b, 0.36, P.top(0) + P.cab.h - 0.005, 0.34, { outline: false, shine: 0 }));
  hole.visible = false;
  const wings = {}, roofs = {}, neon = glow('neon', 0xffffff, 3.5, 6, 0), beam = glow('beam', 0xffe9b0, 7, 8.5, -6.1);
  neon.visible = beam.visible = false;
  car.add(neon, beam);

  const look = { ...NO_STYLE };
  let parts = {};
  const dress = () => {
    const pick = (sec) => styleOf(sec, look[sec]), w = pick('ruote'), r = pick('tetto'), n = pick('neon');
    u.color = look.colore ? pick('colore').hex : color;
    u.paint.material = coat('coupe', u.color, { stripes: look.strisce || null, roof: (r && r.hex) || 0 });
    for (const [sec, bag, make] of [['alettone', wings, wing], ['tetto', roofs, roofThing]]) {
      const id = look[sec], solid = id && !(styleOf(sec, id) || {}).hex;
      if (solid && !bag[id]) bag[id] = place(hull, make(id));
      for (const k of Object.keys(bag)) bag[k].visible = k === id;
    }
    neon.visible = !!n;
    if (n) neon.material.color.set(n.hex);
    for (const q of wheels) q.userData.spin.geometry = wheelShape(w ? w.hex : RIMS[parts.cerchi || 0], w ? w.band || 0 : 0, parts.freni !== 0).trim;
    horn.position.x = look.tetto && !(r && r.hex) ? 0.62 : 0.42;
  };
  u.setStyle = (s) => { Object.assign(look, NO_STYLE, s); dress(); };
  u.setParts = (s) => {
    parts = s;
    hull.position.y = s.sospensioni === 0 ? -0.07 : 0;
    scoops.forEach((m, i) => { m.visible = s.motore === i + 1; });
    pipes.forEach((m, i) => { m.visible = i === (s.marmitta ? 1 : 0); });
    turbo.visible = s.turbo > 0;
    horn.visible = !!s.clacson;
    // Le versioni più forti dei pezzi del cugino si vedono: sono più grosse.
    turbo.scale.set(1, 1 + 0.12 * Math.max(0, s.turbo - 1), 1 + 0.12 * Math.max(0, s.turbo - 1));
    horn.scale.setScalar(1 + 0.3 * Math.max(0, s.clacson - 1));
    u.smoking = s.motore === 0;
    dress();
  };
  // Con il telo: si vede solo il telo.
  u.setCovered = (on) => { hull.visible = !on; neon.visible = !on && !!look.neon; };
  // Di notte in strada: fari accesi, e Fanta che spunta dal tettuccio (cat).
  u.setNight = (on, cat = false) => { beam.visible = on; hole.visible = cat; };
  u.smoking = false;
  u.onHood = [...scoops, turbo];
  u.setParts({ motore: 2, freni: 1, sospensioni: 1, marmitta: 1, cerchi: 0, turbo: 0, clacson: 0 });
  return car;
}

// Auto di passaggio. look: 'vecchia', 'taxi', 'corsa', 'boss' o 'sportiva' (chi viene in carrozzeria); senza, un'auto qualunque.
// who: com'è vestito chi guida. police: auto dei carabinieri.
const ANY = ['utilitaria', 'utilitaria', 'berlina'];
let count = 0;
export function makeNpcCar(color, { look = '', who = {}, police = false } = {}) {
  const n = ++count;
  let car;
  if (look === 'sportiva') {
    car = makeCar(color, { who });
  } else if (look === 'corsa') {
    car = build(color, { id: 'coupe', look, livery: 'corsa', seed: 10 + (color % 89), who, rim: 0xf0b429 });
    place(car.userData.hull, wing(n % 2 ? 'alto' : 'doppio'));
  } else if (look === 'vecchia') car = build(color, { id: 'vecchia', look, livery: 'vecchia', seed: color % 7, who, rim: 0x9aa0a6, disc: false });
  else if (look === 'taxi') {
    car = build(color, { id: 'berlina', look, livery: 'taxi', who });
    const P = profiles('berlina');
    for (const s of [-1, 1]) {
      const t = once('taxi', () => label('TAXI', 0.5, 0.15, '#ffd23f', '#1b1420', 30)), m = new THREE.Mesh(t.geometry, t.material);
      m.position.set(0, P.top(0) + P.cab.h + 0.13, 0.1 + s * 0.104);
      if (s < 0) m.rotation.y = Math.PI;
      car.userData.hull.add(m);
    }
  } else if (look === 'boss') car = build(color, { id: 'berlina', look, livery: 'boss', who, rim: 0xd9a520 });
  else if (police) car = build(color, { id: 'berlina', livery: 'militare', who, police });
  else car = build(color, { id: ANY[n % ANY.length], who, rim: n % 4 ? undefined : 0xaab0b6 });
  car.scale.setScalar(0.92);
  return car;
}
// Auto della polizia che insegue in gara.
export function makePoliceCar() {
  const car = build(0xf4f6f8, { id: 'berlina', livery: 'polizia', police: true, who: { shirt: 0x1b2747, hat: 0x1b2747 } });
  car.add(glow('beam', 0xdfeaff, 7, 8.5, -6.1));
  return car;
}

// ---------- telo ----------
// Un lenzuolo sulla sagoma dell'auto: figlio dell'auto da corsa, visibile quando è coperta.
export function makeCover() {
  const P = profiles('coupe'), g = new THREE.Group(), zs = [];
  for (let z = -2.3; z <= 2.301; z += 0.115) zs.push(z);
  const rows = zs.map((z, i) => {
    const e = clamp((2.3 - Math.abs(z)) / 0.22, 0, 1), k = Math.sqrt(1 - (1 - e) ** 2), q = clamp(z, -2.02, 2.02);
    const top = (P.top(q) + 0.07 + Math.max(0, P.roof(q))) * (0.35 + 0.65 * k), w = (P.half(q) + 0.14) * (0.72 + 0.28 * k), fold = 0.035 * Math.sin(i * 1.7);
    const shoulder = Math.min(P.top(q) + 0.05, top - 0.05), half = [[w + 0.09 + fold, 0.02], [w + 0.05 - fold, 0.3], [w + fold * 0.6, shoulder * 0.72], [w - 0.05, shoulder]];
    const cabin = Math.max(0, P.roof(q)) > 0.05, rw = cabin ? w - 0.34 : w - 0.2;
    half.push([(w + rw) / 2 - 0.02, (shoulder + top) / 2 + 0.03], [rw, top - 0.03], [rw * 0.6, top + 0.015], [0, top + 0.02]);
    return whole(half.map(([x, y]) => [Math.max(0, x), y, z]));
  });
  const cloth = geometry(grid(rows, () => 'all', () => 0).all), ends = geometry(join(cap(rows[0], false), cap(rows[rows.length - 1], true)));
  g.add(new THREE.Mesh(cloth, soft({ color: 0xa49e90 })), new THREE.Mesh(ends, soft({ color: 0x8f897c })), new THREE.Mesh(swell(cloth, 0.025), OUTLINE));
  // Due cinghie che lo tengono fermo.
  const belt = (at) => { const r = rows[at], a = swell(geometry(grid([r.map(([x, y, z]) => [x, y, z - 0.05]), r.map(([x, y, z]) => [x, y, z + 0.05])], () => 'all', () => 0).all), 0.012); g.add(new THREE.Mesh(a, soft({ color: 0xc26a3a }))); };
  belt(8); belt(33);
  g.visible = false;
  return g;
}

// ---------- furgone ----------
// Delle consegne, muso verso -z come le auto.
export function makeVan() {
  const g = new THREE.Group(), hull = new THREE.Group();
  g.add(hull);
  place(hull, pack('van', (add) => {
    const o = { ...flat, ...dull }, cream = 0xf3ead2, orange = 0xe67e22;
    add(rbox(2.14, 2.06, 3.5, 0.14), cream, 0, 1.62, 0.95, { shine: 1 });
    add(rbox(2.16, 0.34, 3.52, 0.06), orange, 0, 0.86, 0.95, flat);
    add(rbox(2.06, 0.92, 1.86, 0.2), orange, 0, 0.94, -1.76);
    add(rbox(1.94, 0.98, 1.3, 0.24), orange, 0, 1.76, -1.3);
    // Parabrezza e finestrini: vetro scuro con il riflesso.
    const shield = add(rbox(1.66, 0.62, 0.05, 0.02), 0x35566b, 0, 1.78, -1.95, flat); shield.rotation.x = 0.06;
    for (const s of [-1, 1]) {
      add(rbox(0.05, 0.52, 0.74, 0.02), 0x35566b, s * 0.965, 1.78, -1.4, flat);
      add(rbox(0.14, 0.26, 0.1, 0.04), 0x24272e, s * 1.08, 1.6, -1.95);
      add(ball(0.18, 0.14, 0.07), 0xfff2bf, s * 0.72, 0.98, -2.68, { shine: 2 });
      add(rbox(0.16, 0.34, 0.05, 0.02), 0xe5262f, s * 0.92, 1.1, 2.7, lamp);
      add(rbox(0.012, 0.9, 0.02, 0.004), 0x15171b, s * 1.032, 1.1, -0.92, o); add(rbox(0.03, 0.03, 0.16, 0.01), CHROME, s * 1.036, 1.16, -1.06, flat);
      add(rbox(0.03, 1.72, 0.03, 0.01), 0xb9ad92, s * 0.03, 1.66, 2.71, o);
    }
    add(rbox(0.9, 0.22, 0.05, 0.03), 0x15171b, 0, 0.94, -2.7, flat);
    for (const z of [-2.66, 2.66]) add(rbox(2.1, 0.2, 0.2, 0.06), 0x24272e, 0, 0.5, z);
    add(rbox(1.5, 0.4, 4.6, 0.1), 0x17191e, 0, 0.5, 0.1, o);
    // Cassette della frutta sul tetto: il corriere arrotonda.
    for (const [x, z, c] of [[-0.5, 0.5, 0xff8a2b], [0.34, 0.9, 0xd62828]]) { add(rbox(0.72, 0.2, 0.5, 0.03), 0xc98b4e, x, 2.76, z, dull); for (let i = 0; i < 6; i++) add(ball(0.1, 0.1, 0.1), c, x - 0.22 + (i % 3) * 0.22, 2.88, z - 0.1 + Math.floor(i / 3) * 0.2, o); }
  }));
  const who = place(hull, bust({ shirt: 0xe67e22, hat: 0xd62828 }));
  who.position.set(-0.45, 1.36, -1.3);
  who.visible = false;   // dietro il vetro scuro non si vede
  const wheels = addWheels(g, { x: 0.94, z: [-1.75, 1.75], disc: false, rim: 0xe8e8e8 });
  const art = once('van:sign', () => canvasTex(512, 236, (c, w, h) => {
    c.fillStyle = '#e67e22'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff8e6'; c.fillRect(10, 10, w - 20, h - 20);
    c.textAlign = 'center';
    c.fillStyle = '#c42032'; c.font = 'bold 76px "Trebuchet MS", sans-serif'; c.fillText('CONSEGNE', w / 2, 104);
    c.fillStyle = '#1f6f8b'; c.font = 'italic bold 42px "Trebuchet MS", sans-serif'; c.fillText('quasi sempre intere', w / 2, 172);
  }).tex);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.15), new THREE.MeshBasicMaterial({ map: art }));
    m.position.set(s * 1.076, 1.82, 0.95);
    m.rotation.y = (s * Math.PI) / 2;
    hull.add(m);
  }
  const sh = blob(1.2);
  sh.scale.set(1, 2.4, 1);
  g.add(sh);
  g.userData = { hull, wheels, driver: null, move: { x: 0, z: 0, h: 0, v: 0, spin: 0, steer: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0, t: 0 } };
  return g;
}

// ---------- movimento ----------
// Da chiamare a ogni frame, dopo aver spostato l'auto: ruote che girano e sterzano, scocca che si inclina in curva,
// alza il muso in accelerazione e lo abbassa in frenata, con una molla. Capisce tutto da quanto l'auto si è mossa.
const K = 95, DAMP = 11;
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function rollCar(car, dt) {
  const u = car.userData, m = u.move;
  if (!m || dt <= 0) return;
  const p = car.position, h = car.rotation.y, dx = p.x - m.x, dz = p.z - m.z, size = car.scale.x;
  const moved = Math.hypot(dx, dz) > 3 ? 0 : -Math.sin(h) * dx - Math.cos(h) * dz;   // oltre: l'auto è stata spostata di peso
  const yaw = clamp(turn(h - m.h) / dt, -3, 3), was = m.v;
  m.x = p.x; m.z = p.z; m.h = h;
  m.v += (clamp(moved / dt, -60, 60) - m.v) * Math.min(1, dt * 9);
  const acc = (m.v - was) / dt, speed = Math.max(1.6, Math.abs(m.v)) * (m.v < -0.05 ? -1 : 1);
  m.spin = (m.spin - moved / (WHEEL.r * size)) % (Math.PI * 2);
  m.steer += (clamp(Math.atan((2.6 * yaw) / speed), -0.55, 0.55) - m.steer) * Math.min(1, dt * 9);
  u.wheels.forEach((w, i) => { w.userData.spin.rotation.x = m.spin; if (i < 2) w.rotation.y = m.steer; });
  m.t += dt;
  const step = Math.min(dt, 1 / 30);
  m.rollV += (K * (clamp(-yaw * m.v * 0.0035, -0.08, 0.08) - m.roll) - DAMP * m.rollV) * step;
  m.pitchV += (K * (clamp(acc * 0.005, -0.055, 0.055) - m.pitch) - DAMP * m.pitchV) * step;
  m.roll += m.rollV * step;
  m.pitch += m.pitchV * step;
  // Strada non proprio liscia: un filo di tremolio che cresce con la velocità.
  const shake = Math.min(1, Math.abs(m.v) / 12) * 0.006;
  u.hull.rotation.set(m.pitch + Math.sin(m.t * 17) * shake * 0.5, 0, m.roll + Math.sin(m.t * 23) * shake * 0.5);
}
// Ferma e dritta: dopo averla rimessa al suo posto a mano.
export function parkCar(car) {
  const m = car.userData.move;
  Object.assign(m, { x: car.position.x, z: car.position.z, h: car.rotation.y, v: 0, steer: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0 });
  car.userData.hull.rotation.set(0, 0, 0);
  for (const w of car.userData.wheels) w.rotation.y = 0;
}
