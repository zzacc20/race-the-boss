// Menu e soldi: PC (mercato normale e nero, ampliamenti), banco, scaffali, ponti, Fanta.
import * as M from './models.js';
import {
  S, PARTS, PART_TYPES, TIER, TIER_COLOR, BLACK_ITEMS, SHOP_ITEMS, SHOP_TYPES, UPGRADES, XP_CAR, PAPPA_COST, EMERGENCY_BELOW,
  EMERGENCY_AMOUNT, key, splitKey, inv, addInv, takeInv, toast, fanta, jobReward, mainReady, partLabel, productLabel, shopPrice,
  CUSTOM, SAFE_MAX, HATCH_MAX, coverLeft, launderRisk,
} from './state.js';
import {
  level, levelName, nextXp, openParts, openProducts, tierOpen, addXp, has, shelfSlots, missing, buyUpgrade,
} from './progress.js';
import { refreshMain } from './race.js';
import { buttonName } from './pad.js';
import { startGame } from './minigame.js';
import {
  powerOut, visitItems, debtItems, feedFish, fixWindow, refreshBoss, onShelvesChanged, WINDOW_COST,
} from './boss.js';
import { order, ordered } from './delivery.js';
import { sendCustomerAway } from './traffic.js';
import { openShop, closeShop, whyOpen } from './customers.js';
import { inspectionOn, officersInside, asking, answerItems, canOfferCoffee, offerCoffee } from './inspection.js';

// ---------- menu ----------
// 'parent' è il menu da cui si arriva: chiudendo si torna lì.
export function openMenu(p, title, build, parent = null) {
  p.menu = { title, build, parent, sel: 0, items: [] };
  renderMenu(p);
  p.menuEl.scrollTop = 0;
}
const openSub = (p, title, build) => openMenu(p, title, build, p.menu);

// Torna al menu precedente, oppure chiude se non ce n'è uno.
export function closeMenu(p) {
  p.menu = (p.menu && p.menu.parent) || null;
  renderMenu(p);
  if (p.menu) p.menuEl.querySelector('.sel').scrollIntoView({ block: 'nearest' });
}

// Chiamata a ogni frame: le voci seguono sempre lo stato, anche se lo cambia l'altro giocatore.
export function renderMenu(p) {
  const m = p.menu;
  let html = '';
  if (m) {
    m.items = m.build();
    if (m.sel >= m.items.length) m.sel = m.items.length - 1;
    html =
      `<div class="mt">${m.title}</div>` +
      m.items.map((it, i) => `<div class="mi${i === m.sel ? ' sel' : ''}" data-i="${i}">${it.label}</div>`).join('') +
      `<div class="mhint">${menuHint(p)}</div>`;
  }
  if (html !== p.menuHtml) {
    p.menuHtml = html;
    p.menuEl.innerHTML = html;
  }
}

function menuHint(p) {
  if (p.usingPad) return `Levetta o croce scorri · ${buttonName(p, 'interact')} scegli · ${buttonName(p, 'cancel')} ${p.menu.parent ? 'indietro' : 'chiudi'}`;
  return p.index === 0 ? `Mouse: clic per scegliere · W/S ed E · Esc ${p.menu.parent ? 'indietro' : 'chiude'}` : '↑/↓ scorri · Invio scegli';
}

export function menuInput(p, wasPressed) {
  const m = p.menu;
  const step = wasPressed(p, 'down') ? 1 : wasPressed(p, 'up') ? -1 : 0;
  if (step) {
    m.sel = (m.sel + step + m.items.length) % m.items.length;
    renderMenu(p);
    // Nei menu lunghi la voce scelta resta visibile.
    p.menuEl.querySelector('.sel').scrollIntoView({ block: 'nearest' });
  } else if (wasPressed(p, 'interact')) {
    chooseItem(p);
  }
}

// Esegue la voce selezionata (da tastiera o con un clic).
export function chooseItem(p) {
  const it = p.menu.items[p.menu.sel];
  if (it) it.action();
  renderMenu(p);
}

const back = (p) => ({ label: p.menu && p.menu.parent ? '← Indietro' : '← Chiudi', action: () => closeMenu(p) });
const note = (label) => ({ label, action: () => {} });   // riga solo da leggere
const noPower = () => ({ label: 'Manca la corrente: fuori uso fino a domani', action: () => {} });

