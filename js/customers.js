// Clienti: auto da riparare nel ponte clienti, acquirenti a piedi che prendono la merce dagli scaffali.
import * as M from './models.js';
import { LAYOUT, shelfStand } from './world.js';
import {
  S, G, DAY_LEN, PARTS, PART_TYPES, TIER, CAR_COLORS, SHIRTS, SHOP_ITEMS, SALE_RELIEF, pick, toast, resolve,
} from './state.js';
import { startNight } from './race.js';
import { updateInspection } from './inspection.js';
import { redrawShelf, sendCustomerAway } from './economy.js';
import { updateBoss, bossBusy, powerOut, stinks, walkinSlow, carSlow } from './boss.js';

// Stadi: 'go' (segue il percorso) -> 'wait' (fermo) -> 'leave' (esce e viene rimosso).
export function updateNPC(n, dt) {
  if (n.stage === 'wait') {
    n.timer -= dt;
    if (n.timer <= 0) {
      n.stage = 'leave';
      n.path = n.leavePath;
      n.i = 0;
    }
    return false;
  }
  if (n.i >= n.path.length) {
    if (n.stage === 'leave') return true;
    if (n.onArrive && n.onArrive(n)) return false; // ha impostato un nuovo percorso
    n.stage = 'wait';
    n.timer = n.waitTime;
    return false;
  }

  const tgt = n.path[n.i];
  const o = n.obj.position;
  const dx = tgt.x - o.x, dz = tgt.z - o.z;
  const d = Math.hypot(dx, dz);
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
    if (tgt.act) tgt.act(n);
    n.i++;
    return false;
  }
  const st = Math.min(d, n.speed * dt);
  let ux = dx / d, uz = dz / d;
  // Strada sbarrata: prova ad aggirare l'ostacolo, un lato e poi l'altro.
  if (n.isPerson && n.stuckT > 0.5) {
    const a = Math.floor(n.stuckT / 1.5) % 2 ? -1.2 : 1.2;
    const c = Math.cos(a), s = Math.sin(a);
    [ux, uz] = [ux * c - uz * s, ux * s + uz * c];
  }
  o.x += ux * st;
  o.z += uz * st;
  n.obj.rotation.y = Math.atan2(-ux, -uz);

  if (n.isPerson) {
    n.phase += dt * 9;
    M.setWalkPose(n.obj, n.phase, 1);
    // Ultima risorsa: dopo 10 secondi passa comunque, così il negozio non si blocca mai.
    if (n.stuckT < 10) resolve(o, 0.35, n);
  }
  return false;
}

function spawnCustomer() {
  const { carX } = LAYOUT.spawn;
  const car = M.makeCar(pick(CAR_COLORS));
  car.position.set(carX, 0, 13);
  G.garage.add(car);
  const bay = LAYOUT.bays.find((b) => b.id === 'cust');
  const type = pick(PART_TYPES);
  const need = Math.random() < 0.4 ? 2 : 1;
  const npc = {
    obj: car,
    path: [{ x: carX, z: 5 }, { x: bay.x, z: 5 }, { x: bay.x, z: bay.z }],
    leavePath: [{ x: bay.x, z: 5 }, { x: carX, z: 5 }, { x: carX, z: 13 }],
    i: 0, speed: 4.5, stage: 'go', timer: 0, waitTime: Infinity, isPerson: false,
  };
  const c = { npc, type, need, state: 'arriving', waited: 0 };
  npc.onArrive = () => {
    if (S.customer === c) c.state = 'waiting';
    return false;
  };
  S.customer = c;
  G.npcs.push(npc);
  toast(`Cliente in arrivo: ${PARTS[type].name}, serve ${TIER[need - 1]} o meglio.`);
}

// Acquirente: prende un oggetto dallo scaffale più vicino con merce, paga al banco.
function spawnWalkin() {
  const shelves = S.shelves.filter((s) => s.items.length > 0);
  if (!shelves.length) return;
  const sh = pick(shelves);
  const { walkinX, frontZ } = LAYOUT.spawn;
  const person = M.makePerson(pick(SHIRTS));
  person.position.set(walkinX, 0, frontZ);
  G.garage.add(person);

  const via = sh.x < 6 ? { x: 3.5, z: 5 } : { x: 9.8, z: 5 };
  const stand = shelfStand(sh);
  const counter = { x: 7, z: 4.6 };
  const entry = { x: walkinX, z: 7 };
  const sniff = { ...entry, act: (n) => fleeIfStinks(n) };
  const exitPath = [{ x: 7, z: 4.6 }, entry, { x: walkinX, z: frontZ }];
  const npc = {
    obj: person,
    shelf: sh,
    carry: null,
    path: [sniff, via, { ...stand, act: (n) => takeFromShelf(n) }, via, counter],
    leavePath: exitPath,
    i: 0, speed: 2.4, stage: 'go', timer: 0, waitTime: 0, isPerson: true, phase: 0,
  };
  npc.onArrive = (n) => {
    if (n.carry) {
      const price = SHOP_ITEMS[n.carry].price;
      S.money += price;
      S.today.sales++;
      S.suspicion = Math.max(0, S.suspicion - SALE_RELIEF);
      toast(`Cliente: ${SHOP_ITEMS[n.carry].name} venduto (+${price} €)`);
      n.carry = null;
    }
    n.stage = 'leave';
    n.path = n.leavePath;
    n.i = 0;
    return true;
  };
  G.npcs.push(npc);
}

// Il pesce del boss: chi entra sente la puzza e gira i tacchi.
function fleeIfStinks(n) {
  if (!stinks()) return;
  const { walkinX, frontZ } = LAYOUT.spawn;
  n.stage = 'leave';
  n.path = [{ x: walkinX, z: frontZ }];
  n.i = -1;   // updateNPC passa subito al punto successivo
  toast('Un cliente scappa: in negozio c’è puzza di pesce.');
}

function takeFromShelf(n) {
  const sh = n.shelf;
  if (sh.items.length) {
    n.carry = sh.items.pop();
    redrawShelf(sh);
  }
}

// Rimuove dal mondo le sagome che hanno finito il percorso.
export function tickNPCs(dt) {
  G.npcs = G.npcs.filter((n) => {
    const done = updateNPC(n, dt);
    if (done) G.garage.remove(n.obj);
    return !done;
  });
}

export function updateDay(dt) {
  S.t += dt;
  S.custTimer -= dt;
  if (S.custTimer <= 0) {
    if (!S.customer && !powerOut() && !S.fire) spawnCustomer();
    S.custTimer = (45 + Math.random() * 35) * carSlow();
  }
  S.walkTimer -= dt;
  if (S.walkTimer <= 0) {
    if (G.npcs.filter((n) => n.shelf).length < 2 && !S.fire) spawnWalkin();
    S.walkTimer = (20 + Math.random() * 14) * walkinSlow();
  }
  if (S.customer && S.customer.state === 'waiting') {
    S.customer.waited += dt;
    if (S.customer.waited > 170) {
      sendCustomerAway(S.customer);
      toast('Il cliente si stanca di aspettare e se ne va.');
    }
  }
  updateInspection(dt);
  updateBoss(dt);
  // La notte aspetta che carabinieri e boss se ne siano andati.
  if (S.t >= DAY_LEN && !S.inspection && !bossBusy()) startNight();
}
