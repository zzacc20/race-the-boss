// Notte: gara clandestina, Fanta copilota, polizia, lettera di dissequestro.
import * as THREE from 'three';
import * as M from './models.js';
import { honk, siren } from './audio.js';
import {
  S, G, LAPS, N, CUSTOM, custom,
  carPerf, drive, nearest, shortestDiff, wrapN, toast, fanta, mainReady, pick, newToday,
} from './state.js';
import { LAYOUT, playerStart, START_HEADING } from './world.js';
import { clearNPCs } from './traffic.js';
import { deliver } from './delivery.js';
import { resetFanta } from './fanta.js';
import { saveGame } from './save.js';
import { needsPad, PAD_RACE } from './pad.js';
import { hurt, newDayBoss } from './boss.js';
import { addWin } from './progress.js';
import { cancelCarry } from './carry.js';
import { stopMount } from './mount.js';
import { payStaff, sendStaffHome } from './staff.js';
import { resetCousin } from './cousin.js';
import { newMarketDay } from './market.js';

const NO_PAD_WAIT = 30;   // secondi
const PRIZE = [600, 350];  // soldi sporchi: primo, secondo
// Quante volte Fanta scambia destra e sinistra: ogni tanto da sazio, spesso se ha fame.
const WRONG = 0.1, WRONG_HUNGRY = 0.45;
const HORN_SHOTS = 2;      // spaventi per gara: poi il rivale non ci casca più
const SCARED = 0.5;        // velocità che resta al rivale spaventato
// Vincendo, la voce gira: rivali più veloci e premi più alti, fino alla decima vittoria.
const fame = () => Math.min(10, S.wins);
// Velocità del rivale in m/s: da base a base + spread, più perWin a vittoria. Cresce insieme all'auto:
// chi vince senza migliorarla prima o poi resta dietro. accel: quanto scatta in partenza.
const RIVAL = { base: 18, spread: 3, perWin: 1.4, accel: 9 };
const BOSS_RIVAL = 0.85;   // l'uomo del boss va più piano: perdere quella gara può costare la partita
const rivalSpeed = () => (RIVAL.base + Math.random() * RIVAL.spread + RIVAL.perWin * fame()) * (S.boss.hostage ? BOSS_RIVAL : 1);
const prize = (place) => Math.round((PRIZE[place] * (1 + 0.06 * fame())) / 10) * 10;

const modalEl = () => document.getElementById('modal');

export function refreshMain() {
  G.mainCar.userData.setParts(S.main);
  G.cover.visible = S.covered;
}

export function startNight() {
  S.phase = 'night';
  S.nightT = 0;
  for (const p of G.players) { stopMount(p); p.menu = null; p.game = null; cancelCarry(p); }
  // Può guidare solo chi ha dei comandi: ai giocatori 3 e 4 serve il pad.
  // Chi ha le stampelle resta a terra.
  const able = G.players.filter((p) => !needsPad(p) && !hurt(p));
  const forBoss = S.boss.hostage;   // gara per riavere l'auto: la prepara il boss
  let pool = able.filter((p) => !S.driverHistory.has(p.index));
  if (!pool.length) { S.driverHistory.clear(); pool = able; }
  const driver = pick(pool);
  if (driver && (forBoss || (mainReady() && !S.trouble.flat))) {
    S.driverHistory.add(driver.index);
    S.covered = false;
    refreshMain();
    toast(forBoss ? `Notte. ${driver.name} corre per il boss: serve il primo posto.` : `Notte. Stanotte guida ${driver.name}.`);
    beginRace(driver);
    if (driver.usingPad) toast(PAD_RACE, driver, 10);
  } else {
    S.race = null;
    toast(!driver ? 'Niente gara: nessuno è in condizione di guidare.'
      : S.trouble.flat && mainReady() ? 'Niente gara: l’auto ha le gomme a terra.'
        : 'Notte tranquilla: l’auto non è ancora pronta per la gara.');
  }
}

