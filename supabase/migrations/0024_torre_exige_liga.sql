-- 0024 (2026-12-14): a Torre de Batalha só abre para quem venceu a Liga Pokémon pelo menos 1 vez
-- (uma linha em pokehub_hall). Antes a trava era só no site. Pode rodar de novo sem estragar nada.

-- começar/recomeçar a subida: exige o título da Liga
drop function if exists public.pokehub_tower_start(uuid, text);
create function public.pokehub_tower_start(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare tm public.pokehub_teams;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if not exists (select 1 from public.pokehub_hall h where h.profile_id = p_profile) then
    raise exception 'sem liga' using errcode = 'P0001', hint = 'Vença a Liga Pokémon pelo menos uma vez para abrir a Torre.';
  end if;
  select * into tm from public.pokehub_teams x where x.profile_id = p_profile;
  if tm.profile_id is null or cardinality(tm.catches) <> 5 then raise exception 'sem time' using errcode = 'P0001'; end if;
  insert into public.pokehub_tower (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  update public.pokehub_tower x set floor = 1, team = tm.catches, floor_at = now(), runs = x.runs + 1, updated_at = now(),
    day = public.pokehub_br_today(), coins_today = case when x.day = public.pokehub_br_today() then x.coins_today else 0 end
  where x.profile_id = p_profile;
  return public.pokehub_tower_json(p_profile);
end $$;
revoke all on function public.pokehub_tower_start(uuid, text) from public;
grant execute on function public.pokehub_tower_start(uuid, text) to anon, authenticated;

-- subidas que já estavam abertas sem o título param aqui (o recorde fica). Sem andar aberto,
-- pokehub_tower_win responde 'sem_partida' e não paga, então não dá para continuar por fora.
update public.pokehub_tower t set floor = 0, updated_at = now()
where t.floor > 0 and not exists (select 1 from public.pokehub_hall h where h.profile_id = t.profile_id);

notify pgrst, 'reload schema';
