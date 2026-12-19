// engines.js – jednotné rozhraní pro vestavěný engine a Stockfish

export const SF_URL = 'https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js';
// Silný Stockfish 17.1 (NNUE, WebAssembly) přímo v aplikaci – pro rozbor a analýzu
export const SF17_URL = 'sf/stockfish-17.1-lite-single-03e3232.js';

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
  // Boti: postavičky s vlastní silou a stylem. Slabší hrají vestavěným enginem (bez stahování), silnější Stockfishem.
  // p = parametry síly: vestavěný {depth, time, margin, blunder, style}, Stockfish {skill, depth, time, contempt}
  // face = kreslený avatar, hlášky: hi (začátek), oops (soupeř udělal chybu), hurt (bot přišel o figurku), check, win, lose
  bot: {
    title: 'Bot',
    levels: [
      { name: 'Pepík', elo: '~250', tier: 'Začátečník', color: '#7cc4f5', style: 'chaotic', use: 'builtin', p: { depth: 1, time: 300, margin: 600, blunder: 0.55, style: 'chaotic' },
        face: { skin: '#f6cfa8', hair: 'spiky', hc: '#7a4a24', extra: 'freckles' },
        about: 'Šachy hraje teprve týden. Figurky ještě občas plete.', hi: 'Ahoj! Já jsem Pepík. Tak co, zahrajem si?',
        oops: 'Jé, to můžu vzít? Tak jo!', hurt: 'Ajaj, kam zmizela moje figurka?', check: 'Šach! Ehm… je to šach, že jo?',
        win: 'Jé, já vyhrál?! To řeknu mámě!', lose: 'Gratuluju! Ty jsi fakt dobrej.' },
      { name: 'Bára', elo: '~400', tier: 'Začátečník', color: '#f5a3c7', style: 'aggressive', use: 'builtin', p: { depth: 1, time: 400, margin: 300, blunder: 0.3, style: 'aggressive' },
        face: { skin: '#f3c39b', hair: 'long', hc: '#e8c35a', extra: 'bow' },
        about: 'Ráda útočí dámou, i když to není vždycky nejlepší nápad.', hi: 'Ahoj, já jsem Bára. Hlavně ať je to zábava!',
        oops: 'Hihi, děkuju za dárek!', hurt: 'Hej! To byla moje oblíbená figurka.', check: 'Šach! Utíkej, králi!',
        win: 'Hurá, výhra! Dáme odvetu?', lose: 'Dobrá partie! Příště tě dostanu.' },
      { name: 'Honzík', elo: '~550', tier: 'Začátečník', color: '#9be08a', style: 'tactical', use: 'builtin', p: { depth: 2, time: 500, margin: 150, blunder: 0.18, style: 'tactical' },
        face: { skin: '#f1c7a1', hair: 'cap', hc: '#c0502a', cap: '#3a7bd5' },
        about: 'Zná pravidla a pár pastí. Když něco visí, sebere to.', hi: 'Čau! Doufám, že mi nenecháš nic viset.',
        oops: 'Viselo to. Já to říkal!', hurt: 'Sakra, to jsem přehlídl.', check: 'Šach! Kam teď?',
        win: 'Mám tě! Dávej pozor na figurky.', lose: 'Ty jo, to bylo dobrý.' },
      { name: 'Kája', elo: '~700', tier: 'Pokročilý začátečník', color: '#ffd166', style: 'aggressive', use: 'builtin', p: { depth: 2, time: 800, margin: 70, blunder: 0.1, style: 'aggressive' },
        face: { skin: '#c98e62', hair: 'curly', hc: '#2b1d14', extra: 'headband' },
        about: 'Hraje šachy po škole s kamarády. Rychle vyvíjí figurky a jde dopředu.', hi: 'Ahoj, jsem Kája. Hraju rychle, tak se nediv!',
        oops: 'Bum! Tohle beru.', hurt: 'Au. Tak jo, jedem dál.', check: 'Šach! A jde se na krále!',
        win: 'Výhra! Šlo ti to ale dobře.', lose: 'No jo, tentokrát jsi lepší ty.' },
      { name: 'Ema', elo: '~850', tier: 'Pokročilý začátečník', color: '#c3a6ff', style: 'positional', use: 'builtin', p: { depth: 3, time: 1200, margin: 50, blunder: 0.05, style: 'positional' },
        face: { skin: '#f4d2b4', hair: 'bun', hc: '#8b5a2b', glasses: true },
        about: 'Chodí do šachového kroužku a učí se zahájení. Ráda ovládá střed.', hi: 'Dobrý den! Zkusím na vás svoje nové zahájení.',
        oops: 'Tohle nám v kroužku říkali, že se nemá dělat.', hurt: 'Hmm, to si musím zapsat.', check: 'Šach.',
        win: 'Kroužek se vyplácí! Díky za hru.', lose: 'Výborně zahráno, musím ještě trénovat.' },
      { name: 'Radek', elo: '~1000', tier: 'Středně pokročilý', color: '#ff9f6b', style: 'defensive', use: 'builtin', p: { depth: 3, time: 2000, margin: 20, blunder: 0, style: 'defensive' },
        face: { skin: '#eab68d', hair: 'short', hc: '#3b2a1e', beard: '#3b2a1e' },
        about: 'Klubový hráč, který hlídá krále, rád vyměňuje a hraje do koncovky.', hi: 'Zdravím. Hraju pevně, chyby si budeš muset vynutit.',
        oops: 'To se v klubu neodpouští.', hurt: 'Nevadí, koncovka rozhodne.', check: 'Šach. Klidně.',
        win: 'Koncovka rozhodla. Díky za partii.', lose: 'Pěkně jsi mě přehrál.' },
      { name: 'Lucie', elo: '~1150', tier: 'Středně pokročilý', color: '#5ad1c4', style: 'tactical', use: 'builtin', p: { depth: 4, time: 3000, margin: 10, blunder: 0, style: 'tactical' },
        face: { skin: '#f0c8a6', hair: 'long', hc: '#1d1a1a' },
        about: 'Taktička. Hledá vidličky, vazby a odtažné šachy.', hi: 'Ahoj! Pozor na vidličky, ty mám nejradši.',
        oops: 'A je to tady – taktika!', hurt: 'Pěkný úder. Tohle jsem neviděla.', check: 'Šach! A co teprve příští tah…',
        win: 'Taktika rozhoduje! Dobrá hra.', lose: 'Tohle jsem neviděla. Klobouk dolů!' },
      { name: 'Tomáš', elo: '~1300', tier: 'Středně pokročilý', color: '#8fb3ff', style: 'positional', use: 'builtin', p: { depth: 6, time: 5000, margin: 0, blunder: 0, style: 'positional' },
        face: { skin: '#f5d0b0', hair: 'short', hc: '#d9b45a', glasses: true },
        about: 'Počítá varianty, hraje pozičně a nerad dává něco zadarmo.', hi: 'Dobrý den. Přemýšlím déle, tak vydrž.',
        oops: 'Tohle jsem si spočítal.', hurt: 'Hm. Tuhle variantu jsem podcenil.', check: 'Šach.',
        win: 'Všechno jsem si spočítal. Díky!', lose: 'Gratuluji, tohle bylo silné.' },
      { name: 'Klára', elo: '~1450', tier: 'Pokročilý', color: '#ff7a8a', style: 'positional', use: 'stockfish', p: { skill: 5, depth: 2, time: 150, contempt: 0 },
        face: { skin: '#f2c6a2', hair: 'bob', hc: '#b5432f' },
        about: 'Hraje turnaje a má dobrý cit pro pozici. Pomalu tě svírá.', hi: 'Ahoj. Uvidíme, jak si poradíš se strategií.',
        oops: 'Tahle slabina se ti nevyplatí.', hurt: 'Dobře ty. Ale pozice je pořád moje.', check: 'Šach.',
        win: 'Pozice mi seděla. Dobrá hra!', lose: 'Silný výkon, gratuluju.' },
      { name: 'Viktor', elo: '~1600', tier: 'Pokročilý', color: '#b98a5e', style: 'aggressive', use: 'stockfish', p: { skill: 8, depth: 3, time: 200, contempt: 80 },
        face: { skin: '#e0a87e', hair: 'spiky', hc: '#151515', beard: '#151515', stubble: true },
        about: 'Agresivní útočník. Remízy nesnáší a jde vždycky na krále.', hi: 'Připrav se na útok na krále!',
        oops: 'Ha! Útok pokračuje!', hurt: 'Oběť! Teda… tak nějak.', check: 'ŠACH! Tvůj král se potí.',
        win: 'Útok prošel! Díky za partii.', lose: 'Ubránil ses. Respekt!' },
      { name: 'Petra', elo: '~1800', tier: 'Expert', color: '#a0d468', style: 'tactical', use: 'stockfish', p: { skill: 11, depth: 4, time: 250, contempt: 24 },
        face: { skin: '#f3cfae', hair: 'bun', hc: '#5a3a22', glasses: true },
        about: 'Trenérka mládeže. Trestá každou nepřesnost.', hi: 'Dobrý den, ukažte, co umíte.',
        oops: 'Tohle bych svým žákům nedovolila.', hurt: 'Výborně, přesně tak se to má hrát.', check: 'Šach. Promyslete obranu.',
        win: 'Dobrý pokus. Rozbor vám ukáže, kde to uteklo.', lose: 'Výborně! Z vás něco bude.' },
      { name: 'Ondřej', elo: '~2000', tier: 'Expert', color: '#4fc1e9', style: 'defensive', use: 'stockfish', p: { skill: 14, depth: 5, time: 300, contempt: -20 },
        face: { skin: '#eebd96', hair: 'short', hc: '#6d4c33', beard: '#6d4c33' },
        about: 'Kandidát mistra. Trpělivý obránce, který čeká na tvou chybu.', hi: 'Zdravím. Bude to dlouhá a pečlivá partie.',
        oops: 'Na tohle jsem čekal.', hurt: 'Zajímavé. Bráním se dál.', check: 'Šach.',
        win: 'Díky za hru. Přesnost rozhodla.', lose: 'Tohle se mi nestává často. Gratuluji!' },
      { name: 'Magda', elo: '~2200', tier: 'Mistr', color: '#ec87c0', style: 'aggressive', use: 'stockfish', p: { skill: 15, depth: 7, time: 400, contempt: 70 },
        face: { skin: '#d79b72', hair: 'curly', hc: '#7a1f3d' },
        about: 'Mezinárodní mistryně. Hraje ostré varianty a jde do rizika.', hi: 'Ahoj. Doufám, že máš připravené zahájení.',
        oops: 'Tohle v ostré pozici neprojde.', hurt: 'Odvážné! To se mi líbí.', check: 'Šach – a ještě nekončím.',
        win: 'Hezky jsi bojoval. Díky!', lose: 'Skvělá partie, opravdu.' },
      { name: 'Karel', elo: '~2400', tier: 'Mistr', color: '#ffce54', style: 'defensive', use: 'stockfish', p: { skill: 17, depth: 10, time: 700, contempt: -10 },
        face: { skin: '#f0c9a8', hair: 'bald', hc: '#c9c9c9', beard: '#d8d8d8', glasses: true },
        about: 'Velmistr ze staré školy. Klasické šachy, pevná obrana, žádné riziko.', hi: 'Dobrý den. Začněme, pěkně postaru.',
        oops: 'Za mých mladých let by to nikdo nezahrál.', hurt: 'Pozoruhodné. Nicméně pozice drží.', check: 'Šach, s dovolením.',
        win: 'Šachy jsou logika. Děkuji za partii.', lose: 'Pozoruhodné! Smekám.' },
      { name: 'Profesor', elo: '~2700', tier: 'Velmistr', color: '#ac92ec', style: 'positional', use: 'stockfish', p: { skill: 19, depth: 14, time: 1200, contempt: 30 },
        face: { skin: '#f2cfb3', hair: 'side', hc: '#e6e6e6', glasses: true, extra: 'mortar' },
        about: 'Šachový profesor. Vidí plány na dvacet tahů dopředu.', hi: 'Vítejte na mé přednášce. Téma: vaše prohra.',
        oops: 'Zapište si: tohle byla chyba.', hurt: 'Ach, výborná poznámka z publika.', check: 'Šach. Viz kapitola sedm.',
        win: 'Lekce skončila. Rozbor doporučuji.', lose: 'Fascinující. Musím přepsat skripta.' },
      { name: 'Titán', elo: '~3000', tier: 'Engine', color: '#ed5565', style: 'balanced', use: 'stockfish', p: { skill: 20, depth: 22, time: 2500, contempt: 24 },
        face: { robot: true },
        about: 'Plná síla Stockfishe. Nejtěžší soupeř v aplikaci.', hi: 'Výpočet zahájen.',
        oops: 'Chyba detekována. Zpracovávám výhodu.', hurt: 'Neočekávaný vstup.', check: 'Šach. Pravděpodobnost úniku klesá.',
        win: 'Výsledek: dle očekávání.', lose: 'Chyba v systému?! To je nemožné.' },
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
        if (this.modern) {
          try { this.w = new Worker(SF17_URL); await this.handshake(30000); return; }
          catch { this.w?.terminate(); this.listeners = []; this.v = 10; }   // starý prohlížeč – záloha
        }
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
  async handshake(ms) {
    this.w.onmessage = e => { const line = typeof e.data === 'string' ? e.data : ''; for (const l of [...this.listeners]) l(line); };
    this.w.onerror = () => {};
    this.send('uci');
    await Promise.race([this.waitFor(l => l === 'uciok'), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
    this.send('setoption name Hash value 32');
    this.send('isready');
    await this.waitFor(l => l === 'readyok');
    this.v = 17;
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
      const L = typeof level === 'object' && level ? level : ENGINES.stockfish.levels[level] || ENGINES.stockfish.levels[3];
      const t = Math.max(30, Math.round(Math.min(L.time, maxTime ?? Infinity)));
      this.send(`setoption name Skill Level value ${L.skill}`);
      this.send(`setoption name Contempt value ${L.contempt ?? 24}`);   // útočný bot se vyhýbá remízám, obranný je bere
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

  // Několik nejlepších tahů v pozici seřazených podle síly (MultiPV), skóre z pohledu strany na tahu
  topMoves(fen, { n = 5, depth = 14, time = 900 } = {}) {
    const run = async () => {
      await this.init();
      const pv = {};
      const onInfo = l => {
        const m = l.match(/ score (cp|mate) (-?\d+)/), pvm = l.match(/ pv (.+)$/);
        if (!l.startsWith('info') || !m || !pvm || / (upper|lower)bound/.test(l)) return;
        const k = +(l.match(/ multipv (\d+)/)?.[1] || 1);
        const line = pvm[1].trim().split(/\s+/).slice(0, 8);
        pv[k] = { uci: line[0], line, cp: m[1] === 'cp' ? +m[2] : 0, mate: m[1] === 'mate' ? +m[2] : null };
      };
      this.listeners.push(onInfo);
      this.send('setoption name Skill Level value 20');
      this.send(`setoption name MultiPV value ${n}`);
      this.send(`position fen ${fen}`);
      this.send(`go depth ${depth} movetime ${time}`);
      await this.waitFor(l => l.startsWith('bestmove'));
      this.listeners.splice(this.listeners.indexOf(onInfo), 1);
      this.send('setoption name MultiPV value 1');
      return Object.keys(pv).sort((a, b) => a - b).map(k => pv[k]);
    };
    const p = this.queue.then(run);
    this.queue = p.catch(() => {});
    return p;
  }
}

const instances = {};
// 'analysis' = samostatný Stockfish pro rozbor, aby se nepletl se soupeřem
export function getEngine(kind) {
  if (kind === 'bot') return BOT;
  if (!instances[kind]) {
    instances[kind] = kind === 'builtin' ? new BuiltinEngine() : new StockfishEngine();
    if (kind === 'analysis') instances[kind].modern = true;
  }
  return instances[kind];
}

// Bot = slabší přes vestavěný engine, silnější přes Stockfish, vždy s vlastní silou
const BOT = {
  bestMove(fen, level, maxTime) {
    const b = ENGINES.bot.levels[level] || ENGINES.bot.levels[0];
    return getEngine(b.use).bestMove(fen, b.p, maxTime);
  },
  init(level) {
    const b = ENGINES.bot.levels[level];
    return b?.use === 'stockfish' ? getEngine('stockfish').init() : Promise.resolve();
  },
};
