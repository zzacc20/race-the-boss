// Cose portate a mano da un giocatore: un pacco della consegna, una cassa di merce per gli scaffali,
// un pezzo da montare o un oggetto da piazzare.
// Con le mani occupate il tasto per interagire serve a posarle, quello per chiudere a rinunciare.
import * as THREE from 'three';
import * as M from './models.js';
import { LAYOUT, KEEP_CLEAR } from './world.js';
import { S, G, DECOR, SHOP_ITEMS, TIER_COLOR, PARTS, addInv, takeInv, splitKey, toast, partLabel, custom } from './state.js';
import { shelfSlots } from './progress.js';
import { startMount, standAt, placeName } from './mount.js';
import { isFree } from './nav.js';
import { boxText, liftBox, placeBox, storeBox } from './delivery.js';
import { canPlace, addDecor, removeDecor, decorName, decorSize } from './decor.js';
import { buySound, boxSound } from './audio.js';

const ahead = (p, d) => ({ x: p.mesh.position.x - Math.sin(p.heading) * d, z: p.mesh.position.z - Math.cos(p.heading) * d });
export const nearStore = (p) => Math.hypot(p.mesh.position.x - LAYOUT.store.x, p.mesh.position.z - LAYOUT.store.z) < 2.6;

// ---------- pacchi ----------
export function takeBox(p, b) {
  if (!b || b.held) return;
  liftBox(b);
  b.obj.scale.setScalar(0.72);
  p.carry = { box: b, obj: b.obj };
}

// ---------- merce per gli scaffali ----------
export const CRATE = 6;   // prodotti in una cassa
// keys: prodotti già tolti dal magazzino o dallo scaffale.
export function takeGoods(p, keys) {
  const obj = M.makeCrate(keys.slice(0, 6).map((k) => { const [id, tier] = splitKey(k); return M.makeProduct(SHOP_ITEMS[id], TIER_COLOR[tier - 1]); }));
  G.garage.add(obj);
  p.menu = null;
  p.carry = { goods: [...keys], obj };
  boxSound();
}
function shelfNear(p) {
  return S.shelves.find((s) => Math.hypot(p.mesh.position.x - (s.x + Math.sin(s.rot)), p.mesh.position.z - (s.z + Math.cos(s.rot))) < 1.7);
}
let redraw = () => {};
export const onShelfFilled = (fn) => { redraw = fn; };   // economy.js ridisegna lo scaffale

// ---------- pezzi da montare ----------
// job: { car: oggetto 3D, ok(): si può ancora fare?, done(errori): pezzo montato }.
export function takePart(p, type, tier, job) {
  const k = `${type}:${tier}`;
  if (p.carry) return toast('Hai già le mani occupate.', p);
  if (!takeInv(k)) return;
  const obj = M.makePart(type, tier), ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 32), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.55, depthWrite: false }));
  const at = standAt(job.car, type);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(at.x, 0.03, at.z);
  G.garage.add(obj, ring);
  p.menu = null;
  p.carry = { part: type, tier, k, job, obj, spot: ring, at };
  boxSound();
}
export const pieceName = (type, tier) => (PARTS[type] ? partLabel(type, tier) : custom(type, tier).label);
const atSpot = (p, c) => Math.hypot(p.mesh.position.x - c.at.x, p.mesh.position.z - c.at.z) < 1.5;

function mountPart(p) {
  const c = p.carry;
  c.obj.visible = c.spot.visible = false;
  startMount(p, c.job.car, c.part, c.tier, pieceName(c.part, c.tier), (errors) => {
    p.carry = null;
    drop(c);
    if (c.job.ok()) c.job.done(errors);
    else addInv(c.k);
  }, () => { if (p.carry === c) c.obj.visible = c.spot.visible = true; });
  p.game.job = c.job.customer;
}
function drop(c) {
  c.obj.removeFromParent();
  if (c.spot) c.spot.removeFromParent();
}

