// Il mercato: prezzi che cambiano ogni giorno, giornale con le previsioni, soffiate del boss
// e prezzi di vendita scelti dai giocatori. Chi compra prima di un rincaro e vende dopo ci guadagna.
import { S, PARTS, SHOP_ITEMS, PART_TYPES, SHOP_TYPES, pick, clamp } from './state.js';
import { openParts, openProducts } from './progress.js';

// Merci che si muovono insieme. up e down: titoli del giornale quando il prezzo salirà o scenderà.
const GROUPS = {
  motore: { name: 'pezzi del motore', ids: ['motore', 'iniettori', 'turbina', 'candele', 'olio'],
    up: ['Fonderia ferma per la partita: motori e iniettori più rari', 'I meccanici del Vomero fanno scorta di motori'], down: ['Trovato un capannone pieno di motori: «Erano di mio zio»', 'Troppi motori in giro, i grossisti piangono'] },
  freni: { name: 'freni', ids: ['freni', 'liquidoFreni', 'pastiglie', 'dischi'],
    up: ['Nuovi dossi in tutta la città: freni a ruba', 'La discesa di via Tasso consuma una pastiglia al giorno'], down: ['Sciopero degli automobilisti: nessuno frena, nessuno compra', 'Fabbrica di dischi svuota il magazzino'] },
  gomme: { name: 'gomme e cerchi', ids: ['pneumatici', 'invernali', 'cerchi'],
    up: ['Buche: il Comune conferma che restano. Gommisti in festa', 'In arrivo pioggia e chiodi: gomme più care'], down: ['Nave carica di pneumatici attracca per sbaglio', 'Asfaltata una strada intera: crollano le gomme'] },
  elettrico: { name: 'parte elettrica', ids: ['alternatore', 'batteria', 'lampadine', 'alternatoreScatola', 'motorino'],
    up: ['Prima ondata di freddo: batterie introvabili', 'Rame alle stelle, alternatori pure'], down: ['Una signora vende trecento batterie «quasi nuove»', 'Lampadine in saldo: il fornitore ha visto la luce'] },
  sospensioni: { name: 'sospensioni e sterzo', ids: ['sospensioni', 'braccetti', 'sterzo', 'ammortizzatori'],
    up: ['I sampietrini vincono ancora: ammortizzatori a ruba', 'Molle bloccate in dogana, rimbalzano indietro'], down: ['Il fornitore di molle fa un salto nei prezzi, verso il basso', 'Eccesso di ammortizzatori: mercato molle'] },
  scarico: { name: 'scarichi', ids: ['marmitta', 'terminale'],
    up: ['Furti di catalizzatori: prezzi in salita', 'Controlli sul rumore: tutti cambiano marmitta'], down: ['Marmitte a metà prezzo: «Fanno solo un po’ di fumo»', 'Il silenzio non va più di moda'] },
  raffreddamento: { name: 'raffreddamento', ids: ['radiatore', 'pompa', 'refrigerante'],
    up: ['Caldo record: i radiatori bollono, i prezzi pure', 'Traffico fermo sulla tangenziale: pompe dell’acqua esaurite'], down: ['Settimana fresca: nessuno compra radiatori', 'Liquido refrigerante in offerta, sa di menta'] },
  trasmissione: { name: 'cambio e frizione', ids: ['frizione', 'cambio', 'semiassi', 'kitFrizione'],
    up: ['Corso di partenze in salita: frizioni bruciate', 'Scuola guida raddoppia gli iscritti, cambi in crisi'], down: ['Cambi automatici ovunque: le frizioni restano in negozio', 'Un grossista litiga con il socio e svende i semiassi'] },
  filtri: { name: 'filtri', ids: ['filtroOlio', 'filtroAria', 'filtroAbitacolo', 'filtroCarburante', 'cinghia'],
    up: ['Polvere dal deserto: filtri finiti in due giorni', 'Il Vesuvio starnutisce, filtri dell’aria a ruba'], down: ['Aria pulita per una settimana: filtri in saldo', 'Errore di stampa: un grossista vende i filtri al chilo'] },
  cura: { name: 'cura dell’auto', ids: ['deo', 'lavavetri', 'portachiavi', 'tergicristalli'],
    up: ['Matrimonio dell’anno: tutti vogliono l’auto profumata', 'Turisti in arrivo: portachiavi a peso d’oro'], down: ['Piove da giorni: l’auto si lava da sola', 'Troppi portachiavi, poche chiavi'] },
};
const groupOf = (id) => Object.keys(GROUPS).find((g) => GROUPS[g].ids.includes(id));

