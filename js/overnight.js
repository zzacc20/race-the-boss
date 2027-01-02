// Auto dei clienti che restano sui ponti: di notte, e da un salvataggio all'altro. Il cliente torna a prenderle dopo l'apertura (customers.js).
import * as M from './models.js';
import { LAYOUT } from './world.js';
import { S, PARTS, CLIENTS } from './state.js';
import { addCar } from './traffic.js';
import { markerAt } from './mount.js';

// Anello sul pezzo da cambiare.
export function addMarker(c) {
  c.marker = M.makeMarker();
  c.marker.position.set(...markerAt(c.type));
  c.npc.obj.add(c.marker);
}

const onBays = () => S.customers.filter((c) => c.state === 'waiting' || c.state === 'done');
// Chiamata a fine notte: chi resta, con la pazienza che riparte da capo.
export function keepOvernight() {
  const stay = onBays();
  for (const c of stay) Object.assign(c, { driver: null, walker: null, coming: false, told: true, waited: 0 });
  return stay;
}

const KEEP = ['client', 'type', 'need', 'says', 'loot', 'bay', 'color', 'state', 'result', 'robbed', 'caught'];
export const saveCustomers = () => onBays().map((c) => Object.fromEntries(KEEP.map((k) => [k, c[k]])));
export function loadCustomers(list) {
  list.forEach((d, i) => {
    const b = LAYOUT.bays.find((x) => x.id === d.bay);
    if (!b || !PARTS[d.type] || !CLIENTS[d.client]) return;
    const c = { ...d, id: -1 - i, npc: addCar(M.makeNpcCar(d.color, { look: CLIENTS[d.client].look, who: M.CLIENT_WEAR[d.client] })), waited: 0, driver: null, marker: null, told: true };
    c.npc.bay = b.id;
    c.npc.obj.position.set(b.x, 0, b.z);
    c.npc.obj.rotation.y = 0;
    M.parkCar(c.npc.obj);
    M.seat(c.npc.obj, false);
    if (c.state === 'waiting') addMarker(c);
    S.customers.push(c);
  });
}