// ---------- punti di interazione ----------
const customerAt = (spotId) => S.customers.find((c) => `bay:${c.bay}` === spotId);

export function spotLabel(s) {
  if (s.id.startsWith('shelf:')) return 'Scaffale';
  if (s.id.startsWith('bay:cust')) {
    const c = customerAt(s.id);
    return c ? `Auto del cliente: ${partLabel(c.type, c.need)}` : 'Ponte clienti (vuoto)';
  }
  switch (s.id) {
    case 'market': return 'PC · mercato normale';
    case 'black': return 'PC · mercato nero';
    case 'counter': return asking() ? 'Rispondi al maresciallo' : 'Banco del negozio';
    case 'hatch': return 'Botola dei pezzi';
    case 'safe': return 'Cassaforte';
    case 'bowl': return 'Ciotola di Fanta';
    case 'switch': return S.phase !== 'day' ? 'Insegna: riapre domattina' : S.open ? 'Spegni l’insegna e chiudi' : 'Accendi l’insegna e apri';
    case 'window': return `Ripara la vetrina (${WINDOW_COST} €)`;
    case 'bay:main': return S.boss.hostage ? 'Ponte vuoto: l’auto ce l’ha il boss' : 'Auto da corsa';
  }
  return '';
}

export function activate(p, s) {
  if (s.id.startsWith('shelf:')) {
    const sh = S.shelves.find((x) => `shelf:${x.id}` === s.id);
    return openMenu(p, 'Scaffale del negozio', () => shelfItems(p, sh));
  }
  if (s.id.startsWith('bay:cust')) {
    if (!customerAt(s.id)) return toast('Nessuna auto del cliente su questo ponte.', p);
    return openMenu(p, 'Auto del cliente', () => custItems(p, customerAt(s.id)));
  }
  switch (s.id) {
    case 'market': return openMenu(p, 'PC · mercato normale', () => marketItems(p));
    case 'black': return openMenu(p, 'PC · mercato nero (il cugino)', () => blackItems(p));
    case 'counter': return openMenu(p, asking() ? 'Rispondi al maresciallo' : 'Banco del negozio', () => counterItems(p));
    case 'hatch': return openMenu(p, 'Botola · pezzi del mercato nero', () => hatchItems(p));
    case 'safe': return openMenu(p, 'Cassaforte · soldi sporchi', () => safeItems(p));
    case 'switch':
      if (S.phase !== 'day') return toast('È notte: si riapre domattina.', p);
      return S.open ? openMenu(p, 'Insegna al neon', () => switchItems(p)) : openShop();
    case 'window': return fixWindow();
    case 'bay:main':
      if (S.boss.hostage) return toast('L’auto è in ostaggio: la riavete vincendo la gara di stanotte.', p);
      return openMenu(p, 'Auto da corsa · pezzi da montare', () => mainItems(p));
    case 'bowl': return feed(p);
  }
}

function feed(p) {
  if (!takeInv('pappa:1')) return toast('Niente pappa. Comprala al PC del mercato normale.', p);
  S.hunger = 0;
  fanta('*miao* (gnam!)');
}

// ---------- interruttore dell'insegna ----------
function switchItems(p) {
  const why = whyOpen(), left = S.customers.length;
  const items = [];
  if (!S.open) items.push(note('L’insegna è spenta'));
  else if (why) items.push(note(`Non si può chiudere: ${why}`));
  else {
    const lost = left ? `. ${left === 1 ? 'Un’auto non riparata se ne va' : `${left} auto non riparate se ne vanno`}` : '';
    items.push({ label: `Spegni: finisce la giornata <small>(poi si corre${lost})</small>`, action: () => { p.menu = null; closeShop(); } });
  }
  items.push(back(p));
  return items;
}

// ---------- mercato normale ----------
// Quello che si compra al PC arriva con il furgone.
function buyClean(price, k, name) {
  if (S.money < price) return toast(`Ti servono ${price} €`);
  S.money -= price;
  order(k);
  toast(`Ordinato: ${name}. Arriva con il furgone.`);
}

// Sussidio: evita il blocco se hai finito i soldi. Una volta al giorno.
function emergencyAvailable() {
  return S.money < EMERGENCY_BELOW && S.emergencyDay !== S.day;
}

