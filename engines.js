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
        face: { top: 'tee', shirt: '#e8604c', skin: '#f6cfa8', hair: 'spiky', hc: '#7a4a24', extra: 'freckles' },
        about: 'Šachy hraje teprve týden. Figurky ještě občas plete.', hi: 'Ahoj! Já jsem Pepík. Tak co, zahrajem si?',
        oops: 'Jé, to můžu vzít? Tak jo!', hurt: 'Ajaj, kam zmizela moje figurka?', check: 'Šach! Ehm… je to šach, že jo?',
        win: 'Jé, já vyhrál?! To řeknu mámě!', lose: 'Gratuluju! Ty jsi fakt dobrej.' },
      { name: 'Bára', elo: '~400', tier: 'Začátečník', color: '#f5a3c7', style: 'aggressive', use: 'builtin', p: { depth: 1, time: 400, margin: 300, blunder: 0.3, style: 'aggressive' },
        face: { top: 'tee', shirt: '#6a5acd', skin: '#f3c39b', hair: 'long', hc: '#e8c35a', extra: 'bow' },
        about: 'Ráda útočí dámou, i když to není vždycky nejlepší nápad.', hi: 'Ahoj, já jsem Bára. Hlavně ať je to zábava!',
        oops: 'Hihi, děkuju za dárek!', hurt: 'Hej! To byla moje oblíbená figurka.', check: 'Šach! Utíkej, králi!',
        win: 'Hurá, výhra! Dáme odvetu?', lose: 'Dobrá partie! Příště tě dostanu.' },
      { name: 'Honzík', elo: '~550', tier: 'Začátečník', color: '#9be08a', style: 'tactical', use: 'builtin', p: { depth: 2, time: 500, margin: 150, blunder: 0.18, style: 'tactical' },
        face: { top: 'hoodie', shirt: '#3d9a5a', skin: '#f1c7a1', hair: 'cap', hc: '#c0502a', cap: '#3a7bd5' },
        about: 'Zná pravidla a pár pastí. Když něco visí, sebere to.', hi: 'Čau! Doufám, že mi nenecháš nic viset.',
        oops: 'Viselo to. Já to říkal!', hurt: 'Sakra, to jsem přehlídl.', check: 'Šach! Kam teď?',
        win: 'Mám tě! Dávej pozor na figurky.', lose: 'Ty jo, to bylo dobrý.' },
      { name: 'Kája', elo: '~700', tier: 'Pokročilý začátečník', color: '#ffd166', style: 'aggressive', use: 'builtin', p: { depth: 2, time: 800, margin: 70, blunder: 0.1, style: 'aggressive' },
        face: { top: 'jersey', shirt: '#d94848', skin: '#c98e62', hair: 'curly', hc: '#2b1d14', extra: 'headband' },
        about: 'Hraje šachy po škole s kamarády. Rychle vyvíjí figurky a jde dopředu.', hi: 'Ahoj, jsem Kája. Hraju rychle, tak se nediv!',
        oops: 'Bum! Tohle beru.', hurt: 'Au. Tak jo, jedem dál.', check: 'Šach! A jde se na krále!',
        win: 'Výhra! Šlo ti to ale dobře.', lose: 'No jo, tentokrát jsi lepší ty.' },
      { name: 'Ema', elo: '~850', tier: 'Pokročilý začátečník', color: '#c3a6ff', style: 'positional', use: 'builtin', p: { depth: 3, time: 1200, margin: 50, blunder: 0.05, style: 'positional' },
        face: { top: 'sweater', shirt: '#5b6fd6', skin: '#f4d2b4', hair: 'bun', hc: '#8b5a2b', glasses: true },
        about: 'Chodí do šachového kroužku a učí se zahájení. Ráda ovládá střed.', hi: 'Dobrý den! Zkusím na vás svoje nové zahájení.',
        oops: 'Tohle nám v kroužku říkali, že se nemá dělat.', hurt: 'Hmm, to si musím zapsat.', check: 'Šach.',
        win: 'Kroužek se vyplácí! Díky za hru.', lose: 'Výborně zahráno, musím ještě trénovat.' },
      { name: 'Radek', elo: '~1000', tier: 'Středně pokročilý', color: '#ff9f6b', style: 'defensive', use: 'builtin', p: { depth: 3, time: 2000, margin: 20, blunder: 0, style: 'defensive' },
        face: { top: 'sweater', shirt: '#4a6b3a', skin: '#eab68d', hair: 'short', hc: '#3b2a1e', beard: '#3b2a1e' },
        about: 'Klubový hráč, který hlídá krále, rád vyměňuje a hraje do koncovky.', hi: 'Zdravím. Hraju pevně, chyby si budeš muset vynutit.',
        oops: 'To se v klubu neodpouští.', hurt: 'Nevadí, koncovka rozhodne.', check: 'Šach. Klidně.',
        win: 'Koncovka rozhodla. Díky za partii.', lose: 'Pěkně jsi mě přehrál.' },
      { name: 'Lucie', elo: '~1150', tier: 'Středně pokročilý', color: '#5ad1c4', style: 'tactical', use: 'builtin', p: { depth: 4, time: 3000, margin: 10, blunder: 0, style: 'tactical' },
        face: { top: 'jacket', shirt: '#2f3e55', skin: '#f0c8a6', hair: 'long', hc: '#1d1a1a' },
        about: 'Taktička. Hledá vidličky, vazby a odtažné šachy.', hi: 'Ahoj! Pozor na vidličky, ty mám nejradši.',
        oops: 'A je to tady – taktika!', hurt: 'Pěkný úder. Tohle jsem neviděla.', check: 'Šach! A co teprve příští tah…',
        win: 'Taktika rozhoduje! Dobrá hra.', lose: 'Tohle jsem neviděla. Klobouk dolů!' },
      { name: 'Tomáš', elo: '~1300', tier: 'Středně pokročilý', color: '#8fb3ff', style: 'positional', use: 'builtin', p: { depth: 6, time: 5000, margin: 0, blunder: 0, style: 'positional' },
        face: { top: 'suit', shirt: '#3a4a66', tie: '#c0392b', skin: '#f5d0b0', hair: 'short', hc: '#d9b45a', glasses: true },
        about: 'Počítá varianty, hraje pozičně a nerad dává něco zadarmo.', hi: 'Dobrý den. Přemýšlím déle, tak vydrž.',
        oops: 'Tohle jsem si spočítal.', hurt: 'Hm. Tuhle variantu jsem podcenil.', check: 'Šach.',
        win: 'Všechno jsem si spočítal. Díky!', lose: 'Gratuluji, tohle bylo silné.' },
      { name: 'Klára', elo: '~1450', tier: 'Pokročilý', color: '#ff7a8a', style: 'positional', use: 'stockfish', p: { skill: 5, depth: 2, time: 150, contempt: 0 },
        face: { top: 'jacket', shirt: '#7a2f45', skin: '#f2c6a2', hair: 'bob', hc: '#b5432f' },
        about: 'Hraje turnaje a má dobrý cit pro pozici. Pomalu tě svírá.', hi: 'Ahoj. Uvidíme, jak si poradíš se strategií.',
        oops: 'Tahle slabina se ti nevyplatí.', hurt: 'Dobře ty. Ale pozice je pořád moje.', check: 'Šach.',
        win: 'Pozice mi seděla. Dobrá hra!', lose: 'Silný výkon, gratuluju.' },
      { name: 'Viktor', elo: '~1600', tier: 'Pokročilý', color: '#b98a5e', style: 'aggressive', use: 'stockfish', p: { skill: 8, depth: 3, time: 200, contempt: 80 },
        face: { top: 'jacket', shirt: '#2a2a2a', skin: '#e0a87e', hair: 'spiky', hc: '#151515', beard: '#151515', stubble: true },
        about: 'Agresivní útočník. Remízy nesnáší a jde vždycky na krále.', hi: 'Připrav se na útok na krále!',
        oops: 'Ha! Útok pokračuje!', hurt: 'Oběť! Teda… tak nějak.', check: 'ŠACH! Tvůj král se potí.',
        win: 'Útok prošel! Díky za partii.', lose: 'Ubránil ses. Respekt!' },
      { name: 'Petra', elo: '~1800', tier: 'Expert', color: '#a0d468', style: 'tactical', use: 'stockfish', p: { skill: 11, depth: 4, time: 250, contempt: 24 },
        face: { top: 'suit', shirt: '#4b3b6b', tie: '#e0b040', skin: '#f3cfae', hair: 'bun', hc: '#5a3a22', glasses: true },
        about: 'Trenérka mládeže. Trestá každou nepřesnost.', hi: 'Dobrý den, ukažte, co umíte.',
        oops: 'Tohle bych svým žákům nedovolila.', hurt: 'Výborně, přesně tak se to má hrát.', check: 'Šach. Promyslete obranu.',
        win: 'Dobrý pokus. Rozbor vám ukáže, kde to uteklo.', lose: 'Výborně! Z vás něco bude.' },
      { name: 'Ondřej', elo: '~2000', tier: 'Expert', color: '#4fc1e9', style: 'defensive', use: 'stockfish', p: { skill: 14, depth: 5, time: 300, contempt: -20 },
        face: { top: 'sweater', shirt: '#7a5230', skin: '#eebd96', hair: 'short', hc: '#6d4c33', beard: '#6d4c33' },
        about: 'Kandidát mistra. Trpělivý obránce, který čeká na tvou chybu.', hi: 'Zdravím. Bude to dlouhá a pečlivá partie.',
        oops: 'Na tohle jsem čekal.', hurt: 'Zajímavé. Bráním se dál.', check: 'Šach.',
        win: 'Díky za hru. Přesnost rozhodla.', lose: 'Tohle se mi nestává často. Gratuluji!' },
      { name: 'Magda', elo: '~2200', tier: 'Mistr', color: '#ec87c0', style: 'aggressive', use: 'stockfish', p: { skill: 15, depth: 7, time: 400, contempt: 70 },
        face: { top: 'suit', shirt: '#1f1f2a', tie: '#c2185b', skin: '#d79b72', hair: 'curly', hc: '#7a1f3d' },
        about: 'Mezinárodní mistryně. Hraje ostré varianty a jde do rizika.', hi: 'Ahoj. Doufám, že máš připravené zahájení.',
        oops: 'Tohle v ostré pozici neprojde.', hurt: 'Odvážné! To se mi líbí.', check: 'Šach – a ještě nekončím.',
        win: 'Hezky jsi bojoval. Díky!', lose: 'Skvělá partie, opravdu.' },
      { name: 'Karel', elo: '~2400', tier: 'Mistr', color: '#ffce54', style: 'defensive', use: 'stockfish', p: { skill: 17, depth: 10, time: 700, contempt: -10 },
        face: { top: 'suit', shirt: '#55606e', tie: '#2e7d32', skin: '#f0c9a8', hair: 'bald', hc: '#c9c9c9', beard: '#d8d8d8', glasses: true },
        about: 'Velmistr ze staré školy. Klasické šachy, pevná obrana, žádné riziko.', hi: 'Dobrý den. Začněme, pěkně postaru.',
        oops: 'Za mých mladých let by to nikdo nezahrál.', hurt: 'Pozoruhodné. Nicméně pozice drží.', check: 'Šach, s dovolením.',
        win: 'Šachy jsou logika. Děkuji za partii.', lose: 'Pozoruhodné! Smekám.' },
      { name: 'Profesor', elo: '~2700', tier: 'Velmistr', color: '#ac92ec', style: 'positional', use: 'stockfish', p: { skill: 19, depth: 14, time: 1200, contempt: 30 },
        face: { top: 'suit', shirt: '#3b2f2a', tie: '#8e2430', skin: '#f2cfb3', hair: 'side', hc: '#e6e6e6', glasses: true, extra: 'mortar' },
        about: 'Šachový profesor. Vidí plány na dvacet tahů dopředu.', hi: 'Vítejte na mé přednášce. Téma: vaše prohra.',
        oops: 'Zapište si: tohle byla chyba.', hurt: 'Ach, výborná poznámka z publika.', check: 'Šach. Viz kapitola sedm.',
        win: 'Lekce skončila. Rozbor doporučuji.', lose: 'Fascinující. Musím přepsat skripta.' },
      { name: 'Titán', elo: '~3000', tier: 'Engine', color: '#ed5565', style: 'balanced', use: 'stockfish', p: { skill: 20, depth: 22, time: 2500, contempt: 24 },
        face: { robot: true },
        about: 'Plná síla Stockfishe. Nejtěžší soupeř v aplikaci.', hi: 'Výpočet zahájen.',
        oops: 'Chyba detekována. Zpracovávám výhodu.', hurt: 'Neočekávaný vstup.', check: 'Šach. Pravděpodobnost úniku klesá.',
        win: 'Výsledek: dle očekávání.', lose: 'Chyba v systému?! To je nemožné.' },
      // Noví boti jsou na konci: pořadí = číslo bota v uložených partiích a bilancích, proto se nesmí měnit. Výběr je řadí podle síly.
      { name: 'Matýsek', elo: '~325', tier: 'Začátečník', color: '#ffb385', style: 'defensive', use: 'builtin', p: { depth: 1, time: 350, margin: 450, blunder: 0.42, style: 'defensive' },
        face: { top: 'hoodie', shirt: '#4a90d9', skin: '#f7d3b0', hair: 'short', hc: '#e0b060', extra: 'freckles' },
        about: 'Schovává krále do rohu a doufá, že si ho nikdo nevšimne.', hi: 'Ahoj, já jsem Matýsek. Hlavně mi neber krále!',
        oops: 'Ty jsi mi to nechal? Díky!', hurt: 'Jejda. Tu jsem potřeboval.', check: 'Šach! Ups, to jsem nechtěl tak nahlas.',
        win: 'Já fakt vyhrál? Super!', lose: 'Gratuluju, hrál jsi líp.' },
      { name: 'Verča', elo: '~475', tier: 'Začátečník', color: '#b7e4c7', style: 'positional', use: 'builtin', p: { depth: 2, time: 450, margin: 220, blunder: 0.24, style: 'positional' },
        face: { top: 'sweater', shirt: '#e07a5f', skin: '#efc3a0', hair: 'pony', hc: '#5a3825' },
        about: 'Učí se zahájení z videí. První tahy hraje skoro jako mistr, pak improvizuje.', hi: 'Čau, jsem Verča. Viděla jsem na to video!',
        oops: 'Tohle ve videu nebylo, ale beru!', hurt: 'Hm, tohle jsem neměla.', check: 'Šach! Tak tohle umím.',
        win: 'Vyhrála jsem! Video fungovalo.', lose: 'Dobrá hra. Pustím si další díl.' },
      { name: 'Filip', elo: '~625', tier: 'Pokročilý začátečník', color: '#9ad0ec', style: 'defensive', use: 'builtin', p: { depth: 2, time: 650, margin: 110, blunder: 0.14, style: 'defensive' },
        face: { top: 'jersey', shirt: '#2a6f97', skin: '#d9a47c', hair: 'parted', hc: '#2b1d14' },
        about: 'Hraje opatrně a čeká, až uděláš chybu ty.', hi: 'Ahoj, jsem Filip. Nikam nespěchám.',
        oops: 'Vidíš? Stačilo počkat.', hurt: 'Au. To bolelo.', check: 'Šach. Pomalu, ale jistě.',
        win: 'Trpělivost se vyplácí.', lose: 'Dobře ty. Byl jsi trpělivější.' },
      { name: 'Nikola', elo: '~775', tier: 'Pokročilý začátečník', color: '#f4a261', style: 'tactical', use: 'builtin', p: { depth: 3, time: 1000, margin: 60, blunder: 0.08, style: 'tactical' },
        face: { top: 'hoodie', shirt: '#264653', skin: '#c68a5e', hair: 'afro', hc: '#1a1412', extra: 'earring' },
        about: 'Řeší úlohy každý den. Vidí vidličky, které ty ne.', hi: 'Ahoj, Nikola. Mám ráda vidličky.',
        oops: 'Tahle vidlička byla moje!', hurt: 'Hm, tohle mi uteklo.', check: 'Šach! A co dál?',
        win: 'Úloha vyřešena.', lose: 'Pěkně! Tohle si uložím jako úlohu.' },
      { name: 'Jirka', elo: '~925', tier: 'Pokročilý začátečník', color: '#e9c46a', style: 'aggressive', use: 'builtin', p: { depth: 3, time: 1600, margin: 35, blunder: 0.025, style: 'aggressive' },
        face: { top: 'tee', shirt: '#1d3557', skin: '#f0c19c', hair: 'mohawk', hc: '#c1121f' },
        about: 'Hraje bleskovky v parku. Útočí, i když nemá čím.', hi: 'Čau, Jirka. Jdeme na to, žádný čekání!',
        oops: 'Díky, beru to a jdu dál!', hurt: 'Nevadí, mám dalších patnáct figurek.', check: 'Šach! Utíkej!',
        win: 'Rychle a zběsile. Jak to mám rád.', lose: 'Ty jo, ubránil ses. Respekt.' },
      { name: 'Alena', elo: '~1075', tier: 'Středně pokročilý', color: '#cdb4db', style: 'positional', use: 'builtin', p: { depth: 4, time: 2500, margin: 15, blunder: 0, style: 'positional' },
        face: { top: 'jacket', shirt: '#6d597a', skin: '#f2cdb0', hair: 'bob', hc: '#3b2a20', glasses: 'square' },
        about: 'Hraje v krajském přeboru. Má ráda pevnou pozici a dobrého jezdce.', hi: 'Dobrý den, Alena. Hraju pomalu a pečlivě.',
        oops: 'Slabé pole. Děkuji.', hurt: 'Tahle výměna se mi nelíbí.', check: 'Šach.',
        win: 'Pozice byla lepší od dvacátého tahu.', lose: 'Zasloužená výhra. Gratuluji.' },
      { name: 'Marek', elo: '~1225', tier: 'Středně pokročilý', color: '#90be6d', style: 'aggressive', use: 'builtin', p: { depth: 5, time: 4000, margin: 5, blunder: 0, style: 'aggressive' },
        face: { top: 'jersey', shirt: '#bc4749', skin: '#e3ac83', hair: 'short', hc: '#4a3426', beard: '#4a3426', stubble: true },
        about: 'Trénuje mládež v oddíle. Ukáže ti, proč se nemá táhnout dámou brzo ven.', hi: 'Ahoj, Marek. Ukaž, co umíš.',
        oops: 'Tohle bych svým žákům nedovolil.', hurt: 'Dobrý tah. Fakt dobrý.', check: 'Šach!',
        win: 'Rozbor zítra na tréninku.', lose: 'Výborně. Tohle bych chtěl vidět od žáků.' },
      { name: 'Dana', elo: '~1700', tier: 'Pokročilý', color: '#80cbc4', style: 'positional', use: 'stockfish', p: { skill: 10, depth: 3, time: 220, contempt: 0 },
        face: { top: 'suit', shirt: '#2f4858', tie: '#f6bd60', skin: '#f1c9a5', hair: 'long', hc: '#8c5a3c' },
        about: 'Hraje ligu za svůj oddíl. Klidná, přesná, nic nedaruje.', hi: 'Dobrý den, Dana. Zahrajeme si poctivou partii.',
        oops: 'Tohle už se nedá zachránit.', hurt: 'Zajímavé, s tím jsem nepočítala.', check: 'Šach.',
        win: 'Děkuji za partii.', lose: 'Výborně zahráno. Gratuluji.' },
      { name: 'Lukáš', elo: '~1900', tier: 'Expert', color: '#f6bd60', style: 'tactical', use: 'stockfish', p: { skill: 12, depth: 5, time: 280, contempt: 30 },
        face: { top: 'hoodie', shirt: '#3a3a3a', skin: '#dba47c', hair: 'spiky', hc: '#2b2b2b', glasses: 'round', extra: 'headphones' },
        about: 'Hraje online po nocích. Kombinace vidí dřív, než je položíš na desku.', hi: 'Čau, Lukáš. Dáme jednu, ať se rozehřeju.',
        oops: 'Kombinace je tam. Bereme.', hurt: 'Hm, solidní obrana.', check: 'Šach a pozor na další.',
        win: 'GG. Rozbor doporučuju.', lose: 'Wow. GG, tohle bylo silný.' },
      { name: 'Irena', elo: '~2100', tier: 'Mistr', color: '#e5989b', style: 'defensive', use: 'stockfish', p: { skill: 14, depth: 6, time: 350, contempt: -15 },
        face: { top: 'jacket', shirt: '#355070', skin: '#f3d1b8', hair: 'bun', hc: '#b0b0b0', glasses: 'square' },
        about: 'Bývalá reprezentantka. Ubrání i to, co vypadá ztraceně.', hi: 'Dobrý den. Jsem Irena. Útočte, jestli si troufnete.',
        oops: 'To byla chyba. Bohužel pro vás.', hurt: 'Pěkný tah, uznávám.', check: 'Šach.',
        win: 'Obrana vyhrává partie.', lose: 'Prolomil jste mou obranu. Klobouk dolů.' },
      { name: 'Bohdan', elo: '~2300', tier: 'Mistr', color: '#a3b18a', style: 'aggressive', use: 'stockfish', p: { skill: 16, depth: 8, time: 500, contempt: 60 },
        face: { top: 'sweater', shirt: '#344e41', skin: '#e8b48c', hair: 'bald', hc: '#3b2a1e', beard: '#3b2a1e' },
        about: 'Mezinárodní mistr. Obětuje figurku a za tři tahy víš proč.', hi: 'Zdravím. Doufám, že máte rád ostré pozice.',
        oops: 'Děkuji, tohle mi pomůže.', hurt: 'Odvážné. Ale uvidíme.', check: 'Šach!',
        win: 'Útok se vyplatil.', lose: 'Silná hra. Tohle se mi nestává často.' },
      { name: 'Šimon', elo: '~2550', tier: 'Velmistr', color: '#9d8189', style: 'positional', use: 'stockfish', p: { skill: 18, depth: 12, time: 900, contempt: 20 },
        face: { top: 'suit', shirt: '#22223b', tie: '#9a8c98', skin: '#f0caa8', hair: 'parted', hc: '#1d1a1a', glasses: 'round' },
        about: 'Velmistr, který si plánuje koncovku už v zahájení.', hi: 'Dobrý den, Šimon. Začneme?',
        oops: 'Nepřesnost. Využiji ji.', hurt: 'Zajímavá myšlenka.', check: 'Šach.',
        win: 'Koncovka rozhodla.', lose: 'Výborná partie. Gratuluji upřímně.' },
      { name: 'Gustav', elo: '~900', tier: 'Povahy', color: '#ffadad', style: 'gambit', use: 'builtin', p: { depth: 3, time: 1500, margin: 40, blunder: 0.03, style: 'gambit' },
        face: { top: 'suit', shirt: '#6b2737', tie: '#f2cc8f', skin: '#f2c4a0', hair: 'short', hc: '#6b4226', beard: '#6b4226', extra: 'mustache' },
        about: 'Obětuje pěšce už ve třetím tahu. Za vývoj a útok dá cokoli.', hi: 'Gustav, těší mě. Pěšce si klidně vezměte.',
        oops: 'A už to hoří!', hurt: 'Pěšec sem, pěšec tam.', check: 'Šach! Říkal jsem, že to stálo za to.',
        win: 'Gambit vždycky vyjde. Skoro vždycky.', lose: 'Ubránil jste se. Příště obětuji dva.' },
      { name: 'Vašek', elo: '~800', tier: 'Povahy', color: '#bde0fe', style: 'trader', use: 'builtin', p: { depth: 3, time: 1200, margin: 50, blunder: 0.05, style: 'trader' },
        face: { top: 'jacket', shirt: '#5c677d', skin: '#eab892', hair: 'side', hc: '#6e6e6e', glasses: 'square' },
        about: 'Mění všechno, co se dá. Nejradši hraje koncovky s pár figurkami.', hi: 'Vašek. Vyměníme, co se dá, ne?',
        oops: 'Výborně, další výměna.', hurt: 'Nevadí, vyměním to za něco jiného.', check: 'Šach. A teď měníme.',
        win: 'Koncovka je moje území.', lose: 'Hm. Měl jsem měnit dřív.' },
      { name: 'Lída', elo: '~1000', tier: 'Povahy', color: '#ffc6ff', style: 'kinghunter', use: 'builtin', p: { depth: 3, time: 2000, margin: 30, blunder: 0, style: 'kinghunter' },
        face: { top: 'jersey', shirt: '#7b2cbf', skin: '#d8a27a', hair: 'pony', hc: '#1a1a1a', extra: 'bandana' },
        about: 'Vidí jen jednu figurku: tvého krále. Všechno ostatní je jí jedno.', hi: 'Lída. Kde máš krále? Najdu ho.',
        oops: 'Cesta ke králi je volná!', hurt: 'To nevadí, král je pořád tam.', check: 'Šach! A další přijde.',
        win: 'Král padl. Jak jinak.', lose: 'Utekl jsi mi. To se nestává.' },
      { name: 'Pavel', elo: '~650', tier: 'Povahy', color: '#caffbf', style: 'pawns', use: 'builtin', p: { depth: 2, time: 700, margin: 90, blunder: 0.12, style: 'pawns' },
        face: { top: 'sweater', shirt: '#a7754e', skin: '#f5cfae', hair: 'curly', hc: '#a0522d' },
        about: 'Miluje pěšce. Táhne jimi pořád dopředu a sní o nové dámě.', hi: 'Ahoj, Pavel. Pěšci jsou duše šachu!',
        oops: 'Díky, můj pěšec jde dál.', hurt: 'Nééé, můj pěšáček!', check: 'Šach! Ale hlavně ten pěšec.',
        win: 'Pěšci vyhrávají partie!', lose: 'Dobře ty. Moji pěšci to nezvládli.' },
      { name: 'Kamila', elo: '~750', tier: 'Povahy', color: '#fdffb6', style: 'queen', use: 'builtin', p: { depth: 2, time: 900, margin: 70, blunder: 0.08, style: 'queen' },
        face: { top: 'suit', shirt: '#9d0208', tie: '#ffba08', skin: '#f3c9a7', hair: 'long', hc: '#d4a373', extra: 'crown' },
        about: 'Dáma je její nejlepší kamarádka. Vytáhne ji hned a už ji nepustí.', hi: 'Kamila. A tohle je moje dáma.',
        oops: 'Dáma bere!', hurt: 'Hlavně že dáma žije.', check: 'Šach dámou, jak jinak.',
        win: 'Dáma to zvládla sama.', lose: 'Tvoje figurky byly silnější než moje dáma. Těžko.' },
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
