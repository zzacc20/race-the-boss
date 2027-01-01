// Ordini dal tablet: li porta un furgone, che scarica nella zona di carico dietro il magazzino.
import * as M from './models.js';
import { S, G, addInv, toast } from './state.js';
import { addCar, driveTo } from './traffic.js';

const UNLOAD = 1.5;   // secondi fermo a scaricare

export const ordered = (k) => S.orders[k] || 0;
const waiting = () => Object.values(S.orders).reduce((a, b) => a + b, 0);

export function order(k) {
  S.orders[k] = ordered(k) + 1;
}

// Mette in magazzino tutto quello che è stato ordinato.
export function deliver() {
  const n = waiting();
  for (const k of Object.keys(S.orders)) addInv(k, S.orders[k]);
  S.orders = {};
  return n;
}

export function updateDelivery(dt) {
  const V = S.van;
  if (!V) {
    if (!waiting()) return;
    const npc = addCar(M.makeVan());
    S.van = { npc, t: UNLOAD };
    // Supera l'incrocio e torna indietro in retromarcia, con il muso già verso l'uscita.
    driveTo(npc, [
      { x: 48, z: -24.2 }, { x: 46, z: -12 },
      { x: 46, z: -19, rev: true }, { x: 39, z: -22.3, rev: true }, { x: -3, z: -22.3, rev: true, h: -Math.PI / 2 },
    ]);
    return;
  }
  if (!V.npc.idle) return;
  V.t -= dt;
  if (V.t > 0) return;
  toast(`Consegna arrivata in magazzino: ${waiting()} pezzi.`);
  deliver();
  driveTo(V.npc, [{ x: 30, z: -20.8, act: () => { S.van = null; } }, { x: 100, z: -20.8 }], () => true);
}
