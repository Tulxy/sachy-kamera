// engine.js – jednoduchý šachový engine (reprezentace 0x88, alfa-beta + quiescence)
// Běží ve Web Workeru: dostane FEN a úroveň, vrátí tah {from, to, promotion?}.

const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const VAL = [0, 100, 320, 330, 500, 900, 0];

// Tabulky pozic (z pohledu bílého, první řádek = 8. řada)
const PST = [null,
  [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5,
   0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30,
   -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10,
   -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
   -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5,
   0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
   -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
];

const NDIR = [33, 31, 18, 14, -33, -31, -18, -14];
const KDIR = [1, -1, 16, -16, 15, 17, -15, -17];
const BDIR = [15, 17, -15, -17];
const RDIR = [1, -1, 16, -16];
const DIRS = [null, null, NDIR, BDIR, RDIR, KDIR, KDIR];
const SLIDE = [false, false, false, true, true, true, false];

// Úrovně obtížnosti: hloubka, čas (ms), tolerance náhody (centipěšci), šance na náhodný tah
const LEVELS = [
  { depth: 1, time: 400,  margin: 200, blunder: 0.30 }, // Začátečník
  { depth: 2, time: 800,  margin: 70,  blunder: 0.10 }, // Lehká
  { depth: 3, time: 2000, margin: 20,  blunder: 0 },    // Střední
  { depth: 6, time: 5000, margin: 0,   blunder: 0 },    // Těžká
];

const bd = new Int8Array(128);
let side = 0, castle = 0, ep = -1;
const kings = [0, 0];
const hist = [];
const CMASK = new Uint8Array(128).fill(15);
CMASK[0] = 13; CMASK[7] = 14; CMASK[4] = 12; CMASK[112] = 7; CMASK[119] = 11; CMASK[116] = 3;

const sqName = sq => 'abcdefgh'[sq & 7] + ((sq >> 4) + 1);
const sqFromName = s => (s.charCodeAt(1) - 49) * 16 + (s.charCodeAt(0) - 97);

function loadFen(fen) {
  bd.fill(0);
  const [pos, turn, cas, eps] = fen.split(' ');
  let r = 7, f = 0;
  for (const ch of pos) {
    if (ch === '/') { r--; f = 0; }
    else if (ch >= '1' && ch <= '8') f += +ch;
    else {
      const lower = ch.toLowerCase();
      const t = ' pnbrqk'.indexOf(lower);
      const color = ch === lower ? 8 : 0;
      bd[r * 16 + f] = color | t;
      if (t === K) kings[color ? 1 : 0] = r * 16 + f;
      f++;
    }
  }
  side = turn === 'w' ? 0 : 8;
  castle = 0;
  if (cas.includes('K')) castle |= 1;
  if (cas.includes('Q')) castle |= 2;
  if (cas.includes('k')) castle |= 4;
  if (cas.includes('q')) castle |= 8;
  ep = !eps || eps === '-' ? -1 : sqFromName(eps);
  hist.length = 0;
}

function attacked(sq, by) {
  if (by === 0) {
    let s = sq - 15; if (!(s & 0x88) && bd[s] === P) return true;
    s = sq - 17; if (!(s & 0x88) && bd[s] === P) return true;
  } else {
    let s = sq + 15; if (!(s & 0x88) && bd[s] === (8 | P)) return true;
    s = sq + 17; if (!(s & 0x88) && bd[s] === (8 | P)) return true;
  }
  for (const d of NDIR) { const s = sq + d; if (!(s & 0x88) && bd[s] === (by | N)) return true; }
  for (const d of KDIR) { const s = sq + d; if (!(s & 0x88) && bd[s] === (by | K)) return true; }
  for (const d of BDIR) {
    let s = sq + d;
    while (!(s & 0x88)) { const p = bd[s]; if (p) { if (p === (by | B) || p === (by | Q)) return true; break; } s += d; }
  }
  for (const d of RDIR) {
    let s = sq + d;
    while (!(s & 0x88)) { const p = bd[s]; if (p) { if (p === (by | R) || p === (by | Q)) return true; break; } s += d; }
  }
  return false;
}

function addPromos(out, from, to, cap) {
  for (const pr of [Q, R, B, N]) {
    out.push({ from, to, cap, promo: pr, flag: 0, score: 10000 + VAL[pr] + (cap ? 10 * VAL[cap & 7] : 0) });
  }
}

// flag: 0 normální, 2 dvojkrok pěšce, 3 en passant, 4 malá rošáda, 5 velká rošáda
function gen(capsOnly) {
  const out = [];
  const us = side, them = side ^ 8;
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const p = bd[sq];
    if (!p || (p & 8) !== us) continue;
    const t = p & 7;
    if (t === P) {
      const dir = us ? -16 : 16, promoRank = us ? 0 : 7, startRank = us ? 6 : 1;
      const to = sq + dir;
      if (!(to & 0x88) && !bd[to]) {
        if ((to >> 4) === promoRank) addPromos(out, sq, to, 0);
        else if (!capsOnly) {
          out.push({ from: sq, to, cap: 0, promo: 0, flag: 0, score: 0 });
          const to2 = to + dir;
          if ((sq >> 4) === startRank && !bd[to2]) out.push({ from: sq, to: to2, cap: 0, promo: 0, flag: 2, score: 0 });
        }
      }
      for (const d of [dir - 1, dir + 1]) {
        const c = sq + d;
        if (c & 0x88) continue;
        const q = bd[c];
        if (q && (q & 8) === them) {
          if ((c >> 4) === promoRank) addPromos(out, sq, c, q);
          else out.push({ from: sq, to: c, cap: q, promo: 0, flag: 0, score: 10 * VAL[q & 7] - 100 + 1000 });
        } else if (c === ep) {
          out.push({ from: sq, to: c, cap: them | P, promo: 0, flag: 3, score: 1900 });
        }
      }
      continue;
    }
    const slide = SLIDE[t];
    for (const d of DIRS[t]) {
      let to = sq + d;
      while (!(to & 0x88)) {
        const q = bd[to];
        if (q) {
          if ((q & 8) === them) out.push({ from: sq, to, cap: q, promo: 0, flag: 0, score: 10 * VAL[q & 7] - VAL[t] + 1000 });
          break;
        }
        if (!capsOnly) out.push({ from: sq, to, cap: 0, promo: 0, flag: 0, score: 0 });
        if (!slide) break;
        to += d;
      }
    }
    if (t === K && !capsOnly) {
      if (us === 0 && sq === 4) {
        if ((castle & 1) && !bd[5] && !bd[6] && bd[7] === R && !attacked(4, 8) && !attacked(5, 8) && !attacked(6, 8))
          out.push({ from: 4, to: 6, cap: 0, promo: 0, flag: 4, score: 50 });
        if ((castle & 2) && !bd[3] && !bd[2] && !bd[1] && bd[0] === R && !attacked(4, 8) && !attacked(3, 8) && !attacked(2, 8))
          out.push({ from: 4, to: 2, cap: 0, promo: 0, flag: 5, score: 40 });
      } else if (us === 8 && sq === 116) {
        if ((castle & 4) && !bd[117] && !bd[118] && bd[119] === (8 | R) && !attacked(116, 0) && !attacked(117, 0) && !attacked(118, 0))
          out.push({ from: 116, to: 118, cap: 0, promo: 0, flag: 4, score: 50 });
        if ((castle & 8) && !bd[115] && !bd[114] && !bd[113] && bd[112] === (8 | R) && !attacked(116, 0) && !attacked(115, 0) && !attacked(114, 0))
          out.push({ from: 116, to: 114, cap: 0, promo: 0, flag: 5, score: 40 });
      }
    }
  }
  return out;
}

