import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm';
import * as vision from './vision.js';
import { ENGINES, getEngine } from './engines.js';

const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const FILES = 'abcdefgh';

// ================================================================ konfigurace
const PIECE_CDN = 'https://cdn.jsdelivr.net/gh/lichess-org/lila@master/public/piece/';
const PIECE_SETS = [
  ['cburnett', 'Klasické'], ['merida', 'Merida'], ['alpha', 'Alpha'], ['california', 'California'],
  ['staunty', 'Staunty'], ['maestro', 'Maestro'], ['unicode', 'Písmo'],
];
const THEMES = {
  green:  { name: 'Zelená',   light: '#ebecd0', dark: '#739552' },
  brown:  { name: 'Hnědá',    light: '#f0d9b5', dark: '#b58863' },
  blue:   { name: 'Modrá',    light: '#dee3e6', dark: '#8ca2ad' },
  wood:   { name: 'Dřevo',    light: '#e6c79c', dark: '#a0693e' },
  purple: { name: 'Fialová',  light: '#efefef', dark: '#8877b7' },
  gray:   { name: 'Šedá',     light: '#e0e0e0', dark: '#9a9a9a' },
  coral:  { name: 'Korálová', light: '#f3e4cf', dark: '#c97b63' },
  night:  { name: 'Noc',      light: '#9fa8b5', dark: '#4c5666' },
};
const TIMES = [
  ['none', '∞', 'Bez času'], ['1+0', '1 min', 'Bullet'], ['3+0', '3 min', 'Blitz'], ['3+2', '3 | 2', 'Blitz'],
  ['5+0', '5 min', 'Blitz'], ['10+0', '10 min', 'Rapid'], ['15+10', '15 | 10', 'Rapid'], ['30+0', '30 min', 'Klasika'],
];
const UNI = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const INSTR = { p: 'pěšcem', n: 'jezdcem', b: 'střelcem', r: 'věží', q: 'dámou', k: 'králem' };
const ACC = { p: 'pěšce', n: 'jezdce', b: 'střelce', r: 'věž', q: 'dámu', k: 'krále' };
const PVAL = { p: 1, n: 3, b: 3, r: 5, q: 9 };

const DEFAULTS = {
  theme: 'green', pieces: 'cburnett', coords: true, dots: true, sound: true, voice: true,
  engine: 'builtin', levels: { builtin: 1, stockfish: 3, human: 0 }, color: 'w', time: '10+0',
  mode: 'physical', threshold: 20, auto: false, hint: false,
};
const cfg = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem('sachy.settings') || '{}'));
cfg.levels = { ...DEFAULTS.levels, ...cfg.levels };
const save = () => localStorage.setItem('sachy.settings', JSON.stringify(cfg));

// ================================================================ stav hry
const G = {
  chess: new Chess(), player: 'w', orient: 'w', phase: 'setup',
  engine: cfg.engine, level: cfg.levels[cfg.engine], mode: cfg.mode,
  pending: null, lastMove: null, selected: null, reqId: 0, arrows: [],
};
const inGame = () => ['player', 'thinking', 'execute'].includes(G.phase);
const opp = c => (c === 'w' ? 'b' : 'w');
const czSan = san => san.replace(/[NBRQK]/g, c => ({ N: 'J', B: 'S', R: 'V', Q: 'D', K: 'K' }[c]));
const moveObj = m => (m.promotion ? { from: m.from, to: m.to, promotion: m.promotion } : { from: m.from, to: m.to });
const pieceUrl = (c, t, set = cfg.pieces) => `${PIECE_CDN}${set === 'unicode' ? 'cburnett' : set}/${c}${t.toUpperCase()}.svg`;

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
    el.classList.remove('hl', 'pend', 'sel', 'dot', 'ring', 'check');
    if (G.lastMove && (sq === G.lastMove.from || sq === G.lastMove.to)) el.classList.add('hl');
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
  drawArrow();
  renderBars();
}

function drawArrow() {
  const svg = $('arrows');
  const list = G.pending ? [{ from: G.pending.from, to: G.pending.to, color: 'rgba(255,170,0,.85)' }] : G.arrows;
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
  }).join('');
}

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