const coming = (k) => (ordered(k) ? `, in arrivo ${ordered(k)}` : '');
const have = (id) => {
  const n = [1, 2, 3].reduce((a, t) => a + ordered(key(id, t)), 0);
  return `<small>(hai ${[1, 2, 3].map((t) => inv(key(id, t))).join(' · ')}${n ? `, in arrivo ${n}` : ''})</small>`;
};
const lock = (def) => note(`🔒 Da corsa <small>(${def.level === 1 ? 'serve 1 gara vinta' : `servono ${def.level} gare vinte`}, ne avete ${S.wins})</small>`);

function marketItems(p) {
  if (powerOut()) return [noPower(), back(p)];
  const items = [];
  // Scorciatoia: quello che chiedono le auto e che non c'è, né in magazzino né in arrivo.
  for (const c of S.customers.slice(0, 5)) {
    if ([1, 2, 3].some((t) => t >= c.need && inv(key(c.type, t)) + ordered(key(c.type, t)) > 0)) continue;
    const price = PARTS[c.type].prices[c.need - 1];
    items.push({ label: `Serve ora: ${partLabel(c.type, c.need)} — ${price} €`, action: () => buyClean(price, key(c.type, c.need), partLabel(c.type, c.need)) });
  }
  items.push(
    { label: `Pezzi da montare <small>(${openParts().length} su ${PART_TYPES.length})</small>`, action: () => openSub(p, 'PC · pezzi da montare', () => catalogItems(p, PARTS, openParts(), partTiers)) },
    { label: `Prodotti da scaffale <small>(${openProducts().length} su ${SHOP_TYPES.length})</small>`, action: () => openSub(p, 'PC · prodotti da scaffale', () => catalogItems(p, SHOP_ITEMS, openProducts(), productTiers)) },
    { label: `Ampliamenti <small>(livello ${level()}, gare vinte ${S.wins})</small>`, action: () => openSub(p, 'PC · ampliamenti', () => upgradeItems(p)) },
    {
      label: `Pappa per Fanta — ${PAPPA_COST} € <small>(hai ${inv('pappa:1')}${coming('pappa:1')})</small>`,
      action: () => buyClean(PAPPA_COST, 'pappa:1', 'Pappa per Fanta'),
    },
  );
  if (emergencyAvailable()) {
    items.push({
      label: `Sussidio di emergenza: +${EMERGENCY_AMOUNT} € <small>(solo sotto ${EMERGENCY_BELOW} €, una volta al giorno)</small>`,
      action: () => {
        if (!emergencyAvailable()) return;
        S.money += EMERGENCY_AMOUNT;
        S.emergencyDay = S.day;
        toast(`Sussidio ricevuto: +${EMERGENCY_AMOUNT} €`);
      },
    });
  }
  items.push(back(p));
  return items;
}

// Elenco di pezzi o prodotti sbloccati: scegliendone uno si passa alle tre qualità.
function catalogItems(p, defs, open, tiers) {
  const items = open.map((id) => ({
    label: `${defs[id].name} ${have(id)}`,
    action: () => openSub(p, defs[id].name, () => tiers(p, id)),
  }));
  const next = Object.values(defs).filter((d) => d.level === level() + 1);
  if (next.length) items.push(note(`🔒 Livello ${level() + 1}: ${next.map((d) => d.name).join(', ')}`));
  items.push(back(p));
  return items;
}

const capital = (t) => t[0].toUpperCase() + t.slice(1);

function tierItems(p, id, def, label, extra) {
  const items = TIER.map((name, i) => {
    const tier = i + 1, price = def.prices[i];
    if (!tierOpen(def, tier)) return lock(def);
    return {
      label: `${capital(name)} — ${price} € <small>(hai ${inv(key(id, tier))}${coming(key(id, tier))}) · ${extra(tier)}</small>`,
      action: () => buyClean(price, key(id, tier), label(id, tier)),
    };
  });
  items.push(back(p));
  return items;
}
const partTiers = (p, id) => tierItems(p, id, PARTS[id], partLabel, (t) => `incasso ${jobReward(id, t)} €`);
const productTiers = (p, id) => tierItems(p, id, SHOP_ITEMS[id], productLabel, (t) => `si vende a ${shopPrice(id, t)} €`);