function make(m) {
  hist.push({ m, castle, ep, k0: kings[0], k1: kings[1] });
  const p = bd[m.from];
  bd[m.to] = m.promo ? (side | m.promo) : p;
  bd[m.from] = 0;
  if (m.flag === 3) bd[m.to + (side ? 16 : -16)] = 0;
  else if (m.flag === 4) { bd[m.from + 1] = bd[m.from + 3]; bd[m.from + 3] = 0; }
  else if (m.flag === 5) { bd[m.from - 1] = bd[m.from - 4]; bd[m.from - 4] = 0; }
  if ((p & 7) === K) kings[side ? 1 : 0] = m.to;
  ep = m.flag === 2 ? (m.from + m.to) >> 1 : -1;
  castle &= CMASK[m.from] & CMASK[m.to];
  side ^= 8;
}

function unmake() {
  const h = hist.pop(), m = h.m;
  side ^= 8;
  castle = h.castle; ep = h.ep; kings[0] = h.k0; kings[1] = h.k1;
  bd[m.from] = m.promo ? (side | P) : bd[m.to];
  if (m.flag === 3) { bd[m.to] = 0; bd[m.to + (side ? 16 : -16)] = m.cap; }
  else bd[m.to] = m.cap;
  if (m.flag === 4) { bd[m.from + 3] = bd[m.from + 1]; bd[m.from + 1] = 0; }
  else if (m.flag === 5) { bd[m.from - 4] = bd[m.from - 1]; bd[m.from - 1] = 0; }
}

