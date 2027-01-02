// Suoni sintetizzati con WebAudio: miao di Fanta, clacson, sirena e lavoro in officina.
let ac = null;

export function ensureAudio() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      ac = null;
    }
  }
  if (ac && ac.state === 'suspended') ac.resume();
}

export function miao() {
  if (!ac) return;
  const t = ac.currentTime;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(620, t);
  o.frequency.linearRampToValueAtTime(980, t + 0.22);
  o.frequency.linearRampToValueAtTime(640, t + 0.55);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.25, t + 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
  o.connect(g);
  g.connect(ac.destination);
  o.start(t);
  o.stop(t + 0.65);
}

// Clacson: 0 di serie, da 1 a 3 quelli del cugino, sempre più bassi e più lunghi.
const HORNS = [[392, 494], [330, 415, 494], [185, 233, 277], [87, 110, 131, 175]];
export function honk(tier = 0) {
  if (!ac) return;
  const t = ac.currentTime;
  const len = 0.4 + 0.3 * tier;
  for (const f of HORNS[tier]) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'square';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(ac.destination);
    o.start(t);
    o.stop(t + len + 0.02);
  }
}

export function siren() {
  if (!ac) return;
  const t = ac.currentTime;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sawtooth';
  for (let i = 0; i < 6; i++) {
    o.frequency.setValueAtTime(i % 2 ? 900 : 600, t + i * 0.35);
  }
  g.gain.setValueAtTime(0.05, t);
  g.gain.linearRampToValueAtTime(0.0001, t + 2.1);
  o.connect(g);
  g.connect(ac.destination);
  o.start(t);
  o.stop(t + 2.2);
}

// Interruttore dell'insegna: scatto e ronzio dei tubi che si accendono.
export function neonSwitch(on) {
  if (!ac) return;
  const t = ac.currentTime;
  const note = (type, freq, vol, start, len) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t + start);
    g.gain.exponentialRampToValueAtTime(0.0001, t + start + len);
    o.connect(g);
    g.connect(ac.destination);
    o.start(t + start);
    o.stop(t + start + len);
  };
  note('square', on ? 1400 : 700, 0.08, 0, 0.05);
  if (on) for (const s of [0.1, 0.3, 0.42, 0.7]) note('sawtooth', 100, 0.05, s, s === 0.7 ? 0.9 : 0.09);
}

// ---------- lavoro: un suono diverso per ogni momento ----------
// Nota breve: tipo d'onda, frequenza (eventuale arrivo), volume, inizio e durata.
function note(type, freq, vol, start, len, to = 0) {
  const t = ac.currentTime + start, o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g);
  g.connect(ac.destination);
  o.start(t);
  o.stop(t + len + 0.02);
}
// Rumore filtrato: aria compressa, pennello, cassetto.
function hiss(vol, start, len, freq) {
  const t = ac.currentTime + start, n = Math.floor(ac.sampleRate * len);
  const buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = buf;
  f.type = 'bandpass';
  f.frequency.value = freq;
  g.gain.value = vol;
  src.connect(f);
  f.connect(g);
  g.connect(ac.destination);
  src.start(t);
}
const play = (fn) => (...a) => { if (ac) fn(...a); };

// Arriva un'auto: motore che rallenta e due colpetti di clacson.
export const carSound = play(() => {
  note('sawtooth', 130, 0.05, 0, 0.9, 55);
  note('square', 440, 0.035, 0.75, 0.1);
  note('square', 440, 0.035, 0.92, 0.14);
});
// Serve un pezzo che non c'è: campanello a due note che scende.
export const needSound = play(() => {
  note('sine', 988, 0.13, 0, 0.4);
  note('sine', 659, 0.13, 0.2, 0.6);
});
// Montaggio: raffica di avvitatore ad aria. Si richiama finché dura il lavoro.
export const wrenchSound = play(() => {
  for (let i = 0; i < 9; i++) note('square', 95 + (i % 2) * 40, 0.05, i * 0.035, 0.03);
  hiss(0.1, 0, 0.33, 2600);
});
// Pezzo montato: tre note che salgono.
export const doneSound = play(() => [523, 659, 1047].forEach((f, i) => note('triangle', f, 0.16, i * 0.11, i === 2 ? 0.5 : 0.16)));
// Acquisto dal tablet: cassetto e moneta.
export const buySound = play(() => {
  hiss(0.14, 0, 0.09, 1200);
  note('sine', 1568, 0.1, 0.08, 0.12);
  note('sine', 2093, 0.1, 0.16, 0.45);
});
// Scontrino battuto in negozio: bip del lettore.
export const tillSound = play(() => { note('square', 1760, 0.03, 0, 0.07); });
// Pacco raccolto o appoggiato.
export const boxSound = play(() => { note('sine', 120, 0.22, 0, 0.14, 60); hiss(0.07, 0, 0.1, 500); });
export const brushSound = play(() => hiss(0.06, 0, 0.3, 1800));
// Tasto sbagliato durante il montaggio: la chiave che scivola.
export const wrongSound = play(() => { note('sawtooth', 210, 0.07, 0, 0.18, 90); hiss(0.08, 0, 0.08, 3500); });
// Sberla e spinta.
export const slapSound = play(() => { hiss(0.5, 0, 0.07, 1900); note('triangle', 320, 0.16, 0, 0.09, 140); });
export const pushSound = play(() => { note('sine', 150, 0.2, 0, 0.16, 70); hiss(0.06, 0, 0.14, 700); });
// Foglio di giornale.
export const phoneSound = play(() => { for (let i = 0; i < 2; i++) for (let k = 0; k < 6; k++) note('square', k % 2 ? 1180 : 940, 0.05, i * 0.9 + k * 0.07, 0.07); });
export const paperSound = play(() => { hiss(0.09, 0, 0.12, 4200); hiss(0.07, 0.1, 0.16, 3000); });
