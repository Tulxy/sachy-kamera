// tri.js – šachy pro tři hráče na šestiúhelníkové desce s 96 poli.
// Každý hráč má svou třetinu: dvě čtyřúhelníkové poloviny 4×4 (sloupce a–d a e–h, řady 1–4).
// Sousedství polí se počítá z geometrie: věž jde přes protější hranu pole, střelec přes protější roh,
// takže sloupce i diagonály přirozeně pokračují přes střed do území soupeřů.
// Pravidla: kdo nemá tah (mat i pat), vypadává a jeho figury zmizí; vyhrává poslední, kdo zůstane.

export const NAMES = ['Bílý', 'Červený', 'Černý'];
export const FILES = 'abcdefgh';
const TYPES = 'pnbrqk';

// ---------------------------------------------------------------- geometrie
const V = [], M = [];
for (let i = 0; i < 6; i++) { const a = ((240 + 60 * i) * Math.PI) / 180; V.push([Math.cos(a), Math.sin(a)]); }
for (let i = 0; i < 6; i++) M.push([(V[i][0] + V[(i + 1) % 6][0]) / 2, (V[i][1] + V[(i + 1) % 6][1]) / 2]);
const O = [0, 0];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const bil = (q, u, v) => lerp(lerp(q[0], q[1], u), lerp(q[3], q[2], u), v);   // q = [zadní levý, zadní pravý, přední pravý, přední levý]

// CELLS[id] = { seg, f, r, pts: [4 rohy], c: střed }, id = seg·32 + r·8 + f
export const CELLS = [];
for (let s = 0; s < 3; s++) {
  const left = [V[2 * s], M[2 * s], O, M[(2 * s + 5) % 6]], right = [M[2 * s], V[2 * s + 1], M[2 * s + 1], O];
  for (let r = 0; r < 4; r++) for (let f = 0; f < 8; f++) {
    const q = f < 4 ? left : right, u = (f % 4) / 4, v = r / 4;
    const pts = [bil(q, u, v), bil(q, u + 0.25, v), bil(q, u + 0.25, v + 0.25), bil(q, u, v + 0.25)];
    const c = [(pts[0][0] + pts[1][0] + pts[2][0] + pts[3][0]) / 4, (pts[0][1] + pts[1][1] + pts[2][1] + pts[3][1]) / 4];
    CELLS.push({ seg: s, f, r, pts, c });
  }
}
export const N = CELLS.length;
export const cellId = (seg, f, r) => seg * 32 + r * 8 + f;
export const cellName = id => FILES[CELLS[id].f] + (CELLS[id].r + 1);

const key = p => `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)}`;
const vkeys = CELLS.map(c => c.pts.map(key));
const byVertex = new Map(), byEdge = new Map();
CELLS.forEach((c, id) => vkeys[id].forEach((k, i) => {
  if (!byVertex.has(k)) byVertex.set(k, []);
  byVertex.get(k).push({ id, i });
  const k2 = vkeys[id][(i + 1) % 4], ek = k < k2 ? k + '|' + k2 : k2 + '|' + k;
  if (!byEdge.has(ek)) byEdge.set(ek, []);
  byEdge.get(ek).push({ id, i });
}));
// ORTH[id][hrana] = { n, j } – soused přes hranu a index té hrany u souseda
const ORTH = CELLS.map(() => [null, null, null, null]);
for (const list of byEdge.values()) if (list.length === 2) {
  const [a, b] = list;
  ORTH[a.id][a.i] = { n: b.id, j: b.i }; ORTH[b.id][b.i] = { n: a.id, j: a.i };
}
const orthSet = ORTH.map(o => new Set(o.filter(Boolean).map(x => x.n)));
// barva polí (šachovnicové obarvení přes sousední hrany), a1 bílého je tmavé
export const COLOR = new Array(N).fill(-1);
COLOR[0] = 0;
for (const q = [0]; q.length;) {
  const c = q.shift();
  for (const n of orthSet[c]) if (COLOR[n] < 0) { COLOR[n] = 1 - COLOR[c]; q.push(n); }
}
// DIAG[id][roh] = [{ n, k }] – pole se společným jen rohem, stejné barvy (střed desky má dvě taková)
const DIAG = CELLS.map((_, id) => vkeys[id].map(k => byVertex.get(k)
  .filter(x => x.id !== id && !orthSet[id].has(x.id) && COLOR[x.id] === COLOR[id]).map(x => ({ n: x.id, k: x.i }))));
