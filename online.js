// online.js – online partie dvou hráčů přes Supabase.
// Do tabulky se nezapisuje napřímo: tahy, čas a výsledek hlídají serverové funkce (supabase.sql).
import { client } from './account.js';

const rpc = async (fn, args) => {
  const { data, error } = await client().rpc(fn, args);
  if (error) throw error;
  return data;
};

export const create = (color, time, name, rated = true, invite = null) =>
  rpc('online_create', { p_color: color, p_time: time, p_name: name, p_rated: rated, p_invite: invite });
export const seek = (time, name, rated = true) => rpc('online_seek', { p_time: time, p_name: name, p_rated: rated });
export const react = (id, emoji) => rpc('online_react', { p_id: id, p_emoji: emoji });
export const EMOJI = ['👍', '👏', '😂', '😮', '😅', '🔥', '🤝', '😢', '🤔', '❤️'];
export const join = (code, name) => rpc('online_join', { p_code: code, p_name: name });
export const move = (id, ply, uci, result = null, reason = null) =>
  rpc('online_move', { p_id: id, p_ply: ply, p_uci: uci, p_result: result, p_reason: reason });
export const action = (id, act) => rpc('online_action', { p_id: id, p_action: act });

export async function get(id) {
  const { data, error } = await client().from('online_games').select('*').eq('id', id).single();
  if (error) throw error;
  return data;
}

// Sleduje změny hry: živě přes Realtime a pro jistotu i dotazem každé 3 s.
export function watch(id, onRow) {
  const sb = client();
  const ch = sb.channel('hra-' + id)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'online_games', filter: `id=eq.${id}` }, p => onRow(p.new))
    .subscribe();
  const poll = setInterval(() => { get(id).then(onRow).catch(() => {}); }, 3000);
  return () => { clearInterval(poll); sb.removeChannel(ch); };
}

export function errorText(e) {
  const m = String(e?.message || e);
  if (/not_found/.test(m)) return 'Hra s tímto kódem neexistuje.';
  if (/not_waiting/.test(m)) return 'Tahle hra už začala nebo skončila.';
  if (/not_invited/.test(m)) return 'Tahle výzva je pro jiného hráče.';
  if (/not_friend/.test(m)) return 'Vyzvat můžeš jen přítele.';
  if (/not_authenticated|JWT/.test(m)) return 'Nejdřív se přihlas na stránce Profil.';
  if (/not_your_turn/.test(m)) return 'Teď nejsi na tahu.';
  if (/out_of_sync/.test(m)) return 'Partie se rozešla se serverem – načítám ji znovu.';
  if (/not_active/.test(m)) return 'Partie už skončila.';
  if (/too_late/.test(m)) return 'Partii už nejde zrušit.';
  if (/bad_time/.test(m)) return 'Neplatné tempo partie.';
  if (/failed to fetch|network/i.test(m)) return 'Nepodařilo se spojit se serverem.';
  return 'Něco se nepovedlo: ' + m;
}
