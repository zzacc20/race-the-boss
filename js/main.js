// Avvio, input, prima persona in officina, inseguimento in gara, HUD e ciclo principale.
import * as THREE from 'three';
import * as M from './models.js';
import * as W from './world.js';
import { ensureAudio } from './audio.js';
import { S, G, PARTS, SHOP_ITEMS, DAY_LEN, DAY_SKY, NIGHT_SKY, toast, fanta, resolve, clamp } from './state.js';
import { updateNight, closeModal, refreshMain, drawMini, hornReady, setInputHooks } from './race.js';
import { activate, spotLabel, redrawShelf } from './economy.js';
import { closeMenu, menuInput, renderMenu } from './menu.js';
import { tabletOpen, toggleTablet, toOrder } from './tablet.js';
import { readSave, applySave, TEST } from './save.js';
import { updateDay, signAlert } from './customers.js';
import { tickNPCs } from './traffic.js';
import { updateDelivery } from './delivery.js';
import { updateCousin, cousinHere } from './cousin.js';
import { updateStaff } from './staff.js';
import { carryPrompt, useCarry, cancelCarry, updateCarry } from './carry.js';
import { applyWorks, paint, painting, updateDecor } from './decor.js';
import { newMarketDay } from './market.js';
import { updateFanta } from './fanta.js';
import { alertText } from './inspection.js';
import { gameStep, drawGame } from './minigame.js';
import { lockMouse, syncMouse, bindMenuMouse, mouseHeld, MAX_PITCH } from './mouse.js';
import { bossAlert, bossStatus, refreshBoss, powerOut, hurt, nearFire, spray } from './boss.js';
import { slap, push, updateSocial, personAhead } from './social.js';
import { mountCamera } from './mount.js';
import { needsPad, pollPads, padMove, padLook, padValue, padPressed, padStatus, buttonName } from './pad.js';

// Strumenti di prova, solo sul server locale: window.__officina dà lo stato.
// K salta alla notte anche nella partita di prova (?prova=boss), mai in quella vera.
const DEV = ['localhost', '127.0.0.1'].includes(location.hostname);

