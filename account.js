// account.js – přihlášení a uložené partie (Supabase)
// Hesla ani přihlašovací tokeny aplikace sama neukládá: řeší je Supabase Auth.
// Každý uživatel vidí jen svoje partie – hlídají to pravidla v databázi (supabase.sql), ne tenhle kód.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const SB_ESM = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm';
let sb = null, user = null;

export const configured = () => !!(SUPABASE_URL && SUPABASE_ANON_KEY);
export const currentUser = () => user;
export const displayName = u => (u?.user_metadata?.name || u?.email?.split('@')[0] || '');

let lockChain = Promise.resolve();
function localLock(_name, _timeout, fn) {
  const run = lockChain.then(() => fn());
  lockChain = run.catch(() => {});
  return run;
}

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

export async function init(onChange) {
  if (!configured()) { onChange(null); return; }
  const { createClient } = await withTimeout(import(SB_ESM), 15000);
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    // vlastní zámek místo navigator.locks – ten se v některých prohlížečích při víc otevřených kartách zasekne
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce', lock: localLock },
  });
  sb.auth.onAuthStateChange((event, session) => {
    user = session?.user || null;
    // po potvrzení e-mailu / obnově hesla smažeme kód z adresy
    if (location.search.includes('code=')) history.replaceState(null, '', location.pathname);
    setTimeout(() => onChange(user, event), 0);
  });
  const { data } = await withTimeout(sb.auth.getSession(), 10000);
  user = data.session?.user || null;
  onChange(user);
}

// Srozumitelné české chybové hlášky
export function errorText(e) {
  const m = String(e?.message || e);
  if (/invalid login credentials/i.test(m)) return 'Špatný e-mail nebo heslo.';
  if (/email not confirmed/i.test(m)) return 'E-mail ještě není potvrzený – klikni na odkaz v e-mailu, který ti přišel.';
  if (/already registered|already exists/i.test(m)) return 'Účet s tímto e-mailem už existuje.';
  if (/password/i.test(m) && /(weak|short|least|characters)/i.test(m)) return 'Heslo je příliš slabé – použij aspoň 8 znaků, písmena i čísla.';
  if (/rate limit|too many/i.test(m)) return 'Příliš mnoho pokusů. Zkus to prosím za pár minut.';
  if (/invalid.*email|email.*invalid/i.test(m)) return 'Neplatný e-mail.';
  if (/failed to fetch|network/i.test(m)) return 'Nepodařilo se spojit se serverem. Jsi připojený k internetu?';
  return 'Něco se nepovedlo: ' + m;
}

const redirect = () => location.origin + location.pathname;

export async function signUp(name, email, password) {
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: redirect() } });
  if (error) throw error;
  return data; // bez session = je potřeba potvrdit e-mail
}
export async function signIn(email, password) {
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
}
export async function signOut() { await sb.auth.signOut(); }
export async function resetPassword(email) {
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redirect() });
  if (error) throw error;
}
export async function updatePassword(password) {
  const { error } = await sb.auth.updateUser({ password });
  if (error) throw error;
}

export async function saveGame(row) {
  if (!user) return null;
  const { data, error } = await sb.from('games').insert(row).select('id').single();
  if (error) throw error;
  return data.id;
}
export async function updateGame(id, patch) {
  if (!user) return;
  const { error } = await sb.from('games').update(patch).eq('id', id);
  if (error) throw error;
}
export async function listGames() {
  const { data, error } = await sb.from('games').select('*').order('created_at', { ascending: false }).limit(500);
  if (error) throw error;
  return data;
}
export async function deleteGame(id) {
  const { error } = await sb.from('games').delete().eq('id', id);
  if (error) throw error;
}

// klient pro další moduly (online hra)
export const client = () => sb;