// pole, kterých se dotýká (tahy krále)
export const TOUCH = CELLS.map((_, id) => [...new Set(vkeys[id].flatMap(k => byVertex.get(k).map(x => x.id)))].filter(x => x !== id));
// skoky jezdce: krok přes hranu a pak šikmo přes rohy protější hrany
export const KNIGHT = CELLS.map((_, id) => {
  const out = new Set();
  for (let i = 0; i < 4; i++) {
    const s = ORTH[id][i];
    if (!s) continue;
    const e = (s.j + 2) % 4;
    for (const vi of [e, (e + 1) % 4]) for (const d of DIAG[s.n][vi]) if (d.n !== id && !TOUCH[id].includes(d.n)) out.add(d.n);
  }
  return [...out];
});

// ---------------------------------------------------------------- pozice
// figura: { o: hráč 0–2, t: 'p'|'n'|'b'|'r'|'q'|'k' }
export function newGame() {
  const board = new Array(N).fill(null);
  for (let s = 0; s < 3; s++) {
    'rnbqkbnr'.split('').forEach((t, f) => { board[cellId(s, f, 0)] = { o: s, t }; board[cellId(s, f, 1)] = { o: s, t: 'p' }; });
  }
  return { board, turn: 0, alive: [true, true, true], castle: [[true, true], [true, true], [true, true]], quiet: 0, ply: 0, out: [], over: false, winner: null, reason: '', history: [] };
}
export const clone = st => ({ ...st, board: st.board.map(p => (p ? { ...p } : null)), alive: [...st.alive], castle: st.castle.map(c => [...c]), out: [...st.out], history: [...st.history] });
const pawnEdge = (piece, cell) => (CELLS[cell].seg === piece.o ? 2 : 0);

// pole napadená figurou (pro šach a braní)
function attacksOf(board, from, out) {
  const p = board[from];
  if (p.t === 'p') { for (const c of pawnCaps(from, p)) out.push(c); return; }
  if (p.t === 'n') { for (const c of KNIGHT[from]) out.push(c); return; }
  if (p.t === 'k') { for (const c of TOUCH[from]) out.push(c); return; }
  if (p.t === 'r' || p.t === 'q') rookRays(board, from, c => out.push(c));
  if (p.t === 'b' || p.t === 'q') bishopRays(board, from, c => out.push(c));
}
function pawnCaps(from, p) {
  const fe = pawnEdge(p, from), s = ORTH[from][fe], res = [];
  if (!s) return res;
  for (const vi of [fe, (fe + 1) % 4]) for (const d of DIAG[from][vi]) if (orthSet[d.n].has(s.n)) res.push(d.n);
  return res;
}
function rookRays(board, from, cb) {
  for (let i = 0; i < 4; i++) {
    let cur = from, e = i;
    for (let n = 0; n < 24; n++) {
      const s = ORTH[cur][e];
      if (!s) break;
      cb(s.n);
      if (board[s.n]) break;
      cur = s.n; e = (s.j + 2) % 4;
    }
  }
}
function bishopRays(board, from, cb) {
  const seen = new Set();
  const walk = (cur, vi, depth) => {
    if (depth > 24) return;
    for (const d of DIAG[cur][vi]) {
      if (seen.has(d.n + ':' + vi)) continue;
      seen.add(d.n + ':' + vi);
      cb(d.n);
      if (!board[d.n]) walk(d.n, (d.k + 2) % 4, depth + 1);
    }
  };
  for (let i = 0; i < 4; i++) walk(from, i, 0);
}
export function attacked(board, cell, byPlayers) {
  const tmp = [];
  for (let c = 0; c < N; c++) {
    const p = board[c];
    if (!p || !byPlayers.includes(p.o)) continue;
    tmp.length = 0;
    attacksOf(board, c, tmp);
    if (tmp.includes(cell)) return true;
  }
  return false;
}
export const kingOf = (board, o) => board.findIndex(p => p && p.o === o && p.t === 'k');
const opponents = (st, o) => [0, 1, 2].filter(x => x !== o && st.alive[x]);
export function inCheck(st, o) {
  const k = kingOf(st.board, o);
  return k >= 0 && attacked(st.board, k, opponents(st, o));
}

