// tri-ui.js – stránka „Šachy pro 3 hráče“: šestiúhelníková deska, boti, hra u jedné desky a online.
import * as T from './tri.js';
import * as online from './online.js';

const BOT_LEVELS = [
  ['Začátečník', 'Často přehlédne braní'],
  ['Hráč', 'Vidí tah dopředu'],
  ['Pokročilý', 'Počítá kombinace'],
  ['Mistr', 'Nejsilnější, přemýšlí déle'],
];
const LETTER = { n: 'J', b: 'S', r: 'V', q: 'D', k: 'K', p: '' };
const SEAT_IMG = ['w', 'w', 'b'];          // červený = bílá figura přebarvená filtrem
const REASON = { mat: 'mat', pat: 'pat – neměl kam táhnout', vzdal: 'vzdal se', čas: 'došel čas', 'král sebrán': 'přišel o krále' };

let X;   // pomocníci z app.js
const C3 = Object.assign({ mode: 'bot', seat: 0, bots: [1, 1], names: ['', '', ''], time: '10+0', rotate: false, rated: true },
  JSON.parse(localStorage.getItem('sachy.tri') || '{}'));
const save3 = () => localStorage.setItem('sachy.tri', JSON.stringify(C3));
const S = {
  phase: 'setup', mode: 'bot', st: null, seats: [], me: 0, orient: 0, sel: null, targets: [], last: null, log: [],
  tc: 'none', clocks: null, inc: 0, run: null, runAt: 0, paused: false, botReq: 0, botBusy: false, outShown: false,
  game: null, stop: null, skew: 0, sending: false, claimed: -1,
};
const $ = id => document.getElementById(id);
const seatName = o => S.seats[o]?.name || T.NAMES[o];

// ---------------------------------------------------------------- geometrie desky na obrazovce
// Desku zrcadlíme (aby měl každý hráč sloupec a vlevo) a otočíme tak, aby hráč S.orient seděl dole:
// po zrcadlení leží zadní hrana hráče s ve směru 270° − 120°·s.
let rotA = 0;
const setRot = () => { rotA = ((-180 + 120 * S.orient) * Math.PI) / 180; };
// souřadnice ×100: Chrome neumí ostře vykreslit obrázky figur v desce s jednotkami kolem ±1
const K = 100;
const rot = p => [K * (-p[0] * Math.cos(rotA) - p[1] * Math.sin(rotA)), K * (-p[0] * Math.sin(rotA) + p[1] * Math.cos(rotA))];
const f4 = v => v.toFixed(2);
// velikost figury podle nejmenší vzdálenosti středu pole od jeho hran
const SIZE = T.CELLS.map(c => {
  let d = Infinity;
  for (let i = 0; i < 4; i++) {
    const a = c.pts[i], b = c.pts[(i + 1) % 4], ex = b[0] - a[0], ey = b[1] - a[1];
    d = Math.min(d, Math.abs(ex * (c.c[1] - a[1]) - ey * (c.c[0] - a[0])) / Math.hypot(ex, ey));
  }
  return d * 2.05 * K;
});

