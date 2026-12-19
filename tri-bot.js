// tri-bot.js – bot pro šachy tří hráčů (běží ve Web Workeru).
// „Paranoidní“ alfa-beta: bot předpokládá, že oba soupeři hrají proti němu. Braní krále = vyřazení.
import * as T from './tri.js';

const VAL = { p: 100, n: 300, b: 320, r: 500, q: 900, k: 0 };
const CENTER = T.CELLS.map(c => 1 - Math.hypot(c.c[0], c.c[1]));        // 0 na okraji … ~0,9 uprostřed
const WIN = 1e6;
// úrovně: hloubka, čas na tah (ms), náhoda (centipěšci), šance na úplně náhodný tah
export const LEVELS = [
  { name: 'Začátečník', depth: 1, time: 300, noise: 220, random: 0.25 },
  { name: 'Hráč', depth: 2, time: 700, noise: 80, random: 0 },
  { name: 'Pokročilý', depth: 3, time: 1500, noise: 25, random: 0 },
  { name: 'Mistr', depth: 5, time: 2500, noise: 0, random: 0 },
];

function evaluate(st, me) {
  const sc = [0, 0, 0];
  st.board.forEach((p, i) => {
    if (!p || !st.alive[p.o]) return;
    let v = VAL[p.t];
    const c = T.CELLS[i];
    if (p.t === 'n' || p.t === 'b') v += CENTER[i] * 30;
    else if (p.t === 'p') v += c.seg === p.o ? c.r * 8 : 32 + (3 - c.r) * 12;
    else if (p.t === 'q' || p.t === 'r') v += CENTER[i] * 10;
    else if (p.t === 'k') v += c.seg === p.o && c.r === 0 ? 25 : -CENTER[i] * 40;
    sc[p.o] += v;
  });
  let s = sc[me];
  for (let o = 0; o < 3; o++) if (o !== me && st.alive[o]) s -= sc[o] / 2;
  return s;
}
const next = (st, o) => { for (let i = 1; i <= 3; i++) { const x = (o + i) % 3; if (st.alive[x]) return x; } return o; };
const aliveCount = st => st.alive.filter(Boolean).length;
const order = (st, ms) => ms.map(m => ({ m, k: m.cap ? 10 * VAL[st.board[m.to].t] + 10000 * (st.board[m.to].t === 'k') - VAL[st.board[m.from].t] / 10 : m.promo ? 800 : 0 }))
  .sort((a, b) => b.k - a.k).map(x => x.m);

let deadline = 0, nodes = 0;
class Timeout extends Error {}
function play(st, m) {
  const u = T.doMove(st, m);
  const k = u.cap && u.cap.t === 'k' ? u.cap.o : -1;
  if (k >= 0) st.alive[k] = false;
  return [u, k];
}
function unplay(st, u, k) {
  if (k >= 0) st.alive[k] = true;
  T.undoMove(st, u);
}
function search(st, depth, alpha, beta, turn, me, ply) {
  if (!st.alive[me]) return -WIN + ply;
  if (aliveCount(st) === 1) return WIN - ply;
  if ((++nodes & 1023) === 0 && performance.now() > deadline) throw new Timeout();
  if (depth <= 0) return quiesce(st, alpha, beta, turn, me, ply, 4);
  const ms = order(st, T.pseudoMoves(st, turn));
  if (!ms.length) return evaluate(st, me);
  const max = turn === me, nt = st => next(st, turn);
  let best = max ? -Infinity : Infinity;
  for (const m of ms) {
    const [u, k] = play(st, m);
    const v = search(st, depth - 1, alpha, beta, nt(st), me, ply + 1);
    unplay(st, u, k);
    if (max) { if (v > best) best = v; if (best > alpha) alpha = best; }
    else { if (v < best) best = v; if (best < beta) beta = best; }
    if (alpha >= beta) break;
  }
  return best;
}
function quiesce(st, alpha, beta, turn, me, ply, left) {
  if (!st.alive[me]) return -WIN + ply;
  if (aliveCount(st) === 1) return WIN - ply;
  const stand = evaluate(st, me), max = turn === me;
  if (left === 0) return stand;
  if (max) { if (stand >= beta) return stand; if (stand > alpha) alpha = stand; }
  else { if (stand <= alpha) return stand; if (stand < beta) beta = stand; }
  let best = stand;
  for (const m of order(st, T.pseudoMoves(st, turn).filter(m => m.cap))) {
    const [u, k] = play(st, m);
    const v = quiesce(st, alpha, beta, next(st, turn), me, ply + 1, left - 1);
    unplay(st, u, k);
    if (max) { if (v > best) best = v; if (best > alpha) alpha = best; }
    else { if (v < best) best = v; if (best < beta) beta = best; }
    if (alpha >= beta) break;
  }
  return best;
}

export function think(st, level) {
  const L = LEVELS[level] || LEVELS[1], me = st.turn;
  const legal = T.legalMoves(st, me);
  if (legal.length <= 1) return legal[0] || null;
  if (L.random && Math.random() < L.random) return legal[Math.floor(Math.random() * legal.length)];
  const t0 = performance.now();
  deadline = t0 + L.time; nodes = 0;
  let scored = legal.map(m => ({ m, v: 0 }));
  for (let d = 1; d <= L.depth; d++) {
    try {
      const res = [];
      for (const { m } of scored) {
        const [u, k] = play(st, m);
        const v = search(st, d - 1, -Infinity, Infinity, next(st, me), me, 1);
        unplay(st, u, k);
        res.push({ m, v });
      }
      scored = res.sort((a, b) => b.v - a.v);
      if (scored[0].v > WIN / 2) break;
    } catch (e) {
      if (!(e instanceof Timeout)) throw e;
      break;      // hledání se nestihlo – platí poslední dokončená hloubka
    }
  }
  const pick = scored.map(x => ({ m: x.m, v: x.v + Math.random() * L.noise })).sort((a, b) => b.v - a.v);
  return pick[0].m;
}

// ve Workeru: { id, pos, level } → { id, move }
if (typeof self !== 'undefined' && typeof window === 'undefined') {
  self.onmessage = e => {
    const { id, pos, level } = e.data;
    const st = T.unpack(pos);
    const m = think(st, level);
    self.postMessage({ id, move: m && { from: m.from, to: m.to, promo: m.promo || '' } });
  };
}
