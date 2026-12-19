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
async function refresh() {
  $('admMsg').hidden = true;
  try {
    await Promise.all([loadOverview(), A.tab === 'users' ? loadUsers() : loadLive()]);
    A.loaded = true;
  } catch (e) { err(e); }
}
function setTab(t) {
  A.tab = t;
  document.querySelectorAll('#admTabs button').forEach(b => b.classList.toggle('on', b.dataset.at === t));
  document.querySelectorAll('[data-ap]').forEach(el => { el.hidden = el.dataset.ap !== t; });
  (t === 'users' ? loadUsers() : loadLive()).catch(err);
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
  $('admUserClose').onclick = () => $('admUser').close();
  $('admUser').addEventListener('click', e => { if (e.target === $('admUser') || e.target.closest('a')) $('admUser').close(); });
}