function buildBoard() {
  const th = X.THEMES[X.cfg.theme] || X.THEMES.green;
  setRot();
  let cells = '', coords = '';
  T.CELLS.forEach((c, i) => {
    cells += `<polygon data-c="${i}" points="${c.pts.map(rot).map(p => p.map(f4).join(',')).join(' ')}" fill="${T.COLOR[i] ? th.light : th.dark}"/>`;
    const out = (a, b, txt) => {
      const m = rot([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), l = Math.hypot(m[0], m[1]), k = (l + 0.055 * K) / l;
      coords += `<text x="${f4(m[0] * k)}" y="${f4(m[1] * k)}" class="s${c.seg}">${txt}</text>`;
    };
    if (c.r === 0) out(c.pts[0], c.pts[1], T.FILES[c.f]);
    if (c.f === 0) out(c.pts[0], c.pts[3], c.r + 1);
    if (c.f === 7) out(c.pts[1], c.pts[2], c.r + 1);
  });
  $('triBoard').innerHTML = `<polygon class="rim" points="${[0, 1, 2, 3, 4, 5].map(i => rot([Math.cos(((240 + 60 * i) * Math.PI) / 180) * 1.035, Math.sin(((240 + 60 * i) * Math.PI) / 180) * 1.035]).map(f4).join(',')).join(' ')}"/>
    <g class="tb-cells">${cells}</g><g class="tb-marks"></g><g class="tb-coords" font-size="5.2"${X.cfg.coords ? '' : ' style="display:none"'}>${coords}</g><g class="tb-pieces"></g><g class="tb-dots"></g>`;
}
const poly = (i, cls) => `<polygon class="${cls}" points="${T.CELLS[i].pts.map(rot).map(p => p.map(f4).join(',')).join(' ')}"/>`;

function renderBoard() {
  const st = S.st, svg = $('triBoard');
  if (!st || !svg.querySelector('.tb-cells')) return;
  let marks = '';
  if (S.last) S.last.forEach(i => { marks += poly(i, 'last'); });
  if (S.sel != null) marks += poly(S.sel, 'sel');
  for (let o = 0; o < 3; o++) {
    if (!st.alive[o] || st.over) continue;
    const k = T.kingOf(st.board, o);
    if (k >= 0 && T.inCheck(st, o)) marks += poly(k, 'check');
  }
  svg.querySelector('.tb-marks').innerHTML = marks;
  let pcs = '';
  st.board.forEach((p, i) => {
    if (!p || (S.drag?.moved && i === S.drag.from)) return;
    pcs += pieceSvg(p, i, rot(T.CELLS[i].c));
  });
  svg.querySelector('.tb-pieces').innerHTML = pcs;
  let dots = '';
  if (X.cfg.dots !== false) S.targets.forEach(m => {
    const c = rot(T.CELLS[m.to].c), r = SIZE[m.to];
    dots += st.board[m.to] ? `<circle class="ring" cx="${f4(c[0])}" cy="${f4(c[1])}" r="${f4(r * 0.46)}" stroke-width="${f4(r * 0.09)}"/>`
      : `<circle class="dot" cx="${f4(c[0])}" cy="${f4(c[1])}" r="${f4(r * 0.15)}"/>`;
  });
  svg.querySelector('.tb-dots').innerHTML = dots;
}
const pieceSvg = (p, i, c, size = SIZE[i], cls = '') =>
  `<image href="${X.pieceUrl(SEAT_IMG[p.o], p.t)}" data-c="${i}" class="pc ${cls}" x="${f4(c[0] - size / 2)}" y="${f4(c[1] - size / 2)}" width="${f4(size)}" height="${f4(size)}"${p.o === 1 ? ' filter="url(#triRed)"' : ''}/>`;

// ---------------------------------------------------------------- hráči, stav, tahy
const kingImg = (o, cls = '') => `<svg class="tri-k ${cls}" viewBox="0 0 100 100" aria-hidden="true"><image href="${X.pieceUrl(SEAT_IMG[o], 'k')}" width="100" height="100"${o === 1 ? ' filter="url(#triRed)"' : ''}/></svg>`;
function seatSub(o) {
  const st = S.st, s = S.seats[o] || {};
  const out = st?.out.find(x => x.o === o);
  if (st?.over) {
    const pl = T.standings(st).find(x => x.o === o)?.place;
    const d = S.game?.deltas?.[o];
    return `${pl}. místo${d != null ? ` · <em class="${d >= 0 ? 'up' : 'down'}">${X.signedDelta(d)}</em>` : ''}`;
  }
  if (out) return `Vypadl – ${REASON[out.reason] || out.reason}`;
  if (s.kind === 'bot') return 'Bot · ' + BOT_LEVELS[s.level][0];
  if (s.rating) return 'Rating ' + s.rating;
  return s.kind === 'me' ? (s.name === T.NAMES[o] ? 'Ty' : T.NAMES[o]) : T.NAMES[o];
}
function clockOf(o) {
  if (!S.clocks) return null;
  let t = S.clocks[o];
  if (S.mode === 'online' && S.game?.status === 'active' && S.st && !S.st.over && S.st.turn === o && S.game.last_move_at)
    t -= Date.now() - S.skew - Date.parse(S.game.last_move_at);
  else if (S.run === o && !S.paused) t -= performance.now() - S.runAt;
  return Math.max(0, t);
}
function renderPlayers() {
  const st = S.st;
  $('triPlayers').innerHTML = [0, 1, 2].map(o => {
    const t = clockOf(o), alive = !st || st.alive[o];
    const on = st && !st.over && alive && st.turn === o;
    return `<div class="tri-pl s${o} ${on ? 'on' : ''} ${alive ? '' : 'out'} ${S.seats[o]?.kind === 'me' ? 'mine' : ''}">
      ${kingImg(o)}<div class="tri-pn"><b>${X.esc(seatName(o))}</b><small>${seatSub(o)}</small></div>
      ${t != null ? `<div class="clock ${on ? 'on' : ''} ${t < 20000 ? 'low' : ''}">${X.fmt(t)}</div>` : ''}</div>`;
  }).join('');
}
function renderStatus() {
  const st = S.st;
  if (!st) return;
  let h;
  if (st.over) h = st.winner == null ? `<span class="tri-k half">½</span><b>Remíza</b><small>${X.esc(st.reason)}</small>` : `${kingImg(st.winner)}<b>Vyhrál ${X.esc(seatName(st.winner))}</b><small>${X.esc(st.reason)}</small>`;
  else {
    const mine = S.seats[st.turn]?.kind === 'me', check = T.inCheck(st, st.turn);
    h = `${kingImg(st.turn)}<b>${mine ? 'Jsi na tahu' : 'Na tahu: ' + X.esc(seatName(st.turn))}</b><small>${check ? '<span class="chk">Šach!</span> ' : ''}${S.seats[st.turn]?.kind === 'bot' ? 'Bot přemýšlí…' : S.seats[st.turn]?.kind === 'remote' ? 'Čeká se na jeho tah' : 'Klikni na figuru a pak na pole'}</small>`;
  }
  $('triStatus').innerHTML = `<div class="tri-st">${h}</div>`;
  const meAlive = S.mode !== 'local' && S.st.alive[S.me] && !st.over;
  $('triResign').hidden = !(S.mode === 'local' ? !st.over : meAlive);
  $('triResign').textContent = S.mode === 'local' ? `Vzdává ${seatName(st.turn)}` : 'Vzdát se';
}
function renderMoves() {
  const el = $('triMoves');
  el.innerHTML = S.log.length ? S.log.map(e => e.out
    ? `<div class="tri-ev s${e.o}">${kingImg(e.o, 'sm')}${X.esc(seatName(e.o))} vypadl – ${REASON[e.out] || e.out}</div>`
    : `<div class="tri-mv s${e.o}"><span class="n">${e.n}.</span>${kingImg(e.o, 'sm')}<b>${e.txt}</b></div>`).join('')
    : '<p class="muted small">Zatím žádný tah. Začíná Bílý.</p>';
  el.scrollTop = el.scrollHeight;
}
const sq = i => `<span class="tq s${T.CELLS[i].seg}">${T.cellName(i)}</span>`;
function logMove(before, m, st) {
  if (m.from !== undefined) {
    const h = st.history[st.history.length - 1];
    S.log.push({ o: h.o, n: st.ply, txt: m.castle ? (T.CELLS[m.to].f === 6 ? 'O-O' : 'O-O-O') : `${LETTER[m.promo ? 'p' : h.t]}${sq(m.from)}${m.cap ? '×' : '–'}${sq(m.to)}${m.promo ? '=D' : ''}${[0, 1, 2].some(o => o !== h.o && st.alive[o] && T.inCheck(st, o)) ? '+' : ''}` });
  }
  st.out.slice(before).forEach(x => S.log.push({ o: x.o, out: x.reason }));
}
function render() { renderBoard(); renderPlayers(); renderStatus(); renderMoves(); }

// ---------------------------------------------------------------- tahy
function sound(m, st, outBefore) {
  if (st.out.length > outBefore) { X.tone(520, 0.14); X.tone(390, 0.16, 'triangle', 0.13, 0.1); X.tone(260, 0.3, 'triangle', 0.12, 0.2); return; }
  if (m.from === undefined) return;
  if ([0, 1, 2].some(o => st.alive[o] && T.inCheck(st, o))) { X.tone(660, 0.12); X.tone(880, 0.16, 'triangle', 0.12, 0.08); }
  else if (m.cap) { X.tone(190, 0.1, 'square', 0.07); X.tone(130, 0.12, 'square', 0.06, 0.04); }
  else X.tone(320, 0.07, 'triangle', 0.22);
}
// provede tah (i vzdání / propadnutí času) v aktuální partii
function applyMove(m, quiet = false) {
  const st = S.st, mover = st.turn, ob = st.out.length;
  if (S.mode !== 'online') clockStop(mover, m.from !== undefined);
  T.play(st, m);
  if (m.from !== undefined) S.last = [m.from, m.to];
  logMove(ob, m, st);
  S.sel = null; S.targets = [];
  if (!quiet) sound(m, st, ob);
  if (S.mode === 'local' && C3.rotate && !st.over && S.orient !== st.turn) { S.orient = st.turn; buildBoard(); }
  if (quiet) return;
  render();
  afterTurn();
}
function afterTurn() {
  const st = S.st;
  if (st.over) return finish();
  if (S.mode !== 'online' && S.seats[S.me]?.kind === 'me' && !st.alive[S.me] && !S.outShown) showOut();
  if (S.mode === 'online') { if (!st.alive[S.me] && !S.outShown) showOut(); return; }
  clockStart(st.turn);
  if (S.seats[st.turn]?.kind === 'bot') botTurn();
}
const mine = o => S.mode === 'local' ? true : S.seats[o]?.kind === 'me';
const canAct = () => S.phase === 'play' && S.st && !S.st.over && mine(S.st.turn) && !S.botBusy && !S.sending && !S.paused;
function select(i) {
  const p = S.st.board[i];
  if (!p || p.o !== S.st.turn) { S.sel = null; S.targets = []; return; }
  S.sel = i; S.targets = T.legalMoves(S.st).filter(m => m.from === i);
}
function tryMove(from, to) {
  const m = S.targets.find(x => x.from === from && x.to === to);
  if (!m) return false;
  if (S.mode === 'online') sendOnline(m); else applyMove(m);
  return true;
}

// --- myš / dotyk: klik na figuru a cíl, nebo tažení
function svgPoint(e) {
  const svg = $('triBoard'), pt = svg.createSVGPoint();
  pt.x = e.clientX; pt.y = e.clientY;
  return pt.matrixTransform(svg.getScreenCTM().inverse());
}
function cellAt(e) {
  const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#triBoard [data-c]');
  return el ? +el.dataset.c : null;
}
function bindBoard() {
  const svg = $('triBoard');
  svg.addEventListener('pointerdown', e => {
    if (!canAct()) return;
    const i = cellAt(e);
    if (i == null) return;
    if (S.sel != null && S.sel !== i && tryMove(S.sel, i)) return;
    const p = S.st.board[i];
    if (p && p.o === S.st.turn) {
      select(i);
      S.drag = { from: i, x: e.clientX, y: e.clientY, moved: false };
      svg.setPointerCapture(e.pointerId);
    } else { S.sel = null; S.targets = []; }
    renderBoard();
  });
  svg.addEventListener('pointermove', e => {
    const d = S.drag;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    if (!d.moved) { d.moved = true; renderBoard(); }
    const p = svgPoint(e);
    svg.querySelector('.drag')?.remove();
    svg.insertAdjacentHTML('beforeend', pieceSvg(S.st.board[d.from], d.from, [p.x, p.y], SIZE[d.from] * 1.25, 'drag'));
  });
  const end = e => {
    const d = S.drag;
    if (!d) return;
    S.drag = null;
    svg.querySelector('.drag')?.remove();
    if (d.moved) {
      const to = cellAt(e);
      if (to != null && to !== d.from && tryMove(d.from, to)) return;
    }
    renderBoard();
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
}

// ---------------------------------------------------------------- hodiny (boti a hra u jedné desky)
function clockStart(o) {
  if (!S.clocks) return;
  S.run = o; S.runAt = performance.now();
}
function clockStop(o, inc) {
  if (!S.clocks || S.run !== o) return;
  if (!S.paused) S.clocks[o] -= performance.now() - S.runAt;
  if (inc) S.clocks[o] += S.inc;
  S.run = null;
}
function tick() {
  if (S.phase !== 'play' || !S.st || S.st.over) return;
  if (S.mode !== 'online' && S.run != null && !S.paused && clockOf(S.run) <= 0) {
    const o = S.run;
    S.clocks[o] = 0; S.run = null;
    S.botReq++; S.botBusy = false;      // případný přemýšlející bot už netáhne
    applyMove({ timeout: o });
    return;
  }
  // online: kdo propadne čas, toho ohlásí kterýkoli hráč (server to ověří)
  if (S.mode === 'online' && S.game?.status === 'active' && S.clocks && !S.sending) {
    const k = S.st.turn;
    if (clockOf(k) <= 0 && Date.now() - S.skew - Date.parse(S.game.last_move_at) > S.clocks[k] + 400 && S.claimed !== S.st.history.length) {
      S.claimed = S.st.history.length;
      sendOnline({ timeout: k });
    }
  }
  renderPlayers();
}

// ---------------------------------------------------------------- bot (Web Worker)
let worker;
function botTurn() {
  const st = S.st, o = st.turn, id = ++S.botReq, lvl = S.seats[o].level;
  S.botBusy = true; renderStatus();
  worker ||= new Worker(new URL('./tri-bot.js', import.meta.url), { type: 'module' });
  const t0 = performance.now(), wait = 350 + Math.random() * 450;
  const pos = T.pack(st);
  const onMsg = e => {
    if (e.data.id !== id) return;
    worker.removeEventListener('message', onMsg);
    setTimeout(() => {
      if (id !== S.botReq || S.st !== st || st.turn !== o || st.over) return;
      if (S.paused) { S.resumeBot = true; return; }
      S.botBusy = false;
      const mv = e.data.move && T.legalMoves(st).find(m => m.from === e.data.move.from && m.to === e.data.move.to && (m.promo || '') === e.data.move.promo);
      applyMove(mv || T.legalMoves(st)[0]);
    }, Math.max(0, wait - (performance.now() - t0)));
  };
  worker.addEventListener('message', onMsg);
  worker.postMessage({ id, pos, level: lvl });
}

// ---------------------------------------------------------------- začátek a konec partie
function clocksFor(tc) {
  if (tc === 'none') return [null, 0];
  const [m, s] = tc.split('+').map(Number);
  return [[m * 60000, m * 60000, m * 60000], s * 1000];
}
function startLocal() {
  const mode = C3.mode;
  let me = mode === 'bot' ? (C3.seat === 3 ? Math.floor(Math.random() * 3) : C3.seat) : 0;
  const myName = X.myName();
  let b = 0;
  S.seats = [0, 1, 2].map(o => mode === 'local' ? { kind: 'human', name: (C3.names[o] || '').trim() || T.NAMES[o] }
    : o === me ? { kind: 'me', name: myName || T.NAMES[o] } : (lv => ({ kind: 'bot', level: lv, name: T.NAMES[o] }))(C3.bots[b++] ?? 1));
  if (mode === 'local') me = 0;
  Object.assign(S, { mode, me, orient: me, st: T.newGame(), sel: null, targets: [], last: null, log: [], tc: C3.time, run: null, paused: false, outShown: false, game: null });
  [S.clocks, S.inc] = clocksFor(C3.time);
  S.botReq++; S.botBusy = false;
  showPhase('play');
  buildBoard(); render();
  afterTurn();
}
function placesOf(st) {
  const p = [3, 3, 3];
  T.standings(st).forEach(x => { p[x.o] = x.place; });
  return p;
}
function finish() {
  S.run = null; S.phase = 'over'; S.deltasShown = !!S.game?.deltas;
  const st = S.st, pl = T.standings(st);
  render();
  const meSeat = S.mode !== 'local' ? S.me : null;
  const myPlace = meSeat != null ? pl.find(x => x.o === meSeat)?.place : null;
  $('triResTitle').textContent = st.winner == null ? 'Remíza' : meSeat === st.winner ? 'Vyhrál jsi!' : `Vyhrál ${seatName(st.winner)}`;
  $('triResSub').textContent = st.reason + (myPlace && meSeat !== st.winner ? ` · ty jsi ${myPlace}.` : '');
  $('triPlaces').innerHTML = pl.map(x => {
    const d = S.game?.deltas?.[x.o];
    return `<li class="s${x.o}"><span class="pl">${x.place}.</span>${kingImg(x.o, 'sm')}<b>${X.esc(seatName(x.o))}</b><small>${x.reason ? REASON[x.reason] || x.reason : ''}</small>${d != null ? `<em class="${d >= 0 ? 'up' : 'down'}">${X.signedDelta(d)}</em>` : ''}</li>`;
  }).join('');
  $('triResClose').textContent = 'Zobrazit desku';
  $('triResult').hidden = false;
  if (st.winner === meSeat && meSeat != null) { X.tone(523, 0.12); X.tone(659, 0.12, 'triangle', 0.15, 0.12); X.tone(784, 0.22, 'triangle', 0.15, 0.24); }
  if (S.mode === 'online') { localStorage.removeItem('sachy.triGame'); setTimeout(() => X.loadMyRatings?.(), 800); }
}
function showOut() {
  S.outShown = true;
  const out = S.st.out.find(x => x.o === S.me);
  $('triResTitle').textContent = 'Vypadl jsi';
  $('triResSub').textContent = `${REASON[out?.reason] || out?.reason || ''}. Zbylí dva hrají dál o vítězství.`;
  $('triPlaces').innerHTML = '';
  $('triResClose').textContent = 'Sledovat dál';
  $('triResult').hidden = false;
}

// ---------------------------------------------------------------- online
function attach(row) {
  S.stop?.();
  S.game = row; S.mode = 'online'; S.claimed = -1; S.st = null;
  localStorage.setItem('sachy.triGame', row.id);
  S.stop = online.watch(row.id, onRow, 'tri_games');
  onRow(row, true);
}
function detach() {
  S.stop?.(); S.stop = null; S.game = null;
  localStorage.removeItem('sachy.triGame');
}
function onRow(row, force = false) {
  if (!row || row.id !== S.game?.id) return;
  if (S.sending && !force) return;                 // odpověď na vlastní tah přijde zvlášť
  if (!force && S.game && row.moves.length < S.game.moves.length) return;          // starší zpráva
  if (row.last_move_at && row.updated_at) S.skew = Math.min(S.skew || Infinity, Date.now() - Date.parse(row.updated_at)) || 0;
  S.game = row;
  if (row.status === 'aborted') { detach(); showPhase('setup'); onMsg('Hra byla zrušena.'); return; }
  if (row.status === 'waiting') { showPhase('wait'); renderWait(); return; }
  if (S.phase === 'setup' || S.phase === 'wait' || !S.st) startOnline(row);
  sync(row);
}
function startOnline(row) {
  const me = row.players.indexOf(X.myId());
  S.seats = [0, 1, 2].map(o => ({ kind: o === me ? 'me' : 'remote', name: row.names[o] || T.NAMES[o], rating: row.ratings[o] }));
  Object.assign(S, { me: Math.max(0, me), orient: Math.max(0, me), st: T.newGame(), sel: null, targets: [], last: null, log: [], tc: row.time_control, run: null, paused: false, outShown: false });
  S.clocks = row.clocks ? [...row.clocks] : null; S.inc = row.inc_ms;
  showPhase('play');
  buildBoard();
}
function sync(row) {
  let st = S.st;
  if (row.moves.length < st.history.length) { S.st = T.newGame(); S.log = []; S.last = null; st = S.st; }
  const before = st.history.length;
  for (let i = st.history.length; i < row.moves.length; i++) {
    const m = T.decode(st, row.moves[i]);
    if (!m) { console.warn('tri: neplatný tah ze serveru', row.moves[i]); break; }
    applyMove(m, i < row.moves.length - 1);
  }
  S.clocks = row.clocks ? [...row.clocks] : null;
  // seznam hráčů se může doplnit o ratingy a změny
  S.seats.forEach((s, o) => { s.rating = row.ratings[o]; });
  if (row.status === 'finished' && !st.over) {
    // server hru ukončil (např. všichni ostatní vzdali) – výsledek vezme z jeho pořadí
    st.over = true; st.reason = row.reason || 'Konec partie';
    const w = row.places.indexOf(1); st.winner = row.places.filter(p => p === 1).length === 1 ? w : null;
  }
  render();
  if (st.over && (S.phase !== 'over' || (row.deltas && !S.deltasShown))) finish();
  else if (!st.over && before !== st.history.length && !st.alive[S.me] && !S.outShown) showOut();
}
async function sendOnline(m) {
  const st2 = T.clone(S.st);
  T.play(st2, m);
  const ply = S.st.history.length, row0 = S.game;
  S.sending = true;
  if (m.from !== undefined || m.resign !== undefined) applyMove(m, false);      // hned ukázat, server potvrdí
  try {
    const row = await online.triMove(row0.id, ply, T.encode(m), st2.over ? S.st.turn : st2.turn, st2.alive, st2.over ? placesOf(st2) : null, st2.over ? st2.reason : null);
    S.sending = false;
    onRow(row, true);
  } catch (e) {
    S.sending = false;
    onMsg(online.errorText(e));
    try { const row = await online.triGet(row0.id); S.st = T.newGame(); S.log = []; S.last = null; S.game = row; sync(row); } catch { /* další pokus při dalším obnovení */ }
  }
}
function renderWait() {
  const g = S.game, n = g.players.filter(Boolean).length;
  $('triWaitTitle').textContent = g.seek ? 'Hledám soupeře…' : 'Čeká se na přátele';
  $('triWaitCode').textContent = g.code;
  $('triWaitLink').value = `${location.origin}${location.pathname}?tri=${g.code}`;
  $('triWaitHint').textContent = `${X.tcLabel(g.time_control)} · ${g.rated ? 'hodnocená' : 'přátelská'} partie · připojeno ${n} ze 3. ${g.seek ? 'Hra začne, jakmile se najdou další dva hráči se stejným tempem. Kamarádi se mohou připojit i kódem.' : 'Pošli kód nebo odkaz dvěma kamarádům (musí mít účet). Barvy se rozdělí náhodně.'}`;
  $('triSeats').innerHTML = [0, 1, 2].map(i => {
    const name = g.names.filter(Boolean)[i];
    return `<div class="tri-seat ${name ? 'in' : ''}"><span class="av">${name ? X.esc(name[0].toUpperCase()) : '…'}</span><b>${name ? X.esc(name) : 'Čeká se na hráče'}</b></div>`;
  }).join('');
}
function onMsg(t, ok = false) { const el = $('triOnMsg'); el.textContent = t; el.className = 'small ' + (ok ? 'ok' : 'err'); }
async function onlineDo(fn) {
  if (!X.myId()) { onMsg('Pro online hru se nejdřív přihlas na stránce Profil.'); return; }
  onMsg('Připojuji…', true);
  try { attach(await fn(X.myName())); onMsg(''); } catch (e) { onMsg(online.errorText(e)); }
}

// ---------------------------------------------------------------- nastavení a stránka
function showPhase(p) {
  S.phase = p;
  $('triSetup').hidden = p !== 'setup';
  $('triWait').hidden = p !== 'wait';
  $('triGame').hidden = !(p === 'play' || p === 'over');
  if (p !== 'over') $('triResult').hidden = true;
  if (p === 'setup' || p === 'wait') { S.st = null; S.orient = 0; buildBoard(); preview(); renderPlayers(); }
}
function preview() {
  const st = T.newGame();
  setRot();
  $('triBoard').querySelector('.tb-pieces').innerHTML = st.board.map((p, i) => (p ? pieceSvg(p, i, rot(T.CELLS[i].c)) : '')).join('');
}
function renderSetup() {
  document.querySelectorAll('#triModeSeg button').forEach(b => b.classList.toggle('on', b.dataset.tm === C3.mode));
  document.querySelectorAll('[data-tbox]').forEach(el => { el.hidden = el.dataset.tbox !== C3.mode; });
  $('triStart').hidden = C3.mode === 'online';
  $('triSeatSeg').innerHTML = [0, 1, 2].map(o => `<button data-seat="${o}" class="${C3.seat === o ? 'on' : ''}" title="${T.NAMES[o]}">${kingImg(o)}<span>${T.NAMES[o]}</span></button>`).join('')
    + `<button data-seat="3" class="${C3.seat === 3 ? 'on' : ''}" title="Náhodně"><b class="q">?</b><span>Náhodně</span></button>`;
  $('triBots').innerHTML = [0, 1].map(i => `<label class="tri-bot"><span>${i + 1}. bot</span><select data-bot="${i}">${BOT_LEVELS.map((l, k) => `<option value="${k}" ${C3.bots[i] === k ? 'selected' : ''}>${l[0]} – ${l[1]}</option>`).join('')}</select></label>`).join('');
  $('triNames').innerHTML = [0, 1, 2].map(o => `<label class="tri-name">${kingImg(o)}<input data-name="${o}" maxlength="20" placeholder="${T.NAMES[o]}" value="${X.esc(C3.names[o] || '')}"></label>`).join('');
  $('triTimes').innerHTML = X.TIMES.map(([v, l, s]) => `<button data-t="${v}" class="${C3.time === v ? 'on' : ''}">${l}<small>${s}</small></button>`).join('');
  $('triRotate').checked = C3.rotate; $('triRated').checked = C3.rated;
}
function bindSetup() {
  $('triModeSeg').onclick = e => { const b = e.target.closest('[data-tm]'); if (!b) return; C3.mode = b.dataset.tm; save3(); renderSetup(); };
  $('triSeatSeg').onclick = e => { const b = e.target.closest('[data-seat]'); if (!b) return; C3.seat = +b.dataset.seat; save3(); renderSetup(); };
  $('triBots').onchange = e => { const s = e.target.closest('[data-bot]'); if (!s) return; C3.bots[+s.dataset.bot] = +s.value; save3(); };
  $('triNames').oninput = e => { const s = e.target.closest('[data-name]'); if (!s) return; C3.names[+s.dataset.name] = s.value; save3(); };
  $('triTimes').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; C3.time = b.dataset.t; save3(); renderSetup(); };
  $('triRotate').onchange = e => { C3.rotate = e.target.checked; save3(); };
  $('triRated').onchange = e => { C3.rated = e.target.checked; save3(); };
  $('triStart').onclick = startLocal;
  $('triSeek').onclick = () => onlineDo(n => online.triSeek(C3.time, n, C3.rated));
  $('triCreate').onclick = () => onlineDo(n => online.triCreate(C3.time, n, C3.rated));
  $('triJoin').onclick = () => {
    const code = $('triCode').value.trim().toUpperCase();
    if (!/^[0-9A-F]{6}$/.test(code)) { onMsg('Kód má 6 znaků (číslice a písmena A–F).'); return; }
    onlineDo(n => online.triJoin(code, n));
  };
  $('triCopy').onclick = async () => { try { await navigator.clipboard.writeText($('triWaitLink').value); $('triCopy').textContent = 'Zkopírováno'; setTimeout(() => { $('triCopy').textContent = 'Kopírovat'; }, 1500); } catch { $('triWaitLink').select(); } };
  $('triLeave').onclick = async () => { const g = S.game; detach(); showPhase('setup'); if (g) try { await online.triLeave(g.id); } catch { /* nic */ } };
  $('triFlip').onclick = () => { S.orient = (S.orient + 1) % 3; buildBoard(); renderBoard(); };
  $('triNew').onclick = newGame;
  $('triResNew').onclick = newGame;
  $('triResClose').onclick = () => { $('triResult').hidden = true; };
  $('triResign').onclick = () => {
    const st = S.st;
    if (!st || st.over) return;
    const o = S.mode === 'local' ? st.turn : S.me;
    if (!confirm(S.mode === 'local' ? `Opravdu se ${seatName(o)} vzdává?` : 'Opravdu se chceš vzdát? Vypadneš ze hry.')) return;
    if (S.mode === 'online') sendOnline({ resign: o });
    else { S.botReq++; S.botBusy = false; applyMove({ resign: o }); }
  };
}
function newGame() {
  const st = S.st;
  if (S.mode === 'online' && S.game?.status === 'active' && st && !st.over && st.alive[S.me]) {
    if (!confirm('Partie ještě běží. Opustit ji? Počítá se to jako vzdání.')) return;
    sendOnline({ resign: S.me });
  }
  if (S.mode === 'online') detach();
  S.botReq++; S.botBusy = false; S.run = null;
  showPhase('setup');
}

// volá app.js při přepnutí stránky
export function triShown(on) {
  if (!X) return;
  if (on) {
    if (S.paused) { S.paused = false; if (S.run != null) S.runAt = performance.now(); if (S.resumeBot) { S.resumeBot = false; S.botReq++; S.botBusy = false; if (S.st && !S.st.over && S.seats[S.st.turn]?.kind === 'bot') botTurn(); } }
    if (S.phase === 'setup') { renderSetup(); buildBoard(); preview(); renderPlayers(); }
    else { buildBoard(); render(); }
  } else if (S.mode !== 'online' && S.phase === 'play' && !S.paused) {
    if (S.run != null) S.clocks[S.run] -= performance.now() - S.runAt;
    S.paused = true;             // odchodem ze stránky se partie s boty / u jedné desky pozastaví
  }
}
export function initTri(ctx) {
  X = ctx;
  bindSetup(); bindBoard(); renderSetup();
  showPhase('setup');
  setInterval(tick, 200);
  document.addEventListener('click', e => { if (e.target.closest('[data-tri]')) X.go('#/tri'); });
  // pozvánka odkazem ?tri=KÓD
  const code = new URLSearchParams(location.search).get('tri');
  if (code) {
    C3.mode = 'online'; renderSetup();
    $('triCode').value = code.toUpperCase();
    onMsg(X.myId() ? `Pozvánka do hry pro 3 hráče (kód ${code.toUpperCase()}). Klikni na „Připojit se“.` : 'Máš pozvánku do hry pro 3 hráče. Nejdřív se přihlas na stránce Profil, pak klikni na „Připojit se“.', true);
    X.go('#/tri');
  }
}
// po přihlášení: návrat do rozehrané online partie
export async function triResume() {
  const id = localStorage.getItem('sachy.triGame');
  if (!id || !X?.myId() || S.game) return;
  try {
    const row = await online.triGet(id);
    if (row.status === 'active' || row.status === 'waiting') attach(row);
    else localStorage.removeItem('sachy.triGame');
  } catch { localStorage.removeItem('sachy.triGame'); }
}
