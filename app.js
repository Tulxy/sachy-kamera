import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm';
import * as vision from './vision.js';
import { ENGINES, getEngine } from './engines.js';
import * as account from './account.js';
import * as online from './online.js';
import * as social from './social.js';
import { SUPABASE_URL } from './config.js';
import { initTri, triShown, triResume } from './tri-ui.js';
import { initAdmin, adminShown, checkAdmin } from './admin.js';

const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const FILES = 'abcdefgh';

// ================================================================ konfigurace
const PIECE_CDN = 'https://cdn.jsdelivr.net/gh/lichess-org/lila@master/public/piece/';
const PIECE_SETS = [
  ['kreslene', 'Kreslené'], ['cburnett', 'Klasické'], ['merida', 'Merida'], ['alpha', 'Alpha'], ['california', 'California'],
  ['staunty', 'Staunty'], ['maestro', 'Maestro'], ['cardinal', 'Cardinal'], ['chessnut', 'Chessnut'],
  ['companion', 'Companion'], ['fresca', 'Fresca'], ['gioco', 'Gioco'], ['governor', 'Governor'], ['tatiana', 'Tatiana'],
  ['leipzig', 'Leipzig'], ['kosal', 'Kosal'], ['icpieces', 'IC'], ['riohacha', 'Riohacha'], ['pirouetti', 'Pirouetti'],
  ['spatial', 'Spatial'], ['celtic', 'Celtic'], ['dubrovny', 'Dubrovny'], ['mpchess', 'MPChess'], ['cooke', 'Cooke'],
  ['rhosgfx', 'Rhosgfx'], ['caliente', 'Caliente'], ['anarcandy', 'Anarcandy'], ['fantasy', 'Fantasy'], ['horsey', 'Horsey'],
  ['kiwen-suwi', 'Kiwen-suwi'], ['shapes', 'Tvary'], ['letter', 'Písmena'], ['pixel', 'Pixel'], ['xkcd', 'xkcd'],
  ['unicode', 'Písmo'],
];
const BOARD_CDN = 'https://cdn.jsdelivr.net/gh/lichess-org/lila@master/public/images/board/';
const THEMES = {
  green:  { name: 'Zelená',   light: '#e6eedb', dark: '#5e8f6a' },
  brown:  { name: 'Hnědá',    light: '#f0d9b5', dark: '#b58863' },
  blue:   { name: 'Modrá',    light: '#dee3e6', dark: '#8ca2ad' },
  wood:   { name: 'Dřevo',    light: '#e6c79c', dark: '#a0693e' },
  purple: { name: 'Fialová',  light: '#efefef', dark: '#8877b7' },
  gray:   { name: 'Šedá',     light: '#e0e0e0', dark: '#9a9a9a' },
  coral:  { name: 'Korálová', light: '#f3e4cf', dark: '#c97b63' },
  night:  { name: 'Noc',      light: '#9fa8b5', dark: '#4c5666' },
  ocean:  { name: 'Oceán',    light: '#d9eef0', dark: '#3e8a99' },
  mint:   { name: 'Máta',     light: '#e6f5ec', dark: '#6fb48d' },
  sand:   { name: 'Písek',    light: '#f4e6c8', dark: '#c9a66b' },
  wine:   { name: 'Vínová',   light: '#f0dcdc', dark: '#a85656' },
  pink:   { name: 'Růžová',   light: '#f6e3ea', dark: '#d08aa4' },
  dusk:   { name: 'Soumrak',  light: '#cdc7ea', dark: '#6b5fa8' },
  contrast: { name: 'Kontrast', light: '#f4f4f4', dark: '#585858' },
  wood4:  { name: 'Ořech',    light: '#bd9a64', dark: '#865a36', img: 'wood4.jpg' },
  beech:  { name: 'Buk',      light: '#d8a15a', dark: '#9b5824', img: 'wood.jpg' },
  wood3:  { name: 'Dub',      light: '#bbaf9f', dark: '#835f38', img: 'wood3.jpg' },
  wood2:  { name: 'Tmavé dřevo', light: '#977c4e', dark: '#775d2f', img: 'wood2.jpg' },
  maple:  { name: 'Javor',    light: '#e0be92', dark: '#b56f3b', img: 'maple.jpg' },
  maple2: { name: 'Javor 2',  light: '#ddc096', dark: '#ab775a', img: 'maple2.jpg' },
  horsey: { name: 'Horsey',   light: '#f7ebd8', dark: '#906748', img: 'horsey.jpg' },
  marble: { name: 'Mramor',   light: '#7e9580', dark: '#627961', img: 'marble.jpg' },
  ice:    { name: 'Ledové moře', light: '#e9eff4', dark: '#7f9fbb', img: 'boards/ice.svg' },
  bmarble: { name: 'Modrý mramor', light: '#e6e0d4', dark: '#95a0af', img: 'blue-marble.jpg' },
  blue2:  { name: 'Modrá textura', light: '#8297ad', dark: '#5f768a', img: 'blue2.jpg' },
  canvas: { name: 'Plátno',   light: '#cbcee0', dark: '#73839d', img: 'canvas2.jpg' },
  metal:  { name: 'Kov',      light: '#b0b0b0', dark: '#7b7b7b', img: 'metal.jpg' },
  stone:  { name: 'Kámen',    light: '#a9a9a9', dark: '#878787', img: 'grey.jpg' },
  olive:  { name: 'Oliva',    light: '#aea795', dark: '#847c6a', img: 'olive.jpg' },
  leather: { name: 'Kůže',    light: '#cecec6', dark: '#c18d12', img: 'leather.jpg' },
  plastic: { name: 'Plast',   light: '#f1f6b2', dark: '#59935d', img: 'green-plastic.png' },
  pdiag:  { name: 'Fialové pruhy', light: '#e3d8ee', dark: '#977cb3', img: 'purple-diag.png' },
  pyramid: { name: 'Pyramidy', light: '#edeebf', dark: '#f27575', img: 'pink-pyramid.png' },
  ic:     { name: 'IC',       light: '#ececec', dark: '#c1c18e', img: 'ic.png' },
};
const TIMES = [
  ['none', '∞', 'Bez času'], ['1+0', '1 min', 'Bullet'], ['3+0', '3 min', 'Blitz'], ['3+2', '3 | 2', 'Blitz'],
  ['5+0', '5 min', 'Blitz'], ['10+0', '10 min', 'Rapid'], ['15+10', '15 | 10', 'Rapid'], ['30+0', '30 min', 'Klasika'],
];
const ICON = {
  friend: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M15.5 14.2c3 .2 5.5 2.3 5.5 5.8"/></svg>',
  bot: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V4M9 13h0M15 13h0" stroke-width="2.6"/><path d="M9.5 16.5h5"/></svg>',
  coach: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9l9-4 9 4-9 4Z"/><path d="M7 11v4.5c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V11M21 9v5"/></svg>',
  human: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2.5 19c.4-3 2.6-5 5.5-5s5.1 2 5.5 5M10.5 19c.4-3 2.6-5 5.5-5s5.1 2 5.5 5"/></svg>',
  flame: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.2 3.7-8.3.4 2 1.6 3.1 2.6 3.6C12 7 13 4.5 15 3c-.3 3 3.5 5.6 3.5 10.2C18.5 18 15.8 21 12 21Z"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0Z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 5 13h6l-1 9 8-11h-6Z"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2h4"/></svg>',
  hourglass: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/></svg>',
  globe: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17"/></svg>',
  swords: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l10 10M4 4h4M4 4v4M20 4 10 14M20 4h-4M20 4v4M7 14l3 3M17 14l-3 3M5 19l3-3M19 19l-3-3"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14l11-7Z"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
};
const UNI = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const INSTR = { p: 'pěšcem', n: 'jezdcem', b: 'střelcem', r: 'věží', q: 'dámou', k: 'králem' };
const ACC = { p: 'pěšce', n: 'jezdce', b: 'střelce', r: 'věž', q: 'dámu', k: 'krále' };
const PVAL = { p: 1, n: 3, b: 3, r: 5, q: 9 };

const DEFAULTS = {
  theme: 'ice', pieces: 'staunty', coords: true, dots: true, sound: true, voice: true,
  engine: 'bot', levels: { builtin: 1, stockfish: 3, human: 0, online: 0, bot: 3 }, color: 'w', time: '10+0',
  mode: 'physical', threshold: 20, auto: false, hint: false, rated: true, live: true, coach: false, qtime: '10+0', botThink: true, rvDepth: 'std',
};
const cfg = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem('sachy.settings') || '{}'));
// uložené nastavení ze starší verze nemusí znát úrovně nových soupeřů
cfg.levels = { ...DEFAULTS.levels, ...cfg.levels };
if (!ENGINES[cfg.engine] || cfg.engine === 'builtin') cfg.engine = ENGINES.bot ? 'bot' : 'stockfish';   // vestavěný engine nahradili boti
cfg.levels = { ...DEFAULTS.levels, ...cfg.levels };
const save = () => localStorage.setItem('sachy.settings', JSON.stringify(cfg));

// ================================================================ stav hry
const G = {
  chess: new Chess(), player: 'w', orient: 'w', phase: 'setup',
  engine: cfg.engine, level: cfg.levels[cfg.engine], mode: cfg.mode,
  pending: null, lastMove: null, selected: null, reqId: 0, arrows: [], saved: null, oppName: '', coach: false,
};
const inGame = () => ['player', 'thinking', 'execute'].includes(G.phase);
const opp = c => (c === 'w' ? 'b' : 'w');
const czSan = san => san.replace(/[NBRQK]/g, c => ({ N: 'J', B: 'S', R: 'V', Q: 'D', K: 'K' }[c]));
const moveObj = m => (m.promotion ? { from: m.from, to: m.to, promotion: m.promotion } : { from: m.from, to: m.to });
const LOCAL_PIECES = ['kreslene'];   // sady figurek uložené přímo v aplikaci
const pieceUrl = (c, t, set = cfg.pieces) => LOCAL_PIECES.includes(set) ? `pieces/${set}/${c}${t.toUpperCase()}.png` : `${PIECE_CDN}${set === 'unicode' ? 'cburnett' : set}/${c}${t.toUpperCase()}.svg`;