// Soffiate del boss: sempre vere, più forti e più lunghe, su più merci insieme. Il giornale non le scrive mai.
const TIPS = [
  { groups: ['gomme', 'freni'], f: 1.9, text: 'Il mio amico al porto «perde» quattro container di gomme e freni.' },
  { groups: ['elettrico', 'motore'], f: 1.85, text: 'La banda del rame lavora tutta la settimana. Chi ha batterie e motori, li tenga.' },
  { groups: ['scarico', 'raffreddamento'], f: 2, text: 'Un’ispezione a sorpresa chiude il deposito dei radiatori e delle marmitte.' },
  { groups: ['trasmissione', 'sospensioni'], f: 1.8, text: 'Il camion dei cambi farà una strada molto, molto più lunga.' },
  { groups: ['filtri', 'cura'], f: 2.1, text: 'Ho comprato io tutti i filtri e i deodoranti della provincia. Non chiedete.' },
  { groups: ['motore', 'trasmissione'], f: 0.5, text: 'Un concorrente «decide» di regalare motori e frizioni. È stato molto gentile.' },
  { groups: ['gomme', 'sospensioni'], f: 0.45, text: 'Si apre un magazzino sequestrato: gomme e molle a due soldi.' },
  { groups: ['elettrico', 'freni'], f: 0.5, text: 'Il cugino di mio cognato svuota la fabbrica. Batterie e freni quasi gratis.' },
  { groups: ['scarico', 'cura'], f: 0.45, text: 'Arriva una nave che non risulta da nessuna parte. Marmitte e portachiavi.' },
];

// ---------- prezzi ----------
const base = (id, tier) => (PARTS[id] || SHOP_ITEMS[id]).prices[tier - 1];
export function factor(id) {
  const m = S.market;
  if (!m) return 1;
  const g = groupOf(id);
  const now = m.events.filter((e) => e.groups.includes(g) && m.day >= e.from && m.day <= e.to).reduce((f, e) => f * e.f, m.drift[id] || 1);
  return clamp(now, 0.4, 2.4);
}
const isDeal = (id) => !!S.market && S.market.deal === id;
export const DEAL = 0.7;
// Prezzo d'acquisto di oggi, per un pezzo o un prodotto.
export const cost = (id, tier) => Math.max(1, Math.round(base(id, tier) * factor(id) * (isDeal(id) ? DEAL : 1)));
export const baseCost = base;
// Quanto è cambiato rispetto al solito, in percento.
export const change = (id) => Math.round((factor(id) * (isDeal(id) ? DEAL : 1) - 1) * 100);

// Cinque fasce di prezzo per chi vende. like: quanti comprano, su 1, quando il mercato è tranquillo.
export const LEVELS5 = [
  { name: 'Sconto', mult: 0.8, like: 1 }, { name: 'Buono', mult: 0.9, like: 0.98 }, { name: 'Giusto', mult: 1, like: 0.93 },
  { name: 'Caro', mult: 1.2, like: 0.56 }, { name: 'Esoso', mult: 1.45, like: 0.32 },
];
export const priceLevel = (id) => S.prices[id] ?? 2;
// Il prezzo di vendita segue il mercato: rincara anche la merce comprata prima. Mai sotto il prezzo base d'acquisto.
export const sellPrice = (id, tier, level = priceLevel(id)) => Math.max(base(id, tier) + 1, Math.round((base(id, tier) * factor(id) * 1.5 + 7) * LEVELS5[level].mult));
// Probabilità che un cliente compri: se la merce è rara accetta di più, se abbonda meno.
export function willBuy(id) {
  const f = factor(id);
  return clamp(LEVELS5[priceLevel(id)].like + (f > 1.2 ? 0.18 : f < 0.8 ? -0.12 : 0), 0.1, 1);
}
// Chi ha l'auto sul ponte paga anche il rincaro del pezzo.
export const jobExtra = (type, tier) => cost(type, tier) - base(type, tier);

