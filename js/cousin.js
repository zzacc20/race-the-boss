// Il cugino: non sta in officina. Lo si chiama dal tablet, arriva dalla zona di scarico, aspetta in
// magazzino accanto alla botola e dopo un po' se ne va. Con il sospetto troppo alto non viene.
import * as M from './models.js';
import { LAYOUT } from './world.js';
import { S, G, toast, fanta } from './state.js';
import { has } from './progress.js';
import { addPerson, sendTo } from './traffic.js';

export const COUSIN_LIMIT = 70;   // sospetto (%) oltre il quale non si fa vedere
const DELAY = 5;                  // secondi prima che spunti
const STAY = 90;                  // quanto resta ad aspettare

export const cousinHere = () => !!S.cousin && S.cousin.stage === 'here';
export const cousinNear = (p) => cousinHere() && Math.hypot(p.mesh.position.x - LAYOUT.cousin.x, p.mesh.position.z - LAYOUT.cousin.z) < 3.6;

// Perché non viene, oppure ''.
export function whyNoCousin() {
  if (!has('garage')) return '«Cugì, e dove lo monti? Prima trovati un garage.» Si fa vivo quando l’avrete costruito.';
  if (S.inspection) return 'Ha spento il telefono: torna dopo il controllo.';
  if (S.suspicion > COUSIN_LIMIT) return `«Cugì, scotta troppo.» Con il sospetto sopra il ${COUSIN_LIMIT}% non viene.`;
  return '';
}

export function callCousin() {
  const why = whyNoCousin();
  if (why) return toast(why);
  if (S.cousin) return;
  S.cousin = { stage: 'called', t: DELAY, npc: null };
  toast('«Cugì, arrivo. Vediamoci in magazzino.»');
}

export function sendCousinAway(text) {
  const C = S.cousin;
  if (!C) return;
  S.cousin = null;
  if (text) toast(text);
  if (C.npc) sendTo(C.npc, [LAYOUT.cousinFrom], () => true);
}

export function updateCousin(dt) {
  const C = S.cousin;
  if (!C) return;
  if (S.suspicion > COUSIN_LIMIT) return sendCousinAway('Il cugino sente puzza di guai e se ne va.');
  C.t -= dt;
  if (C.stage === 'called' && C.t <= 0) {
    C.npc = addPerson(M.makeCousin(), LAYOUT.cousinFrom.x, LAYOUT.cousinFrom.z, { speed: 4.2 });
    C.stage = 'walk';
    sendTo(C.npc, [LAYOUT.cousin], () => {
      C.npc.obj.rotation.y = Math.PI / 2;
      C.stage = 'here';
      C.t = STAY;
      toast('Il cugino è in magazzino, accanto alla botola.');
      fanta('*miao?* (chi è questo?)');
    });
  } else if (C.stage === 'here' && C.t <= 0) sendCousinAway('Il cugino si è stancato di aspettare. Richiamatelo dal tablet.');
}

// Notte finita: se ne va con tutti gli altri.
export const resetCousin = () => { S.cousin = null; };
