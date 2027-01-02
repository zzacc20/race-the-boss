// Notte: gara clandestina, Fanta copilota, polizia, lettera di dissequestro.
import * as THREE from 'three';
import * as M from './models.js';
import { honk, siren, pushSound, phoneSound } from './audio.js';
import { hitCity, offRoad, dressTrack } from './city.js';
import { NIGHT } from './clock.js';
import { allAsleep } from './home.js';
import { COUSIN_LIMIT } from './cousin.js';
import {
  S, G, PARTS, HOMES, N, CUSTOM, custom, STYLES, SECTIONS,
  suspect, QUIET_DAY, NIGHT_RELIEF, carPerf, drive as driveCar, nearest, shortestDiff, wrapN, toast, fanta, mainReady, pick, newToday,
} from './state.js';
import { LAYOUT, playerStart } from './world.js';
import { clearNPCs } from './traffic.js';
import { deliver } from './delivery.js';
import { resetFanta } from './fanta.js';
import { saveGame } from './save.js';
import { keepOvernight } from './overnight.js';
import { needsPad, PAD_RACE } from './pad.js';
import { hurt, newDayBoss, refreshBoss } from './boss.js';
import { addWin, has } from './progress.js';
import { cancelCarry } from './carry.js';
import { stopMount } from './mount.js';
import { payStaff, sendStaffHome } from './staff.js';
import { resetCousin } from './cousin.js';
import { newMarketDay } from './market.js';

const NO_PAD_WAIT = 30;   // secondi
const PRIZE = 500, SECOND = 0.6;  // soldi sporchi del primo in una gara media, e quanto ne prende il secondo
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

const modalEl = () => document.getElementById('modal');

export function refreshMain() {
  const u = G.mainCar.userData;
  u.setParts(S.main);
  u.setStyle(S.look);
  u.setCovered(S.covered);
  G.cover.visible = S.covered;
}

// ---------- sera ----------
// Il locale è chiuso e nessuno è obbligato a correre: si lavora, si esce con l'auto, si accetta una gara del cugino o si va a letto.
export function startNight() {
  S.phase = 'night';
  S.nightT = 0;
  S.offers = [];
  for (const p of G.players) { stopMount(p); p.menu = null; p.game = null; p.asleep = false; }
  toast('Sono le 19:30. La serata è vostra: a letto quando volete, al più tardi alle 2.', null, 7);
}

const PHONE_AT = 5;   // secondi dopo la chiusura
// Tre gare su percorsi diversi: più rischio vuol dire più soldi e un rivale più svelto.
const KINDS = [
  { tag: 'tranquilla', risk: [0.06, 0.14], rival: 0.92 },
  { tag: 'tesa', risk: [0.2, 0.32], rival: 1 },
  { tag: 'da matti', risk: [0.42, 0.58], rival: 1.07 },
];
function makeOffers() {
  const tracks = [...G.city.tracks];
  return KINDS.map(({ tag, risk: [lo, hi], rival }) => {
    const track = tracks.splice(Math.floor(Math.random() * tracks.length), 1)[0], risk = lo + Math.random() * (hi - lo);
    const first = Math.round((PRIZE * (1 + 0.06 * fame()) * (0.5 + 3 * risk) * rival * rival) / 10) * 10;
    return { tag, track, risk, rival, prize: [first, Math.round((first * SECOND) / 10) * 10] };
  });
}
// Perché non si può correre stanotte, oppure ''. p: chi vorrebbe guidare.
export function whyNoRace(p) {
  if (!S.boss.hostage && !mainReady()) return `Per correre manca: ${needs().join(', ')}.`;
  return whyNoDrive(p);
}
// Si guida a turno: nessuno riparte finché non hanno guidato gli altri che possono farlo. Vale per le gare e per il giro libero.
// Chi non ha comandi o ha le stampelle si salta.
const able = (p) => !needsPad(p) && !hurt(p);
const waitingTurn = () => G.players.filter((p) => able(p) && !S.drove.includes(p.index));
// A chi tocca, per nome; '' se si gioca da soli o se può guidare chiunque.
export function turnText() {
  const next = waitingTurn(), all = G.players.filter(able);
  return all.length > 1 && next.length && next.length < all.length ? `tocca a ${next.map((p) => p.name).join(' o ')}` : '';
}
const notYourTurn = (p) => S.drove.includes(p.index) && waitingTurn().some((q) => q !== p);
function takeTurn(p) {
  if (S.drove.includes(p.index)) S.drove = [];   // comincia un giro nuovo
  S.drove.push(p.index);
}
// Voce di menu per chi è di turno e non vuole guidare.
export function passItem(p) {
  if (S.race || !able(p) || notYourTurn(p) || G.players.filter(able).length < 2) return null;
  return { key: 'passa', label: 'Passa il turno', sub: 'Stavolta guida qualcun altro: per te è come aver già guidato.', action: () => { takeTurn(p); toast(`${p.name} passa il turno${turnText() ? `: ${turnText()}` : ''}.`); } };
}
export function whyNoDrive(p) {
  if (S.race) return `${S.race.driver.name} è già fuori con l’auto.`;
  if (needsPad(p)) return 'Serve un pad per guidare.';
  if (hurt(p)) return 'Con le stampelle non si guida.';
  if (notYourTurn(p)) return `Si guida a turno: ${turnText()}.`;
  if (S.boss.hostage) return '';
  if (S.trouble.flat) return 'L’auto ha le gomme a terra.';
  return S.main.motore > 0 ? '' : 'All’auto manca il motore.';
}
// Accettata dal tablet: si parte dal garage e la gara comincia allo striscione.
export function acceptOffer(p, o) {
  if (whyNoRace(p) || !S.offers.includes(o)) return;
  S.offers = [];
  drive(p, o);
}
export function drive(p, offer = null) {
  takeTurn(p);
  cancelCarry(p);
  p.menu = null;
  p.asleep = false;
  S.covered = false;
  refreshMain();
  enterCity(p);
  const R = S.race;
  if (offer) {
    R.offer = offer;
    R.track = offer.track;
    R.signs = dressTrack(offer.track);
    toast(`${p.name} esce per la gara «${offer.track.name}»: lo striscione a scacchi è la partenza.`, null, 8);
  } else toast(`${p.name} esce con l’auto. Il cerchio giallo riporta in garage.`, null, 6);
  if (p.usingPad) toast(PAD_RACE, p, 10);
}