// ---------- tasti ----------
// Niente Ctrl, Alt o Maiusc: insieme ai tasti dell'altro giocatore attivano comandi del browser o di Windows.
const KEYMAP = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', interact: 'KeyE', trick: 'Space', horn: 'KeyF', tablet: 'KeyQ', cancel: 'Escape', run: 'KeyR', push: 'KeyF' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', interact: 'Enter', trick: 'Period', horn: 'Comma', tablet: 'Slash', cancel: 'Backspace', run: 'KeyM', push: 'Comma' },
  {}, {}, // giocatori 3 e 4: solo pad
];
// Tasti che nei menu si possono tenere premuti per scorrere.
const SCROLL = new Set(['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown']);
// 'Slash' è il tasto accanto al punto: sulle tastiere italiane è il trattino.
const PREVENT = new Set(['Space', 'Slash', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const down = new Set();
const pressed = new Set();
const again = new Set();   // ripetizioni di un tasto tenuto premuto: nei minigiochi non contano

addEventListener('keydown', (e) => {
  if (e.target.id === 'shopname') return;   // si sta scrivendo il nome del negozio
  ensureAudio();
  if (PREVENT.has(e.code)) e.preventDefault();
  if (!e.repeat || SCROLL.has(e.code)) pressed.add(e.code);
  if (e.repeat) again.add(e.code);
  down.add(e.code);
  for (const p of G.players) {
    if (Object.values(KEYMAP[p.index]).includes(e.code)) p.usingPad = false;
  }
  if ((DEV || TEST) && e.code === 'KeyK' && started && S.phase === 'day') S.skip = true;
});
addEventListener('keyup', (e) => down.delete(e.code));
addEventListener('blur', () => down.clear());

// Tastiera e pad insieme: comanda chi dei due è premuto di più.
const keyDown = (p, a) => (down.has(KEYMAP[p.index][a]) ? 1 : 0);
const howDown = (p, a) => Math.max(keyDown(p, a), padValue(p, a));
const wasPressed = (p, a) => {
  const c = KEYMAP[p.index][a];
  return (pressed.has(c) && !(p.game && again.has(c))) || (padPressed(p, a) && !(p.game && p.pad.again && ['up', 'down', 'left', 'right'].includes(a)));
};
// Numero appena premuto: il giocatore 1 ci salta tra le pagine del tablet.
const digit = () => [1, 2, 3, 4, 5, 6].find((n) => pressed.has(`Digit${n}`)) || 0;
setInputHooks(howDown, wasPressed);

// ---------- variabili di modulo ----------
let renderer, scene, hemi, sun, topEl, alertEl, painted = '', started = false, lastSmoke = 0;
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
  G.calendar = built.calendar;
  G.fish = built.fish;
  G.window = built.win;
  G.arch = built.arch;
  G.sw = built.sw;
  G.stock = built.stock;
  // Collega i riferimenti agli scaffali 3D allo stato.
  for (const sh of S.shelves) sh.group = built.shelves.find((b) => b.id === sh.id).group;
  G.city = W.buildCity(scene);

  const bay = W.LAYOUT.bays.find((b) => b.id === 'main');
  G.mainCar = M.makeCar(0xff5a3c);
  G.mainCar.position.set(bay.x, 0, bay.z);
  G.garage.add(G.mainCar);
  G.cover = M.makeCover();
  G.mainCar.add(G.cover);
  refreshMain();

  G.cat = M.makeCat();
  G.cat.position.set(W.LAYOUT.bowl.x, 0, W.LAYOUT.bowl.z + 0.9);
  G.garage.add(G.cat);

  G.smoke = new M.Smoke(scene);
  topEl = document.getElementById('top');
  alertEl = document.getElementById('alert');

  addEventListener('resize', () => renderer.setSize(innerWidth, innerHeight, false));
  for (const n of [1, 2, 3, 4]) document.getElementById('b' + n).onclick = () => start(n);
  document.getElementById('shopname').value = (saved && saved.shopName) || S.shopName;
  document.getElementById('bnew').onclick = () => { newGame = !newGame; showSaveChoice(); };
  showSaveChoice();
  requestAnimationFrame(frame);
}

// Schermata iniziale: si riprende dal salvataggio, se c'è, salvo scegliere "Nuova partita".
// Il vecchio salvataggio resta finché la nuova partita non arriva al giorno 2.
function showSaveChoice() {
  const first = TEST ? TEST.start.day : 1;
  document.getElementById('testinfo').hidden = !TEST;
  if (TEST) document.getElementById('testinfo').textContent = `Partita di prova, separata dalla tua: ${TEST.info} K salta alla notte.`;
  document.getElementById('save').hidden = !saved;
  if (!saved) return;
  document.getElementById('saveinfo').textContent = newGame
    ? `Nuova partita dal giorno ${first}. Al giorno ${first + 1} sostituirà quella salvata (giorno ${saved.day}).`
    : `Riprendi dal giorno ${saved.day} · ${saved.money} € puliti · ${saved.cars} auto riparate`;
  document.getElementById('bnew').textContent = newGame ? 'Torna alla partita salvata' : 'Nuova partita';
}

function start(n) {
  ensureAudio();
  document.getElementById('start').style.display = 'none';
  for (let i = 0; i < n; i++) {
    G.players.push(makePlayer(i, n));
    bindMenuMouse(G.players[i]);
  }
  lockMouse();
  document.body.classList.toggle('split', n > 1);
  document.body.classList.toggle('quad', n > 2);
  document.getElementById('spare').hidden = n !== 3;
  started = true;
  const resume = saved && !newGame;
  if (resume || TEST) {
    applySave(resume ? saved : TEST.start);
    if (!resume) { S.t = TEST.t; S.open = !!TEST.open; }
    refreshMain();
    S.shelves.forEach(redrawShelf);
    applyWorks();
    refreshBoss();
    toast(resume ? `Bentornato. Giorno ${S.day}: accendi l’insegna per aprire.` : 'Partita di prova. K salta alla notte.');
  } else {
    toast(`Giorno 1. Hai ${S.money} €: per far correre l’auto bastano 120 € di pezzi pezzotti, ordinati dal tablet.`);
  }
  if (!S.market) newMarketDay();
  // Il nome scelto adesso vale anche per una partita ripresa.
  S.shopName = document.getElementById('shopname').value.replace(/[<>&]/g, '').trim() || S.shopName;
  G.arch.userData.setName(S.shopName);
  fanta('*miao* Si comincia.');
}

const SHIRT = [0x2f6fd1, 0xd94f70, 0x2fa866, 0xf0a020];
const HAIR = [0x3a2412, 0x151515, 0xa8481c, 0xd9b45a];

// Posizione dell'HUD (classi CSS) secondo quanti si gioca.
function hudClass(i, n) {
  if (n === 1) return 'hud full';
  const side = i % 2 ? 'right' : 'left';
  return n === 2 ? `hud ${side}` : `hud ${side} ${i < 2 ? 'upper' : 'lower'}`;
}

function makePlayer(i, n) {
  const mesh = M.makePerson(SHIRT[i], { hair: HAIR[i] });
  const at = W.playerStart(i);
  mesh.position.set(at.x, 0, at.z);
  G.garage.add(mesh);
  const hud = document.getElementById('hudtpl').content.firstElementChild.cloneNode(true);
  hud.id = 'hud' + i;
  hud.className = hudClass(i, n);
  document.getElementById('huds').append(hud);
  if (n > 2) {
    const who = hud.querySelector('.who');
    who.textContent = `Giocatore ${i + 1}`;
    who.style.background = `#${SHIRT[i].toString(16).padStart(6, '0')}`;
  }
  hud.style.setProperty('--mine', `#${SHIRT[i].toString(16).padStart(6, '0')}`);
  const tablet = M.makeTablet(SHIRT[i]);
  mesh.add(tablet);
  const mini = hud.querySelector('canvas.mini');
  return {
    index: i,
    name: `Giocatore ${i + 1}`,
    mesh,
    heading: W.START_HEADING,   // direzione di sguardo (0 = verso il magazzino, -z)
    pitch: 0.1,          // sguardo in alto (+) o in basso (-)
    phase: 0,
    menu: null,
    tablet: {},          // memoria del suo tablet: ultima pagina e ultima voce di ognuna
    tabletMesh: tablet,
    game: null,          // minigioco in corso (minigame.js)
    driving: false,
    run: false,          // sta correndo, finché non si ferma
    carry: null,         // pacco o oggetto in mano (carry.js)
    pad: null,           // gamepad assegnato (pad.js)
    usingPad: false,     // ultimo dispositivo usato: decide quali tasti mostrare
    cam: new THREE.PerspectiveCamera(70, 1, 0.1, 900),
    camMode: '',
    toasts: [],
    toastHtml: '',
    promptText: '',
    raceText: '',
    menuEl: hud.querySelector('.menu'),
    gameEl: hud.querySelector('.game'),
    promptEl: hud.querySelector('.prompt'),
    toastsEl: hud.querySelector('.toasts'),
    raceEl: hud.querySelector('.race'),
    tabEl: hud.querySelector('.tab'),
    tabHtml: '',
    mini,
    miniCtx: mini.getContext('2d'),
  };
}

// ---------- interazione ----------
function nearestSpot(p) {
  let best = null, bd = Infinity;
  for (const s of W.SPOTS) {
    if (s.id === 'window' && !S.trouble.window) continue;
    if (s.id === 'cousin' && !cousinHere()) continue;
    if (s.id.startsWith('paint:') && !painting(s.id.slice(6))) continue;
    const d = Math.hypot(p.mesh.position.x - s.x, p.mesh.position.z - s.z);
    if (d < s.r && d < bd) { bd = d; best = s; }
  }
  return best;
}

// Facciata da imbiancare proprio qui davanti, se la vernice è già comprata.
function nearWall(p) {
  const s = nearestSpot(p);
  return s && s.id.startsWith('paint:') ? s.id.slice(6) : null;
}

// ---------- movimento a piedi in prima persona ----------
const WALK = 4.6, RUN = 1.45;   // metri al secondo, e quanto si va più forte di corsa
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
  // Con le stampelle si va a meno di metà velocità.
  if (wasPressed(p, 'run')) p.run = !p.run;
  if (len < 0.3 || fwd < 0 || hurt(p)) p.run = false;
  const speed = len === 0 ? 0 : (WALK - 1.6 * Math.max(0, -fwd / len)) * amount * (hurt(p) ? 0.45 : p.run ? RUN : 1);
  if (speed > 0) {
    const fx = -Math.sin(p.heading), fz = -Math.cos(p.heading);
    p.mesh.position.x += ((fx * fwd - fz * side) / len) * speed * dt;
    p.mesh.position.z += ((fz * fwd + fx * side) / len) * speed * dt;
    p.phase += dt * 10 * amount * (p.run ? 1.4 : 1);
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
      if (p.game) {
        gameStep(p, dt, wasPressed);
        continue;
      }
      if (wasPressed(p, 'tablet') && !needsPad(p)) {
        toggleTablet(p);
        continue;
      }
      if (p.menu) {
        if (wasPressed(p, 'cancel')) closeMenu(p);
        else menuInput(p, wasPressed, p.index === 0 ? digit() : 0);
        continue;
      }
      const holding = howDown(p, 'interact') || (p.index === 0 && mouseHeld());
      const fire = nearFire(p);
      if (fire) {
        if (holding) spray(fire, dt);
        continue;
      }
      if (p.carry) {
        if (wasPressed(p, 'cancel')) cancelCarry(p);
        else if (wasPressed(p, 'interact')) useCarry(p);
        continue;
      }
      if (wasPressed(p, 'trick')) slap(p);
      else if (wasPressed(p, 'push')) push(p);
      const wall = nearWall(p);
      if (wall) {
        if (holding) paint(wall, dt);
        continue;
      }
      if (wasPressed(p, 'interact')) {
        const s = nearestSpot(p);
        if (s) activate(p, s);
      }
    }
    for (const p of G.players) if (!p.driving && !p.menu && !p.game) walk(p, dt);
    for (const p of G.players) if (p.carry) updateCarry(p, dt);
    updateFanta(dt);
    updateStaff(redrawShelf);
    updateCousin(dt);
    updateSocial(dt);
    updateDecor(dt);
    if (S.phase === 'day') updateDay(dt);
    else updateNight(dt);
    updateDelivery(dt);
  }

  // La fame di Fanta aspetta, finché l'insegna è spenta al mattino.
  if (S.open || S.phase === 'night') S.hunger = Math.min(100, S.hunger + dt * (100 / 480) * (S.race && S.race.state === 'run' ? 1.5 : 1));
  tickNPCs(dt);
  G.smoke.update(dt);
  G.arch.userData.update(dt, S.open && !powerOut());
  G.sw.userData.set(S.open);
  G.calendar.userData.paint(S.day);
  G.calendar.userData.update(dt);
  G.stock.count = Math.min(G.stock.instanceMatrix.count, stockCount());

  // Il motore rotto fa fumo nel box.
  if (G.mainCar.userData.smoking && !S.covered && S.phase === 'day') {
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
  const light = powerOut() && S.phase === 'day' ? 0.4 : 1;
  hemi.intensity = (1 - 0.6 * S.mix) * light;
  sun.intensity = (1.1 - 0.9 * S.mix) * light;

  if (S.subT > 0) {
    S.subT -= dt;
    if (S.subT <= 0) document.getElementById('subs').classList.remove('on');
  }

  updateCameras(dt);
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
  drawGame(p);

  let prompt = '';
  if (needsPad(p)) {
    prompt = 'Collega un pad e premi un tasto';
  } else if (!p.driving && !p.menu && !p.game && !G.modal) {
    const s = nearestSpot(p);
    const wall = nearWall(p);
    if (nearFire(p)) prompt = `Tieni premuto [${buttonName(p, 'interact')}]: estintore`;
    else if (p.carry) prompt = carryPrompt(p, (a) => buttonName(p, a));
    else if (wall) prompt = `Tieni premuto [${buttonName(p, 'interact')}]: imbianca (${Math.round(S.works[wall] * 100)}%)`;
    else if (s) prompt = `[${buttonName(p, 'interact')}] ${spotLabel(s)}`;
  }
  if (prompt !== p.promptText) {
    p.promptText = prompt;
    p.promptEl.textContent = prompt;
  }

  // Promemoria del tablet, con quante auto aspettano un pezzo da ordinare.
  p.tabletMesh.visible = tabletOpen(p);
  const todo = toOrder();
  const tab = p.driving || p.menu || needsPad(p) ? '' : `${buttonName(p, 'tablet')} · Tablet${todo ? ` <b>${todo} da ordinare</b>` : ''}${!p.carry && !p.game && personAhead(p) ? ` · ${buttonName(p, 'trick')} sberla · ${buttonName(p, 'push')} spingi` : ''}`;
  if (tab !== p.tabHtml) {
    p.tabHtml = tab;
    p.tabEl.innerHTML = tab;
  }

  const R = S.race;
  let info = '';
  if (R) {
    info = p.driving
      ? `${R.boss ? 'Per il boss: arriva primo · ' : ''}Giro ${Math.min(2, R.lap + 1)}/2${R.police ? ' · Polizia alle spalle!' : ''}${R.state === 'run' && hornReady(R) ? ` · [${buttonName(p, 'horn')}] spaventa il rivale` : ''}`
      : `Stanotte guida ${R.driver.name}`;
  } else if (S.phase === 'night') {
    info = 'Notte: l’officina è chiusa';
  }
  if (hurt(p)) info += (info ? ' · ' : '') + `Stampelle fino al giorno ${S.boss.legs[p.index]}`;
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
function updateCameras(dt) {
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
    } else if (p.game && p.game.mount) {
      mountCamera(p, dt);
      p.camMode = 'mount';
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

// Pezzi e prodotti in giacenza: sono gli scatoloni che si vedono in magazzino.
const stockCount = () => Object.entries(S.inv).reduce((n, [k, v]) => (PARTS[k.split(':')[0]] || SHOP_ITEMS[k.split(':')[0]] ? n + v : n), 0);

function topBar() {
  const h = 8 + (12 * Math.min(S.t, DAY_LEN)) / DAY_LEN;
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  const clock = S.phase === 'day' ? `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}${S.open ? '' : ' (chiuso)'}` : 'NOTTE';
  const html = `Giorno <b>${S.day}</b> · ${clock} · Puliti <b>${S.money} €</b> · Sporchi <b>${S.dirty} €</b>${S.safe ? ` (+${S.safe} in cassaforte)` : ''} · Sospetto <b>${Math.round(S.suspicion)}%</b> · ${bossStatus()}`;
  if (topEl.innerHTML !== html) topEl.innerHTML = html;
  const board = `${S.today.cars}/${S.cars}`;
  if (board !== painted) {
    G.board.userData.paint(S.today.cars, S.cars);
    painted = board;
  }
  const alert = alertText() || bossAlert() || signAlert();
  if (alertEl.textContent !== alert) alertEl.textContent = alert;
}

// ---------- disegno (da una a quattro viste) ----------
// Riquadro i: in 1 tutto lo schermo, in 2 due metà affiancate, in 3 e 4 una griglia due per due.
function drawView(cam, i, cols, rows) {
  const col = i % cols, row = Math.floor(i / cols);
  const x0 = Math.round((innerWidth * col) / cols), x1 = Math.round((innerWidth * (col + 1)) / cols);
  const y0 = Math.round((innerHeight * row) / rows), y1 = Math.round((innerHeight * (row + 1)) / rows);
  const w = x1 - x0, h = y1 - y0;
  renderer.setViewport(x0, innerHeight - y1, w, h);   // Three.js conta dal basso
  renderer.setScissor(x0, innerHeight - y1, w, h);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  renderer.render(scene, cam);
}

// Nella propria vista il giocatore non si vede (è la sua testa).
function renderAll() {
  const n = G.players.length;
  const cols = n > 1 ? 2 : 1, rows = n > 2 ? 2 : 1;
  for (const p of G.players) {
    // Officina e città sono lontane tra loro: ogni vista disegna solo quella in cui si trova.
    G.city.group.visible = p.driving;
    G.garage.visible = !p.driving;
    if (!p.driving) p.mesh.visible = false;
    drawView(p.cam, p.index, cols, rows);
    if (!p.driving) p.mesh.visible = true;
  }
  G.garage.visible = true;
  G.city.group.visible = false;
  // L'officina dall'alto: schermata iniziale, e quarto riquadro quando si gioca in 3.
  if (n === 0 || n === 3) {
    // Edifici e cortile; con il capannone la vista si sposta un po' a ovest.
    const { y, z } = W.LAYOUT.overview, mid = (W.LAYOUT.bounds.minX + W.LAYOUT.bounds.maxX) / 2;
    overview.position.set(mid, y, z);
    overview.lookAt(mid, 0, -4);
    drawView(overview, n, cols, rows);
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
    again.clear();
  }
  renderAll();
}

init();
if (DEV) window.__officina = { S, G, renderer };
