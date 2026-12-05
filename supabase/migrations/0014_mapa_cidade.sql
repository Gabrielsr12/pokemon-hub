-- POKE HUB: Mapa da cidade (modo #mapa)
-- Rode no SQL Editor depois do 0013. Pode ser rodado de novo sem problema.
--
--   * pokehub_town guarda onde o treinador parou no mapa (x, y, direção) e o visual escolhido.
--     Ninguém lê nem grava direto: só pelas funções pokehub_town_state e pokehub_town_save.
--   * Ovo diário: andar no mapa conta passos. O navegador pede 1 passo a cada 25 passos no mapa
--     (pokehub_egg_step com p_source = 'walk'); o banco aceita no máximo 1 a cada 5 s e 10 por dia.

-- ===================================================================================== POSIÇÃO NO MAPA
create table if not exists public.pokehub_town (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  x smallint not null check (x between 0 and 51),
  y smallint not null check (y between 0 and 41),
  dir smallint not null default 0 check (dir between 0 and 3),   -- 0 baixo, 1 cima, 2 esquerda, 3 direita
  skin smallint not null default 0 check (skin between 0 and 5),
  updated_at timestamptz not null default now()
);
alter table public.pokehub_town enable row level security;
revoke all on public.pokehub_town from anon, authenticated;

drop function if exists public.pokehub_town_state(uuid, text);
create function public.pokehub_town_state(p_profile uuid, p_secret text)
returns table (x int, y int, dir int, skin int)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return query select t.x::int, t.y::int, t.dir::int, t.skin::int from public.pokehub_town t where t.profile_id = p_profile;
end $$;

drop function if exists public.pokehub_town_save(uuid, text, int, int, int, int);
create function public.pokehub_town_save(p_profile uuid, p_secret text, p_x int, p_y int, p_dir int, p_skin int)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_x is null or p_y is null or p_x not between 0 and 51 or p_y not between 0 and 41 then raise exception 'posicao invalida' using errcode = '22023'; end if;
  insert into public.pokehub_town as t (profile_id, x, y, dir, skin)
  values (p_profile, p_x, p_y, coalesce(p_dir, 0) % 4, coalesce(p_skin, 0) % 6)
  on conflict (profile_id) do update set x = excluded.x, y = excluded.y, dir = excluded.dir, skin = excluded.skin, updated_at = now();
end $$;

-- ===================================================================================== OVO: PASSOS NO MAPA
alter table public.pokehub_eggs add column if not exists walk_at timestamptz;
alter table public.pokehub_eggs add column if not exists walk_day date;
alter table public.pokehub_eggs add column if not exists walk_n int not null default 0;

-- mesma função do 0011, agora com p_source = 'walk' (+1, no máximo 1 a cada 5 s e 10 por dia)
drop function if exists public.pokehub_egg_step(uuid, text, text);
create function public.pokehub_egg_step(p_profile uuid, p_secret text, p_source text)
returns table (steps int, gained int, hatched_today boolean)
language plpgsql security definer set search_path = '' as $$
declare e public.pokehub_eggs; v_gain int := 0; v_done boolean; v_before int; v_today date := public.pokehub_br_today();
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_source not in ('battle', 'quiz', 'walk') then raise exception 'origem invalida' using errcode = '22023'; end if;
  e := public.pokehub_egg_lock(p_profile);
  v_done := e.hatched_day is not null and e.hatched_day >= v_today;
  v_before := e.steps;
  if not v_done then
    if p_source = 'battle' and (e.battle_at is null or now() - e.battle_at >= interval '30 seconds') then
      update public.pokehub_eggs x set battle_at = now() where x.profile_id = p_profile;
      e.steps := public.pokehub_egg_add(p_profile, 5);
    elsif p_source = 'quiz' and (e.quiz_at is null or now() - e.quiz_at >= interval '1.5 seconds') then
      update public.pokehub_eggs x set quiz_at = now() where x.profile_id = p_profile;
      e.steps := public.pokehub_egg_add(p_profile, 1);
    elsif p_source = 'walk' and (e.walk_at is null or now() - e.walk_at >= interval '5 seconds')
          and (e.walk_day is distinct from v_today or e.walk_n < 10) then
      update public.pokehub_eggs x
        set walk_at = now(),
            walk_n = case when x.walk_day is distinct from v_today then 1 else x.walk_n + 1 end,
            walk_day = v_today
      where x.profile_id = p_profile;
      e.steps := public.pokehub_egg_add(p_profile, 1);
    end if;
    v_gain := e.steps - v_before;
  end if;
  return query select e.steps, v_gain, v_done;
end $$;

revoke all on function public.pokehub_town_state(uuid, text) from public;
revoke all on function public.pokehub_town_save(uuid, text, int, int, int, int) from public;
revoke all on function public.pokehub_egg_step(uuid, text, text) from public;
grant execute on function public.pokehub_town_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_town_save(uuid, text, int, int, int, int) to anon, authenticated;
grant execute on function public.pokehub_egg_step(uuid, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