function beginRace(driver) {
  const city = G.city;
  const start = city.samples[0];
  const R = {
    driver,
    t: 0,
    state: 'run',
    car: { x: start.x, z: start.z, h: city.heads[0], v: 0 },
    idx: 0, prevIdx: 0, lap: 0,
    rival: { idx: 12, lap: 0, v: 0, speed: rivalSpeed(), scareT: 0, done: false },
    rivalMesh: null,
    boss: S.boss.hostage,
    // Quando si corre per il boss la polizia, stranamente, non si vede.
    policeRoll: !S.boss.hostage && Math.random() < 0.2,
    policeSpawned: false,
    police: null,
    corners: city.corners.map((c) => ({ i: c.i, dir: c.dir, done: false })),
    oils: [],
    trickCD: 0,
    horns: HORN_SHOTS,
    smokeT: 0,
    resultT: 0,
    noPadT: 0,
  };
  R.rivalMesh = M.makeCar(0x2ecc71);
  G.scene.add(R.rivalMesh);
  S.race = R;

  G.scene.add(G.mainCar);
  G.mainCar.visible = true;
  G.mainCar.position.set(start.x, 0, start.z);
  G.mainCar.rotation.y = city.heads[0];

  driver.driving = true;
  driver.mesh.visible = false;
  G.mainCar.add(G.cat);
  G.cat.position.set(0.45, 0.95, 0.3);
  G.cat.rotation.set(0, 0, 0);
  G.cat.scale.set(1, 1, 1);
  fanta('*miao* Andiamo!');
}

export function raceStep(R, dt) {
  const d = R.driver;
  const car = R.car;
  const pf = carPerf();
  const near0 = nearest(car.x, car.z);
  drive(car, {
    up: isDownFor(d, 'up'),
    down: isDownFor(d, 'down'),
    left: isDownFor(d, 'left'),
    right: isDownFor(d, 'right'),
  }, dt, near0.d > 8, pf);
  const near = nearest(car.x, car.z);
  R.prevIdx = R.idx;
  R.idx = near.i;
  if (R.prevIdx > N * 0.75 && R.idx < N * 0.25) R.lap++;
  else if (R.prevIdx < N * 0.25 && R.idx > N * 0.75) R.lap = Math.max(0, R.lap - 1);

  G.mainCar.position.set(car.x, 0, car.z);
  G.mainCar.rotation.y = car.h;

  if (wasPressedFor(d, 'horn')) horn(R);
  if (wasPressedFor(d, 'trick')) trick(R);

  // Rivale: stesso tracciato, velocità propria.
  const r = R.rival;
  const scared = r.scareT > 0;
  if (scared) r.scareT -= dt;
  r.v = Math.min(r.speed, r.v + RIVAL.accel * dt);
  r.idx += (r.v * (scared ? SCARED : 1) * dt) / G.city.ds;
  if (r.idx >= N) {
    r.idx -= N;
    r.lap++;
    if (r.lap >= LAPS) r.done = true;
  }
  onTrack(R.rivalMesh, r.idx);
  if (scared) R.rivalMesh.rotation.y += Math.sin(R.t * 22) * 0.2;   // sbanda per lo spavento

  if (R.policeRoll && !R.policeSpawned && R.t > 18) spawnPolice(R);
  if (R.police) policeStep(R, dt);

  fantaCue(R);

  for (const o of R.oils) {
    o.t -= dt;
  }
  R.oils = R.oils.filter((o) => {
    if (o.t <= 0) { G.scene.remove(o.mesh); return false; }
    return true;
  });

  if (R.state === 'run' && R.lap >= LAPS) finishRace(R);
}

// Mette un'auto sul tracciato, tra un campione e l'altro: così avanza liscia anche da vicino.
function onTrack(obj, idx) {
  const a = Math.floor(idx) % N, b = (a + 1) % N, k = idx - Math.floor(idx);
  const turn = G.city.heads[b] - G.city.heads[a];
  obj.position.lerpVectors(G.city.samples[a], G.city.samples[b], k);
  obj.rotation.y = G.city.heads[a] + Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
}

// Gli input dei giocatori sono letti da main.js: qui li richiamiamo tramite hook.
let isDownFor = () => 0;      // quanto è premuto un comando, da 0 a 1
let wasPressedFor = () => false;
export function setInputHooks(isDownFn, wasPressedFn) {
  isDownFor = isDownFn;
  wasPressedFor = wasPressedFn;
}

