// Avvio, input, prima persona in officina, inseguimento in gara, HUD e ciclo principale.
import * as THREE from 'three';
import * as M from './models.js';
import * as W from './world.js';
import { ensureAudio } from './audio.js';
import { S, G, DAY_LEN, DAY_SKY, NIGHT_SKY, toast, fanta, resolve, clamp } from './state.js';
import { updateNight, closeModal, refreshMain, drawMini, setInputHooks } from './race.js';
import { activate, menuInput, renderMenu, spotLabel, redrawShelf } from './economy.js';
import { readSave, applySave } from './save.js';
import { updateDay, tickNPCs } from './customers.js';
import { updateFanta } from './fanta.js';
import { lockMouse, syncMouse, bindMenuMouse, MAX_PITCH } from './mouse.js';
import { pollPads, padMove, padLook, padValue, padPressed, padStatus, buttonName } from './pad.js';

// ---------- tasti ----------
const KEYMAP = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', interact: 'KeyE', trick: 'Space', horn: 'KeyF' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', interact: 'Enter', trick: 'ControlRight', horn: 'ShiftRight' },
];
const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ControlRight']);
const down = new Set();
const pressed = new Set();

addEventListener('keydown', (e) => {
  ensureAudio();
  if (PREVENT.has(e.code)) e.preventDefault();
  if (!e.repeat) pressed.add(e.code);
  down.add(e.code);
  for (const p of G.players) {
    if (Object.values(KEYMAP[p.index]).includes(e.code)) p.usingPad = false;
  }
  // Test: K salta alla notte (solo di giorno).
  if (e.code === 'KeyK' && started && S.phase === 'day') S.t = DAY_LEN;
});
addEventListener('keyup', (e) => down.delete(e.code));
addEventListener('blur', () => down.clear());

// Tastiera e pad insieme: comanda chi dei due è premuto di più.
const keyDown = (p, a) => (down.has(KEYMAP[p.index][a]) ? 1 : 0);
const howDown = (p, a) => Math.max(keyDown(p, a), padValue(p, a));
const wasPressed = (p, a) => pressed.has(KEYMAP[p.index][a]) || padPressed(p, a);
setInputHooks(howDown, wasPressed);

// ---------- variabili di modulo ----------
let renderer, scene, hemi, sun, topEl, paintedCars = -1, started = false, lastSmoke = 0;
const saved = readSave();
let newGame = false;
const overview = new THREE.PerspectiveCamera(50, 1, 0.5, 900);

// ---------- avvio ----------
function init() {
  renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.setScissorTest(true);

  scene = new THREE.Scene();
  scene.background = DAY_SKY.clone();
  scene.fog = new THREE.Fog(DAY_SKY.clone(), 140, 700);
  hemi = new THREE.HemisphereLight(0xffffff, 0xb59c74, 1.0);
  scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff1d6, 1.1);
  sun.position.set(30, 60, 20);
  scene.add(sun);

  const built = W.buildGarage(scene);
  G.scene = scene;
  G.garage = built.group;
  G.board = built.board;
  // Collega i riferimenti agli scaffali 3D allo stato.
  for (const sh of S.shelves) sh.group = built.shelves.find((b) => b.id === sh.id).group;
  G.city = W.buildCity(scene);

  const bay = W.LAYOUT.bays.find((b) => b.id === 'main');
  G.mainCar = M.makeCar(0xff5a3c);
  G.mainCar.position.set(bay.x, 0, bay.z);
  G.garage.add(G.mainCar);
  refreshMain();

  G.cat = M.makeCat();
  G.cat.position.set(W.LAYOUT.bowl.x, 0, W.LAYOUT.bowl.z + 0.9);
  G.garage.add(G.cat);

  G.smoke = new M.Smoke(scene);
  topEl = document.getElementById('top');

  addEventListener('resize', () => renderer.setSize(innerWidth, innerHeight, false));
  document.getElementById('b1').onclick = () => start(1);
  document.getElementById('b2').onclick = () => start(2);
  document.getElementById('bnew').onclick = () => { newGame = !newGame; showSaveChoice(); };
  showSaveChoice();
  requestAnimationFrame(frame);
}

