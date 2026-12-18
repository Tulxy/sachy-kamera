-- Šachy s kamerou – databáze pro účty a historii partií.
-- Spusť jednou v Supabase: SQL Editor → New query → vlož celý soubor → Run.

create table if not exists public.games (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at    timestamptz not null default now(),
  opponent      text not null check (opponent in ('builtin', 'stockfish', 'human')),
  level         smallint check (level between 0 and 20),
  color         text check (color in ('w', 'b')),
  result        text not null check (result in ('1-0', '0-1', '1/2-1/2')),
  player_result text check (player_result in ('win', 'loss', 'draw')),
  reason        text check (char_length(reason) <= 100),
  mode          text check (mode in ('physical', 'screen')),
  time_control  text check (char_length(time_control) <= 20),
  moves         smallint check (moves between 0 and 1000),
  pgn           text not null check (char_length(pgn) <= 20000),
  accuracy_w    real check (accuracy_w between 0 and 100),
  accuracy_b    real check (accuracy_b between 0 and 100)
);

create index if not exists games_user_created on public.games (user_id, created_at desc);

-- Row Level Security: každý přihlášený uživatel vidí a mění jen svoje partie.
-- Nepřihlášený (anon klíč bez přihlášení) nevidí nic.
alter table public.games enable row level security;

drop policy if exists "games: číst svoje" on public.games;
drop policy if exists "games: vložit svoje" on public.games;
drop policy if exists "games: upravit svoje" on public.games;
drop policy if exists "games: smazat svoje" on public.games;

create policy "games: číst svoje"   on public.games for select to authenticated using ((select auth.uid()) = user_id);
create policy "games: vložit svoje" on public.games for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "games: upravit svoje" on public.games for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "games: smazat svoje" on public.games for delete to authenticated using ((select auth.uid()) = user_id);

-- Nepřihlášení nemají k tabulce žádný přístup ani na úrovni oprávnění.
revoke all on public.games from anon;
grant select, insert, update, delete on public.games to authenticated;
