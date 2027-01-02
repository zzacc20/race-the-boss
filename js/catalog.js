// Catalogo e progressione: pezzi, prodotti, qualità, livelli e ampliamenti. Solo dati, nessuna logica.
// Per aggiungere un pezzo o un prodotto basta una riga qui (vedi docs/DEVELOPMENT.md).

// Le tre qualità, uguali per pezzi e prodotti. Nelle chiavi del magazzino sono 1, 2 e 3 ('motore:2').
export const TIER = ['pezzotto', 'originale', 'da corsa'];
export const TIER_COLOR = [0x9aa0a6, 0x3498db, 0xffd23f];

// Pezzi che si montano sui ponti. level: livello dell'officina che li sblocca.
// fix: quanto spesso lo chiede un'auto normale, che vuole soprattutto riparazioni. prep: lo chiedono le auto da corsa dei clienti.
// wins: gare vinte per montarlo pezzotto sulla propria auto; originale una in più, da corsa due in più.
// race: cosa migliora sull'auto da corsa (gli effetti veri sono in carPerf, state.js).
export const PARTS = {
  motore: { name: 'Motore', level: 1, prices: [60, 140, 300], fix: 0.4, prep: true, wins: 0, race: 'più velocità' },
  freni: { name: 'Dischi e pinze dei freni', level: 1, prices: [30, 80, 160], fix: 5, prep: true, wins: 0, race: 'frena prima' },
  sospensioni: { name: 'Ammortizzatori e molle', level: 1, prices: [40, 90, 180], fix: 4, prep: true, wins: 0, race: 'sterza meglio' },
  marmitta: { name: 'Catalizzatore e scarico', level: 1, prices: [20, 50, 110], fix: 4, prep: true, wins: 0, race: 'serve per correre' },
  // Le chiedono solo nella loro stagione (season in clock.js). Sulla propria auto vanno quelle estive.
  invernali: { name: 'Pneumatici invernali', level: 2, prices: [50, 110, 220], fix: 5, customersOnly: true },
  pneumatici: { name: 'Pneumatici estivi', level: 2, prices: [50, 110, 220], fix: 5, prep: true, wins: 1, race: 'più presa, anche fuori strada' },
  cerchi: { name: 'Cerchi', level: 2, prices: [60, 130, 260], fix: 0.6, prep: true, wins: 1, race: 'più scatto, e cambia colore' },
  radiatore: { name: 'Radiatore', level: 3, prices: [55, 120, 240], fix: 3, wins: 2, race: 'più velocità' },
  alternatore: { name: 'Alternatore', level: 3, prices: [50, 115, 230], fix: 4, wins: 2, race: 'trucchi pronti prima' },
  pompa: { name: 'Pompa dell’acqua', level: 4, prices: [45, 100, 200], fix: 3, wins: 3, race: 'più velocità' },
  braccetti: { name: 'Braccetti delle sospensioni', level: 4, prices: [40, 95, 190], fix: 3, wins: 3, race: 'sterza meglio' },
  iniettori: { name: 'Iniettori', level: 5, prices: [70, 150, 300], fix: 2, prep: true, wins: 4, race: 'più scatto e velocità' },
  semiassi: { name: 'Semiassi', level: 5, prices: [65, 140, 280], fix: 2, wins: 5, race: 'più scatto' },
  frizione: { name: 'Frizione e volano', level: 6, prices: [80, 170, 340], fix: 3, prep: true, wins: 6, race: 'più scatto' },
  sterzo: { name: 'Scatola dello sterzo', level: 6, prices: [75, 165, 330], fix: 2, wins: 7, race: 'sterza meglio' },
  cambio: { name: 'Cambio', level: 7, prices: [110, 230, 450], fix: 1, prep: true, wins: 8, race: 'più scatto e velocità' },
  // Solo per i clienti: sull'auto da corsa la turbina è quella del cugino.
  turbina: { name: 'Turbina', level: 7, prices: [100, 220, 430], fix: 0.3, prep: true, customersOnly: true },
};
export const PART_TYPES = Object.keys(PARTS);