// ---------- giornale ----------
const WHEN = ['domani', 'tra due giorni', 'tra tre giorni'];
const busy = (g) => S.market.events.some((e) => e.groups.includes(g) && e.to >= S.market.day);

function writePaper() {
  const m = S.market;
  const live = [...new Set([...openParts(), ...openProducts()].map(groupOf))].filter((g) => !busy(g));
  m.paper = [];
  for (let i = 0; i < 2 && live.length; i++) {
    const g = live.splice(Math.floor(Math.random() * live.length), 1)[0], up = Math.random() < 0.55, wait = 1 + Math.floor(Math.random() * 3);
    m.paper.push({ groups: [g], up, title: pick(up ? GROUPS[g].up : GROUPS[g].down), when: m.day + wait });
    // Tre notizie su quattro si avverano.
    if (Math.random() < 0.75) {
      m.events.push({ groups: [g], f: up ? 1.2 + Math.random() * 0.25 : 0.65 + Math.random() * 0.15, from: m.day + wait, to: m.day + wait + 1 + Math.floor(Math.random() * 3) });
    }
  }
}

// Ogni mattina. Serve anche ad avviare il mercato in una partita nuova o di prima del mercato.
export function newMarketDay() {
  if (!S.market) S.market = { day: S.day, drift: {}, events: [], paper: [], tips: [], deal: null };
  const m = S.market;
  m.day = S.day;
  m.events = m.events.filter((e) => e.to >= m.day);
  m.tips = m.tips.filter((t) => t.to >= m.day);
  for (const id of [...PART_TYPES, ...SHOP_TYPES]) m.drift[id] = clamp((m.drift[id] || 1) * (1 + (Math.random() - 0.5) * 0.08) * 0.9 + 0.1, 0.88, 1.12);
  m.deal = pick([...openParts(), ...openProducts()]);
  writePaper();
}

export const names = (groups) => groups.map((g) => GROUPS[g].name).join(' e ');
export const whenText = (day) => (day <= S.day ? 'da oggi' : WHEN[day - S.day - 1] || `dal giorno ${day}`);
// Gruppi che oggi costano più o meno del solito.
export function movers() {
  return Object.entries(GROUPS).map(([g, d]) => {
    const e = S.market.events.filter((x) => x.groups.includes(g) && S.day >= x.from && S.day <= x.to);
    return e.length ? { name: d.name, pct: Math.round((e.reduce((f, x) => f * x.f, 1) - 1) * 100), to: Math.max(...e.map((x) => x.to)) } : null;
  }).filter(Boolean);
}
// Voce di corridoio detta da un cliente, su qualcosa che succederà davvero.
export function rumor() {
  const e = S.market.events.filter((x) => x.from > S.day && !x.boss);
  if (!e.length) return '';
  const x = pick(e);
  return `${pick(['Mio cognato dice', 'Dal barbiere si dice', 'Ho sentito'])} che ${names(x.groups)} ${x.f > 1 ? 'aumentano' : 'caleranno'}…`;
}

// ---------- soffiate del boss ----------
// Due per visita. Succedono comunque: chi paga lo sa prima.
export function makeTips() {
  const list = [...TIPS].filter((t) => !S.market.events.some((e) => e.boss && e.text === t.text));
  return [0, 1].map(() => {
    const t = list.splice(Math.floor(Math.random() * list.length), 1)[0], from = S.day + 2 + Math.floor(Math.random() * 3);
    const e = { groups: t.groups, f: t.f, text: t.text, from, to: from + 4 + Math.floor(Math.random() * 3), boss: true };
    S.market.events.push(e);
    return { ...e, sold: false };
  });
}
export const learnTip = (t) => { S.market.tips.push({ groups: t.groups, f: t.f, text: t.text, from: t.from, to: t.to }); };