// Il rivale è abbastanza vicino, davanti o di fianco, e il clacson del cugino ha ancora colpi?
export function hornReady(R) {
  const h = custom('clacson');
  if (!h || !R.horns || R.rival.scareT > 0) return false;
  const ahead = shortestDiff(R.idx, R.rival.idx) * G.city.ds;
  return ahead > -4 && ahead < h.range;
}

// Il clacson di serie fa solo rumore. Un colpo a vuoto non si conta.
function horn(R) {
  honk(S.main.clacson);
  if (!hornReady(R)) return;
  R.rival.scareT = custom('clacson').secs;
  R.horns--;
  fanta(`*miao* (si è spaventato! ${R.horns ? `Ne resta ${R.horns}` : 'Era l’ultimo'})`);
}

function trick(R) {
  if (R.trickCD > 0) return;
  const car = R.car;
  const { cooldown } = carPerf();
  const bx = car.x + Math.sin(car.h) * 2.6;
  const bz = car.z + Math.cos(car.h) * 2.6;
  const smoke = custom('fumo'), slick = custom('slick');
  if (smoke) {
    R.smokeT = 3;
    R.trickCD = 3 * cooldown;
    G.smoke.emit(new THREE.Vector3(bx, 1, bz), 6 + 4 * smoke.tier, 2.5 + smoke.tier);
    fanta('*miao* (cortina di fumo!)');
    return;
  }
  if (slick) {
    R.trickCD = 2 * cooldown;
    const oil = new THREE.Mesh(
      new THREE.CircleGeometry(slick.size, 16),
      new THREE.MeshBasicMaterial({ color: slick.color, transparent: true, opacity: 0.75 })
    );
    oil.rotation.x = -Math.PI / 2;
    oil.position.set(bx, 0.03, bz);
    G.scene.add(oil);
    R.oils.push({ i: R.idx, t: 25, secs: slick.secs, mesh: oil });
    fanta('*miao* (olio sulla strada!)');
    return;
  }
  toast('Nessun trucco montato: servono fumogeni o olio dal mercato nero.', R.driver);
}

function fantaCue(R) {
  for (const c of R.corners) {
    const di = (c.i - R.idx + N) % N;
    // Curva ormai alle spalle: al prossimo giro va annunciata di nuovo.
    if (di > N / 2) c.done = false;
    if (c.done) continue;
    if (di >= 10 && di <= 34) {
      c.done = true;
      const right = c.dir < 0;
      let say = right ? 'gira a destra' : 'gira a sinistra';
      if (Math.random() < (S.hunger > 50 ? WRONG_HUNGRY : WRONG)) say = right ? 'gira a sinistra' : 'gira a destra';
      fanta(`*miao* (${say})`);
    }
  }
}

function spawnPolice(R) {
  R.policeSpawned = true;
  const obj = M.makeCar(0xf4f4f4, { police: true });
  G.scene.add(obj);
  R.police = { obj, idx: wrapN(R.idx - 12), slowT: 0, slow: 1, caughtT: 0, escT: 0, flash: 0 };
  fanta('*miao!!* Polizia!');
  siren();
  toast('Polizia alle calcagna!');
}

function removePolice(R) {
  if (!R.police) return;
  G.scene.remove(R.police.obj);
  R.police = null;
}