// L'auto esce dal garage: si gira liberamente finché non si comincia la gara o si rientra.
function enterCity(driver) {
  const { home } = G.city;
  const R = {
    driver, state: 'roam', t: 0, at: null, offer: null, track: null, signs: null,
    car: { x: home.x, z: home.z, h: home.h, v: 0, gear: 'N', rpm: 0.1 },
    rival: null, rivalMesh: null, police: null, oils: [], trickCD: 0, smokeT: 0, noPadT: 0, lap: 0,
  };
  S.race = R;
  G.scene.add(G.mainCar);
  G.mainCar.visible = true;
  placeCar(R);
  driver.driving = true;
  driver.mesh.visible = false;
  // Fanta sta accanto a chi guida, con la testa fuori dal tettuccio.
  G.mainCar.userData.hull.add(G.cat);
  G.cat.position.set(0.36, 1.06, 0.5);
  G.cat.rotation.set(0, 0, 0);
  Object.assign(G.cat.userData, { sit: true, still: true });
  M.setDriver(G.mainCar, { shirt: driver.shirt, hair: driver.hair });
  G.mainCar.userData.setNight(true, true);
  M.parkCar(G.mainCar);
  fanta('*miao* Andiamo!');
}
function placeCar({ car }) {
  G.mainCar.position.set(car.x, 0, car.z);
  G.mainCar.rotation.y = car.h;
}

// L'auto torna in garage, sotto il telo; chi guidava scende lì davanti e la sera continua.
function backHome() {
  const R = S.race;
  if (!R) return;
  if (R.rivalMesh) G.scene.remove(R.rivalMesh);
  if (R.signs) R.signs.removeFromParent();
  G.city.gate.visible = false;
  removePolice(R);
  for (const o of R.oils) G.scene.remove(o.mesh);
  G.scene.remove(G.mainCar);
  G.garage.add(G.mainCar);
  G.mainCar.position.set(LAYOUT.mainBay.x, 0, LAYOUT.mainBay.z);
  G.mainCar.rotation.set(0, 0, 0);
  M.setDriver(G.mainCar, null);
  G.mainCar.userData.setNight(false);
  M.parkCar(G.mainCar);
  S.covered = true;
  refreshMain();
  refreshBoss();
  // Fanta torna a girare per l'edificio, partendo dalla ciotola.
  G.garage.add(G.cat);
  G.cat.position.set(LAYOUT.bowl.x, 0, LAYOUT.bowl.z - 0.9);
  G.cat.rotation.set(0, 0, 0);
  G.cat.userData.still = false;
  resetFanta();
  R.driver.driving = false;
  R.driver.mesh.visible = true;
  R.driver.mesh.position.set(LAYOUT.mainBay.x, 0, 5);
  R.driver.heading = 0;
  S.race = null;
}

