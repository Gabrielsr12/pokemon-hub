-- POKE HUB 0021: Torre de Batalha e troca de Pokémon entre treinadores (dezembro de 2026)
-- Rode no SQL Editor depois do 0020. Pode ser rodado de novo sem problema.
--
-- 1) Torre de Batalha: lutas seguidas contra a CPU com o seu time de batalha (o mesmo dos duelos e do Jardim).
--    * Cada andar é uma luta. O time é curado entre os andares, mas a CPU fica mais forte a cada um
--      (mais Pokémon, nível e atributos maiores; a cada 10 andares vem um chefe). Perdeu, a subida acaba.
--    * O nível dos seus Pokémon conta: na Torre cada um luta no nível 50 + (nível do PC ÷ 4).
--    * O banco confere a ordem dos andares e o tempo (20 s por luta, no mínimo).
--    * Cada andar vencido: +25 XP para os 5 do time e PokéMoedas (10 + 2 por andar, até 600 por dia).
--    * Ranking próprio pelo andar mais alto (pokehub_tower_board).
-- 2) Trocas: você oferece um Pokémon do seu PC por um Pokémon do PC de outro treinador.
--    * Confirmação dos dois lados: quem propõe confirma ao enviar; o outro aceita ou recusa.
--    * Na hora de aceitar, o banco confere se os dois ainda estão nos PCs. Os Pokémon trocam de dono com
--      nível, apelido e brilho; saem dos times de batalha. Propostas valem 3 dias; no máximo 5 abertas por treinador.

-- ============================================================================ TORRE
create table if not exists public.pokehub_tower (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  best int not null default 0,                 -- andar mais alto vencido
  floor int not null default 0,                -- próximo andar da subida aberta (0 = nenhuma)
  team bigint[] not null default '{}',         -- ids do PC na subida
  floor_at timestamptz,                        -- quando o andar atual começou
  runs int not null default 0,
  wins int not null default 0,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  coins_today int not null default 0,
  best_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_tower enable row level security;
drop policy if exists "torre visivel" on public.pokehub_tower;
create policy "torre visivel" on public.pokehub_tower for select to anon, authenticated using (true);
revoke all on public.pokehub_tower from anon, authenticated;
grant select (profile_id, best, runs, wins, best_at) on public.pokehub_tower to anon, authenticated;

create or replace view public.pokehub_tower_board with (security_invoker = true) as
select t.profile_id, p.nickname, p.avatar, t.best, t.runs, t.best_at,
       rank() over (order by t.best desc) as position
from public.pokehub_tower t join public.pokehub_profiles p on p.id = t.profile_id
where t.best > 0;
grant select on public.pokehub_tower_board to anon, authenticated;

create or replace function public.pokehub_tower_json(p_profile uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.pokehub_tower; v_team jsonb;
begin
  select * into t from public.pokehub_tower x where x.profile_id = p_profile;
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'species', c.species, 'shiny', c.shiny, 'level', c.level, 'nickname', c.nickname) order by u.ord), '[]'::jsonb)
    into v_team from unnest(coalesce(t.team, '{}')) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid;
  return jsonb_build_object('best', coalesce(t.best, 0), 'floor', coalesce(t.floor, 0), 'runs', coalesce(t.runs, 0), 'wins', coalesce(t.wins, 0),
    'coins_today', case when t.day = public.pokehub_br_today() then coalesce(t.coins_today, 0) else 0 end,
    'team', v_team, 'floor_at', t.floor_at, 'server_now', now());
end $$;
revoke all on function public.pokehub_tower_json(uuid) from public, anon, authenticated;

drop function if exists public.pokehub_tower_state(uuid, text);
create function public.pokehub_tower_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_tower_json(p_profile);
end $$;

