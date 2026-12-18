import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm';
import * as vision from './vision.js';
import { ENGINES, getEngine } from './engines.js';
import * as account from './account.js';
import * as online from './online.js';
import * as social from './social.js';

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
  engine: 'builtin', levels: { builtin: 1, stockfish: 3, human: 0, online: 0 }, color: 'w', time: '10+0',
  mode: 'physical', threshold: 20, auto: false, hint: false, rated: true, live: true,
};
const cfg = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem('sachy.settings') || '{}'));
// uložené nastavení ze starší verze nemusí znát úrovně nových soupeřů
cfg.levels = { ...DEFAULTS.levels, ...cfg.levels };
if (!ENGINES[cfg.engine]) cfg.engine = DEFAULTS.engine;
cfg.levels = { ...DEFAULTS.levels, ...cfg.levels };
const save = () => localStorage.setItem('sachy.settings', JSON.stringify(cfg));

// ================================================================ stav hry
const G = {
  chess: new Chess(), player: 'w', orient: 'w', phase: 'setup',
  engine: cfg.engine, level: cfg.levels[cfg.engine], mode: cfg.mode,
  pending: null, lastMove: null, selected: null, reqId: 0, arrows: [], saved: null, oppName: '',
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
  const human = G.engine === 'human', net = G.engine === 'online';
  const lvl = ENGINES[G.engine].levels[G.level] || ENGINES[G.engine].levels[0];
  for (const [pos, color] of [['Bottom', G.orient], ['Top', opp(G.orient)]]) {
    const me = human || color === G.player;
    const rt = net && OL.game ? OL.game[color === 'w' ? 'white_rating' : 'black_rating'] : null;
    $('name' + pos).innerHTML = human ? (color === 'w' ? 'Bílý' : 'Černý')
      : me ? `Ty${rt ? ` <small>${rt}</small>` : ''}` : net ? `${esc(G.oppName || 'Soupeř')} <small>${rt ? rt + ' · ' : ''}online</small>`
      : `${ENGINES[G.engine].title} <small>${lvl.name} · ${lvl.elo}</small>`;
    const av = $('av' + pos);
    av.textContent = me ? '' : net ? '🌐' : '🤖';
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
  if (t && t.dataset.sq !== d.from) { G.noAnim = true; if (!tryMove(d.from, t.dataset.sq)) { G.noAnim = false; G.selected = null; render(); } return; }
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
  b.innerHTML = p === 'execute' ? `Tah ${G.engine === 'online' ? 'soupeře' : 'počítače'} proveden <kbd>mezerník</kbd>`
    : G.engine === 'human' ? 'Tah zahrán <kbd>mezerník</kbd>' : 'Zahrál jsem <kbd>mezerník</kbd>';
  $('reviewBtn').disabled = !(p === 'over' || (G.engine === 'human' && p === 'player'));
  $('hintRow').hidden = !(liveOn() && inGame());
  $('liveRow').hidden = G.engine === 'online' || !inGame();
  $('optLive2').checked = cfg.live !== false;
  $('undo').hidden = G.engine === 'online';
  $('drawBtn').hidden = !(G.engine === 'online' && inGame());
  if (G.engine !== 'online' || !inGame()) $('onlineBar').hidden = true;
  liveAnalysis();
  renderChallengeBar();
}
function showLive(on) {
  $('review').hidden = true;
  $('setup').hidden = on;
  $('live').hidden = !on;
  placeVideo();
}

function startGame() {
  if (cfg.engine === 'online') { onlineCreate(); return; }
  const c = cfg.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : cfg.color;
  Object.assign(G, {
    chess: new Chess(), player: c, orient: c, engine: cfg.engine, level: cfg.levels[cfg.engine], mode: cfg.mode,
    pending: null, lastMove: null, selected: null, arrows: [], saved: null,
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
  } else setStatus(who, matchMedia('(pointer: coarse)').matches ? 'Táhni figurkou prstem, nebo klepni odkud → kam.' : 'Táhni figurkou myší, nebo klikni odkud → kam.');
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
  if (G.engine === 'online') onlineSend(mv);
  if (checkEnd()) return;
  if (G.engine === 'human') toPlayer();
  else if (G.engine === 'online') waitOpponent();
  else engineTurn();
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
  $('resultRematch').hidden = true;
  $('resultRating').hidden = true;
  recordGame(title, sub);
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
  for (let i = 0; i < h.length; i += 2) {
    const cur = j => (j === h.length - 1 ? ' class="cur"' : '');
    html += `<div class="mrow"><div class="n">${i / 2 + 1}.</div><span${cur(i)}>${czSan(h[i])}${badge(i)}</span><span${cur(i + 1)}>${h[i + 1] ? czSan(h[i + 1]) + badge(i + 1) : ''}</span></div>`;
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
  const human = cfg.engine === 'human', net = cfg.engine === 'online';
  $('levelBox').hidden = human || net;
  $('onlineBox').hidden = !net || !$('invite').hidden;
  $('ratedChk').checked = cfg.rated !== false;
  $('play').textContent = net ? 'Vytvořit pozvánku' : 'Hrát';
  $('colorLabel').textContent = human ? 'Deska z pohledu' : 'Hraju za';
  $('modeHint').textContent = net ? 'Hraješ s kamarádem přes internet: vytvoř pozvánku a pošli mu odkaz, nebo zadej jeho kód. '
    + (cfg.mode === 'physical' ? 'Svoje tahy hraješ na skutečné šachovnici (kamera + mezerník), tahy soupeře ti aplikace ohlásí a ukáže šipkou.'
      : 'Tahy myší na obrazovce.') + ' Oba musíte mít účet.'
    : human ? (cfg.mode === 'physical'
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
  $('ratedChk').onchange = e => { cfg.rated = e.target.checked; save(); };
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
const evalPending = new Map();
function evalFen(fen) {
  if (evalCache.has(fen)) return Promise.resolve(evalCache.get(fen));
  if (!evalPending.has(fen)) evalPending.set(fen, evalFenRun(fen).finally(() => evalPending.delete(fen)));
  return evalPending.get(fen);
}
async function evalFenRun(fen) {
  const g = new Chess(fen);
  let e;
  if (g.isCheckmate()) e = { cp: g.turn() === 'w' ? -MATE_CP : MATE_CP, mate: null, best: null, label: '#' };
  else if (g.isGameOver()) e = { cp: 0, mate: null, best: null, label: '½' };
  else {
    const r = await getEngine('analysis').analyze(fen);
    const s = g.turn() === 'w' ? 1 : -1;
    const flip = x => (x ? { cp: s * x.cp, mate: x.mate == null ? null : s * x.mate } : null);
    e = { ...flip(r), best: r.best, second: flip(r.second), line: r.line || [] };
  }
  evalCache.set(fen, e);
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
  t.style.color = v >= 0 ? '#403d39' : '#f0f0f0';
}

// ---------------------------------------------------------------- živá analýza během hry
// Po každém tahu ohodnotí pozici, řekne jak dobrý byl tah a ukáže nejlepší pokračování.
// V online partiích je vypnutá (byla by to nápověda proti živému soupeři).
const LA = { tok: 0, fens: [], moves: [], evals: [] };
const liveOn = () => cfg.live !== false && G.engine !== 'online';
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
  if (!on) { G.mark = null; return; }
  const c = new Chess(), fens = [c.fen()], moves = [];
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
function renderLive() {
  const n = LA.fens.length - 1, e = LA.evals[n];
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
      const better = prev.best && played !== prev.best && !['best', 'brilliant', 'great'].includes(r.cls) ? uciToSan(LA.fens[n - 1], prev.best) : null;
      html += `<div class="live-move cls-${r.cls}"><span class="cls ${r.cls}">${CLS[r.cls][0]}</span><div><b>${who}: ${czSan(m.san)}</b> – ${CLS[r.cls][1].toLowerCase()}`
        + (CLS_INFO[r.cls] ? `<br><span class="muted">${CLS_INFO[r.cls]}${r.cls === 'tricky' ? '.' : ''}</span>` : '')
        + (better ? `<br><span class="muted">Lepší bylo <b>${czSan(better.san)}</b></span>` : '') + '</div></div>';
    } else html += `<div class="live-move"><span class="spinner sm"></span><div><b>${who}: ${czSan(m.san)}</b> – hodnotím…</div></div>`;
  }
  if (e?.line?.length) html += `<div class="live-line"><span class="muted">Nejlepší pokračování</span><div>${sanLine(LA.fens[n], e.line)}</div></div>`;
  $('liveBody').innerHTML = html;
  placeMark();
  drawMoveList();
  if (G.phase === 'player' && liveOn()) { G.arrows = cfg.hint && e?.best ? [uciArrow(e.best)] : []; drawArrow(); }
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
  best: ['★', 'Nejlepší tah'], excellent: ['+', 'Výborný tah'], good: ['✓', 'Dobrý tah'],
  inaccuracy: ['?!', 'Nepřesnost'], mistake: ['?', 'Chyba'], blunder: ['??', 'Hrubá chyba'],
};
const CLS_INFO = {
  brilliant: 'Oběť figurky, která vychází – nejlepší tah v pozici.',
  great: 'Jediný dobrý tah v pozici, ostatní tahy výrazně zhoršují stav.',
  tricky: 'Nastražená past: soupeř má jen jednu dobrou odpověď',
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
  const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
  return { cls, acc };
}

function startReview() {
  if (RV.active || !G.chess.history().length) return;
  RV.prevPhase = G.phase; RV.game = G.chess; RV.lastMove = G.lastMove;
  RV.saved = G.phase === 'over' && G.saved ? G.saved.catch(() => null) : Promise.resolve(null);
  G.reqId++; LA.tok++;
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
  // přesnost uložíme k partii v historii
  const id = await RV.saved;
  if (id && tok === RV.tok && RV.acc.w != null) {
    account.updateGame(id, { accuracy_w: RV.acc.w, accuracy_b: RV.acc.b }).then(() => { HIST.stale = true; }).catch(() => {});
  }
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
  RV.acc = { w: acc.w.length ? +avg(acc.w) : null, b: acc.b.length ? +avg(acc.b) : null };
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
  const played = k ? RV.moves[k - 1].from + RV.moves[k - 1].to + (RV.moves[k - 1].promotion || '') : '';
  const notBest = r && prev?.best && played !== prev.best;
  G.arrows = notBest ? [uciArrow(prev.best)] : [];
  G.mark = r ? { fen: RV.fens[k], sq: RV.moves[k - 1].to, cls: r.cls } : null;
  G.noAnim = true;
  render();
  renderEvalBar(e);
  let html = '<b>Výchozí pozice</b>';
  if (k) {
    const m = RV.moves[k - 1];
    html = `<b>${Math.ceil(k / 2)}${m.color === 'w' ? '.' : '…'} ${czSan(m.san)}</b>`;
    if (r) {
      html += ` <span class="cls ${r.cls}">${CLS[r.cls][0]}</span> ${CLS[r.cls][1]}`;
      if (CLS_INFO[r.cls]) {
        let info = CLS_INFO[r.cls];
        if (r.cls === 'tricky' && e?.best) {
          try {
            const mv = { from: e.best.slice(0, 2), to: e.best.slice(2, 4) };
            if (e.best[4]) mv.promotion = e.best[4];
            info += `: ${czSan(new Chess(RV.fens[k]).move(mv).san)}`;
          } catch { /* nic */ }
        }
        html += `<br><span class="muted">${info}${r.cls === 'tricky' ? '.' : ''}</span>`;
      }
      if (notBest) {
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
  if (!u || g.history().length < 2) return;
  const human = G.engine === 'human';
  const whiteWon = title === 'Bílý vyhrál' || (title === 'Výhra!' && G.player === 'w') || (title === 'Prohra' && G.player === 'b');
  const result = title === 'Remíza' ? '1/2-1/2' : whiteWon ? '1-0' : '0-1';
  const lvl = ENGINES[G.engine].levels[G.level] || ENGINES[G.engine].levels[0];
  const net = G.engine === 'online';
  const bot = net ? (G.oppName || 'Soupeř').replace(/["\\\[\]]/g, '') : `${ENGINES[G.engine].title} – ${lvl.name}`;
  const me = (account.displayName(u) || 'Hráč').replace(/["\\\[\]]/g, '');
  const pg = new Chess();
  for (const m of g.history()) pg.move(m);
  pg.setHeader('Event', human ? 'Partie dvou hráčů' : net ? 'Online partie' : 'Partie proti počítači');
  pg.setHeader('Date', new Date().toISOString().slice(0, 10).replace(/-/g, '.'));
  pg.setHeader('White', human ? 'Bílý' : G.player === 'w' ? me : bot);
  pg.setHeader('Black', human ? 'Černý' : G.player === 'b' ? me : bot);
  pg.setHeader('Result', result);
  const row = {
    opponent: G.engine, level: human || net ? null : G.level, color: human ? null : G.player, result,
    opponent_name: net ? (G.oppName || '').slice(0, 40) : null,
    player_result: human ? null : title === 'Výhra!' ? 'win' : title === 'Prohra' ? 'loss' : 'draw',
    reason: sub.slice(0, 100), mode: G.mode, time_control: net ? OL.game?.time_control || cfg.time : cfg.time, moves: Math.ceil(g.history().length / 2),
    pgn: pg.pgn(),
  };
  // jména a rating do historie (u počítače jeho Elo, u mě rating z online profilu)
  const meName = (PL.me?.username || me).slice(0, 40), botElo = parseInt(String(lvl.elo || '').replace(/\D/g, ''), 10) || null;
  if (human) Object.assign(row, { white_name: 'Bílý', black_name: 'Černý' });
  else if (net) Object.assign(row, { white_name: (OL.game?.white_name || '').slice(0, 40), black_name: (OL.game?.black_name || '').slice(0, 40),
    white_rating: OL.game?.white_rating ?? null, black_rating: OL.game?.black_rating ?? null });
  else Object.assign(row, G.player === 'w'
    ? { white_name: meName, black_name: bot.slice(0, 40), white_rating: PL.me?.rating ?? null, black_rating: botElo }
    : { white_name: bot.slice(0, 40), black_name: meName, white_rating: botElo, black_rating: PL.me?.rating ?? null });
  $('resultSaved').textContent = 'Ukládám do historie…';
  G.saved = account.saveGame(row);
  G.saved.then(() => { $('resultSaved').textContent = '✓ Uloženo do historie'; HIST.stale = true; if (activeTab() === 'account') loadHistory(); })
    .catch(e => { $('resultSaved').textContent = 'Partii se nepodařilo uložit: ' + account.errorText(e); });
}

function oppLabel(r) {
  if (r.opponent === 'human') return 'Dva hráči';
  if (r.opponent === 'online') return `Online – ${r.opponent_name || 'soupeř'}`;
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
  const accs = vs.map(r => (r.color === 'w' ? r.accuracy_w : r.accuracy_b)).filter(a => a != null);
  const avgAcc = accs.length ? (accs.reduce((a, b) => a + b, 0) / accs.length).toFixed(1) : '–';
  const by = new Map();
  for (const r of vs) {
    const k = oppLabel(r);
    const o = by.get(k) || { win: 0, draw: 0, loss: 0, key: r.opponent === 'online' ? 1000 : (r.opponent === 'stockfish' ? 100 : 0) + r.level };
    o[r.player_result]++; by.set(k, o);
  }
  const rows = [...by.entries()].sort((a, b) => a[1].key - b[1].key).map(([k, o]) =>
    `<tr><td>${esc(k)}</td><td><b style="color:var(--green)">${o.win}</b> / ${o.draw} / <b style="color:#f08a7e">${o.loss}</b></td></tr>`).join('');
  const humanN = HIST.games.length - n;
  $('stats').innerHTML = !HIST.games.length ? '<p class="muted small">Zatím žádné uložené partie. Dohraj partii a objeví se tady.</p>' : `
    <div class="stat-grid">
      <div class="stat"><b>${n}</b><span>${n >= 1 && n <= 4 ? 'partie' : 'partií'} (počítač + online)</span></div>
      <div class="stat"><b>${pct(cnt.win)} %</b><span>úspěšnost</span></div>
      <div class="stat"><b>${avgAcc}</b><span>průměrná přesnost</span></div>
    </div>
    <div class="wdl"><i class="w" style="width:${pct(cnt.win)}%"></i><i class="d" style="width:${pct(cnt.draw)}%"></i><i class="l" style="width:${pct(cnt.loss)}%"></i></div>
    <div class="small muted">Výhry ${cnt.win} · Remízy ${cnt.draw} · Prohry ${cnt.loss} · nejdelší série výher ${best}${humanN ? ` · partií dvou hráčů ${humanN}` : ''}</div>
    ${rows ? `<table class="opp-table"><tr><td class="muted">Soupeř</td><td class="muted">V / R / P</td></tr>${rows}</table>` : ''}`;
}

const HF = { filter: 'all' };
const tcLabel = t => (!t || t === 'none' ? '∞' : t.endsWith('+0') ? `${t.split('+')[0]} min` : t.replace('+', ' + '));
function histNames(r) {
  if (r.white_name || r.black_name) return { w: r.white_name || 'Bílý', b: r.black_name || 'Černý', wr: r.white_rating, br: r.black_rating };
  if (r.opponent === 'human') return { w: 'Bílý', b: 'Černý' };
  const me = PL.me?.username || account.displayName(account.currentUser()) || 'Ty';
  const op = r.opponent === 'online' ? (r.opponent_name || 'Soupeř') : oppLabel(r);
  return r.color === 'w' ? { w: me, b: op } : { w: op, b: me };
}
function renderHistory() {
  const date = new Intl.DateTimeFormat('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' });
  const f = HF.filter;
  const list = HIST.games.filter(r => f === 'all' || (f === 'online' ? r.opponent === 'online' : f === 'bot' ? ['builtin', 'stockfish'].includes(r.opponent) : r.favorite));
  if (!list.length) { $('history').innerHTML = HIST.games.length ? '<p class="muted small">Žádné partie v tomhle výběru.</p>' : ''; return; }
  $('history').innerHTML = `<div class="hrow hhead"><span></span><span>Hráči</span><span>Výsl.</span><span>Přesnost</span><span>Tahy</span><span></span></div>` + list.map(r => {
    const human = r.opponent === 'human', n = histNames(r);
    const icon = r.opponent === 'online' ? `<span class="tc">⏱</span><small>${esc(tcLabel(r.time_control))}</small>`
      : human ? '<span class="tc">👥</span><small>2 hráči</small>' : '<span class="tc">🤖</span><small>počítač</small>';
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
      <div class="act"><button class="fav ${r.favorite ? 'on' : ''}" data-fav="${esc(r.id)}" title="Oblíbená">${r.favorite ? '♥' : '♡'}</button><button class="del" data-del="${esc(r.id)}" title="Smazat partii">✕</button></div>
    </div>`;
  }).join('');
}

async function loadHistory() {
  if (!account.currentUser() || HIST.loading) return;
  HIST.loading = true;
  if (!HIST.games.length) $('stats').innerHTML = '<p class="muted small">Načítám partie…</p>';
  try { HIST.games = await account.listGames(); HIST.stale = false; renderStats(); renderHistory(); }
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
    chess: c, engine: r.opponent, level: r.level ?? 0, player: r.color || 'w', orient: r.color || 'w',
    pending: null, selected: null, arrows: [], lastMove: hist[hist.length - 1] || null,
    saved: Promise.resolve(r.id && r.accuracy_w == null ? r.id : null), oppName: r.opponent_name || '',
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
  if (!account.configured()) { $('authForm').hidden = true; $('accIn').hidden = true; return; }
  if (event === 'PASSWORD_RECOVERY') { $('authForm').hidden = false; $('accIn').hidden = true; setAuthMode('newpass'); showTab('account'); return; }
  $('authForm').hidden = !!user;
  $('accIn').hidden = !user;
  $('tabAccount').textContent = user ? account.displayName(user) : 'Účet';
  if (user) {
    if (event === undefined || event === 'SIGNED_IN') checkInviteLink();
    $('accName').textContent = account.displayName(user);
    $('accEmail').textContent = user.email;
    if (event === 'SIGNED_IN' || event === undefined) { HIST.stale = true; if (activeTab() === 'account') loadHistory(); }
    if (!PL.me || PL.me.id !== user.id) socialStart(user);
  } else {
    socialStop();
    if (event === undefined) checkInviteLink();
    HIST.games = []; HIST.stale = true;
    $('stats').innerHTML = ''; $('history').innerHTML = '';
    if (authMode === 'newpass') setAuthMode('in');
  }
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
  document.querySelector('[data-tab=account]').addEventListener('click', () => { if (HIST.stale) loadHistory(); });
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
  onlineMsg('Pro online hru se nejdřív přihlas (záložka Účet). Soupeř musí mít účet taky.');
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
    ? `${friendName} uvidí výzvu v aplikaci (záložka Hráči). Partie začne, jakmile ji přijme.${g.rated ? ' Hodnocená partie.' : ' Přátelská partie – bez ratingu.'}`
    : `Pošli kamarádovi odkaz nebo kód. Hra začne, jakmile se připojí (musí mít účet).${g.rated ? ' Hodnocená partie.' : ' Přátelská partie – bez ratingu.'}`;
  $('inviteWait').textContent = friendName ? `Čekám, až ${friendName} přijme výzvu…` : 'Čekám na soupeře…';
  $('inviteCode').textContent = g.code;
  $('inviteLink').value = inviteUrl(g.code);
  $('invite').hidden = false; $('play').hidden = true; $('onlineBox').hidden = true;
  $('shareLink').hidden = !navigator.share;
  watchGame(g.id);
}
function hideInvite() {
  $('invite').hidden = true; $('play').hidden = false;
  $('onlineBox').hidden = cfg.engine !== 'online';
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
  if (location.search.includes('hra=')) history.replaceState(null, '', location.pathname);
  const c = new Chess();
  for (const u of g.moves) c.move(uciObj(u));
  OL.game = g; OL.applied = g.moves.length; OL.ratedShown = null;
  Object.assign(G, {
    chess: c, player: me, orient: me, engine: 'online', level: 0, mode: cfg.mode,
    pending: null, lastMove: c.history({ verbose: true }).at(-1) || null, selected: null, arrows: [], saved: null,
    oppName: (me === 'w' ? g.black_name : g.white_name) || 'Soupeř',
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
  if (row.status === 'aborted') {
    if (!$('invite').hidden) { hideInvite(); onlineMsg(row.reason === 'Výzva odmítnuta' ? 'Soupeř výzvu odmítl.' : 'Pozvánka byla zrušena.', ''); }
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
  el.innerHTML = `Rating <b>${before + d}</b> <em class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' + d : '−' + -d}</em>`;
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
$('cancelInvite').onclick = async () => {
  if (OL.game) { try { await online.action(OL.game.id, 'cancel'); } catch { /* nic */ } }
  stopWatch(); OL.game = null; hideInvite();
};

// Pozvánka z odkazu (?hra=KÓD)
function checkInviteLink() {
  const code = new URLSearchParams(location.search).get('hra');
  if (!code) return;
  cfg.engine = 'online'; updateSetup();
  $('joinCode').value = code.toUpperCase();
  showTab('game');
  if (account.currentUser()) onlineMsg(`Pozvánka do online hry (kód ${code.toUpperCase()}). Klikni na „Připojit se“.`, 'ok');
  else onlineMsg('Máš pozvánku do online hry. Nejdřív se přihlas nebo zaregistruj v záložce Účet, pak klikni na „Připojit se“.', 'ok');
}

// ================================================================ hráči: profil, přátelé, žebříček, výzvy
const PL = { me: null, fr: null, ladder: null, chal: [], stop: null, tab: 'friends', ld: 'all', seen: new Set() };
const plMsg = (id, t, kind = 'err') => { const m = $(id); m.textContent = t; m.className = 'small ' + kind; };
const initial = n => esc((n || '?')[0].toUpperCase());

function socialStart(user) {
  socialStop();
  PL.me = { id: user.id };
  $('plOff').hidden = true; $('plIn').hidden = false;
  loadProfile(account.displayName(user));
  refreshSocial();
  PL.stop = social.watchChallenges(user.id, refreshSocial);
}
function socialStop() {
  if (PL.stop) PL.stop();
  Object.assign(PL, { me: null, fr: null, ladder: null, chal: [], stop: null, seen: new Set() });
  $('plOff').hidden = false; $('plIn').hidden = true;
  renderChallengeBar(); renderBadge();
}
async function loadProfile(name) {
  if (!PL.me) return;
  try {
    const p = await social.ensureProfile(name || account.displayName(account.currentUser()));
    if (PL.me?.id !== p.id) return;
    PL.me = p; renderProfile();
    if (PL.tab === 'ladder') loadLadder();
  } catch (e) { plMsg('plMsg', social.errorText(e)); }
}
function renderProfile() {
  const p = PL.me;
  if (!p?.username) return;
  $('plName').textContent = p.username;
  $('plRating').textContent = p.rating;
  $('plSub').textContent = p.games
    ? `${plural(p.games, 'hodnocená partie', 'hodnocené partie', 'hodnocených partií')} · V ${p.wins} / R ${p.draws} / P ${p.losses} · nejvyšší ${p.peak_rating}`
    : 'Zatím žádná hodnocená partie';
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
    PL.chal = chal; PL.fr = fr;
    renderChallenges(); renderFriends(); renderChallengeBar(); renderBadge();
  } catch { /* zkusí to příště */ }
}
function renderBadge() {
  const n = PL.chal.length + (PL.fr?.incoming.length || 0);
  $('playersBadge').hidden = !n; $('playersBadge').textContent = n;
}
function chalText(c) {
  const name = c.white === c.creator ? c.white_name : c.black_name, rt = c.white === c.creator ? c.white_rating : c.black_rating;
  const col = c.white === c.creator ? 'černými' : 'bílými';
  return `<b>${esc(name)}</b>${rt ? ` (${rt})` : ''} tě vyzývá · ${esc(tcLabel(c.time_control))} · hraješ ${col} · ${c.rated ? 'hodnocená' : 'přátelská'}`;
}
const chalButtons = c => `<button class="btn green" data-chal="${esc(c.code)}">Přijmout</button><button class="btn subtle" data-decl="${esc(c.id)}">Odmítnout</button>`;
function renderChallenges() {
  $('challengeList').innerHTML = PL.chal.length ? '<h3>Výzvy</h3>' + PL.chal.map(c => `<div class="chal">⚔ <span>${chalText(c)}</span><div>${chalButtons(c)}</div></div>`).join('') : '';
}
function renderChallengeBar() {
  const c = PL.chal[0], bar = $('challengeBar');
  bar.hidden = !c || inGame() || !$('invite').hidden;
  if (!bar.hidden) bar.innerHTML = `⚔ <span>${chalText(c)}</span>${chalButtons(c)}`;
}
async function acceptChallenge(code) {
  if (inGame()) { alert('Nejdřív dohraj nebo vzdej rozehranou partii.'); return; }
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
  return `<div class="prow"><div class="pav">${initial(p.username)}</div><div class="pn"><b>${esc(p.username)}</b><small>${p.rating} · ${plural(p.games, 'partie', 'partie', 'partií')}</small></div>${buttons}</div>`;
}
function renderFriends() {
  const fr = PL.fr;
  if (!fr) { $('friendList').innerHTML = '<p class="muted small">Načítám…</p>'; return; }
  let html = '';
  if (fr.incoming.length) html += '<h3>Žádosti o přátelství</h3>' + fr.incoming.map(p => friendRow(p,
    `<button class="btn green" data-facc="${esc(p.id)}">Přijmout</button><button class="btn subtle" data-fdec="${esc(p.id)}">✕</button>`)).join('');
  html += `<h3>Přátelé (${fr.friends.length})</h3>`;
  html += fr.friends.length ? fr.friends.map(p => friendRow(p,
    `<button class="btn green" data-vs="${esc(p.id)}" data-name="${esc(p.username)}">Vyzvat</button><button class="btn subtle" data-frem="${esc(p.id)}" data-name="${esc(p.username)}" title="Odebrat z přátel">✕</button>`)).join('')
    : '<p class="muted small">Zatím nikoho. Přidej kamaráda podle jeho přezdívky (najde ji v záložce Hráči nahoře).</p>';
  if (fr.outgoing.length) html += '<h3>Čeká na potvrzení</h3>' + fr.outgoing.map(p => friendRow(p,
    `<button class="btn subtle" data-frem="${esc(p.id)}" data-name="${esc(p.username)}" title="Zrušit žádost">✕</button>`)).join('');
  $('friendList').innerHTML = html;
}
async function loadLadder() {
  try {
    PL.ladder = await social.leaderboard();
    if (PL.ld === 'friends' && PL.fr) {
      const ids = [PL.me.id, ...PL.fr.friends.map(p => p.id)];
      PL.ladder = (await social.profilesById(ids)).sort((a, b) => b.rating - a.rating);
    }
    renderLadder();
  } catch (e) { $('ladder').innerHTML = `<p class="small err">${esc(social.errorText(e))}</p>`; }
}
function renderLadder() {
  const rows = PL.ladder || [];
  $('ladder').innerHTML = rows.length ? rows.map((p, i) => `<div class="prow ${p.id === PL.me?.id ? 'me' : ''}">
      <div class="rank ${i < 3 ? 'top' + (i + 1) : ''}">${i + 1}</div><div class="pav">${initial(p.username)}</div>
      <div class="pn"><b>${esc(p.username)}</b><small>V ${p.wins} / R ${p.draws} / P ${p.losses}</small></div><div class="prt">${p.rating}</div></div>`).join('')
    : '<p class="muted small">Zatím nikdo nemá dohranou hodnocenou partii. Buď první!</p>';
}
function setPlTab(t) {
  PL.tab = t;
  document.querySelectorAll('#plSeg button').forEach(b => b.classList.toggle('on', b.dataset.pl === t));
  $('plFriends').hidden = t !== 'friends'; $('plLadder').hidden = t !== 'ladder';
  if (t === 'ladder') loadLadder();
}
function buildPlayers() {
  document.querySelectorAll('#plSeg button').forEach(b => b.onclick = () => setPlTab(b.dataset.pl));
  document.querySelectorAll('#ladderSeg button').forEach(b => b.onclick = () => {
    PL.ld = b.dataset.ld;
    document.querySelectorAll('#ladderSeg button').forEach(x => x.classList.toggle('on', x === b));
    loadLadder();
  });
  document.querySelector('[data-tab=players]').addEventListener('click', () => { refreshSocial(); loadProfile(); });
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
  $('friendList').onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.dataset.facc) await social.friendRespond(b.dataset.facc, true);
      else if (b.dataset.fdec) await social.friendRespond(b.dataset.fdec, false);
      else if (b.dataset.frem) { if (!confirm(`Odebrat ${b.dataset.name}?`)) return; await social.friendRemove(b.dataset.frem); }
      else if (b.dataset.vs) {
        if (inGame()) { plMsg('friendMsg', 'Nejdřív dohraj rozehranou partii.'); return; }
        if (!$('invite').hidden) { plMsg('friendMsg', 'Už máš otevřenou pozvánku – nejdřív ji zruš.'); return; }
        if (RV.active) closeReview();
        cfg.engine = 'online'; updateSetup(); showTab('game');
        await onlineCreate({ id: b.dataset.vs, username: b.dataset.name });
        return;
      }
      refreshSocial();
    } catch (err) { plMsg('friendMsg', social.errorText(err)); }
  };
  const onChal = e => {
    const a = e.target.closest('[data-chal]'), d = e.target.closest('[data-decl]');
    if (a) acceptChallenge(a.dataset.chal);
    if (d) declineChallenge(d.dataset.decl);
  };
  $('challengeList').onclick = onChal;
  $('challengeBar').onclick = onChal;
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
buildPlayers();
buildAccount();
setPhase('setup');
if ('speechSynthesis' in window) speechSynthesis.getVoices();

// Kameru zapneme sami, pokud už k ní bylo dřív povoleno
navigator.permissions?.query({ name: 'camera' }).then(p => {
  if (p.state === 'granted' && cfg.mode === 'physical') startCamera(localStorage.getItem('sachy.camera') || undefined);
}).catch(() => {});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