// Schermata iniziale: si riprende dal salvataggio, se c'è, salvo scegliere "Nuova partita".
// Il vecchio salvataggio resta finché la nuova partita non arriva al giorno 2.
function showSaveChoice() {
  document.getElementById('save').hidden = !saved;
  if (!saved) return;
  document.getElementById('saveinfo').textContent = newGame
    ? `Nuova partita dal giorno 1. Al giorno 2 sostituirà quella salvata (giorno ${saved.day}).`
    : `Riprendi dal giorno ${saved.day} · ${saved.money} € puliti · ${saved.cars} auto riparate`;
  document.getElementById('bnew').textContent = newGame ? 'Torna alla partita salvata' : 'Nuova partita';
}

function start(n) {
  ensureAudio();
  document.getElementById('start').style.display = 'none';
  for (let i = 0; i < n; i++) {
    G.players.push(makePlayer(i));
    bindMenuMouse(G.players[i]);
  }
  lockMouse();
  const h0 = document.getElementById('hud0');
  const h1 = document.getElementById('hud1');
  if (n === 1) {
    h0.className = 'hud full';
    h1.style.display = 'none';
  } else {
    h0.className = 'hud left';
    h1.className = 'hud right';
    h1.style.display = 'block';
  }
  started = true;
  if (saved && !newGame) {
    applySave(saved);
    refreshMain();
    S.shelves.forEach(redrawShelf);
    toast(`Bentornato in officina. Giorno ${S.day}.`);
  } else {
    toast('Giorno 1. Hai 500 €: l’auto da corsa costa circa 150 € in pezzi economici.');
  }
  fanta('*miao* Si comincia.');
}

function makePlayer(i) {
  const mesh = M.makePerson(i === 0 ? 0x2f6fd1 : 0xd94f70, { hair: i === 0 ? 0x3a2412 : 0x151515 });
  mesh.position.set(-4 + 2 * i, 0, 7);
  G.garage.add(mesh);
  const hud = document.getElementById('hud' + i);
  const mini = hud.querySelector('canvas.mini');
  return {
    index: i,
    name: `Giocatore ${i + 1}`,
    mesh,
    heading: 0,          // direzione di sguardo (0 = verso il fondo dell'officina, -z)
    pitch: -0.03,        // sguardo in alto (+) o in basso (-)
    phase: 0,
    menu: null,
    driving: false,
    pad: null,           // gamepad assegnato (pad.js)
    usingPad: false,     // ultimo dispositivo usato: decide quali tasti mostrare
    cam: new THREE.PerspectiveCamera(70, 1, 0.1, 900),
    camMode: '',
    toasts: [],
    toastHtml: '',
    promptText: '',
    raceText: '',
    menuEl: hud.querySelector('.menu'),
    promptEl: hud.querySelector('.prompt'),
    toastsEl: hud.querySelector('.toasts'),
    raceEl: hud.querySelector('.race'),
    mini,
    miniCtx: mini.getContext('2d'),
  };
}

// ---------- interazione ----------
function nearestSpot(p) {
  let best = null, bd = Infinity;
  for (const s of W.SPOTS) {
    const d = Math.hypot(p.mesh.position.x - s.x, p.mesh.position.z - s.z);
    if (d < s.r && d < bd) { bd = d; best = s; }
  }
  return best;
}

