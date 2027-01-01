// Menu dei giocatori: voci, griglie e pagine, uguali per mouse, tastiera e pad.
// Una voce è una di queste:
//   { head }                          titoletto
//   { cols: [..] }                    intestazione delle colonne di una griglia
//   { note, bar? }                    testo da leggere, non si sceglie
//   { label, sub?, action }           voce semplice
//   th: classe della figurina (thumbs.js). chip: etichetta colorata. five: riga con cinque pulsanti sotto al nome.
//   { label, sub?, cells: [..] }      riga con più pulsanti: { label, sub?, action, lock?, dim?, ok?, plain? }
// key: nome fisso della voce, così la scelta la segue se la lista cambia. info: spiegazione in fondo.
// plain: testo da confrontare, non un pulsante. bar: da 0 a 1. lock: non si può scegliere. dim: si vede spento ma si può provare (es. mancano i soldi).
import { G } from './state.js';
import { buttonName } from './pad.js';

const cellsOf = (it) => it.cells || (it.action ? [it] : []);
const body = (p) => p.menuEl.querySelector('.mbody');

// extra: place (da dove si apre), head (riga sotto il titolo), tabs/tab (pagine, vedi tablet.js).
export function openMenu(p, title, build, extra = {}) {
  p.menu = { title, build, key: null, row: 0, col: 0, want: 0, onTabs: false, items: [], ...extra };
  renderMenu(p);
  reveal(p);
}

export function closeMenu(p) {
  p.menu = null;
  renderMenu(p);
}

// Chiude a tutti il banco: le sue voci cambiano e nessuno deve premere quella sbagliata.
export function closeCounter() {
  for (const p of G.players) if (p.menu && p.menu.place === 'counter') p.menu = null;
}

// ---------- scelta ----------
// Righe dove ci si può fermare, con le colonne utilizzabili.
const rowsOf = (m) => m.items
  .map((it, i) => ({ i, key: it.key || `#${i}`, cols: cellsOf(it).flatMap((c, j) => (c.action && !c.lock ? [j] : [])) }))
  .filter((r) => r.cols.length);
const closest = (cols, want) => cols.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a));

function settle(m) {
  const rows = rowsOf(m);
  if (!rows.length) { m.key = null; m.onTabs = !!m.tabs; return rows; }
  const r = rows.find((x) => x.key === m.key) || rows.find((x) => x.i >= m.row) || rows[rows.length - 1];
  m.key = r.key;
  m.row = r.i;
  m.col = closest(r.cols, m.want);
  // Il tablet ricorda dove si era rimasti, pagina per pagina.
  if (m.memory) m.memory[m.tab] = { key: m.key, row: m.row, want: m.want };
  return rows;
}

function focused(m) {
  if (m.onTabs || m.key === null) return null;
  return cellsOf(m.items[m.row])[m.col];
}

// ---------- disegno ----------
// Chiamata a ogni frame: le voci seguono sempre lo stato, anche se lo cambia un altro giocatore.
export function renderMenu(p) {
  const m = p.menu;
  let html = '';
  if (m) {
    m.items = m.build(m);
    settle(m);
    const cell = (it, c, i, j, cls) => {
      const on = !m.onTabs && m.key !== null && i === m.row && j === m.col;
      const free = c.action && !c.lock;
      return `<div class="${cls}${on ? ' sel' : ''}${c.lock ? ' lock' : ''}${c.dim ? ' dim' : ''}${c.ok ? ' ok' : ''}${c.plain ? ' plain' : ''}"${free ? ` data-r="${i}" data-c="${j}"` : ''}>${c.label}${c.sub ? `<small>${c.sub}</small>` : ''}</div>`;
    };
    const bar = (it) => (it.bar === undefined ? '' : `<div class="mbar${it.bar < 0.3 && it.key ? ' low' : ''}"><i style="width:${Math.round(it.bar * 100)}%"></i></div>`);
    const rows = m.items.map((it, i) => {
      if (it.head) return `<div class="mhd">${it.head}</div>`;
      const th = it.th ? `<i class="th ${it.th}"></i>` : '', chip = it.chip ? `<em class="chip ${it.chip[1]}">${it.chip[0]}</em>` : '';
      if (it.cols) return `<div class="mg mcols${it.five ? ' five' : ''}">${it.five ? '' : '<div class="mgn"></div>'}${it.cols.map((c) => `<div class="mc">${c[0].toUpperCase()}${c.slice(1)}</div>`).join('')}</div>`;
      if (it.note) return `<div class="mnote">${it.note}${bar(it)}</div>`;
      if (!it.cells) return cell(it, it, i, 0, 'mi');
      return `<div class="mg${it.five ? ' five' : ''}${it.hot ? ' hot' : ''}"><div class="mgn${th ? ' pic' : ''}">${th}<div>${it.label}${chip}${it.sub ? `<small>${it.sub}</small>` : ''}${bar(it)}</div></div>${it.cells.map((c, j) => cell(it, c, i, j, 'mc')).join('')}</div>`;
    });
    const f = focused(m);
    const info = (f && (f.info || m.items[m.row].info)) || '';
    // Nelle griglie lo spazio della spiegazione resta anche se è vuota: così i pulsanti non si spostano sotto il mouse.
    const grid = m.items.some((it) => it.cols);
    html =
      `<div class="mtop"><span class="mt">${typeof m.title === 'function' ? m.title() : m.title}</span><span class="mx" data-close>✕</span></div>` +
      (m.head ? `<div class="mstat">${m.head()}</div>` : '') +
      (m.tabs ? `<div class="mtabs${m.onTabs ? ' on' : ''}">${m.tabs().map((t) => `<div class="mtab${t.id === m.tab ? ' now' : ''}" data-tab="${t.id}">${t.icon ? `<i>${t.icon}</i>` : ''}${t.name}${t.badge ? `<b>${t.badge}</b>` : ''}</div>`).join('')}</div>` : '') +
      `<div class="mbody">${rows.join('')}</div>` +
      (m.tabs || grid || info ? `<div class="minfo">${info}</div>` : '') +
      `<div class="mhint">${hint(p)}</div>`;
  }
  if (html === p.menuHtml) return;
  const top = body(p) ? body(p).scrollTop : 0;
  p.menuHtml = html;
  p.menuEl.innerHTML = html;
  p.menuEl.classList.toggle('tablet', !!(m && m.tabs));
  // Aspetto della pagina: 'shop' (vetrina chiara) o 'news' (giornale).
  const look = (m && m.look && m.look(m)) || '';
  for (const l of ['shop', 'news']) p.menuEl.classList.toggle(l, look === l);
  p.menuEl.classList.toggle('wide', !!(m && m.items.some((it) => it.cols)));
  if (body(p)) body(p).scrollTop = top;
}

