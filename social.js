// social.js – profil hráče s ratingem, přátelé, žebříček a výzvy.
// Rating mění jen databáze (trigger po konci hodnocené online partie), aplikace ho jen čte.
import { client } from './account.js';

const rpc = async (fn, args) => {
  const { data, error } = await client().rpc(fn, args);
  if (error) throw error;
  return data;
};
const q = async p => { const { data, error } = await p; if (error) throw error; return data; };
const FIELDS = 'id, username, rating, peak_rating, games, wins, draws, losses, avatar, puzzle_rating, puzzle_peak, puzzles, puzzles_won';

// přezdívka pro profil: bez diakritiky a mezer (povolené A–Z, 0–9, _ . -)
export const toUsername = name => String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\s+/g, '_').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 20);

export const ensureProfile = name => rpc('ensure_profile', { p_name: toUsername(name) });
export const setUsername = name => rpc('set_username', { p_username: name });
export const friendRequest = username => rpc('friend_request', { p_username: username.trim() });
export const friendRespond = (id, accept) => rpc('friend_respond', { p_requester: id, p_accept: accept });
export const friendRemove = id => rpc('friend_remove', { p_other: id });

export const leaderboard = () => q(client().from('profiles').select(FIELDS)
  .gt('games', 0).order('rating', { ascending: false }).order('games', { ascending: false }).limit(100));

export const puzzleLeaderboard = () => q(client().from('profiles').select(FIELDS)
  .gt('puzzles', 0).order('puzzle_rating', { ascending: false }).limit(100));

// rating podle módu (bullet / blitz / rapid / classical) a jeho historie pro graf
export const MODES = ['bullet', 'blitz', 'rapid', 'classical', 'tri'];   // tri = šachy pro 3 hráče
export const ratingsOf = userId => q(client().from('ratings').select('mode, rating, peak, games, wins, draws, losses').eq('user_id', userId));
export const ratingHistory = (userId, mode) => q(client().from('rating_history').select('rating, created_at')
  .eq('user_id', userId).eq('mode', mode).order('created_at', { ascending: true }).limit(300));
// žebříček módu: řádky ratings doplněné o přezdívku z profilu
export async function leaderboardMode(mode, ids = null) {
  let rq = client().from('ratings').select('user_id, rating, peak, games, wins, draws, losses').eq('mode', mode).gt('games', 0);
  if (ids) rq = rq.in('user_id', ids);
  const rows = await q(rq.order('rating', { ascending: false }).limit(100));
  const profs = new Map((await profilesById(rows.map(r => r.user_id))).map(p => [p.id, p]));
  return rows.map(r => ({ ...r, id: r.user_id, username: profs.get(r.user_id)?.username || '?', avatar: profs.get(r.user_id)?.avatar, peak_rating: profs.get(r.user_id)?.peak_rating }));
}
export async function profileByName(name) {
  const safe = String(name).replace(/[\\%_]/g, c => '\\' + c);
  const rows = await q(client().from('profiles').select(FIELDS).ilike('username', safe).limit(1));
  return rows[0] || null;
}

export const profilesById = ids => (ids.length ? q(client().from('profiles').select(FIELDS).in('id', ids)) : Promise.resolve([]));

// přátelé: { friends: [profil], incoming: [profil], outgoing: [profil] }
export async function friends(myId) {
  const rows = await q(client().from('friendships').select('requester, addressee, status'));
  const other = r => (r.requester === myId ? r.addressee : r.requester);
  const profs = new Map((await profilesById([...new Set(rows.map(other))])).map(p => [p.id, p]));
  const pick = f => rows.filter(f).map(r => profs.get(other(r))).filter(Boolean);
  return {
    friends: pick(r => r.status === 'accepted').sort((a, b) => b.rating - a.rating),
    incoming: pick(r => r.status === 'pending' && r.addressee === myId),
    outgoing: pick(r => r.status === 'pending' && r.requester === myId),
  };
}

// výzvy, které čekají na mě
export const challenges = myId => q(client().from('online_games')
  .select('id, code, creator, white, black, white_name, black_name, white_rating, black_rating, time_control, rated, created_at')
  .eq('invited', myId).eq('status', 'waiting').order('created_at', { ascending: false }));

