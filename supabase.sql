-- Šachy s kamerou – databáze pro účty a historii partií.
-- Spusť jednou v Supabase: SQL Editor → New query → vlož celý soubor → Run.

create table if not exists public.games (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at    timestamptz not null default now(),
  opponent      text not null check (opponent in ('builtin', 'stockfish', 'human')),
  level         smallint check (level between 0 and 63),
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

-- =====================================================================
-- Profily, rating (Elo), přátelé a výzvy. Spustitelné opakovaně.
-- Rating mění jen databáze sama (trigger při konci online partie).
-- =====================================================================

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text not null check (username ~ '^[A-Za-z0-9_.-]{3,20}$'),
  rating      integer not null default 400,
  peak_rating integer not null default 400,
  games       integer not null default 0,
  wins        integer not null default 0,
  draws       integer not null default 0,
  losses      integer not null default 0,
  created_at  timestamptz not null default now()
);
create unique index if not exists profiles_username_ci on public.profiles (lower(username));
create index if not exists profiles_rating on public.profiles (rating desc);
alter table public.profiles enable row level security;
drop policy if exists "profiles: číst všichni přihlášení" on public.profiles;
create policy "profiles: číst všichni přihlášení" on public.profiles for select to authenticated using (true);
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

create table if not exists public.friendships (
  requester  uuid not null references auth.users (id) on delete cascade,
  addressee  uuid not null references auth.users (id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
create index if not exists friendships_addressee on public.friendships (addressee);
alter table public.friendships enable row level security;
drop policy if exists "friendships: svoje" on public.friendships;
create policy "friendships: svoje" on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester, addressee));
revoke all on public.friendships from anon, authenticated;
grant select on public.friendships to authenticated;

-- online partie: výzva konkrétnímu hráči, hodnocená/přátelská, rating hráčů
alter table public.online_games add column if not exists invited uuid references auth.users (id) on delete cascade;
alter table public.online_games add column if not exists rated boolean not null default true;
alter table public.online_games add column if not exists white_rating integer;
alter table public.online_games add column if not exists black_rating integer;
alter table public.online_games add column if not exists white_delta integer;
alter table public.online_games add column if not exists black_delta integer;
create index if not exists online_games_invited on public.online_games (invited) where status = 'waiting';
drop policy if exists "online: hráči a čekající hry" on public.online_games;
drop policy if exists "online: hráči a pozvaní" on public.online_games;
-- hru vidí jen její hráči, zakladatel a pozvaný (kód se ověřuje ve funkci online_join)
create policy "online: hráči a pozvaní" on public.online_games for select to authenticated
  using ((select auth.uid()) in (white, black, creator, invited));

-- historie: jména, rating, změna ratingu, oblíbené
alter table public.games add column if not exists white_name text check (char_length(white_name) <= 40);
alter table public.games add column if not exists black_name text check (char_length(black_name) <= 40);
alter table public.games add column if not exists white_rating integer;
alter table public.games add column if not exists black_rating integer;
alter table public.games add column if not exists rating_delta integer;
alter table public.games add column if not exists favorite boolean not null default false;

-- profil: vytvoří se při prvním přihlášení, přezdívka musí být unikátní
create or replace function public.ensure_profile(p_name text)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare p public.profiles; base text; cand text; i int := 0;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into p from profiles where id = auth.uid();
  if found then return p; end if;
  base := left(regexp_replace(coalesce(p_name, ''), '[^A-Za-z0-9_.-]', '', 'g'), 16);
  if char_length(base) < 3 then base := 'hrac' || substr(md5(auth.uid()::text), 1, 4); end if;
  cand := base;
  while exists (select 1 from profiles where lower(username) = lower(cand)) loop
    i := i + 1;
    cand := left(base, 16) || (10 + floor(random() * 990))::int;
    if i > 20 then cand := 'hrac' || substr(md5(random()::text), 1, 8); end if;
  end loop;
  insert into profiles (id, username) values (auth.uid(), cand) returning * into p;
  return p;
end $$;

create or replace function public.set_username(p_username text)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare p public.profiles;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_username !~ '^[A-Za-z0-9_.-]{3,20}$' then raise exception 'bad_username'; end if;
  if exists (select 1 from profiles where lower(username) = lower(p_username) and id <> auth.uid()) then raise exception 'username_taken'; end if;
  update profiles set username = p_username where id = auth.uid() returning * into p;
  if not found then raise exception 'no_profile'; end if;
  return p;
end $$;

create or replace function public.friend_request(p_username text)
returns text language plpgsql security definer set search_path = public as $$
declare other uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id into other from profiles where lower(username) = lower(trim(p_username));
  if other is null then raise exception 'user_not_found'; end if;
  if other = auth.uid() then raise exception 'self'; end if;
  if exists (select 1 from friendships where requester = other and addressee = auth.uid()) then
    update friendships set status = 'accepted' where requester = other and addressee = auth.uid();
    return 'accepted';
  end if;
  if exists (select 1 from friendships where requester = auth.uid() and addressee = other) then return 'exists'; end if;
  if (select count(*) from friendships where requester = auth.uid() and status = 'pending') >= 50 then raise exception 'too_many'; end if;
  insert into friendships (requester, addressee) values (auth.uid(), other);
  return 'sent';
end $$;

