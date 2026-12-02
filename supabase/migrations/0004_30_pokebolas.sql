-- POKE HUB: 30 Poké Bolas em vez de 15 (a recarga continua 12 h depois que acabam)
-- Rode uma vez no SQL Editor, depois do 0003. (Rodar de novo daria mais 15 bolas extras a quem tem menos de 30.)

alter table public.pokehub_balls alter column balls set default 30;
alter table public.pokehub_balls drop constraint if exists pokehub_balls_balls_check;
alter table public.pokehub_balls add constraint pokehub_balls_balls_check check (balls between 0 and 30);

-- quem já joga ganha as 15 bolas extras agora (sem passar de 30) e não espera recarga
update public.pokehub_balls set balls = least(30, balls + 15), refill_at = null where balls < 30;

-- 5) estado das Poké Bolas (aplica a recarga quando o prazo passou)
create or replace function public.pokehub_safari_state(p_profile uuid, p_secret text)
returns table (balls int, refill_at timestamptz, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_b int; v_r timestamptz;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select b.balls, b.refill_at into v_b, v_r from public.pokehub_balls b where b.profile_id = p_profile;
  if not found then return query select 30, null::timestamptz, now(); return; end if;
  if v_b = 0 and v_r is not null and v_r <= now() then
    update public.pokehub_balls b set balls = 30, refill_at = null where b.profile_id = p_profile;
    v_b := 30; v_r := null;
  end if;
  return query select v_b, v_r, now();
end $$;

-- 6) lançar uma Poké Bola: o banco sorteia o Pokémon, o brilho e a captura
create or replace function public.pokehub_safari_throw(p_profile uuid, p_secret text)
returns table (species int, shiny boolean, caught boolean, shakes int, balls int, refill_at timestamptz,
               catch_id bigint, is_new boolean, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_b int; v_r timestamptz; v_pick double precision := random();
  v_sp int; v_cr int; v_sh boolean; v_ok boolean; v_shk int; v_id bigint := null; v_new boolean := false; v_cnt int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  insert into public.pokehub_balls as b (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select b.balls, b.refill_at into v_b, v_r from public.pokehub_balls b where b.profile_id = p_profile for update;
  if v_b = 0 and v_r is not null and v_r <= now() then v_b := 30; v_r := null; end if;
  if v_b <= 0 then
    return query select null::int, false, false, 0, 0, v_r, null::bigint, false, now(); return;
  end if;

  -- Pokémon comuns aparecem mais (peso = taxa de captura + 15)
  select s.id, s.capture_rate into v_sp, v_cr from (
    select x.id, x.capture_rate, sum(x.capture_rate + 15) over (order by x.id) as cum, sum(x.capture_rate + 15) over () as tot
    from public.pokehub_species x) s
  where s.cum >= v_pick * s.tot order by s.cum limit 1;

  v_sh := random() < 1.0 / 256;                                -- brilhante: 1 em 256
  v_ok := random() < 1.35 * (0.04 + 0.21 * v_cr / 255.0);      -- de 5,4% (lendários) a 33,75% (comuns)
  v_shk := case when v_ok then 3 else floor(random() * 3)::int end;

  v_b := v_b - 1;
  if v_b = 0 then v_r := now() + interval '12 hours'; end if;
  update public.pokehub_balls b set balls = v_b, refill_at = v_r, throws = b.throws + 1 where b.profile_id = p_profile;

  if v_ok then
    v_new := not exists (select 1 from public.pokehub_catches c where c.profile_id = p_profile and c.species = v_sp);
    insert into public.pokehub_catches (profile_id, species, shiny) values (p_profile, v_sp, v_sh) returning id into v_id;
  end if;

  select count(distinct c.species) into v_cnt from public.pokehub_catches c where c.profile_id = p_profile;
  insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at)
  values (p_profile, 'safari', v_cnt, 1, now())
  on conflict (profile_id, game) do update
    set best = greatest(sc.best, excluded.best), plays = sc.plays + 1,
        updated_at = case when excluded.best > sc.best then now() else sc.updated_at end;

  return query select v_sp, v_sh, v_ok, v_shk, v_b, v_r, v_id, v_new, now();
end $$;

notify pgrst, 'reload schema';