const needs = () => ['motore', 'freni', 'sospensioni', 'marmitta'].filter((t) => !S.main[t]).map((t) => PARTS[t].name.toLowerCase());

function steer(R, dt) {
  const d = R.driver, car = R.car;
  driveCar(car, { up: isDownFor(d, 'up'), down: isDownFor(d, 'down'), left: isDownFor(d, 'left'), right: isDownFor(d, 'right') }, dt, offRoad(car.x, car.z) > 1.8, carPerf());
  car.bump = Math.max(0, (car.bump || 0) - dt);
  if (hitCity(car) > 0.15 && !car.bump) { pushSound(); car.bump = 0.4; }
  placeCar(R);
}

function roamStep(R, dt) {
  const d = R.driver, car = R.car, { home } = G.city, start = R.track && R.track.samples[0];
  steer(R, dt);
  R.at = start && Math.hypot(car.x - start.x, car.z - start.z) < 10 ? 'start' : Math.hypot(car.x - home.x, car.z - home.z) < 4.5 ? 'home' : null;
  if (wasPressedFor(d, 'horn')) honk(S.main.clacson);
  if (!wasPressedFor(d, 'interact')) return;
  if (R.at === 'start') startRace(R);
  else if (R.at === 'home') { toast('Auto in garage.'); backHome(); }
}
// Riga in alto per chi guida, mentre gira.
export function roamText(R, key) {
  if (R.at === 'start') return `[${key}] comincia la gara: ${R.track.laps} giri, primo ${R.offer.boss ? 'posto obbligatorio' : `${R.offer.prize[0]} €`}`;
  if (R.at === 'home') return `[${key}] riporta l’auto in garage`;
  return R.track ? 'Raggiungi lo striscione: sulla mappa è la bandiera' : 'Giro libero · sulla mappa la casa è il garage';
}

// Ogni rivale ha la sua auto, agghindata a caso; più si vince e più è appariscente.
function rivalCar() {
  const car = M.makeCar(pick([0x2ecc71, 0x8e5bd6, 0x1fb5c9, 0xf1c40f, 0xe8447a]), { who: { shirt: pick([0x23262d, 0x8a2a6b, 0x1f6f8b]), hair: 0x15110f, hat: pick([0, 0xf5f5f5, 0xd62828]) } }), look = {};
  for (const sec of SECTIONS) if (sec !== 'colore' && Math.random() < 0.25 + 0.06 * fame()) look[sec] = pick(STYLES[sec].options).id;
  const q = Math.min(3, 1 + Math.floor(fame() / 3));
  car.userData.setParts({ motore: q, freni: 1, sospensioni: 1, marmitta: 1, cerchi: q, turbo: q > 2 ? 1 : 0, clacson: 0 });
  car.userData.setStyle(look);
  car.userData.setNight(true);
  return car;
}

// Dallo striscione, contro il rivale.
function startRace(R) {
  const T = R.track, start = T.samples[0];
  Object.assign(R, {
    state: 'run', t: 0,
    car: { x: start.x, z: start.z, h: T.heads[0], v: 0, gear: 'N', rpm: 0.1 },
    idx: 0, prevIdx: 0, lap: 0,
    rival: { idx: 24 / T.ds, lap: 0, v: 0, speed: rivalSpeed() * R.offer.rival * T.pace, scareT: 0, done: false },
    rivalMesh: rivalCar(),
    boss: !!R.offer.boss,
    policeRoll: Math.random() < R.offer.risk,
    policeSpawned: false,
    corners: T.corners.map((c) => ({ i: c.i, dir: c.dir, done: false })),
    horns: HORN_SHOTS,
    resultT: 0,
  });
  G.scene.add(R.rivalMesh);
  placeCar(R);
  fanta('*miao!* Via!');
}

