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

-- =====================================================================
-- Online hra dvou hráčů (přes odkaz / kód). Spustitelné opakovaně.
-- Tabulku nikdo nemění napřímo: všechny změny jdou přes funkce níže,
-- které hlídají, kdo je na tahu, a počítají čas na serveru.
-- =====================================================================

alter table public.games drop constraint if exists games_opponent_check;
alter table public.games add constraint games_opponent_check check (opponent in ('builtin', 'stockfish', 'human', 'online'));
alter table public.games add column if not exists opponent_name text check (char_length(opponent_name) <= 40);

create table if not exists public.online_games (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  creator       uuid not null references auth.users (id) on delete cascade,
  white         uuid references auth.users (id) on delete set null,
  black         uuid references auth.users (id) on delete set null,
  white_name    text check (char_length(white_name) <= 40),
  black_name    text check (char_length(black_name) <= 40),
  creator_color text not null check (creator_color in ('w', 'b')),
  time_control  text not null check (time_control ~ '^(none|[0-9]{1,3}\+[0-9]{1,3})$'),
  base_ms       integer,
  inc_ms        integer not null default 0,
  clock_w       integer,
  clock_b       integer,
  moves         text[] not null default '{}' check (cardinality(moves) <= 1000),
  last_move_at  timestamptz,
  status        text not null default 'waiting' check (status in ('waiting', 'active', 'finished', 'aborted')),
  result        text check (result in ('1-0', '0-1', '1/2-1/2')),
  reason        text check (char_length(reason) <= 100),
  draw_offer    text check (draw_offer in ('w', 'b')),
  rematch_offer text check (rematch_offer in ('w', 'b')),
  rematch_id    uuid
);
create index if not exists online_games_white on public.online_games (white);
create index if not exists online_games_black on public.online_games (black);

alter table public.online_games enable row level security;
drop policy if exists "online: hráči a čekající hry" on public.online_games;
-- Hru vidí její hráči. Čekající pozvánku vidí každý přihlášený, kdo zná kód.
create policy "online: hráči a čekající hry" on public.online_games for select to authenticated
  using ((select auth.uid()) in (white, black, creator) or status = 'waiting');
revoke all on public.online_games from anon, authenticated;
grant select on public.online_games to authenticated;

-- pomocné: barva volajícího v dané hře
create or replace function public.online_my_color(g public.online_games) returns text
language sql stable set search_path = public as $$
  select case when g.white = auth.uid() then 'w' when g.black = auth.uid() then 'b' end
$$;

create or replace function public.online_create(p_color text, p_time text, p_name text)
returns public.online_games language plpgsql security definer set search_path = public as $$
declare
  c text := p_color; g public.online_games; m int; s int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if c = 'random' then c := case when random() < 0.5 then 'w' else 'b' end; end if;
  if c not in ('w', 'b') then raise exception 'bad_color'; end if;
  if p_time !~ '^(none|[0-9]{1,3}\+[0-9]{1,3})$' then raise exception 'bad_time'; end if;
  -- maximálně 5 čekajících pozvánek na hráče
  if (select count(*) from online_games where creator = auth.uid() and status = 'waiting') >= 5 then
    update online_games set status = 'aborted', updated_at = now()
     where creator = auth.uid() and status = 'waiting';
  end if;
  if p_time <> 'none' then m := split_part(p_time, '+', 1)::int; s := split_part(p_time, '+', 2)::int; end if;
  insert into online_games (creator, creator_color, time_control, base_ms, inc_ms, clock_w, clock_b,
                            white, black, white_name, black_name)
  values (auth.uid(), c, p_time, m * 60000, coalesce(s, 0) * 1000, m * 60000, m * 60000,
          case when c = 'w' then auth.uid() end, case when c = 'b' then auth.uid() end,
          case when c = 'w' then left(p_name, 40) end, case when c = 'b' then left(p_name, 40) end)
  returning * into g;
  return g;
end $$;

create or replace function public.online_join(p_code text, p_name text)
returns public.online_games language plpgsql security definer set search_path = public as $$
declare g public.online_games;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into g from online_games where code = upper(trim(p_code)) for update;
  if not found then raise exception 'not_found'; end if;
  if auth.uid() in (g.white, g.black) then return g; end if;          -- návrat do vlastní hry
  if g.status <> 'waiting' then raise exception 'not_waiting'; end if;
  update online_games set
    white = coalesce(white, auth.uid()), black = coalesce(black, auth.uid()),
    white_name = case when white is null then left(p_name, 40) else white_name end,
    black_name = case when black is null then left(p_name, 40) else black_name end,
    status = 'active', updated_at = now()
  where id = g.id returning * into g;
  return g;
end $$;