// tahy bez ohledu na vlastního krále (pro hledání botů)
export function pseudoMoves(st, o) {
  const b = st.board, out = [];
  for (let from = 0; from < N; from++) {
    const p = b[from];
    if (!p || p.o !== o) continue;
    const add = to => { const q = b[to]; if (!q) out.push({ from, to }); else if (q.o !== o) out.push({ from, to, cap: true }); };
    if (p.t === 'p') {
      const fe = pawnEdge(p, from), s = ORTH[from][fe];
      if (s && !b[s.n]) {
        out.push(pawnMove(from, s.n, p));
        if (CELLS[from].seg === o && CELLS[from].r === 1) {
          const s2 = ORTH[s.n][(s.j + 2) % 4];
          if (s2 && !b[s2.n]) out.push({ from, to: s2.n });
        }
      }
      for (const c of pawnCaps(from, p)) if (b[c] && b[c].o !== o) out.push({ ...pawnMove(from, c, p), cap: true });
    } else if (p.t === 'n') KNIGHT[from].forEach(add);
    else if (p.t === 'k') {
      TOUCH[from].forEach(add);
      castles(st, o, from, out);
    } else {
      if (p.t === 'r' || p.t === 'q') rookRays(b, from, add);
      if (p.t === 'b' || p.t === 'q') bishopRays(b, from, add);
    }
  }
  // střelec/dáma může na stejné pole dojít dvěma cestami přes střed – bez duplicit
  const seen = new Set();
  return out.filter(m => { const k = m.from + '-' + m.to + (m.promo || ''); if (seen.has(k)) return false; seen.add(k); return true; });
}
function pawnMove(from, to, p) {
  const c = CELLS[to];
  return c.seg !== p.o && c.r === 0 ? { from, to, promo: 'q' } : { from, to };
}
function castles(st, o, from, out) {
  if (from !== cellId(o, 4, 0)) return;
  const b = st.board, opp = opponents(st, o);
  const side = (can, rookF, between, kingPath, kTo, rTo) => {
    if (!can || b[cellId(o, rookF, 0)]?.t !== 'r' || b[cellId(o, rookF, 0)].o !== o) return;
    if (between.some(f => b[cellId(o, f, 0)])) return;
    if ([4, ...kingPath].some(f => attacked(b, cellId(o, f, 0), opp))) return;
    out.push({ from, to: cellId(o, kTo, 0), castle: { from: cellId(o, rookF, 0), to: cellId(o, rTo, 0) } });
  };
  side(st.castle[o][0], 7, [5, 6], [5, 6], 6, 5);
  side(st.castle[o][1], 0, [1, 2, 3], [3, 2], 2, 3);
}
// provede tah na desce; vrací údaje pro vrácení (jen pro hledání)
export function doMove(st, m) {
  const b = st.board, p = b[m.from], u = { m, cap: b[m.to], piece: p, castle: st.castle.map(c => [...c]), quiet: st.quiet };
  b[m.to] = m.promo ? { o: p.o, t: m.promo } : p;
  b[m.from] = null;
  if (m.castle) { b[m.castle.to] = b[m.castle.from]; b[m.castle.from] = null; }
  if (p.t === 'k') st.castle[p.o] = [false, false];
  for (let o = 0; o < 3; o++) {
    if (m.from === cellId(o, 7, 0) || m.to === cellId(o, 7, 0)) st.castle[o][0] = false;
    if (m.from === cellId(o, 0, 0) || m.to === cellId(o, 0, 0)) st.castle[o][1] = false;
  }
  st.quiet = u.cap || p.t === 'p' ? 0 : st.quiet + 1;
  return u;
}
export function undoMove(st, u) {
  const b = st.board, m = u.m;
  b[m.from] = u.piece; b[m.to] = u.cap;
  if (m.castle) { b[m.castle.from] = b[m.castle.to]; b[m.castle.to] = null; }
  st.castle = u.castle; st.quiet = u.quiet;
}
export function legalMoves(st, o = st.turn) {
  if (!st.alive[o] || st.over) return [];
  return pseudoMoves(st, o).filter(m => {
    if (m.cap && st.board[m.to]?.t === 'k') return true;      // braní krále soupeře, který zůstal v šachu
    const u = doMove(st, m);
    const ok = !inCheck(st, o);
    undoMove(st, u);
    return ok;
  });
}
const nextAlive = (st, o) => { for (let i = 1; i <= 3; i++) { const x = (o + i) % 3; if (st.alive[x]) return x; } return o; };
function eliminate(st, o, reason) {
  if (!st.alive[o]) return;
  st.alive[o] = false;
  st.out.push({ o, reason });
  st.board.forEach((p, i) => { if (p && p.o === o) st.board[i] = null; });
}
// předá tah dalšímu živému hráči; kdo nemá tah, vypadává (mat nebo pat)
function advance(st, from) {
  for (let guard = 0; guard < 4; guard++) {
    const alive = st.alive.filter(Boolean).length;
    if (alive <= 1) return finish(st, st.alive.indexOf(true), 'Poslední hráč na desce');
    st.turn = nextAlive(st, from);
    if (legalMoves(st, st.turn).length) {
      if (st.quiet >= 150) return finish(st, null, 'Remíza – 50 kol bez braní a tahu pěšcem');
      if (onlyKings(st)) return finish(st, null, 'Remíza – na desce zůstali jen králové');
      return;
    }
    eliminate(st, st.turn, inCheck(st, st.turn) ? 'mat' : 'pat');
    from = st.turn;
  }
}
const onlyKings = st => st.board.every(p => !p || p.t === 'k');
function finish(st, winner, reason) {
  st.over = true; st.winner = winner; st.reason = reason;
}
// tah ve hře: m z legalMoves, nebo událost { resign: hráč } / { timeout: hráč }
export function play(st, m) {
  if (st.over) return st;
  if (m.resign !== undefined || m.timeout !== undefined) {
    const o = m.resign ?? m.timeout;
    st.history.push(m);
    const wasTurn = st.turn === o;
    eliminate(st, o, m.resign !== undefined ? 'vzdal' : 'čas');
    if (st.alive.filter(Boolean).length <= 1) finish(st, st.alive.indexOf(true), 'Poslední hráč na desce');
    else if (wasTurn) advance(st, o);
    return st;
  }
  const mover = st.turn, target = st.board[m.to];
  doMove(st, m);
  st.ply++;
  st.history.push({ ...m, o: mover, t: st.board[m.to].t, capT: target?.t, capO: target?.o });
  if (target?.t === 'k') eliminate(st, target.o, 'král sebrán');
  advance(st, mover);
  return st;
}
// pořadí: 1. vítěz (nebo zbylí při remíze), pak vyřazení od posledního
export function standings(st) {
  const rest = [0, 1, 2].filter(o => st.alive[o]);
  return [...rest.map(o => ({ o, place: 1 })), ...[...st.out].reverse().map((x, i) => ({ o: x.o, place: rest.length + 1 + i, reason: x.reason }))];
}