export function raceStep(R, dt) {
  const d = R.driver;
  const car = R.car;
  steer(R, dt);
  const near = nearest(car.x, car.z, R.track.samples);
  R.prevIdx = R.idx;
  R.idx = near.i;
  if (R.prevIdx > N * 0.75 && R.idx < N * 0.25) R.lap++;
  else if (R.prevIdx < N * 0.25 && R.idx > N * 0.75) R.lap = Math.max(0, R.lap - 1);

  if (wasPressedFor(d, 'horn')) horn(R);
  if (wasPressedFor(d, 'trick')) trick(R);

  // Rivale: stesso tracciato, velocità propria.
  const r = R.rival;
  const scared = r.scareT > 0;
  if (scared) r.scareT -= dt;
  r.v = Math.min(r.speed, r.v + RIVAL.accel * dt);
  r.idx += (r.v * (scared ? SCARED : 1) * dt) / R.track.ds;
  if (r.idx >= N) {
    r.idx -= N;
    r.lap++;
    if (r.lap >= R.track.laps) r.done = true;
  }
  onTrack(R.track, R.rivalMesh, r.idx);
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

  if (R.state === 'run' && R.lap >= R.track.laps) finishRace(R);
}

// Mette un'auto sul tracciato, tra un campione e l'altro: così avanza liscia anche da vicino.
function onTrack({ samples, heads }, obj, idx) {
  const a = Math.floor(idx) % N, b = (a + 1) % N, k = idx - Math.floor(idx);
  const turn = heads[b] - heads[a];
  obj.position.lerpVectors(samples[a], samples[b], k);
  obj.rotation.y = heads[a] + Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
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
  const ahead = shortestDiff(R.idx, R.rival.idx) * R.track.ds;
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
  const obj = M.makePoliceCar();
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
  const step = Math.sign(diff) * Math.min(Math.abs(diff), (sp * dt) / R.track.ds);
  P.idx = wrapN(P.idx + step);
  onTrack(R.track, P.obj, P.idx);

  P.flash += dt;
  const on = Math.floor(P.flash * 6) % 2 === 1;
  P.obj.userData.bar[0].material.emissiveIntensity = on ? 1.2 : 0.1;
  P.obj.userData.bar[1].material.emissiveIntensity = on ? 0.1 : 1.2;

  const gap = Math.abs(diff) * R.track.ds;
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
  suspect(5, 'auto fermata dalla polizia');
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
    R.outcome = R.rival.done ? 'Secondo. Il boss si tiene l’auto.' : 'Primo! Il boss è di parola: l’auto torna in garage.';
    toast(R.outcome);
    fanta(R.rival.done ? '*miao* (mi dispiace)' : '*miao* (vittoria!)');
    if (!R.rival.done) addWin();
    return;
  }
  const reward = R.offer.prize[R.rival.done ? 1 : 0];
  S.dirty += reward;
  R.outcome = R.rival.done ? `Arrivato secondo: +${reward} € sporchi` : `Primo al traguardo: +${reward} € sporchi`;   // chi guida lo legge in alto
  toast(R.outcome);
  fanta(R.rival.done ? '*miao* (secondi, ma pagati)' : '*miao* (vittoria!)');
  if (!R.rival.done) addWin();
}