// ---------- movimento a piedi in prima persona ----------
// Giocatore 1: guarda col mouse (mouse.js), A/D sono passi laterali.
// Giocatore 2: non ha il mouse, quindi sinistra/destra girano la visuale.
// Con il pad, per tutti: levetta sinistra per muoversi, destra per guardare.
// Le collisioni stanno in state.js.
function walk(p, dt) {
  const move = padMove(p), look = padLook(p);
  p.heading -= look.x * 2.8 * dt;
  p.pitch = clamp(p.pitch - look.y * 1.8 * dt, -MAX_PITCH, MAX_PITCH);

  const fwd = keyDown(p, 'up') - keyDown(p, 'down') - move.y;
  let side = keyDown(p, 'right') - keyDown(p, 'left');
  if (p.index === 1) {
    p.heading -= side * 2.4 * dt;
    side = 0;
  }
  side += move.x;
  const len = Math.hypot(fwd, side);
  // All'indietro si va più piano; con la levetta la velocità segue l'inclinazione.
  const amount = Math.min(1, len);
  const speed = len === 0 ? 0 : (3.6 - 1.4 * Math.max(0, -fwd / len)) * amount;
  if (speed > 0) {
    const fx = -Math.sin(p.heading), fz = -Math.cos(p.heading);
    p.mesh.position.x += ((fx * fwd - fz * side) / len) * speed * dt;
    p.mesh.position.z += ((fz * fwd + fx * side) / len) * speed * dt;
    p.phase += dt * 10 * amount;
  }
  resolve(p.mesh.position, 0.35, p);
  p.mesh.rotation.y = p.heading;
  M.setWalkPose(p.mesh, p.phase, amount);
}

// ---------- aggiornamento ----------
function update(dt) {
  if (G.modal) {
    if (G.players.some((p) => wasPressed(p, 'interact'))) closeModal();
  } else {
    for (const p of G.players) {
      if (p.driving) continue;
      if (p.menu) {
        if (padPressed(p, 'cancel')) p.menu = null;
        else menuInput(p, wasPressed);
        continue;
      }
      if (wasPressed(p, 'interact')) {
        const s = nearestSpot(p);
        if (s) activate(p, s);
      }
    }
    for (const p of G.players) if (!p.driving && !p.menu) walk(p, dt);
    updateFanta(dt);
    if (S.phase === 'day') updateDay(dt);
    else updateNight(dt);
  }

  S.hunger = Math.min(100, S.hunger + dt * (100 / 480) * (S.race && S.race.state === 'run' ? 1.5 : 1));
  tickNPCs(dt);
  G.smoke.update(dt);

  // Il motore rotto fa fumo nel box.
  if (G.mainCar.userData.smoking && S.phase === 'day') {
    lastSmoke += dt;
    if (lastSmoke > 0.25) {
      lastSmoke = 0;
      const pos = G.mainCar.localToWorld(new THREE.Vector3(0, 1.5, -1.3));
      G.smoke.emit(pos, 1, 0.3);
    }
  }

  for (const p of G.players) hudFrame(p, dt);
  syncMouse();

  S.mix += ((S.phase === 'night' ? 1 : 0) - S.mix) * Math.min(1, dt * 1.5);
  scene.background.copy(DAY_SKY).lerp(NIGHT_SKY, S.mix);
  scene.fog.color.copy(scene.background);
  hemi.intensity = 1 - 0.6 * S.mix;
  sun.intensity = 1.1 - 0.9 * S.mix;

  if (S.subT > 0) {
    S.subT -= dt;
    if (S.subT <= 0) document.getElementById('subs').classList.remove('on');
  }

  updateCameras();
  topBar();
}

function hudFrame(p, dt) {
  p.toasts = p.toasts.filter((t) => (t.t -= dt) > 0);
  const th = p.toasts.slice(-3).map((t) => `<div class="toast">${t.text}</div>`).join('');
  if (th !== p.toastHtml) {
    p.toastHtml = th;
    p.toastsEl.innerHTML = th;
  }
  renderMenu(p);

  let prompt = '';
  if (!p.driving && !p.menu && !G.modal) {
    const s = nearestSpot(p);
    if (s) prompt = `[${buttonName(p, 'interact')}] ${spotLabel(s)}`;
  }
  if (prompt !== p.promptText) {
    p.promptText = prompt;
    p.promptEl.textContent = prompt;
  }

  const R = S.race;
  let info = '';
  if (R) {
    info = p.driving
      ? `Giro ${Math.min(2, R.lap + 1)}/2${R.police ? ' · Polizia alle spalle!' : ''}`
      : `Stanotte guida ${R.driver.name}`;
  } else if (S.phase === 'night') {
    info = 'Notte: l’officina è chiusa';
  }
  if (S.hunger > 60) info += (info ? ' · ' : '') + 'Fanta ha fame';
  if (info !== p.raceText) {
    p.raceText = info;
    p.raceEl.textContent = info;
  }

  const showMini = p.driving && R;
  p.mini.style.display = showMini ? 'block' : 'none';
  if (showMini) drawMini(p.miniCtx, R);
}

