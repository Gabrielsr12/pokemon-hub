-- v40 (2026-12-19): Concurso Pokémon (inspirado nos Concursos dos jogos de Hoenn/Sinnoh e do anime). Rode depois da 0033.
-- Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0035_concursos_desfazer.sql.
--
-- Cinco categorias (beleza, fofura, coragem, esperteza, estilo) e quatro níveis (1 Normal, 2 Super, 3 Hiper, 4 Mestre).
-- O nível 1 está sempre aberto; o nível N de uma categoria abre depois de vencer o nível N-1 nela.
-- Até 6 concursos por dia (meia-noite de Brasília). Cada concurso precisa durar pelo menos 35 segundos.
-- Prêmio pela colocação (1º a 4º): 100, 60, 35, 15 PokéMoedas, vezes 1 / 1,5 / 2 / 3 conforme o nível.
-- O 1º lugar ganha a Fita daquela categoria e nível (pokehub_contest_ribbons guarda quantas vezes venceu).

create table if not exists public.pokehub_contest (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  plays_today int not null default 0,
  coins_today int not null default 0,
  started_at timestamptz,
  cat text,
  rank int,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_contest enable row level security;
revoke all on public.pokehub_contest from anon, authenticated;

create table if not exists public.pokehub_contest_ribbons (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  cat text not null check (cat in ('beleza', 'fofura', 'coragem', 'esperteza', 'estilo')),
  rank int not null check (rank between 1 and 4),
  wins int not null default 0,
  first_at timestamptz not null default now(),
  primary key (profile_id, cat, rank)
);
alter table public.pokehub_contest_ribbons enable row level security;
drop policy if exists "fitas visiveis" on public.pokehub_contest_ribbons;
create policy "fitas visiveis" on public.pokehub_contest_ribbons for select to anon, authenticated using (true);
revoke all on public.pokehub_contest_ribbons from anon, authenticated;
grant select on public.pokehub_contest_ribbons to anon, authenticated;

create or replace function public.pokehub_contest_lock(p_profile uuid)
returns public.pokehub_contest language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_contest; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_contest (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into r from public.pokehub_contest x where x.profile_id = p_profile for update;
  if r.day <> v_day then
    update public.pokehub_contest x set day = v_day, plays_today = 0, coins_today = 0 where x.profile_id = p_profile returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.pokehub_contest_lock(uuid) from public, anon, authenticated;

create or replace function public.pokehub_contest_json(p_profile uuid, r public.pokehub_contest)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('plays_today', r.plays_today, 'day_limit', 6, 'coins_today', r.coins_today, 'next_reset', public.pokehub_br_next(),
    'ribbons', coalesce((select jsonb_agg(jsonb_build_object('cat', f.cat, 'rank', f.rank, 'wins', f.wins) order by f.cat, f.rank)
                         from public.pokehub_contest_ribbons f where f.profile_id = p_profile), '[]'::jsonb));
$$;
revoke all on function public.pokehub_contest_json(uuid, public.pokehub_contest) from public, anon, authenticated;

create or replace function public.pokehub_contest_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_contest_json(p_profile, public.pokehub_contest_lock(p_profile));
end $$;

create or replace function public.pokehub_contest_start(p_profile uuid, p_secret text, p_cat text, p_rank int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_contest;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_cat is null or p_cat not in ('beleza', 'fofura', 'coragem', 'esperteza', 'estilo') or p_rank is null or p_rank not between 1 and 4 then
    raise exception 'concurso invalido' using errcode = '22023';
  end if;
  r := public.pokehub_contest_lock(p_profile);
  if r.plays_today >= 6 then raise exception 'limite do dia' using errcode = 'P0001'; end if;
  if p_rank > 1 and not exists (select 1 from public.pokehub_contest_ribbons f where f.profile_id = p_profile and f.cat = p_cat and f.rank = p_rank - 1) then
    raise exception 'nivel fechado' using errcode = 'P0001';
  end if;
  update public.pokehub_contest x set started_at = now(), cat = p_cat, rank = p_rank, updated_at = now() where x.profile_id = p_profile returning * into r;
  return public.pokehub_contest_json(p_profile, r) || jsonb_build_object('cat', p_cat, 'rank', p_rank);
end $$;

-- reason: null (valeu), 'sem_concurso', 'rapido' (< 35 s)
create or replace function public.pokehub_contest_end(p_profile uuid, p_secret text, p_place int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_contest; v_gain int := 0; v_new boolean := false; v_coins int; v_cat text; v_rank int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_place is null or p_place not between 1 and 4 then raise exception 'colocacao invalida' using errcode = '22023'; end if;
  r := public.pokehub_contest_lock(p_profile);
  if r.started_at is null or now() - r.started_at > interval '30 minutes' then
    return public.pokehub_contest_json(p_profile, r) || jsonb_build_object('reason', 'sem_concurso', 'gained', 0);
  end if;
  v_cat := r.cat; v_rank := r.rank;
  if now() - r.started_at < interval '35 seconds' then
    update public.pokehub_contest x set started_at = null where x.profile_id = p_profile returning * into r;
    return public.pokehub_contest_json(p_profile, r) || jsonb_build_object('reason', 'rapido', 'gained', 0);
  end if;
  v_gain := round((array[100, 60, 35, 15])[p_place] * (array[1, 1.5, 2, 3])[v_rank]);
  perform public.pokehub_give(p_profile, 'coins', v_gain);
  if p_place = 1 then
    insert into public.pokehub_contest_ribbons as f (profile_id, cat, rank, wins) values (p_profile, v_cat, v_rank, 1)
    on conflict (profile_id, cat, rank) do update set wins = f.wins + 1
    returning (f.wins = 1) into v_new;
  end if;
  update public.pokehub_contest x set started_at = null, plays_today = x.plays_today + 1, coins_today = x.coins_today + v_gain, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  select w.coins into v_coins from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_contest_json(p_profile, r) || jsonb_build_object('reason', null, 'gained', v_gain, 'coins', v_coins, 'place', p_place,
    'cat', v_cat, 'rank', v_rank, 'new_ribbon', coalesce(v_new, false));
end $$;

revoke all on function public.pokehub_contest_state(uuid, text) from public;
revoke all on function public.pokehub_contest_start(uuid, text, text, int) from public;
revoke all on function public.pokehub_contest_end(uuid, text, int) from public;
grant execute on function public.pokehub_contest_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_contest_start(uuid, text, text, int) to anon, authenticated;
grant execute on function public.pokehub_contest_end(uuid, text, int) to anon, authenticated;

notify pgrst, 'reload schema';