create or replace function public.friend_respond(p_requester uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_accept then
    update friendships set status = 'accepted' where requester = p_requester and addressee = auth.uid() and status = 'pending';
  else
    delete from friendships where requester = p_requester and addressee = auth.uid() and status = 'pending';
  end if;
end $$;

create or replace function public.friend_remove(p_other uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from friendships where (requester = auth.uid() and addressee = p_other) or (requester = p_other and addressee = auth.uid());
end $$;

-- Elo: K = 40 prvních 30 partií, pak 20. Počítá se jen hodnocená partie s aspoň 2 tahy.
create or replace function public.online_rate() returns trigger
language plpgsql security definer set search_path = public as $$
declare pw public.profiles; pb public.profiles; sw float; ew float; dw int; db int;
begin
  if new.status = 'finished' and old.status is distinct from 'finished' and new.rated
     and cardinality(new.moves) >= 2 and new.white is not null and new.black is not null and new.white <> new.black
     and new.result is not null then
    select * into pw from profiles where id = new.white for update;
    select * into pb from profiles where id = new.black for update;
    if pw.id is null or pb.id is null then return new; end if;
    sw := case new.result when '1-0' then 1 when '0-1' then 0 else 0.5 end;
    ew := 1 / (1 + power(10, (pb.rating - pw.rating) / 400.0));
    dw := round((case when pw.games < 30 then 40 else 20 end) * (sw - ew));
    db := round((case when pb.games < 30 then 40 else 20 end) * ((1 - sw) - (1 - ew)));
    update profiles set rating = greatest(100, rating + dw), peak_rating = greatest(peak_rating, rating + dw), games = games + 1,
      wins = wins + (sw = 1)::int, draws = draws + (sw = 0.5)::int, losses = losses + (sw = 0)::int where id = pw.id;
    update profiles set rating = greatest(100, rating + db), peak_rating = greatest(peak_rating, rating + db), games = games + 1,
      wins = wins + (sw = 0)::int, draws = draws + (sw = 0.5)::int, losses = losses + (sw = 1)::int where id = pb.id;
    new.white_rating := pw.rating; new.black_rating := pb.rating;
    new.white_delta := dw; new.black_delta := db;
  end if;
  return new;
end $$;
drop trigger if exists online_rate on public.online_games;
create trigger online_rate before update on public.online_games for each row execute function public.online_rate();
revoke all on function public.online_rate() from public, anon, authenticated;

-- založení hry: navíc hodnocená/přátelská a výzva příteli
drop function if exists public.online_create(text, text, text);
create or replace function public.online_create(p_color text, p_time text, p_name text, p_rated boolean default true, p_invite uuid default null)
returns public.online_games language plpgsql security definer set search_path = public as $$
declare c text := p_color; g public.online_games; m int; s int; me public.profiles;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  me := ensure_profile(p_name);
  if c = 'random' then c := case when random() < 0.5 then 'w' else 'b' end; end if;
  if c not in ('w', 'b') then raise exception 'bad_color'; end if;
  if p_time !~ '^(none|[0-9]{1,3}\+[0-9]{1,3})$' then raise exception 'bad_time'; end if;
  if p_invite is not null and not exists (select 1 from friendships where status = 'accepted'
       and ((requester = auth.uid() and addressee = p_invite) or (requester = p_invite and addressee = auth.uid()))) then
    raise exception 'not_friend';
  end if;
  if (select count(*) from online_games where creator = auth.uid() and status = 'waiting') >= 5 then
    update online_games set status = 'aborted', updated_at = now() where creator = auth.uid() and status = 'waiting';
  end if;
  if p_time <> 'none' then m := split_part(p_time, '+', 1)::int; s := split_part(p_time, '+', 2)::int; end if;
  insert into online_games (creator, creator_color, time_control, base_ms, inc_ms, clock_w, clock_b, rated, invited,
                            white, black, white_name, black_name, white_rating, black_rating)
  values (auth.uid(), c, p_time, m * 60000, coalesce(s, 0) * 1000, m * 60000, m * 60000, coalesce(p_rated, true), p_invite,
          case when c = 'w' then auth.uid() end, case when c = 'b' then auth.uid() end,
          case when c = 'w' then me.username end, case when c = 'b' then me.username end,
          case when c = 'w' then me.rating end, case when c = 'b' then me.rating end)
  returning * into g;
  return g;
end $$;

create or replace function public.online_join(p_code text, p_name text)
returns public.online_games language plpgsql security definer set search_path = public as $$
declare g public.online_games; me public.profiles;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  me := ensure_profile(p_name);
  select * into g from online_games where code = upper(trim(p_code)) for update;
  if not found then raise exception 'not_found'; end if;
  if auth.uid() in (g.white, g.black) then return g; end if;
  if g.status <> 'waiting' then raise exception 'not_waiting'; end if;
  if g.invited is not null and g.invited <> auth.uid() then raise exception 'not_invited'; end if;
  update online_games set
    white = coalesce(white, auth.uid()), black = coalesce(black, auth.uid()),
    white_name = case when white is null then me.username else white_name end,
    black_name = case when black is null then me.username else black_name end,
    white_rating = case when white is null then me.rating else white_rating end,
    black_rating = case when black is null then me.rating else black_rating end,
    status = 'active', updated_at = now()
  where id = g.id returning * into g;
  return g;
end $$;

-- akce: navíc 'decline' (pozvaný odmítne výzvu); odveta přebírá hodnocení a aktuální rating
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
  if p_action = 'decline' then
    if g.invited is distinct from auth.uid() or g.status <> 'waiting' then raise exception 'not_allowed'; end if;
    update online_games set status = 'aborted', reason = 'Výzva odmítnuta', updated_at = now() where id = p_id returning * into g;
    return g;
  end if;
  me := online_my_color(g);
  if me is null then raise exception 'not_player'; end if;
  op := case when me = 'w' then 'b' else 'w' end;
  turn := case when cardinality(g.moves) % 2 = 0 then 'w' else 'b' end;

  if p_action = 'rematch' then
    if g.status <> 'finished' or g.rematch_id is not null then return g; end if;
    if g.rematch_offer = op then
      insert into online_games (creator, creator_color, time_control, base_ms, inc_ms, clock_w, clock_b, rated,
                                white, black, white_name, black_name, white_rating, black_rating, status)
      values (auth.uid(), op, g.time_control, g.base_ms, g.inc_ms, g.base_ms, g.base_ms, g.rated,
              g.black, g.white, g.black_name, g.white_name,
              (select rating from profiles where id = g.black), (select rating from profiles where id = g.white), 'active')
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
    if g.draw_offer is distinct from op then raise exception 'no_offer'; end if;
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

revoke all on function public.ensure_profile(text) from public, anon;
revoke all on function public.set_username(text) from public, anon;
revoke all on function public.friend_request(text) from public, anon;
revoke all on function public.friend_respond(uuid, boolean) from public, anon;
revoke all on function public.friend_remove(uuid) from public, anon;
revoke all on function public.online_create(text, text, text, boolean, uuid) from public, anon;
grant execute on function public.ensure_profile(text) to authenticated;
grant execute on function public.set_username(text) to authenticated;
grant execute on function public.friend_request(text) to authenticated;
grant execute on function public.friend_respond(uuid, boolean) to authenticated;
grant execute on function public.friend_remove(uuid) to authenticated;
grant execute on function public.online_create(text, text, text, boolean, uuid) to authenticated;

-- =====================================================================
-- Rating podle herního módu (bullet / blitz / rapid / klasika) + celkový,
-- historie ratingu pro graf a emoji reakce v online partii. Spustitelné opakovaně.
-- =====================================================================
create table if not exists public.ratings (
  user_id uuid not null references auth.users (id) on delete cascade,
  mode    text not null check (mode in ('bullet', 'blitz', 'rapid', 'classical')),
  rating  integer not null default 400,
  peak    integer not null default 400,
  games   integer not null default 0,
  wins    integer not null default 0,
  draws   integer not null default 0,
  losses  integer not null default 0,
  primary key (user_id, mode)
);
create index if not exists ratings_mode_rating on public.ratings (mode, rating desc);
alter table public.ratings enable row level security;
drop policy if exists "ratings: číst přihlášení" on public.ratings;
create policy "ratings: číst přihlášení" on public.ratings for select to authenticated using (true);
revoke all on public.ratings from anon, authenticated;
grant select on public.ratings to authenticated;

create table if not exists public.rating_history (
  id         bigserial primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  mode       text not null check (mode in ('overall', 'bullet', 'blitz', 'rapid', 'classical')),
  rating     integer not null,
  created_at timestamptz not null default now()
);
create index if not exists rating_history_user on public.rating_history (user_id, mode, created_at);
alter table public.rating_history enable row level security;
drop policy if exists "rating_history: číst přihlášení" on public.rating_history;
create policy "rating_history: číst přihlášení" on public.rating_history for select to authenticated using (true);
revoke all on public.rating_history from anon, authenticated;
grant select on public.rating_history to authenticated;

alter table public.online_games add column if not exists react_w text;
alter table public.online_games add column if not exists react_b text;
alter table public.online_games add column if not exists react_at_w timestamptz;
alter table public.online_games add column if not exists react_at_b timestamptz;

-- mód podle tempa: odhad = minuty·60 + 40·přídavek (jako chess.com)
create or replace function public.online_mode(p_time text) returns text language sql immutable as $$
  select case when p_time is null or p_time !~ '^[0-9]+\+[0-9]+$' then 'classical'
    else case when split_part(p_time, '+', 1)::int * 60 + 40 * split_part(p_time, '+', 2)::int < 180 then 'bullet'
              when split_part(p_time, '+', 1)::int * 60 + 40 * split_part(p_time, '+', 2)::int < 600 then 'blitz'
              when split_part(p_time, '+', 1)::int * 60 + 40 * split_part(p_time, '+', 2)::int < 3600 then 'rapid'
              else 'classical' end end $$;

create or replace function public.online_mode_rating(p_user uuid, p_time text) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce((select rating from ratings where user_id = p_user and mode = online_mode(p_time)), 400) $$;

-- Elo po hodnocené partii: rating módu (K 40 / 20 po 30 partiích v módu) i celkový rating
create or replace function public.online_rate() returns trigger
language plpgsql security definer set search_path = public as $$
declare m text; pw public.profiles; pb public.profiles; rw public.ratings; rb public.ratings;
        sw float; ew float; dw int; db int; ow int; ob int;
begin
  if new.status = 'finished' and old.status is distinct from 'finished' and new.rated
     and cardinality(new.moves) >= 2 and new.white is not null and new.black is not null and new.white <> new.black
     and new.result is not null then
    select * into pw from profiles where id = new.white for update;
    select * into pb from profiles where id = new.black for update;
    if pw.id is null or pb.id is null then return new; end if;
    m := online_mode(new.time_control);
    insert into ratings (user_id, mode) values (new.white, m), (new.black, m) on conflict do nothing;
    select * into rw from ratings where user_id = new.white and mode = m for update;
    select * into rb from ratings where user_id = new.black and mode = m for update;
    sw := case new.result when '1-0' then 1 when '0-1' then 0 else 0.5 end;
    -- rating módu
    ew := 1 / (1 + power(10, (rb.rating - rw.rating) / 400.0));
    dw := round((case when rw.games < 30 then 40 else 20 end) * (sw - ew));
    db := round((case when rb.games < 30 then 40 else 20 end) * ((1 - sw) - (1 - ew)));
    update ratings set rating = greatest(100, rating + dw), peak = greatest(peak, rating + dw), games = games + 1,
      wins = wins + (sw = 1)::int, draws = draws + (sw = 0.5)::int, losses = losses + (sw = 0)::int where user_id = rw.user_id and mode = m;
    update ratings set rating = greatest(100, rating + db), peak = greatest(peak, rating + db), games = games + 1,
      wins = wins + (sw = 0)::int, draws = draws + (sw = 0.5)::int, losses = losses + (sw = 1)::int where user_id = rb.user_id and mode = m;
    -- celkový rating
    ew := 1 / (1 + power(10, (pb.rating - pw.rating) / 400.0));
    ow := round((case when pw.games < 30 then 40 else 20 end) * (sw - ew));
    ob := round((case when pb.games < 30 then 40 else 20 end) * ((1 - sw) - (1 - ew)));
    update profiles set rating = greatest(100, rating + ow), peak_rating = greatest(peak_rating, rating + ow), games = games + 1,
      wins = wins + (sw = 1)::int, draws = draws + (sw = 0.5)::int, losses = losses + (sw = 0)::int where id = pw.id;
    update profiles set rating = greatest(100, rating + ob), peak_rating = greatest(peak_rating, rating + ob), games = games + 1,
      wins = wins + (sw = 0)::int, draws = draws + (sw = 0.5)::int, losses = losses + (sw = 1)::int where id = pb.id;
    insert into rating_history (user_id, mode, rating) values
      (pw.id, m, greatest(100, rw.rating + dw)), (pb.id, m, greatest(100, rb.rating + db)),
      (pw.id, 'overall', greatest(100, pw.rating + ow)), (pb.id, 'overall', greatest(100, pb.rating + ob));
    new.white_rating := rw.rating; new.black_rating := rb.rating;
    new.white_delta := dw; new.black_delta := db;
  end if;
  return new;
end $$;
revoke all on function public.online_rate() from public, anon, authenticated;

-- emoji reakce soupeři (jen vybrané emoji, nejvýš jedna za 1,5 s)
create or replace function public.online_react(p_id uuid, p_emoji text)
returns public.online_games language plpgsql security definer set search_path = public as $$
declare g public.online_games; me text;
begin
  if p_emoji not in ('👍', '👏', '😂', '😮', '😅', '🔥', '🤝', '😢', '🤔', '❤️') then raise exception 'bad_emoji'; end if;
  select * into g from online_games where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  me := online_my_color(g);
  if me is null then raise exception 'not_player'; end if;
  if coalesce(case when me = 'w' then g.react_at_w else g.react_at_b end, '-infinity') > now() - interval '1.5 seconds' then return g; end if;
  if me = 'w' then
    update online_games set react_w = p_emoji, react_at_w = now(), updated_at = now() where id = p_id returning * into g;
  else
    update online_games set react_b = p_emoji, react_at_b = now(), updated_at = now() where id = p_id returning * into g;
  end if;
  return g;
end $$;

create or replace function public.online_create(p_color text, p_time text, p_name text, p_rated boolean default true, p_invite uuid default null)
returns public.online_games language plpgsql security definer set search_path = public as $$
declare c text := p_color; g public.online_games; m int; s int; me public.profiles; r int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  me := ensure_profile(p_name);
  if c = 'random' then c := case when random() < 0.5 then 'w' else 'b' end; end if;
  if c not in ('w', 'b') then raise exception 'bad_color'; end if;
  if p_time !~ '^(none|[0-9]{1,3}\+[0-9]{1,3})$' then raise exception 'bad_time'; end if;
  if p_invite is not null and not exists (select 1 from friendships where status = 'accepted'
       and ((requester = auth.uid() and addressee = p_invite) or (requester = p_invite and addressee = auth.uid()))) then
    raise exception 'not_friend';
  end if;
  if (select count(*) from online_games where creator = auth.uid() and status = 'waiting') >= 5 then
    update online_games set status = 'aborted', updated_at = now() where creator = auth.uid() and status = 'waiting';
  end if;
  r := online_mode_rating(auth.uid(), p_time);
  if p_time <> 'none' then m := split_part(p_time, '+', 1)::int; s := split_part(p_time, '+', 2)::int; end if;
  insert into online_games (creator, creator_color, time_control, base_ms, inc_ms, clock_w, clock_b, rated, invited,
                            white, black, white_name, black_name, white_rating, black_rating)
  values (auth.uid(), c, p_time, m * 60000, coalesce(s, 0) * 1000, m * 60000, m * 60000, coalesce(p_rated, true), p_invite,
          case when c = 'w' then auth.uid() end, case when c = 'b' then auth.uid() end,
          case when c = 'w' then me.username end, case when c = 'b' then me.username end,
          case when c = 'w' then r end, case when c = 'b' then r end)
  returning * into g;
  return g;
end $$;

create or replace function public.online_join(p_code text, p_name text)
returns public.online_games language plpgsql security definer set search_path = public as $$
declare g public.online_games; me public.profiles; r int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  me := ensure_profile(p_name);
  select * into g from online_games where code = upper(trim(p_code)) for update;
  if not found then raise exception 'not_found'; end if;
  if auth.uid() in (g.white, g.black) then return g; end if;
  if g.status <> 'waiting' then raise exception 'not_waiting'; end if;
  if g.invited is not null and g.invited <> auth.uid() then raise exception 'not_invited'; end if;
  r := online_mode_rating(auth.uid(), g.time_control);
  update online_games set
    white = coalesce(white, auth.uid()), black = coalesce(black, auth.uid()),
    white_name = case when white is null then me.username else white_name end,
    black_name = case when black is null then me.username else black_name end,
    white_rating = case when white is null then r else white_rating end,
    black_rating = case when black is null then r else black_rating end,
    status = 'active', updated_at = now()
  where id = g.id returning * into g;
  return g;
end $$;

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
  if p_action = 'decline' then
    if g.invited is distinct from auth.uid() or g.status <> 'waiting' then raise exception 'not_allowed'; end if;
    update online_games set status = 'aborted', reason = 'Výzva odmítnuta', updated_at = now() where id = p_id returning * into g;
    return g;
  end if;
  me := online_my_color(g);
  if me is null then raise exception 'not_player'; end if;
  op := case when me = 'w' then 'b' else 'w' end;
  turn := case when cardinality(g.moves) % 2 = 0 then 'w' else 'b' end;

  if p_action = 'rematch' then
    if g.status <> 'finished' or g.rematch_id is not null then return g; end if;
    if g.rematch_offer = op then
      insert into online_games (creator, creator_color, time_control, base_ms, inc_ms, clock_w, clock_b, rated,
                                white, black, white_name, black_name, white_rating, black_rating, status)
      values (auth.uid(), op, g.time_control, g.base_ms, g.inc_ms, g.base_ms, g.base_ms, g.rated,
              g.black, g.white, g.black_name, g.white_name,
              online_mode_rating(g.black, g.time_control), online_mode_rating(g.white, g.time_control), 'active')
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
    if g.draw_offer is distinct from op then raise exception 'no_offer'; end if;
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

revoke all on function public.online_react(uuid, text) from public, anon;
revoke all on function public.online_mode_rating(uuid, text) from public, anon;
grant execute on function public.online_react(uuid, text) to authenticated;
grant execute on function public.online_mode_rating(uuid, text) to authenticated;

-- =====================================================================
-- Rychlá hra online: najde soupeře, který hledá partii se stejným tempem, jinak vytvoří hledání.
-- =====================================================================
alter table public.online_games add column if not exists seek boolean not null default false;
create index if not exists online_games_seek on public.online_games (time_control, created_at) where status = 'waiting' and seek;

create or replace function public.online_seek(p_time text, p_name text, p_rated boolean default true)
returns public.online_games language plpgsql security definer set search_path = public as $$
declare g public.online_games; me public.profiles; r int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_time !~ '^(none|[0-9]{1,3}\+[0-9]{1,3})$' then raise exception 'bad_time'; end if;
  me := ensure_profile(p_name);
  update online_games set status = 'aborted', updated_at = now() where creator = auth.uid() and status = 'waiting' and seek;
  r := online_mode_rating(auth.uid(), p_time);
  select * into g from online_games
   where status = 'waiting' and seek and invited is null and time_control = p_time and rated = coalesce(p_rated, true)
     and creator <> auth.uid() and created_at > now() - interval '15 minutes'
   order by abs(coalesce(white_rating, black_rating, 400) - r), created_at
   limit 1 for update skip locked;
  if found then
    update online_games set
      white = coalesce(white, auth.uid()), black = coalesce(black, auth.uid()),
      white_name = case when white is null then me.username else white_name end,
      black_name = case when black is null then me.username else black_name end,
      white_rating = case when white is null then r else white_rating end,
      black_rating = case when black is null then r else black_rating end,
      status = 'active', updated_at = now()
    where id = g.id returning * into g;
    return g;
  end if;
  g := online_create('random', p_time, p_name, p_rated, null);
  update online_games set seek = true where id = g.id returning * into g;
  return g;
end $$;
revoke all on function public.online_seek(text, text, boolean) from public, anon;
grant execute on function public.online_seek(text, text, boolean) to authenticated;

-- =====================================================================
-- Boti: partie proti postavičkám (opponent = 'bot', level = pořadí bota v engines.js)
-- =====================================================================
alter table public.games drop constraint if exists games_opponent_check;
alter table public.games add constraint games_opponent_check check (opponent in ('builtin', 'stockfish', 'human', 'online', 'bot'));

-- =====================================================================
-- Bilance proti botům (výhry, prohry, remízy, nejlepší hvězdičky) – synchronizace mezi zařízeními
-- =====================================================================
create table if not exists public.bot_records (
  user_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  bot        smallint not null check (bot between 0 and 63),
  w          integer not null default 0 check (w between 0 and 100000),
  l          integer not null default 0 check (l between 0 and 100000),
  d          integer not null default 0 check (d between 0 and 100000),
  stars      smallint not null default 0 check (stars between 0 and 3),
  updated_at timestamptz not null default now(),
  primary key (user_id, bot)
);
alter table public.bot_records enable row level security;
drop policy if exists "bot_records own select" on public.bot_records;
drop policy if exists "bot_records own insert" on public.bot_records;
drop policy if exists "bot_records own update" on public.bot_records;
create policy "bot_records own select" on public.bot_records for select to authenticated using (user_id = auth.uid());
create policy "bot_records own insert" on public.bot_records for insert to authenticated with check (user_id = auth.uid());
create policy "bot_records own update" on public.bot_records for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.bot_records from anon, public;
grant select, insert, update on public.bot_records to authenticated;

-- =====================================================================
-- Počítadla pro úspěchy (rozbory, brilantní tahy, partie s trenérem) – synchronizace mezi zařízeními
-- =====================================================================
create table if not exists public.user_stats (
  user_id    uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  reviews    integer not null default 0 check (reviews between 0 and 1000000),
  brilliant  integer not null default 0 check (brilliant between 0 and 1000000),
  coach      integer not null default 0 check (coach between 0 and 1000000),
  updated_at timestamptz not null default now()
);
alter table public.user_stats enable row level security;
drop policy if exists "user_stats own select" on public.user_stats;
drop policy if exists "user_stats own insert" on public.user_stats;
drop policy if exists "user_stats own update" on public.user_stats;
create policy "user_stats own select" on public.user_stats for select to authenticated using (user_id = auth.uid());
create policy "user_stats own insert" on public.user_stats for insert to authenticated with check (user_id = auth.uid());
create policy "user_stats own update" on public.user_stats for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.user_stats from anon, public;
grant select, insert, update on public.user_stats to authenticated;

-- =====================================================================
-- Profilový obrázek, rating úloh a úložiště fotek. Spustitelné opakovaně.
-- =====================================================================
alter table public.profiles add column if not exists avatar text;
alter table public.profiles drop constraint if exists profiles_avatar_check;
alter table public.profiles add constraint profiles_avatar_check
  check (avatar is null or avatar ~ '^(p:[kqrbnp]-[0-9]{1,2}|u:[0-9]{1,15})$');
alter table public.profiles add column if not exists puzzle_rating integer not null default 800;
alter table public.profiles add column if not exists puzzle_peak   integer not null default 800;
alter table public.profiles add column if not exists puzzles       integer not null default 0;
alter table public.profiles add column if not exists puzzles_won   integer not null default 0;

-- obrázek: p:<figurka>-<barva> (vlastní kresba) nebo u:<verze> (fotka v úložišti avatars/<id>.webp)
create or replace function public.set_avatar(p_avatar text)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare p public.profiles;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_avatar is not null and p_avatar !~ '^(p:[kqrbnp]-[0-9]{1,2}|u:[0-9]{1,15})$' then raise exception 'bad_avatar'; end if;
  update profiles set avatar = p_avatar where id = auth.uid() returning * into p;
  return p;
end $$;
revoke all on function public.set_avatar(text) from public, anon;
grant execute on function public.set_avatar(text) to authenticated;

-- úlohy: počítá se jen první pokus o každou úlohu (jako na lichess)
create table if not exists public.puzzle_log (
  user_id    uuid not null references auth.users (id) on delete cascade,
  puzzle_id  text not null check (puzzle_id ~ '^[A-Za-z0-9]{3,12}$'),
  win        boolean not null,
  created_at timestamptz not null default now(),
  primary key (user_id, puzzle_id)
);
alter table public.puzzle_log enable row level security;
revoke all on public.puzzle_log from anon, authenticated, public;

create or replace function public.puzzle_result(p_id text, p_rating integer, p_win boolean)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare p public.profiles; k int; e float; d int; n int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_rating is null or p_rating < 300 or p_rating > 3500 or p_win is null then raise exception 'bad_puzzle'; end if;
  select * into p from profiles where id = auth.uid() for update;
  if not found then raise exception 'no_profile'; end if;
  insert into puzzle_log (user_id, puzzle_id, win) values (auth.uid(), p_id, p_win) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return p; end if;                       -- tuhle úlohu už řešil, rating se nemění
  k := case when p.puzzles < 20 then 40 else 20 end;
  e := 1 / (1 + power(10, (p_rating - p.puzzle_rating) / 400.0));
  d := round(k * ((case when p_win then 1 else 0 end) - e));
  update profiles set puzzle_rating = greatest(100, puzzle_rating + d), puzzle_peak = greatest(puzzle_peak, puzzle_rating + d),
    puzzles = puzzles + 1, puzzles_won = puzzles_won + (case when p_win then 1 else 0 end)
   where id = auth.uid() returning * into p;
  return p;
end $$;
revoke all on function public.puzzle_result(text, integer, boolean) from public, anon;
grant execute on function public.puzzle_result(text, integer, boolean) to authenticated;

-- úložiště profilových fotek: veřejně čitelné, každý zapisuje jen soubor <své id>.webp (max 200 kB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 204800, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = 204800, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "avatars own select" on storage.objects;
drop policy if exists "avatars own insert" on storage.objects;
drop policy if exists "avatars own update" on storage.objects;
drop policy if exists "avatars own delete" on storage.objects;
create policy "avatars own select" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and name = auth.uid()::text || '.webp');
create policy "avatars own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and name = auth.uid()::text || '.webp');
create policy "avatars own update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and name = auth.uid()::text || '.webp')
  with check (bucket_id = 'avatars' and name = auth.uid()::text || '.webp');
create policy "avatars own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and name = auth.uid()::text || '.webp');

-- rating úloh začíná na 800 (nejlehčí úlohy na lichess mají kolem 800)
alter table public.profiles alter column puzzle_rating set default 800;
alter table public.profiles alter column puzzle_peak set default 800;

-- =====================================================================
-- Šachy pro 3 hráče online (tri.js). Tahy přepočítávají klienti všech tří hráčů;
-- server hlídá, kdo smí táhnout, pořadí tahů, čas a hodnocení (mód 'tri').
-- =====================================================================
alter table public.ratings drop constraint if exists ratings_mode_check;
alter table public.ratings add constraint ratings_mode_check check (mode in ('bullet', 'blitz', 'rapid', 'classical', 'tri'));
alter table public.rating_history drop constraint if exists rating_history_mode_check;
alter table public.rating_history add constraint rating_history_mode_check check (mode in ('overall', 'bullet', 'blitz', 'rapid', 'classical', 'tri'));

create table if not exists public.tri_games (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  creator      uuid not null references auth.users (id) on delete cascade,
  players      uuid[] not null default array[null, null, null]::uuid[] check (cardinality(players) = 3),
  names        text[] not null default array[null, null, null]::text[] check (cardinality(names) = 3),
  ratings      integer[] not null default array[null, null, null]::integer[] check (cardinality(ratings) = 3),
  deltas       integer[] check (deltas is null or cardinality(deltas) = 3),
  time_control text not null check (time_control ~ '^(none|[0-9]{1,3}\+[0-9]{1,3})$'),
  base_ms      integer,
  inc_ms       integer not null default 0,
  clocks       integer[] check (clocks is null or cardinality(clocks) = 3),
  moves        text[] not null default '{}' check (cardinality(moves) <= 3000),
  last_move_at timestamptz,
  turn         smallint not null default 0 check (turn between 0 and 2),
  alive        boolean[] not null default array[true, true, true] check (cardinality(alive) = 3),
  places       smallint[] check (places is null or cardinality(places) = 3),
  status       text not null default 'waiting' check (status in ('waiting', 'active', 'finished', 'aborted')),
  reason       text check (char_length(reason) <= 100),
  rated        boolean not null default true,
  seek         boolean not null default false
);
alter table public.tri_games enable row level security;
drop policy if exists "tri: hráči a čekající hry" on public.tri_games;
create policy "tri: hráči a čekající hry" on public.tri_games for select to authenticated
  using ((select auth.uid()) = any (players) or (select auth.uid()) = creator or status = 'waiting');
revoke all on public.tri_games from anon, authenticated;
grant select on public.tri_games to authenticated;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'tri_games') then
    alter publication supabase_realtime add table public.tri_games;
  end if;
end $$;

create or replace function public.tri_rating(p_user uuid) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce((select rating from ratings where user_id = p_user and mode = 'tri'), 400) $$;
revoke all on function public.tri_rating(uuid) from public, anon, authenticated;

-- vsadí volajícího na náhodné volné místo; se třetím hráčem hra začíná
create or replace function public.tri_seat(p_id uuid, p_name text) returns public.tri_games
language plpgsql security definer set search_path = public as $$
declare g public.tri_games; me public.profiles; free int[]; s int;
begin
  select * into g from tri_games where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if auth.uid() = any (g.players) then return g; end if;
  if g.status <> 'waiting' then raise exception 'not_waiting'; end if;
  me := ensure_profile(p_name);
  select array_agg(i) into free from generate_subscripts(g.players, 1) i where g.players[i] is null;
  if free is null then raise exception 'not_waiting'; end if;
  s := free[1 + floor(random() * cardinality(free))::int];
  g.players[s] := auth.uid(); g.names[s] := me.username; g.ratings[s] := tri_rating(auth.uid());
  update tri_games set players = g.players, names = g.names, ratings = g.ratings, updated_at = now(),
    status = case when cardinality(free) = 1 then 'active' else 'waiting' end,
    last_move_at = case when cardinality(free) = 1 then now() else null end
   where id = p_id returning * into g;
  return g;
end $$;
revoke all on function public.tri_seat(uuid, text) from public, anon, authenticated;

create or replace function public.tri_create(p_time text, p_name text, p_rated boolean default true)
returns public.tri_games language plpgsql security definer set search_path = public as $$
declare g public.tri_games; b int; i int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_time is null or p_time !~ '^(none|[0-9]{1,3}\+[0-9]{1,3})$' then raise exception 'bad_time'; end if;
  perform ensure_profile(p_name);
  update tri_games set status = 'aborted', updated_at = now() where creator = auth.uid() and status = 'waiting';
  b := case when p_time = 'none' then null else split_part(p_time, '+', 1)::int * 60000 end;
  if b = 0 then raise exception 'bad_time'; end if;
  i := case when p_time = 'none' then 0 else split_part(p_time, '+', 2)::int * 1000 end;
  insert into tri_games (creator, time_control, base_ms, inc_ms, clocks, rated)
  values (auth.uid(), p_time, b, i, case when b is null then null else array[b, b, b] end, coalesce(p_rated, true))
  returning * into g;
  return tri_seat(g.id, p_name);
end $$;
revoke all on function public.tri_create(text, text, boolean) from public, anon;
grant execute on function public.tri_create(text, text, boolean) to authenticated;

create or replace function public.tri_join(p_code text, p_name text)
returns public.tri_games language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id into gid from tri_games where code = upper(trim(p_code));
  if gid is null then raise exception 'not_found'; end if;
  return tri_seat(gid, p_name);
end $$;
revoke all on function public.tri_join(text, text) from public, anon;
grant execute on function public.tri_join(text, text) to authenticated;

-- rychlá hra: přidá se k čekající veřejné hře se stejným tempem (nejdřív k té nejplnější), jinak založí novou
create or replace function public.tri_seek(p_time text, p_name text, p_rated boolean default true)
returns public.tri_games language plpgsql security definer set search_path = public as $$
declare g public.tri_games;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_time is null or p_time !~ '^(none|[0-9]{1,3}\+[0-9]{1,3})$' then raise exception 'bad_time'; end if;
  select * into g from tri_games
   where status = 'waiting' and seek and time_control = p_time and rated = coalesce(p_rated, true)
     and not (auth.uid() = any (players)) and updated_at > now() - interval '15 minutes'
   order by (select count(*) from unnest(players) x where x is null), created_at
   limit 1 for update skip locked;
  if found then
    update tri_games set status = 'aborted', updated_at = now() where creator = auth.uid() and status = 'waiting';
    return tri_seat(g.id, p_name);
  end if;
  g := tri_create(p_time, p_name, p_rated);
  update tri_games set seek = true where id = g.id returning * into g;
  return g;
end $$;
revoke all on function public.tri_seek(text, text, boolean) from public, anon;
grant execute on function public.tri_seek(text, text, boolean) to authenticated;

-- odchod z čekající hry (poslední hráč ji zruší)
create or replace function public.tri_leave(p_id uuid)
returns public.tri_games language plpgsql security definer set search_path = public as $$
declare g public.tri_games; s int;
begin
  select * into g from tri_games where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  s := array_position(g.players, auth.uid());
  if s is null or g.status <> 'waiting' then return g; end if;
  g.players[s] := null; g.names[s] := null; g.ratings[s] := null;
  update tri_games set players = g.players, names = g.names, ratings = g.ratings, updated_at = now(),
    status = case when g.players[1] is null and g.players[2] is null and g.players[3] is null then 'aborted' else 'waiting' end
   where id = p_id returning * into g;
  return g;
end $$;
revoke all on function public.tri_leave(uuid) from public, anon;
grant execute on function public.tri_leave(uuid) to authenticated;

-- tah: „12-44“ (+ proměna q/r/b/n), vzdání „R<hráč>“ (jen sám za sebe), propadnutí času „T<hráč>“ (ověří server).
-- Nový stav (kdo je na tahu, kdo ještě hraje, konečné pořadí) spočítá klient podle pravidel v tri.js.
create or replace function public.tri_move(p_id uuid, p_ply integer, p_move text, p_turn integer, p_alive boolean[],
  p_places smallint[] default null, p_reason text default null)
returns public.tri_games language plpgsql security definer set search_path = public as $$
declare g public.tri_games; s int; k int; el int; n int := 0;
begin
  select * into g from tri_games where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  s := array_position(g.players, auth.uid());
  if s is null then raise exception 'not_player'; end if;
  if g.status <> 'active' then raise exception 'not_active'; end if;
  if p_ply is distinct from cardinality(g.moves) then raise exception 'out_of_sync'; end if;
  el := coalesce((extract(epoch from now() - g.last_move_at) * 1000)::int, 0);
  k := g.turn + 1;
  if p_move ~ '^[0-9]{1,2}-[0-9]{1,2}[qrbn]?$' then
    if k <> s or not g.alive[s] then raise exception 'not_your_turn'; end if;
    if g.clocks is not null then
      if g.clocks[s] - el <= 0 then raise exception 'flag'; end if;
      g.clocks[s] := g.clocks[s] - el + g.inc_ms;
    end if;
    g.last_move_at := now();
  elsif p_move = 'R' || (s - 1) then
    if not g.alive[s] then raise exception 'not_active'; end if;
    if k = s then
      if g.clocks is not null then g.clocks[s] := greatest(0, g.clocks[s] - el); end if;
      g.last_move_at := now();
    end if;
  elsif p_move = 'T' || (k - 1) then
    if g.clocks is null or g.clocks[k] - el > 0 then raise exception 'not_flagged'; end if;
    g.clocks[k] := 0; g.last_move_at := now();
  else
    raise exception 'bad_move';
  end if;
  -- nový stav: nikdo neožije, na tahu je hrající hráč, konec jen s pořadím
  if p_alive is null or cardinality(p_alive) <> 3 or p_turn is null or p_turn not between 0 and 2 then raise exception 'bad_state'; end if;
  for i in 1..3 loop
    if p_alive[i] is null or (p_alive[i] and not g.alive[i]) then raise exception 'bad_state'; end if;
    if p_alive[i] then n := n + 1; end if;
  end loop;
  -- kdo vzdal nebo propadl čas, vypadává; kdo táhl, hraje dál
  if (p_move ~ '^R' and p_alive[s]) or (p_move ~ '^T' and p_alive[k]) or (p_move ~ '^[0-9]' and not p_alive[s]) then raise exception 'bad_state'; end if;
  if p_places is null then
    if n < 2 or not p_alive[p_turn + 1] then raise exception 'bad_state'; end if;
    -- další na tahu: po tahu, propadnutí času nebo vzdání hráče na tahu první hrající za ním; jinak se nemění
    if p_move ~ '^R' and k <> s then
      if p_turn <> k - 1 then raise exception 'bad_state'; end if;
    elsif p_turn <> (case when p_alive[k % 3 + 1] then k % 3 else (k + 1) % 3 end) then raise exception 'bad_state';
    end if;
  else
    if cardinality(p_places) <> 3 or exists (select 1 from unnest(p_places) x where x is null or x not between 1 and 3) then raise exception 'bad_state'; end if;
  end if;
  update tri_games set moves = moves || p_move, clocks = g.clocks, last_move_at = g.last_move_at, turn = p_turn, alive = p_alive,
    places = p_places, reason = left(p_reason, 100), updated_at = now(),
    status = case when p_places is null then 'active' else 'finished' end
   where id = p_id returning * into g;
  return g;
end $$;
revoke all on function public.tri_move(uuid, integer, text, integer, boolean[], smallint[], text) from public, anon;
grant execute on function public.tri_move(uuid, integer, text, integer, boolean[], smallint[], text) to authenticated;

-- hodnocení: každý hráč se porovná s oběma soupeři podle pořadí (Elo po dvojicích, K 40 / 20 po 30 partiích, rozdělené na dva soupeře)
create or replace function public.tri_rate() returns trigger
language plpgsql security definer set search_path = public as $$
declare r int[] := array[0, 0, 0]; g int[] := array[0, 0, 0]; d float[] := array[0, 0, 0]; di int[]; sc float; e float; ri int; gi int;
begin
  if new.status = 'finished' and old.status is distinct from 'finished' and new.rated and new.places is not null
     and cardinality(new.moves) >= 3 and new.players[1] is not null and new.players[2] is not null and new.players[3] is not null
     and new.players[1] <> new.players[2] and new.players[1] <> new.players[3] and new.players[2] <> new.players[3] then
    insert into ratings (user_id, mode) select unnest(new.players), 'tri' on conflict do nothing;
    for i in 1..3 loop
      select rating, games into ri, gi from ratings where user_id = new.players[i] and mode = 'tri' for update;
      r[i] := ri; g[i] := gi;
    end loop;
    for i in 1..3 loop
      for j in 1..3 loop
        if i <> j then
          sc := case when new.places[i] < new.places[j] then 1 when new.places[i] = new.places[j] then 0.5 else 0 end;
          e := 1 / (1 + power(10, (r[j] - r[i]) / 400.0));
          d[i] := d[i] + (case when g[i] < 30 then 40 else 20 end) / 2.0 * (sc - e);
        end if;
      end loop;
    end loop;
    di := array[round(d[1])::int, round(d[2])::int, round(d[3])::int];
    for i in 1..3 loop
      update ratings set rating = greatest(100, rating + di[i]), peak = greatest(peak, rating + di[i]), games = games + 1,
        wins = wins + (new.places[i] = 1 and (select count(*) from unnest(new.places) x where x = 1) = 1)::int,
        draws = draws + (new.places[i] = 1 and (select count(*) from unnest(new.places) x where x = 1) > 1)::int,
        losses = losses + (new.places[i] > 1)::int
       where user_id = new.players[i] and mode = 'tri';
      insert into rating_history (user_id, mode, rating) values (new.players[i], 'tri', greatest(100, r[i] + di[i]));
    end loop;
    new.ratings := r; new.deltas := di;
  end if;
  return new;
end $$;
revoke all on function public.tri_rate() from public, anon, authenticated;
drop trigger if exists tri_rate on public.tri_games;
create trigger tri_rate before update on public.tri_games for each row execute function public.tri_rate();

-- =====================================================================
-- Administrace: přehled uživatelů a provozu. Jen pro účty v tabulce admins.
-- Admina přidáš jen tady v SQL editoru (z aplikace to nejde):
--   insert into public.admins (user_id) select id from public.profiles where username = 'TVOJE_JMENO';
-- Všechny funkce jsou jen ke čtení a samy kontrolují, že je volající admin.
-- =====================================================================
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from admins where user_id = auth.uid()) $$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create or replace function public.admin_overview() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return json_build_object(
    'users',        (select count(*) from auth.users),
    'users_7d',     (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'active_7d',    (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
    'unconfirmed',  (select count(*) from auth.users where email_confirmed_at is null),
    'games',        (select count(*) from games),
    'games_7d',     (select count(*) from games where created_at > now() - interval '7 days'),
    'physical',     (select count(*) from games where mode = 'physical'),
    'online',       (select count(*) from online_games where status = 'finished'),
    'online_live',  (select count(*) from online_games where status = 'active'),
    'waiting',      (select count(*) from online_games where status = 'waiting') + (select count(*) from tri_games where status = 'waiting'),
    'tri',          (select count(*) from tri_games where status = 'finished'),
    'tri_live',     (select count(*) from tri_games where status = 'active'),
    'puzzles',      (select coalesce(sum(puzzles), 0) from profiles),
    'friendships',  (select count(*) from friendships where status = 'accepted'),
    'daily', (select json_agg(json_build_object('d', d::date,
                'users', (select count(*) from auth.users u where u.created_at::date = d::date),
                'games', (select count(*) from games g where g.created_at::date = d::date)
                       + (select count(*) from online_games o where o.created_at::date = d::date and o.status = 'finished')) order by d)
              from generate_series(current_date - 29, current_date, interval '1 day') d),
    'opponents', (select json_object_agg(opponent, n) from (select opponent, count(*) n from games group by opponent) x)
  );
end $$;
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;

create or replace function public.admin_users(p_search text default null)
returns table (id uuid, email text, username text, avatar text, created_at timestamptz, last_sign_in_at timestamptz,
  confirmed boolean, rating integer, peak_rating integer, rated_games integer, puzzles integer, puzzle_rating integer,
  saved_games bigint, friends bigint, admin boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return query
  select u.id, u.email::text, p.username, p.avatar, u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null,
    p.rating, p.peak_rating, p.games, p.puzzles, p.puzzle_rating,
    (select count(*) from games g where g.user_id = u.id),
    (select count(*) from friendships f where f.status = 'accepted' and u.id in (f.requester, f.addressee)),
    exists (select 1 from admins a where a.user_id = u.id)
  from auth.users u left join profiles p on p.id = u.id
  where p_search is null or p_search = '' or u.email ilike '%' || p_search || '%' or p.username ilike '%' || p_search || '%'
  order by u.created_at desc
  limit 500;
end $$;
revoke all on function public.admin_users(text) from public, anon;
grant execute on function public.admin_users(text) to authenticated;

-- posledních 50 uložených partií uživatele (bez PGN, to zůstává soukromé)
create or replace function public.admin_user_games(p_user uuid)
returns table (created_at timestamptz, opponent text, opponent_name text, level smallint, color text, player_result text,
  reason text, mode text, time_control text, moves smallint, rating_delta integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return query select g.created_at, g.opponent, g.opponent_name, g.level, g.color, g.player_result, g.reason, g.mode,
    g.time_control, g.moves, g.rating_delta
  from games g where g.user_id = p_user order by g.created_at desc limit 50;
end $$;
revoke all on function public.admin_user_games(uuid) from public, anon;
grant execute on function public.admin_user_games(uuid) to authenticated;

-- právě běžící a čekající online partie (dvou i tří hráčů)
create or replace function public.admin_live()
returns table (kind text, status text, code text, players text, time_control text, moves integer, rated boolean, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return query
  select '2'::text, o.status, o.code, concat_ws(' – ', coalesce(o.white_name, '?'), coalesce(o.black_name, '?')), o.time_control,
    cardinality(o.moves), o.rated, o.updated_at
  from online_games o where o.status in ('active', 'waiting') and o.updated_at > now() - interval '1 day'
  union all
  select '3'::text, t.status, t.code, array_to_string(array(select coalesce(x, '?') from unnest(t.names) x), ' – '), t.time_control,
    cardinality(t.moves), t.rated, t.updated_at
  from tri_games t where t.status in ('active', 'waiting') and t.updated_at > now() - interval '1 day'
  order by 8 desc limit 200;
end $$;
revoke all on function public.admin_live() from public, anon;
grant execute on function public.admin_live() to authenticated;

-- ================================================================ anticheat
-- Server měří, jak dlouho hráč přemýšlel nad každým tahem (od předchozího tahu do jeho tahu).
-- Klient čas nijak neposílá, takže ho nejde podvrhnout. Rozbor tahů dělá admin ve své aplikaci
-- (Stockfish v prohlížeči) a výsledky ukládá přes admin_ac_save. Spustitelné opakovaně.
alter table public.online_games add column if not exists move_ms integer[] not null default '{}';

create or replace function public.online_move(p_id uuid, p_ply int, p_uci text, p_result text default null, p_reason text default null)
returns public.online_games language plpgsql security definer set search_path = public as $$
declare g public.online_games; me text; turn text; left_ms int; think int;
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
  think := least(2000000000, greatest(0, (extract(epoch from (now() - coalesce(g.last_move_at, g.updated_at))) * 1000)))::int;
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
    moves = moves || p_uci, move_ms = move_ms || think, last_move_at = now(), updated_at = now(), draw_offer = null,
    clock_w = case when me = 'w' then left_ms else clock_w end,
    clock_b = case when me = 'b' then left_ms else clock_b end,
    status = case when p_result is null then 'active' else 'finished' end,
    result = p_result, reason = left(p_reason, 100)
  where id = p_id returning * into g;
  return g;
end $$;
revoke all on function public.online_move(uuid, int, text, text, text) from public, anon;
grant execute on function public.online_move(uuid, int, text, text, text) to authenticated;

-- výsledek kontroly jedné strany jedné partie (vidí a zapisuje jen admin přes funkce níže)
create table if not exists public.anticheat (
  game_id    uuid not null references public.online_games (id) on delete cascade,
  color      text not null check (color in ('w', 'b')),
  user_id    uuid not null references auth.users (id) on delete cascade,
  played_at  timestamptz,
  rating     integer,
  accuracy   real check (accuracy between 0 and 100),
  score      smallint not null check (score between 0 and 100),
  data       jsonb not null default '{}' check (pg_column_size(data) <= 20000),
  created_at timestamptz not null default now(),
  primary key (game_id, color)
);
create index if not exists anticheat_user on public.anticheat (user_id, played_at);
alter table public.anticheat enable row level security;
revoke all on public.anticheat from anon, authenticated;

-- dohrané online partie (aspoň 15 tahů každé strany), u kterých chybí kontrola některé strany
create or replace function public.admin_ac_pending(p_days int default 60)
returns table (id uuid, code text, played_at timestamptz, time_control text, base_ms integer, inc_ms integer, rated boolean,
  result text, moves text[], move_ms integer[], white uuid, black uuid, white_name text, black_name text,
  white_rating integer, black_rating integer, done_w boolean, done_b boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return query
  select o.id, o.code, o.updated_at, o.time_control, o.base_ms, o.inc_ms, o.rated, o.result, o.moves, o.move_ms,
    o.white, o.black, o.white_name, o.black_name, o.white_rating, o.black_rating,
    exists (select 1 from anticheat a where a.game_id = o.id and a.color = 'w'),
    exists (select 1 from anticheat a where a.game_id = o.id and a.color = 'b')
  from online_games o
  where o.status = 'finished' and cardinality(o.moves) >= 30 and o.updated_at > now() - make_interval(days => least(greatest(p_days, 1), 365))
    and ((o.white is not null and not exists (select 1 from anticheat a where a.game_id = o.id and a.color = 'w'))
      or (o.black is not null and not exists (select 1 from anticheat a where a.game_id = o.id and a.color = 'b')))
  order by o.updated_at asc limit 100;
end $$;
revoke all on function public.admin_ac_pending(int) from public, anon;
grant execute on function public.admin_ac_pending(int) to authenticated;

create or replace function public.admin_ac_save(p_game uuid, p_color text, p_score int, p_accuracy real, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare g public.online_games; uid uuid;
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  select * into g from online_games where id = p_game;
  if not found then raise exception 'not_found'; end if;
  uid := case p_color when 'w' then g.white when 'b' then g.black end;
  if uid is null then raise exception 'no_player'; end if;
  insert into anticheat (game_id, color, user_id, played_at, rating, accuracy, score, data)
  values (p_game, p_color, uid, g.updated_at, case p_color when 'w' then g.white_rating else g.black_rating end,
          p_accuracy, least(100, greatest(0, p_score)), coalesce(p_data, '{}'))
  on conflict (game_id, color) do update set accuracy = excluded.accuracy, score = excluded.score, data = excluded.data, created_at = now();
end $$;
revoke all on function public.admin_ac_save(uuid, text, int, real, jsonb) from public, anon;
grant execute on function public.admin_ac_save(uuid, text, int, real, jsonb) to authenticated;

-- přehled hráčů: průměrné a nejvyšší podezření, přesnost a změna ratingu za 30 dní
create or replace function public.admin_ac_players()
returns table (id uuid, username text, avatar text, rating integer, games bigint, avg_score real, max_score smallint,
  flagged bigint, avg_accuracy real, rating_30d integer, last_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return query
  select a.user_id, p.username, p.avatar, p.rating, count(*), avg(a.score)::real, max(a.score), count(*) filter (where a.score >= 50),
    avg(a.accuracy)::real,
    p.rating - coalesce((select h.rating from rating_history h where h.user_id = a.user_id and h.mode = 'overall'
                          and h.created_at <= now() - interval '30 days' order by h.created_at desc limit 1), 400),
    max(a.played_at)
  from anticheat a left join profiles p on p.id = a.user_id
  group by a.user_id, p.username, p.avatar, p.rating
  order by max(a.score) desc, avg(a.score) desc limit 500;
end $$;
revoke all on function public.admin_ac_players() from public, anon;
grant execute on function public.admin_ac_players() to authenticated;

-- všechny kontroly jednoho hráče (od nejstarší, kvůli porovnání s jeho historií)
create or replace function public.admin_ac_user(p_user uuid)
returns table (game_id uuid, code text, color text, played_at timestamptz, time_control text, rated boolean, result text,
  opponent text, rating integer, accuracy real, score smallint, data jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return query
  select a.game_id, o.code, a.color, a.played_at, o.time_control, o.rated, o.result,
    case a.color when 'w' then o.black_name else o.white_name end, a.rating, a.accuracy, a.score, a.data
  from anticheat a join online_games o on o.id = a.game_id
  where a.user_id = p_user order by a.played_at asc limit 300;
end $$;
revoke all on function public.admin_ac_user(uuid) from public, anon;
grant execute on function public.admin_ac_user(uuid) to authenticated;

-- ================================================================ import z chess.com
-- Hráč propojí účet: dostane kód, dá ho na chess.com do pole Lokalita (nebo Jméno) a server to ověří.
-- Partie pak stahuje sám server z veřejného API chess.com, takže výsledky ani soupeře nejde podvrhnout.
-- Hodnocené partie proti lidem mění rating (Elo podle ratingu soupeře na chess.com). Spustitelné opakovaně.
create extension if not exists http with schema extensions;
alter table public.profiles add column if not exists chesscom text;
alter table public.profiles add column if not exists chesscom_pending text;
alter table public.profiles add column if not exists chesscom_code text;
create unique index if not exists profiles_chesscom on public.profiles (lower(chesscom)) where chesscom is not null;
alter table public.games add column if not exists ext_id text check (char_length(ext_id) <= 200);
create unique index if not exists games_ext on public.games (user_id, ext_id) where ext_id is not null;
alter table public.games drop constraint if exists games_opponent_check;
alter table public.games add constraint games_opponent_check check (opponent in ('builtin', 'stockfish', 'human', 'online', 'bot', 'chesscom'));
-- které partie už rating započítaly (hráč do téhle tabulky nemůže psát, na rozdíl od svých partií)
create table if not exists public.chesscom_imported (
  user_id    uuid not null references auth.users (id) on delete cascade,
  ext_id     text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, ext_id)
);
alter table public.chesscom_imported enable row level security;
revoke all on public.chesscom_imported from anon, authenticated;

create or replace function public.chesscom_get(p_url text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r extensions.http_response;
begin
  if p_url !~ '^https://api\.chess\.com/pub/' then raise exception 'bad_url'; end if;
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '15000');
  select * into r from extensions.http(('GET', p_url, array[extensions.http_header('User-Agent', 'sachy-kamera-app')], null, null)::extensions.http_request);
  if r.status = 404 then return null; end if;
  if r.status <> 200 then raise exception 'chesscom_http_%', r.status; end if;
  return r.content::jsonb;
end $$;
revoke all on function public.chesscom_get(text) from public, anon, authenticated;

create or replace function public.chesscom_link(p_username text) returns text
language plpgsql security definer set search_path = public as $$
declare u text := lower(trim(p_username)); c text;
begin
  if auth.uid() is null then raise exception 'not_logged_in'; end if;
  if u !~ '^[a-z0-9_-]{3,25}$' then raise exception 'bad_username'; end if;
  if exists (select 1 from profiles where lower(chesscom) = u and id <> auth.uid()) then raise exception 'chesscom_taken'; end if;
  c := 'SACHY-' || upper(substr(md5(gen_random_uuid()::text), 1, 6));
  update profiles set chesscom_pending = u, chesscom_code = c where id = auth.uid();
  if not found then raise exception 'no_profile'; end if;
  return c;
end $$;

create or replace function public.chesscom_verify() returns text
language plpgsql security definer set search_path = public as $$
declare me public.profiles; p jsonb;
begin
  select * into me from profiles where id = auth.uid() for update;
  if me.id is null then raise exception 'no_profile'; end if;
  if me.chesscom_pending is null then raise exception 'no_pending'; end if;
  p := chesscom_get('https://api.chess.com/pub/player/' || me.chesscom_pending);
  if p is null then raise exception 'chesscom_not_found'; end if;
  if position(upper(me.chesscom_code) in upper(coalesce(p->>'location', '') || ' ' || coalesce(p->>'name', ''))) = 0 then
    raise exception 'code_missing';
  end if;
  if exists (select 1 from profiles where lower(chesscom) = me.chesscom_pending and id <> me.id) then raise exception 'chesscom_taken'; end if;
  update profiles set chesscom = me.chesscom_pending, chesscom_pending = null, chesscom_code = null where id = me.id;
  return me.chesscom_pending;
end $$;

create or replace function public.chesscom_unlink() returns void
language plpgsql security definer set search_path = public as $$
begin
  update profiles set chesscom = null, chesscom_pending = null, chesscom_code = null where id = auth.uid();
end $$;

-- stáhne partie za posledních p_months měsíců (nejvýš 300 nových na jedno volání, od nejstarších)
create or replace function public.chesscom_import(p_months int default 3) returns json
language plpgsql security definer set search_path = public as $$
declare me public.profiles; arch jsonb; urls text[]; u text; mon jsonb; g jsonb; side text; mine jsonb; opp jsonb; lose jsonb;
  ext text; res text; pres text; why text; tcs text; tc text; body text; nmov int; m text; orat int;
  sw float; ew float; d int; od int; rr public.ratings; prat int; pgames int;
  n_new int := 0; n_rated int := 0; tot_o int := 0; is_full boolean := false;
begin
  select * into me from profiles where id = auth.uid() for update;
  if me.id is null then raise exception 'no_profile'; end if;
  if me.chesscom is null then raise exception 'not_linked'; end if;
  arch := chesscom_get('https://api.chess.com/pub/player/' || me.chesscom || '/games/archives');
  if arch is null then raise exception 'chesscom_not_found'; end if;
  urls := array(select x from jsonb_array_elements_text(coalesce(arch->'archives', '[]')) x);
  urls := urls[greatest(1, cardinality(urls) - least(greatest(p_months, 1), 12) + 1) : cardinality(urls)];
  <<months>>
  foreach u in array coalesce(urls, '{}') loop
    mon := chesscom_get(u);
    for g in select x from jsonb_array_elements(coalesce(mon->'games', '[]')) x loop
      if n_new >= 300 then is_full := true; exit months; end if;
      continue when coalesce(g->>'rules', '') <> 'chess' or g->>'pgn' is null or g->>'url' is null;
      side := case when lower(g->'white'->>'username') = lower(me.chesscom) then 'w'
                   when lower(g->'black'->>'username') = lower(me.chesscom) then 'b' end;
      continue when side is null;
      ext := left(g->>'url', 200);
      continue when exists (select 1 from chesscom_imported i where i.user_id = me.id and i.ext_id = ext);
      body := regexp_replace(regexp_replace(g->>'pgn', '\s*\{[^}]*\}', '', 'g'), '\s\d+\.\.\.', '', 'g');
      continue when char_length(body) > 20000;
      insert into chesscom_imported (user_id, ext_id) values (me.id, ext);
      n_new := n_new + 1;
      mine := case side when 'w' then g->'white' else g->'black' end;
      opp  := case side when 'w' then g->'black' else g->'white' end;
      pres := case when mine->>'result' = 'win' then 'win'
                   when mine->>'result' in ('agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient') then 'draw'
                   else 'loss' end;
      res := case when g->'white'->>'result' = 'win' then '1-0' when g->'black'->>'result' = 'win' then '0-1' else '1/2-1/2' end;
      lose := case pres when 'win' then opp else mine end;
      why := case lose->>'result' when 'checkmated' then 'Mat' when 'resigned' then 'Vzdání' when 'timeout' then 'Došel čas'
        when 'abandoned' then 'Opuštění partie' when 'agreed' then 'Remíza dohodou' when 'repetition' then 'Opakování pozice'
        when 'stalemate' then 'Pat' when 'insufficient' then 'Nedostatek materiálu' when '50move' then 'Pravidlo 50 tahů'
        when 'timevsinsufficient' then 'Čas proti nedostatku materiálu' else 'chess.com' end;
      tcs := coalesce(g->>'time_control', '');
      if tcs ~ '^[0-9]+(\+[0-9]+)?$' then
        tc := trim_scale(round(split_part(tcs, '+', 1)::numeric / 60, 2))::text || '+' || coalesce(nullif(split_part(tcs, '+', 2), ''), '0');
      else tc := 'none'; end if;
      nmov := (select count(*) from regexp_matches(split_part(body, E'\n\n', 2), '(^|\s)\d+\.\s', 'g'));
      insert into games (user_id, created_at, opponent, color, result, player_result, reason, mode, time_control, moves, pgn,
                         opponent_name, white_name, black_name, white_rating, black_rating, ext_id)
      values (me.id, to_timestamp(coalesce((g->>'end_time')::bigint, extract(epoch from now())::bigint)), 'chesscom', side, res, pres, why, 'screen',
              left(tc, 20), least(nmov, 1000), body, left(opp->>'username', 40), left(g->'white'->>'username', 40), left(g->'black'->>'username', 40),
              (g->'white'->>'rating')::int, (g->'black'->>'rating')::int, ext)
      on conflict (user_id, ext_id) where ext_id is not null do nothing;
      -- Elo jen u hodnocených partií
      continue when coalesce((g->>'rated')::boolean, false) is false or (opp->>'rating') is null;
      m := case g->>'time_class' when 'bullet' then 'bullet' when 'blitz' then 'blitz' when 'rapid' then 'rapid' else 'classical' end;
      orat := (opp->>'rating')::int;
      sw := case pres when 'win' then 1 when 'draw' then 0.5 else 0 end;
      insert into ratings (user_id, mode) values (me.id, m) on conflict do nothing;
      select * into rr from ratings where user_id = me.id and mode = m for update;
      ew := 1 / (1 + power(10, (orat - rr.rating) / 400.0));
      d := round((case when rr.games < 30 then 40 else 20 end) * (sw - ew));
      update ratings set rating = greatest(100, rating + d), peak = greatest(peak, rating + d), games = games + 1,
        wins = wins + (sw = 1)::int, draws = draws + (sw = 0.5)::int, losses = losses + (sw = 0)::int where user_id = me.id and mode = m;
      select p.rating, p.games into prat, pgames from profiles p where p.id = me.id;
      ew := 1 / (1 + power(10, (orat - prat) / 400.0));
      od := round((case when pgames < 30 then 40 else 20 end) * (sw - ew));
      update profiles set rating = greatest(100, rating + od), peak_rating = greatest(peak_rating, rating + od), games = games + 1,
        wins = wins + (sw = 1)::int, draws = draws + (sw = 0.5)::int, losses = losses + (sw = 0)::int where id = me.id;
      insert into rating_history (user_id, mode, rating, created_at) values
        (me.id, m, greatest(100, rr.rating + d), clock_timestamp()), (me.id, 'overall', greatest(100, prat + od), clock_timestamp());
      update games set rating_delta = d where user_id = me.id and ext_id = ext;
      n_rated := n_rated + 1; tot_o := tot_o + od;
    end loop;
  end loop;
  return json_build_object('imported', n_new, 'rated', n_rated, 'delta', tot_o,
    'rating', (select rating from profiles where id = me.id), 'more', is_full);
end $$;
revoke all on function public.chesscom_link(text) from public, anon;
revoke all on function public.chesscom_verify() from public, anon;
revoke all on function public.chesscom_unlink() from public, anon;
revoke all on function public.chesscom_import(int) from public, anon;
grant execute on function public.chesscom_link(text) to authenticated;
grant execute on function public.chesscom_verify() to authenticated;
grant execute on function public.chesscom_unlink() to authenticated;
grant execute on function public.chesscom_import(int) to authenticated;
-- =====================================================================
-- Hodnocení ručně zapsané partie (jen admin). Elo jako u importu z chess.com:
-- proti zadanému ratingu soupeře, K 40 (do 30 partií) / 20, mód podle tempa partie.
-- Každá partie jde ohodnotit jen jednou (záznam v manual_rated, kam uživatelé nemají přístup).
create table if not exists public.manual_rated (
  game_id    uuid primary key references public.games (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.manual_rated enable row level security;
revoke all on public.manual_rated from anon, authenticated;

create or replace function public.admin_rate_game(p_game uuid, p_opp_rating int) returns json
language plpgsql security definer set search_path = public as $$
declare
  g games; m text; sw float; ew float; d int; od int; rr ratings; prat int; pgames int;
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  if p_opp_rating is null or p_opp_rating not between 100 and 3500 then raise exception 'bad_rating'; end if;
  select * into g from games where id = p_game and user_id = auth.uid() for update;
  if not found then raise exception 'no_game'; end if;
  if g.opponent <> 'human' or g.color is null or g.player_result is null then raise exception 'not_recorded'; end if;
  insert into manual_rated (game_id) values (g.id) on conflict do nothing;
  if not found then raise exception 'already_rated'; end if;
  m := online_mode(g.time_control);
  sw := case g.player_result when 'win' then 1 when 'draw' then 0.5 else 0 end;
  insert into ratings (user_id, mode) values (g.user_id, m) on conflict do nothing;
  select * into rr from ratings where user_id = g.user_id and mode = m for update;
  ew := 1 / (1 + power(10, (p_opp_rating - rr.rating) / 400.0));
  d := round((case when rr.games < 30 then 40 else 20 end) * (sw - ew));
  update ratings set rating = greatest(100, rating + d), peak = greatest(peak, rating + d), games = games + 1,
    wins = wins + (sw = 1)::int, draws = draws + (sw = 0.5)::int, losses = losses + (sw = 0)::int where user_id = g.user_id and mode = m;
  select p.rating, p.games into prat, pgames from profiles p where p.id = g.user_id for update;
  ew := 1 / (1 + power(10, (p_opp_rating - prat) / 400.0));
  od := round((case when pgames < 30 then 40 else 20 end) * (sw - ew));
  update profiles set rating = greatest(100, rating + od), peak_rating = greatest(peak_rating, rating + od), games = games + 1,
    wins = wins + (sw = 1)::int, draws = draws + (sw = 0.5)::int, losses = losses + (sw = 0)::int where id = g.user_id;
  insert into rating_history (user_id, mode, rating, created_at) values
    (g.user_id, m, greatest(100, rr.rating + d), clock_timestamp()), (g.user_id, 'overall', greatest(100, prat + od), clock_timestamp());
  update games set rating_delta = d,
    white_rating = case when g.color = 'w' then rr.rating else p_opp_rating end,
    black_rating = case when g.color = 'b' then rr.rating else p_opp_rating end where id = g.id;
  return json_build_object('delta', d, 'overall_delta', od, 'mode', m, 'rating', greatest(100, prat + od));
end $$;
revoke all on function public.admin_rate_game(uuid, int) from public, anon;
grant execute on function public.admin_rate_game(uuid, int) to authenticated;

-- Víc botů (číslo bota v games.level až 63)
alter table public.games drop constraint if exists games_level_check;
alter table public.games add constraint games_level_check check (level between 0 and 63);
