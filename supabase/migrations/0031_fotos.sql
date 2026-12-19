-- v35 (2026-12-19): Fotógrafo do Bosque (inspirado no Pokémon Snap). Rode depois da 0030. Pode rodar de novo sem problema.
-- Para desfazer: supabase/desfazer/0031_fotos_desfazer.sql.
--
-- Um passeio sobre trilhos pelo Bosque em que você fotografa Pokémon. O servidor:
--   * abre o passeio (pokehub_photo_start) e sorteia quem vive no Bosque nesta rodada: 3 voadores, 2 de Água e 4 outros,
--     e 3% de chance de um Mew aparecer no céu;
--   * fecha o passeio (pokehub_photo_end) com até 12 fotos {s: espécie, p: pontos 0-1000}. Só valem espécies sorteadas
--     nesta rodada e o passeio precisa ter durado pelo menos 20 segundos;
--   * paga 1 PokéMoeda a cada 150 pontos, até 60 por passeio e 200 por dia (meia-noite de Brasília);
--   * guarda no Álbum a melhor nota de cada espécie (pokehub_photo_album).

create table if not exists public.pokehub_photo (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  started_at timestamptz,
  pool int[],
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  coins_today int not null default 0,
  runs int not null default 0,
  best_run int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_photo enable row level security;
revoke all on public.pokehub_photo from anon, authenticated;

create table if not exists public.pokehub_photo_album (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  species int not null references public.pokehub_species(id),
  score int not null check (score between 0 and 1000),
  taken_at timestamptz not null default now(),
  primary key (profile_id, species)
);
alter table public.pokehub_photo_album enable row level security;
drop policy if exists "album visivel" on public.pokehub_photo_album;
create policy "album visivel" on public.pokehub_photo_album for select to anon, authenticated using (true);
revoke all on public.pokehub_photo_album from anon, authenticated;
grant select on public.pokehub_photo_album to anon, authenticated;

create or replace function public.pokehub_photo_lock(p_profile uuid)
returns public.pokehub_photo language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_photo; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_photo (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into r from public.pokehub_photo x where x.profile_id = p_profile for update;
  if r.day <> v_day then
    update public.pokehub_photo x set day = v_day, coins_today = 0 where x.profile_id = p_profile returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.pokehub_photo_lock(uuid) from public, anon, authenticated;

create or replace function public.pokehub_photo_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_photo;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_photo_lock(p_profile);
  return jsonb_build_object('coins_today', r.coins_today, 'day_limit', 200, 'runs', r.runs, 'best_run', r.best_run,
    'album', coalesce((select jsonb_agg(jsonb_build_object('s', a.species, 'p', a.score, 't', a.taken_at) order by a.score desc)
                       from public.pokehub_photo_album a where a.profile_id = p_profile), '[]'::jsonb));
end $$;

-- sorteio ponderado pela taxa de captura (os raros aparecem menos)
create or replace function public.pokehub_photo_start(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_pool int[];
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_photo_lock(p_profile);
  select array_agg(id) into v_pool from (
    (select s.id from public.pokehub_species s where not s.legendary and not s.mythical and 'flying' in (s.t1, coalesce(s.t2, '')) and s.bst <= 520
      order by -ln(1 - random()) / (s.capture_rate + 15) limit 3)
    union all
    (select s.id from public.pokehub_species s where not s.legendary and not s.mythical and 'water' in (s.t1, coalesce(s.t2, '')) and 'flying' not in (s.t1, coalesce(s.t2, '')) and s.bst <= 520
      order by -ln(1 - random()) / (s.capture_rate + 15) limit 2)
    union all
    (select s.id from public.pokehub_species s where not s.legendary and not s.mythical and 'water' not in (s.t1, coalesce(s.t2, '')) and 'flying' not in (s.t1, coalesce(s.t2, '')) and s.bst <= 520
      order by -ln(1 - random()) / (s.capture_rate + 15) limit 4)) z;
  if random() < .03 then v_pool := v_pool || 151; end if;
  update public.pokehub_photo x set started_at = now(), pool = v_pool, updated_at = now() where x.profile_id = p_profile;
  return jsonb_build_object('pool', to_jsonb(v_pool), 'server_now', now());
end $$;

-- reason: null (pagou), 'sem_passeio', 'rapido' (< 20 s), 'limite' (200 do dia)
create or replace function public.pokehub_photo_end(p_profile uuid, p_secret text, p_photos jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_photo; v_why text := null; v_total int := 0; v_gain int := 0; v_new int[] := '{}'; v_up int[] := '{}';
  ph jsonb; v_s int; v_p int; v_old int; v_coins int; v_n int := 0;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_photos is null or jsonb_typeof(p_photos) <> 'array' or jsonb_array_length(p_photos) > 12 then raise exception 'fotos invalidas' using errcode = '22023'; end if;
  r := public.pokehub_photo_lock(p_profile);
  if r.started_at is null or now() - r.started_at > interval '30 minutes' then v_why := 'sem_passeio';
  elsif now() - r.started_at < interval '20 seconds' then v_why := 'rapido';
  else
    for ph in select * from jsonb_array_elements(p_photos) loop
      v_s := (ph->>'s')::int; v_p := least(1000, greatest(0, coalesce((ph->>'p')::int, 0)));
      if v_s is null or not (v_s = any(r.pool)) then continue; end if;
      v_n := v_n + 1; v_total := v_total + v_p;
      select a.score into v_old from public.pokehub_photo_album a where a.profile_id = p_profile and a.species = v_s;
      if v_old is null then
        insert into public.pokehub_photo_album (profile_id, species, score) values (p_profile, v_s, v_p);
        v_new := v_new || v_s;
      elsif v_p > v_old then
        update public.pokehub_photo_album a set score = v_p, taken_at = now() where a.profile_id = p_profile and a.species = v_s;
        if not (v_s = any(v_new) or v_s = any(v_up)) then v_up := v_up || v_s; end if;
      end if;
    end loop;
    v_gain := least(v_total / 150, 60, 200 - r.coins_today);
    if v_gain <= 0 then v_gain := 0; if v_total >= 150 then v_why := 'limite'; end if; end if;
    perform public.pokehub_wallet_lock(p_profile);
    update public.pokehub_wallet x set coins = x.coins + v_gain, earned = x.earned + v_gain, updated_at = now() where x.profile_id = p_profile;
    update public.pokehub_photo x set coins_today = x.coins_today + v_gain, runs = x.runs + 1, best_run = greatest(x.best_run, v_total)
    where x.profile_id = p_profile;
  end if;
  update public.pokehub_photo x set started_at = null, pool = null, updated_at = now() where x.profile_id = p_profile returning * into r;
  select w.coins into v_coins from public.pokehub_wallet w where w.profile_id = p_profile;
  return jsonb_build_object('reason', v_why, 'total', v_total, 'gained', v_gain, 'coins', v_coins, 'coins_today', r.coins_today,
    'new', to_jsonb(v_new), 'better', to_jsonb(v_up), 'counted', v_n, 'best_run', r.best_run);
end $$;

revoke all on function public.pokehub_photo_state(uuid, text) from public;
revoke all on function public.pokehub_photo_start(uuid, text) from public;
revoke all on function public.pokehub_photo_end(uuid, text, jsonb) from public;
grant execute on function public.pokehub_photo_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_photo_start(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_photo_end(uuid, text, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