// ---------- ampliamenti ----------
function upgradeItems(p) {
  const items = [note(`Livello ${level()}: ${levelName()} <small>(${nextXp() === null ? 'livello massimo' : `${S.xp} punti, il prossimo a ${nextXp()}`} · gare vinte ${S.wins})</small>`)];
  for (const u of UPGRADES) {
    const miss = missing(u);
    if (has(u.id)) items.push(note(`✔ ${u.name} <small>(${u.text})</small>`));
    else if (miss) items.push(note(`🔒 ${u.name} — ${u.price} € <small>(${u.text}. Serve: ${miss})</small>`));
    else items.push({ label: `${u.name} — ${u.price} € <small>(${u.text})</small>`, action: () => buyUpgrade(u) });
  }
  items.push(back(p));
  return items;
}

// ---------- mercato nero ----------
function buyDirty(b) {
  if (S.dirty < b.price) return toast(`Servono ${b.price} € sporchi (ne hai ${S.dirty})`);
  S.dirty -= b.price;
  addInv(`${b.id}:${b.tier}`);
  toast(`Dal cugino: ${b.label}`);
}

function blackItems(p) {
  if (powerOut()) return [noPower(), back(p)];
  if (inspectionOn()) return [{ label: 'Il cugino se l’è svignata: torna dopo il controllo', action: () => {} }, back(p)];
  const items = BLACK_ITEMS.map((b) => ({
    label: `${b.label} — ${b.price} € sporchi <small>(hai ${inv(`${b.id}:${b.tier}`)})</small>`,
    action: () => buyDirty(b),
  }));
  items.push(back(p));
  return items;
}

// ---------- banco del negozio: riciclaggio ----------
// Il minigioco decide quanto si dà nell'occhio: sospetto moltiplicato secondo i colpi riusciti.
const SKILL = [2, 1.5, 1, 0.5];

function launder(p, amount) {
  startGame(p, 'Batti gli scontrini', (hits) => {
    if (officersInside()) return toast('Non davanti ai carabinieri! Riciclaggio annullato.');
    const sum = Math.min(amount, S.dirty);   // nel frattempo un altro può averne presi
    if (sum <= 0) return;
    const add = launderRisk(sum) * SKILL[hits];
    S.dirty -= sum;
    S.money += Math.round(sum * 0.7);
    S.today.laundered += sum;
    S.suspicion = Math.min(100, S.suspicion + add);
    toast(`Scontrini giusti: ${hits} su 3. Riciclati ${sum} € (ricevi ${Math.round(sum * 0.7)} €). Sospetto +${add.toFixed(1)}%`);
  });
}

function counterItems(p) {
  if (asking()) return [...answerItems(), back(p)];
  const items = visitItems();
  if (S.trouble.fish) items.push({ label: 'Dai il pesce a Fanta <small>(toglie il pesce dal banco)</small>', action: () => feedFish() });
  if (canOfferCoffee()) items.push({ label: 'Offri un caffè ai carabinieri <small>(se riesce, 15 s in più)</small>', action: () => offerCoffee(p) });
  if (officersInside()) {
    items.push({ label: 'Niente riciclaggio davanti ai carabinieri', action: () => {} });
  } else if (S.dirty > 0) {
    for (const n of [...new Set([100, 300, S.dirty])].filter((v) => v <= S.dirty)) {
      const risk = launderRisk(n);
      items.push({
        label: `Ricicla ${n} € → ${Math.round(n * 0.7)} € puliti <small>(sospetto da +${(risk * SKILL[3]).toFixed(1)}% a +${(risk * SKILL[0]).toFixed(1)}%)</small>`,
        action: () => launder(p, n),
      });
    }
  } else {
    items.push({ label: 'Nessun soldo sporco da riciclare', action: () => {} });
  }
  items.push(...debtItems());
  items.push({ label: `Coperti dai clienti di oggi: ${coverLeft()} € <small>(oltre, il sospetto sale in fretta)</small>`, action: () => {} });
  items.push(back(p));
  return items;
}