function renderBars() {
  const human = G.engine === 'human';
  const lvl = ENGINES[G.engine].levels[G.level] || ENGINES[G.engine].levels[0];
  for (const [pos, color] of [['Bottom', G.orient], ['Top', opp(G.orient)]]) {
    const me = human || color === G.player;
    $('name' + pos).innerHTML = human ? (color === 'w' ? 'Bílý' : 'Černý')
      : me ? 'Ty' : `${ENGINES[G.engine].title} <small>${lvl.name} · ${lvl.elo}</small>`;
    const av = $('av' + pos);
    av.textContent = me ? '' : '🤖';
    av.style.backgroundImage = me ? `url(${pieceUrl(color, 'k')})` : '';
    $('caps' + pos).innerHTML = capturedHTML(color);
  }
  renderClocks();
}

// ---------------------------------------------------------------- tahání myší / dotykem
let drag = null;
boardEl.addEventListener('pointerdown', e => {
  if (e.button !== 0 || G.phase !== 'player') return;
  const sqEl = e.target.closest('.sq');
  if (!sqEl) return;
  const sq = sqEl.dataset.sq;
  if (G.selected && G.selected !== sq && tryMove(G.selected, sq)) return;
  const p = G.chess.get(sq);
  if (!p || p.color !== G.chess.turn()) { G.selected = null; render(); return; }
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
  if (!drag) return;
  const d = drag;
  drag = null;
  d.ghost.remove();
  d.pe.classList.remove('ghost-src');
  const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq');
  if (t && t.dataset.sq !== d.from) { if (!tryMove(d.from, t.dataset.sq)) { G.selected = null; render(); } return; }
  if (!d.moved && d.wasSelected) { G.selected = null; render(); }
});
boardEl.addEventListener('pointercancel', () => {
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
  const b = $('confirm');
  b.hidden = !(G.mode === 'physical' && (p === 'player' || p === 'execute'));
  b.innerHTML = p === 'execute' ? 'Tah počítače proveden <kbd>mezerník</kbd>'
    : G.engine === 'human' ? 'Tah zahrán <kbd>mezerník</kbd>' : 'Zahrál jsem <kbd>mezerník</kbd>';
  $('reviewBtn').disabled = !(p === 'over' || (G.engine === 'human' && p === 'player'));
  $('hintRow').hidden = G.engine !== 'human';
  showEvalBar(p === 'review' || (G.engine === 'human' && inGame()));
}
function showLive(on) {
  $('review').hidden = true;
  $('setup').hidden = on;
  $('live').hidden = !on;
  placeVideo();
}

function startGame() {
  const c = cfg.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : cfg.color;
  Object.assign(G, {
    chess: new Chess(), player: c, orient: c, engine: cfg.engine, level: cfg.levels[cfg.engine], mode: cfg.mode,
    pending: null, lastMove: null, selected: null, arrows: [],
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
  if (G.engine === 'stockfish') {
    getEngine('stockfish').init().catch(() =>
      setStatus('Stockfish se nepodařilo načíst', 'Při prvním použití je potřeba internet. Zvol vestavěný engine, nebo to zkus znovu.', true));
  }
  tone(520, 0.1); tone(780, 0.14, 'triangle', 0.12, 0.09);
  if (c === 'w') { say('Nová hra. Hraješ bílými.'); toPlayer(); }
  else { say('Nová hra. Hraješ černými.'); engineTurn(); }
}

function toPlayer() {
  setPhase('player');
  const turn = G.chess.turn();
  clockStart(turn);
  const who = G.engine === 'human' ? `Na tahu: ${turn === 'w' ? 'bílý' : 'černý'}` : 'Jsi na tahu';
  if (G.mode === 'physical') {
    setStatus(who, vision.ready()
      ? 'Zahraj tah na šachovnici a zmáčkni mezerník.'
      : 'Kamera není nastavená – nastav ji v záložce Kamera, nebo táhni myší.');
  } else setStatus(who, 'Táhni figurkou myší nebo klikni odkud → kam.');
  liveEval();
}

function playerMove(m, snap) {
  if (G.phase !== 'player') return;
  clearCandidates();
  let mv;
  try { mv = G.chess.move(moveObj(m)); } catch { return; }
  G.lastMove = mv; G.selected = null; G.arrows = [];
  clockStop(true);
  moveSound(mv);
  if (G.mode === 'physical') vision.setReference(snap);
  render(); renderMoves();
  if (checkEnd()) return;
  if (G.engine === 'human') toPlayer(); else engineTurn();
}

async function engineTurn() {
  setPhase('thinking');
  const me = opp(G.player);
  clockStart(me);
  setStatus('Počítač přemýšlí…');
  const id = ++G.reqId, fen = G.chess.fen();
  const maxTime = CK.enabled ? Math.max(80, CK.t[me] / 30 + CK.inc * 0.7) : undefined;
  const t0 = performance.now();
  let move;
  try { move = await getEngine(G.engine).bestMove(fen, G.level, maxTime); }
  catch (e) { if (id === G.reqId) setStatus('Engine selhal', String(e?.message || e), true); return; }
  if (G.mode === 'screen') { const wait = 350 - (performance.now() - t0); if (wait > 0) await sleep(wait); }
  if (id !== G.reqId || G.phase !== 'thinking' || !move) return;
  clockStop(true);
  let mv;
  try { mv = new Chess(fen).move(move); } catch { setStatus('Engine vrátil neplatný tah', '', true); return; }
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
    if (b1 && b1.score > 0 && (!b2 || b1.score - b2.score > thr * 0.75)) playerMove(b1.m, snap);
    else {
      showCandidates('Který tah jsi zahrál?', ranked.slice(0, 4).map(({ m }) =>
        [`${czSan(m.san)} (${m.from}→${m.to})`, () => playerMove(m, snap)]));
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
  if (title === 'Výhra!') { tone(523, 0.15); tone(659, 0.15, 'triangle', 0.15, 0.12); tone(784, 0.3, 'triangle', 0.15, 0.24); }
  else tone(300, 0.3, 'triangle', 0.15);
  say(`${title}. ${sub}.`);
  render();
}
function onFlag(loser) {
  if (!inGame()) return;
  if (G.engine === 'human') { endGame(loser === 'w' ? 'Černý vyhrál' : 'Bílý vyhrál', `${loser === 'w' ? 'Bílému' : 'Černému'} došel čas`); return; }
  endGame(loser === G.player ? 'Prohra' : 'Výhra!', loser === G.player ? 'Došel ti čas' : 'Počítači došel čas');
}

function undo() {
  const g = G.chess;
  if (!(inGame() || G.phase === 'over') || !g.history().length) return;
  G.reqId++;
  G.pending = null; G.selected = null;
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

function showCandidates(title, items) {
  const el = $('candidates');
  el.innerHTML = title ? `<div class="t">${title}</div>` : '';
  for (const [label, fn] of items) {
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = label;
    b.onclick = fn;
    el.appendChild(b);
  }
}
function clearCandidates() { $('candidates').innerHTML = ''; }

function renderMoves() {
  const h = G.chess.history();
  const el = $('moves');
  if (!h.length) { el.innerHTML = '<div class="empty">Zatím žádné tahy</div>'; return; }
  let html = '';
  for (let i = 0; i < h.length; i += 2) {
    const cur = j => (j === h.length - 1 ? ' class="cur"' : '');
    html += `<div class="mrow"><div class="n">${i / 2 + 1}.</div><span${cur(i)}>${czSan(h[i])}</span><span${cur(i + 1)}>${h[i + 1] ? czSan(h[i + 1]) : ''}</span></div>`;
  }
  el.innerHTML = html;
  el.scrollTop = el.scrollHeight;
}

function toSetup() {
  if (RV.active) { RV.active = false; RV.tok++; G.chess = RV.game; }
  if (inGame()) G.reqId++;
  liveTok++;
  G.arrows = [];
  clockStop(false);
  G.pending = null;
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

function updateSetup() {
  document.querySelectorAll('#engineSeg button').forEach(b => b.classList.toggle('on', b.dataset.engine === cfg.engine));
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
  const human = cfg.engine === 'human';
  $('levelBox').hidden = human;
  $('colorLabel').textContent = human ? 'Deska z pohledu' : 'Hraju za';
  $('modeHint').textContent = human ? (cfg.mode === 'physical'
    ? 'Hrajete spolu na skutečné šachovnici. Aplikace jen zapisuje tahy obou hráčů (po každém tahu mezerník), hlídá čas, ukazuje hodnocení pozice a po hře udělá rozbor.'
    : 'Hrajete spolu na obrazovce, tahy myší. Aplikace ukazuje hodnocení pozice a po hře udělá rozbor.')
    + ' Hodnocení počítá Stockfish – napoprvé je potřeba internet.'
    : cfg.mode === 'physical'
    ? 'Hraješ na skutečné šachovnici. Telefon jako kamera sleduje tvoje tahy a aplikace ti hlásí tahy počítače.'
      + (cfg.engine === 'stockfish' ? ' Stockfish se při prvním použití stáhne (~1 MB), pak funguje i offline.' : '')
    : 'Hra myší přímo na obrazovce, bez kamery.'
      + (cfg.engine === 'stockfish' ? ' Stockfish se při prvním použití stáhne (~1 MB), pak funguje i offline.' : '');
  save();
  previewSetup();
}

function buildSetup() {
  document.querySelectorAll('#engineSeg button').forEach(b => b.onclick = () => { cfg.engine = b.dataset.engine; updateSetup(); });
  document.querySelectorAll('#colorSeg button').forEach(b => b.onclick = () => { cfg.color = b.dataset.color; updateSetup(); });
  document.querySelectorAll('#modeSeg button').forEach(b => b.onclick = () => { cfg.mode = b.dataset.mode; updateSetup(); });
  $('level').oninput = e => { cfg.levels[cfg.engine] = +e.target.value; updateSetup(); };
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
function applyTheme() {
  const t = THEMES[cfg.theme] || THEMES.green;
  document.documentElement.style.setProperty('--light', t.light);
  document.documentElement.style.setProperty('--dark', t.dark);
}
function buildLook() {
  $('themeList').innerHTML = Object.entries(THEMES).map(([id, t]) =>
    `<button class="swatch" data-theme="${id}"><div class="mini">
      <i style="background:${t.light}"></i><i style="background:${t.dark}"></i><i style="background:${t.dark}"></i><i style="background:${t.light}"></i>
    </div><small>${t.name}</small></button>`).join('');
  $('pieceList').innerHTML = PIECE_SETS.map(([id, name]) =>
    `<button class="pset" data-set="${id}"><div class="imgs">${id === 'unicode'
      ? '<span style="color:#fff">♞</span><span style="color:#111">♛</span>'
      : `<img src="${pieceUrl('w', 'n', id)}" alt=""><img src="${pieceUrl('b', 'q', id)}" alt="">`}</div><small>${name}</small></button>`).join('');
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
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.panel').forEach(p => { p.hidden = p.dataset.panel !== tab; });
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
async function evalFen(fen) {
  if (evalCache.has(fen)) return evalCache.get(fen);
  const g = new Chess(fen);
  let e;
  if (g.isCheckmate()) e = { cp: g.turn() === 'w' ? -MATE_CP : MATE_CP, mate: null, best: null, label: '#' };
  else if (g.isGameOver()) e = { cp: 0, mate: null, best: null, label: '½' };
  else {
    const r = await getEngine('analysis').analyze(fen);
    const s = g.turn() === 'w' ? 1 : -1;
    e = { cp: s * r.cp, mate: r.mate == null ? null : s * r.mate, best: r.best };
  }
  evalCache.set(fen, e);
  return e;
}

function showEvalBar(on) { $('evalbar').hidden = !on; }
function renderEvalBar(e) {
  if (!e) return;
  const v = evCp(e), atBottom = (v >= 0) === (G.orient === 'w');
  $('evalbar').classList.toggle('flip', G.orient === 'b');
  $('evalfill').style.height = winPct(v) + '%';
  const t = $('evaltext');
  t.textContent = fmtEval(e).replace('+', '');
  t.className = atBottom ? 'bottom' : 'top';
  t.style.color = v >= 0 ? '#403d39' : '#f0f0f0';
}

// Hra dvou hráčů: po každém tahu ohodnotí pozici (a případně ukáže nejlepší tah)
let liveTok = 0;
function liveEval() {
  if (G.engine !== 'human' || G.phase !== 'player') return;
  const id = ++liveTok, fen = G.chess.fen();
  evalFen(fen).then(e => {
    if (id !== liveTok || G.phase !== 'player' || G.chess.fen() !== fen) return;
    renderEvalBar(e);
    G.arrows = cfg.hint && e.best ? [uciArrow(e.best)] : [];
    drawArrow();
  }).catch(() => {
    if (id === liveTok) setStatus('Hodnocení není k dispozici', 'Stockfish se nepodařilo načíst – napoprvé je potřeba internet.', true);
  });
}

const CLS = {
  best: ['★', 'Nejlepší tah'], excellent: ['!', 'Výborný tah'], good: ['✓', 'Dobrý tah'],
  inaccuracy: ['?!', 'Nepřesnost'], mistake: ['?', 'Chyba'], blunder: ['??', 'Hrubá chyba'],
};
const RV = { active: false, fens: [], moves: [], evals: [], idx: 0, tok: 0, game: null, prevPhase: null, lastMove: null };

// Hodnocení tahu podle toho, o kolik klesla šance hráče na výhru (stejně jako lichess)
function classify(i) {
  const a = RV.evals[i - 1], b = RV.evals[i];
  if (!a || !b) return null;
  const m = RV.moves[i - 1];
  const before = winPct(evCp(a)), after = winPct(evCp(b));
  const loss = Math.max(0, m.color === 'w' ? before - after : after - before);
  const uci = m.from + m.to + (m.promotion || '');
  const cls = uci === a.best ? 'best' : loss < 4 ? 'excellent' : loss < 10 ? 'good'
    : loss < 20 ? 'inaccuracy' : loss < 30 ? 'mistake' : 'blunder';
  const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
  return { cls, acc };
}

function startReview() {
  if (RV.active || !G.chess.history().length) return;
  RV.prevPhase = G.phase; RV.game = G.chess; RV.lastMove = G.lastMove;
  G.reqId++; liveTok++;
  clockStop(false);
  G.pending = null; G.selected = null;
  clearCandidates();
  const c = new Chess();
  RV.fens = [c.fen()]; RV.moves = [];
  for (const m of RV.game.history({ verbose: true })) { RV.moves.push(c.move(m.san)); RV.fens.push(c.fen()); }
  RV.evals = RV.fens.map(f => evalCache.get(f) || null);
  RV.active = true;
  setPhase('review');
  $('result').hidden = true;
  showTab('game');
  $('setup').hidden = true; $('live').hidden = true; $('review').hidden = false;
  placeVideo();
  renderReviewStats();
  rvGo(RV.fens.length - 1);
  runReview();
}

async function runReview() {
  const tok = ++RV.tok, n = RV.fens.length;
  for (let i = 0; i < n; i++) {
    if (RV.evals[i]) continue;
    $('rvProgress').textContent = `Analyzuji… ${Math.round(i / n * 100)} %`;
    try { RV.evals[i] = await evalFen(RV.fens[i]); }
    catch { if (tok === RV.tok) $('rvProgress').textContent = 'Stockfish se nepodařilo načíst (napoprvé je potřeba internet).'; return; }
    if (tok !== RV.tok) return;
    renderReviewStats();
    rvGo(RV.idx);
  }
  $('rvProgress').textContent = 'Hotovo';
  renderReviewStats();
  rvGo(RV.idx);
}

function renderReviewStats() {
  const acc = { w: [], b: [] }, cnt = { w: {}, b: {} };
  for (let i = 1; i < RV.fens.length; i++) {
    const r = classify(i);
    if (!r) continue;
    const c = RV.moves[i - 1].color;
    acc[c].push(r.acc);
    cnt[c][r.cls] = (cnt[c][r.cls] || 0) + 1;
  }
  const avg = a => (a.length ? (a.reduce((s, x) => s + x, 0) / a.length).toFixed(1) : '–');
  $('accW').textContent = avg(acc.w);
  $('accB').textContent = avg(acc.b);
  $('rvCounts').innerHTML = Object.entries(CLS).map(([k, [sym, name]]) =>
    `<tr><td>${cnt.w[k] || 0}</td><td><span class="cls ${k}">${sym}</span> ${name}</td><td>${cnt.b[k] || 0}</td></tr>`).join('');
}

function renderGraph() {
  const n = RV.fens.length - 1, W = 400, H = 80;
  const x = i => (n ? (i / n) * W : 0), y = e => H - winPct(evCp(e)) / 100 * H;
  let d = `M0,${H}`, last = 0;
  for (let i = 0; i <= n && RV.evals[i]; i++) { d += ` L${x(i)},${y(RV.evals[i])}`; last = i; }
  d += ` L${x(last)},${H} Z`;
  const col = { inaccuracy: '#e6b422', mistake: '#e58f2a', blunder: '#ca3431' };
  let dots = '';
  for (let i = 1; i <= n; i++) {
    const r = classify(i);
    if (r && col[r.cls]) dots += `<rect x="${x(i) - 2.5}" y="${y(RV.evals[i]) - 2.5}" width="5" height="5" fill="${col[r.cls]}"/>`;
  }
  $('rvGraph').innerHTML = `<path d="${d}" fill="#f0f0f0"/>
    <line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" stroke="#888" stroke-width="1" stroke-dasharray="3 3"/>
    <line x1="${x(RV.idx)}" y1="0" x2="${x(RV.idx)}" y2="${H}" stroke="#81b64c" stroke-width="2"/>${dots}`;
}

function renderReviewMoves() {
  let html = '';
  const cell = j => {
    if (j >= RV.moves.length) return '<span></span>';
    const r = classify(j + 1);
    const badge = r && !['excellent', 'good'].includes(r.cls) ? `<span class="cls ${r.cls}">${CLS[r.cls][0]}</span>` : '';
    return `<span class="mv${RV.idx === j + 1 ? ' cur' : ''}" data-ply="${j + 1}">${czSan(RV.moves[j].san)}${badge}</span>`;
  };
  for (let i = 0; i < RV.moves.length; i += 2) html += `<div class="mrow"><div class="n">${i / 2 + 1}.</div>${cell(i)}${cell(i + 1)}</div>`;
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
  G.arrows = r && r.cls !== 'best' && prev?.best ? [uciArrow(prev.best)] : [];
  render();
  renderEvalBar(e);
  let html = '<b>Výchozí pozice</b>';
  if (k) {
    const m = RV.moves[k - 1];
    html = `<b>${Math.ceil(k / 2)}${m.color === 'w' ? '.' : '…'} ${czSan(m.san)}</b>`;
    if (r) {
      html += ` <span class="cls ${r.cls}">${CLS[r.cls][0]}</span> ${CLS[r.cls][1]}`;
      if (r.cls !== 'best' && prev?.best) {
        try {
          const b = prev.best, mv = { from: b.slice(0, 2), to: b.slice(2, 4) };
          if (b[4]) mv.promotion = b[4];
          html += `<br><span class="muted">Nejlepší bylo ${czSan(new Chess(RV.fens[k - 1]).move(mv).san)}</span>`;
        } catch { /* nic */ }
      }
    } else html += ' <span class="muted">– analyzuji…</span>';
  }
  if (e) html += `<br><span class="muted">Hodnocení: ${fmtEval(e)}</span>`;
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
  if (G.phase === 'player') { G.arrows = []; drawArrow(); liveEval(); }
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
  if (G.engine === 'human') {
    const t = G.chess.turn();
    endGame(t === 'w' ? 'Černý vyhrál' : 'Bílý vyhrál', `${t === 'w' ? 'Bílý' : 'Černý'} se vzdal`);
  } else endGame('Prohra', 'Partie vzdána');
};
$('newBtn').onclick = toSetup;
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
setPhase('setup');
if ('speechSynthesis' in window) speechSynthesis.getVoices();

// Kameru zapneme sami, pokud už k ní bylo dřív povoleno
navigator.permissions?.query({ name: 'camera' }).then(p => {
  if (p.state === 'granted' && cfg.mode === 'physical') startCamera(localStorage.getItem('sachy.camera') || undefined);
}).catch(() => {});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