// zápis tahů pro online hru: „12-44“, „12-44q“, „R1“ (vzdal), „T2“ (čas)
export const encode = m => (m.resign !== undefined ? 'R' + m.resign : m.timeout !== undefined ? 'T' + m.timeout : `${m.from}-${m.to}${m.promo || ''}`);
export function decode(st, s) {
  if (/^R[0-2]$/.test(s)) return { resign: +s[1] };
  if (/^T[0-2]$/.test(s)) return { timeout: +s[1] };
  const x = /^(\d{1,2})-(\d{1,2})([qrbn]?)$/.exec(s);
  if (!x) return null;
  return legalMoves(st).find(m => m.from === +x[1] && m.to === +x[2] && (m.promo || '') === x[3]) || null;
}
// kompaktní zápis pozice pro bota ve workeru
export const pack = st => ({ b: st.board.map(p => (p ? p.o * 6 + TYPES.indexOf(p.t) + 1 : 0)), turn: st.turn, alive: st.alive, castle: st.castle, quiet: st.quiet });
export const unpack = x => ({ board: x.b.map(v => (v ? { o: Math.floor((v - 1) / 6), t: TYPES[(v - 1) % 6] } : null)), turn: x.turn, alive: [...x.alive], castle: x.castle.map(c => [...c]), quiet: x.quiet, ply: 0, out: [], over: false, history: [] });