function hint(p) {
  const key = (a) => buttonName(p, a);
  const move = p.usingPad ? 'Croce o levetta' : p.index === 0 ? 'Mouse o W A S D' : 'Frecce';
  const pages = p.menu.tabs && key('pages') ? ` · ${key('pages')} pagine` : '';
  return `${move} · ${key('interact')} scegli${pages} · ${key('cancel')} chiudi`;
}

// La voce scelta resta visibile; sulla prima si torna in cima, così si vedono i titoli.
function reveal(p) {
  const m = p.menu, b = body(p), el = b && b.querySelector('.sel');
  if (!el) return;
  if (rowsOf(m)[0].i === m.row) b.scrollTop = 0;
  else el.scrollIntoView({ block: 'nearest' });
}

// ---------- comandi ----------
// digit: numero premuto sulla tastiera dal giocatore 1, per saltare a una pagina.
export function menuInput(p, wasPressed, digit = 0) {
  const m = p.menu;
  const v = wasPressed(p, 'down') ? 1 : wasPressed(p, 'up') ? -1 : 0;
  const h = wasPressed(p, 'right') ? 1 : wasPressed(p, 'left') ? -1 : 0;
  if (m.tabs) {
    const ids = m.tabs().map((t) => t.id);
    const step = wasPressed(p, 'next') ? 1 : wasPressed(p, 'prev') ? -1 : m.onTabs ? h : 0;
    if (ids[digit - 1]) return setTab(p, ids[digit - 1]);
    if (step) return setTab(p, ids[(ids.indexOf(m.tab) + step + ids.length) % ids.length], m.onTabs);
  }
  if (v) {
    const rows = rowsOf(m);
    const at = m.onTabs ? -1 : rows.findIndex((r) => r.key === m.key);
    // Le pagine sono una riga in più, sopra la prima.
    const slots = rows.length + (m.tabs ? 1 : 0);
    if (!slots) return;
    const next = m.tabs ? ((at + 1 + v + slots) % slots) - 1 : (at + v + slots) % slots;
    m.onTabs = next < 0;
    if (!m.onTabs) { m.key = rows[next].key; m.row = rows[next].i; }
    renderMenu(p);
    reveal(p);
  } else if (h && !m.onTabs) {
    const r = rowsOf(m).find((x) => x.key === m.key);
    const next = r && r.cols[r.cols.indexOf(m.col) + h];
    if (next === undefined) return;
    m.col = m.want = next;
    renderMenu(p);
  } else if (wasPressed(p, 'interact')) {
    choose(p);
  }
}

export function setTab(p, id, onTabs = false) {
  const m = p.menu;
  m.tab = m.memory.last = id;
  Object.assign(m, { key: null, row: 0, want: 0 }, m.memory[id], { onTabs });
  renderMenu(p);
  body(p).scrollTop = 0;
  reveal(p);
}

// Esegue la voce scelta; sulle pagine scende nella lista.
function choose(p) {
  const m = p.menu, was = m.key;
  if (performance.now() < (m.hold || 0)) return;
  if (m.onTabs) m.onTabs = false;
  else {
    const c = focused(m);
    if (c) c.action();
  }
  renderMenu(p);
  // La voce appena usata non si può più scegliere e si è passati alla prossima: un doppio tocco non deve usare anche quella.
  if (p.menu === m && m.key !== was) m.hold = performance.now() + 450;
}

// ---------- mouse (giocatore 1, mouse.js) ----------
export function hover(p, target) {
  const el = target.closest('[data-r]'), m = p.menu;
  if (!el || !m) return;
  const r = Number(el.dataset.r), c = Number(el.dataset.c);
  if (!m.onTabs && r === m.row && c === m.col) return;
  point(m, r, c);
  renderMenu(p);
}

function point(m, r, c) {
  m.onTabs = false;
  m.row = r;
  m.key = m.items[r].key || `#${r}`;
  m.col = m.want = c;
}

export function click(p, target) {
  if (!p.menu) return;
  if (target.closest('[data-close]')) return closeMenu(p);
  const tab = target.closest('[data-tab]'), el = target.closest('[data-r]');
  if (tab) return setTab(p, tab.dataset.tab);
  if (!el) return;
  point(p.menu, Number(el.dataset.r), Number(el.dataset.c));
  choose(p);
}