// ================================================================ zvuk a hlas
let actx;
function tone(freq, dur, type = 'triangle', vol = 0.15, when = 0) {
  if (!cfg.sound) return;
  actx ||= new (window.AudioContext || window.webkitAudioContext)();
  const t = actx.currentTime + when;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(actx.destination);
  o.start(t); o.stop(t + dur);
}
function moveSound(mv) {
  if (/[+#]/.test(mv.san)) { tone(660, 0.12); tone(880, 0.16, 'triangle', 0.12, 0.08); }
  else if (mv.captured) { tone(190, 0.1, 'square', 0.07); tone(130, 0.12, 'square', 0.06, 0.04); }
  else tone(320, 0.07, 'triangle', 0.22);
}
function say(text) {
  if (!cfg.voice || !('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'cs-CZ';
  const v = speechSynthesis.getVoices().find(v => v.lang?.toLowerCase().startsWith('cs'));
  if (v) u.voice = v;
  u.rate = 0.95;
  speechSynthesis.speak(u);
}
function describe(mv) {
  let t;
  if (mv.flags.includes('k')) t = 'Počítač dělá malou rošádu';
  else if (mv.flags.includes('q')) t = 'Počítač dělá velkou rošádu';
  else {
    t = `Počítač táhne ${INSTR[mv.piece]} z ${mv.from} na ${mv.to}`;
    if (mv.captured) t += `, bere ${ACC[mv.captured]}`;
    if (mv.promotion) t += `, proměna na ${ACC[mv.promotion]}`;
  }
  if (mv.san.includes('#')) t += ', šach mat';
  else if (mv.san.includes('+')) t += ', šach';
  return t;
}

// ================================================================ hodiny
const CK = { enabled: false, inc: 0, t: { w: 0, b: 0 }, running: null, last: 0 };
function clockSetup() {
  CK.running = null;
  if (cfg.time === 'none') CK.enabled = false;
  else {
    const [m, s] = cfg.time.split('+').map(Number);
    CK.enabled = true; CK.inc = s * 1000; CK.t = { w: m * 60000, b: m * 60000 };
  }
  renderClocks();
}
function clockStart(c) {
  clockStop(false);
  if (!CK.enabled) return;
  CK.running = c; CK.last = performance.now();
  renderClocks();
}
function clockStop(addInc) {
  if (!CK.running) return;
  CK.t[CK.running] -= performance.now() - CK.last;
  if (addInc) CK.t[CK.running] += CK.inc;
  CK.running = null;
  renderClocks();
}
setInterval(() => {
  if (!CK.running) return;
  const now = performance.now();
  CK.t[CK.running] -= now - CK.last;
  CK.last = now;
  if (CK.t[CK.running] <= 0) {
    CK.t[CK.running] = 0;
    const loser = CK.running;
    CK.running = null;
    onFlag(loser);
  }
  renderClocks();
}, 100);
function fmt(ms) {
  ms = Math.max(0, ms);
  const s = ms / 1000;
  if (s < 20) return `0:${String(Math.floor(s)).padStart(2, '0')}.${Math.floor((s % 1) * 10)}`;
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}
function renderClocks() {
  const pos = { [G.orient]: 'clockBottom', [opp(G.orient)]: 'clockTop' };
  for (const c of ['w', 'b']) {
    const el = $(pos[c]);
    el.classList.toggle('off', !CK.enabled);
    el.classList.toggle('on', CK.running === c);
    el.classList.toggle('low', CK.enabled && CK.t[c] < 20000);
    el.textContent = CK.enabled ? fmt(CK.t[c]) : '';
  }
}

// ================================================================ šachovnice
const boardEl = $('board');
let sqEls = {};

function buildBoard() {
  boardEl.innerHTML = '';
  sqEls = {};
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const r = G.orient === 'w' ? 7 - row : row;
    const f = G.orient === 'w' ? col : 7 - col;
    const sq = FILES[f] + (r + 1);
    const d = document.createElement('div');
    d.className = 'sq ' + ((r + f) % 2 ? 'l' : 'd');
    d.dataset.sq = sq;
    if (cfg.coords && col === 0) d.insertAdjacentHTML('beforeend', `<span class="co r">${r + 1}</span>`);
    if (cfg.coords && row === 7) d.insertAdjacentHTML('beforeend', `<span class="co f">${FILES[f]}</span>`);
    boardEl.appendChild(d);
    sqEls[sq] = d;
  }
  render();
}

function setPieceLook(el, p) {
  el.className = 'piece';
  if (cfg.pieces === 'unicode') {
    el.style.backgroundImage = '';
    el.textContent = UNI[p.type] + '\uFE0E';
    el.classList.add(p.color === 'w' ? 'uw' : 'ub');
  } else {
    el.textContent = '';
    el.style.backgroundImage = `url(${pieceUrl(p.color, p.type)})`;
  }
}

function render() {
  const g = G.chess;
  const targets = new Map();
  if (G.selected && cfg.dots) {
    for (const m of g.moves({ square: G.selected, verbose: true })) targets.set(m.to, !!m.captured);
  }
  let checkSq = null;
  if (g.inCheck()) {
    for (const row of g.board()) for (const p of row) if (p && p.type === 'k' && p.color === g.turn()) checkSq = p.square;
  }
  for (const sq in sqEls) {
    const el = sqEls[sq];
    el.classList.remove('hl', 'pend', 'sel', 'dot', 'ring', 'check', 'pre');
    if (G.lastMove && (sq === G.lastMove.from || sq === G.lastMove.to)) el.classList.add('hl');
    if (G.premove && (sq === G.premove.from || sq === G.premove.to)) el.classList.add('pre');
    if (G.pending && (sq === G.pending.from || sq === G.pending.to)) el.classList.add('pend');
    if (sq === G.selected) el.classList.add('sel');
    if (targets.has(sq)) el.classList.add(targets.get(sq) ? 'ring' : 'dot');
    if (sq === checkSq) el.classList.add('check');
    const p = g.get(sq);
    let pe = el.querySelector('.piece');
    if (p) {
      if (!pe) { pe = document.createElement('div'); el.appendChild(pe); }
      setPieceLook(pe, p);
    } else if (pe) pe.remove();
  }
  animateLast();
  placeMark();
  drawArrow();
  renderBars();
}
// plynulý posun figurky při tahu (ne při tažení myší, to už je na místě)
let animKey = '';
function animateLast() {
  const m = G.lastMove, key = m ? m.from + m.to + G.chess.fen() : '';
  if (key === animKey) return;
  animKey = key;
  if (!m || G.noAnim || !sqEls[m.from] || !sqEls[m.to]) { G.noAnim = false; return; }
  const pe = sqEls[m.to].querySelector('.piece');
  if (!pe) return;
  const a = sqEls[m.from].getBoundingClientRect(), b = sqEls[m.to].getBoundingClientRect();
  pe.style.transition = 'none';
  pe.style.transform = `translate(${a.left - b.left}px, ${a.top - b.top}px)`;
  pe.style.zIndex = 3;
  void pe.offsetWidth;                     // vynutí výchozí polohu, pak animace na místo
  pe.style.transition = 'transform .18s ease-out';
  pe.style.transform = '';
  setTimeout(() => { pe.style.zIndex = ''; pe.style.transition = ''; }, 220);
}

function drawArrow() {
  const svg = $('arrows');
  if (DRAW.fen !== G.chess.fen()) { DRAW.arrows = []; DRAW.marks = []; DRAW.fen = G.chess.fen(); }   // nová pozice = čistá deska
  const list = [...(G.pending ? [{ from: G.pending.from, to: G.pending.to, color: 'rgba(255,170,0,.85)' }] : G.arrows), ...DRAW.arrows];
  const c = sq => {
    const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1;
    const col = G.orient === 'w' ? f : 7 - f, row = G.orient === 'w' ? 7 - r : r;
    return [col * 100 + 50, row * 100 + 50];
  };
  svg.innerHTML = list.map(({ from, to, color }) => {
    const [x1, y1] = c(from), [x2, y2] = c(to);
    const a = Math.atan2(y2 - y1, x2 - x1), head = 42;
    const tx = x2 - Math.cos(a) * 12, ty = y2 - Math.sin(a) * 12;
    const ex = tx - Math.cos(a) * head * 0.8, ey = ty - Math.sin(a) * head * 0.8;
    const l = [tx - head * Math.cos(a - 0.55), ty - head * Math.sin(a - 0.55)];
    const r = [tx - head * Math.cos(a + 0.55), ty - head * Math.sin(a + 0.55)];
    return `<line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="${color}" stroke-width="18" stroke-linecap="round"/>
    <polygon points="${tx},${ty} ${l} ${r}" fill="${color}"/>`;
  }).join('') + DRAW.marks.map(({ sq, color }) => { const [x, y] = c(sq); return `<circle cx="${x}" cy="${y}" r="44" fill="none" stroke="${color}" stroke-width="7"/>`; }).join('');
}

// ---------------------------------------------------------------- vlastní šipky a kroužky (pravé tlačítko myši)
// Táhnout pravým tlačítkem z pole na pole = šipka, klik pravým na pole = kroužek. Znovu to samé = smazat.
// Barva: bez klávesy červená, Shift zelená, Alt modrá, Ctrl/Cmd žlutá. Levý klik nebo nový tah kresbu smaže.
const DRAW = { arrows: [], marks: [], fen: null, from: null, pen: false };
// tužka: na dotykové obrazovce (nebo levým tlačítkem) se místo tahů kreslí – táhnout = šipka, klepnout = kroužek
function setPen(on) {
  DRAW.pen = on;
  document.querySelectorAll('.pen-btn').forEach(b => b.classList.toggle('on', on));
  boardEl.classList.toggle('pen', on);
  if (on) { G.selected = null; render(); }
}
document.querySelectorAll('.pen-btn').forEach(b => b.onclick = () => setPen(!DRAW.pen));
const drawColor = e => e.shiftKey ? 'rgba(129,182,76,.85)' : e.altKey ? 'rgba(72,144,226,.85)' : (e.ctrlKey || e.metaKey) ? 'rgba(240,192,58,.9)' : 'rgba(229,72,77,.82)';
function drawToggle(from, to, color) {
  if (from === to) {
    const i = DRAW.marks.findIndex(m => m.sq === from);
    if (i >= 0 && DRAW.marks[i].color === color) DRAW.marks.splice(i, 1);
    else { if (i >= 0) DRAW.marks.splice(i, 1); DRAW.marks.push({ sq: from, color }); }
  } else {
    const i = DRAW.arrows.findIndex(a => a.from === from && a.to === to);
    if (i >= 0 && DRAW.arrows[i].color === color) DRAW.arrows.splice(i, 1);
    else { if (i >= 0) DRAW.arrows.splice(i, 1); DRAW.arrows.push({ from, to, color }); }
  }
  DRAW.fen = G.chess.fen();
  drawArrow();
}
function drawClear() { if (DRAW.arrows.length || DRAW.marks.length) { DRAW.arrows = []; DRAW.marks = []; drawArrow(); } }

function capturedHTML(c) {
  const cnt = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  for (const row of G.chess.board()) for (const p of row) if (p && p.type !== 'k') cnt[p.color][p.type]++;
  const init = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const o = opp(c);
  let html = '';
  for (const t of ['p', 'b', 'n', 'r', 'q']) {
    const missing = Math.max(0, init[t] - cnt[o][t]);
    for (let i = 0; i < missing; i++) {
      html += cfg.pieces === 'unicode' ? `<span class="u">${UNI[t]}</span>` : `<img src="${pieceUrl(o, t)}" alt="">`;
    }
  }
  const mat = x => Object.entries(cnt[x]).reduce((s, [t, n]) => s + PVAL[t] * n, 0);
  const diff = mat(c) - mat(o);
  if (diff > 0) html += `<b>+${diff}</b>`;
  return html;
}

// kdo je na tahu: podbarvená lišta a štítek „Na tahu“ (jen během partie)
function markTurn() {
  const turn = inGame() ? G.chess.turn() : null;
  $('barBottom').classList.toggle('turn', turn === G.orient);
  $('barTop').classList.toggle('turn', !!turn && turn !== G.orient);
}
function renderBars() {
  markTurn();
  const human = G.engine === 'human', net = G.engine === 'online';
  const lvl = ENGINES[G.engine].levels[G.level] || ENGINES[G.engine].levels[0];
  for (const [pos, color] of [['Bottom', G.orient], ['Top', opp(G.orient)]]) {
    const me = human || color === G.player;
    const rt = net && OL.game ? OL.game[color === 'w' ? 'white_rating' : 'black_rating'] : null;
    $('name' + pos).innerHTML = G.record ? (color === G.player ? 'Ty' : esc(G.record.name))
      : human ? (color === 'w' ? 'Bílý' : 'Černý')
      : me ? `Ty${rt ? ` <small>${rt}</small>` : ''}` : net ? `${esc(G.oppName || 'Soupeř')} <small>${rt ? rt + ' · ' : ''}online</small>`
      : G.engine === 'bot' ? `${esc(lvl.name)} <small>${lvl.elo} · bot</small>`
      : `${ENGINES[G.engine].title} <small>${lvl.name} · ${lvl.elo}</small>`;
    const av = $('av' + pos);
    av.innerHTML = me ? '' : net ? ICON.globe : G.engine === 'bot' ? botAvatar(lvl) : ICON.bot;
    av.style.backgroundImage = me ? `url(${pieceUrl(color, 'k')})` : '';
    $('caps' + pos).innerHTML = G.phase === 'edit' || G.startFen ? '' : capturedHTML(color);
  }
  renderClocks();
}

// ---------------------------------------------------------------- tahání myší / dotykem
let drag = null;
// Předtah: během soupeřova tahu si naplánuješ svůj tah, zahraje se hned, jak soupeř táhne (pokud je pořád možný).
// Jen na obrazovce a proti počítači nebo online soupeři. Zrušení: pravé tlačítko nebo klepnutí jinam.
const canPremove = () => G.phase === 'thinking' && G.mode === 'screen' && G.engine !== 'human' && G.chess.turn() !== G.player;
function setPremove(from, to) {
  const p = G.chess.get(from);
  G.premove = p && p.color === G.player && from !== to ? { from, to } : null;
  G.selected = null;
  render();
}
boardEl.addEventListener('contextmenu', e => e.preventDefault());   // pravé tlačítko kreslí šipky
boardEl.addEventListener('pointerdown', e => {
  if (G.phase === 'edit') { if (e.button === 0) edClick(e); return; }
  if (e.button === 2 || (DRAW.pen && e.button === 0)) {
    if (e.button === 2 && (G.premove || (G.selected && canPremove()))) { G.premove = null; G.selected = null; render(); return; }   // zrušení předtahu jako dřív
    const s0 = e.target.closest('.sq');
    if (s0) { DRAW.from = s0.dataset.sq; try { boardEl.setPointerCapture(e.pointerId); } catch { /* bez capture */ } }
    return;
  }
  if (e.button === 0) drawClear();
  const pre = canPremove();
  if (e.button !== 0 || (G.phase !== 'player' && !pre)) return;
  const sqEl = e.target.closest('.sq');
  if (!sqEl) return;
  const sq = sqEl.dataset.sq;
  if (pre) {
    if (G.selected && G.selected !== sq && G.chess.get(sq)?.color !== G.player) { setPremove(G.selected, sq); return; }
  } else if (G.selected && G.selected !== sq && tryMove(G.selected, sq)) return;
  const p = G.chess.get(sq);
  if (!p || p.color !== (pre ? G.player : G.chess.turn())) { G.selected = null; if (pre) G.premove = null; render(); return; }
  if (pre) G.premove = null;
  const wasSelected = G.selected === sq;
  G.selected = sq;
  render();
  const pe = sqEl.querySelector('.piece');
  const size = sqEl.getBoundingClientRect().width;
  const ghost = document.createElement('div');
  ghost.className = 'ghost ' + [...pe.classList].filter(c => c !== 'piece').join(' ');
  ghost.style.cssText = `width:${size}px;height:${size}px;font-size:${size * 0.78}px;background-image:${pe.style.backgroundImage}`;
  ghost.textContent = pe.textContent;
  document.body.appendChild(ghost);
  pe.classList.add('ghost-src');
  drag = { from: sq, ghost, pe, size, wasSelected, moved: false, x0: e.clientX, y0: e.clientY };
  moveGhost(e);
  boardEl.setPointerCapture(e.pointerId);
});
function moveGhost(e) {
  drag.ghost.style.left = e.clientX - drag.size / 2 + 'px';
  drag.ghost.style.top = e.clientY - drag.size / 2 + 'px';
}
boardEl.addEventListener('pointermove', e => {
  if (!drag) return;
  if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 4) drag.moved = true;
  moveGhost(e);
});
boardEl.addEventListener('pointerup', e => {
  if (DRAW.from) {
    const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq');
    if (t && boardEl.contains(t)) drawToggle(DRAW.from, t.dataset.sq, e.button === 2 ? drawColor(e) : 'rgba(229,72,77,.82)');
    DRAW.from = null;
    return;
  }
  if (!drag) return;
  const d = drag;
  drag = null;
  d.ghost.remove();
  d.pe.classList.remove('ghost-src');
  const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq');
  if (t && t.dataset.sq !== d.from && canPremove()) { setPremove(d.from, t.dataset.sq); return; }
  if (t && t.dataset.sq !== d.from) { G.noAnim = true; if (!tryMove(d.from, t.dataset.sq)) { G.noAnim = false; G.selected = null; render(); } return; }
  if (!d.moved && d.wasSelected) { G.selected = null; render(); }
});
boardEl.addEventListener('pointercancel', () => {
  DRAW.from = null;
  if (!drag) return;
  drag.ghost.remove(); drag.pe.classList.remove('ghost-src'); drag = null;
});

function tryMove(from, to) {
  const m = G.chess.moves({ square: from, verbose: true }).find(x => x.to === to && (!x.promotion || x.promotion === 'q'));
  if (!m) return false;
  playerMove(m);
  return true;
}

// ================================================================ průběh hry
function setStatus(main, sub = '', warn = false) {
  $('status').textContent = main;
  $('status').classList.toggle('warn', warn);
  $('hint').textContent = sub;
}
function setPhase(p) {
  G.phase = p;
  markTurn();
  if (p !== 'thinking' && p !== 'player') G.premove = null;
  const b = $('confirm');
  b.hidden = !(G.mode === 'physical' && (p === 'player' || p === 'execute'));
  b.innerHTML = p === 'execute' ? `Tah ${G.engine === 'online' ? 'soupeře' : 'počítače'} proveden <kbd>mezerník</kbd>`
    : G.engine === 'human' ? 'Tah zahrán <kbd>mezerník</kbd>' : 'Zahrál jsem <kbd>mezerník</kbd>';
  $('reviewBtn').disabled = !(p === 'over' || (G.engine === 'human' && p === 'player'));
  $('hintRow').hidden = !(liveOn() && inGame());
  $('liveRow').hidden = G.engine === 'online' || !inGame();
  $('optLive2').checked = cfg.live !== false;
  $('undo').hidden = G.engine === 'online';
  $('resign').hidden = !!G.free;
  $('resign').querySelector('span').textContent = G.record ? 'Konec' : 'Vzdát';
  $('resign').title = G.record ? 'Zapsat výsledek partie' : 'Vzdát';
  $('sanRow').hidden = !(G.engine === 'human' && !G.free && (p === 'player' || p === 'execute'));
  if (p !== 'player' && p !== 'thinking') $('recEnd').hidden = true;
  $('editBtn').hidden = !(G.free && (inGame() || p === 'over'));
  $('drawBtn').hidden = !(G.engine === 'online' && inGame());
  if (G.engine !== 'online' || !inGame()) $('onlineBar').hidden = true;
  liveAnalysis();
  renderChallengeBar();
  renderReact();
}
function showLive(on) {
  $('review').hidden = true;
  $('editor').hidden = true;
  $('setup').hidden = on;
  $('live').hidden = !on;
  placeVideo();
}

function startGame() {
  if (cfg.engine === 'online') { onlineCreate(); return; }
  if (cfg.engine === 'human' && cfg.record && !$('navAdmin').hidden && $('recRated').checked && !(+$('recOppRating').value >= 100 && +$('recOppRating').value <= 3500)) {
    toast('Zadej rating soupeře (100–3500), nebo vypni Hodnocená partie.'); $('recOppRating').focus(); return;
  }
  const c = cfg.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : cfg.color;
  Object.assign(G, {
    chess: new Chess(), player: c, orient: c, engine: cfg.engine, level: cfg.levels[cfg.engine], mode: cfg.mode,
    pending: null, lastMove: null, selected: null, premove: null, arrows: [], saved: null, free: false, startFen: null, record: null,
    coach: !!cfg.coach && isBotEngine(cfg.engine), helped: !!cfg.coach && isBotEngine(cfg.engine), undid: false, botTalk: -9,
    opening: isBotEngine(cfg.engine) ? OPENINGS.find(o => o.id === cfg.opening) || null : null, openLeft: false,
    record: cfg.engine === 'human' && cfg.record ? { name: ($('recOpp').value.trim() || 'Anonym').replace(/["\\\[\]]/g, '').slice(0, 40),
      oppRating: !$('navAdmin').hidden && $('recRated').checked ? +$('recOppRating').value || null : null } : null,
  });
  G.reqId++;
  clearCandidates();
  $('result').hidden = true;
  clockSetup();
  showLive(true);
  if (G.mode === 'physical') vision.setReference();
  buildBoard();
  renderMoves();
  if (G.engine === 'human') {
    getEngine('analysis').init().catch(() => {});
    tone(520, 0.1); tone(780, 0.14, 'triangle', 0.12, 0.09);
    say('Nová hra dvou hráčů. Začíná bílý.');
    toPlayer();
    return;
  }
  if (G.engine === 'stockfish' || (G.engine === 'bot' && ENGINES.bot.levels[G.level]?.use === 'stockfish')) {
    getEngine('stockfish').init().catch(() =>
      setStatus('Stockfish se nepodařilo načíst', 'Při prvním použití je potřeba internet. Zvol slabšího bota (do 1300), nebo to zkus znovu.', true));
  }
  tone(520, 0.1); tone(780, 0.14, 'triangle', 0.12, 0.09);
  if (G.engine === 'bot') setTimeout(() => botSay(ENGINES.bot.levels[G.level]?.hi), 300);
  if (c === 'w') { say('Nová hra. Hraješ bílými.'); toPlayer(); }
  else { say('Nová hra. Hraješ černými.'); engineTurn(); }
}

// ================================================================ volná deska a editor pozice
// Hraješ za obě strany, bez hodin a bez ukládání do historie. Pozici si můžeš libovolně postavit.
const START_FEN = new Chess().fen();
const ED = { piece: 'wp', turn: 'w', prev: null };
function startFree(fen = START_FEN, keepOrient = false) {
  let c;
  try { c = new Chess(fen); } catch { return false; }
  Object.assign(G, {
    chess: c, player: c.turn(), orient: keepOrient ? G.orient : 'w', engine: 'human', level: 0, mode: 'screen',
    pending: null, lastMove: null, selected: null, premove: null, arrows: [], saved: null,
    coach: false, helped: false, undid: false, free: true, startFen: fen === START_FEN ? null : fen, record: null,
  });
  G.reqId++;
  clearCandidates();
  $('result').hidden = true;
  CK.enabled = false; CK.running = null; renderClocks();
  showLive(true);
  buildBoard();
  renderMoves();
  if (!checkEnd()) { toPlayer(); setStatus(`Volná deska · na tahu ${c.turn() === 'w' ? 'bílý' : 'černý'}`, 'Táhni za obě strany. Tlačítko Pozice otevře editor.'); }
  return true;
}
function initEditor() {
  const P = ['k', 'q', 'r', 'b', 'n', 'p'];
  $('edPal').innerHTML = ['w', 'b'].map(c => P.map(t => `<button type="button" data-p="${c}${t}" title="${c === 'w' ? 'Bílý' : 'Černý'} ${{ k: 'král', q: 'dáma', r: 'věž', b: 'střelec', n: 'jezdec', p: 'pěšec' }[t]}"
      style="background-image:url(${pieceUrl(c, t)})"></button>`).join('')).join('')
    + '<button type="button" data-p="x" class="ed-erase" title="Gumovat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
  $('edPal').onclick = e => { const b = e.target.closest('[data-p]'); if (b) { ED.piece = b.dataset.p; edSync(); } };
  $('edTurn').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { ED.turn = b.dataset.t; edSync(); } };
  $('edStart').onclick = () => { G.chess = new Chess(); ED.turn = 'w'; edSync(true); };
  $('edClear').onclick = () => { G.chess = new Chess(); G.chess.clear(); edSync(true); };
  $('edFlip').onclick = () => { G.orient = opp(G.orient); buildBoard(); };
  $('edFenLoad').onclick = () => {
    try { G.chess = new Chess($('edFen').value.trim()); ED.turn = G.chess.turn(); edSync(true); $('edMsg').textContent = ''; }
    catch { $('edMsg').textContent = 'Tohle není platný FEN.'; $('edMsg').className = 'small err'; }
  };
  $('edPlay').onclick = () => {
    const err = edCheck(edFen());
    if (err) { $('edMsg').textContent = err; $('edMsg').className = 'small err'; return; }
    ED.prev = null;
    startFree(edFen(), true);
  };
  $('edBack').onclick = () => {
    const p = ED.prev;
    ED.prev = null;
    if (!p) { toSetup(); return; }
    Object.assign(G, { chess: p.chess, lastMove: p.lastMove, startFen: p.startFen, free: true });
    showLive(true); buildBoard(); renderMoves();
    if (!checkEnd()) toPlayer();
  };
}
function openEditor(fromGame) {
  G.reqId++;
  ED.prev = fromGame ? { chess: G.chess, lastMove: G.lastMove, startFen: G.startFen } : null;
  const fen = G.chess.fen();
  G.chess = new Chess(fen);
  ED.turn = G.chess.turn();
  Object.assign(G, { lastMove: null, selected: null, premove: null, arrows: [], pending: null, mark: null });
  $('result').hidden = true;
  setPhase('edit');
  $('setup').hidden = true; $('live').hidden = true; $('review').hidden = true; $('editor').hidden = false;
  $('edMsg').textContent = '';
  setStatus('Editor pozice');
  buildBoard();
  edSync();
}
// FEN z rozestavění na desce: strana na tahu z editoru, rošády podle toho, jestli král a věže stojí na výchozích polích
function edFen() {
  const g = G.chess, at = (sq, c, t) => { const p = g.get(sq); return p && p.color === c && p.type === t; };
  let cs = (at('e1', 'w', 'k') ? (at('h1', 'w', 'r') ? 'K' : '') + (at('a1', 'w', 'r') ? 'Q' : '') : '')
    + (at('e8', 'b', 'k') ? (at('h8', 'b', 'r') ? 'k' : '') + (at('a8', 'b', 'r') ? 'q' : '') : '');
  return `${g.fen().split(' ')[0]} ${ED.turn} ${cs || '-'} - 0 1`;
}
function edCheck(fen) {
  const board = fen.split(' ')[0], cnt = ch => board.split(ch).length - 1;
  if (cnt('K') !== 1 || cnt('k') !== 1) return 'Na desce musí být právě jeden bílý a jeden černý král.';
  const rows = board.split('/');
  if (/p/i.test(rows[0] + rows[7])) return 'Pěšec nemůže stát na první ani poslední řadě.';
  try {
    new Chess(fen);
    const other = fen.replace(/ [wb] /, ` ${ED.turn === 'w' ? 'b' : 'w'} `);
    if (new Chess(other).inCheck()) return `${ED.turn === 'w' ? 'Černý' : 'Bílý'} je v šachu, i když není na tahu. Taková pozice nemůže nastat.`;
  } catch { return 'Tahle pozice není platná.'; }
  return '';
}
function edSync(rebuild) {
  document.querySelectorAll('#edPal [data-p]').forEach(b => b.classList.toggle('on', b.dataset.p === ED.piece));
  document.querySelectorAll('#edTurn [data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === ED.turn));
  $('edFen').value = edFen();
  if (rebuild) render();
}
function edClick(e) {
  const sqEl = e.target.closest('.sq');
  if (!sqEl) return;
  const sq = sqEl.dataset.sq, g = G.chess, cur = g.get(sq);
  if (ED.piece === 'x' || (cur && cur.color + cur.type === ED.piece)) g.remove(sq);
  else {
    const [color, type] = ED.piece;
    if (type === 'k') for (const row of g.board()) for (const p of row) if (p && p.type === 'k' && p.color === color) g.remove(p.square);
    if (cur) g.remove(sq);
    g.put({ type, color }, sq);
  }
  render();
  edSync();
}

function toPlayer() {
  setPhase('player');
  const pm = G.premove;
  G.premove = null;
  if (pm) {
    if (G.selected === pm.from) G.selected = null;
    const m = G.chess.moves({ square: pm.from, verbose: true }).find(x => x.to === pm.to && (!x.promotion || x.promotion === 'q'));
    if (m) { setTimeout(() => { if (G.phase === 'player' && G.chess.get(m.from)?.color === G.player) { G.noAnim = true; tryMove(m.from, m.to) || render(); } }, 60); }
    else render();
  }
  const turn = G.chess.turn();
  clockStart(turn);
  const who = G.record ? (turn === G.player ? 'Na tahu: ty' : `Na tahu: ${G.record.name}`)
    : G.engine === 'human' ? `Na tahu: ${turn === 'w' ? 'bílý' : 'černý'}` : 'Jsi na tahu';
  if (G.mode === 'physical') {
    setStatus(who, vision.ready()
      ? 'Zahraj tah na šachovnici a zmáčkni mezerník.'
      : 'Kamera není nastavená – nastav ji v záložce Kamera, nebo táhni myší.');
  } else setStatus(who, matchMedia('(pointer: coarse)').matches ? 'Táhni figurkou prstem, nebo klepni odkud → kam.' : 'Táhni figurkou myší, nebo klikni odkud → kam.');
  openingStatus(who);
}

// ---------------------------------------------------------------- nacvičování zahájení v partii s botem
// Bot hraje tahy z vybraného zahájení, dokud hráč drží teorii; hráči se ukazuje, který tah je na řadě.
function theoryLeft() {
  const o = G.opening;
  if (!o || G.openLeft || !isBotEngine(G.engine) || G.startFen) return null;
  const line = o.moves.split(' '), h = G.chess.history();
  if (h.length >= line.length) return null;
  for (let i = 0; i < h.length; i++) if (h[i] !== line[i]) {
    G.openLeft = true;
    toast(`Opustil jsi teorii zahájení ${o.name} – teď se hraje volně.`);
    return null;
  }
  return line[h.length];
}
function theoryMove() {
  const san = theoryLeft();
  if (!san) return null;
  try { const m = new Chess(G.chess.fen()).move(san); return { from: m.from, to: m.to, promotion: m.promotion }; } catch { return null; }
}
function openingStatus(who) {
  const o = G.opening;
  if (!o || G.phase !== 'player' || !isBotEngine(G.engine)) return;
  const san = theoryLeft(), line = o.moves.split(' '), n = G.chess.history().length;
  if (san) setStatus(who, `${o.name}: teď se hraje ${czSan(san)} (tah ${Math.floor(n / 2) + 1} z ${Math.ceil(line.length / 2)}).`);
  else if (!G.openLeft && n >= line.length && n < line.length + 2) setStatus(who, `Zahájení ${o.name} máš za sebou, dál se hraje volně.`);
}

function playerMove(m, snap, alts) {
  if (G.phase !== 'player') return;
  clearCandidates();
  const ply = G.chess.history().length;
  let mv;
  try { mv = G.chess.move(moveObj(m)); } catch { return; }
  G.lastMove = mv; G.selected = null; G.arrows = [];
  clockStop(true);
  moveSound(mv);
  if (G.mode === 'physical') vision.setReference(snap);
  render(); renderMoves();
  // tah poznaný kamerou jde opravit jedním klepnutím, dokud soupeř neodehraje
  if (alts && G.engine !== 'online') showFix(mv, ply, snap, alts);
  if (G.engine === 'online') onlineSend(mv);
  if (checkEnd()) return;
  if (G.engine === 'human') toPlayer();
  else if (G.engine === 'online') waitOpponent();
  else engineTurn();
}

// Kolik by nad tahem přemýšlel člověk: podle zbývajícího času, fáze partie a složitosti pozice
function botThinkMs(fen, me, mv) {
  const g = new Chess(fen), legal = g.moves().length, moveNo = Math.floor(G.chess.history().length / 2) + 1;
  let t = CK.enabled ? CK.t[me] / Math.max(20, 42 - moveNo * 0.5) + CK.inc * 0.8 : 2400;
  t *= moveNo <= 5 ? 0.15 : moveNo <= 10 ? 0.45 : 1;          // zahájení se hraje rychle „z hlavy“
  const lm = G.lastMove;
  if (legal <= 2) t *= 0.25;                                   // skoro jediný tah
  else if (lm?.captured && mv.to === lm.to) t *= 0.35;         // braní zpět
  if (g.inCheck()) t *= 0.8;
  if (legal > 35) t *= 1.25;
  t *= Math.exp((Math.random() - 0.5) * 1.1);                  // někdy rychleji, někdy déle
  if (CK.enabled) t = Math.min(t, CK.t[me] * 0.12);
  return Math.max(350, Math.min(t, CK.enabled ? 60000 : 6000));
}

async function engineTurn() {
  setPhase('thinking');
  const me = opp(G.player);
  clockStart(me);
  setStatus(G.engine === 'bot' ? `${ENGINES.bot.levels[G.level]?.name || 'Bot'} přemýšlí…` : 'Počítač přemýšlí…');
  const id = ++G.reqId, fen = G.chess.fen();
  const maxTime = CK.enabled ? Math.max(80, CK.t[me] / 30 + CK.inc * 0.7) : undefined;
  const t0 = performance.now();
  let move = theoryMove();
  if (!move) try { move = await getEngine(G.engine).bestMove(fen, G.level, maxTime); }
  catch (e) { if (id === G.reqId) setStatus('Engine selhal', String(e?.message || e), true); return; }
  if (cfg.botThink && move && id === G.reqId) {
    let guess = null;
    try { guess = new Chess(fen).move(move); } catch { /* níže */ }
    const wait = (guess ? botThinkMs(fen, me, guess) : 0) - (performance.now() - t0);
    if (wait > 0) await sleep(wait);
  } else if (G.mode === 'screen') { const wait = 350 - (performance.now() - t0); if (wait > 0) await sleep(wait); }
  if (id !== G.reqId || G.phase !== 'thinking' || !move) return;
  clockStop(true);
  let mv;
  const after = new Chess(fen);
  try { mv = after.move(move); } catch { setStatus('Engine vrátil neplatný tah', '', true); return; }
  botReact(mv, after.fen());
  if (G.mode === 'screen') { commitEngineMove(mv); return; }
  G.pending = mv;
  setPhase('execute');
  render();
  const text = describe(mv);
  setStatus(`Počítač: ${czSan(mv.san)}`, `${text}. Proveď tah na šachovnici a zmáčkni mezerník.`);
  tone(880, 0.09, 'sine', 0.12);
  say(text + '.');
}

function commitEngineMove(mv, snap) {
  clearCandidates();
  G.lastMove = G.chess.move(moveObj(mv));
  G.pending = null;
  moveSound(G.lastMove);
  navigator.vibrate?.(25);                      // na telefonu jemné zavibrování po tahu soupeře
  if (G.mode === 'physical') vision.setReference(snap);
  render(); renderMoves();
  if (checkEnd()) return;
  toPlayer();
}

// Mezerník / tlačítko: porovná obraz z kamery s předchozím stavem
function confirmMove(auto = false, snap = null) {
  if (G.mode !== 'physical') return;
  const thr = cfg.threshold;
  if (G.phase === 'player') {
    if (!vision.ready() || !vision.hasReference()) {
      if (!auto) setStatus('Kamera není připravená', 'Nastav kameru v záložce Kamera, nebo táhni myší na desce.', true);
      return;
    }
    snap ||= vision.snapshot();
    const per = vision.diffFromReference(snap);
    if (per.filter(v => v > thr).length < 1) {
      if (!auto) setStatus('Nevidím žádný tah', 'Zkontroluj kameru nebo zvyš citlivost. Tah můžeš zadat i myší.', true);
      return;
    }
    const ranked = vision.rankMoves(G.chess, per, thr);
    const [b1, b2] = ranked;
    const altsOf = m => ranked.filter(x => x.m !== m && x.score > -thr * 4).slice(0, 3).map(x => x.m);
    if (b1 && b1.score > 0 && (!b2 || b1.score - b2.score > thr * 0.75)) playerMove(b1.m, snap, altsOf(b1.m));
    else {
      showCandidates('Který tah jsi zahrál?', ranked.slice(0, 4).map(({ m }) =>
        [`${czSan(m.san)} (${m.from}→${m.to})`, () => playerMove(m, snap, altsOf(m))]));
      setStatus('Nejsem si jistý tahem', 'Vyber správný tah, nebo ho zadej myší na desce.', true);
      say('Nejsem si jistý, jaký tah jsi zahrál.');
    }
  } else if (G.phase === 'execute') {
    const p = G.pending;
    if (!vision.ready() || !vision.hasReference()) { commitEngineMove(p); return; }
    snap ||= vision.snapshot();
    const best = vision.rankMoves(G.chess, vision.diffFromReference(snap), thr)[0];
    if (best && best.score > 0 && best.m.from === p.from && best.m.to === p.to) commitEngineMove(p, snap);
    else {
      setStatus('Tah na šachovnici nesouhlasí', `Počítač hraje ${czSan(p.san)} (${p.from} → ${p.to}). Oprav figurky a zmáčkni mezerník.`, true);
      showCandidates('Je tah na šachovnici správně?', [['Ano, pokračovat', () => commitEngineMove(p, vision.snapshot())]]);
      if (!auto) say(`Tah nesouhlasí. ${describe(p)}.`);
    }
  }
}

function checkEnd() {
  const g = G.chess;
  if (!g.isGameOver()) return false;
  if (g.isCheckmate()) endGame(G.engine === 'human' ? (g.turn() === 'w' ? 'Černý vyhrál' : 'Bílý vyhrál')
    : g.turn() !== G.player ? 'Výhra!' : 'Prohra', 'Šach mat');
  else endGame('Remíza', g.isStalemate() ? 'Pat' : g.isThreefoldRepetition() ? 'Trojí opakování pozice'
    : g.isInsufficientMaterial() ? 'Nedostatek materiálu' : 'Pravidlo 50 tahů');
  return true;
}
function endGame(title, sub) {
  G.reqId++;
  G.pending = null; G.selected = null; G.arrows = [];
  clockStop(false);
  setPhase('over');
  setStatus(`${title} – ${sub}`, 'Dej „Rozbor“ pro rozbor partie, nebo „Nová“ pro další.');
  $('resultTitle').textContent = title;
  $('resultSub').textContent = sub;
  $('result').hidden = false;
  $('resultRematch').hidden = true;
  $('resultRating').hidden = true;
  recordGame(title, sub);
  if (G.engine === 'bot' && title !== 'Partie zrušena') botResult(title);
  if (G.coach && title !== 'Partie zrušena' && G.chess.history().length >= 2) { EV.coach++; saveEv(); }
  setTimeout(checkAchievements, 1500);
  if (G.engine === 'bot' && title !== 'Partie zrušena') { const b = ENGINES.bot.levels[G.level]; botSay(title === 'Výhra!' ? b?.lose : title === 'Prohra' ? b?.win : 'Remíza! Vyrovnaná partie.'); }
  if (title === 'Výhra!') { tone(523, 0.15); tone(659, 0.15, 'triangle', 0.15, 0.12); tone(784, 0.3, 'triangle', 0.15, 0.24); }
  else tone(300, 0.3, 'triangle', 0.15);
  say(`${title}. ${sub}.`);
  render();
}
function onFlag(loser) {
  if (!inGame()) return;
  if (G.engine === 'online') { onlineAction('claim_timeout'); return; }
  if (G.engine === 'human') { endGame(loser === 'w' ? 'Černý vyhrál' : 'Bílý vyhrál', `${loser === 'w' ? 'Bílému' : 'Černému'} došel čas`); return; }
  endGame(loser === G.player ? 'Prohra' : 'Výhra!', loser === G.player ? 'Došel ti čas' : 'Počítači došel čas');
}

function undo() {
  if (G.engine === 'online') return;
  const g = G.chess;
  if (!(inGame() || G.phase === 'over') || !g.history().length) return;
  G.reqId++;
  G.pending = null; G.selected = null; G.undid = true;
  clearCandidates();
  $('result').hidden = true;
  clockStop(false);
  g.undo();
  if (G.engine !== 'human' && g.turn() !== G.player && g.history().length) g.undo();
  G.lastMove = g.history({ verbose: true }).at(-1) || null;
  render(); renderMoves();
  G.arrows = [];
  if (G.engine !== 'human' && g.turn() !== G.player) { engineTurn(); return; }
  toPlayer();
  if (G.mode === 'physical' && vision.ready()) {
    setStatus('Tah vrácen', 'Vrať figurky na šachovnici podle obrazovky a potvrď.');
    showCandidates('', [['Figurky jsou vrácené', () => { vision.setReference(); clearCandidates(); toPlayer(); }]]);
  }
}

// Oprava špatně rozpoznaného tahu: figurky na desce zůstanou, změní se jen zápis
function showFix(mv, ply, snap, alts) {
  G.fix = { ply, snap, cands: [mv, ...alts] };
  showCandidates(`Rozpoznáno: ${czSan(mv.san)} (${mv.from}→${mv.to}). Špatně? Klepni na správný tah:`, [
    ...alts.map(m => [`${czSan(m.san)} (${m.from}→${m.to})`, () => fixMove(m)]),
    ['Jiný tah…', () => fixMove(null)],
  ]);
  $('candidates').classList.add('fix');
  requestAnimationFrame(() => $('candidates').scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
}
function fixMove(m) {
  const f = G.fix;
  if (!f || G.chess.history().length !== f.ply + 1 || !['thinking', 'execute', 'player'].includes(G.phase)) { clearCandidates(); return; }
  G.reqId++;                       // zruší přemýšlení soupeře nad špatnou pozicí
  G.pending = null; G.arrows = [];
  clockStop(false);
  G.chess.undo();
  G.lastMove = G.chess.history({ verbose: true }).at(-1) || null;
  setPhase('player');
  if (m) { playerMove(m, f.snap, f.cands.filter(x => x.from + x.to !== m.from + m.to)); say(`Opraveno na ${czSan(m.san)}.`); return; }
  clearCandidates();
  vision.setReference(f.snap);     // deska už tah obsahuje, tak ho jen zadej na obrazovce
  render(); renderMoves();
  toPlayer();
  setStatus('Zadej správný tah', 'Figurky nech na šachovnici, jak jsou – tah jen zadej myší nebo prstem na desce.');
}

function showCandidates(title, items) {
  const el = $('candidates');
  el.classList.remove('fix');
  el.innerHTML = title ? `<div class="t">${title}</div>` : '';
  for (const [label, fn] of items) {
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = label;
    b.onclick = fn;
    el.appendChild(b);
  }
}
function clearCandidates() { $('candidates').innerHTML = ''; $('candidates').classList.remove('fix'); G.fix = null; }

function renderMoves() {
  drawMoveList();
  liveAnalysis();
}
function drawMoveList() {
  const h = G.chess.history();
  const el = $('moves');
  if (!h.length) { el.innerHTML = '<div class="empty">Zatím žádné tahy</div>'; return; }
  const useLA = liveVisible() && LA.moves.length === h.length;
  const badge = j => {
    if (!useLA || !LA.evals[j] || !LA.evals[j + 1]) return '';
    const r = classify(j + 1, LA);
    return r && !['excellent', 'good'].includes(r.cls) ? `<span class="cls ${r.cls}">${CLS[r.cls][0]}</span>` : '';
  };
  let html = '';
  const off = G.startFen?.split(' ')[1] === 'b' ? 1 : 0;   // vlastní pozice, kde začíná černý
  for (let i = -off; i < h.length; i += 2) {
    const cur = j => (j === h.length - 1 ? ' class="cur"' : '');
    html += `<div class="mrow"><div class="n">${(i + off) / 2 + 1}.</div><span${cur(i)}>${i >= 0 ? czSan(h[i]) + badge(i) : '…'}</span><span${cur(i + 1)}>${h[i + 1] ? czSan(h[i + 1]) + badge(i + 1) : ''}</span></div>`;
  }
  el.innerHTML = html;
  el.scrollTop = el.scrollHeight;
  el.scrollLeft = el.scrollWidth;
}

function toSetup() {
  if (G.engine === 'online' && inGame() && !confirm('Opustit online partii? Hra poběží dál a tobě poběží čas. Vrátit se můžeš zadáním kódu hry.')) return;
  stopWatch();
  $('onlineBar').hidden = true;
  if (RV.active) { RV.active = false; RV.tok++; G.chess = RV.game; }
  if (inGame()) G.reqId++;
  LA.tok++;
  G.arrows = [];
  clockStop(false);
  G.pending = null;
  G.free = false; G.startFen = null;
  setPhase('setup');
  $('result').hidden = true;
  showLive(false);
  previewSetup();
}

// ================================================================ panel: nová hra
function previewSetup() {
  if (G.phase !== 'setup') return;
  G.engine = cfg.engine;
  G.level = cfg.levels[cfg.engine];
  G.mode = cfg.mode;
  G.player = G.orient = cfg.color === 'b' ? 'b' : 'w';
  G.chess = new Chess(); G.lastMove = null;
  clockSetup();
  buildBoard();
  renderMoves();
}

// záložka spouštění: boti / trenér / Stockfish / online / dva hráči jsou nastavení hry, volná deska a pro 3 jen odkazují dál
const SETUP = { tab: null, grp: 'pc', last: { pc: 'bot', online: 'online', people: 'human' } };
const setupTab = () => SETUP.tab || (cfg.engine === 'human' ? (cfg.record ? 'record' : 'human') : cfg.engine === 'online' ? cfg.engine
  : cfg.engine === 'stockfish' ? 'stockfish' : 'bot');
const TAB_HINT = {
  bot: 'Boti hrají jako lidé různé síly, od úplného začátečníka po velmistra.',
  stockfish: 'Nejsilnější šachový program, síla se dá nastavit.',
  online: 'Hra s kamarádem přes internet. Oba musíte mít účet.',
  human: 'Dva hráči u jedné desky. Aplikace zapisuje tahy a po hře udělá rozbor.',
  record: 'Zapiš partii, kterou hraješ jinde, třeba na skutečné šachovnici. Zadáváš tahy obou stran (klikáním nebo zápisem) a partie se uloží do historie i se jménem soupeře. Rating se nemění.',
  free: 'Táhneš za obě strany, bez hodin a bez ukládání. Můžeš si postavit vlastní pozici a zkoušet varianty s analýzou.',
  tri: 'Šachy pro tři hráče na šestiúhelníkové desce: proti botům, u jedné desky i online.',
};
function setSetupTab(t) {
  SETUP.tab = t === 'free' || t === 'tri' ? t : null;
  WIZ.tab = null;   // nový režim = průvodce od prvního kroku
  if (t === 'bot') { if (cfg.engine !== 'bot' && cfg.engine !== 'builtin') cfg.engine = 'bot'; }
  else if (t === 'stockfish') cfg.engine = 'stockfish';
  else if (t === 'online') cfg.engine = t;
  else if (t === 'human' || t === 'record') { cfg.engine = 'human'; cfg.record = t === 'record'; }
  updateSetup();
}
function updateSetup() {
  const tab = setupTab();
  document.querySelectorAll('#engineSeg button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  // hlavní skupina (Počítač / Online / S člověkem) a pod ní jen její podtypy; volná deska skupinu nemění
  const grp = { bot: 'pc', stockfish: 'pc', online: 'online', human: 'people', record: 'people', tri: 'people' }[tab];
  if (grp) { SETUP.grp = grp; SETUP.last[grp] = tab; }
  document.querySelectorAll('#modeGrp button').forEach(b => b.classList.toggle('on', b.dataset.grp === SETUP.grp && tab !== 'free'));
  document.querySelectorAll('#engineSeg button[data-grp]').forEach(b => { b.hidden = b.dataset.grp !== SETUP.grp || SETUP.grp === 'online'; });
  $('tabHint').textContent = TAB_HINT[tab];
  $('gameOpts').hidden = tab === 'free' || tab === 'tri' || !$('invite').hidden;
  $('freeBox').hidden = tab !== 'free';
  $('recBox').hidden = tab !== 'record';
  $('recRatedBox').hidden = $('navAdmin').hidden;
  $('recOppRating').hidden = !$('recRated').checked;
  if (tab === 'record') loadRecFriends();
  $('triBox').hidden = tab !== 'tri';
  $('optLive').closest('label').hidden = tab === 'online';
  document.querySelectorAll('#colorSeg button').forEach(b => b.classList.toggle('on', b.dataset.color === cfg.color));
  document.querySelectorAll('#modeSeg button').forEach(b => b.classList.toggle('on', b.dataset.mode === cfg.mode));
  document.querySelectorAll('#timeChips button').forEach(b => b.classList.toggle('on', b.dataset.time === cfg.time));
  const levels = ENGINES[cfg.engine].levels;
  const lv = $('level');
  lv.max = levels.length - 1;
  lv.value = cfg.levels[cfg.engine];
  const L = levels[cfg.levels[cfg.engine]];
  $('levelName').textContent = L.name;
  $('levelElo').textContent = L.elo ? 'Elo ' + L.elo : '';
  const human = cfg.engine === 'human', net = cfg.engine === 'online';
  const botEng = cfg.engine === 'bot';
  $('levelBox').hidden = human || net || botEng;
  $('botBox').hidden = !botEng;
  if (botEng) renderBots();
  $('coachRow').hidden = human || net;
  $('openRow').hidden = human || net;
  const op = OPENINGS.find(o => o.id === cfg.opening);
  $('optOpening').value = op ? op.id : '';
  $('openHint').textContent = op ? `${op.idea} Bot hraje podle teorie, dokud ji dodržuješ. Tvůj další tah ti napíšu do stavu nahoře.` : 'Partie začne normálně, bez nacvičování zahájení.';
  $('optCoach').checked = !!cfg.coach;
  $('thinkRow').hidden = human || net;
  $('optThink').checked = cfg.botThink !== false;
  $('onlineBox').hidden = !net || !$('invite').hidden || tab !== 'online';
  $('ratedChk').checked = cfg.rated !== false;
  $('play').textContent = net ? 'Vytvořit pozvánku' : 'Hrát';
  $('colorLabel').textContent = human && tab !== 'record' ? 'Deska z pohledu' : 'Hraju za';
  $('modeHint').textContent = net ? 'Hraješ s kamarádem přes internet: vytvoř pozvánku a pošli mu odkaz, nebo zadej jeho kód. '
    + (cfg.mode === 'physical' ? 'Svoje tahy hraješ na skutečné šachovnici (kamera + mezerník), tahy soupeře ti aplikace ohlásí a ukáže šipkou.'
      : 'Tahy myší na obrazovce.') + ' Oba musíte mít účet.'
    : human ? (cfg.mode === 'physical'
    ? 'Hrajete spolu na skutečné šachovnici. Aplikace jen zapisuje tahy obou hráčů (po každém tahu mezerník), hlídá čas, ukazuje hodnocení pozice a po hře udělá rozbor.'
    : 'Hrajete spolu na obrazovce, tahy myší. Aplikace ukazuje hodnocení pozice a po hře udělá rozbor.')
    + ' Hodnocení počítá Stockfish – napoprvé je potřeba internet.'
    : cfg.mode === 'physical'
    ? 'Hraješ na skutečné šachovnici. Telefon jako kamera sleduje tvoje tahy a aplikace ti hlásí tahy počítače.'
      + (cfg.engine === 'stockfish' || (cfg.engine === 'bot' && ENGINES.bot.levels[cfg.levels.bot]?.use === 'stockfish') ? ' Stockfish se při prvním použití stáhne (~1 MB), pak funguje i offline.' : '')
    : 'Hra myší přímo na obrazovce, bez kamery.'
      + (cfg.engine === 'stockfish' || (cfg.engine === 'bot' && ENGINES.bot.levels[cfg.levels.bot]?.use === 'stockfish') ? ' Stockfish se při prvním použití stáhne (~1 MB), pak funguje i offline.' : '');
  wizRender(tab);
  save();
  previewSetup();
}

// ---------------------------------------------------------------- průvodce nastavením: jeden krok po druhém, na konci shrnutí
const WIZ = { tab: null, i: 0, ret: false };
const WIZ_STEPS = {
  bot: ['bot', 'color', 'opening', 'time', 'mode', 'extras', 'summary'],
  stockfish: ['level', 'color', 'opening', 'time', 'mode', 'extras', 'summary'],
  online: ['online', 'time', 'color', 'mode', 'summary'],
  human: ['color', 'time', 'mode', 'extras', 'summary'],
  record: ['opp', 'color', 'time', 'mode', 'extras', 'summary'],
};
const WIZ_TITLE = { bot: 'Vyber bota', level: 'Síla Stockfishe', opp: 'Soupeř', online: 'Online soupeř', opening: 'Zahájení', time: 'Čas', mode: 'Kde hraješ', extras: 'Další možnosti', summary: 'Shrnutí' };
const wizSteps = () => WIZ_STEPS[WIZ.tab] || [];
const wizTitle = k => k === 'color' ? $('colorLabel').textContent : WIZ_TITLE[k];
function wizValue(k) {
  const tm = TIMES.find(t => t[0] === cfg.time);
  switch (k) {
    case 'bot': { const b = ENGINES.bot.levels[cfg.levels.bot] || ENGINES.bot.levels[0]; return `${b.name} · ${eloNum(b)}`; }
    case 'level': { const L = ENGINES.stockfish.levels[cfg.levels.stockfish]; return L ? `${L.name}${L.elo ? ' · Elo ' + L.elo : ''}` : ''; }
    case 'opp': return ($('recOpp').value.trim() || 'Anonym') + (!$('navAdmin').hidden && $('recRated').checked ? ` · hodnocená${$('recOppRating').value ? ' (' + $('recOppRating').value + ')' : ''}` : '');
    case 'online': return cfg.rated !== false ? 'Hodnocená partie' : 'Přátelská partie';
    case 'color': return { w: 'Bílé', b: 'Černé', random: 'Náhodně' }[cfg.color] || '';
    case 'opening': return OPENINGS.find(o => o.id === cfg.opening)?.name || 'Bez zahájení';
    case 'time': return tm ? (tm[0] === 'none' ? 'Bez času' : `${tm[1]} · ${tm[2]}`) : '';
    case 'mode': return cfg.mode === 'physical' ? 'Skutečná šachovnice' : 'Jen obrazovka';
    case 'extras': {
      const on = [];
      if (!$('coachRow').hidden && cfg.coach) on.push('trenér');
      if (!$('optLive').closest('label').hidden && cfg.live !== false) on.push('analýza');
      if (!$('thinkRow').hidden && cfg.botThink !== false) on.push('přemýšlí jako člověk');
      return on.length ? on.join(', ').replace(/^./, c => c.toUpperCase()) : 'Nic navíc';
    }
  }
  return '';
}
function wizRender(tab) {
  if (WIZ.tab !== tab) { WIZ.tab = tab; WIZ.i = 0; WIZ.ret = false; }
  const steps = wizSteps();
  if (!steps.length) return;
  WIZ.i = Math.min(Math.max(0, WIZ.i), steps.length - 1);
  const k = steps[WIZ.i], last = k === 'summary';
  document.querySelectorAll('#gameOpts .wiz-step').forEach(el => { el.hidden = el.dataset.step !== k; });
  $('wizBack').hidden = WIZ.i === 0;
  $('wizCount').textContent = `Krok ${WIZ.i + 1} z ${steps.length}`;
  $('wizTitle').textContent = wizTitle(k);
  $('wizDots').innerHTML = steps.map((_, j) => `<i class="${j < WIZ.i ? 'done' : j === WIZ.i ? 'on' : ''}"></i>`).join('');
  $('wizNext').hidden = last;
  $('wizNext').textContent = WIZ.ret ? 'Zpět na shrnutí' : 'Další';
  $('play').hidden = !last || !$('invite').hidden;
  if (last) $('wizSum').innerHTML = steps.slice(0, -1).map((s2, j) => `<button type="button" class="sum-row" data-go="${j}"><span>${esc(wizTitle(s2))}</span><b>${esc(wizValue(s2))}</b>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`).join('');
}
function wizGo(i, ret = false) { WIZ.i = i; WIZ.ret = ret; wizRender(WIZ.tab); $('gameOpts').scrollIntoView?.({ block: 'nearest' }); }
// po výběru v jednoduchém kroku (barva, čas, režim, zahájení) rovnou další krok
function wizAuto() { const steps = wizSteps(); wizGo(WIZ.ret ? steps.length - 1 : WIZ.i + 1, false); }

function buildSetup() {
  $('wizBack').onclick = () => wizGo(WIZ.i - 1);
  $('wizNext').onclick = () => wizGo(WIZ.ret ? wizSteps().length - 1 : WIZ.i + 1);
  $('wizSum').onclick = e => { const r = e.target.closest('[data-go]'); if (r) wizGo(+r.dataset.go, true); };
  for (const id of ['colorSeg', 'timeChips', 'modeSeg']) $(id).addEventListener('click', e => { if (e.target.closest('button')) setTimeout(wizAuto, 120); });
  document.querySelectorAll('#engineSeg button').forEach(b => b.onclick = () => setSetupTab(b.dataset.tab));
  document.querySelectorAll('#modeGrp button').forEach(b => b.onclick = () => setSetupTab(SETUP.last[b.dataset.grp]));
  document.querySelectorAll('#colorSeg button').forEach(b => b.onclick = () => { cfg.color = b.dataset.color; updateSetup(); });
  document.querySelectorAll('#modeSeg button').forEach(b => b.onclick = () => { cfg.mode = b.dataset.mode; updateSetup(); });
  $('botList').onclick = e => { const b = e.target.closest('[data-bot]'); if (b) { cfg.levels.bot = +b.dataset.bot; updateSetup(); } };
  $('level').oninput = e => { cfg.levels[cfg.engine] = +e.target.value; updateSetup(); };
  $('ratedChk').onchange = e => { cfg.rated = e.target.checked; save(); };
  $('optCoach').onchange = e => { cfg.coach = e.target.checked; save(); };
  $('optOpening').innerHTML = '<option value="">Bez zahájení</option>'
    + [['w', 'Za bílé'], ['b', 'Za černé']].map(([s, l]) => `<optgroup label="${l}">${OPENINGS.filter(o => o.side === s)
      .map(o => `<option value="${o.id}">${esc(o.name)}</option>`).join('')}</optgroup>`).join('');
  $('recRated').onchange = () => { $('recOppRating').hidden = !$('recRated').checked; if ($('recRated').checked) $('recOppRating').focus(); };
  $('recOpp').oninput = () => { const r = REC_RATINGS.get($('recOpp').value.trim().toLowerCase()); if (r && $('recRated').checked) $('recOppRating').value = r; };
  $('optOpening').onchange = e => {
    cfg.opening = e.target.value || null;
    const o = OPENINGS.find(x => x.id === cfg.opening);
    if (o && cfg.color !== 'random') cfg.color = o.side;   // zahájení za bílé hraješ bílými
    updateSetup();
    setTimeout(wizAuto, 120);
  };
  $('optThink').onchange = e => { cfg.botThink = e.target.checked; save(); };
  $('timeChips').innerHTML = TIMES.map(([id, label, sub]) => `<button data-time="${id}">${label}<small>${sub}</small></button>`).join('');
  document.querySelectorAll('#timeChips button').forEach(b => b.onclick = () => { cfg.time = b.dataset.time; updateSetup(); });
  updateKings();
  updateSetup();
}
function updateKings() {
  document.querySelectorAll('.ck.w').forEach(e => { e.style.backgroundImage = `url(${pieceUrl('w', 'k')})`; });
  document.querySelectorAll('.ck.b').forEach(e => { e.style.backgroundImage = `url(${pieceUrl('b', 'k')})`; });
}

// ================================================================ panel: vzhled
const boardSrc = img => (img.startsWith('boards/') ? img : BOARD_CDN + img);   // vlastní šachovnice jsou v aplikaci
function applyTheme() {
  const t = THEMES[cfg.theme] || THEMES.green;
  const root = document.documentElement;
  root.style.setProperty('--light', t.light);
  root.style.setProperty('--dark', t.dark);
  root.style.setProperty('--board-img', t.img ? `url("${boardSrc(t.img)}")` : 'none');
  root.classList.toggle('board-img', !!t.img);
}
function buildLook() {
  $('themeList').innerHTML = Object.entries(THEMES).map(([id, t]) =>
    `<button class="swatch" data-theme="${id}">${t.img ? `<div class="mini img"><img loading="lazy" src="${boardSrc(t.img)}" alt=""></div>` : `<div class="mini">
      <i style="background:${t.light}"></i><i style="background:${t.dark}"></i><i style="background:${t.dark}"></i><i style="background:${t.light}"></i>
    </div>`}<small>${t.name}</small></button>`).join('');
  $('pieceList').innerHTML = PIECE_SETS.map(([id, name]) =>
    `<button class="pset" data-set="${id}"><div class="imgs">${id === 'unicode'
      ? '<span style="color:#fff">♞</span><span style="color:#111">♛</span>'
      : `<img loading="lazy" src="${pieceUrl('w', 'n', id)}" alt=""><img loading="lazy" src="${pieceUrl('b', 'q', id)}" alt="">`}</div><small>${name}</small></button>`).join('');
  const mark = () => {
    document.querySelectorAll('.swatch').forEach(b => b.classList.toggle('on', b.dataset.theme === cfg.theme));
    document.querySelectorAll('.pset').forEach(b => b.classList.toggle('on', b.dataset.set === cfg.pieces));
  };
  document.querySelectorAll('.swatch').forEach(b => b.onclick = () => { cfg.theme = b.dataset.theme; applyTheme(); mark(); save(); });
  document.querySelectorAll('.pset').forEach(b => b.onclick = () => { cfg.pieces = b.dataset.set; mark(); save(); render(); updateKings(); });
  mark();
  for (const [id, key, after] of [['optCoords', 'coords', buildBoard], ['optDots', 'dots', render], ['optSound', 'sound'], ['optVoice', 'voice']]) {
    $(id).checked = cfg[key];
    $(id).onchange = e => { cfg[key] = e.target.checked; save(); after?.(); };
  }
}

// ================================================================ panel: kamera
const camMsg = t => { $('camMsg').textContent = t; };

function activeTab() { return document.querySelector('.tabs button.active').dataset.tab; }
function showTab(tab) {
  if (tab === 'account' || tab === 'players') { go(tab === 'players' ? '#/profil/pratele' : '#/profil'); return; }
  if (view() !== 'play') go('#/hrat');
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.panel').forEach(p => { p.hidden = p.dataset.panel !== tab; });
  document.body.dataset.tab = tab;            // na mobilu se deska ukazuje jen u Hry a Vzhledu
  placeVideo();
}
// video se během hry ukazuje zmenšené v panelu Hra
function placeVideo() {
  const wrap = $('videoWrap');
  const target = activeTab() !== 'camera' && !$('live').hidden && G.mode === 'physical' && vision.hasStream() ? $('miniCam') : $('camSlot');
  if (wrap.parentElement !== target) { target.appendChild(wrap); $('video').play().catch(() => {}); }
}

async function startCamera(deviceId) {
  try { await vision.startCamera(deviceId); }
  catch (e) {
    // uložená kamera už nemusí existovat – zkusíme výchozí
    try { if (!deviceId) throw e; await vision.startCamera(); }
    catch (e2) { camMsg('Kameru se nepodařilo spustit: ' + e2.message); return; }
  }
  $('videoWrap').classList.add('live');
  $('startCam').textContent = 'Restartovat';
  $('stopCam').hidden = false;
  const cams = await vision.listCameras();
  $('cameraSelect').innerHTML = cams.map(c => `<option value="${c.id}" ${c.current ? 'selected' : ''}>${c.label}</option>`).join('');
  camMsg(localStorage.getItem('sachy.corners')
    ? 'Používám uloženou kalibraci. Pokud se kamera pohnula, zkalibruj znovu.'
    : 'Postav figurky do výchozí pozice a dej „Kalibrovat šachovnici“.');
  placeVideo();
  checkFrames(deviceId);
}

// Kamera je zapnutá, ale posílá černý obraz? Zkusíme ji spustit bez požadavku na rozlišení a případně poradíme.
const camToken = { n: 0 };
async function checkFrames(deviceId, retried = false) {
  const my = ++camToken.n;
  for (let i = 0; i < 15; i++) {
    await sleep(200);
    if (my !== camToken.n) return;
    if (vision.frameLevel() > 4) return; // obraz chodí
  }
  if (!retried) {
    camMsg('Kamera neposílá obraz, zkouším ji spustit znovu…');
    try { await vision.startCamera(deviceId, true); } catch { /* nahlásíme níže */ }
    $('video').play().catch(() => {});
    return checkFrames(deviceId, true);
  }
  const t = vision.trackInfo();
  const iphone = /iphone|continuity/i.test(t?.label || '');
  camMsg(`Kamera „${t?.label || '?'}“ je připojená, ale posílá jen černý obraz`
    + (t?.muted ? ' (systém ji pozastavil)' : '') + '. '
    + (iphone
      ? 'Zamkni displej iPhonu, polož ho v klidu, zkontroluj, že na něm není „Pozastaveno“, a dej Restartovat. Pomáhá i připojení kabelem.'
      : 'Zkontroluj, jestli kameru nepoužívá jiná aplikace, a dej Restartovat.'));
}

function buildCamera() {
  $('startCam').onclick = () => startCamera($('cameraSelect').value || localStorage.getItem('sachy.camera') || undefined);
  $('stopCam').onclick = () => {
    camToken.n++;
    vision.stopCamera();
    $('videoWrap').classList.remove('live');
    $('startCam').textContent = 'Zapnout kameru';
    $('stopCam').hidden = true;
    camMsg('Kamera je vypnutá.');
    placeVideo();
  };
  $('cameraSelect').onchange = e => { if (vision.hasStream()) startCamera(e.target.value); };
  $('calibrate').onclick = () => {
    if (!vision.hasStream()) { camMsg('Nejdřív zapni kameru.'); return; }
    $('videoWrap').classList.add('calibrating');
    vision.beginCalibration(
      (name, i) => camMsg(`Kalibrace: klikni na vnější roh pole ${name} (${i + 1}/4).`),
      () => {
        $('videoWrap').classList.remove('calibrating');
        camMsg('Kalibrace hotová – mřížka by měla sedět na polích.');
        if (inGame() && G.mode === 'physical') { vision.setReference(); if (G.phase === 'player') toPlayer(); }
      });
  };
  $('recapture').onclick = () => {
    if (!vision.ready()) { camMsg('Kamera není připravená nebo zkalibrovaná.'); return; }
    vision.setReference();
    camMsg('Aktuální obraz uložen jako výchozí stav.');
  };
  $('threshold').value = cfg.threshold;
  $('thresholdVal').textContent = cfg.threshold;
  $('threshold').oninput = e => { cfg.threshold = +e.target.value; $('thresholdVal').textContent = cfg.threshold; save(); };
  $('auto').checked = cfg.auto;
  $('auto').onchange = e => { cfg.auto = e.target.checked; save(); };
}

// ================================================================ hodnocení pozice a rozbor partie
const MATE_CP = 10000;
const evalCache = new Map();
const winPct = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
const evCp = e => (e.mate != null ? (e.mate > 0 ? MATE_CP : -MATE_CP) : e.cp); // z pohledu bílého
const fmtEval = e => e.label || (e.mate != null ? 'M' + Math.abs(e.mate) : (e.cp > 0 ? '+' : '') + (e.cp / 100).toFixed(1));
const uciArrow = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), color: 'rgba(129,182,76,.85)' });

// Hodnocení pozice z pohledu bílého + nejlepší tah. Výsledky se pamatují (rozbor pak nemusí počítat znovu).
// Hloubka: živá analýza je rychlá, rozbor počítá déle a přesněji (Stockfish 17.1)
const EVAL_PROF = { live: { depth: 16, time: 700 }, fast: { depth: 14, time: 600 }, std: { depth: 18, time: 1800 }, deep: { depth: 22, time: 5000 } };
const evalPending = new Map();
const cachedEval = (fen, prof = 'live') => { const e = evalCache.get(fen); return e && (e.label || (e.d || 0) >= EVAL_PROF[prof].depth) ? e : null; };
function evalFen(fen, prof = 'live') {
  const hit = cachedEval(fen, prof);
  if (hit) return Promise.resolve(hit);
  const key = fen + '|' + prof;
  if (!evalPending.has(key)) evalPending.set(key, evalFenRun(fen, prof).finally(() => evalPending.delete(key)));
  return evalPending.get(key);
}
async function evalFenRun(fen, prof = 'live') {
  const g = new Chess(fen);
  let e;
  if (g.isCheckmate()) e = { cp: g.turn() === 'w' ? -MATE_CP : MATE_CP, mate: null, best: null, label: '#' };
  else if (g.isGameOver()) e = { cp: 0, mate: null, best: null, label: '½' };
  else {
    const r = await getEngine('analysis').analyze(fen, EVAL_PROF[prof]);
    const s = g.turn() === 'w' ? 1 : -1;
    const flip = x => (x ? { cp: s * x.cp, mate: x.mate == null ? null : s * x.mate } : null);
    e = { ...flip(r), best: r.best, second: flip(r.second), line: r.line || [], d: EVAL_PROF[prof].depth };
  }
  const old = evalCache.get(fen);
  if (!old || (old.d || 0) <= (e.d || 0)) evalCache.set(fen, e);
  return e;
}

function showEvalBar(on) { $('evalbar').hidden = !on; document.querySelector('.board-col').classList.toggle('has-eval', on); }
function renderEvalBar(e) {
  if (!e) return;
  const v = evCp(e), atBottom = (v >= 0) === (G.orient === 'w');
  $('evalbar').classList.toggle('flip', G.orient === 'b');
  $('evalfill').style.height = winPct(v) + '%';
  const t = $('evaltext');
  t.textContent = fmtEval(e).replace('+', '');
  t.className = atBottom ? 'bottom' : 'top';
  t.style.color = v >= 0 ? '#3c3c3c' : '#f0f0f0';
}

// ---------------------------------------------------------------- živá analýza během hry
// Po každém tahu ohodnotí pozici, řekne jak dobrý byl tah a ukáže nejlepší pokračování.
// V online partiích je vypnutá (byla by to nápověda proti živému soupeři).
const LA = { tok: 0, fens: [], moves: [], evals: [] };
const liveOn = () => (cfg.live !== false || G.coach) && G.engine !== 'online';
const liveVisible = () => liveOn() && !RV.active && (inGame() || G.phase === 'over');
function uciToSan(fen, u) {
  try { const mv = { from: u.slice(0, 2), to: u.slice(2, 4) }; if (u[4]) mv.promotion = u[4]; return new Chess(fen).move(mv); } catch { return null; }
}
function sanLine(fen, line, max = 8) {
  const c = new Chess(fen), out = [];
  let n = +fen.split(' ')[5], first = true;
  for (const u of line.slice(0, max)) {
    const m = uciToSan(c.fen(), u);
    if (!m) break;
    if (m.color === 'w') out.push(`<i>${n}.</i>`); else if (first) out.push(`<i>${n}…</i>`);
    out.push(czSan(m.san));
    c.move(m.san); first = false;
    if (m.color === 'b') n++;
  }
  return out.join(' ');
}
function evalWords(e) {
  if (e.label === '#') return 'Šach mat';
  if (e.label === '½') return 'Remíza';
  if (e.mate != null) return `${e.mate > 0 ? 'Bílý' : 'Černý'} dává mat v ${Math.abs(e.mate)} ${Math.abs(e.mate) === 1 ? 'tahu' : 'tazích'}`;
  const a = Math.abs(e.cp), who = e.cp > 0 ? 'Bílý' : 'Černý';
  return a < 35 ? 'Vyrovnaná pozice' : a < 100 ? `${who} má mírnou výhodu` : a < 250 ? `${who} má výhodu` : `${who} má rozhodující výhodu`;
}
function liveAnalysis() {
  const on = liveVisible();
  $('liveBox').hidden = !on;
  showEvalBar(G.phase === 'review' || on);
  if (!on) { G.mark = null; renderCoach(); return; }
  const c = new Chess(G.startFen || undefined), fens = [c.fen()], moves = [];
  for (const m of G.chess.history({ verbose: true })) { moves.push(c.move(m.san)); fens.push(c.fen()); }
  Object.assign(LA, { fens, moves, evals: fens.map(f => evalCache.get(f) || null) });
  renderLive();
  const tok = ++LA.tok, n = fens.length - 1;
  (async () => {
    for (const i of [n, n - 1]) {
      if (i < 0 || LA.evals[i]) continue;
      try { LA.evals[i] = await evalFen(fens[i]); }
      catch { if (tok === LA.tok) $('liveBody').innerHTML = '<span class="muted">Analýza není k dispozici – Stockfish se nepodařilo načíst (napoprvé je potřeba internet).</span>'; return; }
      if (tok !== LA.tok) return;
      renderLive();
    }
  })();
}
// ---------------------------------------------------------------- nejlepší tahy v pozici (žebříček)
const TOP = new Map();   // fen → seznam tahů (skóre z pohledu bílého)
let topTok = 0;
function topMovesFen(fen) {
  if (!TOP.has(fen)) TOP.set(fen, getEngine('analysis').topMoves(fen, { n: 5, depth: 15, time: 1000 }).then(list => {
    const s = fen.split(' ')[1] === 'w' ? 1 : -1;
    return list.map(m => ({ ...m, cp: s * m.cp, mate: m.mate == null ? null : s * m.mate }));
  }).catch(err => { TOP.delete(fen); throw err; }));
  return TOP.get(fen);
}
async function renderTopMoves(el, fen) {
  const g = new Chess(fen), tok = ++topTok;
  if (g.isGameOver()) { el.innerHTML = '<p class="muted small">Partie skončila, v pozici už není tah.</p>'; return; }
  el.innerHTML = '<p class="muted small"><span class="spinner sm"></span> Hledám nejlepší tahy…</p>';
  let list;
  try { list = await topMovesFen(fen); } catch { if (tok === topTok) el.innerHTML = '<p class="muted small">Stockfish se nepodařilo načíst.</p>'; return; }
  if (tok !== topTok) return;
  el.innerHTML = list.map((m, i) => {
    const mv = uciToSan(fen, m.uci), v = evCp(m);
    return mv ? `<button class="top-row" data-uci="${m.uci}"><span class="top-n">${i + 1}</span><b>${czSan(mv.san)}</b>`
      + `<span class="top-ev ${v >= 0 ? 'w' : 'b'}">${fmtEval(m)}</span><span class="top-line">${sanLine(fen, m.line, 6)}</span></button>` : '';
  }).join('') + '<p class="muted small top-note">Klikni na tah a ukáže se šipkou na desce.</p>';
}
function topClick(e, fen) {
  const b = e.target.closest('[data-uci]');
  if (!b || G.chess.fen() !== fen) return;
  e.currentTarget.querySelectorAll('.top-row').forEach(x => x.classList.toggle('on', x === b));
  G.arrows = [uciArrow(b.dataset.uci)]; drawArrow();
}
$('liveTop').onclick = e => topClick(e, LA.fens.at(-1));
$('rvPaneTop').onclick = e => topClick(e, RV.fens[RV.idx]);
document.querySelectorAll('#liveTabs [data-lt]').forEach(b => b.onclick = () => { cfg.liveTab = b.dataset.lt; save(); renderLive(); });

function renderLive() {
  const n = LA.fens.length - 1, e = LA.evals[n];
  const tab = cfg.liveTab || 'moves';
  document.querySelectorAll('#liveTabs [data-lt]').forEach(b => b.classList.toggle('on', b.dataset.lt === tab));
  $('liveBody').hidden = tab !== 'moves'; $('liveTop').hidden = tab !== 'top'; $('liveAdv').hidden = tab !== 'adv';
  if (tab === 'top' && $('liveTop').dataset.fen !== LA.fens[n]) { $('liveTop').dataset.fen = LA.fens[n]; renderTopMoves($('liveTop'), LA.fens[n]); }
  if (tab === 'adv') {
    $('liveGraph').innerHTML = evalGraphSvg(LA, n);
    const w = e ? Math.round(winPct(evCp(e))) : null;
    $('liveAdvTxt').innerHTML = e ? `<b>${evalWords(e)}</b><span class="muted">Šance na výhru: bílý ${w} % · černý ${100 - w} %</span>` : '<span class="spinner sm"></span> Počítám…';
  }
  if (e) renderEvalBar(e);
  $('liveEval').textContent = e ? fmtEval(e) : '…';
  $('liveEval').className = 'live-eval ' + (!e ? '' : evCp(e) >= 0 ? 'w' : 'b');
  let html = `<div class="live-words">${e ? evalWords(e) : '<span class="spinner sm"></span> Počítám…'}</div>`;
  G.mark = null;
  if (n > 0) {
    const m = LA.moves[n - 1], r = LA.evals[n - 1] && e ? classify(n, LA) : null;
    const who = G.engine === 'human' ? (m.color === 'w' ? 'Bílý' : 'Černý') : m.color === G.player ? 'Tvůj tah' : 'Soupeř';
    if (r) {
      G.mark = { fen: LA.fens[n], sq: m.to, cls: r.cls };
      const prev = LA.evals[n - 1], played = m.from + m.to + (m.promotion || '');
      const better = prev.best && played !== prev.best && !['best', 'brilliant', 'great', 'book'].includes(r.cls) ? uciToSan(LA.fens[n - 1], prev.best) : null;
      html += `<div class="live-move cls-${r.cls}"><span class="cls ${r.cls}">${CLS[r.cls][0]}</span><div><b>${who}: ${czSan(m.san)}</b> – ${CLS[r.cls][1].toLowerCase()}`
        + (CLS_INFO[r.cls] ? `<br><span class="muted">${CLS_INFO[r.cls]}${r.opening ? ` – ${esc(r.opening)}` : ''}${r.cls === 'tricky' ? '.' : ''}</span>` : '')
        + (better ? `<br><span class="muted">Lepší bylo <b>${czSan(better.san)}</b></span>` : '') + '</div></div>';
    } else html += `<div class="live-move"><span class="spinner sm"></span><div><b>${who}: ${czSan(m.san)}</b> – hodnotím…</div></div>`;
  }
  if (e?.line?.length) html += `<div class="live-line"><span class="muted">Nejlepší pokračování</span><div>${sanLine(LA.fens[n], e.line)}</div></div>`;
  $('liveBody').innerHTML = html;
  placeMark();
  drawMoveList();
  if (COACH.hintFen !== G.chess.fen()) { COACH.arrow = false; COACH.hintText = null; }
  if (G.phase === 'player' && liveOn() && !COACH.arrow) { G.arrows = cfg.hint && e?.best ? [uciArrow(e.best)] : [];
    if (G.arrows.length) G.helped = true; drawArrow(); }
  renderCoach();
}
// značka hodnocení tahu na poli, kam se táhlo (jako na chess.com)
function placeMark() {
  boardEl.querySelectorAll('.clsmark').forEach(x => x.remove());
  const k = G.mark;
  if (!k || k.fen !== G.chess.fen() || !sqEls[k.sq] || ['excellent', 'good'].includes(k.cls)) return;
  sqEls[k.sq].insertAdjacentHTML('beforeend', `<span class="clsmark cls ${k.cls}">${CLS[k.cls][0]}</span>`);
}

const CLS = {
  brilliant: ['!!', 'Brilantní tah'], great: ['!', 'Skvělý tah'], tricky: ['⚡', 'Záludný tah'],
  book: ['<svg viewBox="0 0 16 16" class="ico-book"><path d="M2 3.2C4 2.4 6 2.6 7.4 3.6V13c-1.4-1-3.4-1.2-5.4-.4zM14 3.2c-2-.8-4-.6-5.4.4V13c1.4-1 3.4-1.2 5.4-.4z"/></svg>', 'Učebnicový tah'],
  best: ['★', 'Nejlepší tah'], excellent: ['+', 'Výborný tah'], good: ['✓', 'Dobrý tah'],
  inaccuracy: ['?!', 'Nepřesnost'], mistake: ['?', 'Chyba'], blunder: ['??', 'Hrubá chyba'],
};
const CLS_INFO = {
  brilliant: 'Oběť figurky, která vychází – nejlepší tah v pozici.',
  great: 'Jediný dobrý tah v pozici, ostatní tahy výrazně zhoršují stav.',
  tricky: 'Nastražená past: soupeř má jen jednu dobrou odpověď',
  book: 'Tah z teorie zahájení',
};
const SVAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
// Šance na výhru (0–100) z pohledu hráče c
const pctFor = (e, c) => { const w = winPct(evCp(e)); return c === 'w' ? w : 100 - w; };

// Oběť: tahnutou figurku (aspoň lehkou) může soupeř sebrat a tah tím ztrácí materiál
function isSacrifice(fen, m) {
  const piece = m.promotion || m.piece;
  if (SVAL[piece] < 3 || piece === 'k') return false;
  const g = new Chess(fen);
  g.move(moveObj(m));
  const caps = g.moves({ verbose: true }).filter(x => x.to === m.to);
  if (!caps.length) return false;
  const atk = caps.reduce((a, x) => (SVAL[x.piece] < SVAL[a.piece] ? x : a));
  g.move(moveObj(atk));
  const defended = g.moves({ verbose: true }).some(x => x.to === m.to);
  const net = (m.captured ? SVAL[m.captured] : 0) - SVAL[piece] + (defended ? SVAL[atk.piece] : 0);
  return net <= -2;
}
const RV = { saved: null, acc: { w: null, b: null }, active: false, fens: [], moves: [], evals: [], idx: 0, tok: 0, game: null, prevPhase: null, lastMove: null };

// Hodnocení tahu podle toho, o kolik klesla šance hráče na výhru (stejně jako lichess)
function classify(i, S = RV) {
  const a = S.evals[i - 1], b = S.evals[i];
  if (!a || !b) return null;
  const m = S.moves[i - 1], c = m.color, o = opp(c);
  const before = pctFor(a, c), after = pctFor(b, c);
  const loss = Math.max(0, before - after);
  const uci = m.from + m.to + (m.promotion || '');
  let cls = uci === a.best ? 'best' : loss < 4 ? 'excellent' : loss < 10 ? 'good'
    : loss < 20 ? 'inaccuracy' : loss < 30 ? 'mistake' : 'blunder';
  const prev = S.moves[i - 2];
  const recapture = m.captured && prev?.captured && prev.to === m.to;
  const choices = new Chess(S.fens[i - 1]).moves().length;
  const nearBest = uci === a.best || loss < 3;
  if (nearBest && before < 95 && after > 40 && isSacrifice(S.fens[i - 1], m)) cls = 'brilliant';
  else if (uci === a.best && a.second && before - pctFor(a.second, c) >= 15 && after > 30 && !recapture && choices > 2
    && !m.san.includes('#')) cls = 'great';
  else if (loss < 5 && after >= 30 && choices > 1 && b.best && b.second) {
    // past: soupeř drží pozici jen jediným tahem (a není to jen obyčejné vzetí zpět)
    const oBest = pctFor(b, o), oSecond = pctFor(b.second, o);
    const replies = new Chess(S.fens[i]).moves().length;
    if (oBest >= 30 && oBest - oSecond >= 20 && b.best.slice(2, 4) !== m.to && replies > 2) cls = 'tricky';
  }
  const opening = i <= 30 ? bookName(S.fens[i]) : null;
  if (opening != null) cls = 'book';
  const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
  return { cls, acc, opening };
}

function startReview() {
  if (RV.active || !G.chess.history().length) return;
  RV.prevPhase = G.phase; RV.game = G.chess; RV.lastMove = G.lastMove;
  RV.saved = G.phase === 'over' && G.saved ? G.saved.catch(() => null) : Promise.resolve(null);
  G.reqId++; LA.tok++;
  clockStop(false);
  G.pending = null; G.selected = null;
  clearCandidates();
  const c = new Chess(G.startFen || undefined);
  RV.fens = [c.fen()]; RV.moves = [];
  for (const m of RV.game.history({ verbose: true })) { RV.moves.push(c.move(m.san)); RV.fens.push(c.fen()); }
  RV.evals = RV.fens.map(f => cachedEval(f, cfg.rvDepth));
  RV.active = true;
  setPhase('review');
  $('result').hidden = true;
  showTab('game');
  $('setup').hidden = true; $('live').hidden = true; $('review').hidden = false;
  placeVideo();
  rvNames();
  $('rvDepth').value = cfg.rvDepth;
  renderReviewStats();
  rvGo(RV.fens.length - 1);
  runReview();
}
function rvNames() {
  const h = RV.game.header?.() || {}, me = (account.currentUser() && account.displayName(account.currentUser())) || 'Ty';
  let w = h.White, b = h.Black;
  if (!w || w === '?') {
    const opp = G.engine === 'bot' ? ENGINES.bot.levels[G.level]?.name : G.engine === 'online' ? G.oppName || 'Soupeř'
      : G.engine === 'stockfish' ? 'Stockfish' : G.engine === 'builtin' ? 'Počítač' : null;
    [w, b] = !opp ? ['Bílý', 'Černý'] : G.player === 'w' ? [me, opp] : [opp, me];
  }
  $('rvNameW').textContent = w; $('rvNameB').textContent = b;
}
// skok na další / předchozí chybu (nepřesnost, chyba, hrubá chyba)
function rvJump(dir) {
  const bad = ['inaccuracy', 'mistake', 'blunder'];
  for (let i = RV.idx + dir; i >= 1 && i < RV.fens.length; i += dir) if (bad.includes(classify(i)?.cls)) { rvGo(i); return; }
  toast(dir > 0 ? 'Dál už žádná chyba není.' : 'Před tímto tahem žádná chyba není.');
}

async function runReview() {
  const tok = ++RV.tok, n = RV.fens.length;
  for (let i = 0; i < n; i++) {
    if (RV.evals[i]) continue;
    rvProgress(i / n);
    try { RV.evals[i] = await evalFen(RV.fens[i], cfg.rvDepth); }
    catch { if (tok === RV.tok) $('rvProgress').textContent = 'Stockfish se nepodařilo načíst (napoprvé je potřeba internet).'; return; }
    if (tok !== RV.tok) return;
    renderReviewStats();
    rvGo(RV.idx);
  }
  rvProgress(1);
  renderReviewStats();
  achAfterReview();
  rvGo(RV.idx);
  // přesnost uložíme k partii v historii
  const id = await RV.saved;
  if (id && tok === RV.tok && RV.acc.w != null) {
    account.updateGame(id, { accuracy_w: RV.acc.w, accuracy_b: RV.acc.b }).then(() => { HIST.stale = true; }).catch(() => {});
  }
}

// Přesnost partie jako na lichess: vážený průměr (váha = jak divoká byla pozice) a harmonický průměr, zprůměrované
// Přesnost partie. Kalibrováno na 14 partiích z chess.com s jejich přesností: přísnější penalizace ztráty
// (0.075 místo lichessových 0.04354) a mocninný průměr (p = 0.5), aby chyby stáhly přesnost dolů jako na chess.com.
// Původní vzorec lichess vycházel v průměru o 3 body výš, u slabších výkonů až o 10.
function gameAccuracy(S = RV) {
  const n = S.moves.length;
  if (!n || S.evals.some(e => !e)) return null;
  const out = {};
  for (const c of ['w', 'b']) {
    let sum = 0, k = 0;
    for (let i = 1; i <= n; i++) {
      if (S.moves[i - 1].color !== c) continue;
      const loss = Math.max(0, pctFor(S.evals[i - 1], c) - pctFor(S.evals[i], c));
      const acc = Math.max(1, Math.min(100, 103.1668 * Math.exp(-0.075 * loss) - 3.1669));
      sum += Math.sqrt(acc); k++;
    }
    out[c] = k ? +((sum / k) ** 2).toFixed(1) : null;
  }
  return out;
}
// Anticheat (admin): rozbor tahů online partie. Pro každý půltah vrátí přesnost, jestli šlo o nejlepší tah,
// kolik bylo možností, jestli to bylo vzetí zpět a o kolik byl nejlepší tah lepší než druhý (jak jasný tah to byl).
async function acAnalyze(ucis, onStep) {
  const g = new Chess(), S = { fens: [g.fen()], moves: [], evals: [] };
  for (const u of ucis) {
    let m = null;
    try { m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined }); } catch { m = null; }
    if (!m) break;
    S.moves.push(m); S.fens.push(g.fen());
  }
  for (let i = 0; i < S.fens.length; i++) { S.evals[i] = await evalFen(S.fens[i], 'fast'); onStep?.(i + 1, S.fens.length); }
  const plies = S.moves.map((m, k) => {
    const a = S.evals[k], c = m.color, r = classify(k + 1, S), prev = S.moves[k - 1];
    return { c, best: m.from + m.to + (m.promotion || '') === a.best, acc: r.acc, cls: r.cls,
      choices: new Chess(S.fens[k]).moves().length, gap: a.second ? pctFor(a, c) - pctFor(a.second, c) : 100,
      recapture: !!(m.captured && prev?.captured && prev.to === m.to), book: r.cls === 'book' };
  });
  return { acc: gameAccuracy(S), plies };
}
// Výkon v partii: hrubý odhad Elo z přesnosti partie (lineárně mezi body tabulky, zaokrouhleno na 50)
const PERF = [[0, 100], [40, 250], [50, 500], [60, 800], [70, 1150], [80, 1550], [85, 1800], [90, 2100], [95, 2500], [98, 2800], [100, 3000]];
function perfElo(acc) {
  for (let i = 1; i < PERF.length; i++) {
    const [a0, e0] = PERF[i - 1], [a1, e1] = PERF[i];
    if (acc <= a1) return Math.round((e0 + (e1 - e0) * (acc - a0) / (a1 - a0)) / 50) * 50;
  }
  return 3000;
}
// fáze: zahájení (prvních 10 tahů), koncovka (málo figur), jinak střední hra
function phaseOf(fen, ply) {
  const V = { n: 3, b: 3, r: 5, q: 9 };
  let m = 0;
  for (const ch of fen.split(' ')[0]) m += V[ch.toLowerCase()] || 0;
  return m <= 26 ? 'end' : ply <= 20 ? 'open' : 'mid';
}
const PHASE_NAME = { open: 'Zahájení', mid: 'Střední hra', end: 'Koncovka' };
function renderReviewStats() {
  const acc = { w: [], b: [] }, cnt = { w: {}, b: {} }, ph = { w: {}, b: {} };
  for (let i = 1; i < RV.fens.length; i++) {
    const r = classify(i);
    if (!r) continue;
    const c = RV.moves[i - 1].color, p = phaseOf(RV.fens[i - 1], i);
    acc[c].push(r.acc);
    cnt[c][r.cls] = (cnt[c][r.cls] || 0) + 1;
    (ph[c][p] ||= []).push(r.acc);
  }
  const avg = a => (a?.length ? (a.reduce((s, x) => s + x, 0) / a.length).toFixed(1) : '–');
  const full = gameAccuracy();
  RV.acc = full || { w: acc.w.length ? +avg(acc.w) : null, b: acc.b.length ? +avg(acc.b) : null };
  $('accW').textContent = RV.acc.w ?? '–';
  $('accB').textContent = RV.acc.b ?? '–';
  // výkon v partii: odhad Elo podle přesnosti (jen když je spočítaná celá partie a strana zahrála aspoň 10 tahů mimo učebnici)
  for (const c of ['w', 'b']) {
    const own = RV.moves.filter((m, k) => m.color === c && classify(k + 1)?.cls !== 'book').length;
    const p = full && full[c] != null && own >= 10 ? perfElo(full[c]) : null;
    $(c === 'w' ? 'rvSubW' : 'rvSubB').innerHTML = p ? `přesnost<br><span class="rvp-perf" title="Odhad síly hry v téhle partii podle přesnosti">výkon ≈ ${p}</span>` : 'přesnost';
  }
  $('rvCounts').innerHTML = Object.entries(CLS).map(([k, [sym, name]]) =>
    `<tr class="${cnt.w[k] || cnt.b[k] ? '' : 'zero'}"><td>${cnt.w[k] || 0}</td><td><span class="cls ${k}">${sym}</span> ${name}</td><td>${cnt.b[k] || 0}</td></tr>`).join('');
  const icon = v => (v === '–' ? '' : v >= 90 ? 'great' : v >= 75 ? 'good' : v >= 55 ? 'inaccuracy' : 'blunder');
  $('rvPhases').innerHTML = '<tr><th></th><th>Bílý</th><th>Černý</th></tr>' + Object.entries(PHASE_NAME).map(([k, name]) => {
    const a = avg(ph.w[k]), b = avg(ph.b[k]);
    return `<tr><td>${name}</td><td><span class="ph ${icon(a)}">${a}</span></td><td><span class="ph ${icon(b)}">${b}</span></td></tr>`;
  }).join('');
}
function rvProgress(f) {
  $('rvBar').style.width = Math.round(f * 100) + '%';
  $('rvProg').classList.toggle('done', f >= 1);
  $('rvProgress').textContent = f >= 1 ? `Hotovo · ${{ fast: 'rychlý', std: 'standardní', deep: 'hloubkový' }[cfg.rvDepth]} rozbor` : `Analyzuji… ${Math.round(f * 100)} %`;
}

function renderGraph() { $('rvGraph').innerHTML = evalGraphSvg(RV, RV.idx); }
// graf převahy (bílá plocha = bílý vede); S = RV nebo LA, idx = zvýrazněný tah
function evalGraphSvg(S, idx) {
  const n = S.fens.length - 1, W = 400, H = 100;
  const x = i => (n ? (i / n) * W : 0), y = e => H - winPct(evCp(e)) / 100 * H;
  let d = `M0,${H / 2}`, line = '', last = 0;
  for (let i = 0; i <= n && S.evals[i]; i++) { d += ` L${x(i).toFixed(1)},${y(S.evals[i]).toFixed(1)}`; line += `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(S.evals[i]).toFixed(1)} `; last = i; }
  d += ` L${x(last)},${H} L0,${H} Z`;
  const col = { inaccuracy: '#f0c03a', mistake: '#f09a3a', blunder: '#e5484d', brilliant: '#26c2b9', great: '#6aa4d8', tricky: '#b47ad6' };
  let dots = '';
  for (let i = 1; i <= n; i++) {
    const r = S.evals[i] && S.evals[i - 1] ? classify(i, S) : null;
    if (r && col[r.cls]) dots += `<circle cx="${x(i)}" cy="${y(S.evals[i])}" r="3.2" fill="${col[r.cls]}" stroke="#1a1a1a" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
  }
  const cur = S.evals[idx] ? `<circle cx="${x(idx)}" cy="${y(S.evals[idx])}" r="4.5" fill="#f5c518" stroke="#fff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>` : '';
  return `<defs><linearGradient id="rvg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fafafa"/><stop offset="1" stop-color="#d6d6d6"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="#222222"/><path d="${d}" fill="url(#rvg)"/>
    <path d="${line}" fill="none" stroke="#8f8f8f" stroke-width="1" vector-effect="non-scaling-stroke"/>
    <line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" stroke="#6e6e6e" stroke-width="1" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>
    <line x1="${x(idx)}" y1="0" x2="${x(idx)}" y2="${H}" stroke="#f5c518" stroke-width="2" vector-effect="non-scaling-stroke"/>${dots}${cur}`;
}

function renderReviewMoves() {
  let html = '';
  const cell = j => {
    if (j >= RV.moves.length) return '<span></span>';
    const r = classify(j + 1);
    const badge = r && !['excellent', 'good'].includes(r.cls) ? `<span class="cls ${r.cls}">${CLS[r.cls][0]}</span>` : '';
    return `<span class="mv${RV.idx === j + 1 ? ' cur' : ''}" data-ply="${j + 1}">${czSan(RV.moves[j].san)}${badge}</span>`;
  };
  const off = RV.fens[0].split(' ')[1] === 'b' ? 1 : 0;   // vlastní pozice, kde začíná černý
  for (let i = -off; i < RV.moves.length; i += 2) html += `<div class="mrow"><div class="n">${(i + off) / 2 + 1}.</div>${i >= 0 ? cell(i) : '<span class="mv">…</span>'}${cell(i + 1)}</div>`;
  const el = $('rvMoves');
  el.innerHTML = html;
  const cur = el.querySelector('.cur');
  if (cur) el.scrollTop = Math.max(0, cur.offsetTop - el.clientHeight / 2);
}

function rvGo(i) {
  if (!RV.active) return;
  RV.idx = Math.max(0, Math.min(RV.fens.length - 1, i));
  const k = RV.idx, prev = k ? RV.evals[k - 1] : null, r = k ? classify(k) : null, e = RV.evals[k];
  G.chess = new Chess(RV.fens[k]);
  G.lastMove = k ? RV.moves[k - 1] : null;
  const played = k ? RV.moves[k - 1].from + RV.moves[k - 1].to + (RV.moves[k - 1].promotion || '') : '';
  const notBest = r && prev?.best && played !== prev.best;
  G.arrows = notBest ? [uciArrow(prev.best)] : [];
  G.mark = r ? { fen: RV.fens[k], sq: RV.moves[k - 1].to, cls: r.cls } : null;
  G.noAnim = true;
  render();
  renderEvalBar(e);
  if (!$('rvPaneTop').hidden) renderTopMoves($('rvPaneTop'), RV.fens[k]);
  let html = '<div class="rvc-main"><div class="rvc-ico"></div><div><b>Výchozí pozice</b>';
  if (k) {
    const m = RV.moves[k - 1];
    html = `<div class="rvc-main"><div class="rvc-ico ${r ? 'cls ' + r.cls : ''}">${r ? CLS[r.cls][0] : '<span class="spinner sm"></span>'}</div><div>
      <b>${Math.ceil(k / 2)}${m.color === 'w' ? '.' : '…'} ${czSan(m.san)}</b>`;
    if (r) {
      html += ` <span class="rvc-cls ${r.cls}">${CLS[r.cls][1].toLowerCase()}</span>`;
      if (CLS_INFO[r.cls]) {
        let info = CLS_INFO[r.cls];
        if (r.cls === 'tricky' && e?.best) {
          try {
            const mv = { from: e.best.slice(0, 2), to: e.best.slice(2, 4) };
            if (e.best[4]) mv.promotion = e.best[4];
            info += `: ${czSan(new Chess(RV.fens[k]).move(mv).san)}`;
          } catch { /* nic */ }
        }
        if (r.opening) info += ` – ${esc(r.opening)}`;
        html += `<br><span class="muted">${info}${r.cls === 'tricky' ? '.' : ''}</span>`;
      }
      if (notBest) {
        try {
          const b = prev.best, mv = { from: b.slice(0, 2), to: b.slice(2, 4) };
          if (b[4]) mv.promotion = b[4];
          html += `<div class="rvc-best">Nejlepší bylo <b>${czSan(new Chess(RV.fens[k - 1]).move(mv).san)}</b></div>`;
          if (prev.line?.length > 1) html += `<div class="rvc-line">${sanLine(RV.fens[k - 1], prev.line.slice(0, 8))}</div>`;
        } catch { /* nic */ }
      }
    } else html += ' <span class="muted">– analyzuji…</span>';
  }
  html += '</div>';
  if (e) html += `<span class="rvc-eval ${evCp(e) >= 0 ? 'w' : 'b'}">${fmtEval(e)}</span>`;
  html += '</div>';
  if (e && !(k && r && prev?.best && played !== prev.best) && e.line?.length) html += `<div class="rvc-line"><span class="muted">Pokračování:</span> ${sanLine(RV.fens[k], e.line.slice(0, 8))}</div>`;
  $('rvComment').innerHTML = html;
  renderReviewMoves();
  renderGraph();
}

function closeReview() {
  if (!RV.active) return;
  RV.active = false; RV.tok++;
  G.chess = RV.game; G.lastMove = RV.lastMove; G.arrows = [];
  $('review').hidden = true; $('live').hidden = false;
  placeVideo();
  render(); renderMoves();
  if (RV.prevPhase === 'player') toPlayer(); // hra dvou hráčů pokračuje
  else setPhase('over');
}

$('reviewBtn').onclick = startReview;
$('resultReview').onclick = startReview;
$('rvClose').onclick = closeReview;
$('rvFirst').onclick = () => rvGo(0);
$('rvErrPrev').onclick = () => rvJump(-1);
$('rvErrNext').onclick = () => rvJump(1);
document.querySelectorAll('#rvTabs [data-rvt]').forEach(b => b.onclick = () => {
  document.querySelectorAll('#rvTabs [data-rvt]').forEach(x => x.classList.toggle('on', x === b));
  $('rvPaneMoves').hidden = b.dataset.rvt !== 'moves'; $('rvPaneSum').hidden = b.dataset.rvt !== 'sum';
  $('rvPaneTop').hidden = b.dataset.rvt !== 'top';
  if (b.dataset.rvt === 'top') renderTopMoves($('rvPaneTop'), RV.fens[RV.idx]);
});
$('rvDepth').onchange = e => { cfg.rvDepth = e.target.value; save(); RV.evals = RV.fens.map(f => cachedEval(f, cfg.rvDepth)); renderReviewStats(); rvGo(RV.idx); runReview(); };
$('rvGraph').onmousemove = e => {
  const r = $('rvGraph').getBoundingClientRect(), n = RV.fens.length - 1, i = Math.round((e.clientX - r.left) / r.width * n);
  const ev = RV.evals[i], tip = $('rvTip');
  if (!ev || i < 0 || i > n) { tip.hidden = true; return; }
  const m = i ? RV.moves[i - 1] : null, c = i ? classify(i) : null;
  tip.innerHTML = `${m ? `${Math.ceil(i / 2)}${m.color === 'w' ? '.' : '…'} ${czSan(m.san)}` : 'Start'} <b>${fmtEval(ev)}</b>${c && CLS[c.cls] ? ` <span class="cls ${c.cls}">${CLS[c.cls][0]}</span>` : ''}`;
  tip.hidden = false;
  tip.style.left = Math.min(r.width - 90, Math.max(0, e.clientX - r.left - 45)) + 'px';
};
$('rvGraph').onmouseleave = () => { $('rvTip').hidden = true; };
$('rvPrev').onclick = () => rvGo(RV.idx - 1);
$('rvNext').onclick = () => rvGo(RV.idx + 1);
$('rvLast').onclick = () => rvGo(RV.fens.length - 1);
$('rvMoves').onclick = e => { const s = e.target.closest('[data-ply]'); if (s) rvGo(+s.dataset.ply); };
$('rvGraph').onclick = e => {
  const r = $('rvGraph').getBoundingClientRect();
  rvGo(Math.round((e.clientX - r.left) / r.width * (RV.fens.length - 1)));
};
document.addEventListener('keydown', e => {
  if (!RV.active || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (e.key === 'ArrowLeft') { e.preventDefault(); rvGo(RV.idx - 1); }
  if (e.key === 'ArrowRight') { e.preventDefault(); rvGo(RV.idx + 1); }
  if (e.key === 'Home') rvGo(0);
  if (e.key === 'End') rvGo(RV.fens.length - 1);
});
$('optHint').checked = cfg.hint;
$('optHint').onchange = e => {
  cfg.hint = e.target.checked; save();
  if (G.phase === 'player') { G.arrows = []; drawArrow(); renderLive(); }
};
const setLive = v => { cfg.live = v; save(); $('optLive').checked = v; $('optLive2').checked = v; setPhase(G.phase); };
$('optLive').checked = cfg.live !== false;
$('optLive').onchange = e => setLive(e.target.checked);
$('optLive2').onchange = e => setLive(e.target.checked);

// ================================================================ účet, historie partií a statistiky
const HIST = { games: [], stale: true, loading: false };
const plural = (n, one, few, many) => `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const accMsg = (t, kind = 'err') => { const m = $('authMsg'); m.textContent = t; m.className = 'small ' + kind; };

// Uložení dohrané partie do historie (jen když je hráč přihlášený)
function recordGame(title, sub) {
  G.saved = null;
  $('resultSaved').textContent = '';
  const u = account.currentUser(), g = G.chess;
  if (!u || G.free || g.history().length < 2) return;
  const human = G.engine === 'human', rec = human && G.record;
  const whiteWon = title === 'Bílý vyhrál' || (title === 'Výhra!' && G.player === 'w') || (title === 'Prohra' && G.player === 'b');
  const result = title === 'Remíza' ? '1/2-1/2' : whiteWon ? '1-0' : '0-1';
  const lvl = ENGINES[G.engine].levels[G.level] || ENGINES[G.engine].levels[0];
  const net = G.engine === 'online';
  const bot = net ? (G.oppName || 'Soupeř').replace(/["\\\[\]]/g, '') : G.engine === 'bot' ? `${lvl.name} (bot)` : `${ENGINES[G.engine].title} – ${lvl.name}`;
  const me = (account.displayName(u) || 'Hráč').replace(/["\\\[\]]/g, '');
  const pg = new Chess();
  for (const m of g.history()) pg.move(m);
  pg.setHeader('Event', rec ? 'Zapsaná partie' : human ? 'Partie dvou hráčů' : net ? 'Online partie' : 'Partie proti počítači');
  pg.setHeader('Date', new Date().toISOString().slice(0, 10).replace(/-/g, '.'));
  const recW = rec && (G.player === 'w' ? me : rec.name), recB = rec && (G.player === 'b' ? me : rec.name);
  pg.setHeader('White', rec ? recW : human ? 'Bílý' : G.player === 'w' ? me : bot);
  pg.setHeader('Black', rec ? recB : human ? 'Černý' : G.player === 'b' ? me : bot);
  pg.setHeader('Result', result);
  const row = {
    opponent: G.engine, level: human || net ? null : G.level, color: human ? null : G.player, result,
    opponent_name: net ? (G.oppName || '').slice(0, 40) : G.engine === 'bot' ? lvl.name : null,
    player_result: human ? null : title === 'Výhra!' ? 'win' : title === 'Prohra' ? 'loss' : 'draw',
    reason: sub.slice(0, 100), mode: G.mode, time_control: net ? OL.game?.time_control || cfg.time : cfg.time, moves: Math.ceil(g.history().length / 2),
    pgn: pg.pgn(),
  };
  // jména a rating do historie (u počítače jeho Elo, u mě rating z online profilu)
  const meName = (PL.me?.username || me).slice(0, 40), botElo = parseInt(String(lvl.elo || '').replace(/\D/g, ''), 10) || null;
  if (rec) {
    const mine = result === '1/2-1/2' ? 'draw' : (result === '1-0') === (G.player === 'w') ? 'win' : 'loss';
    Object.assign(row, { color: G.player, player_result: mine, opponent_name: rec.name,
      white_name: (G.player === 'w' ? meName : rec.name).slice(0, 40), black_name: (G.player === 'b' ? meName : rec.name).slice(0, 40),
      white_rating: G.player === 'w' ? PL.me?.rating ?? null : null, black_rating: G.player === 'b' ? PL.me?.rating ?? null : null });
  } else if (human) Object.assign(row, { white_name: 'Bílý', black_name: 'Černý' });
  else if (net) Object.assign(row, { white_name: (OL.game?.white_name || '').slice(0, 40), black_name: (OL.game?.black_name || '').slice(0, 40),
    white_rating: OL.game?.white_rating ?? null, black_rating: OL.game?.black_rating ?? null });
  else Object.assign(row, G.player === 'w'
    ? { white_name: meName, black_name: bot.slice(0, 40), white_rating: PL.me?.rating ?? null, black_rating: botElo }
    : { white_name: bot.slice(0, 40), black_name: meName, white_rating: botElo, black_rating: PL.me?.rating ?? null });
  $('resultSaved').textContent = 'Ukládám do historie…';
  // starší databáze nezná soupeře 'bot' – pak se partie uloží jako proti počítači se jménem bota
  G.saved = account.saveGame(row).catch(e => {
    if (row.opponent !== 'bot' || !/opponent_check|check constraint/.test(String(e?.message))) throw e;
    return account.saveGame({ ...row, opponent: 'builtin', level: null });
  });
  G.saved.then(async id => {
    $('resultSaved').textContent = '✓ Uloženo do historie'; HIST.stale = true;
    if (rec?.oppRating && id) {
      try {
        const r = await social.rateGame(id, rec.oppRating);
        $('resultSaved').textContent = `✓ Uloženo · rating ${signedDelta(r.overall_delta)} (teď ${r.rating})`;
        loadMyRatings();
      } catch (e) { $('resultSaved').textContent = '✓ Uloženo, ale rating se nezměnil: ' + social.errorText(e); }
    }
    if (activeTab() === 'account') loadHistory();
  })
    .catch(e => { $('resultSaved').textContent = 'Partii se nepodařilo uložit: ' + account.errorText(e); });
}

function oppLabel(r) {
  if (r.opponent === 'human') return 'Dva hráči';
  if (r.opponent === 'online') return `Online – ${r.opponent_name || 'soupeř'}`;
  if (r.opponent === 'chesscom') return `chess.com – ${r.opponent_name || 'soupeř'}`;
  if (r.opponent === 'bot') { const b = ENGINES.bot.levels[r.level]; return b ? `${b.name} (${b.elo})` : r.opponent_name || 'Bot'; }
  if (r.opponent === 'builtin' && r.opponent_name) return r.opponent_name;
  const lvl = ENGINES[r.opponent]?.levels[r.level];
  return `${ENGINES[r.opponent]?.title || r.opponent}${lvl ? ' – ' + lvl.name + (lvl.elo ? ' (' + lvl.elo + ')' : '') : ''}`;
}

function renderStats() {
  const vs = HIST.games.filter(r => r.opponent !== 'human' && r.player_result);
  const n = vs.length, cnt = { win: 0, draw: 0, loss: 0 };
  vs.forEach(r => cnt[r.player_result]++);
  const pct = x => (n ? Math.round(x / n * 100) : 0);
  let streak = 0, best = 0;
  for (const r of [...vs].reverse()) { streak = r.player_result === 'win' ? streak + 1 : 0; best = Math.max(best, streak); }
  let cur = 0; for (const r of vs) { if (r.player_result !== 'win') break; cur++; }
  const accs = vs.map(r => (r.color === 'w' ? r.accuracy_w : r.accuracy_b)).filter(a => a != null);
  const avgAcc = accs.length ? (accs.reduce((a, b) => a + b, 0) / accs.length).toFixed(1) : '–';
  const avgLen = n ? Math.round(vs.reduce((a, r) => a + (r.moves || 0), 0) / n) : '–';
  const by = new Map();
  for (const r of vs) {
    const k = oppLabel(r);
    const o = by.get(k) || { win: 0, draw: 0, loss: 0, r, key: r.opponent === 'online' || r.opponent === 'chesscom' ? 1000 : (r.opponent === 'stockfish' ? 100 : r.opponent === 'bot' ? 200 : 0) + (r.level || 0) };
    o[r.player_result]++; by.set(k, o);
  }
  const oppAv = r => {
    if (r.opponent === 'online' || r.opponent === 'chesscom') return `<span class="op-av net">${ICON.globe}</span>`;
    const b = r.opponent === 'bot' ? ENGINES.bot.levels[r.level] : ENGINES.bot.levels.find(x => x.name === r.opponent_name);
    return b ? botAvatar(b) : `<span class="op-av">${ICON.bot}</span>`;
  };
  const rows = [...by.entries()].sort((a, b) => (b[1].win + b[1].draw + b[1].loss) - (a[1].win + a[1].draw + a[1].loss) || a[1].key - b[1].key).map(([k, o]) => {
    const t = o.win + o.draw + o.loss, sc = Math.round((o.win + o.draw / 2) / t * 100);
    return `<div class="opp-row">${oppAv(o.r)}<div class="opp-main"><div class="opp-name"><b>${esc(k)}</b><span>${t} ${t === 1 ? 'partie' : t < 5 ? 'partie' : 'partií'}</span></div>
      <div class="wdl thin"><i class="w" style="width:${o.win / t * 100}%"></i><i class="d" style="width:${o.draw / t * 100}%"></i><i class="l" style="width:${o.loss / t * 100}%"></i></div></div>
      <div class="opp-sc"><b>${sc} %</b><small><span class="w">${o.win}</span> / ${o.draw} / <span class="l">${o.loss}</span></small></div></div>`;
  }).join('');
  // prstenec výher, remíz a proher
  const C = 2 * Math.PI * 42, seg = (v, off, col) => (v ? `<circle cx="50" cy="50" r="42" fill="none" stroke="${col}" stroke-width="11" stroke-dasharray="${v / n * C} ${C}" stroke-dashoffset="${-off / n * C}" transform="rotate(-90 50 50)"/>` : '');
  const donut = `<svg viewBox="0 0 100 100" class="donut"><circle cx="50" cy="50" r="42" fill="none" stroke="#2c2c2c" stroke-width="11"/>
    ${seg(cnt.win, 0, '#81b64c')}${seg(cnt.draw, cnt.win, '#9a9792')}${seg(cnt.loss, cnt.win + cnt.draw, '#e5484d')}
    <text x="50" y="49" text-anchor="middle" class="d-big">${pct(cnt.win)} %</text><text x="50" y="63" text-anchor="middle" class="d-small">výher</text></svg>`;
  // přesnost posledních partií
  const last = vs.slice(0, 20).reverse().map(r => (r.color === 'w' ? r.accuracy_w : r.accuracy_b)).filter(a => a != null);
  const spark = last.length >= 2 ? `<svg viewBox="0 0 200 40" preserveAspectRatio="none" class="spark"><polyline fill="none" stroke="#f5c518" stroke-width="2" vector-effect="non-scaling-stroke"
    points="${last.map((a, i) => `${(i / (last.length - 1) * 200).toFixed(1)},${(40 - a / 100 * 40).toFixed(1)}`).join(' ')}"/></svg>` : '<small class="muted">Udělej rozbor aspoň dvou partií.</small>';
  const humanN = HIST.games.length - n;
  $('stats').innerHTML = !HIST.games.length ? '<p class="muted small">Zatím žádné uložené partie. Dohraj partii a objeví se tady.</p>' : `
    <div class="st-top">
      <div class="st-donut">${donut}<div class="st-legend"><span><i class="w"></i>Výhry <b>${cnt.win}</b></span><span><i class="d"></i>Remízy <b>${cnt.draw}</b></span><span><i class="l"></i>Prohry <b>${cnt.loss}</b></span></div></div>
      <div class="st-tiles">
        <div class="tile"><span>${ICON.play}</span><b>${n}</b><small>partií${humanN ? ` (+${humanN} dvou hráčů)` : ''}</small></div>
        <div class="tile"><span>${ICON.flame}</span><b>${cur}</b><small>aktuální série · nejdelší ${best}</small></div>
        <div class="tile"><span>${ICON.trophy}</span><b>${avgAcc}</b><small>průměrná přesnost</small></div>
        <div class="tile"><span>${ICON.clock}</span><b>${avgLen}</b><small>tahů na partii</small></div>
        <div class="tile wide"><div><small>Přesnost posledních partií</small>${spark}</div></div>
      </div>
    </div>
    ${rows ? `<div class="st-sub">Soupeři</div><div class="opp-list">${rows}</div>` : ''}`;
  checkAchievements();
}

const HF = { filter: 'all' };
const tcLabel = t => (!t || t === 'none' ? '∞' : t.endsWith('+0') ? `${t.split('+')[0]} min` : t.replace('+', ' + '));
function histNames(r) {
  if (r.white_name || r.black_name) return { w: r.white_name || 'Bílý', b: r.black_name || 'Černý', wr: r.white_rating, br: r.black_rating };
  if (r.opponent === 'human') return { w: 'Bílý', b: 'Černý' };
  const me = PL.me?.username || account.displayName(account.currentUser()) || 'Ty';
  const op = r.opponent === 'online' || r.opponent === 'chesscom' ? (r.opponent_name || 'Soupeř') : oppLabel(r);
  return r.color === 'w' ? { w: me, b: op } : { w: op, b: me };
}
function renderHistory() {
  const date = new Intl.DateTimeFormat('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' });
  const f = HF.filter;
  const list = HIST.games.filter(r => f === 'all' || (f === 'online' ? r.opponent === 'online' || r.opponent === 'chesscom' : f === 'bot' ? isBotEngine(r.opponent) : r.favorite));
  if (!list.length) { $('history').innerHTML = HIST.games.length ? '<p class="muted small">Žádné partie v tomhle výběru.</p>' : ''; return; }
  $('history').innerHTML = `<div class="hrow hhead"><span></span><span>Hráči</span><span>Výsl.</span><span>Přesnost</span><span>Tahy</span><span></span></div>` + list.map(r => {
    const human = r.opponent === 'human', n = histNames(r);
    const icon = r.opponent === 'online' || r.opponent === 'chesscom' ? `<span class="tc">${ICON.clock}</span><small>${esc(tcLabel(r.time_control))}</small>`
      : human ? `<span class="tc">${ICON.human}</span><small>2 hráči</small>` : `<span class="tc">${ICON.bot}</span><small>počítač</small>`;
    const [sw, sb] = r.result === '1-0' ? ['1', '0'] : r.result === '0-1' ? ['0', '1'] : r.result === '1/2-1/2' ? ['½', '½'] : ['*', '*'];
    const badge = human ? '' : `<i class="rb ${r.player_result}">${{ win: '+', loss: '−', draw: '=' }[r.player_result] || ''}</i>`;
    const meW = !human && r.color === 'w', meB = !human && r.color === 'b';
    const delta = d => (d == null ? '' : ` <em class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' + d : '−' + -d}</em>`);
    const line = (c, name, rt, mine) => `<div class="pl"><span class="sqc ${c}"></span><b class="${mine ? 'mine' : ''}">${esc(name)}</b>${rt ? ` <span class="muted">(${rt})</span>` : ''}${mine ? delta(r.rating_delta) : ''}</div>`;
    const acc = r.accuracy_w != null ? `<div>${r.accuracy_w.toFixed(1)}</div><div>${r.accuracy_b.toFixed(1)}</div>` : '<span class="rvbtn">Rozbor</span>';
    return `<div class="hrow hg" data-id="${esc(r.id)}" title="${esc(r.reason || '')} – otevřít rozbor">
      <div class="ic">${icon}</div>
      <div class="pls">${line('w', n.w, n.wr, meW)}${line('b', n.b, n.br, meB)}</div>
      <div class="sc"><div>${sw}</div><div>${sb}</div>${badge}</div>
      <div class="ac">${acc}</div>
      <div class="dt"><b>${r.moves}</b><small>${esc(date.format(new Date(r.created_at)))}</small></div>
      <div class="act">${human ? `<button class="edit" data-edit="${esc(r.id)}" title="Upravit soupeře${$('navAdmin').hidden ? '' : ' / započítat do Elo'}">✎</button>` : ''}<button class="fav ${r.favorite ? 'on' : ''}" data-fav="${esc(r.id)}" title="Oblíbená">${r.favorite ? '♥' : '♡'}</button><button class="del" data-del="${esc(r.id)}" title="Smazat partii">✕</button></div>
    </div>`;
  }).join('');
}

