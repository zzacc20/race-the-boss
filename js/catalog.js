// Catalogo e progressione: pezzi, prodotti, qualità, livelli e ampliamenti. Solo dati, nessuna logica.
// Per aggiungere un pezzo o un prodotto basta una riga qui (vedi docs/DEVELOPMENT.md).

// Le tre qualità, uguali per pezzi e prodotti. Nelle chiavi del magazzino sono 1, 2 e 3 ('motore:2').
export const TIER = ['pezzotto', 'originale', 'da corsa'];
export const TIER_COLOR = [0x9aa0a6, 0x3498db, 0xffd23f];

// Pezzi che si montano sui ponti. level: livello dell'officina che li sblocca.
// race: cosa migliorano sull'auto da corsa (gli effetti veri sono in carPerf, state.js).
export const PARTS = {
  motore: { name: 'Motore', level: 1, prices: [60, 140, 300], race: 'più velocità' },
  freni: { name: 'Dischi e pinze dei freni', level: 1, prices: [30, 80, 160], race: 'frena prima' },
  sospensioni: { name: 'Ammortizzatori e molle', level: 1, prices: [40, 90, 180], race: 'sterza meglio' },
  marmitta: { name: 'Catalizzatore e scarico', level: 1, prices: [20, 50, 110], race: 'serve per correre' },
  pneumatici: { name: 'Pneumatici', level: 2, prices: [50, 110, 220], race: 'più presa, anche fuori strada' },
  cerchi: { name: 'Cerchi', level: 2, prices: [60, 130, 260], race: 'più scatto, e cambia colore' },
  radiatore: { name: 'Radiatore', level: 3, prices: [55, 120, 240], race: 'più velocità' },
  alternatore: { name: 'Alternatore', level: 3, prices: [50, 115, 230], race: 'trucchi pronti prima' },
  pompa: { name: 'Pompa dell’acqua', level: 4, prices: [45, 100, 200], race: 'più velocità' },
  braccetti: { name: 'Braccetti delle sospensioni', level: 4, prices: [40, 95, 190], race: 'sterza meglio' },
  iniettori: { name: 'Iniettori', level: 5, prices: [70, 150, 300], race: 'più scatto e velocità' },
  semiassi: { name: 'Semiassi', level: 5, prices: [65, 140, 280], race: 'più scatto' },
  frizione: { name: 'Frizione e volano', level: 6, prices: [80, 170, 340], race: 'più scatto' },
  sterzo: { name: 'Scatola dello sterzo', level: 6, prices: [75, 165, 330], race: 'sterza meglio' },
  cambio: { name: 'Cambio', level: 7, prices: [110, 230, 450], race: 'più scatto e velocità' },
  // Solo per i clienti: sull'auto da corsa la turbina è quella del cugino.
  turbina: { name: 'Turbina', level: 7, prices: [100, 220, 430], customersOnly: true },
};
export const PART_TYPES = Object.keys(PARTS);

// Prodotti da scaffale: prezzi d'acquisto per qualità. Il prezzo di vendita lo calcola shopPrice.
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
export const shopPrice = (id, tier) => Math.round(SHOP_ITEMS[id].prices[tier - 1] * 1.4 + 5);

// ---------- livelli ----------
export const XP_CAR = 5;    // punti per ogni auto consegnata...
export const XP_SALE = 1;   // ...e per ogni vendita in negozio
export const LEVELS = [
  { xp: 0, name: 'Garage sotto casa' },
  { xp: 30, name: 'Officina di quartiere' },
  { xp: 90, name: 'Officina di fiducia' },
  { xp: 180, name: 'Officina con la fila' },
  { xp: 320, name: 'Centro quasi autorizzato' },
  { xp: 520, name: 'Officina di grido' },
  { xp: 800, name: 'Orgoglio del quartiere' },
  { xp: 1150, name: 'Istituzione cittadina' },
];

// ---------- ampliamenti ----------
// Si comprano dal tablet con soldi puliti. wins: gare vinte richieste. needs: ampliamento che deve esserci già.
// Le forme (muri, ponti, scaffali) sono in world.js, con lo stesso id.
export const UPGRADES = [
  { id: 'scaffale4', name: 'Quarto scaffale', text: 'lungo il muro del negozio', level: 2, wins: 0, price: 600 },
  { id: 'scaffale5', name: 'Quinto scaffale', text: 'in fondo al negozio', level: 3, wins: 0, price: 1000 },
  { id: 'capannone', name: 'Capannone', text: 'officina più grande, con il secondo ponte clienti', level: 3, wins: 1, price: 4000 },
  { id: 'ripiani', name: 'Terzo ripiano', text: '9 posti per scaffale invece di 6', level: 4, wins: 0, price: 3000 },
  { id: 'sala', name: 'Seconda sala del negozio', text: 'con altri due scaffali, al posto di 4 parcheggi', level: 5, wins: 3, price: 8000 },
  { id: 'ponte3', name: 'Terzo ponte clienti', text: 'nel capannone', level: 6, wins: 4, price: 10000, needs: 'capannone' },
  { id: 'scaffali89', name: 'Altri due scaffali', text: 'nella seconda sala', level: 7, wins: 5, price: 9000, needs: 'sala' },
  { id: 'insegna', name: 'Totem luminoso', text: 'sulla strada: i clienti arrivano più spesso', level: 8, wins: 7, price: 15000 },
];