// Prodotti da scaffale: prezzi base d'acquisto per qualità. Prezzo di oggi e di vendita stanno in market.js.
// size: larghezza, altezza, profondità. round: 'y' barattolo o bottiglia, 'z' disco visto di fronte.
export const SHOP_ITEMS = {
  olio: { name: 'Olio motore', level: 1, prices: [5, 12, 25], color: 0x8a2a1c, size: [0.2, 0.34, 0.16] },
  lavavetri: { name: 'Liquido lavavetri', level: 1, prices: [3, 7, 14], color: 0x4db6e6, size: [0.24, 0.38, 0.18] },
  deo: { name: 'Deodorante per auto', level: 1, prices: [2, 5, 10], color: 0x2a9d8f, size: [0.14, 0.2, 0.14] },
  portachiavi: { name: 'Portachiavi Napoli', level: 1, prices: [3, 7, 14], color: 0x1e90d6, size: [0.2, 0.12, 0.05] },
  filtroOlio: { name: 'Filtro dell’olio', level: 2, prices: [6, 14, 28], color: 0xe67e22, size: [0.22, 0.26, 0.22], round: 'y' },
  filtroAria: { name: 'Filtro dell’aria', level: 2, prices: [7, 16, 32], color: 0xf5d76e, size: [0.5, 0.14, 0.34] },
  tergicristalli: { name: 'Spazzole tergicristallo', level: 2, prices: [8, 18, 36], color: 0x2b2d33, size: [0.66, 0.07, 0.1] },
  filtroAbitacolo: { name: 'Filtro abitacolo', level: 3, prices: [9, 20, 40], color: 0xecf0f1, size: [0.42, 0.3, 0.08] },
  refrigerante: { name: 'Liquido refrigerante', level: 3, prices: [9, 20, 42], color: 0xff6fa5, size: [0.24, 0.38, 0.18] },
  lampadine: { name: 'Lampadine dei fari', level: 3, prices: [10, 22, 45], color: 0xfff3b0, size: [0.3, 0.16, 0.16] },
  liquidoFreni: { name: 'Liquido dei freni', level: 4, prices: [10, 24, 48], color: 0xc0392b, size: [0.18, 0.3, 0.18], round: 'y' },
  filtroCarburante: { name: 'Filtro carburante', level: 4, prices: [12, 27, 55], color: 0x95a5a6, size: [0.16, 0.34, 0.16], round: 'y' },
  candele: { name: 'Candele', level: 4, prices: [14, 32, 65], color: 0xf7f7f7, size: [0.34, 0.12, 0.2] },
  pastiglie: { name: 'Pastiglie dei freni', level: 5, prices: [20, 45, 90], color: 0x7f5539, size: [0.4, 0.2, 0.2] },
  cinghia: { name: 'Cinghia dei servizi', level: 5, prices: [22, 50, 100], color: 0x1d1d1d, size: [0.42, 0.42, 0.08], round: 'z' },
  batteria: { name: 'Batteria', level: 5, prices: [35, 75, 140], color: 0x27348b, size: [0.46, 0.34, 0.28] },
  dischi: { name: 'Dischi dei freni', level: 6, prices: [30, 65, 130], color: 0xb8bcc2, size: [0.48, 0.48, 0.07], round: 'z' },
  terminale: { name: 'Terminale di scarico', level: 6, prices: [28, 62, 125], color: 0xd0d3d6, size: [0.24, 0.24, 0.5], round: 'z' },
  ammortizzatori: { name: 'Ammortizzatori', level: 6, prices: [38, 85, 165], color: 0xd62828, size: [0.18, 0.54, 0.18], round: 'y' },
  kitFrizione: { name: 'Kit frizione', level: 7, prices: [50, 110, 210], color: 0x6c5ce7, size: [0.46, 0.46, 0.16], round: 'z' },
  alternatoreScatola: { name: 'Alternatore in scatola', level: 7, prices: [48, 105, 200], color: 0x16a085, size: [0.4, 0.34, 0.34] },
  motorino: { name: 'Motorino di avviamento', level: 7, prices: [45, 100, 190], color: 0x566573, size: [0.28, 0.28, 0.44], round: 'z' },
};
export const SHOP_TYPES = Object.keys(SHOP_ITEMS);

// ---------- livelli ----------
export const XP_CAR = 5;    // punti per ogni auto consegnata...
export const XP_SALE = 1;   // ...e per ogni vendita in negozio
export const LEVELS = [
  { xp: 0, name: 'Bottega sotto casa' },
  { xp: 30, name: 'Bottega di quartiere' },
  { xp: 90, name: 'Negozio di fiducia' },
  { xp: 180, name: 'Negozio con la fila' },
  { xp: 320, name: 'Centro quasi autorizzato' },
  { xp: 520, name: 'Officina di grido' },
  { xp: 800, name: 'Orgoglio del quartiere' },
  { xp: 1150, name: 'Istituzione cittadina' },
];

