// Strade per chi va a piedi (clienti, carabinieri, boss, Fanta): griglia da mezzo metro e A*.
// Gli ostacoli sono quelli di world.js, quindi un ampliamento o un mobile nuovo non richiede altro.
import { OBST, STALLS } from './world.js';

const CELL = 0.5, X0 = -60, Z0 = -32, W = 244, H = 118;  // x da -60 a 62, z da -32 a 27
const MARGIN = 0.42;                                     // ingombro di una persona
let grid = null;

// Da chiamare quando cambiano muri, mobili o posti auto.
export const navChanged = () => { grid = null; };

const cx = (i) => X0 + (i + 0.5) * CELL;
const cz = (j) => Z0 + (j + 0.5) * CELL;
const col = (x) => Math.floor((x - X0) / CELL);
const row = (z) => Math.floor((z - Z0) / CELL);

function build() {
  grid = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const x = cx(i), z = cz(j);
      // Le strade non si attraversano a piedi.
      const road = z > 26.7 || x > 39.6 || (z < -20.2 && x > 12);
      const box = OBST.some((b) => !b.players && x > b.x0 - MARGIN && x < b.x1 + MARGIN && z > b.z0 - MARGIN && z < b.z1 + MARGIN);
      const stall = STALLS.some((s) => {
        const dx = x - s.x, dz = z - s.z, c = Math.cos(s.h), n = Math.sin(s.h);
        return Math.abs(dx * c - dz * n) < 1.4 && Math.abs(dx * n + dz * c) < 2.4;
      });
      if (road || box || stall) grid[j * W + i] = 1;
    }
  }
}

export function isFree(x, z) {
  if (!grid) build();
  const i = col(x), j = row(z);
  return i >= 0 && j >= 0 && i < W && j < H && !grid[j * W + i];
}

// La cella libera più vicina: serve a chi parte dalla portiera di un'auto parcheggiata.
function nearestFree(x, z) {
  const i0 = col(x), j0 = row(z);
  let best = null, bd = Infinity;
  for (let r = 0; r < 14 && !best; r++) {
    for (let j = j0 - r; j <= j0 + r; j++) {
      for (let i = i0 - r; i <= i0 + r; i++) {
        if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || !isFree(cx(i), cz(j))) continue;
        const d = Math.hypot(cx(i) - x, cz(j) - z);
        if (d < bd) { bd = d; best = [i, j]; }
      }
    }
  }
  return best;
}

function clear(a, b) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.2);
  for (let k = 1; k < n; k++) if (!isFree(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n)) return false;
  return true;
}

const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];

// Punti da seguire per andare da 'from' a 'to' (partenza esclusa). Senza strada va dritto.
export function findPath(from, to) {
  if (!grid) build();
  const end = { x: to.x, z: to.z };
  const a = nearestFree(from.x, from.z), b = nearestFree(to.x, to.z);
  if (!a || !b) return [end];
  const start = a[1] * W + a[0], goal = b[1] * W + b[0];
  const cost = new Float32Array(W * H).fill(Infinity), came = new Int32Array(W * H).fill(-1);
  const guess = (k) => Math.hypot((k % W) - b[0], Math.floor(k / W) - b[1]);
  const heap = [[guess(start), start]];
  cost[start] = 0;
  while (heap.length) {
    const k = pop(heap)[1];
    if (k === goal) break;
    const i = k % W, j = Math.floor(k / W);
    for (const [di, dj, c] of STEPS) {
      const ni = i + di, nj = j + dj, nk = nj * W + ni;
      if (ni < 0 || nj < 0 || ni >= W || nj >= H || grid[nk]) continue;
      if (di && dj && (grid[j * W + ni] || grid[nj * W + i])) continue;   // niente spigoli tagliati
      const g = cost[k] + c;
      if (g >= cost[nk]) continue;
      cost[nk] = g;
      came[nk] = k;
      push(heap, [g + guess(nk), nk]);
    }
  }
  if (came[goal] < 0 && goal !== start) return [end];
  const cells = [];
  for (let k = goal; k >= 0; k = came[k]) cells.unshift({ x: cx(k % W), z: cz(Math.floor(k / W)) });
  // Tiene solo gli angoli che servono.
  const out = [cells[0]];
  for (let k = 0; k < cells.length - 1;) {
    let m = cells.length - 1;
    while (m > k + 1 && !clear(cells[k], cells[m])) m--;
    out.push(cells[m]);
    k = m;
  }
  out.push(end);
  return out;
}

function push(h, v) {
  let i = h.push(v) - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (h[p][0] <= h[i][0]) break;
    [h[p], h[i]] = [h[i], h[p]];
    i = p;
  }
}
function pop(h) {
  const top = h[0], last = h.pop();
  if (h.length) {
    h[0] = last;
    for (let i = 0; ;) {
      let m = i;
      for (const c of [2 * i + 1, 2 * i + 2]) if (c < h.length && h[c][0] < h[m][0]) m = c;
      if (m === i) break;
      [h[m], h[i]] = [h[i], h[m]];
      i = m;
    }
  }
  return top;
}