// ---------- oggetti ----------
// Comprato dal tablet: finisce subito in mano a chi lo ha scelto. Rinunciando si riprendono i soldi.
export function buyDecor(p, id) {
  const d = DECOR.find((x) => x.id === id);
  if (p.carry) return toast('Hai già le mani occupate.', p);
  if (S.money < d.price) return toast(`Ti servono ${d.price} € puliti`);
  S.money -= d.price;
  buySound();
  p.menu = null;
  hold(p, { decor: id, refund: d.price });
}
// Un oggetto già piazzato si può spostare.
export function moveDecor(p, d) {
  if (!d) return;
  removeDecor(d);
  hold(p, { decor: d.id, from: d });
}
function hold(p, c) {
  const obj = M.makeDecor(c.decor);
  const ring = new THREE.Mesh(new THREE.CircleGeometry(decorSize(c.decor) + 0.2, 24), new THREE.MeshBasicMaterial({ color: 0x38c172, transparent: true, opacity: 0.45, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  obj.add(ring);
  G.garage.add(obj);
  p.carry = { ...c, obj, ring, ok: false };
}

// ---------- comandi ----------
export function carryPrompt(p, key) {
  const c = p.carry;
  if (c.goods) {
    const sh = shelfNear(p);
    if (!sh) return `Porta la cassa a uno scaffale del negozio (${c.goods.length}) · [${key('cancel')}] rimetti in magazzino`;
    return sh.fallen ? 'Prima rialza lo scaffale' : sh.items.length >= shelfSlots() ? 'Questo scaffale è pieno' : `[${key('interact')}] Riempi lo scaffale`;
  }
  if (c.part) {
    if (!c.job.ok()) return `L’auto non c’è più · [${key('cancel')}] rimetti il pezzo in magazzino`;
    return atSpot(p, c) ? `[${key('interact')}] Monta: ${pieceName(c.part, c.tier)}` : `Va ${placeName(c.part)}: segui il cerchio a terra · [${key('cancel')}] rimetti via`;
  }
  if (c.box) return nearStore(p) ? `[${key('interact')}] Sistema il pacco in magazzino` : `Porta il pacco agli scaffali del magazzino · [${key('interact')}] posa`;
  return `${c.ok ? `[${key('interact')}] Piazza: ${decorName(c.decor)}` : 'Qui non si può: passa qualcuno, o c’è qualcosa'} · [${key('cancel')}] ${c.from ? 'rimetti dov’era' : 'rinuncia'}`;
}

export function useCarry(p) {
  const c = p.carry;
  if (c.goods) {
    const sh = shelfNear(p);
    if (!sh || sh.fallen) return;
    let n = 0;
    while (c.goods.length && sh.items.length < shelfSlots()) { sh.items.push(c.goods.shift()); n++; }
    if (!n) return;
    redraw(sh);
    boxSound();
    drop(c);
    p.carry = null;
    if (c.goods.length) takeGoods(p, c.goods);
    return;
  }
  if (c.part) {
    if (c.job.ok() && atSpot(p, c)) mountPart(p);
    return;
  }
  if (c.box) {
    if (nearStore(p)) {
      storeBox(c.box);
      p.carry = null;
      return;
    }
    const at = ahead(p, 0.9);
    // Le prime cinque zone di KEEP_CLEAR sono quelle dove passano le auto.
    const lane = KEEP_CLEAR.slice(0, 5).some(([x0, x1, z0, z1]) => at.x > x0 && at.x < x1 && at.z > z0 && at.z < z1) || (at.x < 1 && at.z > 1.2 && at.z < 13);
    if (lane || !isFree(at.x, at.z)) return toast(lane ? 'Qui passano le auto: posalo altrove.' : 'Qui non c’è posto.', p);
    placeBox(c.box, at.x, at.z);
    p.carry = null;
    boxSound();
    return;
  }
  if (!c.ok) return;
  const { x, z } = c.obj.position, r = c.obj.rotation.y;
  c.obj.removeFromParent();
  p.carry = null;
  addDecor(c.decor, x, z, r);
  boxSound();
  const d = DECOR.find((i) => i.id === c.decor);
  if (!c.from) toast(`${d.name} al suo posto. ${d.draw ? 'Si vede da lontano: arriverà più gente.' : `Reputazione +${d.rep}.`}`);
}

// Rinuncia: il pacco torna a terra nella zona di scarico, l'oggetto torna dov'era o si rimborsa.
export function cancelCarry(p) {
  const c = p.carry;
  if (!c) return;
  p.carry = null;
  if (c.goods) { c.goods.forEach((k) => addInv(k)); return drop(c); }
  if (c.part) { addInv(c.k); return drop(c); }
  if (c.box) {
    const free = LAYOUT.drops.find((d) => !S.boxes.some((o) => !o.held && Math.hypot(o.x - d.x, o.z - d.z) < 0.8)) || LAYOUT.drops[0];
    return placeBox(c.box, free.x, free.z);
  }
  c.obj.removeFromParent();
  if (c.from) addDecor(c.decor, c.from.x, c.from.z, c.from.r);
  else S.money += c.refund;
}

// Ogni frame: l'oggetto segue chi lo porta.
export function updateCarry(p, dt) {
  const c = p.carry;
  if (c.spot) c.spot.material.opacity = 0.35 + 0.25 * Math.sin(performance.now() / 260);
  if (c.box || c.goods || c.part) {
    const at = ahead(p, 1.2);
    c.obj.position.set(at.x, 0.86 + Math.sin(p.phase) * 0.02, at.z);
    c.obj.rotation.y = p.heading;
    return;
  }
  const at = ahead(p, 1.5 + decorSize(c.decor));
  c.obj.position.set(at.x, 0, at.z);
  c.obj.rotation.y = p.heading + Math.PI;
  c.ok = canPlace(c.decor, at.x, at.z);
  c.ring.material.color.set(c.ok ? 0x38c172 : 0xe5383b);
}
