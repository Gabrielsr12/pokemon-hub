-- Desfaz a migração 0058 (estrelas dos ginásios e prêmio da revanche). As insígnias e as PokéMoedas já ganhas continuam.
drop function if exists public.pokehub_gym_win(uuid, text, int, int);
create function public.pokehub_gym_win(p_profile uuid, p_secret text, p_gym int)
returns table (badges int, new_badge boolean, gained int, coins int, reason text)
language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_gym_run; w public.pokehub_wallet; v_new boolean := false; v_gain int := 0; v_why text := null; v_cnt int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into r from public.pokehub_gym_run x where x.profile_id = p_profile for update;
  if not found or r.gym is distinct from p_gym or now() - r.started_at > interval '3 hours' then v_why := 'sem_partida';
  elsif now() - r.started_at < interval '20 seconds' then v_why := 'rapido';
  end if;
  if v_why is distinct from 'sem_partida' then delete from public.pokehub_gym_run x where x.profile_id = p_profile; end if;

  if v_why is null then
    insert into public.pokehub_badges (profile_id, gym) values (p_profile, p_gym) on conflict do nothing;
    v_new := found;
    if v_new then
      v_gain := 100 + 50 * p_gym;
      perform public.pokehub_wallet_lock(p_profile);
      update public.pokehub_wallet x set coins = x.coins + v_gain, earned = x.earned + v_gain, updated_at = now()
      where x.profile_id = p_profile;
    else v_why := 'revanche';
    end if;
  end if;

  select count(*) into v_cnt from public.pokehub_badges b where b.profile_id = p_profile;
  if v_new then
    insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at)
    values (p_profile, 'gym', v_cnt, 1, now())
    on conflict (profile_id, game) do update set best = excluded.best, plays = sc.plays + 1, updated_at = now();
  end if;
  w := public.pokehub_wallet_lock(p_profile);
  return query select v_cnt, v_new, v_gain, w.coins, v_why;
end $$;
revoke all on function public.pokehub_gym_win(uuid, text, int) from public;
grant execute on function public.pokehub_gym_win(uuid, text, int) to anon, authenticated;
alter table public.pokehub_badges drop constraint if exists pokehub_badges_stars_check;
alter table public.pokehub_badges drop column if exists stars;
alter table public.pokehub_badges drop column if exists rematch_on;
notify pgrst, 'reload schema';
