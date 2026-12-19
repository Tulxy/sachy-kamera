// admin.js – stránka Administrace. Data vrací jen serverové funkce admin_* (supabase.sql),
// které samy ověří, že je volající admin; skrytí tlačítka v menu je jen pro pohodlí.
import { client } from './account.js';

const rpc = async (fn, args) => {
  const { data, error } = await client().rpc(fn, args);
  if (error) throw error;
  return data;
};
let X;
const A = { users: null, tab: 'users', timer: null, loaded: false };
const $ = id => document.getElementById(id);
const OPP = { builtin: 'počítač', stockfish: 'Stockfish', human: 'dva hráči', online: 'online', bot: 'bot' };
const dt = t => (t ? new Date(t).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–');
function ago(t) {
  if (!t) return 'nikdy';
  const m = Math.round((Date.now() - Date.parse(t)) / 60000);
  if (m < 2) return 'teď';
  if (m < 60) return `před ${m} min`;
  if (m < 48 * 60) return `před ${Math.round(m / 60)} h`;
  return `před ${Math.round(m / 1440)} dny`;
}

export async function checkAdmin() {
  let ok = false;
  try { ok = !!X?.myId() && (await rpc('is_admin')) === true; } catch { ok = false; }
  $('navAdmin').hidden = !ok;
  if (!ok && document.body.dataset.view === 'admin') X.go('#/');
  return ok;
}

function err(e) {
  const m = String(e?.message || e);
  const el = $('admMsg');
  el.hidden = false;
  el.textContent = /not_admin/.test(m) ? 'Tenhle účet nemá oprávnění administrátora.' : 'Nepodařilo se načíst data: ' + m;
}
async function loadOverview() {
  const o = await rpc('admin_overview');
  const card = (n, l, sub = '') => `<div class="adm-stat"><b>${n}</b><span>${l}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
  $('admStats').innerHTML = [
    card(o.users, 'uživatelů', `+${o.users_7d} za 7 dní`),
    card(o.active_7d, 'aktivních za 7 dní', o.unconfirmed ? `${o.unconfirmed} nepotvrzený e-mail` : ''),
    card(o.games, 'uložených partií', `+${o.games_7d} za 7 dní · ${o.physical} na šachovnici`),
    card(o.online, 'online partií', `${o.online_live} právě běží`),
    card(o.tri, 'partií pro 3', `${o.tri_live} právě běží`),
    card(o.waiting, 'čekajících výzev', ''),
    card(o.puzzles, 'vyřešených úloh', ''),
    card(o.friendships, 'přátelství', ''),
  ].join('');
  const days = o.daily || [], max = Math.max(1, ...days.map(d => Math.max(d.users, d.games)));
  $('admChart').innerHTML = days.map(d => `<div class="adm-day" title="${new Date(d.d).toLocaleDateString('cs-CZ')}: ${d.users} registrací, ${d.games} partií">
      <i class="u" style="height:${(d.users / max) * 100}%"></i><i class="g" style="height:${(d.games / max) * 100}%"></i></div>`).join('');
}
async function loadUsers() {
  A.users = await rpc('admin_users', { p_search: $('admSearch').value.trim() || null });
  renderUsers();
}
function renderUsers() {
  const rows = A.users || [];
  $('admUsers').innerHTML = `<thead><tr><th>Uživatel</th><th>Registrace</th><th>Naposledy</th><th>Rating</th><th>Partie</th><th>Úlohy</th><th>Přátelé</th></tr></thead><tbody>${
    rows.map(u => `<tr data-uid="${u.id}">
      <td><div class="adm-u"><span class="av">${X.avatarInner(u)}</span><div><b>${X.esc(u.username || '(bez jména)')}${u.admin ? ' <em class="adm-badge">admin</em>' : ''}</b><small>${X.esc(u.email || '')}${u.confirmed ? '' : ' · <span class="warn">nepotvrzený</span>'}</small></div></div></td>
      <td>${dt(u.created_at)}</td><td>${ago(u.last_sign_in_at)}</td>
      <td>${u.rated_games ? `<b>${u.rating}</b> <small>(${u.rated_games})</small>` : '–'}</td>
      <td>${u.saved_games}</td><td>${u.puzzles ? `${u.puzzles} <small>(${u.puzzle_rating})</small>` : '–'}</td><td>${u.friends}</td></tr>`).join('')
  }</tbody>`;
  if (!rows.length) $('admUsers').innerHTML += '<caption>Nikdo neodpovídá hledání.</caption>';
}
async function loadLive() {
  const rows = await rpc('admin_live');
  $('admLive').innerHTML = `<thead><tr><th>Hra</th><th>Hráči</th><th>Stav</th><th>Tempo</th><th>Tahy</th><th>Změna</th></tr></thead><tbody>${
    rows.map(r => `<tr><td>${r.kind === '3' ? 'Pro 3 hráče' : 'Online'} <small>${X.esc(r.code)}</small></td><td>${X.esc(r.players)}</td>
      <td>${r.status === 'active' ? '<span class="live">hraje se</span>' : 'čeká na hráče'}${r.rated ? '' : ' · přátelská'}</td>
      <td>${X.esc(X.tcLabel(r.time_control))}</td><td>${r.moves}</td><td>${ago(r.updated_at)}</td></tr>`).join('')
  }</tbody>`;
  if (!rows.length) $('admLive').innerHTML += '<caption>Teď se nic nehraje.</caption>';
}
async function openUser(id) {
  const u = (A.users || []).find(x => x.id === id);
  if (!u) return;
  $('admUserName').textContent = u.username || u.email || 'Uživatel';
  const info = (k, v) => `<div><span>${k}</span><b>${v}</b></div>`;
  $('admUserBody').innerHTML = `<div class="adm-info">
      ${info('E-mail', X.esc(u.email || '–') + (u.confirmed ? '' : ' (nepotvrzený)'))}
      ${info('Registrace', dt(u.created_at))}${info('Naposledy přihlášen', `${dt(u.last_sign_in_at)} (${ago(u.last_sign_in_at)})`)}
      ${info('Rating', u.rated_games ? `${u.rating} (nejvýš ${u.peak_rating}, ${u.rated_games} hodnocených)` : 'zatím nehrál hodnocenou partii')}
      ${info('Úlohy', u.puzzles ? `${u.puzzles} · rating ${u.puzzle_rating}` : '–')}${info('Přátelé', u.friends)}
    </div>
    ${u.username ? `<a class="btn tri-wide" href="#/hrac/${encodeURIComponent(u.username)}">Otevřít veřejný profil</a>` : ''}
    <h3>Poslední uložené partie</h3><div id="admUserGames" class="muted small">Načítám…</div>`;
  $('admUser').showModal();
  try {
    const gs = await rpc('admin_user_games', { p_user: id });
    $('admUserGames').className = 'adm-games';
    $('admUserGames').innerHTML = gs.length ? gs.map(g => `<div class="adm-game ${g.player_result || ''}">
        <span class="r">${g.player_result === 'win' ? 'Výhra' : g.player_result === 'loss' ? 'Prohra' : g.player_result === 'draw' ? 'Remíza' : 'Partie'}</span>
        <span>${X.esc(g.opponent_name || OPP[g.opponent] || g.opponent)}${g.mode === 'physical' ? ' · šachovnice' : ''}</span>
        <small>${dt(g.created_at)} · ${g.moves} tahů · ${X.esc(X.tcLabel(g.time_control))}${g.rating_delta != null ? ` · ${X.signedDelta(g.rating_delta)}` : ''}</small></div>`).join('')
      : '<p class="muted small">Žádná uložená partie.</p>';
  } catch (e) { $('admUserGames').textContent = 'Nepodařilo se načíst: ' + (e?.message || e); }
}
// ================================================================ anticheat
// Každou dohranou online partii (aspoň 15 tahů každé strany) projde Stockfish v tomhle prohlížeči a pro každou stranu
// se spočítá skóre podezření 0–100 z několika signálů. Je to jen statistické vodítko, ne důkaz: rozhoduje člověk.
const clamp01 = x => Math.max(0, Math.min(1, x));
const median = xs => { if (!xs.length) return null; const a = [...xs].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const mean = xs => xs.reduce((a, x) => a + x, 0) / xs.length;
const sdev = xs => { const m = mean(xs); return Math.sqrt(mean(xs.map(x => (x - m) ** 2))); };
// očekávaná přesnost partie a podíl nejlepších tahů podle ratingu (hrubý odhad, kalibrovat podle reálných dat)
const expAcc = r => 100 - 55 * Math.exp(-r / 1400);
const expMatch = r => Math.min(0.7, 0.25 + r / 5000);
const sec = ms => (ms / 1000).toFixed(ms < 10000 ? 1 : 0) + ' s';

function acScore(g, color, an, hist) {
  const ms = g.move_ms || [], hasTime = ms.length >= g.moves.length - 1 && ms.length > 0;
  const rating = (color === 'w' ? g.white_rating : g.black_rating) || (hist.ratings.length ? hist.ratings.at(-1) : 800);
  const acc = an.acc?.[color] ?? null;
  // zbývající čas na hodinách před každým tahem (kvůli časové tísni)
  let rem = g.base_ms;
  const own = [];
  an.plies.forEach((p, k) => {
    if (p.c !== color) return;
    const think = hasTime ? ms[k] : null;
    const tt = g.base_ms != null && rem != null && rem < Math.max(10000, g.base_ms * 0.1);
    if (g.base_ms != null && k >= 2 && think != null) rem = rem - think + (g.inc_ms || 0);
    own.push({ ...p, k, think, tt, obvious: p.choices === 1 || (p.recapture && p.best) || (p.best && p.gap >= 30),
      complex: !p.book && p.gap < 8 && p.choices >= 10 });
  });
  const mid = own.filter(p => p.k >= 10 && !p.book);
  const T = hasTime ? mid.filter(p => p.think >= 400 && !p.tt && p.choices > 1) : [];
  const times = T.map(p => p.think), med = median(times);
  const d = { rating, acc, exp: +expAcc(rating).toFixed(1), n: own.length, times: hasTime,
    fast: hasTime ? mid.filter(p => p.think < 400).length : 0, tt: own.filter(p => p.tt).length };
  const parts = [];   // [váha, 0..1]
  // 1) přesnost vůči ratingu
  const z = acc != null ? (acc - d.exp) / 9 : null;
  d.z = z != null ? +z.toFixed(2) : null;
  if (z != null) parts.push([30, clamp01((z - 1) / 2)]);
  // 2) přesnost vůči vlastní historii
  if (acc != null && hist.acc.length >= 3) {
    const hm = mean(hist.acc), hz = (acc - hm) / Math.max(5, sdev(hist.acc));
    d.histMean = +hm.toFixed(1); d.hz = +hz.toFixed(2);
    parts.push([15, clamp01((hz - 1) / 2)]);
  }
  // 3) shoda s prvním tahem enginu u tahů, které nejsou jasné
  const nonObv = mid.filter(p => !p.obvious);
  if (nonObv.length >= 8) {
    d.match = +(nonObv.filter(p => p.best).length / nonObv.length).toFixed(2); d.expMatch = +expMatch(rating).toFixed(2);
    parts.push([15, clamp01((d.match - d.expMatch - 0.1) / 0.25)]);
  }
  // časové signály mají smysl jen u partie, která je přesnější, než by odpovídalo ratingu
  const gate = z == null ? 0.5 : clamp01((z + 0.5) / 1.5);
  // 4) pravidelnost: člověk hraje někdy hned, někdy dlouho přemýšlí; stále stejné tempo je podezřelé
  if (times.length >= 12) { d.cv = +(sdev(times) / mean(times)).toFixed(2); d.nT = times.length; parts.push([15 * gate, clamp01((0.6 - d.cv) / 0.35)]); }
  // 5) jasný tah (jediný tah, braní zpět, jediný dobrý tah) trval dlouho
  const obv = T.filter(p => p.obvious);
  if (obv.length >= 3 && med) {
    const slow = obv.filter(p => p.think > Math.max(2.5 * med, 5000));
    d.obv = obv.length; d.obvSlow = slow.length;
    d.slowList = slow.slice(0, 6).map(p => [Math.floor(p.k / 2) + 1, p.think, p.recapture ? 'r' : p.choices === 1 ? '1' : 'g']);
    parts.push([15 * gate, clamp01(slow.length / obv.length / 0.4)]);
  }
  // 6) složité pozice by měly trvat déle než jasné
  const cx = T.filter(p => p.complex).map(p => p.think), ob = obv.map(p => p.think);
  if (cx.length >= 3 && ob.length >= 3) { d.ratio = +(median(cx) / Math.max(300, median(ob))).toFixed(2); parts.push([10 * gate, clamp01((1.3 - d.ratio) / 0.8)]); }
  const wsum = parts.reduce((a, [w]) => a + w, 0);
  const score = wsum ? Math.round(100 * parts.reduce((a, [w, v]) => a + w * v, 0) / wsum) : 0;
  return { score, acc, data: d };
}
const acLevel = s => (s >= 50 ? ['hi', 'vysoké'] : s >= 25 ? ['mid', 'zvýšené'] : ['lo', 'nízké']);
const acBadge = s => { const [c, t] = acLevel(s); return `<span class="ac-score ${c}" title="podezření ${t}">${s}</span>`; };

async function acRun() {
  const btn = $('acRun'), st = $('acStatus');
  if (A.acBusy) { A.acStop = true; btn.textContent = 'Zastavuji…'; return; }
  A.acBusy = true; A.acStop = false; btn.textContent = 'Zastavit';
  const hist = new Map();   // uživatel → přesnosti a ratingy z dřívějších kontrol
  const histOf = async uid => {
    if (!hist.has(uid)) {
      const rows = await rpc('admin_ac_user', { p_user: uid });
      hist.set(uid, { acc: rows.map(r => r.accuracy).filter(a => a != null), ratings: rows.map(r => r.rating).filter(Boolean) });
    }
    return hist.get(uid);
  };
  let done = 0;
  try {
    const games = await rpc('admin_ac_pending', { p_days: 60 });
    if (!games.length) st.textContent = 'Všechny dohrané online partie za posledních 60 dní už jsou zkontrolované.';
    for (const [gi, g] of games.entries()) {
      if (A.acStop) break;
      const an = await X.acAnalyze(g.moves, (i, n) => { st.textContent = `Partie ${gi + 1} z ${games.length} (${g.white_name || '?'} – ${g.black_name || '?'}): tah ${i} z ${n}`; });
      for (const c of ['w', 'b']) {
        const uid = c === 'w' ? g.white : g.black;
        if (!uid || (c === 'w' ? g.done_w : g.done_b)) continue;
        const h = await histOf(uid), r = acScore(g, c, an, h);
        await rpc('admin_ac_save', { p_game: g.id, p_color: c, p_score: r.score, p_accuracy: r.acc, p_data: r.data });
        if (r.acc != null) h.acc.push(r.acc);
        if (r.data.rating) h.ratings.push(r.data.rating);
      }
      done++;
    }
    if (games.length) st.textContent = `Zkontrolováno ${done} ${done === 1 ? 'partie' : 'partií'}${A.acStop ? ' (zastaveno)' : ''}.`;
  } catch (e) { st.textContent = 'Kontrola selhala: ' + (e?.message || e); }
  A.acBusy = false; btn.textContent = 'Zkontrolovat nové partie';
  loadAc().catch(err);
}
async function loadAc() {
  A.ac = await rpc('admin_ac_players');
  $('admAc').innerHTML = `<thead><tr><th>Hráč</th><th>Nejvyšší</th><th>Průměr</th><th>Partie</th><th>Podezřelé</th><th>Přesnost</th><th>Rating</th><th>Za 30 dní</th><th>Poslední</th></tr></thead><tbody>${
    A.ac.map(u => `<tr data-acu="${u.id}">
      <td><div class="adm-u"><span class="av">${X.avatarInner(u)}</span><b>${X.esc(u.username || '(bez jména)')}</b></div></td>
      <td>${acBadge(u.max_score)}</td><td>${Math.round(u.avg_score)}</td><td>${u.games}</td><td>${u.flagged || '–'}</td>
      <td>${u.avg_accuracy != null ? u.avg_accuracy.toFixed(1) : '–'}</td><td>${u.rating ?? '–'}</td>
      <td>${u.rating_30d ? X.signedDelta(u.rating_30d) : '–'}</td><td>${dt(u.last_at)}</td></tr>`).join('')
  }</tbody>`;
  if (!A.ac.length) $('admAc').innerHTML += '<caption>Zatím nic zkontrolováno. Spusť kontrolu tlačítkem výše.</caption>';
}
async function openAcUser(id) {
  const u = (A.ac || []).find(x => x.id === id);
  if (!u) return;
  $('admUserName').textContent = `Anticheat: ${u.username || 'hráč'}`;
  $('admUserBody').innerHTML = '<p class="muted small">Načítám…</p>';
  $('admUser').showModal();
  try {
    const rows = await rpc('admin_ac_user', { p_user: id });
    const accs = rows.map(r => r.accuracy).filter(a => a != null);
    const row = r => {
      const d = r.data || {}, items = [];
      if (r.accuracy != null) items.push(`přesnost <b>${r.accuracy.toFixed(1)}</b> (čekáno ${d.exp} při ratingu ${d.rating})`);
      if (d.histMean != null) items.push(`jeho průměr ${d.histMean}`);
      if (d.match != null) items.push(`nejlepší tah ${Math.round(d.match * 100)} % (čekáno ${Math.round(d.expMatch * 100)} %)`);
      if (!d.times) items.push('časy tahů nejsou k dispozici (starší partie)');
      if (d.cv != null) items.push(`pravidelnost tempa ${d.cv} ${d.cv < 0.4 ? '<span class="warn">(velmi pravidelné)</span>' : ''}`);
      if (d.obv) items.push(`jasné tahy dlouho: ${d.obvSlow} z ${d.obv}`);
      if (d.ratio != null) items.push(`složité / jasné pozice: ${d.ratio}×`);
      if (d.fast) items.push(`okamžitých tahů (předtahy): ${d.fast}`);
      if (d.tt) items.push(`v časové tísni: ${d.tt}`);
      const slow = (d.slowList || []).map(([n, ms, t]) => `${n}. tah ${sec(ms)} (${t === 'r' ? 'braní zpět' : t === '1' ? 'jediný tah' : 'jediný dobrý tah'})`).join(', ');
      const res = r.result === '1/2-1/2' ? 'remíza' : (r.result === '1-0') === (r.color === 'w') ? 'výhra' : 'prohra';
      return `<div class="ac-game"><div class="ac-head">${acBadge(r.score)}<b>proti ${X.esc(r.opponent || '?')}</b>
          <small>${dt(r.played_at)} · ${r.color === 'w' ? 'bílými' : 'černými'} · ${res} · ${X.esc(X.tcLabel(r.time_control))}${r.rated ? '' : ' · přátelská'} · ${X.esc(r.code)}</small></div>
        <div class="ac-items">${items.join(' · ')}</div>${slow ? `<div class="ac-items muted">Dlouho u jasného tahu: ${slow}</div>` : ''}</div>`;
    };
    $('admUserBody').innerHTML = `<div class="adm-info">
        <div><span>Kontrolovaných partií</span><b>${rows.length} · podezřelých ${rows.filter(r => r.score >= 50).length}</b></div>
        <div><span>Přesnost</span><b>${accs.length ? `průměr ${mean(accs).toFixed(1)} · rozptyl ±${sdev(accs).toFixed(1)}` : '–'}</b></div>
        <div><span>Rating</span><b>${u.rating ?? '–'}${u.rating_30d ? ` (${X.signedDelta(u.rating_30d)} za 30 dní)` : ''}</b></div>
      </div>
      <p class="muted small">Skóre je statistické vodítko z přesnosti, shody s enginem a časů tahů, ne důkaz. U krátkých partií a málo partií se snadno splete.</p>
      <div class="ac-list">${rows.slice().reverse().map(row).join('')}</div>`;
  } catch (e) { $('admUserBody').textContent = 'Nepodařilo se načíst: ' + (e?.message || e); }
}

const TAB_LOAD = { users: () => loadUsers(), live: () => loadLive(), ac: () => loadAc() };
async function refresh() {
  $('admMsg').hidden = true;
  try {
    await Promise.all([loadOverview(), TAB_LOAD[A.tab]()]);
    A.loaded = true;
  } catch (e) { err(e); }
}
function setTab(t) {
  A.tab = t;
  document.querySelectorAll('#admTabs button').forEach(b => b.classList.toggle('on', b.dataset.at === t));
  document.querySelectorAll('[data-ap]').forEach(el => { el.hidden = el.dataset.ap !== t; });
  TAB_LOAD[t]().catch(err);
}
export function adminShown(on) {
  clearInterval(A.timer); A.timer = null;
  if (!on) return;
  if (!X.myId()) { X.go('#/'); return; }
  refresh();
  A.timer = setInterval(() => { if (A.tab === 'live') loadLive().catch(() => {}); }, 10000);
}
export function initAdmin(ctx) {
  X = ctx;
  $('admRefresh').onclick = refresh;
  $('admTabs').onclick = e => { const b = e.target.closest('[data-at]'); if (b) setTab(b.dataset.at); };
  let t;
  $('admSearch').oninput = () => { clearTimeout(t); t = setTimeout(() => loadUsers().catch(err), 300); };
  $('admUsers').onclick = e => { const r = e.target.closest('[data-uid]'); if (r) openUser(r.dataset.uid); };
  $('admAc').onclick = e => { const r = e.target.closest('[data-acu]'); if (r) openAcUser(r.dataset.acu); };
  $('acRun').onclick = acRun;
  $('admUserClose').onclick = () => $('admUser').close();
  $('admUser').addEventListener('click', e => { if (e.target === $('admUser') || e.target.closest('a')) $('admUser').close(); });
}