// Po make(): byl tah nelegální (vlastní král v šachu)?
const leftInCheck = () => attacked(kings[side ? 0 : 1], side);
const inCheck = () => attacked(kings[side ? 1 : 0], side ^ 8);

function evaluate() {
  let s = 0;
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const p = bd[sq];
    if (!p) continue;
    const t = p & 7, r = sq >> 4, f = sq & 7;
    if (p & 8) s -= VAL[t] + PST[t][r * 8 + f];
    else s += VAL[t] + PST[t][(7 - r) * 8 + f];
  }
  return side ? -s : s;
}

const INF = 1e9, MATE = 100000;
const TIMEOUT = { timeout: true };
let deadline = 0, nodes = 0;

function tick() {
  if ((++nodes & 2047) === 0 && Date.now() > deadline) throw TIMEOUT;
}

function quiesce(alpha, beta, qd) {
  tick();
  const stand = evaluate();
  if (stand >= beta) return stand;
  if (stand > alpha) alpha = stand;
  if (qd === 0) return stand;
  const ms = gen(true).sort((a, b) => b.score - a.score);
  for (const m of ms) {
    make(m);
    if (leftInCheck()) { unmake(); continue; }
    const s = -quiesce(-beta, -alpha, qd - 1);
    unmake();
    if (s >= beta) return s;
    if (s > alpha) alpha = s;
  }
  return alpha;
}

function negamax(depth, alpha, beta, ply) {
  const chk = inCheck();
  if (chk && ply < 30) depth++; // prodloužení při šachu
  if (depth <= 0) return quiesce(alpha, beta, 6);
  tick();
  const ms = gen(false).sort((a, b) => b.score - a.score);
  let legal = 0, best = -INF;
  for (const m of ms) {
    make(m);
    if (leftInCheck()) { unmake(); continue; }
    legal++;
    const s = -negamax(depth - 1, -beta, -alpha, ply + 1);
    unmake();
    if (s > best) best = s;
    if (s > alpha) alpha = s;
    if (alpha >= beta) break;
  }
  if (!legal) return chk ? -MATE + ply : 0;
  return best;
}

function legalMoves() {
  const out = [];
  for (const m of gen(false)) { make(m); if (!leftInCheck()) out.push(m); unmake(); }
  return out;
}

function think(fen, level, maxTime) {
  const L = { ...(typeof level === 'object' && level ? level : LEVELS[level] || LEVELS[1]) };
  if (maxTime) L.time = Math.max(50, Math.min(L.time, maxTime));
  loadFen(fen);
  const root = legalMoves();
  if (!root.length) return null;
  if (Math.random() < L.blunder) return root[(Math.random() * root.length) | 0];

  root.sort((a, b) => b.score - a.score);
  deadline = Date.now() + L.time;
  nodes = 0;
  // Tahy do best − slack musí mít přesné skóre: z nich se pak náhodně / podle stylu vybírá.
  // Horší tahy stačí odříznout (jejich skóre je jen horní mez), jinak by vypadaly skoro jako nejlepší.
  const styledBot = L.style && L.style !== 'balanced';
  const slack = L.margin + (styledBot ? (L.style === 'chaotic' ? 90 : 35) : 0);
  let completed = null;

  for (let d = 1; d <= L.depth; d++) {
    try {
      const res = [];
      let best = -INF;
      for (const m of root) {
        make(m);
        const a = best === -INF ? -INF : best - slack - 1;
        const s = -negamax(d - 1, -INF, -a, 1);
        unmake();
        res.push({ m, s });
        if (s > best) best = s;
      }
      completed = res;
      res.sort((x, y) => y.s - x.s);
      root.length = 0;
      root.push(...res.map(x => x.m));
      if (best > MATE - 1000) break; // našel mat
    } catch (e) {
      if (e !== TIMEOUT) throw e;
      while (hist.length) unmake();
      break;
    }
  }

  if (!completed) return root[0];
  const best = Math.max(...completed.map(x => x.s));
  const margin = best > MATE - 1000 ? 0 : L.margin;
  if (styledBot && best <= MATE - 1000) return styled(completed, best, margin, L.style);
  const cands = completed.filter(x => x.s >= best - margin);
  return cands[(Math.random() * cands.length) | 0].m;
}

