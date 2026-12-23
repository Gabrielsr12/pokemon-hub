-- Desfaz a 0065 (fila de ovos, incubadoras e ovo da beta). Voltar o site para a v97 antes ou logo depois.
-- Devolve em PokéMoedas os usos que sobraram nas incubadoras (100 por uso) e volta ao ovo diário único, com os passos do ovo do ninho.
-- A tabela pokehub_egg_queue fica guardada: se a 0065 rodar de novo, os ovos que não chocaram (o da beta também) voltam para a fila.
drop trigger if exists pokehub_egg_on_duel on public.pokehub_duels;
update public.pokehub_wallet w set coins = w.coins + i.n * 100, updated_at = now()
from (select profile_id, sum(uses)::int as n from public.pokehub_incubators group by profile_id) i where i.profile_id = w.profile_id;
update public.pokehub_egg_queue set inc = null where inc > 0;
drop table if exists public.pokehub_incubators;
-- o ovo do ninho vira o ovo diário; ninho vazio = o de hoje já chocou
update public.pokehub_eggs e set steps = coalesce(q.steps * 20 / q.goal, 0),
  hatched_day = case when q.id is null then public.pokehub_br_today() else public.pokehub_br_today() - 1 end
from public.pokehub_eggs e2 left join public.pokehub_egg_queue q on q.profile_id = e2.profile_id and q.inc = 0
where e2.profile_id = e.profile_id and e.egg_day is not null;

create or replace function public.pokehub_egg_add(p_profile uuid, p_steps int)
returns int
language plpgsql security definer set search_path = '' as $$
declare e public.pokehub_eggs;
begin
  e := public.pokehub_egg_lock(p_profile);
  if e.hatched_day is not null and e.hatched_day >= public.pokehub_br_today() then return 0; end if;
  update public.pokehub_eggs x set steps = least(20, x.steps + greatest(0, p_steps)), updated_at = now()
  where x.profile_id = p_profile returning x.steps into e.steps;
  return e.steps;
end $$;

create or replace function public.pokehub_egg_state(p_profile uuid, p_secret text)
returns table (steps int, goal int, hatched_today boolean, next_at timestamptz, hatched int,
               last_species int, last_shiny boolean, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
declare e public.pokehub_eggs; v_done boolean;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  e := public.pokehub_egg_lock(p_profile);
  v_done := e.hatched_day is not null and e.hatched_day >= public.pokehub_br_today();
  return query select e.steps, 20, v_done, public.pokehub_br_next(), e.hatched, e.last_species, e.last_shiny, now();
end $$;

create or replace function public.pokehub_egg_step(p_profile uuid, p_secret text, p_source text)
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

create or replace function public.pokehub_egg_hatch(p_profile uuid, p_secret text)
returns table (species int, shiny boolean, catch_id bigint, is_new boolean, hatched int, next_at timestamptz, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('pokehub.origin', 'ovo', true);
  return query select * from public.pokehub_egg_hatch_base(p_profile, p_secret);
  perform set_config('pokehub.origin', '', true);
end $$;

drop function if exists public.pokehub_egg_on_duel();
drop function if exists public.pokehub_eggs_state(uuid, text);
drop function if exists public.pokehub_egg_incubate(uuid, text, bigint, bigint);
drop function if exists public.pokehub_egg_open(uuid, text, bigint);
drop function if exists public.pokehub_incubator_buy(uuid, text, int);
drop function if exists public.pokehub_eggs_json(uuid);
drop function if exists public.pokehub_egg_sync(uuid);
drop function if exists public.pokehub_egg_nest(uuid);
drop function if exists public.pokehub_egg_room(uuid);
drop function if exists public.pokehub_beta_open();
drop function if exists public.pokehub_egg_rules();
notify pgrst, 'reload schema';