export function updateNight(dt) {
  const R = S.race;
  S.nightT += dt;
  // Il telefono squilla dopo la chiusura: il cugino, oppure il boss se ha lui l'auto.
  if (!S.phoned && S.nightT > PHONE_AT && has('garage') && (S.boss.hostage || S.suspicion <= COUSIN_LIMIT)) {
    S.phoned = true;
    S.offers = S.boss.hostage ? [{ boss: true, tag: 'per il boss', track: G.city.tracks[0], risk: 0, rival: 1, prize: [0, 0] }] : makeOffers();
    phoneSound();
    toast(S.boss.hostage ? 'Squilla il telefono: il boss. «Una gara. Arrivate primi e vi ridò l’auto.» Si accetta dal tablet, pagina Cugino.' : 'Squilla il telefono: il cugino ha tre gare per stanotte. Le trovate sul tablet, pagina Cugino.', null, 9);
  }
  if (!R) {
    if (S.nightT > NIGHT || allAsleep()) endNight();
    return;
  }
  if (S.nightT > NIGHT && R.state === 'roam') { toast('Sono le due: si rientra.'); backHome(); return; }
  // Pad del pilota scollegato: la gara aspetta, e dopo 30 secondi si annulla senza perdite.
  if (['run', 'roam'].includes(R.state) && needsPad(R.driver)) {
    R.noPadT += dt;
    if (R.noPadT > NO_PAD_WAIT) {
      toast('Si rientra: il pilota è senza pad.');
      backHome();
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
  if (R.state === 'roam') roamStep(R, dt);
  else if (R.state === 'run') raceStep(R, dt);
  else if (R.state === 'result') {
    R.resultT += dt;
    // Traguardo passato: l'auto rallenta da sola.
    driveCar(R.car, { up: 0, down: R.car.v > 1 ? 0.35 : 0, left: 0, right: 0 }, dt, false, carPerf());
    hitCity(R.car);
    placeCar(R);
    if (R.resultT > 5) return backHome();
  }
  // Ruote, sterzo e molleggio di tutte le auto in strada.
  for (const car of [G.mainCar, R.rivalMesh, R.police && R.police.obj]) if (car) M.rollCar(car, dt);
  M.animate(G.cat, dt);
}

export function endNight() {
  // Chi è a letto si riposa; chi crolla dal sonno alle due, domani va più piano.
  S.rested = allAsleep() ? HOMES[S.home.tier].walk : -0.1;
  if (S.rested < 0) toast('Siete crollati dal sonno: oggi si cammina più piano.');
  backHome();
  for (const p of G.players) {
    stopMount(p);
    p.menu = p.game = null;
    p.asleep = false;
    const s = playerStart(p.index);
    p.mesh.position.set(s.x, 0, s.z);
    p.heading = s.h;
  }
  // Il cortile si svuota e quello che era in viaggio arriva durante la notte, in pacchi.
  for (const p of G.players) cancelCarry(p);
  sendStaffHome();
  clearNPCs(keepOvernight());
  resetCousin();
  S.van = null;
  deliver();
  S.phase = 'day';
  S.shift = 'morning';
  S.t = S.breakT = S.wrapT = 0;
  S.phoned = false;
  S.offers = [];
  S.gains = [...S.gains, Math.round(S.today.gain)].slice(-14);
  // Una giornata tranquilla fa dimenticare qualcosa.
  if (S.suspicion > 0 && S.today.heat < QUIET_DAY) suspect(-NIGHT_RELIEF, 'giornata tranquilla');
  S.day++;
  S.today = newToday();
  const pay = payStaff();
  newMarketDay();
  S.loyal *= 0.8;   // le antipatie passano
  // Passo del boss: si salva dopo, così ricaricare la pagina non lo evita. A partita persa non si salva.
  if (newDayBoss()) return;
  const saved = saveGame();
  toast(`Giorno ${S.day}, ore 8:30. Preparatevi con calma, poi accendete l’insegna per aprire. ${saved ? 'Partita salvata.' : 'Salvataggio non riuscito: il browser lo blocca.'}`);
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
  // Tutte le strade; il tracciato della gara è più spesso e più chiaro.
  for (const st of [...G.city.streets].reverse()) {
    const main = st.pts === G.city.samples;
    c.strokeStyle = main ? '#e8e2d0' : '#8f8a7c';
    c.lineWidth = main ? 5 : 3;
    c.beginPath();
    st.pts.forEach((s, i) => (i ? c.lineTo(tx(s.x), ty(s.z)) : c.moveTo(tx(s.x), ty(s.z))));
    if (st.closed) c.closePath();
    c.stroke();
  }
  // Bandiera della partenza e casa.
  const s0 = (R.track || G.city).samples[0], h0 = G.city.home, fx = tx(s0.x), fy = ty(s0.z), hx = tx(h0.x), hy = ty(h0.z);
  for (let i = 0; i < 4; i++) { c.fillStyle = i % 3 ? '#1b1420' : '#ffffff'; c.fillRect(fx - 6 + (i % 2) * 6, fy - 6 + Math.floor(i / 2) * 6, 6, 6); }
  c.strokeStyle = '#d62828'; c.lineWidth = 1.5; c.strokeRect(fx - 6, fy - 6, 12, 12);
  c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(hx, hy - 8); c.lineTo(hx + 7, hy - 1); c.lineTo(hx + 5, hy - 1); c.lineTo(hx + 5, hy + 6); c.lineTo(hx - 5, hy + 6); c.lineTo(hx - 5, hy - 1); c.lineTo(hx - 7, hy - 1); c.fill();
  dot(R.car.x, R.car.z, '#38e07b', 6);
  if (R.rival) { const s = R.track.samples[Math.floor(R.rival.idx) % N]; dot(s.x, s.z, '#ff5a5a', 5); }
  if (R.police) dot(R.police.obj.position.x, R.police.obj.position.z, '#4da3ff', 5);
}