// Styl hry: z tahů, které jsou skoro stejně dobré (do margin + 35 cp), vybere ten, který sedí povaze bota
const dist = (a, b) => Math.max(Math.abs((a >> 4) - (b >> 4)), Math.abs((a & 7) - (b & 7)));
function styleBonus(m, st) {
  const me = side, fwd = me === 0 ? (m.to >> 4) - (m.from >> 4) : (m.from >> 4) - (m.to >> 4);
  const t = bd[m.from] & 7, capV = m.cap ? VAL[m.cap & 7] : 0;
  const enemyK = kings[me ? 0 : 1], myK = kings[me];
  make(m); const chk = inCheck(); unmake();
  const f = m.to & 7, r = m.to >> 4, center = 3.5 - Math.max(Math.abs(f - 3.5), Math.abs(r - 3.5));
  switch (st) {
    case 'aggressive': return (chk ? 45 : 0) + capV * 0.08 + fwd * 8 + (7 - dist(m.to, enemyK)) * 6 + (t === Q && fwd > 0 ? 10 : 0);
    case 'defensive': return -Math.max(0, fwd) * 6 + (7 - dist(m.to, myK)) * 6 + (m.cap ? 15 : 0) + (m.flag >= 4 ? 40 : 0) - (t === P && dist(m.from, myK) <= 1 ? 25 : 0);
    case 'positional': return center * 6 + (t === N || t === B ? ((m.from >> 4) === (me ? 7 : 0) ? 20 : 0) : 0) + (m.flag >= 4 ? 30 : 0) + (t === Q && hist.length < 20 ? -20 : 0);
    case 'tactical': return (chk ? 30 : 0) + capV * 0.12 + (m.promo ? 50 : 0);
    case 'chaotic': return Math.random() * 120 + (t === K ? 15 : 0) + (t === P && (m.to & 7) % 7 === 0 ? 20 : 0);
    // povahy: gambity (pěšci dopředu a vývoj na začátku), výměny, lov na krále, pěšci, dáma
    case 'gambit': return (hist.length < 24 && t === P && fwd > 0 ? 30 : 0) + (chk ? 25 : 0) + fwd * 5 + ((t === N || t === B) && (m.from >> 4) === (me ? 7 : 0) ? 20 : 0);
    case 'trader': return m.cap ? 40 + (VAL[t] <= capV + 50 ? 35 : 0) : 0;
    case 'kinghunter': return (7 - dist(m.to, enemyK)) * 12 + (chk ? 60 : 0);
    case 'pawns': return t === P ? 35 + Math.max(0, fwd) * 10 : 0;
    case 'queen': return (t === Q ? 45 : 0) + (chk ? 15 : 0);
  }
  return 0;
}
function styled(completed, best, margin, st) {
  const cands = completed.filter(x => x.s >= best - margin - (st === 'chaotic' ? 90 : 35));
  let pick = cands[0], top = -INF;
  for (const c of cands) {
    const v = c.s + styleBonus(c.m, st) + Math.random() * (margin * 0.6 + 8);
    if (v > top) { top = v; pick = c; }
  }
  return pick.m;
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function') {
  self.onmessage = e => {
    const { id, fen, level, maxTime } = e.data;
    const m = think(fen, level, maxTime);
    let move = null;
    if (m) {
      move = { from: sqName(m.from), to: sqName(m.to) };
      if (m.promo) move.promotion = ' pnbrqk'[m.promo];
    }
    self.postMessage({ id, move });
  };
}