// ---------- nascondigli ----------
function safeItems(p) {
  const items = [];
  const room = Math.min(S.dirty, SAFE_MAX - S.safe);
  const put = (n) => { S.dirty -= n; S.safe += n; };
  if (room > 0) items.push({ label: `Nascondi ${room} € sporchi`, action: () => put(Math.min(S.dirty, SAFE_MAX - S.safe)) });
  else if (S.dirty > 0) items.push({ label: 'Cassaforte piena', action: () => {} });
  if (S.safe > 100) items.push({ label: 'Prendi 100 €', action: () => put(-Math.min(100, S.safe)) });
  if (S.safe > 0) items.push({ label: `Prendi tutto (${S.safe} €)`, action: () => put(-S.safe) });
  items.push({ label: `Dentro: ${S.safe} € su ${SAFE_MAX}`, action: () => {} });
  items.push(back(p));
  return items;
}

const customKeys = (bag) => Object.keys(bag).filter((k) => bag[k] > 0 && CUSTOM.includes(k.split(':')[0]));
const partName = (k) => BLACK_ITEMS.find((b) => `${b.id}:${b.tier}` === k).label;
const hatchCount = () => customKeys(S.hatch).reduce((n, k) => n + S.hatch[k], 0);

function hatchItems(p) {
  const items = [];
  const loose = customKeys(S.inv);
  if (loose.length && hatchCount() < HATCH_MAX) {
    items.push({
      label: 'Nascondi tutti i pezzi',
      action: () => {
        for (const k of customKeys(S.inv)) {
          while (hatchCount() < HATCH_MAX && takeInv(k)) S.hatch[k] = (S.hatch[k] || 0) + 1;
        }
      },
    });
  } else if (loose.length) {
    items.push({ label: 'Botola piena', action: () => {} });
  }
  for (const k of customKeys(S.hatch)) {
    items.push({
      label: `Riprendi ${partName(k)} <small>(${S.hatch[k]})</small>`,
      action: () => { if (S.hatch[k] > 0) { S.hatch[k]--; addInv(k); } },
    });
  }
  items.push({ label: `Dentro: ${hatchCount()} pezzi su ${HATCH_MAX}`, action: () => {} });
  items.push(back(p));
  return items;
}

// ---------- scaffali: metti in vendita / ritira ----------
export function redrawShelf(sh) {
  const items = sh.group.getObjectByName('items');
  items.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  items.clear();
  sh.items.forEach((k, i) => {
    const [id, tier] = splitKey(k);
    const box = M.makeProduct(SHOP_ITEMS[id], TIER_COLOR[tier - 1]);
    box.position.set(-0.85 + (i % 3) * 0.85, M.SHELF_TOP[Math.floor(i / 3)], 0.05);
    items.add(box);
  });
}

onShelvesChanged.push(() => S.shelves.forEach(redrawShelf));

function shelfItems(p, sh) {
  if (sh.fallen) {
    return [{ label: 'Rialza lo scaffale', action: () => { sh.fallen = false; refreshBoss(); } }, back(p)];
  }
  const items = [];
  const free = () => shelfSlots() - sh.items.length;
  const stock = SHOP_TYPES.flatMap((id) => [1, 2, 3].map((t) => key(id, t))).filter((k) => inv(k) > 0);
  const put = (k) => {
    if (free() <= 0 || !takeInv(k)) return false;
    sh.items.push(k);
    redrawShelf(sh);
    return true;
  };
  if (stock.length && free() > 0) {
    // Dal più caro, uno per tipo a giro: lo scaffale resta vario.
    const best = [...stock].sort((x, y) => shopPrice(...splitKey(y)) - shopPrice(...splitKey(x)));
    items.push({ label: `Riempi lo scaffale <small>(posti liberi ${free()}, dal più caro)</small>`, action: () => { while (best.filter(put).length); } });
    for (const k of stock) {
      const [id, tier] = splitKey(k);
      items.push({ label: `Metti in vendita ${productLabel(id, tier)} — ${shopPrice(id, tier)} € <small>(hai ${inv(k)})</small>`, action: () => put(k) });
    }
  }
  if (sh.items.length) {
    items.push({
      label: `Ritira dallo scaffale (${sh.items.length} pezzi)`,
      action: () => {
        while (sh.items.length) addInv(sh.items.pop());
        redrawShelf(sh);
        toast('Merce ritirata dallo scaffale.');
      },
    });
  }
  if (!items.length) items.push({ label: 'Niente da mettere in vendita: compra al PC', action: () => {} });
  items.push(back(p));
  return items;
}

