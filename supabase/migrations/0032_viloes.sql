-- v36 (2026-12-19): Equipe Eclipse, o trio de vilões do mapa (inspirado na dupla de vilões com o Pokémon falante do anime).
-- Rode depois da 0031. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0032_viloes_desfazer.sql.
--
-- O trio aparece em algum ponto da rua da vila. O servidor decide:
--   * se eles estão no mapa agora (até 3 vitórias por dia, meia-noite de Brasília; depois de cada vitória eles somem por 90 min);
--   * onde estão (spot 0 a 5, sorteado de novo a cada aparição);
--   * a recompensa de cada vitória, que fica mais forte a cada round do dia:
--       1º: 150 PokéMoedas + 3 Great Balls · 2º: 250 + 2 Ultra Balls · 3º: 400 + 1 Revive + 1 Diamante.
--   A batalha precisa durar pelo menos 25 segundos (pokehub_villain_start marca o início, pokehub_villain_win confere).

create table if not exists public.pokehub_villain (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  wins_today int not null default 0,
  spot int not null default (floor(random() * 6))::int,
  next_at timestamptz not null default now(),
  started_at timestamptz,
  total_wins int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_villain enable row level security;
revoke all on public.pokehub_villain from anon, authenticated;

create or replace function public.pokehub_villain_lock(p_profile uuid)
returns public.pokehub_villain language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_villain; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_villain (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into r from public.pokehub_villain x where x.profile_id = p_profile for update;
  if r.day <> v_day then
    update public.pokehub_villain x set day = v_day, wins_today = 0, next_at = least(x.next_at, now()), spot = (floor(random() * 6))::int
    where x.profile_id = p_profile returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.pokehub_villain_lock(uuid) from public, anon, authenticated;

create or replace function public.pokehub_villain_json(r public.pokehub_villain)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('present', r.wins_today < 3 and now() >= r.next_at, 'spot', r.spot, 'round', least(3, r.wins_today + 1),
    'wins_today', r.wins_today, 'day_limit', 3, 'next_at', case when r.wins_today >= 3 then public.pokehub_br_next() else r.next_at end,
    'total_wins', r.total_wins, 'server_now', now());
$$;
revoke all on function public.pokehub_villain_json(public.pokehub_villain) from public, anon, authenticated;

create or replace function public.pokehub_villain_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_villain_json(public.pokehub_villain_lock(p_profile));
end $$;

create or replace function public.pokehub_villain_start(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_villain;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_villain_lock(p_profile);
  if r.wins_today >= 3 or now() < r.next_at then raise exception 'sem viloes' using errcode = 'P0001'; end if;
  update public.pokehub_villain x set started_at = now(), updated_at = now() where x.profile_id = p_profile returning * into r;
  return public.pokehub_villain_json(r);
end $$;

-- reason: null (pagou), 'sem_batalha', 'rapido' (< 25 s)
create or replace function public.pokehub_villain_win(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_villain; v_round int; v_coins int; v_got jsonb := '[]'::jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_villain_lock(p_profile);
  if r.started_at is null or r.wins_today >= 3 or now() - r.started_at > interval '30 minutes' then
    return public.pokehub_villain_json(r) || jsonb_build_object('reason', 'sem_batalha');
  end if;
  if now() - r.started_at < interval '25 seconds' then
    update public.pokehub_villain x set started_at = null where x.profile_id = p_profile returning * into r;
    return public.pokehub_villain_json(r) || jsonb_build_object('reason', 'rapido');
  end if;
  v_round := r.wins_today + 1;
  if v_round = 1 then
    v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 150), public.pokehub_give(p_profile, 'great', 3));
  elsif v_round = 2 then
    v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 250), public.pokehub_give(p_profile, 'ultra', 2));
  else
    v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 400), public.pokehub_give(p_profile, 'revive', 1), public.pokehub_give(p_profile, 'diamonds', 1));
  end if;
  update public.pokehub_villain x set wins_today = x.wins_today + 1, total_wins = x.total_wins + 1, started_at = null,
    next_at = now() + interval '90 minutes', spot = (x.spot + 1 + floor(random() * 5))::int % 6, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  select w.coins into v_coins from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_villain_json(r) || jsonb_build_object('reason', null, 'won_round', v_round, 'got', v_got, 'coins', v_coins);
end $$;

revoke all on function public.pokehub_villain_state(uuid, text) from public;
revoke all on function public.pokehub_villain_start(uuid, text) from public;
revoke all on function public.pokehub_villain_win(uuid, text) from public;
grant execute on function public.pokehub_villain_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_villain_start(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_villain_win(uuid, text) to anon, authenticated;

notify pgrst, 'reload schema';