function policeStep(R, dt) {
  const P = R.police;
  let sp = 21;
  if (P.slowT > 0) { sp *= P.slow; P.slowT -= dt; }
  const diff = shortestDiff(P.idx, R.idx);
  const step = Math.sign(diff) * Math.min(Math.abs(diff), (sp * dt) / G.city.ds);
  P.idx = wrapN(P.idx + step);
  onTrack(P.obj, P.idx);

  P.flash += dt;
  const on = Math.floor(P.flash * 6) % 2 === 1;
  P.obj.userData.bar[0].material.emissiveIntensity = on ? 1.2 : 0.1;
  P.obj.userData.bar[1].material.emissiveIntensity = on ? 0.1 : 1.2;

  const gap = Math.abs(diff) * G.city.ds;
  for (const o of R.oils) {
    if (Math.abs(shortestDiff(o.i, P.idx)) < 2.5) { P.slowT = Math.max(P.slowT, o.secs); P.slow = 0.45; }
  }
  const smoke = custom('fumo');
  if (R.smokeT > 0 && smoke && gap < smoke.range) { P.slowT = Math.max(P.slowT, 0.2); P.slow = smoke.slow; }

  if (gap < 4) {
    P.caughtT += dt;
    if (P.caughtT > 1.2) { impound(R); return; }
  } else P.caughtT = 0;

  if (gap > 55) {
    P.escT += dt;
    if (P.escT > 5) { escape(R); return; }
  } else P.escT = 0;
}

function escape(R) {
  removePolice(R);
  fanta('*miao* (ce l’abbiamo fatta)');
  toast('Sei scappato! La polizia ti ha perso.');
}

// Sequestro: si perde un pezzo modificato, si paga lo svincolo, si riceve la lettera.
function impound(R) {
  R.state = 'impound';
  removePolice(R);
  const customs = CUSTOM.filter((t) => S.main[t] > 0);
  let lost = 'nessuno';
  if (customs.length) {
    const t = pick(customs);
    lost = custom(t).label;
    S.main[t] = 0;
    refreshMain();
  }
  const paid = Math.min(S.money, 35);
  S.money -= paid;
  S.suspicion = Math.min(100, S.suspicion + 5);
  S.letters++;
  showPaper(`Verbale di dissequestro n. ${46 + S.letters}`, [
    'Veicolo: utilitaria "di serie", a detta del proprietario',
    `Svincolo: 35 €${paid < 35 ? ` (pagati ${paid} €)` : ''}`,
    `Pezzo trattenuto: ${lost === 'nessuno' ? 'nessuno (auto di serie)' : `${lost}, "era lì per caso"`}`,
    'Sospetto sul negozio: +5%',
  ], 'il conducente sostiene che stava andando a messa. Alle 2:40.', 'Ritira l’auto');
}

// Foglio a tutto schermo: lettera di dissequestro o verbale dei carabinieri.
export function showPaper(title, lines, remark, button) {
  G.modal = { type: 'letter' };
  const el = modalEl();
  el.innerHTML = `
    <div class="paper">
      <h2>${title}</h2>
      ${lines.map((l) => `<p>${l}</p>`).join('')}
      <p class="nota">Nota: <i>${remark}</i></p>
      <p class="btn">${button} (clic, E, Invio, oppure A sul pad)</p>
    </div>`;
  el.style.display = 'flex';
}

export function closeModal() {
  if (G.modal.type === 'over') return location.reload();
  G.modal = null;
  modalEl().style.display = 'none';
  const R = S.race;
  if (R && R.state === 'impound') {
    R.state = 'result';
    R.resultT = 0;
  }
}

function finishRace(R) {
  if (R.state !== 'run') return;
  R.state = 'result';
  removePolice(R);
  if (R.boss) {
    if (!R.rival.done) S.boss.hostage = false;
    toast(R.rival.done ? 'Secondo. Il boss si tiene l’auto.' : 'Primo! Il boss è di parola: l’auto torna in officina.');
    fanta(R.rival.done ? '*miao* (mi dispiace)' : '*miao* (vittoria!)');
    if (!R.rival.done) addWin();
    return;
  }
  const reward = prize(R.rival.done ? 1 : 0);
  S.dirty += reward;
  toast(R.rival.done ? `Arrivato secondo: +${reward} € sporchi` : `Primo al traguardo: +${reward} € sporchi`);
  fanta(R.rival.done ? '*miao* (secondi, ma pagati)' : '*miao* (vittoria!)');
  if (!R.rival.done) addWin();
}