// ---------------------------------------------------------------- dodatečná úprava zapsané partie (soupeř, barva, Elo)
const RE = { r: null, color: 'w' };
function openRecEdit(r) {
  if (!r) return;
  RE.r = r;
  const me = PL.me?.username || account.displayName(account.currentUser()) || 'Ty';
  RE.color = r.color || (r.white_name === me ? 'w' : r.black_name === me ? 'b' : 'w');
  const other = RE.color === 'w' ? r.black_name : r.white_name;
  $('reOpp').value = r.opponent_name || (other && !['Bílý', 'Černý'].includes(other) ? other : '');
  const rated = r.rating_delta != null;
  $('reRatedBox').hidden = $('navAdmin').hidden;
  $('reRated').checked = false; $('reRated').disabled = rated;
  $('reRated').closest('label').querySelector('b').textContent = rated ? `Už započítáno do Elo (${signedDelta(r.rating_delta)})` : 'Započítat do Elo';
  $('reOppRating').hidden = true; $('reOppRating').value = '';
  $('reMsg').textContent = '';
  reSync();
  loadRecFriends();
  $('recEditDlg').showModal();
}
function reSync() {
  const r = RE.r, rated = r.rating_delta != null;
  document.querySelectorAll('#reColor [data-rc]').forEach(b => { b.classList.toggle('on', b.dataset.rc === RE.color); b.disabled = rated; });
  const res = r.result === '1/2-1/2' ? 'remíza' : (r.result === '1-0') === (RE.color === 'w') ? 'výhra' : 'prohra';
  $('reResult').textContent = `Výsledek ${r.result.replace('1/2-1/2', '½–½')} – pro tebe ${res}.` + (rated ? ' Barvu už měnit nejde, partie je započítaná.' : '');
}
document.querySelectorAll('#reColor [data-rc]').forEach(b => b.onclick = () => { RE.color = b.dataset.rc; reSync(); });
$('reClose').onclick = () => $('recEditDlg').close();
$('reRated').onchange = () => { $('reOppRating').hidden = !$('reRated').checked; if ($('reRated').checked) $('reOppRating').focus(); };
$('reOpp').oninput = () => { const v = REC_RATINGS.get($('reOpp').value.trim().toLowerCase()); if (v && $('reRated').checked) $('reOppRating').value = v; };
$('reSave').onclick = async () => {
  const r = RE.r, rate = $('reRated').checked && !$('reRated').disabled, opr = +$('reOppRating').value;
  if (rate && !(opr >= 100 && opr <= 3500)) { $('reMsg').textContent = 'Zadej rating soupeře (100–3500).'; return; }
  const name = ($('reOpp').value.trim() || 'Anonym').replace(/["\\\[\]]/g, '').slice(0, 40);
  const meName = (PL.me?.username || account.displayName(account.currentUser()) || 'Hráč').slice(0, 40), c = r.rating_delta != null ? r.color : RE.color;
  const patch = { opponent_name: name, color: c, white_name: c === 'w' ? meName : name, black_name: c === 'b' ? meName : name,
    player_result: r.result === '1/2-1/2' ? 'draw' : (r.result === '1-0') === (c === 'w') ? 'win' : 'loss' };
  $('reSave').disabled = true; $('reMsg').textContent = 'Ukládám…';
  try {
    await account.updateGame(r.id, patch);
    Object.assign(r, patch);
    if (rate) {
      const res = await social.rateGame(r.id, opr);
      r.rating_delta = res.delta;
      $('reMsg').textContent = `Uloženo · rating ${signedDelta(res.overall_delta)} (teď ${res.rating})`;
      loadMyRatings();
    } else $('reMsg').textContent = 'Uloženo.';
    renderHistory();
    setTimeout(() => { if ($('recEditDlg').open) $('recEditDlg').close(); }, rate ? 1600 : 600);
  } catch (err) { $('reMsg').textContent = social.errorText(err); }
  $('reSave').disabled = false;
};

async function loadHistory() {
  if (!account.currentUser() || HIST.loading) return;
  HIST.loading = true;
  if (!HIST.games.length) $('stats').innerHTML = '<p class="muted small">Načítám partie…</p>';
  try { HIST.games = await account.listGames(); HIST.stale = false; HIST.ready = true; renderStats(); renderHistory(); renderRecent(); }
  catch (e) { $('stats').innerHTML = `<p class="small" style="color:#f08a7e">${esc(account.errorText(e))}</p>`; }
  finally { HIST.loading = false; }
}

function openHistoryGame(r) {
  if (inGame()) { $('history').insertAdjacentHTML('afterbegin', '<p class="small" style="color:#f08a7e">Nejdřív dohraj nebo vzdej rozehranou partii.</p>'); return; }
  if (RV.active) closeReview();
  const c = new Chess();
  try { c.loadPgn(r.pgn); } catch { return; }
  openGameForReview(c, r);
}
function openGameForReview(c, r) {
  stopWatch();
  const hist = c.history({ verbose: true });
  Object.assign(G, {
    chess: c, engine: r.opponent === 'chesscom' ? 'online' : r.opponent, coach: false, level: r.level ?? 0, player: r.color || 'w', orient: r.color || 'w',
    pending: null, selected: null, arrows: [], lastMove: hist[hist.length - 1] || null,
    saved: Promise.resolve(r.id && r.accuracy_w == null ? r.id : null), oppName: r.opponent_name || '', free: false, startFen: null, record: null,
  });
  G.reqId++;
  CK.enabled = false; CK.running = null; renderClocks();
  $('result').hidden = true;
  showLive(true);
  buildBoard();
  renderMoves();
  setPhase('over');
  setStatus(r.created_at ? `Partie z ${new Date(r.created_at).toLocaleDateString('cs-CZ')} – ${r.result.replace('1/2-1/2', '½–½')}` : 'Načtená partie', r.reason || '');
  startReview();
}

// --- přihlášení
let authMode = 'in';
function setAuthMode(m) {
  authMode = m;
  document.querySelectorAll('#authSeg button').forEach(b => b.classList.toggle('on', b.dataset.auth === m));
  $('authSeg').hidden = m === 'newpass';
  $('nameRow').hidden = m !== 'up';
  $('emailRow').hidden = m === 'newpass';
  $('passRow').hidden = m === 'reset';
  $('pass2Row').hidden = !(m === 'up' || m === 'newpass');
  $('authForgot').hidden = m !== 'in';
  $('authEmail').required = m !== 'newpass';
  $('authPass').required = m !== 'reset';
  $('authPass2').required = m === 'up' || m === 'newpass';
  $('authPass').autocomplete = m === 'in' ? 'current-password' : 'new-password';
  $('authSubmit').textContent = { in: 'Přihlásit', up: 'Vytvořit účet', reset: 'Poslat odkaz pro obnovu hesla', newpass: 'Nastavit nové heslo' }[m];
  accMsg('', '');
}

function showAccount(user, event) {
  $('accLoading').hidden = true;
  $('accOff').hidden = account.configured();
  if (!account.configured()) { $('authForm').hidden = true; $('authCard').hidden = true; $('accIn').hidden = true; return; }
  if (event === 'PASSWORD_RECOVERY') { $('authForm').hidden = false; $('authCard').hidden = false; $('accIn').hidden = true; setAuthMode('newpass'); showTab('account'); return; }
  $('authForm').hidden = !!user;
  $('authCard').hidden = !!user;
  $('accIn').hidden = !user;
  $('tabAccount').textContent = user ? account.displayName(user) : 'Přihlásit';
  if (user) { syncBotRecords(); syncEv(); } else { botSyncUser = null; evSyncUser = null; }
  if (user) {
    if (event === undefined || event === 'SIGNED_IN') checkInviteLink();
    $('accName').textContent = account.displayName(user);
    $('accEmail').textContent = user.email;
    if (event === 'SIGNED_IN' || event === undefined) { HIST.stale = true; loadHistory(); }
    if (!PL.me || PL.me.id !== user.id) socialStart(user);
  } else {
    socialStop();
    if (event === undefined) checkInviteLink();
    HIST.games = []; HIST.stale = true; HIST.ready = false;
    $('stats').innerHTML = ''; $('history').innerHTML = '';
    if (authMode === 'newpass') setAuthMode('in');
  }
  renderHome(); renderRecent();
}

function buildAccount() {
  document.querySelectorAll('#authSeg button').forEach(b => { b.onclick = () => setAuthMode(b.dataset.auth); });
  $('authForgot').onclick = () => setAuthMode('reset');
  $('authForm').onsubmit = async e => {
    e.preventDefault();
    const email = $('authEmail').value.trim(), pass = $('authPass').value, pass2 = $('authPass2').value;
    if ((authMode === 'up' || authMode === 'newpass') && pass !== pass2) { accMsg('Hesla se neshodují.'); return; }
    if ((authMode === 'up' || authMode === 'newpass') && (pass.length < 8 || !/\d/.test(pass) || !/[a-zá-ž]/i.test(pass))) {
      accMsg('Heslo musí mít aspoň 8 znaků a obsahovat písmena i číslo.'); return;
    }
    $('authSubmit').disabled = true;
    try {
      if (authMode === 'in') { await account.signIn(email, pass); }
      else if (authMode === 'up') {
        const name = $('authName').value.trim().slice(0, 30) || email.split('@')[0];
        const d = await account.signUp(name, email, pass);
        if (!d.session) { setAuthMode('in'); accMsg('Účet vytvořen. Potvrď ho kliknutím na odkaz v e-mailu, pak se přihlas.', 'ok'); }
      } else if (authMode === 'reset') {
        await account.resetPassword(email);
        accMsg('Pokud účet existuje, poslali jsme na e-mail odkaz pro nastavení nového hesla.', 'ok');
      } else if (authMode === 'newpass') {
        await account.updatePassword(pass);
        setAuthMode('in'); showAccount(account.currentUser());
      }
      $('authPass').value = ''; $('authPass2').value = '';
    } catch (err) { accMsg(account.errorText(err)); }
    finally { $('authSubmit').disabled = false; }
  };
  $('signOut').onclick = () => account.signOut();
  document.querySelectorAll('#histFilter button').forEach(b => b.onclick = () => {
    HF.filter = b.dataset.hf;
    document.querySelectorAll('#histFilter button').forEach(x => x.classList.toggle('on', x === b));
    renderHistory();
  });
  $('history').onclick = async e => {
    const fav = e.target.closest('[data-fav]');
    if (fav) {
      e.stopPropagation();
      const r = HIST.games.find(x => x.id === fav.dataset.fav);
      if (!r) return;
      r.favorite = !r.favorite; renderHistory();
      try { await account.updateGame(r.id, { favorite: r.favorite }); } catch (err) { r.favorite = !r.favorite; renderHistory(); alert(account.errorText(err)); }
      return;
    }
    const ed = e.target.closest('[data-edit]');
    if (ed) { e.stopPropagation(); openRecEdit(HIST.games.find(r => r.id === ed.dataset.edit)); return; }
    const del = e.target.closest('[data-del]');
    if (del) {
      e.stopPropagation();
      if (!confirm('Opravdu smazat tuto partii z historie? Nejde to vrátit.')) return;
      try { await account.deleteGame(del.dataset.del); HIST.games = HIST.games.filter(r => r.id !== del.dataset.del); renderStats(); renderHistory(); }
      catch (err) { alert(account.errorText(err)); }
      return;
    }
    const row = e.target.closest('[data-id]');
    if (row) openHistoryGame(HIST.games.find(r => r.id === row.dataset.id));
  };
  setAuthMode('in');
  account.init(showAccount).catch(() => {
    $('accLoading').hidden = true;
    $('accOff').hidden = false;
    $('accOff').querySelector('p').textContent = 'Účty se nepodařilo načíst. Zkontroluj internet a obnov stránku (⌘⇧R). '
      + 'Pokud používáš blokování reklam, povol pro tuto stránku supabase.co a cdn.jsdelivr.net.';
  });
}

// ================================================================ online hra
const OL = { game: null, stop: null, applied: 0, busy: false };
const onlineMsg = (t, kind = 'err') => { const m = $('onlineMsg'); m.textContent = t; m.className = 'small ' + kind; };
const myName = () => (account.displayName(account.currentUser()) || 'Hráč').slice(0, 40);
const uciObj = u => (u[4] ? { from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] } : { from: u.slice(0, 2), to: u.slice(2, 4) });
const inviteUrl = code => `${location.origin}${location.pathname}?hra=${code}`;
function stopWatch() { if (OL.stop) { OL.stop(); OL.stop = null; } }
function watchGame(id) { stopWatch(); OL.stop = online.watch(id, onOnlineRow); }

function needLogin() {
  if (account.currentUser()) return false;
  onlineMsg('Pro online hru se nejdřív přihlas (stránka Profil). Soupeř musí mít účet taky.');
  showTab('account');
  accMsg('Pro online hru se přihlas nebo zaregistruj.', 'ok');
  return true;
}

async function onlineCreate(friend = null) {
  if (needLogin()) return;
  $('play').disabled = true;
  try { showInvite(await online.create(cfg.color, cfg.time, myName(), cfg.rated !== false, friend?.id || null), friend?.username); }
  catch (e) { onlineMsg(online.errorText(e)); }
  finally { $('play').disabled = false; }
}

function showInvite(g, friendName) {
  OL.game = g;
  OL.ratedShown = null;
  $('inviteTitle').textContent = friendName ? `Výzva pro ${friendName}` : 'Pozvánka je připravená';
  $('inviteHint').textContent = friendName
    ? `${friendName} uvidí výzvu v aplikaci (stránka Profil → Přátelé). Partie začne, jakmile ji přijme.${g.rated ? ' Hodnocená partie.' : ' Přátelská partie – bez ratingu.'}`
    : `Pošli kamarádovi odkaz nebo kód. Hra začne, jakmile se připojí (musí mít účet).${g.rated ? ' Hodnocená partie.' : ' Přátelská partie – bez ratingu.'}`;
  $('inviteWait').textContent = friendName ? `Čekám, až ${friendName} přijme výzvu…` : 'Čekám na soupeře…';
  $('inviteCode').textContent = g.code;
  $('inviteLink').value = inviteUrl(g.code);
  $('invite').hidden = false; $('play').hidden = true; $('onlineBox').hidden = true; $('gameOpts').hidden = true;
  $('shareLink').hidden = !navigator.share;
  watchGame(g.id);
}
function hideInvite() {
  $('invite').hidden = true; $('play').hidden = false;
  $('onlineBox').hidden = cfg.engine !== 'online';
  updateSetup();
}

async function onlineJoin(code) {
  if (needLogin()) return;
  if (inGame()) { onlineMsg('Nejdřív dohraj nebo vzdej rozehranou partii.'); return; }
  code = (code || '').trim().toUpperCase();
  if (!/^[0-9A-F]{6}$/.test(code)) { onlineMsg('Kód má 6 znaků (čísla a písmena A–F).'); return; }
  $('joinBtn').disabled = true;
  try {
    const g = await online.join(code, myName());
    onlineMsg('', '');
    if (g.status === 'active') startOnline(g);
    else onlineMsg(g.status === 'finished' ? 'Tahle partie už skončila.' : 'Hra zatím nezačala.');
  } catch (e) { onlineMsg(online.errorText(e)); }
  finally { $('joinBtn').disabled = false; }
}

function startOnline(g) {
  const uid = account.currentUser()?.id;
  const me = g.white === uid ? 'w' : 'b';
  if (RV.active) { RV.active = false; RV.tok++; }
  hideInvite();
  chalStarted();
  if (location.search.includes('hra=')) history.replaceState(null, '', location.pathname);
  const c = new Chess();
  for (const u of g.moves) c.move(uciObj(u));
  OL.game = g; OL.applied = g.moves.length; OL.ratedShown = null; OL.reactSeen = { w: g.react_at_w, b: g.react_at_b };
  Object.assign(G, {
    chess: c, player: me, orient: me, engine: 'online', level: 0, mode: cfg.mode, coach: false,
    pending: null, lastMove: c.history({ verbose: true }).at(-1) || null, selected: null, arrows: [], saved: null,
    oppName: (me === 'w' ? g.black_name : g.white_name) || 'Soupeř', free: false, startFen: null, record: null,
  });
  G.reqId++;
  clearCandidates();
  $('result').hidden = true;
  CK.enabled = g.base_ms != null; CK.inc = g.inc_ms || 0;
  showLive(true);
  showTab('game');
  if (G.mode === 'physical') vision.setReference();
  buildBoard();
  renderMoves();
  watchGame(g.id);
  tone(520, 0.1); tone(780, 0.14, 'triangle', 0.12, 0.09);
  say(`Online partie začíná. Hraješ ${me === 'w' ? 'bílými' : 'černými'} proti hráči ${G.oppName}.`);
  if (c.turn() === me) toPlayer(); else waitOpponent();
  syncClocks(g, true);
  renderOnlineBar();
  if (g.status === 'finished') { finishOnline(g); showRatingResult(g); }
  renderChallengeBar();
}

function waitOpponent() {
  setPhase('thinking');
  setStatus(`Na tahu je ${G.oppName}…`, 'Počkej na tah soupeře.');
  if (OL.game) syncClocks(OL.game, false);
}

// Hodiny podle serveru. Běží jen strana na tahu, a to až od druhého tahu každé strany.
function syncClocks(g, fresh) {
  if (g.base_ms == null) { CK.enabled = false; CK.running = null; renderClocks(); return; }
  CK.enabled = true;
  CK.t = { w: g.clock_w, b: g.clock_b };
  CK.running = null;
  const plies = Math.max(g.moves.length, G.chess.history().length);
  if (g.status === 'active' && plies >= 2) {
    const turn = plies % 2 === 0 ? 'w' : 'b';
    // po čerstvém tahu ber čas od teď (nezávisle na hodinách počítače), při návratu do hry od posledního tahu
    if (plies === g.moves.length && fresh && g.last_move_at) CK.t[turn] -= Math.max(0, Date.now() - Date.parse(g.last_move_at));
    CK.running = turn; CK.last = performance.now();
  }
  renderClocks();
}

function onOnlineRow(row) {
  if (!row || !OL.game || row.id !== OL.game.id) return;
  if (Date.parse(row.updated_at) < Date.parse(OL.game.updated_at)) return;   // starší stav
  const prev = OL.game;
  OL.game = row;
  handleReactions(row);
  if (row.status === 'aborted') {
    if (!$('invite').hidden) { hideInvite(); onlineMsg(row.reason === 'Výzva odmítnuta' ? 'Soupeř výzvu odmítl.' : 'Pozvánka byla zrušena.', ''); chalEnded(row.reason === 'Výzva odmítnuta'); }
    else if (G.engine === 'online' && inGame()) endGame('Partie zrušena', row.reason || 'Soupeř partii zrušil');
    stopWatch();
    return;
  }
  if (!$('invite').hidden) { if (row.status === 'active') startOnline(row); return; }
  if (G.engine !== 'online') return;
  if (row.rematch_id && !prev.rematch_id) {
    online.get(row.rematch_id).then(startOnline).catch(e => setStatus('Odvetu se nepodařilo načíst', online.errorText(e), true));
    return;
  }
  const newMoves = row.moves.length > OL.applied;
  for (let i = OL.applied; i < row.moves.length; i++) {
    OL.applied = i + 1;
    if (i < G.chess.history().length) continue;        // můj tah, už je na desce
    opponentMove(row.moves[i]);
  }
  if (newMoves || row.status !== prev.status || row.clock_w !== prev.clock_w || row.clock_b !== prev.clock_b) syncClocks(row, false);
  if (row.status === 'finished') { finishOnline(row); showRatingResult(row); }
  renderOnlineBar();
}

// Změna ratingu po hodnocené partii (spočítá ji server)
function showRatingResult(g) {
  if (OL.ratedShown === g.id || G.phase !== 'over') return;
  const el = $('resultRating');
  if (!g.rated) { OL.ratedShown = g.id; el.textContent = 'Přátelská partie – rating se nemění'; el.className = 'result-rating muted'; el.hidden = false; return; }
  const d = G.player === 'w' ? g.white_delta : g.black_delta, before = G.player === 'w' ? g.white_rating : g.black_rating;
  if (d == null) return;                                 // počká na další stav ze serveru
  OL.ratedShown = g.id;
  el.innerHTML = `Rating ${MODE_INFO[qMode(g.time_control)][0]} <b>${before + d}</b> <em class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' + d : '−' + -d}</em>`;
  el.className = 'result-rating'; el.hidden = false;
  G.saved?.then(id => id && account.updateGame(id, { rating_delta: d })).then(() => { HIST.stale = true; }).catch(() => {});
  loadProfile();
}

function opponentMove(uci) {
  let mv;
  try { mv = new Chess(G.chess.fen()).move(uciObj(uci)); }
  catch { setStatus('Soupeřův tah nesedí', 'Načítám partii znovu…', true); resyncOnline(); return; }
  if (G.mode === 'screen' || !vision.ready()) { commitEngineMove(mv); return; }
  G.pending = mv;
  setPhase('execute');
  render();
  const text = describe(mv);
  setStatus(`${G.oppName}: ${czSan(mv.san)}`, `${text}. Proveď tah na šachovnici a zmáčkni mezerník.`);
  tone(880, 0.09, 'sine', 0.12);
  say(text + '.');
}

function finishOnline(g) {
  if (G.pending) commitEngineMove(G.pending);          // tah soupeře, který partii ukončil
  if (G.phase === 'over' || G.phase === 'setup') return;
  const won = g.result !== '1/2-1/2' && (g.result === '1-0') === (G.player === 'w');
  endGame(g.result === '1/2-1/2' ? 'Remíza' : won ? 'Výhra!' : 'Prohra', g.reason || '');
}

async function onlineSend(mv) {
  const g = G.chess, id = OL.game.id, ply = g.history().length - 1;
  let result = null, reason = null;
  if (g.isCheckmate()) { result = g.turn() === 'w' ? '0-1' : '1-0'; reason = 'Šach mat'; }
  else if (g.isGameOver()) {
    result = '1/2-1/2';
    reason = g.isStalemate() ? 'Pat' : g.isThreefoldRepetition() ? 'Trojí opakování pozice' : g.isInsufficientMaterial() ? 'Nedostatek materiálu' : 'Pravidlo 50 tahů';
  }
  try { onOnlineRow(await online.move(id, ply, mv.from + mv.to + (mv.promotion || ''), result, reason)); }
  catch (e) {
    setStatus('Tah se nepodařilo odeslat', online.errorText(e), true);
    resyncOnline();
  }
}

async function resyncOnline() {
  if (!OL.game) return;
  try { startOnline(await online.get(OL.game.id)); } catch { /* zkusí to další dotaz */ }
}

async function onlineAction(act) {
  if (!OL.game) return;
  try { onOnlineRow(await online.action(OL.game.id, act)); }
  catch (e) { setStatus('Akce se nepovedla', online.errorText(e), true); }
}

function renderOnlineBar() {
  const g = OL.game, bar = $('onlineBar');
  if (G.engine !== 'online' || !g) { bar.hidden = true; return; }
  const me = G.player, op = opp(me);
  let html = '';
  if (inGame()) {
    html = `<div class="who">Online partie · kód ${esc(g.code)}</div>`;
    if (g.draw_offer === op) html += `<span>${esc(G.oppName)} nabízí remízu.</span><button class="btn green" data-ol="accept_draw">Přijmout</button><button class="btn" data-ol="decline_draw">Odmítnout</button>`;
    else if (g.draw_offer === me) html += '<span class="muted">Nabídl jsi remízu, čeká se na soupeře.</span>';
    if (g.moves.length < 2) html += '<button class="btn subtle" data-ol="abort">Zrušit partii</button>';
  } else if (G.phase === 'over' && g.status === 'finished') {
    if (g.rematch_offer === op) html = `<span>${esc(G.oppName)} chce odvetu.</span><button class="btn green" data-ol="rematch">Přijmout odvetu</button>`;
    else if (g.rematch_offer === me) html = '<span class="muted">Čekám, jestli soupeř přijme odvetu…</span>';
  }
  bar.innerHTML = html;
  bar.hidden = !html;
  $('drawBtn').disabled = !!g.draw_offer || !inGame();
  $('resultRematch').hidden = !(G.phase === 'over' && g.status === 'finished' && !g.rematch_id);
  $('resultRematch').textContent = g.rematch_offer === op ? 'Přijmout odvetu' : g.rematch_offer === me ? 'Odveta nabídnuta…' : 'Odveta';
  $('resultRematch').disabled = g.rematch_offer === me;
}

$('onlineBar').onclick = e => { const b = e.target.closest('[data-ol]'); if (b) onlineAction(b.dataset.ol); };
$('drawBtn').onclick = () => { if (G.engine === 'online' && inGame()) onlineAction('offer_draw'); };
$('resultRematch').onclick = () => onlineAction('rematch');
$('joinBtn').onclick = () => onlineJoin($('joinCode').value);
$('joinCode').onkeydown = e => { if (e.key === 'Enter') onlineJoin($('joinCode').value); };
$('copyLink').onclick = async () => {
  try { await navigator.clipboard.writeText($('inviteLink').value); $('copyLink').textContent = 'Zkopírováno ✓'; }
  catch { $('inviteLink').select(); }
  setTimeout(() => { $('copyLink').textContent = 'Kopírovat'; }, 2000);
};
$('shareLink').onclick = () => navigator.share?.({ title: 'Zahraj si se mnou šachy', text: `Kód hry: ${OL.game?.code}`, url: $('inviteLink').value }).catch(() => {});
$('cancelInvite').onclick = cancelOutgoing;
async function cancelOutgoing() {
  if (OL.game?.status === 'waiting') { try { await online.action(OL.game.id, 'cancel'); } catch { /* nic */ } }
  stopWatch(); OL.game = null; hideInvite(); CH.out = null; renderOutBar();
}

// Pozvánka z odkazu (?hra=KÓD)
function checkInviteLink() {
  const code = new URLSearchParams(location.search).get('hra');
  if (!code) return;
  cfg.engine = 'online'; SETUP.tab = null; updateSetup();
  $('joinCode').value = code.toUpperCase();
  showTab('game');
  if (account.currentUser()) onlineMsg(`Pozvánka do online hry (kód ${code.toUpperCase()}). Klikni na „Připojit se“.`, 'ok');
  else onlineMsg('Máš pozvánku do online hry. Nejdřív se přihlas nebo zaregistruj na stránce Profil, pak klikni na „Připojit se“.', 'ok');
}

// ================================================================ hráči: profil, přátelé, žebříček, výzvy
const PL = { me: null, fr: null, ladder: null, chal: [], stop: null, ld: 'all', lm: 'overall', graph: 'overall', ratings: null, op: null, ptab: 'overview', seen: new Set() };
const plMsg = (id, t, kind = 'err') => { const m = $(id); m.textContent = t; m.className = 'small ' + kind; };
const initial = n => esc((n || '?')[0].toUpperCase());

function socialStart(user) {
  socialStop();
  PL.me = { id: user.id };
  $('plOff').hidden = true; $('plIn').hidden = false;
  loadProfile(account.displayName(user));
  refreshSocial();
  loadMyRatings();
  PL.stop = social.watchChallenges(user.id, refreshSocial);
  triResume();
  checkAdmin().then(() => { if (G.phase === 'setup') updateSetup(); });
}
function socialStop() {
  if (PL.stop) PL.stop();
  Object.assign(PL, { me: null, fr: null, ladder: null, chal: [], stop: null, ratings: null, op: null, seen: new Set() });
  renderHomeFriends();
  $('navAdmin').hidden = true;
  if (view() === 'admin') go('#/');
  $('plOff').hidden = false; $('plIn').hidden = true;
  renderChallengeBar(); renderBadge();
}
async function loadProfile(name) {
  if (!PL.me) return;
  try {
    const p = await social.ensureProfile(name || account.displayName(account.currentUser()));
    if (PL.me?.id !== p.id) return;
    PL.me = p; renderProfile();
    if (PL.ptab === 'games') ccRender();
  } catch (e) { plMsg('plMsg', social.errorText(e)); }
}
function renderProfile() {
  const p = PL.me;
  if (!p?.username) return;
  $('plName').textContent = p.username;
  $('pAvatar').innerHTML = avatarInner(p);
  $('plRanks').innerHTML = rankChips(p, true);
  renderRankCard();
  if (TR.tab === 'puzzles' && view() === 'train') renderPzSide();
  $('plRating').textContent = p.rating;
  $('plSub').textContent = p.games
    ? `${plural(p.games, 'hodnocená partie', 'hodnocené partie', 'hodnocených partií')} · V ${p.wins} / R ${p.draws} / P ${p.losses} · nejvyšší ${p.peak_rating}`
    : 'Zatím žádná hodnocená partie';
  renderRatingsAll(); renderHome();
}
async function refreshSocial() {
  const me = PL.me?.id;
  if (!me) return;
  try {
    const [chal, fr] = await Promise.all([social.challenges(me), social.friends(me)]);
    if (PL.me?.id !== me) return;
    const fresh = chal.filter(c => !PL.seen.has(c.id));
    chal.forEach(c => PL.seen.add(c.id));
    if (fresh.length && PL.chal !== null) { tone(660, 0.12); tone(880, 0.16, 'triangle', 0.12, 0.12); }
    PL.chal = chal; PL.fr = fr; checkAchievements();
    renderChallenges(); renderFriends(); renderChallengeBar(); renderBadge();
  } catch { /* zkusí to příště */ }
}
function renderBadge() {
  const n = PL.chal.length + (PL.fr?.incoming.length || 0);
  $('playersBadge').hidden = !n; $('playersBadge').textContent = n;
  const f = PL.fr?.incoming.length || 0;
  $('friendsBadge').hidden = !f; $('friendsBadge').textContent = f;
}
function chalText(c) {
  const name = c.white === c.creator ? c.white_name : c.black_name, rt = c.white === c.creator ? c.white_rating : c.black_rating;
  const col = c.white === c.creator ? 'černými' : 'bílými';
  return `<b>${esc(name)}</b>${rt ? ` (${rt})` : ''} tě vyzývá · ${esc(tcLabel(c.time_control))} · hraješ ${col} · ${c.rated ? 'hodnocená' : 'přátelská'}`;
}
const chalButtons = c => `<button class="btn green" data-chal="${esc(c.code)}">Přijmout</button><button class="btn subtle" data-decl="${esc(c.id)}">Odmítnout</button>`;
function renderChallenges() {
  const html = PL.chal.length ? '<h3>Výzvy</h3>' + PL.chal.map(c => `<div class="chal">${ICON.swords}<span>${chalText(c)}</span><div>${chalButtons(c)}</div></div>`).join('') : '';
  $('challengeList').innerHTML = html;
  renderHomeTop();
}
function renderChallengeBar() {
  const c = PL.chal[0], bar = $('challengeBar');
  bar.hidden = !c || inGame() || !$('invite').hidden;
  if (!bar.hidden) bar.innerHTML = `${ICON.swords}<span>${chalText(c)}</span>${chalButtons(c)}`;
}
async function acceptChallenge(code) {
  if (inGame()) { toast('Nejdřív dohraj nebo vzdej rozehranou partii.', 'err'); return; }
  if (RV.active) closeReview();
  await onlineJoin(code);
  if (G.engine !== 'online' || !inGame()) { showTab('game'); }
  refreshSocial();
}
async function declineChallenge(id) {
  try { await online.action(id, 'decline'); } catch { /* už neplatí */ }
  refreshSocial();
}
function friendRow(p, buttons) {
  return `<div class="prow"><div class="pav">${avatarInner(p)}</div><div class="pn plink" data-user="${esc(p.username)}"><b>${esc(p.username)}${rankChips(p)}</b><small>${p.rating} · ${plural(p.games, 'partie', 'partie', 'partií')}</small></div>${buttons}</div>`;
}
function renderFriends() {
  const fr = PL.fr;
  if (!fr) { $('friendList').innerHTML = '<p class="muted small">Načítám…</p>'; return; }
  let html = '';
  if (fr.incoming.length) html += '<h3>Žádosti o přátelství</h3>' + fr.incoming.map(p => friendRow(p,
    `<button class="btn green" data-facc="${esc(p.id)}">Přijmout</button><button class="btn subtle" data-fdec="${esc(p.id)}">✕</button>`)).join('');
  renderHomeFriends();
  html += `<h3>Přátelé (${fr.friends.length})</h3>`;
  html += fr.friends.length ? fr.friends.map(p => friendRow(p,
    `<button class="btn green" data-vs="${esc(p.id)}" data-name="${esc(p.username)}">Vyzvat</button><button class="btn subtle" data-frem="${esc(p.id)}" data-name="${esc(p.username)}" title="Odebrat z přátel">✕</button>`)).join('')
    : '<p class="muted small">Zatím nikoho. Přidej kamaráda podle jeho přezdívky (svoji vidí nahoře na stránce Profil).</p>';
  if (fr.outgoing.length) html += '<h3>Čeká na potvrzení</h3>' + fr.outgoing.map(p => friendRow(p,
    `<button class="btn subtle" data-frem="${esc(p.id)}" data-name="${esc(p.username)}" title="Zrušit žádost">✕</button>`)).join('');
  $('friendList').innerHTML = html;
}
async function loadLadder() {
  document.querySelectorAll('#ladderMode button').forEach(b => b.classList.toggle('on', b.dataset.lm === PL.lm));
  document.querySelectorAll('#ladderSeg button').forEach(b => b.classList.toggle('on', b.dataset.ld === PL.ld));
  if (!PL.me) { $('ladder').innerHTML = '<p class="muted small">Žebříčky uvidíš po přihlášení. <a href="#/profil">Přihlásit se ›</a></p>'; return; }
  const key = PL.lm + PL.ld;
  if (PL.ladderKey !== key) $('ladder').innerHTML = '<p class="muted small"><span class="spinner sm"></span> Načítám…</p>';
  try {
    const ids = PL.ld === 'friends' ? [PL.me.id, ...(PL.fr?.friends || []).map(p => p.id)] : null;
    const rows = PL.lm === 'overall' ? (ids ? await social.profilesById(ids) : await social.leaderboard())
      : PL.lm === 'puzzle' ? (ids ? await social.profilesById(ids) : await social.puzzleLeaderboard())
      : await social.leaderboardMode(PL.lm, ids);
    if (PL.lm + PL.ld !== key) return;
    PL.ladderKey = key;
    PL.ladder = PL.lm === 'puzzle'
      ? rows.filter(r => r.puzzles > 0 || r.id === PL.me.id).sort((a, b) => b.puzzle_rating - a.puzzle_rating || b.puzzles - a.puzzles)
      : rows.filter(r => r.games > 0 || r.id === PL.me.id).sort((a, b) => b.rating - a.rating || b.games - a.games);
    renderLadder();
  } catch (e) { $('ladder').innerHTML = `<p class="small err">${esc(social.errorText(e))}</p>`; }
}
function renderLadder() {
  const rows = PL.ladder || [];
  $('ladder').innerHTML = rows.length ? rows.map((p, i) => `<div class="prow ${p.id === PL.me?.id ? 'me' : ''}" data-user="${esc(p.username)}">
      <div class="rank ${i < 3 ? 'top' + (i + 1) : ''}">${i + 1}</div><div class="pav">${avatarInner(p)}</div>
      <div class="pn"><b>${esc(p.username)}${rankChips(p)}</b><small>${PL.lm === 'puzzle' ? `${plural(p.puzzles, 'úloha', 'úlohy', 'úloh')} · úspěšnost ${p.puzzles ? Math.round((p.puzzles_won / p.puzzles) * 100) : 0} %` : `${plural(p.games, 'partie', 'partie', 'partií')} · V ${p.wins} / R ${p.draws} / P ${p.losses}`}</small></div><div class="prt">${PL.lm === 'puzzle' ? p.puzzle_rating : p.rating}</div></div>`).join('')
    : PL.lm === 'puzzle' ? '<p class="muted small">Zatím nikdo nevyřešil žádnou úlohu. <a href="#/trenink">Buď první ›</a></p>'
    : `<p class="muted small">V ${PL.lm === 'overall' ? 'celkovém žebříčku' : 'módu ' + MODE_INFO[PL.lm][0]} zatím nikdo nemá dohranou hodnocenou partii. Buď první!</p>`;
}
function buildPlayers() {
  document.querySelectorAll('#ladderSeg button').forEach(b => b.onclick = () => { PL.ld = b.dataset.ld; loadLadder(); });
  document.querySelectorAll('#ladderMode button').forEach(b => b.onclick = () => { PL.lm = b.dataset.lm; loadLadder(); });
  $('plRename').onclick = () => { $('renameForm').hidden = !$('renameForm').hidden; $('renameIn').value = PL.me?.username || ''; $('renameIn').focus(); };
  $('renameForm').onsubmit = async e => {
    e.preventDefault();
    try { PL.me = await social.setUsername($('renameIn').value.trim()); renderProfile(); $('renameForm').hidden = true; plMsg('plMsg', 'Přezdívka změněna.', 'ok'); }
    catch (err) { plMsg('plMsg', social.errorText(err)); }
  };
  $('addFriend').onsubmit = async e => {
    e.preventDefault();
    const name = $('friendIn').value.trim();
    if (!name) return;
    try {
      const r = await social.friendRequest(name);
      plMsg('friendMsg', r === 'accepted' ? `${name} je teď tvůj přítel.` : r === 'exists' ? 'Žádost už jsi poslal.' : `Žádost odeslána hráči ${name}.`, 'ok');
      $('friendIn').value = ''; refreshSocial();
    } catch (err) { plMsg('friendMsg', social.errorText(err)); }
  };
  $('friendList').onclick = e => friendAction(e, 'friendMsg');
  $('opActions').onclick = e => friendAction(e, 'opMsg');
}
async function friendAction(e, msg) {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.dataset.facc) await social.friendRespond(b.dataset.facc, true);
      else if (b.dataset.fdec) await social.friendRespond(b.dataset.fdec, false);
      else if (b.dataset.frem) { if (!confirm(`Odebrat ${b.dataset.name}?`)) return; await social.friendRemove(b.dataset.frem); }
      else if (b.dataset.addf) { const r = await social.friendRequest(b.dataset.addf); plMsg(msg, r === 'accepted' ? 'Teď jste přátelé.' : 'Žádost o přátelství odeslána.', 'ok'); }
      else if (b.dataset.vs) {
        openChallenge(b.dataset.vs);
        return;
      }
      await refreshSocial();
      if (view() === 'player' && PL.op) openPlayer(PL.op.username);
    } catch (err) { plMsg(msg, social.errorText(err)); }
}
function buildChallenges() {
  const onChal = e => {
    const a = e.target.closest('[data-chal]'), d = e.target.closest('[data-decl]');
    if (a) acceptChallenge(a.dataset.chal);
    if (d) declineChallenge(d.dataset.decl);
  };
  $('challengeList').onclick = onChal;
  $('challengeBar').onclick = onChal;
  $('homeChallenges').onclick = e => { if (e.target.closest('[data-resume]')) { go('#/hrat'); showTab('game'); } else onChal(e); };
}