// ---------- ampliamenti ----------
// Si parte dal solo negozio. Si comprano con soldi puliti, dal tablet o dal cartello del lotto.
// wins: gare vinte richieste. needs: ampliamento che deve esserci già.
// Le forme (muri, ponti, scaffali) sono in world.js, con lo stesso id.
export const UPGRADES = [
  { id: 'garage', name: 'Garage', text: 'con la vostra auto, sotto il telo: cominciano le gare di notte', level: 2, wins: 0, price: 1000 },
  { id: 'scaffali', name: 'Due scaffali', text: 'in negozio, accanto agli altri', level: 2, wins: 0, price: 500 },
  { id: 'officina', name: 'Officina', text: 'il primo ponte: si riparano le auto dei clienti, e il magazzino si allarga', level: 4, wins: 0, price: 3000, needs: 'garage' },
  { id: 'ripiani', name: 'Terzo ripiano', text: '9 posti per scaffale invece di 6', level: 4, wins: 0, price: 2500 },
  { id: 'ponte2', name: 'Secondo ponte', text: 'officina doppia, senza muri in mezzo', level: 5, wins: 2, price: 8000, needs: 'officina' },
  { id: 'sala', name: 'Sala grande', text: 'il negozio raddoppia, con due scaffali, e il magazzino si sposta dietro', level: 5, wins: 3, price: 10000, needs: 'officina' },
  { id: 'ponte3', name: 'Terzo ponte', text: 'accanto al secondo', level: 6, wins: 4, price: 16000, needs: 'ponte2' },
  { id: 'scaffali2', name: 'Altri due scaffali', text: 'nella sala grande', level: 7, wins: 5, price: 14000, needs: 'sala' },
  { id: 'insegna', name: 'Totem luminoso', text: 'sulla strada: i clienti arrivano più spesso', level: 8, wins: 7, price: 25000 },
];

// ---------- estetica delle auto (carrozzeria) ----------
// Sei sezioni, cinque scelte l'una. Sulla propria auto 'price' si paga una volta sola: poi la si rimonta gratis.
// work: materiali per un cliente. pay: quanto paga. zone: dove si lavora (mount.js). hex: tinta, per vernici, cerchi, neon e tetto.
// says: come lo chiede il cliente. Le forme sono in cars.js, con lo stesso id.
export const STYLES = {
  colore: { name: 'Vernice', zone: 'fiancata', work: 140, pay: 340, options: [
    { id: 'corallo', name: 'Corallo', hex: 0xff5a3c, price: 0, says: 'Corallo, come il ciondolo di mia nonna.' },
    { id: 'azzurro', name: 'Azzurro golfo', hex: 0x1e90d6, price: 1500, says: 'Azzurra come il golfo, ma quello della cartolina.' },
    { id: 'limone', name: 'Giallo limone', hex: 0xffd21f, price: 1500, says: 'Gialla limone: si deve vedere da Sorrento.' },
    { id: 'basilico', name: 'Verde basilico', hex: 0x1f9d4d, price: 1500, says: 'Verde basilico. Il resto della pizza ce lo metto io.' },
    { id: 'caffe', name: 'Nero caffè', hex: 0x2a2024, price: 2500, says: 'Nera come il caffè. Senza zucchero.' },
  ] },
  strisce: { name: 'Strisce', none: 'Nessuna', zone: 'fiancata', work: 60, pay: 220, options: [
    { id: 'doppia', name: 'Doppie da corsa', price: 1000, says: 'Due strisce belle dritte: sembra che va più forte.' },
    { id: 'fianco', name: 'Sul fianco', price: 1500, says: 'Una striscia sul fianco, che mi slancia.' },
    { id: 'scacchi', name: 'A scacchi', price: 2000, says: 'Gli scacchi, come quelli che vincono.' },
    { id: 'fiamme', name: 'Fiamme', price: 3000, says: 'Le fiamme! Deve pigliare fuoco da ferma.' },
  ] },
  alettone: { name: 'Alettone', none: 'Senza', zone: 'coda', work: 100, pay: 280, options: [
    { id: 'labbro', name: 'Discreto', price: 800, says: 'Un alettone piccolo: mia moglie non se ne deve accorgere.' },
    { id: 'classico', name: 'Classico', price: 1500, says: 'L’alettone normale, quello di una volta.' },
    { id: 'alto', name: 'Da gara', price: 3000, says: 'L’alettone alto, da gara. Vado solo a fare la spesa.' },
    { id: 'doppio', name: 'Esagerato', price: 6000, says: 'L’alettone più grosso che avete. Di più.' },
  ] },
  ruote: { name: 'Ruote', none: 'Di serie', zone: 'ruota', work: 80, pay: 250, options: [
    { id: 'bianca', name: 'Fascia bianca', hex: 0xdfe4ea, band: 0xf7f3e8, price: 1200, says: 'La fascia bianca sulle gomme, come al cinema.' },
    { id: 'rosse', name: 'Rosse', hex: 0xd62828, price: 1200, says: 'I cerchi rossi, portano bene.' },
    { id: 'oro', name: 'Oro', hex: 0xe0a51c, band: 0x3a2f12, price: 2500, says: 'I cerchi d’oro. Finti, ma d’oro.' },
    { id: 'fucsia', name: 'Fucsia', hex: 0xff3d9a, price: 1800, says: 'Cerchi fucsia. Sì, avete capito bene.' },
  ] },
  neon: { name: 'Neon sotto', none: 'Spento', zone: 'sotto', work: 80, pay: 250, options: [
    { id: 'celeste', name: 'Celeste', hex: 0x3fc8ff, price: 2000, says: 'Il neon celeste sotto: deve sembrare che galleggia.' },
    { id: 'viola', name: 'Viola', hex: 0xb04dff, price: 2000, says: 'Il neon viola, come la discoteca di Bacoli.' },
    { id: 'verde', name: 'Verde', hex: 0x48ff6a, price: 2000, says: 'Neon verde: così mi fanno passare al semaforo.' },
    { id: 'rosso', name: 'Rosso', hex: 0xff4a3c, price: 2500, says: 'Neon rosso. Romantico, ma veloce.' },
  ] },
  tetto: { name: 'Sul tetto', none: 'Niente', zone: 'tetto', work: 50, pay: 210, options: [
    { id: 'nero', name: 'Tetto nero', hex: 0x17191e, price: 900, says: 'Il tetto nero, che fa elegante.' },
    { id: 'portapacchi', name: 'Portapacchi', price: 700, says: 'Il portapacchi: andiamo da mia suocera, tre mesi.' },
    { id: 'pizza', name: 'Pizza', price: 3000, says: 'Una pizza sul tetto. Margherita, mi raccomando.' },
    { id: 'cornetto', name: 'Cornetto', price: 4000, says: 'Un cornetto sul tetto, grande. Ho certi vicini…' },
  ] },
};
export const SECTIONS = Object.keys(STYLES);
export const NO_STYLE = { colore: '', strisce: '', alettone: '', ruote: '', neon: '', tetto: '' };
export const styleOf = (sec, id) => STYLES[sec].options.find((o) => o.id === id) || null;
export const styleLabel = (sec, id) => `${STYLES[sec].name} · ${id ? styleOf(sec, id).name : STYLES[sec].none}`;