-- começa uma subida nova no andar 1 (a anterior, se aberta, acaba)
drop function if exists public.pokehub_tower_start(uuid, text);
create function public.pokehub_tower_start(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare tm public.pokehub_teams;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into tm from public.pokehub_teams x where x.profile_id = p_profile;
  if tm.profile_id is null or cardinality(tm.catches) <> 5 then raise exception 'sem time' using errcode = 'P0001'; end if;
  insert into public.pokehub_tower (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  update public.pokehub_tower x set floor = 1, team = tm.catches, floor_at = now(), runs = x.runs + 1, updated_at = now(),
    day = public.pokehub_br_today(), coins_today = case when x.day = public.pokehub_br_today() then x.coins_today else 0 end
  where x.profile_id = p_profile;
  return public.pokehub_tower_json(p_profile);
end $$;

-- o andar começou (o relógio de 20 s conta daqui)
drop function if exists public.pokehub_tower_floor(uuid, text, int);
create function public.pokehub_tower_floor(p_profile uuid, p_secret text, p_floor int)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  update public.pokehub_tower x set floor_at = now() where x.profile_id = p_profile and x.floor = p_floor and x.floor > 0;
  return public.pokehub_tower_json(p_profile);
end $$;

-- vitória no andar p_floor. reason: null (valeu), 'sem_partida', 'rapido'
drop function if exists public.pokehub_tower_win(uuid, text, int);
create function public.pokehub_tower_win(p_profile uuid, p_secret text, p_floor int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.pokehub_tower; v_why text := null; v_gain int := 0; v_today int; v_coins int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into t from public.pokehub_tower x where x.profile_id = p_profile for update;
  if t.profile_id is null or t.floor <= 0 or t.floor <> p_floor or t.floor_at is null or now() - t.floor_at > interval '2 hours' then v_why := 'sem_partida';
  elsif now() - t.floor_at < interval '20 seconds' then v_why := 'rapido';
  end if;
  if v_why = 'rapido' then
    update public.pokehub_tower x set floor = 0, updated_at = now() where x.profile_id = p_profile;
  elsif v_why is null then
    v_today := case when t.day = public.pokehub_br_today() then t.coins_today else 0 end;
    v_gain := greatest(0, least(10 + 2 * p_floor, 600 - v_today));
    update public.pokehub_tower x set floor = p_floor + 1, floor_at = now(), wins = x.wins + 1,
      best = greatest(x.best, p_floor), best_at = case when p_floor > x.best then now() else x.best_at end,
      day = public.pokehub_br_today(), coins_today = v_today + v_gain, updated_at = now()
    where x.profile_id = p_profile;
    perform public.pokehub_xp_add(t.team, 25);
    perform public.pokehub_mission_bump(p_profile, 'tower_floor', 1);
    perform public.pokehub_coins_add(p_profile, v_gain);
  end if;
  v_coins := public.pokehub_coins_add(p_profile, 0);
  return public.pokehub_tower_json(p_profile) || jsonb_build_object('gained', v_gain, 'coins', v_coins, 'reason', v_why, 'won_floor', p_floor);
end $$;

-- derrota ou desistência: a subida acaba
drop function if exists public.pokehub_tower_lose(uuid, text);
create function public.pokehub_tower_lose(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  update public.pokehub_tower x set floor = 0, updated_at = now() where x.profile_id = p_profile;
  return public.pokehub_tower_json(p_profile);
end $$;

-- ============================================================================ TROCAS
create table if not exists public.pokehub_trades (
  id bigint generated always as identity primary key,
  from_profile uuid not null references public.pokehub_profiles(id) on delete cascade,
  to_profile uuid not null references public.pokehub_profiles(id) on delete cascade,
  offer_catch bigint not null, want_catch bigint not null,
  offer_species int not null, want_species int not null,
  offer_shiny boolean not null default false, want_shiny boolean not null default false,
  offer_level int not null default 5, want_level int not null default 5,
  status text not null default 'aberta' check (status in ('aberta', 'aceita', 'recusada', 'cancelada', 'expirada', 'invalida')),
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists pokehub_trades_to_idx on public.pokehub_trades (to_profile, status);
create index if not exists pokehub_trades_from_idx on public.pokehub_trades (from_profile, status);
alter table public.pokehub_trades enable row level security;
revoke all on public.pokehub_trades from anon, authenticated;

create or replace function public.pokehub_trade_expire()
returns void language sql security definer set search_path = '' as $$
  update public.pokehub_trades t set status = 'expirada', done_at = now() where t.status = 'aberta' and t.created_at < now() - interval '3 days';
$$;
revoke all on function public.pokehub_trade_expire() from public, anon, authenticated;

create or replace function public.pokehub_trade_json(p_profile uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_in jsonb; v_out jsonb; v_old jsonb;
begin
  select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) into v_in from (
    select t.id, t.from_profile as who, p.nickname, p.avatar, t.offer_catch, t.want_catch, t.offer_species, t.want_species, t.offer_shiny, t.want_shiny,
           t.offer_level, t.want_level, t.created_at, t.status
    from public.pokehub_trades t join public.pokehub_profiles p on p.id = t.from_profile
    where t.to_profile = p_profile and t.status = 'aberta') x;
  select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) into v_out from (
    select t.id, t.to_profile as who, p.nickname, p.avatar, t.offer_catch, t.want_catch, t.offer_species, t.want_species, t.offer_shiny, t.want_shiny,
           t.offer_level, t.want_level, t.created_at, t.status
    from public.pokehub_trades t join public.pokehub_profiles p on p.id = t.to_profile
    where t.from_profile = p_profile and t.status = 'aberta') x;
  select coalesce(jsonb_agg(x order by x.done_at desc), '[]'::jsonb) into v_old from (
    select t.id, (t.from_profile = p_profile) as mine, case when t.from_profile = p_profile then q.nickname else p.nickname end as nickname,
           t.offer_species, t.want_species, t.offer_shiny, t.want_shiny, t.status, t.done_at
    from public.pokehub_trades t join public.pokehub_profiles p on p.id = t.from_profile join public.pokehub_profiles q on q.id = t.to_profile
    where (t.from_profile = p_profile or t.to_profile = p_profile) and t.status <> 'aberta'
    order by t.done_at desc nulls last limit 12) x;
  return jsonb_build_object('incoming', v_in, 'outgoing', v_out, 'history', v_old, 'server_now', now());
end $$;
revoke all on function public.pokehub_trade_json(uuid) from public, anon, authenticated;

drop function if exists public.pokehub_trade_list(uuid, text);
create function public.pokehub_trade_list(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_trade_expire();
  return public.pokehub_trade_json(p_profile);
end $$;

-- propõe: o meu p_offer pelo p_want do treinador p_to
drop function if exists public.pokehub_trade_propose(uuid, text, uuid, bigint, bigint);
create function public.pokehub_trade_propose(p_profile uuid, p_secret text, p_to uuid, p_offer bigint, p_want bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.pokehub_catches; b public.pokehub_catches; v_open int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_to is null or p_to = p_profile then raise exception 'escolha outro treinador' using errcode = '22023'; end if;
  perform public.pokehub_trade_expire();
  select * into a from public.pokehub_catches x where x.id = p_offer and x.profile_id = p_profile;
  select * into b from public.pokehub_catches x where x.id = p_want and x.profile_id = p_to;
  if a.id is null or b.id is null then raise exception 'pokemon nao encontrado' using errcode = 'P0002'; end if;
  select count(*) into v_open from public.pokehub_trades t where t.from_profile = p_profile and t.status = 'aberta';
  if v_open >= 5 then raise exception 'muitas propostas' using errcode = 'P0001'; end if;
  if exists (select 1 from public.pokehub_trades t where t.status = 'aberta' and t.from_profile = p_profile and t.offer_catch = p_offer) then
    raise exception 'ja oferecido' using errcode = 'P0001';
  end if;
  insert into public.pokehub_trades (from_profile, to_profile, offer_catch, want_catch, offer_species, want_species, offer_shiny, want_shiny, offer_level, want_level)
  values (p_profile, p_to, a.id, b.id, a.species, b.species, a.shiny, b.shiny, a.level, b.level);
  return public.pokehub_trade_json(p_profile);
end $$;

-- responde uma proposta recebida (aceitar troca os dois Pokémon de dono)
drop function if exists public.pokehub_trade_respond(uuid, text, bigint, boolean);
create function public.pokehub_trade_respond(p_profile uuid, p_secret text, p_trade bigint, p_accept boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.pokehub_trades; v_ok boolean;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_trade_expire();
  select * into t from public.pokehub_trades x where x.id = p_trade and x.to_profile = p_profile for update;
  if t.id is null or t.status <> 'aberta' then raise exception 'proposta fechada' using errcode = 'P0001'; end if;
  if not coalesce(p_accept, false) then
    update public.pokehub_trades x set status = 'recusada', done_at = now() where x.id = p_trade;
    return public.pokehub_trade_json(p_profile) || jsonb_build_object('result', 'recusada');
  end if;
  -- os dois Pokémon ainda estão onde estavam?
  perform 1 from public.pokehub_catches x where x.id in (t.offer_catch, t.want_catch) for update;
  v_ok := exists (select 1 from public.pokehub_catches x where x.id = t.offer_catch and x.profile_id = t.from_profile)
      and exists (select 1 from public.pokehub_catches x where x.id = t.want_catch and x.profile_id = t.to_profile);
  if not v_ok then
    update public.pokehub_trades x set status = 'invalida', done_at = now() where x.id = p_trade;
    return public.pokehub_trade_json(p_profile) || jsonb_build_object('result', 'invalida');
  end if;
  update public.pokehub_catches x set profile_id = t.to_profile, caught_at = now() where x.id = t.offer_catch;
  update public.pokehub_catches x set profile_id = t.from_profile, caught_at = now() where x.id = t.want_catch;
  update public.pokehub_trades x set status = 'aceita', done_at = now() where x.id = p_trade;
  -- outras propostas abertas com esses Pokémon deixam de valer
  update public.pokehub_trades x set status = 'invalida', done_at = now()
  where x.status = 'aberta' and x.id <> p_trade and (x.offer_catch in (t.offer_catch, t.want_catch) or x.want_catch in (t.offer_catch, t.want_catch));
  perform public.pokehub_team_refresh(t.from_profile);
  perform public.pokehub_team_refresh(t.to_profile);
  -- placar de espécies dos dois
  insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at)
  select u.pid, 'safari', (select count(distinct c.species) from public.pokehub_catches c where c.profile_id = u.pid), 0, now()
  from unnest(array[t.from_profile, t.to_profile]) u(pid)
  on conflict (profile_id, game) do update set best = excluded.best, updated_at = now();
  perform public.pokehub_mission_bump(t.from_profile, 'trade', 1);
  perform public.pokehub_mission_bump(t.to_profile, 'trade', 1);
  return public.pokehub_trade_json(p_profile) || jsonb_build_object('result', 'aceita', 'got', t.offer_catch, 'gave', t.want_catch);
end $$;

-- cancela uma proposta que eu enviei
drop function if exists public.pokehub_trade_cancel(uuid, text, bigint);
create function public.pokehub_trade_cancel(p_profile uuid, p_secret text, p_trade bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  update public.pokehub_trades x set status = 'cancelada', done_at = now() where x.id = p_trade and x.from_profile = p_profile and x.status = 'aberta';
  return public.pokehub_trade_json(p_profile);
end $$;

-- permissões
revoke all on function public.pokehub_tower_state(uuid, text) from public;
revoke all on function public.pokehub_tower_start(uuid, text) from public;
revoke all on function public.pokehub_tower_floor(uuid, text, int) from public;
revoke all on function public.pokehub_tower_win(uuid, text, int) from public;
revoke all on function public.pokehub_tower_lose(uuid, text) from public;
revoke all on function public.pokehub_trade_list(uuid, text) from public;
revoke all on function public.pokehub_trade_propose(uuid, text, uuid, bigint, bigint) from public;
revoke all on function public.pokehub_trade_respond(uuid, text, bigint, boolean) from public;
revoke all on function public.pokehub_trade_cancel(uuid, text, bigint) from public;
grant execute on function public.pokehub_tower_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_tower_start(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_tower_floor(uuid, text, int) to anon, authenticated;
grant execute on function public.pokehub_tower_win(uuid, text, int) to anon, authenticated;
grant execute on function public.pokehub_tower_lose(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_trade_list(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_trade_propose(uuid, text, uuid, bigint, bigint) to anon, authenticated;
grant execute on function public.pokehub_trade_respond(uuid, text, bigint, boolean) to anon, authenticated;
grant execute on function public.pokehub_trade_cancel(uuid, text, bigint) to anon, authenticated;

notify pgrst, 'reload schema';