// ================================================================ stránky: Domů, Hrát, Profil, Žebříčky, profil hráče
const ROUTES = { '': 'home', hrat: 'play', tri: 'tri', admin: 'admin', trenink: 'train', profil: 'profile', zebricky: 'ladder', hrac: 'player' };
const VIEW_HASH = { home: '#/', play: '#/hrat', tri: '#/tri', admin: '#/admin', train: '#/trenink', profile: '#/profil', ladder: '#/zebricky' };
const PROF_SUB = { '': 'overview', partie: 'games', statistiky: 'stats', uspechy: 'ach', pratele: 'friends' };
const PROF_HASH = { overview: '#/profil', games: '#/profil/partie', stats: '#/profil/statistiky', ach: '#/profil/uspechy', friends: '#/profil/pratele' };
const MODE_INFO = { overall: ['Celkový', ICON.trophy], bullet: ['Bullet', ICON.bolt], blitz: ['Blitz', ICON.flame], rapid: ['Rapid', ICON.clock], classical: ['Klasika', ICON.hourglass],
  tri: ['3 hráči', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z"/><path d="M12 12V3M12 12l8 4.5M12 12l-8 4.5" opacity=".55"/></svg>'] };
const view = () => document.body.dataset.view;
const signedDelta = d => (d >= 0 ? '+' + d : '−' + -d);
function go(h) {
  if ((location.hash || '#/') === h) route();
  else location.hash = h;
}
function route() {
  const [, a = '', b = ''] = (location.hash || '#/').split('/');
  let sub = '';
  try { sub = decodeURIComponent(b); } catch { /* špatný odkaz */ }
  showView(ROUTES[a] || 'home', sub);
}
function showView(v, sub = '') {
  const prev = view();
  document.body.dataset.view = v;
  document.querySelectorAll('.view').forEach(s => { s.hidden = s.dataset.view !== v; });
  document.querySelectorAll('#appnav button').forEach(b => b.classList.toggle('active', b.dataset.view === (v === 'player' ? 'ladder' : v === 'tri' ? 'play' : v)));
  if (v !== prev) window.scrollTo(0, 0);
  if (v === 'home') { renderHome(); if (HIST.stale) loadHistory(); if (PL.me) { refreshSocial(); loadMyRatings(); } }
  if (v === 'profile') { setProfTab(PROF_SUB[sub] || 'overview'); if (HIST.stale) loadHistory(); if (PL.me) { refreshSocial(); loadProfile(); loadMyRatings(); } }
  if (v === 'ladder') loadLadder();
  if (v === 'player') openPlayer(sub);
  if (v === 'play') placeVideo();
  if (v === 'train') showTrain(sub);
  if (v === 'tri' || prev === 'tri') triShown(v === 'tri');
  if (v === 'admin' || prev === 'admin') adminShown(v === 'admin');
  if (v !== 'train') TR.shown = false;
  renderChallengeBar();
}

// --- karty s ratingy
function ratingCards(p, rs, active) {
  const by = Object.fromEntries((rs || []).map(r => [r.mode, r]));
  return ['overall', ...social.MODES].map(m => {
    const r = m === 'overall' ? (p && { rating: p.rating, games: p.games }) : by[m];
    const played = r && r.games > 0;
    return `<button class="rcard ${active === m ? 'on' : ''} ${played ? '' : 'none'}" data-rm="${m}">
      <span class="ri">${MODE_INFO[m][1]}</span><span class="rn">${MODE_INFO[m][0]}</span>
      <b>${played ? r.rating : '–'}</b><small>${played ? plural(r.games, 'partie', 'partie', 'partií') : 'zatím nehráno'}</small></button>`;
  }).join('');
}
async function loadMyRatings() {
  const me = PL.me?.id;
  if (!me) return;
  try {
    const rs = await social.ratingsOf(me);
    if (PL.me?.id !== me) return;
    PL.ratings = rs; renderRatingsAll();
    if (view() === 'profile' && PL.ptab === 'overview') loadGraph();
  } catch { /* zkusí to příště */ }
}
function renderRatingsAll() {
  if (!PL.me?.username) return;
  $('homeRatings').innerHTML = ratingCards(PL.me, PL.ratings);
  $('profRatings').innerHTML = ratingCards(PL.me, PL.ratings, PL.graph);
  const by = Object.fromEntries((PL.ratings || []).map(r => [r.mode, r]));
  const row = (m, r) => {
    const pct = r?.games ? Math.round(((r.wins + r.draws / 2) / r.games) * 100) + ' %' : '–';
    return `<tr><td>${MODE_INFO[m][1]} ${MODE_INFO[m][0]}</td><td><b>${r?.games ? r.rating : '–'}</b></td><td>${r?.games ? r.peak : '–'}</td>
      <td>${r?.games || 0}</td><td>${r?.games ? `<b class="w">${r.wins}</b> / ${r.draws} / <b class="l">${r.losses}</b>` : '–'}</td><td>${pct}</td></tr>`;
  };
  const p = PL.me;
  const card = (m, r) => {
    const g = r?.games || 0, sc = g ? Math.round(((r.wins + r.draws / 2) / g) * 100) : 0;
    return `<div class="mcard ${m} ${g ? '' : 'empty'}"><div class="mc-head"><span class="mc-ic">${MODE_INFO[m][1]}</span><b>${MODE_INFO[m][0]}</b></div>
      <div class="mc-rating">${g ? r.rating : '–'}</div>
      <div class="mc-meta">${g ? `nejvýš <b>${r.peak}</b> · ${g} ${g === 1 ? 'partie' : g < 5 ? 'partie' : 'partií'}` : 'zatím bez partie'}</div>
      ${g ? `<div class="wdl thin"><i class="w" style="width:${r.wins / g * 100}%"></i><i class="d" style="width:${r.draws / g * 100}%"></i><i class="l" style="width:${r.losses / g * 100}%"></i></div>
      <div class="mc-wdl"><span class="w">${r.wins}</span> / ${r.draws} / <span class="l">${r.losses}</span><span>${sc} %</span></div>` : ''}</div>`;
  };
  void row;
  $('modeStats').innerHTML = `<div class="mcards">${card('overall', { rating: p.rating, peak: p.peak_rating, games: p.games, wins: p.wins, draws: p.draws, losses: p.losses })}
    ${social.MODES.map(m => card(m, by[m])).join('')}</div>
    <p class="muted small">Tempo určuje mód: bullet do 3 minut, blitz do 10, rapid do 60, klasika nad 60 minut a partie bez času (minuty + 40 × přídavek).</p>`;
  checkAchievements();
}

// --- graf vývoje ratingu (SVG)
// rating začíná na 400 – pokud historie pokrývá všechny partie, přidá výchozí bod
function withStart(pts, games) {
  return pts.length && pts.length === games ? [{ rating: 400, created_at: pts[0].created_at }, ...pts] : pts;
}
function modeGames(p, rs, mode) {
  return mode === 'overall' ? p?.games : (rs || []).find(r => r.mode === mode)?.games;
}
function drawGraph(el, pts) {
  if (pts.length < 2) { el.innerHTML = '<p class="muted small">Graf se ukáže po první hodnocené partii v tomhle módu.</p>'; return; }
  const W = 600, H = 170, P = 6, ys = pts.map(p => p.rating);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (hi - lo < 40) { const mid = (hi + lo) / 2; lo = mid - 20; hi = mid + 20; }
  const x = i => P + (i * (W - 2 * P)) / (pts.length - 1), y = v => H - P - ((v - lo) * (H - 2 * P)) / (hi - lo);
  const line = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.rating).toFixed(1)}`).join(' ');
  const last = ys.at(-1), diff = last - ys[0], id = 'gf-' + el.id;
  const d = new Intl.DateTimeFormat('cs-CZ', { day: 'numeric', month: 'numeric', year: '2-digit' });
  el.innerHTML = `<div class="g-head"><b>${last}</b> <em class="${diff >= 0 ? 'up' : 'down'}">${signedDelta(diff)}</em>
      <span class="muted small">nejvýš ${Math.max(...ys)} · nejníž ${Math.min(...ys)}</span></div>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="g-svg" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f5c518" stop-opacity=".35"/><stop offset="1" stop-color="#f5c518" stop-opacity="0"/></linearGradient></defs>
      <polygon points="${x(0)},${H} ${line} ${x(pts.length - 1)},${H}" fill="url(#${id})"/>
      <polyline points="${line}" fill="none" stroke="#f5c518" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    </svg>
    <div class="g-foot muted small"><span>${d.format(new Date(pts[0].created_at))}</span><span>${d.format(new Date(pts.at(-1).created_at))}</span></div>`;
}
async function loadGraph() {
  if (!PL.me?.id) return;
  const mode = PL.graph;
  $('graphTitle').textContent = `Vývoj ratingu – ${MODE_INFO[mode][0]}`;
  try {
    const pts = await social.ratingHistory(PL.me.id, mode);
    if (PL.graph === mode) drawGraph($('ratingGraph'), withStart(pts, modeGames(PL.me, PL.ratings, mode)));
  } catch (e) { $('ratingGraph').innerHTML = `<p class="small err">${esc(social.errorText(e))}</p>`; }
}

// --- profil
function setProfTab(t) {
  PL.ptab = t;
  document.querySelectorAll('#profTabs button').forEach(b => b.classList.toggle('on', b.dataset.pt === t));
  document.querySelectorAll('[data-pp]').forEach(d => { d.hidden = d.dataset.pp !== t; });
  if (t === 'overview') loadGraph();
  if (t === 'ach') renderAchievements();
  if (t === 'games') ccRender();
}

// --- import partií z chess.com (ověření účtu i stahování dělá server, aplikace jen ukazuje stav)
const CC = { busy: false };
async function ccRender(msg) {
  const uid = account.currentUser()?.id, body = $('ccBody');
  if (!uid) return;
  if (!body.innerHTML.trim()) body.innerHTML = '<p class="muted small">Načítám…</p>';
  if (msg !== undefined) $('ccMsg').innerHTML = msg;
  let s;
  try { s = await social.chesscomState(uid); } catch (e) { body.innerHTML = `<p class="small err">${esc(social.chesscomError(e))}</p>`; return; }
  if (s.chesscom) {
    body.innerHTML = `<p class="muted small">Propojeno s účtem <b>${esc(s.chesscom)}</b>. Stáhne tvoje partie do historie. Hodnocené partie proti lidem změní tvůj rating podle ratingu soupeře na chess.com. Každá partie se započítá jen jednou.</p>
      <div class="row cc-row"><select id="ccMonths"><option value="1">Poslední měsíc</option><option value="3" selected>Poslední 3 měsíce</option><option value="12">Poslední rok</option></select>
      <button class="btn green" id="ccImport" type="button">Importovat partie</button><button class="btn subtle" id="ccUnlink" type="button">Odpojit</button></div>`;
    $('ccImport').onclick = ccImport;
    $('ccUnlink').onclick = async () => { if (!confirm('Odpojit chess.com účet? Už naimportované partie a rating zůstanou.')) return; try { await social.chesscomUnlink(); ccRender(''); } catch (e) { $('ccMsg').textContent = social.chesscomError(e); } };
  } else if (s.chesscom_pending) {
    body.innerHTML = `<p class="small">Ověř, že účet <b>${esc(s.chesscom_pending)}</b> je tvůj: na chess.com otevři <a href="https://www.chess.com/settings" target="_blank" rel="noopener">Nastavení → Profil</a> a do pole <b>Lokalita</b> napiš kód</p>
      <div class="cc-code">${esc(s.chesscom_code)}</div>
      <p class="muted small">Ulož profil a klikni na Ověřit. Po ověření můžeš kód z profilu zase smazat.</p>
      <div class="row cc-row"><button class="btn green" id="ccVerify" type="button">Ověřit</button><button class="btn subtle" id="ccCancel" type="button">Zrušit</button></div>`;
    $('ccVerify').onclick = async () => {
      $('ccVerify').disabled = true; $('ccMsg').textContent = 'Ověřuji na chess.com…';
      try { await social.chesscomVerify(); ccRender('Účet je ověřený. Teď můžeš importovat partie.'); }
      catch (e) { $('ccMsg').textContent = social.chesscomError(e); $('ccVerify').disabled = false; }
    };
    $('ccCancel').onclick = async () => { try { await social.chesscomUnlink(); ccRender(''); } catch (e) { $('ccMsg').textContent = social.chesscomError(e); } };
  } else {
    body.innerHTML = `<p class="muted small">Stáhni si svoje partie z chess.com do historie a rozboru. Hodnocené partie proti lidem ti změní rating podle síly soupeře, proto je potřeba jednou ověřit, že účet je opravdu tvůj.</p>
      <form class="row join" id="ccLinkForm"><input id="ccUser" maxlength="25" placeholder="Uživatelské jméno na chess.com" autocomplete="off" spellcheck="false"><button class="btn green" type="submit">Propojit</button></form>`;
    $('ccLinkForm').onsubmit = async e => {
      e.preventDefault();
      const u = $('ccUser').value.trim();
      if (!u) return;
      try { await social.chesscomLink(u); ccRender(''); } catch (err) { $('ccMsg').textContent = social.chesscomError(err); }
    };
  }
}
async function ccImport() {
  if (CC.busy) return;
  CC.busy = true;
  const b = $('ccImport');
  b.disabled = true;
  $('ccMsg').textContent = 'Stahuji partie z chess.com… (může to trvat i půl minuty)';
  try {
    const r = await social.chesscomImport(+$('ccMonths').value);
    $('ccMsg').innerHTML = !r.imported ? 'Žádné nové partie. Všechno už je naimportované.'
      : `Staženo ${r.imported} ${r.imported === 1 ? 'partie' : r.imported < 5 ? 'partie' : 'partií'}${r.rated ? `, z toho ${r.rated} hodnocených. Rating ${r.delta >= 0 ? '+' : '−'}${Math.abs(r.delta)} → <b>${r.rating}</b>` : ''}.`
        + (r.more ? ' Zbývají další, klikni ještě jednou.' : '');
    HIST.stale = true;
    loadHistory();
    loadProfile();
  } catch (e) { $('ccMsg').textContent = social.chesscomError(e); }
  CC.busy = false;
  if ($('ccImport')) $('ccImport').disabled = false;
}

// --- přehled partií (úvodní stránka a profil)
function gameRows(list) {
  if (!list.length) return '<p class="muted small">Zatím žádné partie. Dohraj partii a objeví se tady.</p>';
  const date = new Intl.DateTimeFormat('cs-CZ', { day: 'numeric', month: 'numeric' });
  return list.map(r => {
    const n = histNames(r), human = r.opponent === 'human';
    const op = human ? 'Dva hráči' : r.color === 'w' ? n.b : n.w, opr = human ? null : r.color === 'w' ? n.br : n.wr;
    const res = human ? (r.result || '*').replace('1/2-1/2', '½–½') : { win: 'Výhra', loss: 'Prohra', draw: 'Remíza' }[r.player_result] || '–';
    const d = r.rating_delta;
    const kind = r.opponent === 'online' || r.opponent === 'chesscom' ? tcLabel(r.time_control) : human ? 'u jedné desky' : 'počítač';
    return `<div class="grow" data-id="${esc(r.id)}"><span class="gi">${r.opponent === 'online' || r.opponent === 'chesscom' ? ICON.clock : human ? ICON.human : ICON.bot}</span>
      <div class="gn"><b>${esc(op)}</b>${opr ? ` <span class="muted">(${opr})</span>` : ''}<small>${esc(kind)} · ${plural(r.moves, 'tah', 'tahy', 'tahů')} · ${date.format(new Date(r.created_at))}</small></div>
      <span class="gr ${r.player_result || ''}">${res}${d != null ? ` <em class="${d >= 0 ? 'up' : 'down'}">${signedDelta(d)}</em>` : ''}</span></div>`;
  }).join('');
}
function renderRecent() {
  const user = account.currentUser();
  $('homeGames').innerHTML = user ? gameRows(HIST.games.slice(0, 5)) : '<p class="muted small">Po přihlášení se tu ukážou tvoje poslední partie.</p>';
  $('profRecent').innerHTML = gameRows(HIST.games.slice(0, 5));
  const n = user ? dayStreak() : 0;
  $('homeStreak').hidden = n < 1;
  $('homeStreak').querySelector('b').textContent = n;
  $('homeStreak').querySelector('small').textContent = n === 1 ? 'den v řadě' : n <= 4 ? 'dny v řadě' : 'dní v řadě';
}
function dayStreak() {
  const days = new Set(HIST.games.map(r => new Date(r.created_at).toDateString()));
  const d = new Date();
  if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// --- úvodní stránka
function renderHome() {
  const user = account.currentUser();
  const name = PL.me?.username || (user && account.displayName(user));
  $('homeHello').textContent = name ? `Ahoj, ${name}!` : 'Vítej v Šachách!';
  $('homeSub').textContent = user ? 'Co si dnes zahraješ?' : 'Hraj proti počítači, s kamarádem nebo online – na obrazovce i na skutečné šachovnici.';
  if (!user) $('homeRatings').innerHTML = `<div class="cta"><p>Přihlas se a hraj o rating, přidávej přátele a uvidíš se v žebříčcích.</p><a class="btn green" href="#/profil">Přihlásit / registrovat</a></div>`;
  else if (PL.me?.username) $('homeRatings').innerHTML = ratingCards(PL.me, PL.ratings);
  document.querySelectorAll('#quickTimes button').forEach(b => b.classList.toggle('on', b.dataset.qt === cfg.qtime));
  const m = MODE_INFO[qMode(cfg.qtime)][0];
  $('quickHint').textContent = `Najde ti soupeře se stejným tempem · ${m} · hodnocená partie`;
  renderHomeTop();
}
function renderHomeTop() {
  const resume = inGame() ? `<button class="resume" data-resume>${ICON.play} Máš rozehranou partii – <b>pokračovat</b> ›</button>` : '';
  const chal = PL.chal.map(c => `<div class="chal">${ICON.swords}<span>${chalText(c)}</span><div>${chalButtons(c)}</div></div>`).join('');
  $('homeChallenges').innerHTML = resume + chal;
}
// stejné rozdělení jako na serveru (online_mode)
function qMode(t) {
  if (!t || t === 'none') return 'classical';
  const [m, s] = t.split('+').map(Number), est = m * 60 + 40 * s;
  return est < 180 ? 'bullet' : est < 600 ? 'blitz' : est < 3600 ? 'rapid' : 'classical';
}
function homeStart(kind) {
  if (inGame()) { go('#/hrat'); showTab('game'); return; }
  if (kind === 'friend') { openChallenge(); return; }
  if (G.phase !== 'setup' && $('invite').hidden) toSetup();
  if (kind === 'friend') cfg.engine = 'online';
  else if (kind === 'bot' || kind === 'coach') {
    if (!isBotEngine(cfg.engine)) cfg.engine = 'bot';
    cfg.coach = kind === 'coach';
  } else if (kind === 'human') { cfg.engine = 'human'; cfg.record = false; }
  else if (kind === 'board') cfg.mode = 'physical';
  SETUP.tab = kind === 'pgn' ? 'free' : null;
  WIZ.tab = null;
  updateSetup();
  go('#/hrat');
  showTab(kind === 'board' && !vision.hasStream() ? 'camera' : 'game');
  if (kind === 'pgn') {
    const d = document.querySelector('.pgn-import');
    d.open = true; d.scrollIntoView({ block: 'center' }); $('pgnIn').focus();
  }
}
async function onlineSeek() {
  if (inGame()) { go('#/hrat'); showTab('game'); return; }
  if (!account.currentUser()) { go('#/profil'); accMsg('Pro online hru se přihlas nebo zaregistruj.', 'ok'); return; }
  if (!$('invite').hidden && OL.game?.status === 'waiting') { try { await online.action(OL.game.id, 'cancel'); } catch { /* už neplatí */ } stopWatch(); hideInvite(); }
  if (G.phase !== 'setup') toSetup();
  cfg.engine = 'online'; SETUP.tab = null; cfg.time = cfg.qtime; updateSetup();
  go('#/hrat'); showTab('game');
  $('quickPlay').disabled = true;
  try {
    const g = await online.seek(cfg.qtime, myName(), true);
    if (g.status === 'active') { startOnline(g); return; }
    showInvite(g);
    $('inviteTitle').textContent = 'Hledám soupeře…';
    $('inviteHint').textContent = `${tcLabel(g.time_control)} · ${MODE_INFO[qMode(g.time_control)][0]} · hodnocená partie. Partie začne, jakmile se připojí někdo se stejným tempem. Kamarád se může připojit i tímhle kódem.`;
    $('inviteWait').textContent = 'Hledám soupeře…';
  } catch (e) { onlineMsg(online.errorText(e)); }
  finally { $('quickPlay').disabled = false; }
}

// --- profil jiného hráče
async function openPlayer(name) {
  $('opName').textContent = name || '?'; $('opAvatar').textContent = (name || '?')[0].toUpperCase(); $('opRanks').innerHTML = '';
  $('opRating').textContent = '–'; $('opSub').textContent = ''; $('opRatings').innerHTML = '';
  $('opGraph').innerHTML = ''; $('opActions').innerHTML = ''; plMsg('opMsg', '', '');
  if (!PL.me) { plMsg('opMsg', 'Profily hráčů uvidíš po přihlášení.', 'muted'); return; }
  try {
    const p = await social.profileByName(name);
    if (!p) { plMsg('opMsg', 'Hráč s touhle přezdívkou neexistuje.'); return; }
    if (p.id === PL.me.id) { go('#/profil'); return; }
    PL.op = p;
    $('opName').textContent = p.username; $('opAvatar').innerHTML = avatarInner(p); $('opRanks').innerHTML = rankChips(p, true);
    $('opRating').textContent = p.rating;
    $('opSub').textContent = p.games ? `${plural(p.games, 'hodnocená partie', 'hodnocené partie', 'hodnocených partií')} · V ${p.wins} / R ${p.draws} / P ${p.losses} · nejvyšší ${p.peak_rating}` : 'Zatím žádná hodnocená partie';
    const fr = PL.fr || { friends: [], incoming: [], outgoing: [] }, has = l => l.some(f => f.id === p.id);
    $('opActions').innerHTML = has(fr.friends) ? `<button class="btn green" data-vs="${esc(p.id)}" data-name="${esc(p.username)}">${ICON.swords}Vyzvat</button>`
      : has(fr.incoming) ? `<button class="btn green" data-facc="${esc(p.id)}">Přijmout přátelství</button>`
      : has(fr.outgoing) ? '<span class="muted small">Žádost o přátelství odeslána</span>'
      : `<button class="btn green" data-addf="${esc(p.username)}">+ Přidat do přátel</button>`;
    const [rs, pts] = await Promise.all([social.ratingsOf(p.id), social.ratingHistory(p.id, 'overall')]);
    if (PL.op?.id !== p.id) return;
    PL.op.ratings = rs;
    $('opRatings').innerHTML = ratingCards(p, rs, 'overall');
    $('opGraphTitle').textContent = 'Vývoj ratingu – Celkový';
    drawGraph($('opGraph'), withStart(pts, p.games));
  } catch (e) { plMsg('opMsg', social.errorText(e)); }
}

function buildPages() {
  document.querySelectorAll('#appnav button').forEach(b => { b.onclick = () => go(VIEW_HASH[b.dataset.view]); });
  document.querySelectorAll('#profTabs button').forEach(b => { b.onclick = () => go(PROF_HASH[b.dataset.pt]); });
  $('quickTimes').innerHTML = TIMES.filter(t => t[0] !== 'none').map(([id, label, sub]) => `<button data-qt="${id}">${label}<small>${sub}</small></button>`).join('');
  $('quickTimes').onclick = e => { const b = e.target.closest('[data-qt]'); if (b) { cfg.qtime = b.dataset.qt; save(); renderHome(); } };
  $('quickPlay').onclick = onlineSeek;
  document.querySelectorAll('[data-start]').forEach(b => { b.onclick = () => homeStart(b.dataset.start); });
  $('profRatings').onclick = e => {
    const b = e.target.closest('[data-rm]');
    if (!b) return;
    PL.graph = b.dataset.rm; renderRatingsAll(); loadGraph();
  };
  $('homeRatings').onclick = e => { const b = e.target.closest('[data-rm]'); if (b) { PL.graph = b.dataset.rm; go('#/profil'); } };
  $('opRatings').onclick = async e => {
    const b = e.target.closest('[data-rm]'), p = PL.op;
    if (!b || !p) return;
    $('opRatings').innerHTML = ratingCards(p, p.ratings, b.dataset.rm);
    $('opGraphTitle').textContent = `Vývoj ratingu – ${MODE_INFO[b.dataset.rm][0]}`;
    try { drawGraph($('opGraph'), withStart(await social.ratingHistory(p.id, b.dataset.rm), modeGames(p, p.ratings, b.dataset.rm))); } catch { /* nic */ }
  };
  const openRow = e => {
    const row = e.target.closest('[data-id]');
    if (!row) return;
    const r = HIST.games.find(x => x.id === row.dataset.id);
    if (!r) return;
    if (inGame()) { go('#/hrat'); showTab('game'); return; }
    go('#/hrat'); showTab('game'); openHistoryGame(r);
  };
  $('homeGames').onclick = openRow;
  $('profRecent').onclick = openRow;
  // klik na přezdívku otevře profil hráče
  document.addEventListener('click', e => {
    const u = e.target.closest('[data-user]');
    if (u && !e.target.closest('button')) go('#/hrac/' + encodeURIComponent(u.dataset.user));
  });
  // emoji reakce
  $('reactBox').innerHTML = online.EMOJI.map(x => `<button data-emo="${x}" title="Poslat soupeři">${x}</button>`).join('');
  $('reactBox').onclick = async e => {
    const b = e.target.closest('[data-emo]');
    if (!b || !OL.game || $('reactBox').classList.contains('cool')) return;
    showReaction(G.player, b.dataset.emo);
    $('reactBox').classList.add('cool');
    setTimeout(() => $('reactBox').classList.remove('cool'), 1600);
    try {
      const g = await online.react(OL.game.id, b.dataset.emo);
      if (g) OL.reactSeen = { ...OL.reactSeen, [G.player]: G.player === 'w' ? g.react_at_w : g.react_at_b };
    } catch { /* reakce není důležitá */ }
  };
  // trenér
  $('coachHint').onclick = coachHint;
  $('coachUndo').onclick = () => { COACH.arrow = false; undo(); };
}

// ================================================================ emoji reakce v online partii
function renderReact() {
  $('reactBox').hidden = !(G.engine === 'online' && OL.game && !RV.active && (inGame() || G.phase === 'over'));
}
function handleReactions(row) {
  if (!OL.reactSeen || G.engine !== 'online') return;
  for (const c of ['w', 'b']) {
    const at = row['react_at_' + c];
    if (at && at !== OL.reactSeen[c]) {
      OL.reactSeen[c] = at;
      if (c !== G.player) { showReaction(c, row['react_' + c]); tone(990, 0.06, 'sine', 0.08); }
    }
  }
}
function showReaction(c, emo) {
  if (!online.EMOJI.includes(emo)) return;
  const bar = c === G.orient ? $('barBottom') : $('barTop');
  bar.querySelectorAll('.react-bubble').forEach(x => x.remove());
  const el = document.createElement('div');
  el.className = 'react-bubble';
  el.textContent = emo;
  bar.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

// ================================================================ hra s trenérem
const COACH = { arrow: false, hintFen: null, hintLevel: 0 };
const coachOn = () => G.coach && isBotEngine(G.engine) && !RV.active && (inGame() || G.phase === 'over');
function renderCoach() {
  const box = $('coachBox');
  box.hidden = !coachOn();
  if (box.hidden) return;
  const n = LA.fens.length - 1;
  let i = n;
  if (i > 0 && LA.moves[i - 1].color !== G.player) i--;       // pozice po mém posledním tahu
  let text, undoable = false;
  if (G.phase === 'over') text = coachEnd();
  else if (i <= 0) {
    text = G.player === 'w' ? 'Ahoj, jsem tvůj trenér! Po každém tahu ti řeknu, jak se povedl. Začni třeba pěšcem do středu – <b>e4</b> nebo <b>d4</b>.'
      : 'Ahoj, jsem tvůj trenér! Soupeř začal. Snaž se taky obsadit střed a rychle vyvinout jezdce a střelce.';
  } else {
    const r = LA.evals[i - 1] && LA.evals[i] ? classify(i, LA) : null;
    if (!r) text = '<span class="spinner sm"></span> Dívám se na tvůj tah…';
    else {
      text = coachSay(i, r.cls);
      undoable = ['inaccuracy', 'mistake', 'blunder'].includes(r.cls) && inGame() && i >= n - 1;
    }
  }
  if (COACH.hintFen === G.chess.fen() && COACH.hintText) text = COACH.hintText;
  $('coachText').innerHTML = text;
  $('coachUndo').hidden = !undoable;
  $('coachHint').hidden = G.phase !== 'player';
}
function coachSay(i, cls) {
  const m = LA.moves[i - 1], prev = LA.evals[i - 1], cur = LA.evals[i];
  const san = `<b>${czSan(m.san)}</b>`;
  const played = m.from + m.to + (m.promotion || '');
  const best = prev.best && prev.best !== played ? uciToSan(LA.fens[i - 1], prev.best) : null;
  const bestTxt = best ? `<b>${czSan(best.san)}</b>${best.san.includes('#') ? ' (mat!)' : best.captured ? ` – bere ${ACC[best.captured]}` : best.san.includes('+') ? ' – se šachem' : ''}` : '';
  // co soupeř hrozí po mém tahu
  const reply = cur.line?.[0] && !new Chess(LA.fens[i]).isGameOver() ? uciToSan(LA.fens[i], cur.line[0]) : null;
  const done = reply && LA.moves[i]?.san === reply.san;      // soupeř už to zahrál
  const threat = reply?.san.includes('#') ? (done ? ` Soupeř toho využil a dal mat.` : ` Soupeř teď dává mat tahem <b>${czSan(reply.san)}</b>!`)
    : reply?.captured && PVAL[reply.captured] >= 3
      ? (done ? ` Soupeř toho hned využil – <b>${czSan(reply.san)}</b> a vzal ti ${ACC[reply.captured]}.` : ` Soupeř teď může hrát <b>${czSan(reply.san)}</b> a vzít ti ${ACC[reply.captured]}.`) : '';
  const pick = a => a[i % a.length];
  switch (cls) {
    case 'brilliant': return pick([`Brilantní! ${san} je oběť, kterou by našel málokdo.`, `Páni, ${san}!! Odvážná a správná oběť.`]);
    case 'great': return `Skvělé! ${san} byl jediný tah, který držel pozici.`;
    case 'tricky': return `Záludné! ${san} nastražil past – uvidíme, jestli na ni soupeř skočí.`;
    case 'book': return `${san} – učebnicový tah ze zahájení.`;
    case 'best': return pick([`Výborně, ${san} je nejlepší tah.`, `Přesně tak! ${san} bych zahrál taky.`, `${san} – nejlepší tah, jen tak dál.`]);
    case 'excellent': return pick([`Výborný tah ${san}.`, `${san} je velmi dobrý tah.`]) + (best ? ` O chlup lepší bylo ${bestTxt}.` : '');
    case 'good': return `${san} je v pořádku.` + (best ? ` Silnější bylo ${bestTxt}.` : '');
    case 'inaccuracy': return `${san} je nepřesnost.${threat}` + (best ? ` Lepší bylo ${bestTxt}.` : '');
    case 'mistake': return `Pozor, ${san} je chyba.${threat}` + (best ? ` Lepší bylo ${bestTxt}.` : '') + ' Můžeš tah vzít zpět a zkusit to znovu.';
    case 'blunder': return `Au! ${san} je hrubá chyba.${threat}` + (best ? ` Správně bylo ${bestTxt}.` : '') + ' Vezmi tah zpět a najdi lepší.';
  }
  return san;
}
function coachEnd() {
  const cls = [];
  for (let i = 1; i < LA.fens.length; i++) if (LA.moves[i - 1].color === G.player) { const r = classify(i, LA); if (r) cls.push(r.cls); }
  const bad = cls.filter(c => c === 'mistake' || c === 'blunder').length, good = cls.filter(c => ['best', 'brilliant', 'great', 'excellent'].includes(c)).length;
  return `Partie skončila. ${good ? `Zahrál jsi ${plural(good, 'výborný tah', 'výborné tahy', 'výborných tahů')}` : 'Nevadí'}${bad ? ` a ${plural(bad, 'chybu', 'chyby', 'chyb')} – v rozboru partie uvidíš, co bylo lepší.` : '. Pěkná práce!'} Dej si odvetu!`;
}
async function coachHint() {
  if (G.phase !== 'player') return;
  const fen = G.chess.fen();
  if (COACH.hintFen !== fen) { COACH.hintFen = fen; COACH.hintLevel = 0; }
  COACH.hintLevel++;
  G.helped = true;
  COACH.hintText = '<span class="spinner sm"></span> Přemýšlím…';
  renderCoach();
  try {
    const e = await evalFen(fen);
    if (G.chess.fen() !== fen || !e?.best) return;
    const mv = uciToSan(fen, e.best);
    if (COACH.hintLevel === 1) {
      COACH.hintText = `Nápověda: zkus zahrát ${INSTR[mv.piece]}${mv.captured ? ' – můžeš něco vzít' : mv.san.includes('+') ? ' – se šachem' : ''}. Klikni znovu a ukážu ti přesný tah.`;
      G.arrows = []; COACH.arrow = false;
    } else {
      COACH.hintText = `Nejlepší je <b>${czSan(mv.san)}</b> – ukázal jsem ti ho šipkou.`;
      G.arrows = [uciArrow(e.best)]; COACH.arrow = true;
    }
    drawArrow();
    renderCoach();
  } catch { COACH.hintText = 'Nápověda teď není k dispozici (Stockfish se nenačetl).'; renderCoach(); }
}


// ================================================================ výzva příteli (okno) + oznámení
const CH = { friend: null, time: null, color: null, rated: true, out: null };
function toast(text, kind = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.innerHTML = text;
  $('toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 3800);
  setTimeout(() => t.remove(), 4300);
}
function openChallenge(friendId = null) {
  if (!account.currentUser()) { go('#/profil'); accMsg('Pro hru s přítelem se přihlas nebo zaregistruj.', 'ok'); return; }
  if (inGame()) { toast('Nejdřív dohraj nebo vzdej rozehranou partii.', 'err'); return; }
  if (CH.out && OL.game?.status === 'waiting') { showChalWait(); $('chalDlg').showModal(); return; }
  Object.assign(CH, { friend: friendId, time: CH.time || cfg.time, color: CH.color || cfg.color, rated: cfg.rated !== false });
  $('chalSearch').value = '';
  $('chalMsg').textContent = '';
  $('chalPick').hidden = false; $('chalWait').hidden = true;
  $('chalTitle').textContent = 'Vyzvat přítele';
  renderChalPick();
  $('chalDlg').showModal();
  if (!friendId && matchMedia('(pointer: fine)').matches) $('chalSearch').focus();
  refreshSocial().then(() => { if ($('chalDlg').open && !$('chalPick').hidden) renderChalFriends(); });
}
function renderChalFriends() {
  const list = PL.fr?.friends || [], q = $('chalSearch').value.trim().toLowerCase();
  if (!CH.friend && list.length === 1) CH.friend = list[0].id;    // jediný přítel – rovnou vybraný
  const shown = list.filter(p => !q || p.username.toLowerCase().includes(q));
  $('chalFriends').innerHTML = !PL.fr ? '<p class="muted small"><span class="spinner sm"></span> Načítám přátele…</p>'
    : !list.length ? `<div class="empty-friends"><p>Zatím nemáš žádné přátele.</p><form id="chalAdd" class="row join"><input id="chalAddIn" maxlength="20" placeholder="Přezdívka kamaráda" autocomplete="off" spellcheck="false"><button class="btn green" type="submit">Přidat</button></form><p class="muted small">Až žádost přijme, můžeš ho vyzvat. Nebo mu pošli odkaz níže.</p></div>`
    : !shown.length ? '<p class="muted small">Nikdo takový mezi přáteli.</p>'
    : shown.map(p => `<button type="button" class="pick ${CH.friend === p.id ? 'on' : ''}" data-pick="${esc(p.id)}">
        <span class="pav">${avatarInner(p)}</span><span class="pn"><b>${esc(p.username)}</b><small>${p.rating} · ${plural(p.games, 'partie', 'partie', 'partií')}</small></span><span class="check"></span></button>`).join('');
  const f = $('chalAdd');
  if (f) f.onsubmit = async e => {
    e.preventDefault();
    const name = $('chalAddIn').value.trim();
    if (!name) return;
    try { const r = await social.friendRequest(name); toast(r === 'accepted' ? `${esc(name)} je teď tvůj přítel.` : `Žádost odeslána hráči ${esc(name)}.`, 'ok'); await refreshSocial(); renderChalFriends(); }
    catch (err) { $('chalMsg').textContent = social.errorText(err); $('chalMsg').className = 'small err'; }
  };
  const sel = list.find(p => p.id === CH.friend);
  $('chalSend').disabled = !sel;
  $('chalSend').textContent = sel ? `Vyzvat ${sel.username}` : 'Vyber přítele';
}
function renderChalPick() {
  renderChalFriends();
  document.querySelectorAll('#chalTimes button').forEach(b => b.classList.toggle('on', b.dataset.ct === CH.time));
  document.querySelectorAll('#chalColor button').forEach(b => b.classList.toggle('on', b.dataset.cc === CH.color));
  $('chalRated').checked = CH.rated;
  updateKings();
}
async function sendChallenge() {
  const p = PL.fr?.friends.find(x => x.id === CH.friend);
  if (!p) return;
  if (inGame()) { toast('Nejdřív dohraj nebo vzdej rozehranou partii.', 'err'); return; }
  $('chalSend').disabled = true;
  try {
    if (OL.game?.status === 'waiting') await cancelOutgoing();
    if (RV.active) closeReview();
    if (G.phase !== 'setup') toSetup();
    Object.assign(cfg, { engine: 'online', time: CH.time, color: CH.color, rated: CH.rated });
    updateSetup();
    const g = await online.create(CH.color, CH.time, myName(), CH.rated, p.id);
    showInvite(g, p.username);
    CH.out = { name: p.username, g };
    showChalWait();
  } catch (e) { $('chalMsg').textContent = online.errorText(e); $('chalMsg').className = 'small err'; $('chalSend').disabled = false; }
}
function showChalWait() {
  const o = CH.out;
  if (!o) return;
  const g = OL.game || o.g, me = account.currentUser()?.id;
  const col = g.white === me ? 'bílými' : g.black === me ? 'černými' : 'náhodnou barvou';
  $('chalTitle').textContent = 'Výzva odeslána';
  $('chalPick').hidden = true; $('chalWait').hidden = false;
  $('chalWaitAv').textContent = o.name[0].toUpperCase();
  $('chalWaitName').textContent = o.name;
  $('chalWaitInfo').textContent = `${tcLabel(g.time_control)} · ${MODE_INFO[qMode(g.time_control)][0]} · hraješ ${col} · ${g.rated ? 'hodnocená' : 'přátelská'}`;
  $('chalWaitText').textContent = `Čekám, až ${o.name} výzvu přijme…`;
  renderOutBar();
}
function renderOutBar() {
  const bar = $('outBar'), o = CH.out;
  bar.hidden = !o || $('chalDlg').open || OL.game?.status !== 'waiting';
  if (!bar.hidden) bar.innerHTML = `<span class="spinner sm"></span><span>Čekám, až <b>${esc(o.name)}</b> přijme výzvu</span><button class="btn subtle" data-out="show">Zobrazit</button><button class="btn subtle" data-out="cancel">Zrušit</button>`;
}
function chalStarted() {
  if (!CH.out) return;
  toast(`${esc(CH.out.name)} přijal výzvu – hraje se!`, 'ok');
  CH.out = null;
  if ($('chalDlg').open) $('chalDlg').close();
  renderOutBar();
}
function chalEnded(declined) {
  if (!CH.out) return;
  const name = CH.out.name;
  CH.out = null;
  if ($('chalDlg').open) $('chalDlg').close();
  renderOutBar();
  if (declined) toast(`${esc(name)} výzvu odmítl.`, 'err');
}
function buildChallengeDialog() {
  const dlg = $('chalDlg');
  $('chalTimes').innerHTML = TIMES.map(([id, label, sub]) => `<button type="button" data-ct="${id}">${label}<small>${sub}</small></button>`).join('');
  $('chalTimes').onclick = e => { const b = e.target.closest('[data-ct]'); if (b) { CH.time = b.dataset.ct; renderChalPick(); } };
  $('chalColor').onclick = e => { const b = e.target.closest('[data-cc]'); if (b) { CH.color = b.dataset.cc; renderChalPick(); } };
  $('chalRated').onchange = e => { CH.rated = e.target.checked; };
  $('chalFriends').onclick = e => { const b = e.target.closest('[data-pick]'); if (b) { CH.friend = b.dataset.pick; renderChalFriends(); } };
  $('chalSearch').oninput = renderChalFriends;
  $('chalSend').onclick = sendChallenge;
  $('chalClose').onclick = () => dlg.close();
  $('chalHide').onclick = () => dlg.close();
  $('chalCancel').onclick = async () => { await cancelOutgoing(); dlg.close(); toast('Výzva zrušena.'); };
  $('chalLink').onclick = () => {
    dlg.close();
    if (G.phase !== 'setup' && !inGame()) toSetup();
    cfg.engine = 'online'; SETUP.tab = null; updateSetup(); go('#/hrat'); showTab('game');
    onlineCreate();
  };
  dlg.addEventListener('close', renderOutBar);
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });   // klik mimo okno
  $('outBar').onclick = e => {
    const b = e.target.closest('[data-out]');
    if (!b) return;
    if (b.dataset.out === 'show') { showChalWait(); dlg.showModal(); renderOutBar(); }
    else cancelOutgoing().then(() => toast('Výzva zrušena.'));
  };
  $('setupChallenge').onclick = () => openChallenge();
  $('homeFriends').onclick = e => { const b = e.target.closest('[data-vs]'); if (b) openChallenge(b.dataset.vs); };
}
function renderHomeFriends() {
  const fr = PL.fr?.friends || [];
  $('homeFriendsCard').hidden = !PL.me;
  $('homeFriends').innerHTML = fr.length ? fr.slice(0, 6).map(p => `<div class="prow" data-user="${esc(p.username)}"><div class="pav">${avatarInner(p)}</div>
      <div class="pn"><b>${esc(p.username)}${rankChips(p)}</b><small>${p.rating}</small></div><button class="btn green" data-vs="${esc(p.id)}">${ICON.swords}Vyzvat</button></div>`).join('')
    : '<p class="muted small">Přidej kamarády podle přezdívky a vyzývej je na partii. <a href="#/profil/pratele">Přidat přítele ›</a></p>';
}


// ================================================================ boti
const isBotEngine = e => ['bot', 'builtin', 'stockfish'].includes(e);
// Kreslený avatar bota (vlastní SVG, žádné cizí obrázky)
// Kreslené postavičky botů: busta s oblečením, výraz podle stylu hry. Ploché barvy s obrysem, bez přechodů.
const FOL = '#2a1f18';
function shade(hex, k) {   // k < 0 ztmaví, k > 0 zesvětlí
  const n = parseInt(hex.slice(1), 16), f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join('');
}
// výraz: oči, obočí, pusa
const EXPR = {
  aggressive: ['focus', 'angry', 'grin'], defensive: ['dot', 'calm', 'smile'], positional: ['dot', 'calm', 'soft'],
  tactical: ['sly', 'raised', 'smirk'], chaotic: ['wide', 'raised', 'tongue'], balanced: ['dot', 'calm', 'smile'],
  gambit: ['happy', 'raised', 'grin'], trader: ['dot', 'flat', 'flat'], kinghunter: ['focus', 'angry', 'open'],
  pawns: ['happy', 'calm', 'smile'], queen: ['sly', 'quirk', 'grin'],
};
function faceParts(style, hc) {
  const [e, br, mo] = EXPR[style] || EXPR.balanced, bc = shade(hc, -0.25);
  const eye = (x, flip) => ({
    dot: `<ellipse cx="${x}" cy="30" rx="2.3" ry="2.9" fill="#1d1712"/><circle cx="${x + 0.8}" cy="29" r=".85" fill="#fff"/>`,
    wide: `<circle cx="${x}" cy="30" r="4.3" fill="#fff" stroke="${FOL}" stroke-width="1.2"/><circle cx="${x + (flip ? -0.6 : 0.6)}" cy="30.4" r="2.2" fill="#1d1712"/><circle cx="${x + 1.2}" cy="29.4" r=".8" fill="#fff"/>`,
    happy: `<path d="M${x - 3} 31 Q${x} 27.2 ${x + 3} 31" stroke="${FOL}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
    sly: `<path d="M${x - 3} 30.2 Q${x} 28.6 ${x + 3} 30.2 Q${x} 32.4 ${x - 3} 30.2 Z" fill="#1d1712"/><path d="M${x - 3.4} 29.6 L${x + 3.4} 29.4" stroke="${FOL}" stroke-width="1.4" stroke-linecap="round"/>`,
    focus: `<path d="M${x - 2.8} 30.4 Q${x} 28.2 ${x + 2.8} 30.4 Q${x} 32.6 ${x - 2.8} 30.4 Z" fill="#1d1712"/><circle cx="${x + 0.6}" cy="29.8" r=".7" fill="#fff"/>`,
  })[e];
  const brow = (x, s) => {   // s = 1 levé, -1 pravé (zrcadlo)
    const o = d => x + d * s;
    return ({
      angry: `M${o(-4)} 23.6 L${o(3.4)} 26.2`, calm: `M${o(-3.6)} 25 Q${x} 23 ${o(3.4)} 24.4`,
      raised: `M${o(-3.6)} 23.4 Q${x} 20.6 ${o(3.4)} 22.6`, flat: `M${o(-3.6)} 24.6 L${o(3.4)} 24.6`,
      quirk: s > 0 ? `M${o(-3.6)} 25 Q${x} 23 ${o(3.4)} 24.4` : `M${o(-3.6)} 23 Q${x} 20.4 ${o(3.4)} 22.4`,
    })[br];
  };
  const mouth = {
    grin: `<path d="M25 38.6 Q32 46.5 39 38.6 Z" fill="#5c1f1b" stroke="${FOL}" stroke-width="1.4" stroke-linejoin="round"/><path d="M26.4 39.2 L37.6 39.2 L37 40.8 L27 40.8 Z" fill="#fff"/>`,
    smile: `<path d="M26.5 39.6 Q32 44.4 37.5 39.6" stroke="${FOL}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
    soft: `<path d="M28 40.6 Q32 42.6 36 40.6" stroke="${FOL}" stroke-width="1.7" fill="none" stroke-linecap="round"/>`,
    smirk: `<path d="M27.5 41.4 Q33 42.6 38 39" stroke="${FOL}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
    flat: `<path d="M28.2 41.2 L35.8 41.2" stroke="${FOL}" stroke-width="1.8" stroke-linecap="round"/>`,
    open: `<ellipse cx="32" cy="41" rx="3.2" ry="3.4" fill="#5c1f1b" stroke="${FOL}" stroke-width="1.3"/>`,
    tongue: `<path d="M25.5 38.8 Q32 46 38.5 38.8 Z" fill="#5c1f1b" stroke="${FOL}" stroke-width="1.4" stroke-linejoin="round"/><path d="M29.5 41.6 Q32 47 34.5 41.6 Z" fill="#ef6f7a"/>`,
  }[mo];
  return eye(25.5, false) + eye(38.5, true)
    + `<path d="${brow(25.5, 1)} ${brow(38.5, -1)}" stroke="${bc}" stroke-width="2.3" fill="none" stroke-linecap="round"/>` + mouth;
}
function botFace(b) {
  const f = b.face || {}, c = b.color;
  const st = `stroke="${FOL}" stroke-width="1.5" stroke-linejoin="round"`;
  if (f.robot) return `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="${c}"/>
    <path d="M8 64 Q9 51 22 48 L42 48 Q55 51 56 64 Z" fill="#5d6673" ${st}/><rect x="27" y="42" width="10" height="8" fill="#8d97a3" ${st}/>
    <path d="M32 6 L32 13" stroke="${FOL}" stroke-width="2"/><circle cx="32" cy="6" r="3.4" fill="#ffd166" ${st}/>
    <rect x="13" y="13" width="38" height="32" rx="8" fill="#cfd6df" ${st}/><rect x="9" y="23" width="5" height="12" rx="2" fill="#9aa3ad" ${st}/><rect x="50" y="23" width="5" height="12" rx="2" fill="#9aa3ad" ${st}/>
    <rect x="18" y="20" width="28" height="12" rx="6" fill="#1b1f27"/><path d="M21 27 L29 25 M35 25 L43 27" stroke="#ff4d5e" stroke-width="3" stroke-linecap="round"/>
    <path d="M23 38 L41 38" stroke="${FOL}" stroke-width="2.4" stroke-linecap="round"/><path d="M27 36 L27 40 M32 36 L32 40 M37 36 L37 40" stroke="${FOL}" stroke-width="1.2"/>
    <circle cx="20" cy="54" r="2" fill="#ffd166"/><circle cx="26" cy="56" r="2" fill="#8ee08a"/></svg>`;
  const sk = f.skin || '#f0c8a6', skd = shade(sk, -0.14), hc = f.hc || '#3b2a1e', hd = shade(hc, -0.3);
  const sh = f.shirt || shade(c, -0.45), shd = shade(sh, -0.28);
  // vlasy vzadu (za hlavou)
  const back = {
    long: `<path d="M15 28 Q11 52 19 58 L45 58 Q53 52 49 28 Z" fill="${hc}" ${st}/>`,
    bob: `<path d="M15 27 Q13 46 19 48 L45 48 Q51 46 49 27 Z" fill="${hc}" ${st}/>`,
    afro: `<circle cx="32" cy="24" r="19" fill="${hc}" ${st}/>`,
    pony: `<path d="M44 20 Q56 22 53 38 Q51 46 47 42 Q50 32 44 26 Z" fill="${hc}" ${st}/>`,
  }[f.hair] || '';
  // oblečení
  const body = `<path d="M7 64 Q8 51 22 47.5 L42 47.5 Q56 51 57 64 Z" fill="${sh}" ${st}/>`;
  const clothes = {
    tee: `<path d="M26 47.5 Q32 53 38 47.5" fill="${sk}" ${st}/>`,
    hoodie: `<path d="M19 49.5 Q21 44 27 45 L32 52 L37 45 Q43 44 45 49.5 Q40 55 32 55 Q24 55 19 49.5 Z" fill="${shd}" ${st}/><path d="M29 53 L28.5 59 M35 53 L35.5 59" stroke="#f2f2f2" stroke-width="1.4" stroke-linecap="round"/>`,
    sweater: `<path d="M24.5 47.5 Q32 54.5 39.5 47.5" fill="none" stroke="${shd}" stroke-width="3.4"/><path d="M26 47.5 Q32 52 38 47.5" fill="${sk}"/>`,
    jersey: `<path d="M26 47.5 Q32 53 38 47.5" fill="${sk}" ${st}/><path d="M14 52 L14 64 M50 52 L50 64" stroke="#fff" stroke-width="3" opacity=".85"/><path d="M26 47.5 Q32 53 38 47.5" fill="none" stroke="#fff" stroke-width="1.6"/>`,
    jacket: `<path d="M27 47.5 L32 56 L37 47.5 Z" fill="#f4f1ea" ${st}/><path d="M22 47.8 L32 64 L27 64 L19 50 Z M42 47.8 L32 64 L37 64 L45 50 Z" fill="${shd}" ${st}/>`,
    suit: `<path d="M26.5 47.5 L32 58 L37.5 47.5 Z" fill="#f7f5f0" ${st}/><path d="M30.6 50 L33.4 50 L34.4 59.5 L32 62 L29.6 59.5 Z" fill="${f.tie || '#b33'}" ${st}/><path d="M22.5 47.8 L30 60 L25.5 61 L19.5 50 Z M41.5 47.8 L34 60 L38.5 61 L44.5 50 Z" fill="${shd}" ${st}/>`,
  }[f.top || 'tee'] || '';
  const neck = `<path d="M27 38 L27 49 Q32 52 37 49 L37 38 Z" fill="${sk}" ${st}/><path d="M27 42 Q32 47 37 42 L37 39 L27 39 Z" fill="${skd}"/>`;
  const ears = `<ellipse cx="17.2" cy="31" rx="3" ry="4" fill="${sk}" ${st}/><ellipse cx="46.8" cy="31" rx="3" ry="4" fill="${sk}" ${st}/>`;
  const head = `<path d="M17.5 29.5 Q17.5 14 32 14 Q46.5 14 46.5 29.5 Q46.5 40.5 40 44.6 Q32 49 24 44.6 Q17.5 40.5 17.5 29.5 Z" fill="${sk}" ${st}/>`;
  const hair = {
    short: `<path d="M17.4 28 Q16 11.5 32 11.5 Q48 11.5 46.6 28 Q44 20 38 18.5 Q31 21 24 19 Q19 21 17.4 28 Z" fill="${hc}" ${st}/>`,
    parted: `<path d="M17.4 28.5 Q15.5 11 32 11 Q48.5 11 46.6 28.5 Q45 21 39 18 Q31 22.5 21 20.5 Q18.6 23 17.4 28.5 Z" fill="${hc}" ${st}/><path d="M36 12 Q34 15 33 19" stroke="${hd}" stroke-width="1.2" fill="none"/>`,
    spiky: `<path d="M17 28 L18 15 L23 18.5 L25.5 9 L31 15.5 L35.5 8 L39 16 L45.5 11.5 L47 28 Q43 19.5 32 20 Q22 19.5 17 28 Z" fill="${hc}" ${st}/>`,
    long: `<path d="M17 31 Q15.5 11.5 32 11.5 Q48.5 11.5 47 31 Q44 20.5 36 18.5 Q30 22 22 21 Q18.5 24 17 31 Z" fill="${hc}" ${st}/>`,
    bob: `<path d="M16.5 31 Q15 11.5 32 11.5 Q49 11.5 47.5 31 Q42 21.5 26 21 Q20 23 16.5 31 Z" fill="${hc}" ${st}/>`,
    bun: `<circle cx="32" cy="8.5" r="5.5" fill="${hc}" ${st}/><path d="M17.6 27.5 Q17 12.5 32 12.5 Q47 12.5 46.4 27.5 Q42 19 32 19 Q22 19 17.6 27.5 Z" fill="${hc}" ${st}/>`,
    pony: `<path d="M17.4 28 Q16 11.5 32 11.5 Q48 11.5 46.6 28 Q42 19.5 32 19.5 Q22 19.5 17.4 28 Z" fill="${hc}" ${st}/><circle cx="45" cy="21" r="2.4" fill="#e63946" ${st}/>`,
    curly: `<g fill="${hc}" ${st}><circle cx="20" cy="22" r="5.6"/><circle cx="25.5" cy="15.5" r="6.4"/><circle cx="33" cy="13" r="6.6"/><circle cx="40.5" cy="16" r="6.2"/><circle cx="45" cy="23" r="5.2"/></g>`,
    afro: `<path d="M17.6 27 Q20 19 32 19.5 Q44 19 46.4 27 Q46 15 32 14.5 Q18 15 17.6 27 Z" fill="${hd}"/>`,
    mohawk: `<path d="M27.5 20 L28 5.5 L31 8.5 L33 4 L35 8.5 L36.5 20 Q32 18 27.5 20 Z" fill="${hc}" ${st}/><path d="M19 25 Q20 18 27 17 M45 25 Q44 18 37 17" stroke="${shade(sk, -0.3)}" stroke-width="1.4" fill="none" stroke-dasharray="1.2 1.6"/>`,
    side: `<path d="M17.4 31 Q16.5 21 22 18.6 L22.4 27 Z M46.6 31 Q47.5 21 42 18.6 L41.6 27 Z" fill="${hc}" ${st}/>`,
    bald: `<path d="M17.5 32 Q17.4 26 20.4 23.5 L20.4 32 Z M46.5 32 Q46.6 26 43.6 23.5 L43.6 32 Z" fill="${hc}" ${st}/><path d="M24 18 Q28 15.6 32 15.8" stroke="#fff" stroke-width="1.6" opacity=".5" fill="none" stroke-linecap="round"/>`,
    cap: `<path d="M17.6 28 Q18.4 31 20.6 32 L20.6 23 Z" fill="${hc}" ${st}/><path d="M17.8 23.5 Q17 9.5 32 9.5 Q47 9.5 46.2 23.5 Z" fill="${f.cap}" ${st}/><path d="M30 21 L55 21 Q55 25 46 25 L30 25 Z" fill="${shade(f.cap || '#3a7bd5', -0.2)}" ${st}/>`,
  }[f.hair] || '';
  const beard = !f.beard ? '' : f.stubble
    ? `<path d="M20 37 Q22 47.5 32 48 Q42 47.5 44 37 Q40 44.5 32 44.5 Q24 44.5 20 37 Z" fill="${f.beard}" opacity=".4"/>`
    : `<path d="M18.6 34 Q19 54 32 55 Q45 54 45.4 34 Q41.5 44.5 32 44 Q22.5 44.5 18.6 34 Z" fill="${f.beard}" ${st}/>`;
  const glasses = !f.glasses ? '' : f.glasses === 'square'
    ? `<g fill="rgba(255,255,255,.18)" stroke="${FOL}" stroke-width="1.7"><rect x="20" y="26.2" width="11" height="8" rx="2"/><rect x="33" y="26.2" width="11" height="8" rx="2"/><path d="M31 29.5 L33 29.5" fill="none"/></g>`
    : `<g fill="rgba(255,255,255,.18)" stroke="${FOL}" stroke-width="1.7"><circle cx="25.5" cy="30" r="5.2"/><circle cx="38.5" cy="30" r="5.2"/><path d="M30.7 29.6 Q32 28.6 33.3 29.6" fill="none"/></g>`;
  const extra = {
    bow: `<path d="M42 12 L50 7 L50 17 Z M42 12 L34 7 L34 17 Z" fill="#ff5c8a" ${st}/><circle cx="42" cy="12" r="2.4" fill="#d63a6a" ${st}/>`,
    headband: `<path d="M17.6 22 Q32 16 46.4 22 L46.6 25.6 Q32 19.6 17.4 25.6 Z" fill="#ff5c5c" ${st}/>`,
    bandana: `<path d="M17.4 23 Q32 15.5 46.6 23 L46.6 26.5 Q32 20 17.4 26.5 Z" fill="#e63946" ${st}/><path d="M46 24 L53 21 L51.5 27 Z" fill="#e63946" ${st}/>`,
    freckles: `<g fill="${shade(sk, -0.35)}"><circle cx="22.5" cy="35.2" r=".9"/><circle cx="25" cy="36.4" r=".9"/><circle cx="39" cy="36.4" r=".9"/><circle cx="41.5" cy="35.2" r=".9"/></g>`,
    earring: `<circle cx="16.4" cy="36" r="1.6" fill="none" stroke="#f2c14e" stroke-width="1.4"/>`,
    mustache: `<path d="M25 37.4 Q28.5 35 32 37 Q35.5 35 39 37.4 Q35.5 39.2 32 38.2 Q28.5 39.2 25 37.4 Z" fill="${f.beard || hc}" ${st}/>`,
    headphones: `<path d="M16 30 Q15 9 32 9 Q49 9 48 30" fill="none" stroke="#2b2b2b" stroke-width="3"/><rect x="12.5" y="26" width="6" height="11" rx="3" fill="#2b2b2b"/><rect x="45.5" y="26" width="6" height="11" rx="3" fill="#2b2b2b"/>`,
    crown: `<path d="M23 13 L25 4.5 L29 10 L32 3 L35 10 L39 4.5 L41 13 Z" fill="#ffc83d" ${st}/>`,
    mortar: `<path d="M14 12.5 L32 5.5 L50 12.5 L32 19.5 Z" fill="#222" ${st}/><rect x="24" y="14" width="16" height="5.5" fill="#222"/><path d="M48 12.5 L48 22" stroke="#ffd166" stroke-width="1.5"/><circle cx="48" cy="23" r="1.8" fill="#ffd166"/>`,
  }[f.extra] || '';
  const nose = `<path d="M31.4 32.6 Q30 36 32.2 36.4" stroke="${shade(sk, -0.32)}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
  const blush = `<circle cx="21.6" cy="37" r="2.6" fill="#ff7a7a" opacity=".28"/><circle cx="42.4" cy="37" r="2.6" fill="#ff7a7a" opacity=".28"/>`;
  return `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="${c}"/>${back}${body}${clothes}${neck}${ears}${head}${blush}${beard}${nose}${faceParts(b.style, hc)}${hair}${glasses}${extra}</svg>`;
}
const botAvatar = b => `<span class="bot-av" style="--c:${b.color}">${botFace(b)}</span>`;
const STYLE_NAME = { aggressive: 'Útočný', defensive: 'Obranný', positional: 'Poziční', tactical: 'Taktik', chaotic: 'Chaotický', balanced: 'Univerzální',
  gambit: 'Gambity', trader: 'Výměny', kinghunter: 'Lov na krále', pawns: 'Pěšci napřed', queen: 'Dáma všude' };
const TIER_ORDER = ['Začátečník', 'Pokročilý začátečník', 'Středně pokročilý', 'Pokročilý', 'Expert', 'Mistr', 'Velmistr', 'Engine', 'Povahy'];
const eloNum = b => parseInt(String(b.elo).replace(/\D/g, ''), 10) || 0;
const CROWN = '<svg viewBox="0 0 24 24"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="#ffc83d" stroke="#8a6200" stroke-width="1.2" stroke-linejoin="round"/></svg>';
// bilance proti botům (v tomto zařízení): { [index]: { w, l, d, stars } }
const BOTREC = JSON.parse(localStorage.getItem('sachy.bots') || '{}');
const botRec = i => BOTREC[i] || { w: 0, l: 0, d: 0, stars: 0 };
const starsHtml = (n, max = 3) => `<span class="stars">${[...Array(max)].map((_, k) => `<i class="${k < n ? 'on' : ''}">★</i>`).join('')}</span>`;
function renderBots() {
  const list = ENGINES.bot.levels, sel = list[cfg.levels.bot] ? cfg.levels.bot : 0, b = list[sel], r = botRec(sel);
  const games = r.w + r.l + r.d;
  $('botHero').innerHTML = `${botAvatar(b)}<div class="bh-info"><div class="bh-name">${esc(b.name)} <span class="bh-elo">${b.elo}</span>${r.w ? `<span class="bh-crown" title="Poražen">${CROWN}</span>` : ''}</div>
    <div class="bh-tier">${esc(b.tier)} · <span class="bh-style">${STYLE_NAME[b.style] || ''}</span></div><div class="bh-about">${esc(b.about)}</div>
    <div class="bh-rec">${games ? `<b>${r.w}</b> výher · <b>${r.l}</b> proher · <b>${r.d}</b> remíz` : 'Zatím jste spolu nehráli'}
      <span title="★ výhra · ★★ výhra bez nápovědy · ★★★ navíc bez vracení tahů">${starsHtml(r.stars)}</span></div></div>`;
  // seznam řádků podle skupin, ve skupině podle síly (pořadí v poli je jen číslo bota, nemění se)
  const order = list.map((x, i) => i).sort((a, c) => TIER_ORDER.indexOf(list[a].tier) - TIER_ORDER.indexOf(list[c].tier) || eloNum(list[a]) - eloNum(list[c]));
  let html = '', tier = '';
  for (const i of order) {
    const x = list[i], xr = botRec(i);
    if (x.tier !== tier) { tier = x.tier; html += `<div class="bot-tier">${esc(tier === 'Povahy' ? 'Povahy · hrají po svém' : tier)}</div>`; }
    html += `<button type="button" class="bot-row ${i === sel ? 'on' : ''}" data-bot="${i}">
      ${botAvatar(x)}<span class="br-txt"><b>${esc(x.name)}</b><small>${STYLE_NAME[x.style] || ''}</small></span>
      <span class="br-end">${xr.stars ? starsHtml(xr.stars) : ''}${xr.w ? `<span class="bc-crown" title="Poražen">${CROWN}</span>` : ''}<i>${eloNum(x)}</i></span></button>`;
  }
  const keep = $('botList').scrollTop;
  $('botList').innerHTML = html;
  $('botList').scrollTop = keep;
  if (!SETUP.botScrolled) { SETUP.botScrolled = true; $('botList').querySelector('.bot-row.on')?.scrollIntoView({ block: 'center' }); }
}
// Synchronizace přes účet: po přihlášení sloučí místní a uloženou bilanci (u každého čísla vyšší hodnota)
let botSyncUser = null;
async function syncBotRecords() {
  const u = account.currentUser();
  if (!u || botSyncUser === u.id) return;
  botSyncUser = u.id;
  try {
    const rows = await social.botRecords();
    const changed = [];
    for (const row of rows) {
      const r = botRec(row.bot), m = { w: Math.max(r.w, row.w), l: Math.max(r.l, row.l), d: Math.max(r.d, row.d), stars: Math.max(r.stars, row.stars) };
      BOTREC[row.bot] = m;
    }
    for (const k of Object.keys(BOTREC)) {
      const row = rows.find(x => x.bot === +k), r = BOTREC[k];
      if (!row || row.w !== r.w || row.l !== r.l || row.d !== r.d || row.stars !== r.stars) changed.push(+k);
    }
    localStorage.setItem('sachy.bots', JSON.stringify(BOTREC));
    if (changed.length) await pushBotRecords(changed);
    if (cfg.engine === 'bot' && !$('botBox').hidden) renderBots();
  } catch { botSyncUser = null; }   // tabulka ještě není nebo výpadek – zůstává místní bilance
}
async function pushBotRecords(ids) {
  if (!account.currentUser() || botSyncUser !== account.currentUser().id) return;
  try { await social.saveBotRecords(ids.map(i => ({ bot: i, ...botRec(i) }))); } catch { /* zkusíme při dalším přihlášení */ botSyncUser = null; }
}

// materiál z pohledu bota (z FEN), podle něj bot pozná chybu soupeře nebo svou ztrátu
function botBalance(fen) {
  const V = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  let s = 0;
  for (const ch of fen.split(' ')[0]) {
    const v = V[ch.toLowerCase()]; if (!v) continue;
    s += (ch === ch.toUpperCase() ? 'w' : 'b') === G.player ? -v : v;
  }
  return s;
}
// po tahu bota: komentář k výměně za poslední dva půltahy, jinak občas k šachu
function botReact(mv, afterFen) {
  if (G.engine !== 'bot') return;
  const b = ENGINES.bot.levels[G.level], last = G.chess.history({ verbose: true }).at(-1);
  if (!b || !last) return;
  const d = botBalance(afterFen) - botBalance(last.before), ply = G.chess.history().length;
  if (d >= 2) botSay(b.oops);
  else if (d <= -2) botSay(b.hurt);
  else if (mv.san.includes('+') && ply - (G.botTalk || -9) > 6 && Math.random() < 0.6) botSay(b.check);
  else return;
  G.botTalk = ply;
}
// zápis výsledku proti botovi + hvězdičky (★ výhra, ★★ bez nápovědy, ★★★ navíc bez vracení)
function botResult(title) {
  const i = G.level, b = ENGINES.bot.levels[i];
  if (!b || G.chess.history().length < 2) return;
  const r = botRec(i), firstWin = !r.w;
  let stars = 0;
  if (title === 'Výhra!') { r.w++; stars = 1 + (!G.helped) + (!G.helped && !G.undid); }
  else if (title === 'Prohra') r.l++; else r.d++;
  const record = stars > r.stars;
  r.stars = Math.max(r.stars, stars);
  BOTREC[i] = r;
  localStorage.setItem('sachy.bots', JSON.stringify(BOTREC));
  pushBotRecords([i]);
  if (!stars) return;
  const why = stars === 3 ? 'bez nápovědy a bez vracení tahů' : stars === 2 ? 'bez nápovědy' : 's nápovědou – zkus to i bez ní';
  const el = $('resultRating');
  el.innerHTML = `<div class="res-bot">${botAvatar(b)}<div>${firstWin ? `${CROWN} <b>První výhra – ${esc(b.name)}!</b>` : `<b>Výhra – ${esc(b.name)}</b>`}
    <div>${starsHtml(stars)} <small>${why}${record && !firstWin ? ' · nový rekord' : ''}</small></div></div></div>`;
  el.hidden = false;
}
// bot promluví v bublině u své lišty
function botSay(text) {
  if (!text || G.engine !== 'bot') return;
  const bar = G.player === G.orient ? $('barTop') : $('barBottom');
  bar.querySelectorAll('.bot-say').forEach(x => x.remove());
  const el = document.createElement('div');
  el.className = 'bot-say';
  el.textContent = text;
  bar.appendChild(el);
  setTimeout(() => el.remove(), 5000);
}

// ================================================================ profilové obrázky a hodnosti
const AV_COLORS = [['#f5c518', '#3d6b1f'], ['#4fc1e9', '#1f5f9e'], ['#ac92ec', '#5a3fb0'], ['#ec87c0', '#a33a78'], ['#ffce54', '#c7861a'],
  ['#fc6e51', '#b8322a'], ['#48cfad', '#1b7f6a'], ['#a0a4ab', '#4a4d52'], ['#5d9cec', '#2a4fa0'], ['#f6bb42', '#8a5a14'], ['#e8e6e3', '#9a9792'], ['#3a3835', '#1b1a18']];
const AV_PIECES = 'knbrqp';
const avatarUrl = p => `${SUPABASE_URL}/storage/v1/object/public/avatars/${p.id}.webp?v=${p.avatar.slice(2)}`;
function avatarInner(p) {
  const a = p?.avatar || '';
  if (/^u:\d{1,15}$/.test(a) && /^[0-9a-f-]{36}$/.test(p.id || '')) return `<img src="${avatarUrl(p)}" alt="" loading="lazy">`;
  const m = /^p:([kqrbnp])-(\d{1,2})$/.exec(a);
  if (m) {
    const [c1, c2] = AV_COLORS[+m[2] % AV_COLORS.length];
    return `<span class="av-p" style="background:linear-gradient(150deg,${c1},${c2})">${UNI[m[1]]}\uFE0E</span>`;
  }
  return initial(p?.username);
}
// Hodnost podle nejvyššího ratingu (vlastní odznáčky s figurkami)
const RANKS = [[0, 'Nováček', 'p', '#9a9792'], [600, 'Pěšák', 'p', '#c98a54'], [800, 'Jezdec', 'n', '#7fb069'], [1000, 'Střelec', 'b', '#4fc1e9'],
  [1200, 'Věž', 'r', '#9b87f0'], [1500, 'Dáma', 'q', '#ec87c0'], [1800, 'Král', 'k', '#ffb547'], [2000, 'Mistr', 'k', '#ffd24a'], [2300, 'Velmistr', 'k', '#8fe8ff']];
const PZ_RANKS = [[0, 'Řešitel', '#9a9792'], [1000, 'Bystrý řešitel', '#7fb069'], [1300, 'Taktik', '#4fc1e9'], [1700, 'Mistr kombinací', '#ec87c0'], [2100, 'Génius', '#ffd24a']];
const rankOf = (list, r) => { let k = 0; list.forEach((x, i) => { if (r >= x[0]) k = i; }); return k; };
const BULB = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/></svg>';
function rankChips(p, big = false) {
  let h = '';
  if (p?.games > 0) {
    const [, name, pc, col] = RANKS[rankOf(RANKS, p.peak_rating)];
    h += `<span class="rank-chip" style="--rc:${col}" title="Hodnost ${name} – nejvyšší rating ${p.peak_rating}"><i>${UNI[pc]}\uFE0E</i>${big ? name : ''}</span>`;
  }
  if (p?.puzzles > 0) {
    const [, name, col] = PZ_RANKS[rankOf(PZ_RANKS, p.puzzle_peak)];
    h += `<span class="rank-chip pz" style="--rc:${col}" title="${name} – nejvyšší rating úloh ${p.puzzle_peak}"><i>${BULB}</i>${big ? name : ''}</span>`;
  }
  return h;
}
function renderRankCard() {
  const p = PL.me, el = $('rankCard');
  if (!p?.username) { el.hidden = true; return; }
  const row = (list, r, played, label, icon) => {
    const i = rankOf(list, r), cur = list[i], next = list[i + 1];
    const col = cur[3] || cur[2], pc = list === RANKS ? `<i>${UNI[cur[2]]}\uFE0E</i>` : `<i>${icon}</i>`;
    const f = next ? Math.max(0, Math.min(1, (r - cur[0]) / (next[0] - cur[0]))) : 1;
    return `<div class="rk-row"><span class="rank-chip big" style="--rc:${col}">${pc}</span><div class="rk-main">
      <div><small class="muted">${label}</small> <b>${played ? cur[1] : '–'}</b></div>
      <div class="ach-bar"><i style="width:${played ? (f * 100).toFixed(0) : 0}%;background:${col}"></i></div>
      <small class="muted">${!played ? (list === RANKS ? 'Odehraj hodnocenou online partii.' : 'Vyřeš první úlohu v Tréninku.') : next ? `${r} · další hodnost ${next[1]} od ${next[0]}` : `${r} · nejvyšší hodnost!`}</small></div></div>`;
  };
  el.hidden = false;
  el.innerHTML = row(RANKS, p.peak_rating, p.games > 0, 'Hodnost', '') + row(PZ_RANKS, p.puzzle_peak, p.puzzles > 0, 'Úlohy', BULB);
}
// --- výběr obrázku
const AVD = { piece: 'n', color: 0, photo: null, busy: false };
function openAvatarDlg() {
  const p = PL.me;
  if (!p?.username) return;
  const m = /^p:([kqrbnp])-(\d{1,2})$/.exec(p.avatar || '');
  Object.assign(AVD, { piece: m ? m[1] : 'n', color: m ? +m[2] : 0, photo: null });
  $('avPieces').innerHTML = [...AV_PIECES].map(k => `<button type="button" data-avp="${k}">${UNI[k]}\uFE0E</button>`).join('');
  $('avColors').innerHTML = AV_COLORS.map(([a, b], i) => `<button type="button" data-avc="${i}" style="background:linear-gradient(150deg,${a},${b})"></button>`).join('');
  $('avMsg').textContent = '';
  $('avDlg').hidden = false;
  renderAvatarDlg();
}
function renderAvatarDlg() {
  document.querySelectorAll('[data-avp]').forEach(b => b.classList.toggle('on', b.dataset.avp === AVD.piece));
  document.querySelectorAll('[data-avc]').forEach(b => b.classList.toggle('on', +b.dataset.avc === AVD.color));
  $('avPreview').innerHTML = AVD.photo ? `<img src="${AVD.photo.url}" alt="">` : avatarInner({ avatar: `p:${AVD.piece}-${AVD.color}` });
}
async function photoBlob(file) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(bmp.width, bmp.height), c = document.createElement('canvas');
  c.width = c.height = 256;
  c.getContext('2d').drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 256, 256);
  for (const t of ['image/webp', 'image/jpeg']) {
    const b = await new Promise(r => c.toBlob(r, t, 0.85));
    if (b && b.type === t && b.size < 200000) return b;
  }
  throw new Error('image_fail');
}
async function saveAvatar(value) {
  if (AVD.busy) return;
  AVD.busy = true; $('avSave').disabled = true;
  try {
    if (value === undefined) {
      if (AVD.photo) { await social.uploadAvatar(PL.me.id, AVD.photo.blob); value = 'u:' + Date.now(); }
      else value = `p:${AVD.piece}-${AVD.color}`;
    }
    const p = await social.setAvatar(value);
    PL.me = { ...PL.me, ...p };
    $('avDlg').hidden = true;
    renderProfile(); refreshSocial();
    toast('Profilový obrázek uložen', 'ok');
  } catch (e) { plMsg('avMsg', /image_fail/.test(e?.message) ? 'Tenhle obrázek se nepodařilo zpracovat. Zkus jiný (JPG nebo PNG).' : social.errorText(e)); }
  AVD.busy = false; $('avSave').disabled = false;
}
function buildAvatarDlg() {
  $('pAvatar').onclick = () => ($('avDlg').hidden ? openAvatarDlg() : ($('avDlg').hidden = true));
  $('avClose').onclick = () => { $('avDlg').hidden = true; };
  $('avPieces').onclick = e => { const b = e.target.closest('[data-avp]'); if (b) { AVD.piece = b.dataset.avp; AVD.photo = null; renderAvatarDlg(); } };
  $('avColors').onclick = e => { const b = e.target.closest('[data-avc]'); if (b) { AVD.color = +b.dataset.avc; AVD.photo = null; renderAvatarDlg(); } };
  $('avFile').onchange = async () => {
    const f = $('avFile').files[0];
    $('avFile').value = '';
    if (!f) return;
    try {
      const blob = await photoBlob(f);
      AVD.photo = { blob, url: URL.createObjectURL(blob) };
      plMsg('avMsg', 'Fotka je připravená – ulož ji tlačítkem Uložit. Uvidí ji všichni přihlášení hráči.', 'muted');
      renderAvatarDlg();
    } catch { plMsg('avMsg', 'Tenhle obrázek se nepodařilo načíst. Zkus jiný (JPG nebo PNG).'); }
  };
  $('avSave').onclick = () => saveAvatar();
  $('avRemove').onclick = () => saveAvatar(null);
}

// ================================================================ trénink: malá šachovnice pro úlohy a zahájení
const TB = { chess: new Chess(), orient: 'w', side: 'w', sel: null, last: null, hint: null, flash: null, locked: true, onMove: null };
let tSq = {};
function tBuild() {
  const el = $('tBoard');
  el.innerHTML = ''; tSq = {};
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const r = TB.orient === 'w' ? 7 - row : row, f = TB.orient === 'w' ? col : 7 - col, sq = FILES[f] + (r + 1);
    const d = document.createElement('div');
    d.className = 'sq ' + ((r + f) % 2 ? 'l' : 'd');
    d.dataset.sq = sq;
    if (cfg.coords && col === 0) d.insertAdjacentHTML('beforeend', `<span class="co r">${r + 1}</span>`);
    if (cfg.coords && row === 7) d.insertAdjacentHTML('beforeend', `<span class="co f">${FILES[f]}</span>`);
    el.appendChild(d); tSq[sq] = d;
  }
  tRender();
}
function tRender() {
  const g = TB.chess, targets = new Map();
  if (TB.sel && cfg.dots) for (const m of g.moves({ square: TB.sel, verbose: true })) targets.set(m.to, !!m.captured);
  let checkSq = null;
  if (g.inCheck()) for (const row of g.board()) for (const p of row) if (p && p.type === 'k' && p.color === g.turn()) checkSq = p.square;
  for (const sq in tSq) {
    const el = tSq[sq];
    el.classList.remove('hl', 'sel', 'dot', 'ring', 'check', 'hint', 'hint-to', 'good', 'bad');
    if (TB.last && (sq === TB.last.from || sq === TB.last.to)) el.classList.add('hl');
    if (sq === TB.sel) el.classList.add('sel');
    if (targets.has(sq)) el.classList.add(targets.get(sq) ? 'ring' : 'dot');
    if (sq === checkSq) el.classList.add('check');
    if (TB.hint && sq === TB.hint.from) el.classList.add('hint');
    if (TB.hint?.to && sq === TB.hint.to) el.classList.add('hint-to');
    if (TB.flash && sq === TB.flash.sq) el.classList.add(TB.flash.cls);
    const p = g.get(sq);
    let pe = el.querySelector('.piece');
    if (p) { if (!pe) { pe = document.createElement('div'); el.appendChild(pe); } setPieceLook(pe, p); } else if (pe) pe.remove();
  }
}
function tSetOrient(o) { if (TB.orient !== o || !Object.keys(tSq).length) { TB.orient = o; tBuild(); } else tRender(); }
// tah hráče: vybere správnou proměnu (podle očekávaného tahu), jinak dámu
function tTry(from, to) {
  const ms = TB.chess.moves({ square: from, verbose: true }).filter(m => m.to === to);
  if (!ms.length) return false;
  const want = TB.promo?.(from, to);
  const m = ms.find(x => !x.promotion) || ms.find(x => x.promotion === want) || ms.find(x => x.promotion === 'q');
  TB.sel = null;
  TB.onMove?.(m);
  return true;
}
let tDrag = null;
function buildTBoard() {
  const el = $('tBoard');
  el.addEventListener('pointerdown', e => {
    const sqEl = e.target.closest('.sq');
    if (!sqEl || TB.locked) return;
    e.preventDefault();
    const sq = sqEl.dataset.sq, p = TB.chess.get(sq);
    if (TB.sel && TB.sel !== sq && tTry(TB.sel, sq)) return;
    if (!p || p.color !== TB.chess.turn() || p.color !== TB.side) { TB.sel = null; tRender(); return; }
    const was = TB.sel === sq;
    TB.sel = sq; tRender();
    const pe = sqEl.querySelector('.piece');
    if (!pe) return;
    const size = sqEl.getBoundingClientRect().width, ghost = document.createElement('div');
    ghost.className = 'ghost ' + [...pe.classList].filter(c => c !== 'piece').join(' ');
    ghost.style.cssText = `width:${size}px;height:${size}px;font-size:${size * 0.78}px;background-image:${pe.style.backgroundImage}`;
    ghost.textContent = pe.textContent;
    document.body.appendChild(ghost);
    pe.classList.add('ghost-src');
    tDrag = { from: sq, ghost, pe, size, was, moved: false, x0: e.clientX, y0: e.clientY };
    tMoveGhost(e);
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', e => { if (tDrag) { if (Math.hypot(e.clientX - tDrag.x0, e.clientY - tDrag.y0) > 4) tDrag.moved = true; tMoveGhost(e); } });
  el.addEventListener('pointerup', e => {
    if (!tDrag) return;
    const d = tDrag; tDrag = null;
    d.ghost.remove(); d.pe.classList.remove('ghost-src');
    const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('#tBoard .sq');
    if (t && t.dataset.sq !== d.from) { if (!tTry(d.from, t.dataset.sq)) { TB.sel = null; tRender(); } return; }
    if (!d.moved && d.was) { TB.sel = null; tRender(); }
  });
  el.addEventListener('pointercancel', () => { if (tDrag) { tDrag.ghost.remove(); tDrag.pe.classList.remove('ghost-src'); tDrag = null; } });
}
function tMoveGhost(e) { tDrag.ghost.style.left = e.clientX - tDrag.size / 2 + 'px'; tDrag.ghost.style.top = e.clientY - tDrag.size / 2 + 'px'; }
function tFlash(sq, cls, ms = 700) { TB.flash = { sq, cls }; tRender(); setTimeout(() => { if (TB.flash?.sq === sq) { TB.flash = null; tRender(); } }, ms); }
const uciMove = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
function tApply(m) { const mv = TB.chess.move(m); TB.last = mv; TB.sel = null; moveSound(mv); tRender(); return mv; }

// ================================================================ úlohy (lichess.org, CC0)
const PZ_THEMES = [['mix', 'Mix – podle mého ratingu'], ['mateIn1', 'Mat 1 tahem'], ['mateIn2', 'Mat 2 tahy'], ['mateIn3', 'Mat 3 tahy'], ['fork', 'Vidlička'],
  ['pin', 'Vazba'], ['skewer', 'Rentgen'], ['discoveredAttack', 'Odtažný útok'], ['sacrifice', 'Oběť'], ['hangingPiece', 'Visící figura'],
  ['opening', 'Zahájení'], ['middlegame', 'Střední hra'], ['endgame', 'Koncovka']];
const PZ_WORD = Object.fromEntries(PZ_THEMES.concat([['mix', 'Mix'], ['short', 'Krátká'], ['long', 'Dlouhá'], ['veryLong', 'Velmi dlouhá'], ['crushing', 'Drtivá'],
  ['advantage', 'Výhoda'], ['mate', 'Mat'], ['oneMove', 'Jeden tah'], ['backRankMate', 'Mat na poslední řadě'], ['kingsideAttack', 'Útok na krále'],
  ['promotion', 'Proměna'], ['deflection', 'Odlákání'], ['attraction', 'Vlákání'], ['defensiveMove', 'Obranný tah'], ['quietMove', 'Tichý tah'],
  ['pawnEndgame', 'Pěšcová koncovka'], ['rookEndgame', 'Věžová koncovka'], ['trappedPiece', 'Chycená figura'], ['exposedKing', 'Odkrytý král'],
  ['clearance', 'Uvolnění'], ['intermezzo', 'Mezitah'], ['zugzwang', 'Nevýhoda tahu'], ['doubleCheck', 'Dvojitý šach'], ['xRayAttack', 'Rentgen']]));
const PZ_START = 800;   // nejlehčí úlohy na lichess mají kolem 800, proto se tady začíná
const PZ = {
  cur: null, sol: [], step: 0, failed: false, done: false, sent: false, queue: null, loading: false, tok: 0, result: null,
  theme: localStorage.getItem('sachy.pzTheme') || 'mix',
  local: Object.assign({ rating: PZ_START, peak: PZ_START, n: 0, won: 0 }, JSON.parse(localStorage.getItem('sachy.pz') || '{}')),
  hist: JSON.parse(localStorage.getItem('sachy.pzHist') || '[]'),
  seen: JSON.parse(localStorage.getItem('sachy.pzSeen') || '[]'),
};
if (!PZ.local.n) Object.assign(PZ.local, { rating: PZ_START, peak: PZ_START });
const pzLogged = () => !!PL.me?.username;
const pzRating = () => (pzLogged() ? PL.me.puzzle_rating : PZ.local.rating);
const pzDifficulty = r => (r < 1050 ? 'easiest' : r < 1350 ? 'easier' : r < 1650 ? 'normal' : r < 1950 ? 'harder' : 'hardest');
async function pzFetch(daily = false) {
  const q = PZ.theme !== 'mix' ? `angle=${PZ.theme}&` : '';
  const url = daily ? 'https://lichess.org/api/puzzle/daily' : `https://lichess.org/api/puzzle/next?${q}difficulty=${pzDifficulty(pzRating())}`;
  const r = await fetch(url, { headers: { Accept: 'application/json' }, referrerPolicy: 'no-referrer', credentials: 'omit' });
  if (r.status === 429) throw new Error('rate');
  if (!r.ok) throw new Error('http ' + r.status);
  const d = await r.json();
  if (!d?.puzzle?.solution?.length) throw new Error('bad');
  return d;
}
function pzPrefetch() { if (!PZ.queue) PZ.queue = pzFetch().catch(() => null); }
// Hlavní karta: co se právě děje a co má hráč udělat
function pzStatus(kind, text = '') {
  const side = TB.side, who = side === 'w' ? 'bílé' : 'černé';
  const king = `<span class="ck ${side}" style="background-image:url(${pieceUrl(side, 'k')})"></span>`;
  const S = {
    load: ['<span class="spinner"></span>', 'Načítám úlohu…', ''],
    error: ['<span class="pz-ic x">!</span>', 'Úloha se nenačetla', text],
    turn: [king, 'Tvůj tah', `Najdi nejlepší tah za ${who}.`],
    next: ['<span class="pz-ic ok">✓</span>', 'Správně!', 'Soupeř odpověděl – najdi další tah.'],
    wrong: ['<span class="pz-ic x">✕</span>', 'Tohle není ono', 'Zkus jiný tah, nebo si nech ukázat řešení.'],
    solved: ['<span class="pz-ic ok">✓</span>', 'Vyřešeno!', ''],
    finished: ['<span class="pz-ic">✓</span>', 'Úloha dořešená', 'Napoprvé to nevyšlo, tak se nepočítá jako vyřešená.'],
    shown: ['<span class="pz-ic">?</span>', 'Řešení', 'Takhle se úloha řeší.'],
  }[kind];
  $('pzState').className = 'card pz-state ' + kind;
  $('pzIcon').innerHTML = S[0]; $('pzTitle').textContent = S[1]; $('pzSub').textContent = S[2];
  const active = kind === 'turn' || kind === 'next' || kind === 'wrong';
  $('pzHint').hidden = !active; $('pzShow').hidden = !active;
  $('pzNext').textContent = active ? 'Přeskočit' : 'Další úloha';
  $('pzNext').className = active ? 'btn subtle' : 'btn green big-next';
  const over = kind === 'solved' || kind === 'finished' || kind === 'shown';
  const pz = PZ.cur;
  $('pzInfo').innerHTML = over && pz ? `Obtížnost úlohy <b>${pz.rating}</b>${(pz.themes || []).map(t => PZ_WORD[t]).filter(Boolean).length ? ' · ' + esc((pz.themes || []).map(t => PZ_WORD[t]).filter(Boolean).slice(0, 3).join(', ')) : ''}
    · <a href="https://lichess.org/training/${esc(pz.id)}" target="_blank" rel="noopener noreferrer">lichess</a>` : '';
  renderPzResult();
}
// Řádek se změnou ratingu (ukáže se hned, jak je výsledek jasný)
function renderPzResult() {
  const r = PZ.result, el = $('pzResult');
  if (!r) { el.hidden = true; return; }
  el.hidden = false;
  el.className = 'pz-result ' + (r.d > 0 ? 'up' : r.d < 0 ? 'down' : '');
  el.innerHTML = r.repeat ? 'Tuhle úlohu už jsi řešil – rating se nemění.'
    : `Rating úloh <b>${r.from}</b> → <b>${r.to}</b> <span>${r.d ? signedDelta(r.d) : '±0'}</span>`;
}
async function pzLoad(daily = false) {
  if (PZ.loading) return;
  PZ.loading = true;
  const tok = ++PZ.tok;
  TB.locked = true; TB.hint = null; PZ.result = null;
  pzStatus('load');
  let d = null;
  try {
    if (!daily && PZ.queue) { d = await PZ.queue; PZ.queue = null; }
    if (!d) d = await pzFetch(daily);
  } catch (e) {
    PZ.loading = false;
    pzStatus('error', e.message === 'rate' ? 'Lichess teď posílá moc úloh najednou – zkus to za minutu.' : 'Zkontroluj připojení k internetu a zkus Další úloha.');
    return;
  }
  PZ.loading = false;
  if (tok !== PZ.tok) return;
  const pz = d.puzzle;
  // pozice před posledním tahem soupeře (aby bylo vidět, co zahrál), jinak rovnou FEN úlohy
  let start = null, last = null;
  try {
    const c = new Chess(), sans = (d.game?.pgn || '').trim().split(/\s+/);
    for (const s of sans.slice(0, -1)) c.move(s);
    const before = c.fen(), mv = c.move(sans.at(-1));
    if (!pz.fen || c.fen().split(' ').slice(0, 4).join(' ') === pz.fen.split(' ').slice(0, 4).join(' ')) { start = before; last = mv; }
  } catch { /* použijeme FEN */ }
  Object.assign(PZ, { cur: pz, sol: pz.solution, step: 0, failed: false, done: false, sent: false, daily });
  TB.chess = new Chess(start || pz.fen);
  TB.side = start ? (last.color === 'w' ? 'b' : 'w') : TB.chess.turn();
  TB.last = null; TB.sel = null; TB.flash = null; TB.promo = pzPromo; TB.onMove = pzMove;
  tSetOrient(TB.side);
  $('pzKind').textContent = daily ? 'Úloha dne' : PZ_WORD[PZ.theme] || 'Mix';
  const go = () => { if (tok !== PZ.tok) return; TB.locked = false; pzStatus('turn'); };
  if (last) { tRender(); pzStatus('turn'); TB.locked = true; setTimeout(() => { if (tok !== PZ.tok) return; tApply({ from: last.from, to: last.to, promotion: last.promotion }); go(); }, 600); }
  else go();
  pzPrefetch();
}
function pzPromo(f, t) { const u = PZ.sol[PZ.step] || ''; return u.slice(0, 4) === f + t ? u[4] : null; }
function pzMove(m) {
  if (PZ.done) return;
  const want = PZ.sol[PZ.step], u = m.from + m.to + (m.promotion || '');
  const test = new Chess(TB.chess.fen()); test.move(m);
  const ok = u === want || (PZ.step === PZ.sol.length - 1 && test.isCheckmate());
  const tok = PZ.tok;
  if (!ok) {
    tApply(m); TB.locked = true;
    tFlash(m.to, 'bad', 650);
    if (!PZ.failed) { PZ.failed = true; pzSubmit(false); }
    pzStatus('wrong');
    setTimeout(() => { if (tok !== PZ.tok) return; TB.chess.undo(); TB.last = null; TB.locked = false; tRender(); }, 650);
    return;
  }
  TB.hint = null;
  tApply(m); tFlash(m.to, 'good', 500);
  PZ.step++;
  if (PZ.step >= PZ.sol.length) return pzSolved();
  TB.locked = true;
  setTimeout(() => {
    if (PZ.done || tok !== PZ.tok) return;
    const mv = uciMove(TB.chess, PZ.sol[PZ.step]); TB.last = mv; moveSound(mv); PZ.step++; TB.locked = false; tRender();
    pzStatus('next');
  }, 450);
}
function pzSolved() {
  PZ.done = true; TB.locked = true; TB.hint = null; tRender();
  if (!PZ.failed) pzSubmit(true);
  pzStatus(PZ.failed ? 'finished' : 'solved');
  $('pzNext').focus();
}
async function pzSubmit(win) {
  if (PZ.sent || !PZ.cur) return;
  PZ.sent = true;
  const pz = PZ.cur, id = pz.id, from = pzRating();
  PZ.hist = [{ id, r: pz.rating, w: win }, ...PZ.hist.filter(h => h.id !== id)].slice(0, 20);
  localStorage.setItem('sachy.pzHist', JSON.stringify(PZ.hist));
  let repeat = false;
  if (pzLogged()) {
    try { const p = await social.puzzleResult(id, pz.rating, win); repeat = p.puzzles === PL.me.puzzles; PL.me = { ...PL.me, ...p }; renderRankCard(); }
    catch { /* výsledek se nepodařilo uložit */ }
  } else if (PZ.seen.includes(id)) repeat = true;
  else {
    const L = PZ.local, k = L.n < 20 ? 40 : 20, e = 1 / (1 + 10 ** ((pz.rating - L.rating) / 400));
    L.rating = Math.max(100, Math.round(L.rating + k * ((win ? 1 : 0) - e))); L.peak = Math.max(L.peak, L.rating); L.n++; if (win) L.won++;
    PZ.seen = [...PZ.seen.slice(-499), id];
    localStorage.setItem('sachy.pz', JSON.stringify(L)); localStorage.setItem('sachy.pzSeen', JSON.stringify(PZ.seen));
  }
  if (PZ.cur?.id !== id) return;
  PZ.result = { from, to: pzRating(), d: pzRating() - from, repeat };
  renderPzResult();
  renderPzSide();
  checkAchievements();
}
function pzHint() {
  if (PZ.done || !PZ.cur || TB.locked) return;
  const u = PZ.sol[PZ.step];
  if (!PZ.failed) { PZ.failed = true; pzSubmit(false); }
  TB.hint = TB.hint?.from === u.slice(0, 2) ? { from: u.slice(0, 2), to: u.slice(2, 4) } : { from: u.slice(0, 2) };
  $('pzSub').textContent = TB.hint.to ? 'Modře je vyznačený celý tah.' : 'Modře je figura, kterou máš táhnout. Druhé kliknutí ukáže kam.';
  tRender();
}
async function pzShow() {
  if (PZ.done || !PZ.cur) return;
  if (!PZ.failed) { PZ.failed = true; pzSubmit(false); }
  PZ.done = true; TB.locked = true; TB.hint = null;
  const tok = PZ.tok;
  pzStatus('shown');
  while (PZ.step < PZ.sol.length) {
    await sleep(600);
    if (tok !== PZ.tok) return;
    const mv = uciMove(TB.chess, PZ.sol[PZ.step]); TB.last = mv; moveSound(mv); PZ.step++; tRender();
  }
}
function renderPzSide() {
  const logged = pzLogged(), n = logged ? PL.me.puzzles : PZ.local.n, won = logged ? PL.me.puzzles_won : PZ.local.won;
  $('pzRating').textContent = pzRating();
  $('pzStats').textContent = n ? `Vyřešeno napoprvé ${won} z ${n}` : 'Zatím žádná úloha';
  $('pzLocal').hidden = logged;
  $('pzTheme').innerHTML = PZ_THEMES.map(([id, t]) => `<option value="${id}" ${PZ.theme === id ? 'selected' : ''}>${t}</option>`).join('');
  $('pzHist').innerHTML = PZ.hist.length
    ? PZ.hist.slice(0, 12).map(h => `<a class="${h.w ? 'w' : 'l'}" href="https://lichess.org/training/${esc(h.id)}" target="_blank" rel="noopener noreferrer" title="${h.w ? 'Vyřešeno' : 'Nevyřešeno'} · obtížnost ${h.r}">${h.w ? '✓' : '✕'}</a>`).join('')
    : '<span class="muted small">Zatím žádné</span>';
}