// ---------- auto da corsa: montaggio ----------
function installMain(type, tier) {
  if (!takeInv(key(type, tier))) return;
  const old = S.main[type];
  if (old > 0) addInv(key(type, old));
  S.main[type] = tier;
  refreshMain();
  toast('Montato sull’auto da corsa.');
  checkMainReady();
}

export function checkMainReady() {
  if (mainReady() && !S.mainCounted) {
    S.mainCounted = true;
    S.cars++;
    toast('L’auto da corsa è pronta! Stanotte si corre.');
  }
}

function setCover(on) {
  S.covered = on;
  refreshMain();
  toast(on ? 'Auto coperta con il telo.' : 'Telo tolto.');
}

// Gomme a terra: bastano due colpi buoni di pompa.
function pumpItem(p) {
  return {
    label: 'Gonfia le gomme a mano',
    action: () => startGame(p, 'Pompa le gomme', (hits) => {
      if (!S.trouble.flat) return;
      if (hits < 2) return toast(`Solo ${hits} su 3: le gomme sono ancora a terra.`);
      S.trouble.flat = false;
      refreshBoss();
      toast('Gomme gonfiate.');
    }),
  };
}

function mainItems(p) {
  const items = [];
  if (S.trouble.flat) items.push(pumpItem(p));
  const cover = { label: 'Copri l’auto con il telo <small>(nasconde i pezzi modificati)</small>', action: () => setCover(true) };
  if (powerOut() && !S.covered) return [...items, noPower(), cover, back(p)];
  if (S.covered) {
    return [...items, { label: 'Togli il telo <small>(serve per montare i pezzi)</small>', action: () => setCover(false) }, back(p)];
  }
  for (const t of PART_TYPES) {
    if (PARTS[t].customersOnly) continue;
    for (let tier = 1; tier <= 3; tier++) {
      if (inv(key(t, tier)) > 0 && S.main[t] < tier) {
        const old = S.main[t] ? TIER[S.main[t] - 1] : 'niente';
        items.push({ label: `Monta ${partLabel(t, tier)} <small>(${PARTS[t].race} · ora: ${old})</small>`, action: () => installMain(t, tier) });
      }
    }
  }
  for (const b of BLACK_ITEMS) {
    if (inv(`${b.id}:${b.tier}`) > 0 && S.main[b.id] < b.tier) {
      items.push({ label: `Monta ${b.label}`, action: () => installMain(b.id, b.tier) });
    }
  }
  if (!items.length) items.push({ label: 'Niente da montare: compra al PC', action: () => {} });
  items.push(cover);
  items.push(back(p));
  return items;
}

// ---------- auto del cliente ----------
function finishJob(p, c, tier) {
  // Il cliente può essere già andato via, o servito dall'altro giocatore.
  if (!S.customers.includes(c) || !takeInv(key(c.type, tier))) return;
  p.menu = null;
  const reward = jobReward(c.type, tier);
  S.money += reward;
  S.cars++;
  S.today.cars++;
  S.today.lastPart = c.type;
  toast(`Cliente soddisfatto! +${reward} €`);
  sendCustomerAway(c);
  addXp(XP_CAR);
}

function custItems(p, c) {
  const items = [];
  if (!c) {
    items.push({ label: 'Il cliente è andato via', action: () => {} });
  } else if (c.state !== 'waiting') {
    items.push({ label: 'Il cliente sta arrivando', action: () => {} });
  } else if (powerOut()) {
    items.push(noPower());
  } else {
    for (let tier = c.need; tier <= 3; tier++) {
      if (inv(key(c.type, tier)) > 0) {
        items.push({
          label: `Monta ${partLabel(c.type, tier)} → incasso ${jobReward(c.type, tier)} €`,
          action: () => finishJob(p, c, tier),
        });
      }
    }
    if (!items.length) items.push({ label: `Serve ${PARTS[c.type].name}, qualità ${TIER[c.need - 1]}${c.need < 3 ? ' o meglio' : ''} (non ce l’hai)`, action: () => {} });
  }
  items.push(back(p));
  return items;
}