export function updateNight(dt) {
  const R = S.race;
  if (!R) {
    S.nightT += dt;
    if (S.nightT > 8) endNight();
    return;
  }
  // Pad del pilota scollegato: la gara aspetta, e dopo 30 secondi si annulla senza perdite.
  if (R.state === 'run' && needsPad(R.driver)) {
    R.noPadT += dt;
    if (R.noPadT > NO_PAD_WAIT) {
      toast('Gara annullata: il pilota è senza pad.');
      endNight();
    }
    return;
  }
  R.noPadT = 0;
  R.t += dt;
  if (R.trickCD > 0) R.trickCD -= dt;
  if (R.smokeT > 0) {
    R.smokeT -= dt;
    if (Math.random() < 0.6) {
      const car = R.car;
      G.smoke.emit(new THREE.Vector3(car.x + Math.sin(car.h) * 2.6, 1, car.z + Math.cos(car.h) * 2.6), 1, 2.5, 0xdddddd);
    }
  }
  if (R.state === 'run') raceStep(R, dt);
  else if (R.state === 'result') {
    R.resultT += dt;
    if (R.resultT > 5) endNight();
  }
}

export function endNight() {
  const R = S.race;
  if (R) {
    G.scene.remove(R.rivalMesh);
    removePolice(R);
    for (const o of R.oils) G.scene.remove(o.mesh);
  }
  const bay = LAYOUT.bays.find((b) => b.id === 'main');
  G.scene.remove(G.mainCar);
  G.garage.add(G.mainCar);
  G.mainCar.position.set(bay.x, 0, bay.z);
  G.mainCar.rotation.set(0, 0, 0);

  // Fanta torna a girare per l'edificio, partendo dalla ciotola.
  G.garage.add(G.cat);
  G.cat.position.set(LAYOUT.bowl.x, 0, LAYOUT.bowl.z + 0.9);
  G.cat.rotation.set(0, 0, 0);
  resetFanta();

  for (const p of G.players) {
    p.driving = false;
    p.mesh.visible = true;
    const s = playerStart(p.index);
    p.mesh.position.set(s.x, 0, s.z);
    p.heading = START_HEADING;
  }
  // Il cortile si svuota e quello che era in viaggio arriva durante la notte, in pacchi.
  for (const p of G.players) cancelCarry(p);
  sendStaffHome();
  clearNPCs();
  resetCousin();
  S.van = null;
  deliver();
  S.race = null;
  S.phase = 'day';
  S.t = 0;
  S.day++;
  S.today = newToday();
  const pay = payStaff();
  newMarketDay();
  S.loyal *= 0.8;   // le antipatie passano
  // Passo del boss: si salva dopo, così ricaricare la pagina non lo evita. A partita persa non si salva.
  if (newDayBoss()) return;
  const saved = saveGame();
  toast(`Giorno ${S.day}. Accendete l’insegna per aprire. ${saved ? 'Partita salvata.' : 'Salvataggio non riuscito: il browser lo blocca.'}`);
  if (pay) toast(pay);
}

export function drawMini(c, R) {
  const W = 180, H = 180, pad = 12;
  const b = G.city.bbox;
  const sc = Math.min((W - pad * 2) / (b.maxX - b.minX), (H - pad * 2) / (b.maxZ - b.minZ));
  const tx = (x) => pad + (x - b.minX) * sc;
  const ty = (z) => pad + (z - b.minZ) * sc;
  const dot = (x, z, col, r) => {
    c.fillStyle = col;
    c.beginPath();
    c.arc(tx(x), ty(z), r, 0, Math.PI * 2);
    c.fill();
  };
  c.clearRect(0, 0, W, H);
  c.fillStyle = '#1b1420';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = '#e8e2d0';
  c.lineWidth = 5;
  c.beginPath();
  G.city.samples.forEach((s, i) => (i ? c.lineTo(tx(s.x), ty(s.z)) : c.moveTo(tx(s.x), ty(s.z))));
  c.closePath();
  c.stroke();
  dot(R.car.x, R.car.z, '#38e07b', 6);
  const rk = Math.floor(R.rival.idx) % N;
  dot(G.city.samples[rk].x, G.city.samples[rk].z, '#ff5a5a', 5);
  if (R.police) dot(R.police.obj.position.x, R.police.obj.position.z, '#4da3ff', 5);
}