// nové výzvy živě (Realtime) a pro jistotu dotazem každých 20 s
export function watchChallenges(myId, onChange) {
  const sb = client();
  const ch = sb.channel('vyzvy-' + myId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'online_games', filter: `invited=eq.${myId}` }, () => onChange())
    .subscribe();
  const poll = setInterval(onChange, 20000);
  return () => { clearInterval(poll); sb.removeChannel(ch); };
}

export function errorText(e) {
  const m = String(e?.message || e);
  if (/user_not_found/.test(m)) return 'Hráč s touto přezdívkou neexistuje.';
  if (/self/.test(m)) return 'Sám sebe si do přátel přidat nemůžeš.';
  if (/username_taken/.test(m)) return 'Tahle přezdívka už je obsazená.';
  if (/bad_username/.test(m)) return 'Přezdívka musí mít 3–20 znaků: písmena bez diakritiky, čísla, _ . -';
  if (/too_many/.test(m)) return 'Máš moc neodpovězených žádostí.';
  if (/not_friend/.test(m)) return 'Vyzvat můžeš jen přítele.';
  if (/already_rated/.test(m)) return 'Tahle partie už rating změnila.';
  if (/bad_rating/.test(m)) return 'Rating soupeře musí být číslo mezi 100 a 3500.';
  if (/not_admin/.test(m)) return 'Tohle může jen admin.';
  if (/failed to fetch|network/i.test(m)) return 'Nepodařilo se spojit se serverem.';
  return 'Něco se nepovedlo: ' + m;
}

// Import z chess.com: propojení účtu (ověření kódem v profilu chess.com) a stažení partií. Vše dělá server.
export const chesscomState = userId => q(client().from('profiles').select('chesscom, chesscom_pending, chesscom_code').eq('id', userId).single());
export const chesscomLink = username => rpc('chesscom_link', { p_username: username.trim() });
export const chesscomVerify = () => rpc('chesscom_verify');
export const chesscomUnlink = () => rpc('chesscom_unlink');
export const chesscomImport = months => rpc('chesscom_import', { p_months: months });
export const rateGame = (id, oppRating) => rpc('admin_rate_game', { p_game: id, p_opp_rating: oppRating });
export function chesscomError(e) {
  const m = String(e?.message || e);
  if (/bad_username/.test(m)) return 'Tohle nevypadá jako uživatelské jméno na chess.com.';
  if (/chesscom_taken/.test(m)) return 'Tenhle chess.com účet už má propojený někdo jiný.';
  if (/chesscom_not_found/.test(m)) return 'Takový účet na chess.com neexistuje.';
  if (/code_missing/.test(m)) return 'Kód v profilu na chess.com zatím nevidím. Ulož ho do pole Lokalita a zkus to za chvíli znovu (chess.com může změnu ukázat s pár minutami zpožděním).';
  if (/chesscom_http_429/.test(m)) return 'chess.com teď odmítá moc dotazů. Zkus to za pár minut.';
  if (/chesscom_http|timeout|timed out/i.test(m)) return 'chess.com teď neodpovídá. Zkus to za chvíli.';
  if (/not_linked/.test(m)) return 'Nejdřív propoj účet.';
  return errorText(e);
}

// Bilance proti botům: { bot, w, l, d, stars }
export const botRecords = () => q(client().from('bot_records').select('bot, w, l, d, stars'));
export const saveBotRecords = rows => q(client().from('bot_records')
  .upsert(rows.map(r => ({ bot: r.bot, w: r.w, l: r.l, d: r.d, stars: r.stars, updated_at: new Date().toISOString() })), { onConflict: 'user_id,bot' }));

// Počítadla pro úspěchy: { reviews, brilliant, coach }
export async function userStats() {
  const rows = await q(client().from('user_stats').select('reviews, brilliant, coach'));
  return rows[0] || null;
}
export const saveUserStats = s => q(client().from('user_stats')
  .upsert({ reviews: s.reviews, brilliant: s.brilliant, coach: s.coach, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }));

// profilový obrázek a úlohy
export const setAvatar = v => rpc('set_avatar', { p_avatar: v });
export const puzzleResult = (id, rating, win) => rpc('puzzle_result', { p_id: id, p_rating: rating, p_win: win });
export async function uploadAvatar(userId, blob) {
  const { error } = await client().storage.from('avatars')
    .upload(userId + '.webp', blob, { upsert: true, contentType: blob.type, cacheControl: '3600' });
  if (error) throw error;
}