// Come si riconoscono le tre qualità, nel menu dell'auto del cliente.
export const QUALITY = [{ dura: '6 mesi', pregio: 'costa poco' }, { dura: '5 anni', pregio: 'affidabile' }, { dura: '1 stagione', pregio: 'va forte' }];

// ---------- clienti ----------
// Da chi è (vestiti in makeClient, auto in makeNpcCar) si capisce quale qualità vuole. weight: quanto è frequente.
export const CLIENTS = {
  studente: { name: 'Studente squattrinato', tier: 1, weight: 30, look: 'vecchia', says: ['Basta che cammina, dottò.', 'Il più economico che avete.'] },
  tirchio: { name: 'Commerciante tirchio', tier: 1, weight: 18, says: ['Non fate i furbi: voglio spendere poco.', 'Tanto l’auto la vendo.'] },
  pensionata: { name: 'Pensionata precisa', tier: 2, weight: 27, says: ['Quello originale, come dice il libretto.', 'Mi raccomando: niente imitazioni.'] },
  tassista: { name: 'Tassista', tier: 2, weight: 25, look: 'taxi', says: ['Ci lavoro dodici ore al giorno: originale.', 'Deve durare, non me ne importa del prezzo.'] },
  pilota: { name: 'Pilota della domenica', tier: 3, weight: 0, look: 'corsa', says: ['Il pezzo da corsa. Il resto non mi interessa.', 'Domenica devo battere mio cognato.'] },
};
export const RACE_SHARE = 0.18;   // auto da corsa tra i clienti, quando c'è almeno un pezzo da corsa sbloccato