-- Tah: p_ply = pořadí tahu (počet tahů před ním). p_result/p_reason jen když tah partii ukončil (mat, pat…).
create or replace function public.online_move(p_id uuid, p_ply int, p_uci text, p_result text default null, p_reason text default null)
returns public.online_games language plpgsql security definer set search_path = public as $$
declare g public.online_games; me text; turn text; left_ms int;
begin
  select * into g from online_games where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  me := online_my_color(g);
  if me is null then raise exception 'not_player'; end if;
  if g.status <> 'active' then raise exception 'not_active'; end if;
  if p_ply <> cardinality(g.moves) then raise exception 'out_of_sync'; end if;
  turn := case when p_ply % 2 = 0 then 'w' else 'b' end;
  if turn <> me then raise exception 'not_your_turn'; end if;
  if p_uci !~ '^[a-h][1-8][a-h][1-8][qrbn]?$' then raise exception 'bad_move'; end if;
  if p_result is not null and p_result not in ('1-0', '0-1', '1/2-1/2') then raise exception 'bad_result'; end if;
  -- čas: hodiny běží od druhého tahu každé strany
  if g.base_ms is not null and p_ply >= 2 then
    left_ms := (case when me = 'w' then g.clock_w else g.clock_b end)
               - (extract(epoch from (now() - g.last_move_at)) * 1000)::int;
    if left_ms <= 0 then
      update online_games set status = 'finished', result = case when me = 'w' then '0-1' else '1-0' end,
        reason = 'Došel čas', updated_at = now(),
        clock_w = case when me = 'w' then 0 else clock_w end, clock_b = case when me = 'b' then 0 else clock_b end
      where id = p_id returning * into g;
      return g;
    end if;
    left_ms := left_ms + g.inc_ms;
  else
    left_ms := case when me = 'w' then g.clock_w else g.clock_b end;
  end if;
  update online_games set
    moves = moves || p_uci, last_move_at = now(), updated_at = now(), draw_offer = null,
    clock_w = case when me = 'w' then left_ms else clock_w end,
    clock_b = case when me = 'b' then left_ms else clock_b end,
    status = case when p_result is null then 'active' else 'finished' end,
    result = p_result, reason = left(p_reason, 100)
  where id = p_id returning * into g;
  return g;
end $$;

-- Akce: resign, offer_draw, accept_draw, decline_draw, abort, claim_timeout, rematch
create or replace function public.online_action(p_id uuid, p_action text)
returns public.online_games language plpgsql security definer set search_path = public as $$
declare g public.online_games; me text; op text; turn text; left_ms int; n public.online_games;
begin
  select * into g from online_games where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if p_action = 'cancel' then
    if g.creator <> auth.uid() or g.status <> 'waiting' then raise exception 'not_allowed'; end if;
    update online_games set status = 'aborted', updated_at = now() where id = p_id returning * into g;
    return g;
  end if;
  me := online_my_color(g);
  if me is null then raise exception 'not_player'; end if;
  op := case when me = 'w' then 'b' else 'w' end;
  turn := case when cardinality(g.moves) % 2 = 0 then 'w' else 'b' end;

  if p_action = 'rematch' then
    if g.status <> 'finished' or g.rematch_id is not null then return g; end if;
    if g.rematch_offer = op then
      insert into online_games (creator, creator_color, time_control, base_ms, inc_ms, clock_w, clock_b,
                                white, black, white_name, black_name, status)
      values (auth.uid(), op, g.time_control, g.base_ms, g.inc_ms, g.base_ms, g.base_ms,
              g.black, g.white, g.black_name, g.white_name, 'active')
      returning * into n;
      update online_games set rematch_id = n.id, rematch_offer = null, updated_at = now() where id = p_id returning * into g;
    else
      update online_games set rematch_offer = me, updated_at = now() where id = p_id returning * into g;
    end if;
    return g;
  end if;

  if g.status <> 'active' then return g; end if;
  if p_action = 'resign' then
    update online_games set status = 'finished', result = case when me = 'w' then '0-1' else '1-0' end,
      reason = case when me = 'w' then 'Bílý se vzdal' else 'Černý se vzdal' end, updated_at = now()
    where id = p_id returning * into g;
  elsif p_action = 'abort' then
    if cardinality(g.moves) >= 2 then raise exception 'too_late'; end if;
    update online_games set status = 'aborted', reason = 'Partie zrušena', updated_at = now() where id = p_id returning * into g;
  elsif p_action = 'offer_draw' then
    update online_games set draw_offer = me, updated_at = now() where id = p_id returning * into g;
  elsif p_action = 'accept_draw' then
    if g.draw_offer <> op then raise exception 'no_offer'; end if;
    update online_games set status = 'finished', result = '1/2-1/2', reason = 'Remíza dohodou', draw_offer = null, updated_at = now()
    where id = p_id returning * into g;
  elsif p_action = 'decline_draw' then
    update online_games set draw_offer = null, updated_at = now() where id = p_id returning * into g;
  elsif p_action = 'claim_timeout' then
    if g.base_ms is null or cardinality(g.moves) < 2 then return g; end if;
    left_ms := (case when turn = 'w' then g.clock_w else g.clock_b end)
               - (extract(epoch from (now() - g.last_move_at)) * 1000)::int;
    if left_ms <= 0 then
      update online_games set status = 'finished', result = case when turn = 'w' then '0-1' else '1-0' end,
        reason = case when turn = 'w' then 'Bílému došel čas' else 'Černému došel čas' end, updated_at = now(),
        clock_w = case when turn = 'w' then 0 else clock_w end, clock_b = case when turn = 'b' then 0 else clock_b end
      where id = p_id returning * into g;
    end if;
  else
    raise exception 'bad_action';
  end if;
  return g;
end $$;

revoke all on function public.online_my_color(public.online_games) from public, anon;
revoke all on function public.online_create(text, text, text) from public, anon;
revoke all on function public.online_join(text, text) from public, anon;
revoke all on function public.online_move(uuid, int, text, text, text) from public, anon;
revoke all on function public.online_action(uuid, text) from public, anon;
grant execute on function public.online_my_color(public.online_games) to authenticated;
grant execute on function public.online_create(text, text, text) to authenticated;
grant execute on function public.online_join(text, text) to authenticated;
grant execute on function public.online_move(uuid, int, text, text, text) to authenticated;
grant execute on function public.online_action(uuid, text) to authenticated;

-- živé změny (Realtime) – posílají se jen tomu, kdo hru smí číst
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'online_games') then
    alter publication supabase_realtime add table public.online_games;
  end if;
end $$;
