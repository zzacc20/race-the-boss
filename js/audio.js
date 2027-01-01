// Suoni sintetizzati con WebAudio: miao di Fanta, clacson, sirena.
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

export function honk(strong = false) {
  if (!ac) return;
  const t = ac.currentTime;
  const freqs = strong ? [330, 415, 494] : [392, 494];
  for (const f of freqs) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'square';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    o.connect(g);
    g.connect(ac.destination);
    o.start(t);
    o.stop(t + 0.42);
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
