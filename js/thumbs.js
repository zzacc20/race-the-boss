// Figurine dei prodotti nel tablet: il modello 3D vero, fotografato una volta sola e messo in una regola CSS.
import * as THREE from 'three';
import * as M from './models.js';
import { PARTS, SHOP_ITEMS, DECOR, STAFF, CUSTOM } from './state.js';

const SIZE = 128;
let gl = null, scene = null, cam = null, sheet = null;
const done = new Set();

function setup() {
  gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  gl.setSize(SIZE, SIZE, false);
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8c7a0, 1.5));
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.6);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  cam = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  sheet = document.createElement('style');
  document.head.append(sheet);
}
function model(id) {
  if (PARTS[id] || CUSTOM.includes(id)) return M.makePart(id, 2);
  if (SHOP_ITEMS[id]) return M.makeItem(id, 2);
  if (DECOR.some((d) => d.id === id)) return M.makeDecor(id);
  if (STAFF[id]) return M.makeStaff(id);
  if (id === 'pappa') return M.makeBowl();
  return id === 'cugino' ? M.makeCousin() : null;
}
// Classe CSS con la figurina di quell'oggetto, o '' se non ne ha una.
export function thumb(id) {
  const cls = `th-${id}`;
  if (done.has(id)) return cls;
  if (!gl) setup();
  const obj = model(id);
  if (!obj) return '';
  done.add(id);
  const person = !!(STAFF[id] || id === 'cugino');
  scene.add(obj);
  const box = new THREE.Box3().setFromObject(obj);
  if (person) box.min.y = box.max.y - 1.15;   // solo il mezzo busto
  const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2, d = (r / Math.sin((cam.fov * Math.PI) / 360)) * (person ? 0.82 : 0.9);
  const dir = new THREE.Vector3(person ? 0.25 : 0.75, person ? 0.08 : 0.5, person ? -1 : 1).normalize();
  cam.position.copy(c).addScaledVector(dir, d);
  cam.lookAt(c);
  gl.render(scene, cam);
  sheet.append(`.${cls}{background-image:url(${gl.domElement.toDataURL('image/png')})}\n`);
  scene.remove(obj);
  if (!SHOP_ITEMS[id]) obj.traverse((o) => { if (o.geometry) o.geometry.dispose(); });   // i prodotti si riusano sugli scaffali
  return cls;
}