// ---------- reputazione, da 0 a 100 ----------
// Fino a 60 dal lavoro e fino a 40 da facciate e oggetti. Alza gli incassi e porta più gente.
export const REP_WORK_MAX = 60;
export const REP = { giusto: 2, meglio: 1, peggio: -4, perso: -2, fila: -1 };
// Lavori sull'edificio. Le facciate si comprano e poi si imbiancano a mano. needs: ampliamento che deve esserci già.
export const JOBS = [
  { id: 'officina', name: 'Imbianca garage e officina', text: 'facciata sul cortile', price: 250, rep: 3, paint: true, needs: 'officina' },
  { id: 'negozio', name: 'Imbianca il negozio', text: 'facciata sul cortile', price: 250, rep: 3, paint: true },
  { id: 'magazzino', name: 'Imbianca il magazzino', text: 'muro sulla zona di scarico', price: 200, rep: 2, paint: true },
  { id: 'asfalto', name: 'Asfalto nuovo', text: 'in tutto il cortile, subito', price: 1800, rep: 5 },
];
// Oggetti da piazzare dove si vuole. max: quanti ne contano. size: mezzo ingombro in metri. draw: gente in più che attirano.
export const DECOR = [
  { id: 'pianta', name: 'Pianta in vaso', price: 40, rep: 1, max: 4, size: 0.4 },
  { id: 'fioriera', name: 'Fioriera', price: 90, rep: 2, max: 3, size: 0.7 },
  { id: 'panchina', name: 'Panchina', price: 120, rep: 2, max: 2, size: 0.7 },
  { id: 'lampione', name: 'Lampione', price: 180, rep: 1, max: 4, size: 0.25 },
  { id: 'fontana', name: 'Fontana', price: 900, rep: 4, max: 1, size: 1.1 },
  { id: 'statua', name: 'Statua di Fanta', price: 1500, rep: 5, max: 1, size: 0.6 },
  { id: 'cartellone', name: 'Cartellone pubblicitario', price: 450, rep: 0, draw: 0.1, max: 2, size: 1.1 },
  { id: 'sconti', name: 'Cartello degli sconti', price: 150, rep: 0, draw: 0.15, max: 1, size: 0.5 },
  { id: 'gonfiabile', name: 'Pupazzo gonfiabile', price: 600, rep: 0, draw: 0.12, max: 2, size: 0.5 },
];

// ---------- dipendenti: paga al giorno, in soldi puliti ----------
export const STAFF = {
  cassiere: { name: 'Cassiera', text: 'batte gli scontrini', wage: 50, level: 2 },
  magazziniere: { name: 'Magazziniere', text: 'sistema i pacchi e riempie gli scaffali', wage: 70, level: 2 },
};

// ---------- casa ----------
// Si comprano in ordine, dalla pagina Locale del tablet. walk: quanto si cammina più svelti dopo averci dormito.
export const HOMES = [
  { name: 'Branda nel retrobottega', text: 'scomoda, ma è gratis', price: 0, walk: 0 },
  { name: 'Catapecchia', text: 'una stanza, un letto vero e il computer', price: 1500, walk: 0.04 },
  { name: 'Bilocale', text: 'con il posto per divano e televisore', price: 7000, walk: 0.08 },
  { name: 'Appartamento grande', text: 'cucina, tavolo e libreria: pare una casa', price: 25000, walk: 0.12 },
];
// Arredi, dal computer di casa: solo colore. tier: casa che serve. at: posto fisso [x, z, angolo]. box: mezzo ingombro, se ci si sbatte.
export const FURNITURE = [
  { id: 'tappeto', name: 'Tappeto', price: 60, tier: 1, at: [-22.6, -16, 0] },
  { id: 'quadro', name: 'Quadro del golfo', price: 90, tier: 1, at: [-23.2, -18.35, 0] },
  { id: 'lampada', name: 'Lampada da terra', price: 70, tier: 1, at: [-24.4, -14, 0], box: [0.2, 0.2] },
  { id: 'cuccia', name: 'Cuccia di Fanta', price: 120, tier: 1, at: [-24.2, -17.6, 0], box: [0.4, 0.4] },
  { id: 'divano', name: 'Divano', price: 450, tier: 2, at: [-27, -18.2, 0], box: [1.1, 0.5] },
  { id: 'tv', name: 'Televisore', price: 600, tier: 2, at: [-27, -13.2, Math.PI], box: [0.9, 0.3] },
  { id: 'ficus', name: 'Ficus', price: 80, tier: 2, at: [-28.3, -15.8, 0], box: [0.3, 0.3] },
  { id: 'cucina', name: 'Cucina', price: 1800, tier: 3, at: [-31.6, -18.4, 0], box: [1.5, 0.4] },
  { id: 'tavolo', name: 'Tavolo e sedie', price: 700, tier: 3, at: [-31.6, -15.4, 0], box: [0.8, 0.6] },
  { id: 'libreria', name: 'Libreria', price: 500, tier: 3, at: [-33.5, -14.2, Math.PI / 2], box: [0.25, 0.8] },
];
