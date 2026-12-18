// engines.js – jednotné rozhraní pro vestavěný engine a Stockfish

export const SF_URL = 'https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js';

export const ENGINES = {
  builtin: {
    title: 'Vestavěný',
    levels: [
      { name: 'Začátečník', elo: '~400' },
      { name: 'Lehký', elo: '~700' },
      { name: 'Střední', elo: '~1000' },
      { name: 'Těžký', elo: '~1300' },
    ],
  },
  online: {
    title: 'Online',
    levels: [{ name: 'Online', elo: '' }],
  },
  human: {
    title: 'Dva hráči',
    levels: [{ name: 'Dva hráči', elo: '' }],
  },
  stockfish: {
    title: 'Stockfish',
    // podobně jako úrovně počítače na lichess.org
    levels: [
      { name: 'Úroveň 1', elo: '~800',  skill: 0,  depth: 1,  time: 50 },
      { name: 'Úroveň 2', elo: '~1100', skill: 3,  depth: 1,  time: 100 },
      { name: 'Úroveň 3', elo: '~1400', skill: 6,  depth: 2,  time: 150 },
      { name: 'Úroveň 4', elo: '~1700', skill: 10, depth: 3,  time: 200 },
      { name: 'Úroveň 5', elo: '~2000', skill: 14, depth: 5,  time: 300 },
      { name: 'Úroveň 6', elo: '~2300', skill: 16, depth: 8,  time: 500 },
      { name: 'Úroveň 7', elo: '~2600', skill: 18, depth: 13, time: 1000 },
      { name: 'Úroveň 8', elo: '~3000', skill: 20, depth: 22, time: 2500 },
    ],
  },
};

class BuiltinEngine {
  constructor() {
    this.w = new Worker('engine.js');
    this.id = 0;
    this.waiting = new Map();
    this.w.onmessage = e => {
      const res = this.waiting.get(e.data.id);
      if (res) { this.waiting.delete(e.data.id); res(e.data.move); }
    };
  }
  bestMove(fen, level, maxTime) {
    return new Promise(res => {
      const id = ++this.id;
      this.waiting.set(id, res);
      this.w.postMessage({ id, fen, level, maxTime });
    });
  }
}

class StockfishEngine {
  constructor() { this.queue = Promise.resolve(); this.listeners = []; }

  init() {
    if (!this.ready) {
      this.ready = (async () => {
        // Skript stáhneme přes fetch, aby ho service worker uložil pro offline použití
        const code = await (await fetch(SF_URL)).text();
        this.w = new Worker(URL.createObjectURL(new Blob([code], { type: 'application/javascript' })));
        this.w.onmessage = e => {
          const line = typeof e.data === 'string' ? e.data : '';
          for (const l of [...this.listeners]) l(line);
        };
        this.send('uci');
        await this.waitFor(l => l === 'uciok');
        this.send('isready');
        await this.waitFor(l => l === 'readyok');
      })();
      this.ready.catch(() => { this.ready = null; });
    }
    return this.ready;
  }
  send(cmd) { this.w.postMessage(cmd); }
  waitFor(pred) {
    return new Promise(res => {
      const f = l => { if (pred(l)) { this.listeners.splice(this.listeners.indexOf(f), 1); res(l); } };
      this.listeners.push(f);
    });
  }
  bestMove(fen, level, maxTime) {
    // požadavky řadíme za sebe, aby se odpovědi nepomíchaly
    const run = async () => {
      await this.init();
      const L = ENGINES.stockfish.levels[level] || ENGINES.stockfish.levels[3];
      const t = Math.max(30, Math.round(Math.min(L.time, maxTime ?? Infinity)));
      this.send(`setoption name Skill Level value ${L.skill}`);
      this.send(`position fen ${fen}`);
      this.send(`go depth ${L.depth} movetime ${t}`);
      const line = await this.waitFor(l => l.startsWith('bestmove'));
      const uci = line.split(' ')[1];
      if (!uci || uci === '(none)') return null;
      const mv = { from: uci.slice(0, 2), to: uci.slice(2, 4) };
      if (uci[4]) mv.promotion = uci[4];
      return mv;
    };
    const p = this.queue.then(run);
    this.queue = p.catch(() => {});
    return p;
  }

  // Ohodnocení pozice plnou silou. Vrací skóre z pohledu strany na tahu, nejlepší tah (UCI)
  // a skóre druhého nejlepšího tahu (second), podle kterého se pozná „jediný dobrý tah“.
  analyze(fen, { depth = 13, time = 700 } = {}) {
    const run = async () => {
      await this.init();
      const pv = { 1: { cp: 0, mate: null }, 2: null };
      let pvLine = [];
      const onInfo = l => {
        const m = l.match(/ score (cp|mate) (-?\d+)/);
        if (!l.startsWith('info') || !m || / (upper|lower)bound/.test(l)) return;
        const k = +(l.match(/ multipv (\d+)/)?.[1] || 1);
        if (k > 2) return;
        pv[k] = m[1] === 'cp' ? { cp: +m[2], mate: null } : { cp: 0, mate: +m[2] };
        const pvm = l.match(/ pv (.+)$/);
        if (k === 1 && pvm) pvLine = pvm[1].trim().split(/\s+/).slice(0, 12);
      };
      this.listeners.push(onInfo);
      this.send('setoption name Skill Level value 20');
      this.send('setoption name MultiPV value 2');
      this.send(`position fen ${fen}`);
      this.send(`go depth ${depth} movetime ${time}`);
      const line = await this.waitFor(l => l.startsWith('bestmove'));
      this.listeners.splice(this.listeners.indexOf(onInfo), 1);
      this.send('setoption name MultiPV value 1');
      const best = line.split(' ')[1];
      return { ...pv[1], second: pv[2], best: best && best !== '(none)' ? best : null, line: pvLine };
    };
    const p = this.queue.then(run);
    this.queue = p.catch(() => {});
    return p;
  }
}

const instances = {};
// 'analysis' = samostatný Stockfish pro rozbor, aby se nepletl se soupeřem
export function getEngine(kind) {
  if (!instances[kind]) instances[kind] = kind === 'builtin' ? new BuiltinEngine() : new StockfishEngine();
  return instances[kind];
}
