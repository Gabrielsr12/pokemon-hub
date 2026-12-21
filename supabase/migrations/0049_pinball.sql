-- v69 (2026-12-21): Pinball da Vila (#pinball). Minijogo com regras próprias: mesa de pinball em canvas com 3 bolas.
-- Os pára-choques enchem o Ninho; com o Ninho aceso aparece um Pokémon, e 3 batidas no Ninho capturam ele.
-- Rode depois da 0048. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0049_pinball_desfazer.sql.
--
-- Até 3 partidas por dia (meia-noite de Brasília; conta quando começa). O servidor sorteia os 3 Pokémon da partida
-- (nível 12 a 20, 1 em 100 brilhante) e guarda a partida por 20 minutos. No fim o site manda os pontos e quantos
-- capturou; o servidor limita: no máximo 400 pontos por segundo de jogo e 1 captura a cada 20 s (até 3).
-- Prêmio: PokéMoedas = pontos / 400 (até 100) e os capturados vão para o PC.

create table if not exists public.pokehub_pinball (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  games_today int not null default 0,
  started_at timestamptz,
  mons jsonb,                 -- [{sp, lv, sh}] na ordem em que aparecem
  best_score int not null default 0,
  caught_total int not null default 0,
  total_games int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_pinball enable row level security;
revoke all on public.pokehub_pinball from anon, authenticated;

create or replace function public.pokehub_pinball_lock(p_profile uuid)
returns public.pokehub_pinball language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_pinball; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_pinball (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into r from public.pokehub_pinball x where x.profile_id = p_profile for update;
  if r.day <> v_day then
    update public.pokehub_pinball x set day = v_day, games_today = 0 where x.profile_id = p_profile returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.pokehub_pinball_lock(uuid) from public, anon, authenticated;

create or replace function public.pokehub_pinball_json(r public.pokehub_pinball)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('games_today', r.games_today, 'day_limit', 3, 'best_score', r.best_score, 'caught_total', r.caught_total,
    'total_games', r.total_games, 'next_reset', public.pokehub_br_next());
$$;
revoke all on function public.pokehub_pinball_json(public.pokehub_pinball) from public, anon, authenticated;

create or replace function public.pokehub_pinball_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_pinball_json(public.pokehub_pinball_lock(p_profile));
end $$;

create or replace function public.pokehub_pinball_start(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_pinball; v_pool int[] := array[25,39,52,54,79,133,175,183,190,216,231,393,396,399,403,447,509,519,659,722];
  v_m jsonb := '[]'::jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_pinball_lock(p_profile);
  if r.games_today >= 3 then raise exception 'limite do dia' using errcode = 'P0001'; end if;
  for i in 1..3 loop
    v_m := v_m || jsonb_build_array(jsonb_build_object('sp', v_pool[1 + floor(random() * array_length(v_pool, 1))::int],
      'lv', 12 + floor(random() * 9)::int, 'sh', random() < 0.01));
  end loop;
  update public.pokehub_pinball x set started_at = now(), mons = v_m, games_today = x.games_today + 1, total_games = x.total_games + 1, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  return public.pokehub_pinball_json(r) || jsonb_build_object('mons', v_m);
end $$;

-- reason: null (valeu), 'sem_partida'
create or replace function public.pokehub_pinball_end(p_profile uuid, p_secret text, p_score int, p_caught int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_pinball; v_secs numeric; v_score int; v_caught int; v_coins int; v_m jsonb; v_g jsonb; v_wallet int; v_rec boolean;
  v_got jsonb := '[]'::jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_pinball_lock(p_profile);
  if r.started_at is null or r.mons is null or now() - r.started_at > interval '20 minutes' then
    return public.pokehub_pinball_json(r) || jsonb_build_object('reason', 'sem_partida', 'coins_gained', 0, 'caught', '[]'::jsonb);
  end if;
  v_secs := extract(epoch from now() - r.started_at);
  v_score := greatest(0, least(coalesce(p_score, 0), floor(v_secs * 400)::int, 999999));
  v_caught := greatest(0, least(coalesce(p_caught, 0), 3, floor(v_secs / 20)::int));
  v_coins := least(100, v_score / 400);
  for i in 0..v_caught - 1 loop
    v_m := r.mons->i;
    insert into public.pokehub_catches (profile_id, species, shiny, level, origin)
    values (p_profile, (v_m->>'sp')::int, (v_m->>'sh')::boolean, (v_m->>'lv')::int, 'pinball');
    v_got := v_got || jsonb_build_array(v_m);
  end loop;
  if v_coins > 0 then v_g := public.pokehub_give(p_profile, 'coins', v_coins); end if;
  v_rec := v_score > r.best_score;
  update public.pokehub_pinball x set started_at = null, mons = null, best_score = greatest(x.best_score, v_score),
    caught_total = x.caught_total + v_caught, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  select w.coins into v_wallet from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_pinball_json(r) || jsonb_build_object('reason', null, 'score', v_score, 'record', v_rec, 'caught', v_got,
    'coins_gained', v_coins, 'coins', v_wallet);
end $$;

revoke all on function public.pokehub_pinball_state(uuid, text) from public;
revoke all on function public.pokehub_pinball_start(uuid, text) from public;
revoke all on function public.pokehub_pinball_end(uuid, text, int, int) from public;
grant execute on function public.pokehub_pinball_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_pinball_start(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_pinball_end(uuid, text, int, int) to anon, authenticated;

notify pgrst, 'reload schema';