// ================================================================ trénink zahájení
// Hlavní varianty známých zahájení (fakta, vlastní popisy)
const OPENINGS = [
  { id: 'italian', name: 'Italská hra', eco: 'C50', side: 'w', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5 exd5 Nxd5 Qb3', idea: 'Střelec míří na slabé pole f7, pěšci c3 a d4 staví silný střed.' },
  { id: 'ruy', name: 'Španělská hra', eco: 'C84', side: 'w', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3', idea: 'Tlak na jezdce c6, který brání pěšce e5. Bílý pomalu chystá d4.' },
  { id: 'scotch', name: 'Skotská hra', eco: 'C45', side: 'w', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7 Bc4', idea: 'Bílý hned otevře střed tahem d4 a získá volnou hru pro figury.' },
  { id: 'london', name: 'Londýnský systém', eco: 'D02', side: 'w', moves: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O Bd3', idea: 'Pevná sestava, kterou jde hrát skoro proti čemukoli: střelec f4, pěšci c3–d4–e3.' },
  { id: 'qgd', name: 'Dámský gambit', eco: 'D53', side: 'w', moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1', idea: 'Pěšec c4 nabízí výměnu za černého pěšce d5 a bojuje o střed.' },
  { id: 'english', name: 'Anglická hra', eco: 'A29', side: 'w', moves: 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7 d3', idea: 'Obrácená sicilská: bílý ovládá pole d5 z křídla a střelec g2 míří přes celou desku.' },
  { id: 'kingsgambit', name: 'Královský gambit', eco: 'C39', side: 'w', moves: 'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6 Bc4 d5 exd5 Bd6 d4', idea: 'Bílý obětuje pěšce za rychlý vývin a otevřený sloupec f proti černému králi.' },
  { id: 'najdorf', name: 'Sicilská – Najdorf', eco: 'B90', side: 'b', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7', idea: 'Tah a6 hlídá pole b5 a připravuje hru na dámském křídle. Ostrá a bohatá varianta.' },
  { id: 'dragon', name: 'Sicilská – Dračí', eco: 'B76', side: 'b', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6', idea: 'Fianchetto střelce na g7 – „drak“ míří po dlouhé diagonále až na b2.' },
  { id: 'french', name: 'Francouzská obrana', eco: 'C13', side: 'b', moves: 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4 O-O Nf3 c5', idea: 'Pevný řetěz pěšců e6–d5. Černý pak útočí na bílý střed tahy c5 a f6.' },
  { id: 'caro', name: 'Caro-Kann', eco: 'B19', side: 'b', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7', idea: 'Bezpečná obrana: černý střelec vyjde ven dřív, než ho zavřou pěšci.' },
  { id: 'scandi', name: 'Skandinávská obrana', eco: 'B01', side: 'b', moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5 Bc4 e6 Bd2 c6', idea: 'Černý hned napadne pěšce e4 a dáma ustoupí na a5, odkud vazbí jezdce.' },
  { id: 'petroff', name: 'Petrovova obrana', eco: 'C42', side: 'b', moves: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7', idea: 'Symetrická a velmi solidní obrana – černý napadne pěšce e4 místo obrany e5.' },
  { id: 'twoknights', name: 'Obrana dvou jezdců', eco: 'C58', side: 'b', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6', idea: 'Proti útoku na f7 černý obětuje pěšce za rychlý vývin a iniciativu.' },
  { id: 'kid', name: 'Královská indická', eco: 'E97', side: 'b', moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7', idea: 'Černý nechá bílého postavit velký střed a pak na něj zaútočí – často útokem na krále.' },
  { id: 'slav', name: 'Slovanská obrana', eco: 'D17', side: 'b', moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O', idea: 'Pěšec c6 podpírá d5 a černý střelec se dostane ven na f5.' },
  { id: 'nimzo', name: 'Nimcovičova indická', eco: 'E54', side: 'b', moves: 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6', idea: 'Vazba jezdce c3 brání bílému v tahu e4. Černý ochotně vymění střelce za jezdce.' },
];
// Učebnicové tahy: pozice z hlavních variant zahájení. [název, od kterého půltahu název platí, tahy]
const BOOK_LINES = [
  ['Hra královským pěšcem', 1, 'e4'], ['Hra dámským pěšcem', 1, 'd4'], ['Rétiho hra', 1, 'Nf3 d5 c4 e6 g3 Nf6 Bg2 Be7 O-O O-O'],
  ['Birdova hra', 1, 'f4 d5 Nf3 Nf6 e3 g6 Be2 Bg7 O-O O-O'],
  ['Otevřená hra', 2, 'e4 e5'], ['Sicilská obrana', 2, 'e4 c5'], ['Indická obrana', 2, 'd4 Nf6'], ['Uzavřená hra', 2, 'd4 d5'],
  ['Pircova obrana', 2, 'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O'], ['Moderní obrana', 2, 'e4 g6 d4 Bg7 Nc3 d6'],
  ['Alechinova obrana', 2, 'e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4 Be2 e6 O-O Be7'], ['Holandská obrana', 2, 'd4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4 d6'],
  ['Vídeňská hra', 3, 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7'], ['Hra dvou jezdců', 3, 'e4 e5 Nf3 Nc6'],
  ['Philidorova obrana', 4, 'e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7 O-O O-O'],
  ['Sicilská – Alapinova varianta', 3, 'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6'],
  ['Sicilská – uzavřená', 3, 'e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6'],
  ['Sicilská – Rossolimova varianta', 5, 'e4 c5 Nf3 Nc6 Bb5 g6 O-O Bg7 Re1 e5'],
  ['Sicilská – Svešnikovova varianta', 10, 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5 a6 Na3 b5'],
  ['Sicilská – Taimanovova varianta', 6, 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7 Be3 a6'],
  ['Italská hra – Giuoco pianissimo', 9, 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O'],
  ['Evansův gambit', 7, 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O'],
  ['Španělská – Berlínská obrana', 6, 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8'],
  ['Francouzská – postupová varianta', 5, 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3'],
  ['Francouzská – Tarraschova varianta', 5, 'e4 e6 d4 d5 Nd2 Nf6 e5 Nfd7 Bd3 c5 c3 Nc6'],
  ['Caro-Kann – postupová varianta', 5, 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5'],
  ['Skandinávská obrana', 6, 'e4 d5 exd5 Qxd5 Nc3 Qd6 d4 Nf6 Nf3 a6'],
  ['Přijatý dámský gambit', 4, 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6'],
  ['Slovanská – výměnná varianta', 5, 'd4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Bf4 Nc6 e3'],
  ['Katalánská hra', 5, 'd4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O dxc4'],
  ['Dámská indická obrana', 6, 'd4 Nf6 c4 e6 Nf3 b6 g3 Ba6 b3 Bb4+ Bd2 Be7'],
  ['Grünfeldova indická obrana', 6, 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5'],
  ['Moderní Benoni', 4, 'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6'],
];
const BOOK_FROM = { italian: 5, ruy: 5, scotch: 5, london: 3, qgd: 3, english: 1, kingsgambit: 3, najdorf: 10, dragon: 10,
  french: 2, caro: 2, scandi: 2, petroff: 4, twoknights: 6, kid: 4, slav: 4, nimzo: 6 };
let BOOK = null;
const bookKey = f => f.split(' ').slice(0, 3).join(' ');
// název zahájení pro pozici z učebnice ('' = učebnicová pozice bez vlastního názvu), null = mimo učebnici
function bookName(fen) {
  if (!BOOK) {
    BOOK = new Map();
    const lines = [...BOOK_LINES, ...OPENINGS.map(o => [o.name, BOOK_FROM[o.id] || 1, o.moves])];
    for (const [name, from, moves] of lines) {
      const g = new Chess();
      for (const [i, san] of moves.split(' ').entries()) {
        try { g.move(san); } catch { console.warn('Kniha zahájení: neplatný tah', name, san); break; }
        const k = bookKey(g.fen()), cur = BOOK.get(k), ok = i + 1 >= from;
        if (!cur) BOOK.set(k, ok ? { name, from } : { name: '', from: 0 });
        else if (ok && from > cur.from) BOOK.set(k, { name, from });
      }
    }
  }
  return BOOK.get(bookKey(fen))?.name ?? null;
}
const OP = { cur: null, line: [], ply: 0, errors: 0, misses: 0, tok: 0, mode: localStorage.getItem('sachy.opMode') || 'learn',
  prog: JSON.parse(localStorage.getItem('sachy.open') || '{}') };
const opMastered = id => (OP.prog[id]?.clean || 0) >= 3;
function renderOpList() {
  const card = o => {
    const pr = OP.prog[o.id] || {}, m = opMastered(o.id);
    return `<button type="button" class="op-card ${m ? 'done' : ''}" data-op="${o.id}"><span class="ck ${o.side}"></span>
      <span class="op-main"><b>${esc(o.name)}</b><small>${o.eco} · ${o.moves.split(' ').slice(0, 4).join(' ')}…</small></span>
      <span class="op-pr">${m ? '<i class="op-star">★</i>' : `${Math.min(pr.clean || 0, 3)}/3`}</span></button>`;
  };
  const done = OPENINGS.filter(o => opMastered(o.id)).length;
  $('opList').innerHTML = `<div class="card"><div class="card-head"><h2>Za bílé</h2><span class="muted small">zvládnuto ${done} / ${OPENINGS.length}</span></div><div class="op-list">${OPENINGS.filter(o => o.side === 'w').map(card).join('')}</div></div>
    <div class="card"><div class="card-head"><h2>Za černé</h2></div><div class="op-list">${OPENINGS.filter(o => o.side === 'b').map(card).join('')}</div></div>
    <p class="muted tiny">Zahájení je zvládnuté po třech bezchybných průchodech v režimu Procvičit. Postup se ukládá v tomhle zařízení.</p>`;
  document.querySelectorAll('#opList .ck').forEach(e => { e.style.backgroundImage = `url(${pieceUrl(e.classList.contains('w') ? 'w' : 'b', 'k')})`; });
}
function opStart(id) {
  const o = OPENINGS.find(x => x.id === id);
  if (!o) return;
  OP.tok++;
  Object.assign(OP, { cur: o, line: o.moves.split(' '), ply: 0, errors: 0, misses: 0 });
  TB.chess = new Chess(); TB.side = o.side; TB.last = null; TB.sel = null; TB.hint = null; TB.flash = null; TB.promo = null;
  TB.onMove = opMove; TB.locked = true;
  tSetOrient(o.side);
  $('opList').hidden = true; $('opRun').hidden = false;
  $('opTitle').textContent = `${o.name} (${o.eco})`; $('opIdea').textContent = o.idea;
  document.querySelectorAll('#opMode button').forEach(b => b.classList.toggle('on', b.dataset.om === OP.mode));
  renderOpRun();
  opAuto();
}
function opAuto() {
  const tok = OP.tok;
  if (OP.ply >= OP.line.length) return opDone();
  if (TB.chess.turn() !== OP.cur.side) {
    TB.locked = true;
    setTimeout(() => { if (tok !== OP.tok) return; tApply(OP.line[OP.ply]); OP.ply++; renderOpRun(); opAuto(); }, 420);
    return;
  }
  TB.locked = false; OP.misses = 0;
  TB.hint = OP.mode === 'learn' ? opHintSquares() : null;
  tRender(); renderOpRun();
}
function opHintSquares() { const m = new Chess(TB.chess.fen()).move(OP.line[OP.ply]); return { from: m.from, to: m.to }; }
function opMove(m) {
  if (m.san === OP.line[OP.ply]) {
    TB.hint = null; tApply(m); tFlash(m.to, 'good', 400); OP.ply++; renderOpRun(); opAuto();
    return;
  }
  OP.errors++; OP.misses++;
  tApply(m); TB.locked = true; tFlash(m.to, 'bad', 600);
  $('opStatus').innerHTML = '<span class="pz-x">✕</span> V této variantě se hraje jiný tah.';
  const tok = OP.tok;
  setTimeout(() => { if (tok !== OP.tok) return; TB.chess.undo(); TB.last = null; TB.locked = false; if (OP.misses >= 2) TB.hint = opHintSquares(); tRender(); }, 600);
}
function opDone() {
  TB.locked = true; TB.hint = null; tRender();
  const o = OP.cur, pr = OP.prog[o.id] || { runs: 0, clean: 0 }, clean = OP.errors === 0 && OP.mode === 'drill', was = opMastered(o.id);
  pr.runs++; if (clean) pr.clean++;
  OP.prog[o.id] = pr; localStorage.setItem('sachy.open', JSON.stringify(OP.prog));
  $('opStatus').innerHTML = `<span class="pz-ok">✓</span> ${clean ? 'Bez chyby!' : OP.mode === 'learn' ? 'Varianta prošlá. Teď ji zkus v režimu Procvičit.' : `Hotovo s ${plural(OP.errors, 'chybou', 'chybami', 'chybami')}.`}`;
  if (!was && opMastered(o.id)) toast(`Zahájení zvládnuto: ${o.name}`, 'ok');
  renderOpRun(true);
  checkAchievements();
}
function renderOpRun(done = false) {
  const o = OP.cur;
  if (!o) return;
  let h = '';
  OP.line.forEach((s, i) => {
    if (i % 2 === 0) h += `<span class="op-n">${i / 2 + 1}.</span>`;
    const shown = i < OP.ply || done, next = i === OP.ply && !done;
    h += `<span class="op-m ${shown ? '' : 'hid'} ${next ? 'next' : ''}">${shown ? s : OP.mode === 'learn' && next ? s : '···'}</span>`;
  });
  $('opMoves').innerHTML = h;
  if (!done && !TB.locked) $('opStatus').innerHTML = `<span class="turn-dot ${o.side}"></span> Tvůj tah${OP.mode === 'learn' ? ' – zvýrazněný na desce' : ''}`;
  else if (!done) $('opStatus').textContent = 'Soupeř táhne…';
  const pr = OP.prog[o.id] || {};
  $('opProg').textContent = opMastered(o.id) ? 'Zvládnuto ★' : `Bezchybné průchody v režimu Procvičit: ${Math.min(pr.clean || 0, 3)} / 3`;
}

// ================================================================ stránka Trénink
const TR = { tab: 'puzzles', started: false };
function setTrainTab(t) {
  if (TR.tab === 'puzzles' && t !== 'puzzles' && PZ.cur) TR.pzSnap = { chess: TB.chess, last: TB.last, side: TB.side, locked: TB.locked, hint: TB.hint };
  TR.tab = t;
  document.querySelectorAll('#trTabs button').forEach(b => b.classList.toggle('on', b.dataset.tt === t));
  document.querySelectorAll('[data-tp]').forEach(d => { d.hidden = d.dataset.tp !== t; });
  if (t === 'puzzles') {
    OP.tok++;
    renderPzSide();
    const snap = TR.pzSnap; TR.pzSnap = null;
    if (PZ.cur && snap && (!snap.locked || PZ.done)) { Object.assign(TB, snap, { onMove: pzMove, promo: pzPromo, sel: null, flash: null }); tSetOrient(TB.side); }
    else { PZ.cur = null; pzLoad(); }
  } else {
    PZ.tok++; PZ.loading = false;
    if (OP.cur && !$('opRun').hidden) opStart(OP.cur.id);
    else { $('opList').hidden = false; $('opRun').hidden = true; TB.chess = new Chess(); TB.last = null; TB.hint = null; TB.locked = true; tSetOrient('w'); renderOpList(); }
  }
}
function showTrain(sub) {
  if (!TR.started) { TR.started = true; tBuild(); }
  const t = sub === 'zahajeni' ? 'openings' : 'puzzles';
  if (t !== TR.tab || !TR.shown) setTrainTab(t);
  TR.shown = true;
}
function buildTrain() {
  buildTBoard();
  document.querySelectorAll('#trTabs button').forEach(b => { b.onclick = () => go(b.dataset.tt === 'openings' ? '#/trenink/zahajeni' : '#/trenink'); });
  $('pzNext').onclick = () => { PZ.cur = null; PZ.tok++; PZ.loading = false; pzLoad(); };
  $('pzHint').onclick = pzHint;
  $('pzShow').onclick = pzShow;
  $('pzDaily').onclick = () => { PZ.tok++; PZ.loading = false; pzLoad(true); };
  $('pzTheme').onchange = () => {
    PZ.theme = $('pzTheme').value; localStorage.setItem('sachy.pzTheme', PZ.theme);
    PZ.queue = null; PZ.tok++; PZ.loading = false; pzLoad();
  };
  $('opList').onclick = e => { const b = e.target.closest('[data-op]'); if (b) opStart(b.dataset.op); };
  $('opBack').onclick = () => { OP.tok++; OP.cur = null; setTrainTab('openings'); };
  $('opAgain').onclick = () => OP.cur && opStart(OP.cur.id);
  $('opHint').onclick = () => { if (OP.cur && !TB.locked && OP.ply < OP.line.length) { OP.errors++; TB.hint = opHintSquares(); tRender(); } };
  $('opMode').onclick = e => {
    const b = e.target.closest('[data-om]');
    if (!b) return;
    OP.mode = b.dataset.om; localStorage.setItem('sachy.opMode', OP.mode);
    if (OP.cur) opStart(OP.cur.id);
  };
  document.querySelectorAll('[data-train]').forEach(b => { b.onclick = () => go('#/trenink'); });
}

// ================================================================ úspěchy (vlastní odznaky)
// Počítají se z historie partií (účet), bilance proti botům a událostí v tomto zařízení (rozbory, trenér).
const EV = Object.assign({ reviews: 0, brilliant: 0, coach: 0, reviewed: [] }, JSON.parse(localStorage.getItem('sachy.ev') || '{}'));
const saveEv = () => { localStorage.setItem('sachy.ev', JSON.stringify(EV)); pushEv(); };
// Synchronizace přes účet: po přihlášení se u každého počítadla vezme vyšší hodnota
let evSyncUser = null;
async function syncEv() {
  const u = account.currentUser();
  if (!u || evSyncUser === u.id) return;
  evSyncUser = u.id;
  try {
    const row = await social.userStats();
    let changed = !row;
    for (const k of ['reviews', 'brilliant', 'coach']) {
      const v = Math.max(EV[k] || 0, row?.[k] || 0);
      if (v !== (row?.[k] || 0)) changed = true;
      EV[k] = v;
    }
    localStorage.setItem('sachy.ev', JSON.stringify(EV));
    if (changed) await social.saveUserStats(EV);
    checkAchievements();
  } catch { evSyncUser = null; }   // tabulka ještě není nebo výpadek – zůstává místní stav
}
function pushEv() {
  const u = account.currentUser();
  if (!u || evSyncUser !== u.id) return;
  social.saveUserStats(EV).catch(() => { evSyncUser = null; });
}
const glyphOf = k => (ICON[k] || '').replace(/^<svg[^>]*>|<\/svg>$/g, '');
const GLYPH = {
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.5 2.9 1-6.1L3.2 9.5l6.1-.9Z"/>',
  crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="#fff"/>',
  camera: '<path d="M3.5 8.5h4l2-3h5l2 3h4v11h-17Z"/><circle cx="12" cy="13.5" r="3.5"/>',
  chart: '<path d="M4 20V11M10 20V5M16 20v-6M21 20H3"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  king: '<path d="M12 2.5v4M10 4.5h4M8.5 13a3.5 3.5 0 1 1 7 0l-1 5h-5ZM6.5 21h11"/>',
  brill: '<text x="12" y="17.5" text-anchor="middle" font-size="15" font-weight="900" fill="#fff" stroke="none" font-family="system-ui,sans-serif">!!</text>',
  draw: '<path d="M5 9.5h14M5 14.5h14"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/>',
  book: '<path d="M4 5.5C6.5 4 9.5 4 12 5.5 14.5 4 17.5 4 20 5.5v13c-2.5-1.5-5.5-1.5-8 0-2.5-1.5-5.5-1.5-8 0Z"/><path d="M12 5.5v13"/>',
  shield: '<path d="M12 3l7.5 3v6c0 4.6-3.3 7.6-7.5 9-4.2-1.4-7.5-4.4-7.5-9V6Z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
};
const glyph = k => GLYPH[k] || glyphOf(k);
const SHAPE = {
  shield: 'M32 4 54 12v20c0 14-10 23-22 28C20 55 10 46 10 32V12Z',
  circle: 'M5 32a27 27 0 1 0 54 0a27 27 0 1 0-54 0Z',
  hex: 'M32 4 56 18v28L32 60 8 46V18Z',
  square: 'M17 6h30a11 11 0 0 1 11 11v30a11 11 0 0 1-11 11H17A11 11 0 0 1 6 47V17A11 11 0 0 1 17 6Z',
};
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
const n1 = (n, one, few, many) => `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
const ACH = [
  { id: 'first', cat: 'Partie', name: 'První tah', icon: 'play', shape: 'square', col: ['#5aa9e6', '#2f6fb3'], tiers: [1], goal: () => 'Dohraj první partii.', val: c => c.all },
  { id: 'games', cat: 'Partie', name: 'Vytrvalec', icon: 'clock', shape: 'square', col: ['#f5c518', '#4d7a2a'], tiers: [10, 50, 100, 250], goal: t => `Dohraj ${n1(t, 'partii', 'partie', 'partií')}.`, val: c => c.all },
  { id: 'winner', cat: 'Partie', name: 'Vítěz', icon: 'trophy', shape: 'shield', col: ['#ffd166', '#e09a1a'], tiers: [1, 10, 50, 100], goal: t => `Vyhraj ${n1(t, 'partii', 'partie', 'partií')}.`, val: c => c.wins },
  { id: 'streak', cat: 'Partie', name: 'Ve formě', icon: 'flame', shape: 'circle', col: ['#ff8a4c', '#d1452a'], tiers: [3, 5, 10], goal: t => `Vyhraj ${t} partie za sebou.`, val: c => c.streak },
  { id: 'quickmate', cat: 'Partie', name: 'Bleskový mat', icon: 'king', shape: 'hex', col: ['#ff7a8a', '#b8324a'], tiers: [1], goal: () => 'Dej mat do 15 tahů.', val: c => c.quickmate },
  { id: 'draw', cat: 'Partie', name: 'Smírce', icon: 'draw', shape: 'circle', col: ['#bdbab4', '#6d6a65'], tiers: [1, 10], goal: t => `Uhraj ${n1(t, 'remízu', 'remízy', 'remíz')}.`, val: c => c.draws },
  { id: 'camera', cat: 'Partie', name: 'Skutečná šachovnice', icon: 'camera', shape: 'square', col: ['#b98a5e', '#6d4a2c'], tiers: [1, 10, 25], goal: t => `Odehraj ${n1(t, 'partii', 'partie', 'partií')} na skutečné šachovnici s kamerou.`, val: c => c.camera },
  { id: 'bots', cat: 'Boti', name: 'Lovec botů', icon: 'crown', shape: 'hex', col: ['#c58be0', '#7c3fa8'], tiers: [1, 5, 10, 16], goal: t => `Poraz ${n1(t, 'bota', 'různé boty', 'různých botů')}.`, val: c => c.beaten },
  { id: 'stars', cat: 'Boti', name: 'Hvězdář', icon: 'star', shape: 'circle', col: ['#ffe27a', '#d4a017'], tiers: [5, 15, 30, 48], goal: t => `Nasbírej ${n1(t, 'hvězdičku', 'hvězdičky', 'hvězdiček')} proti botům.`, val: c => c.stars },
  { id: 'clean', cat: 'Boti', name: 'Bez pomoci', icon: 'target', shape: 'circle', col: ['#5ad1c4', '#23887e'], tiers: [1], goal: () => 'Poraz bota 1300+ na tři hvězdičky (bez nápovědy a vracení).', val: c => c.clean },
  { id: 'master', cat: 'Boti', name: 'Přemožitel mistrů', icon: 'shield', shape: 'shield', col: ['#ec87c0', '#a33a78'], tiers: [1], goal: () => 'Poraz bota s ratingem 2000 nebo víc.', val: c => c.master },
  { id: 'titan', cat: 'Boti', name: 'Titánobijce', icon: 'bot', shape: 'hex', col: ['#ed5565', '#8e1f2a'], tiers: [1], goal: () => 'Poraz Titána – plnou sílu Stockfishe.', val: c => c.titan },
  { id: 'coach', cat: 'Zlepšování', name: 'Pilný žák', icon: 'coach', shape: 'square', col: ['#9be08a', '#4a9a3a'], tiers: [1, 10], goal: t => `Dohraj ${n1(t, 'partii', 'partie', 'partií')} s trenérem.`, val: () => EV.coach },
  { id: 'review', cat: 'Zlepšování', name: 'Analytik', icon: 'chart', shape: 'square', col: ['#8fb3ff', '#4a6fc0'], tiers: [1, 10, 50], goal: t => `Udělej rozbor ${n1(t, 'partie', 'partií', 'partií')}.`, val: () => EV.reviews },
  { id: 'brilliant', cat: 'Zlepšování', name: 'Brilantní mysl', icon: 'brill', shape: 'hex', col: ['#26c2b9', '#137a74'], tiers: [1, 5, 20], goal: t => `Zahraj ${n1(t, 'brilantní tah', 'brilantní tahy', 'brilantních tahů')} (pozná je rozbor).`, val: () => EV.brilliant },
  { id: 'puzzles', cat: 'Zlepšování', name: 'Řešitel úloh', icon: 'bulb', shape: 'hex', col: ['#ffd166', '#c98a1a'], tiers: [10, 50, 200, 500], goal: t => `Vyřeš ${n1(t, 'úlohu', 'úlohy', 'úloh')} napoprvé.`, val: c => c.puzzles },
  { id: 'openings', cat: 'Zlepšování', name: 'Teoretik', icon: 'book', shape: 'square', col: ['#a78bfa', '#5b3fb0'], tiers: [1, 5, 17], goal: t => `Zvládni ${n1(t, 'zahájení', 'zahájení', 'zahájení')} v Tréninku.`, val: c => c.openings },
  { id: 'accuracy', cat: 'Zlepšování', name: 'Ostrostřelec', icon: 'target', shape: 'circle', col: ['#4fc1e9', '#1f78a8'], tiers: [80, 90, 95], goal: t => `Zahraj partii s přesností aspoň ${t} %.`, val: c => c.bestAcc, fmt: v => Math.floor(v) + ' %' },
  { id: 'online', cat: 'Online a přátelé', name: 'Online bojovník', icon: 'globe', shape: 'circle', col: ['#4fc1e9', '#2a5f9e'], tiers: [1, 10, 50], goal: t => `Odehraj ${n1(t, 'online partii', 'online partie', 'online partií')}.`, val: c => c.online },
  { id: 'onlinewin', cat: 'Online a přátelé', name: 'Vítěz po síti', icon: 'swords', shape: 'shield', col: ['#a0d468', '#5a8f2a'], tiers: [1, 10, 25], goal: t => `Vyhraj ${n1(t, 'online partii', 'online partie', 'online partií')}.`, val: c => c.onlineWins },
  { id: 'rating', cat: 'Online a přátelé', name: 'Na vzestupu', icon: 'trend', shape: 'shield', col: ['#ffce54', '#c7861a'], tiers: [600, 800, 1200, 1600], goal: t => `Dosáhni ratingu ${t}.`, val: c => c.peak },
  { id: 'tempo', cat: 'Online a přátelé', name: 'Všestranný', icon: 'hourglass', shape: 'circle', col: ['#ac92ec', '#6449b0'], tiers: [2, 3, 4], goal: t => `Hraj online ve ${t} různých tempech (bullet, blitz, rapid, klasika).`, val: c => c.modes },
  { id: 'friends', cat: 'Online a přátelé', name: 'Společenský', icon: 'friend', shape: 'circle', col: ['#f5a3c7', '#c05a8a'], tiers: [1, 5, 10], goal: t => `Měj ${n1(t, 'přítele', 'přátele', 'přátel')}.`, val: c => c.friends },
];
function achContext() {
  const g = HIST.games, vs = g.filter(r => r.opponent !== 'human' && r.player_result);
  let streak = 0, best = 0;
  for (const r of [...vs].reverse()) { streak = r.player_result === 'win' ? streak + 1 : 0; best = Math.max(best, streak); }
  const recs = Object.entries(BOTREC), beaten = recs.filter(([, r]) => r.w > 0).map(([i]) => +i);
  const accs = vs.map(r => (r.color === 'w' ? r.accuracy_w : r.accuracy_b)).filter(a => a != null);
  const localGames = recs.reduce((a, [, r]) => a + r.w + r.l + r.d, 0);
  return {
    all: Math.max(g.length, localGames), wins: Math.max(vs.filter(r => r.player_result === 'win').length, recs.reduce((a, [, r]) => a + r.w, 0)),
    draws: vs.filter(r => r.player_result === 'draw').length, streak: best,
    quickmate: vs.some(r => r.player_result === 'win' && /mat/i.test(r.reason || '') && r.moves <= 15) ? 1 : 0,
    camera: g.filter(r => r.mode === 'physical').length,
    beaten: beaten.length, stars: recs.reduce((a, [, r]) => a + (r.stars || 0), 0),
    clean: recs.some(([i, r]) => +i >= 7 && r.stars >= 3) ? 1 : 0, master: beaten.some(i => i >= 11) ? 1 : 0, titan: beaten.includes(15) ? 1 : 0,
    bestAcc: accs.length ? Math.max(...accs) : 0,
    online: g.filter(r => r.opponent === 'online').length, onlineWins: g.filter(r => r.opponent === 'online' && r.player_result === 'win').length,
    puzzles: Math.max(PL.me?.puzzles_won || 0, PZ.local.won), openings: OPENINGS.filter(o => opMastered(o.id)).length,
    peak: PL.me?.peak_rating || 0, modes: (PL.ratings || []).filter(r => r.games > 0 && r.mode !== 'tri').length, friends: PL.fr?.friends?.length || 0,
  };
}
function achState() {
  const c = achContext();
  return ACH.map(a => { const v = a.val(c) || 0; return { a, v, lvl: a.tiers.filter(t => v >= t).length }; });
}
let BADGE_N = 0;
function badgeSvg(a, lvl, size = '') {
  const locked = !lvl, id = 'bdg' + (++BADGE_N), multi = a.tiers.length > 1;
  const ring = locked ? '#55524d' : !multi ? '#ffcf40' : ['#cd8a4a', '#c9d1da', '#ffcf40', '#8fe8ff'][Math.min(lvl, 4) - 1];
  const [c1, c2] = locked ? ['#45423e', '#2f2d2a'] : a.col;
  return `<span class="bdg ${locked ? 'locked' : ''} ${size}"><svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
    <path d="${SHAPE[a.shape]}" fill="url(#${id})" stroke="${ring}" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="${SHAPE[a.shape]}" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="1.2" transform="translate(32 32) scale(.82) translate(-32 -32)"/>
    <path d="M14 18 Q32 8 50 18 L50 22 Q32 13 14 22Z" fill="rgba(255,255,255,.12)"/>
    <g transform="translate(17.6 17.6) scale(1.2)" fill="none" stroke="${locked ? '#7a766f' : '#fff'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${glyph(a.icon)}</g></svg>
    ${locked ? '<i class="lock"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></i>' : multi ? `<i class="tier">${ROMAN[lvl]}</i>` : ''}</span>`;
}
function renderAchievements() {
  const st = achState(), total = ACH.reduce((a, x) => a + x.tiers.length, 0), got = st.reduce((a, x) => a + x.lvl, 0);
  const unlocked = st.filter(x => x.lvl).length, f = got / total, C = 2 * Math.PI * 30;
  $('achSummary').innerHTML = `<svg viewBox="0 0 72 72" class="ach-ring"><circle cx="36" cy="36" r="30" fill="none" stroke="#2c2c2c" stroke-width="8"/>
      <circle cx="36" cy="36" r="30" fill="none" stroke="#ffcf40" stroke-width="8" stroke-linecap="round" stroke-dasharray="${f * C} ${C}" transform="rotate(-90 36 36)"/>
      <text x="36" y="41" text-anchor="middle">${Math.round(f * 100)} %</text></svg>
    <div><h2>${unlocked} z ${ACH.length} úspěchů</h2><p class="muted small">Splněno ${got} z ${total} stupňů. Stupně: <span class="tier-dot b"></span>bronz <span class="tier-dot s"></span>stříbro <span class="tier-dot g"></span>zlato <span class="tier-dot p"></span>platina.</p>
    ${account.currentUser() ? '' : '<p class="small muted">Přihlas se – úspěchy z online partií a historie se počítají jen s účtem.</p>'}</div>`;
  let html = '', cat = '';
  for (const { a, v, lvl } of st) {
    if (a.cat !== cat) { if (cat) html += '</div></div>'; cat = a.cat; html += `<div class="card"><div class="card-head"><h2>${cat}</h2></div><div class="ach-grid">`; }
    const max = lvl >= a.tiers.length, next = a.tiers[Math.min(lvl, a.tiers.length - 1)], prev = lvl ? a.tiers[lvl - 1] : 0;
    const base = a.id === 'rating' ? (prev || 400) : a.id === 'accuracy' ? 0 : prev;   // rating začíná na 400
    const pr = max ? 1 : Math.max(0, Math.min(1, (v - base) / (next - base)));
    const show = x => (a.fmt ? a.fmt(x) : x);
    html += `<div class="ach ${lvl ? 'on' : ''} ${max ? 'max' : ''}">${badgeSvg(a, lvl)}<div class="ach-info">
      <b>${esc(a.name)}${a.tiers.length > 1 && lvl ? ` <span class="ach-t">${ROMAN[lvl]}</span>` : ''}</b>
      <small>${max ? 'Splněno! ' + esc(a.goal(a.tiers.at(-1))) : esc(a.goal(next))}</small>
      ${max ? '' : `<div class="ach-bar"><i style="width:${(pr * 100).toFixed(0)}%"></i></div><small class="ach-num">${show(Math.min(v, next))} / ${show(next)}</small>`}</div></div>`;
  }
  $('achList').innerHTML = html + '</div></div>';
  $('achBadge').hidden = true;
  localStorage.setItem('sachy.achNew', '0');
}
function renderAchStrip(st = achState()) {
  const on = st.filter(x => x.lvl);
  $('achStripCard').hidden = !on.length;
  $('achStrip').innerHTML = on.map(({ a, lvl }) => `<a href="#/profil/uspechy" title="${esc(a.name)}${a.tiers.length > 1 ? ' ' + ROMAN[lvl] : ''}">${badgeSvg(a, lvl, 'sm')}</a>`).join('')
    + `<span class="muted small">${on.length} / ${ACH.length}</span>`;
}
// Porovná s tím, co už hráč viděl, a nové úspěchy oznámí
function checkAchievements() {
  if (account.currentUser() && !HIST.ready) return;   // počkáme na historii, ať neoznamujeme staré úspěchy
  const st = achState(), seenRaw = localStorage.getItem('sachy.achSeen'), seen = JSON.parse(seenRaw || '{}');
  let fresh = [];
  for (const { a, lvl } of st) if (lvl > (seen[a.id] || 0)) { fresh.push({ a, lvl }); seen[a.id] = lvl; }
  localStorage.setItem('sachy.achSeen', JSON.stringify(seen));
  let cnt = +(localStorage.getItem('sachy.achNew') || 0);
  if (seenRaw === null) cnt = st.filter(x => x.lvl).length;   // první spuštění: jen označit, bez záplavy oznámení
  else {
    fresh.slice(0, 3).forEach(({ a, lvl }, k) => setTimeout(() => toast(`<span class="ach-toast">${badgeSvg(a, lvl, 'sm')}<span><small>Nový úspěch</small><b>${esc(a.name)}${a.tiers.length > 1 ? ' ' + ROMAN[lvl] : ''}</b></span></span>`, 'ok'), 600 + k * 900));
    cnt += fresh.length;
  }
  localStorage.setItem('sachy.achNew', String(cnt));
  $('achBadge').hidden = !cnt || PL.ptab === 'ach';
  $('achBadge').textContent = cnt;
  renderAchStrip(st);
  if (PL.ptab === 'ach' && view() === 'profile') renderAchievements();
}
// po rozboru: započítá rozbor a brilantní tahy hráče (každou partii jen jednou)
function achAfterReview() {
  const key = RV.fens.at(-1) + '|' + RV.moves.length;
  if (EV.reviewed.includes(key)) return;
  EV.reviewed = [...EV.reviewed.slice(-199), key];
  EV.reviews++;
  const mine = G.engine === 'human' ? null : G.player;
  for (let i = 1; i < RV.fens.length; i++) if (classify(i)?.cls === 'brilliant' && (!mine || RV.moves[i - 1].color === mine)) EV.brilliant++;
  saveEv();
  checkAchievements();
}

// ================================================================ PGN
function gamePgn(c, white, black, result) {
  const pg = new Chess();
  for (const m of c.history()) pg.move(m);
  pg.setHeader('Event', 'Šachy s kamerou');
  pg.setHeader('Date', new Date().toISOString().slice(0, 10).replace(/-/g, '.'));
  pg.setHeader('White', white); pg.setHeader('Black', black);
  if (result) pg.setHeader('Result', result);
  return pg.pgn();
}
$('rvPgn').onclick = async () => {
  const g = RV.game || G.chess;
  const pgn = g.header?.().White ? g.pgn() : gamePgn(g, 'Bílý', 'Černý');
  try { await navigator.clipboard.writeText(pgn); } catch { /* jen stáhnout */ }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([pgn], { type: 'application/x-chess-pgn' }));
  a.download = `partie-${new Date().toISOString().slice(0, 10)}.pgn`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  $('rvProgress').textContent = 'PGN staženo a zkopírováno';
};
$('pgnLoad').onclick = () => {
  const m = $('pgnMsg'), txt = $('pgnIn').value.trim();
  if (!txt) { m.textContent = 'Vlož zápis partie.'; m.className = 'small err'; return; }
  const c = new Chess();
  try { c.loadPgn(txt); } catch { m.textContent = 'Tohle není platný zápis PGN.'; m.className = 'small err'; return; }
  if (!c.history().length) { m.textContent = 'Zápis neobsahuje žádné tahy.'; m.className = 'small err'; return; }
  m.textContent = ''; m.className = 'small';
  const h = c.header?.() || {};
  openGameForReview(c, { opponent: 'human', result: h.Result || '*', reason: [h.White, h.Black].filter(Boolean).join(' – ') });
};

// ================================================================ start
vision.init({
  video: $('video'), overlay: $('overlay'),
  threshold: () => cfg.threshold,
  watching: () => cfg.auto && G.mode === 'physical' && (G.phase === 'player' || G.phase === 'execute'),
  onSettled: snap => confirmMove(true, snap),
  pending: () => G.pending,
});

document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => showTab(b.dataset.tab));
$('play').onclick = startGame;
$('confirm').onclick = () => confirmMove(false);
$('undo').onclick = undo;
$('flip').onclick = () => { G.orient = opp(G.orient); buildBoard(); };
$('resign').onclick = () => {
  if (!inGame()) return;
  if (G.engine === 'online') { if (confirm('Opravdu se vzdát?')) onlineAction('resign'); return; }
  if (G.record) { $('recEnd').hidden = false; return; }
  if (G.engine === 'human') {
    const t = G.chess.turn();
    endGame(t === 'w' ? 'Černý vyhrál' : 'Bílý vyhrál', `${t === 'w' ? 'Bílý' : 'Černý'} se vzdal`);
  } else endGame('Prohra', 'Partie vzdána');
};
$('newBtn').onclick = toSetup;
$('recEnd').onclick = e => {
  const b = e.target.closest('[data-res]');
  if (!b) return;
  $('recEnd').hidden = true;
  if (b.dataset.res && inGame()) endGame(b.dataset.res, 'Zapsaný výsledek');
};
// zápis tahu textem: česká notace (K D V S J) i anglická (K Q R B N)
function sanFromText(t) {
  t = t.trim().replace(/0/g, 'O').replace(/[+#!?]/g, '');
  const cz = { K: 'K', D: 'Q', V: 'R', S: 'B', J: 'N' };
  t = t.replace(/^[KDVSJ]/, c => cz[c]).replace(/=?([DVSJ])$/, (m, c) => '=' + cz[c]).replace(/=([qrbn])$/i, (m, c) => '=' + c.toUpperCase());
  try { return new Chess(G.chess.fen()).move(t); } catch { return null; }
}
function sanSubmit() {
  const v = $('sanIn').value;
  if (!v.trim() || G.phase !== 'player' || G.engine !== 'human') return;
  const m = sanFromText(v);
  if (!m) { $('sanMsg').textContent = `„${v.trim()}“ tady není platný tah.`; $('sanMsg').className = 'small warn-text'; return; }
  $('sanIn').value = ''; $('sanMsg').textContent = '';
  playerMove({ from: m.from, to: m.to, promotion: m.promotion });
}
$('sanGo').onclick = sanSubmit;
$('sanIn').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); sanSubmit(); } e.stopPropagation(); };
// kamarádi do nabídky soupeřů v zápisu partie
let recFriendsLoaded = false;
const REC_RATINGS = new Map();   // jméno kamaráda → jeho rating (předvyplní rating soupeře)
async function loadRecFriends() {
  const u = account.currentUser();
  if (recFriendsLoaded || !u) return;
  recFriendsLoaded = true;
  try {
    const fr = await social.friends(u.id);
    fr.friends.forEach(p => p.username && REC_RATINGS.set(p.username.toLowerCase(), p.rating));
    $('recFriends').innerHTML = fr.friends.map(p => `<option value="${esc(p.username || '')}">${p.rating ? p.rating : ''}</option>`).join('');
  } catch { recFriendsLoaded = false; }
}
$('freeLink').onclick = () => startFree();
$('editBtn').onclick = () => openEditor(true);
initEditor();
$('resultNew').onclick = toSetup;
$('resultClose').onclick = () => { $('result').hidden = true; };

// ať mezerník neaktivuje naposledy kliknuté tlačítko
document.addEventListener('click', e => e.target.closest('button')?.blur());
document.addEventListener('keydown', e => {
  if (e.code === 'Space' && !['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) {
    e.preventDefault();
    confirmMove(false);
  }
});

applyTheme();
buildLook();
buildCamera();
buildSetup();
buildPlayers();
buildChallenges();
buildPages(); buildTrain(); buildAvatarDlg();
initTri({
  $, esc, cfg, THEMES, TIMES, pieceUrl, tone, fmt, go, tcLabel, signedDelta, loadMyRatings,
  myId: () => account.currentUser()?.id || null,
  myName: () => PL.me?.username || (account.currentUser() && account.displayName(account.currentUser())) || '',
});
initAdmin({ esc, go, tcLabel, signedDelta, avatarInner, acAnalyze, myId: () => account.currentUser()?.id || null });
buildChallengeDialog();
buildAccount();
setPhase('setup');
if ('speechSynthesis' in window) speechSynthesis.getVoices();

// Kameru zapneme sami, pokud už k ní bylo dřív povoleno
navigator.permissions?.query({ name: 'camera' }).then(p => {
  if (p.state === 'granted' && cfg.mode === 'physical') startCamera(localStorage.getItem('sachy.camera') || undefined);
}).catch(() => {});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
window.addEventListener('hashchange', route);
route();

// ---------------------------------------------------------------- skrytí bočního menu (jen na počítači, pamatuje se)
function setNavHidden(on) {
  document.body.classList.toggle('nav-hidden', on);
  $('navShow').hidden = !on;
  localStorage.setItem('sachy.navHidden', on ? '1' : '');
  window.dispatchEvent(new Event('resize'));   // deska si přepočítá velikost
}
$('navHide').onclick = () => setNavHidden(true);
$('navShow').onclick = () => setNavHidden(false);
setNavHidden(localStorage.getItem('sachy.navHidden') === '1');