// Prima persona in officina; in gara inseguimento dietro l'auto.
function updateCameras() {
  const k = 1 - Math.pow(0.002, 1 / 60);
  for (const p of G.players) {
    const R = S.race;
    if (p.driving && R) {
      const c = R.car;
      const fx = -Math.sin(c.h), fz = -Math.cos(c.h);
      const desired = new THREE.Vector3(c.x - fx * 12, 6, c.z - fz * 12);
      const look = new THREE.Vector3(c.x + fx * 4, 1, c.z + fz * 4);
      if (p.camMode !== 'chase') { p.camMode = 'chase'; p.cam.position.copy(desired); }
      p.cam.position.lerp(desired, k);
      p.cam.lookAt(look);
    } else {
      // Occhi all'altezza del giocatore, sguardo nella direzione di 'heading'.
      const h = p.heading;
      const x = p.mesh.position.x, z = p.mesh.position.z;
      p.cam.position.set(x, 1.8, z);
      p.cam.lookAt(x - Math.sin(h), 1.8 + Math.tan(p.pitch), z - Math.cos(h));
      p.camMode = 'fp';
    }
  }
}

function topBar() {
  const h = 8 + (12 * Math.min(S.t, DAY_LEN)) / DAY_LEN;
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  const clock = S.phase === 'day' ? `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` : 'NOTTE';
  const html = `Giorno <b>${S.day}</b> · ${clock} · Puliti <b>${S.money} €</b> · Sporchi <b>${S.dirty} €</b> · Sospetto <b>${Math.round(S.suspicion)}%</b> · Auto riparate <b>${S.cars}</b>`;
  if (topEl.innerHTML !== html) topEl.innerHTML = html;
  if (S.cars !== paintedCars) {
    G.board.userData.paint(S.cars);
    paintedCars = S.cars;
  }
}

// ---------- disegno (una o due viste) ----------
// Nella propria vista il giocatore non si vede (è la sua testa).
function renderAll() {
  const Wd = innerWidth, Ht = innerHeight;
  if (!G.players.length) {
    overview.aspect = Wd / Ht;
    overview.updateProjectionMatrix();
    overview.position.set(0, 22, 24);
    overview.lookAt(0, 0, 0);
    renderer.setViewport(0, 0, Wd, Ht);
    renderer.setScissor(0, 0, Wd, Ht);
    renderer.render(scene, overview);
    return;
  }
  const views = G.players.length === 1
    ? [[G.players[0], 0, Wd]]
    : [[G.players[0], 0, Wd / 2], [G.players[1], Wd / 2, Wd / 2]];
  for (const [p, x, w] of views) {
    const X = Math.floor(x), Wi = Math.floor(w);
    renderer.setViewport(X, 0, Wi, Ht);
    renderer.setScissor(X, 0, Wi, Ht);
    p.cam.aspect = Wi / Ht;
    p.cam.updateProjectionMatrix();
    const hide = !p.driving;
    if (hide) p.mesh.visible = false;
    renderer.render(scene, p.cam);
    if (hide) p.mesh.visible = true;
  }
}

function showPadStatus() {
  const el = document.getElementById('padinfo'), text = padStatus();
  if (el.textContent !== text) el.textContent = text;
}

let last = performance.now();
function frame(now) {
  // Prenotato per primo: un errore in un frame finisce in console ma non congela il gioco.
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  try {
    pollPads(dt);
    if (started) update(dt);
    else showPadStatus();
  } finally {
    pressed.clear();
  }
  renderAll();
}

// Debug: accesso allo stato dalla console del browser (window.__officina).
window.__officina = { S, G };

init();
