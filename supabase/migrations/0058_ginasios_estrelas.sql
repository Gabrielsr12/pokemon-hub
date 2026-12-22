-- v85: estrelas dos ginásios e prêmio diário da revanche.
--   * Estrelas: 3 = venceu com 4 ou 5 Pokémon de pé; 2 = com 2 ou 3; 1 = com 1. Fica o melhor resultado de cada ginásio.
--   * Revanche: a primeira vitória do dia (horário de Brasília) em cada ginásio já vencido paga 20 + 5 x número do ginásio
--     (25 no 1º até 60 no 8º; 340 por dia somando os 8).
--   * p_left (Pokémon de pé) é opcional: quem estiver com o site antigo aberto continua vencendo normalmente, sem estrela.
alter table public.pokehub_badges add column if not exists stars int not null default 0;
alter table public.pokehub_badges add column if not exists rematch_on date;
alter table public.pokehub_badges drop constraint if exists pokehub_badges_stars_check;
alter table public.pokehub_badges add constraint pokehub_badges_stars_check check (stars between 0 and 3);

-- reason: null (valeu), 'sem_partida', 'rapido', 'revanche' (já pagou hoje), 'revanche_paga'
drop function if exists public.pokehub_gym_win(uuid, text, int);
drop function if exists public.pokehub_gym_win(uuid, text, int, int);
create function public.pokehub_gym_win(p_profile uuid, p_secret text, p_gym int, p_left int default null)
returns table (badges int, new_badge boolean, gained int, coins int, reason text, stars int)
language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_gym_run; w public.pokehub_wallet; v_new boolean := false; v_gain int := 0; v_why text := null; v_cnt int; v_stars int := 0;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into r from public.pokehub_gym_run x where x.profile_id = p_profile for update;
  if not found or r.gym is distinct from p_gym or now() - r.started_at > interval '3 hours' then v_why := 'sem_partida';
  elsif now() - r.started_at < interval '20 seconds' then v_why := 'rapido';
  end if;
  if v_why is distinct from 'sem_partida' then delete from public.pokehub_gym_run x where x.profile_id = p_profile; end if;

  if v_why is null then
    v_stars := case when p_left is null then 0 when p_left >= 4 then 3 when p_left >= 2 then 2 else 1 end;
    -- quem acabou de ganhar a insígnia só recebe a revanche a partir do dia seguinte
    insert into public.pokehub_badges (profile_id, gym, stars, rematch_on) values (p_profile, p_gym, v_stars, public.pokehub_br_today()) on conflict do nothing;
    v_new := found;
    if v_new then v_gain := 100 + 50 * p_gym;
    else
      update public.pokehub_badges x set rematch_on = public.pokehub_br_today()
      where x.profile_id = p_profile and x.gym = p_gym and x.rematch_on is distinct from public.pokehub_br_today();
      if found then v_gain := 20 + 5 * p_gym; v_why := 'revanche_paga'; else v_why := 'revanche'; end if;
      update public.pokehub_badges x set stars = greatest(x.stars, v_stars) where x.profile_id = p_profile and x.gym = p_gym;
    end if;
    if v_gain > 0 then
      perform public.pokehub_wallet_lock(p_profile);
      update public.pokehub_wallet x set coins = x.coins + v_gain, earned = x.earned + v_gain, updated_at = now()
      where x.profile_id = p_profile;
    end if;
  end if;

  select count(*) into v_cnt from public.pokehub_badges b where b.profile_id = p_profile;
  if v_new then
    insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at)
    values (p_profile, 'gym', v_cnt, 1, now())
    on conflict (profile_id, game) do update set best = excluded.best, plays = sc.plays + 1, updated_at = now();
  end if;
  w := public.pokehub_wallet_lock(p_profile);
  return query select v_cnt, v_new, v_gain, w.coins, v_why, v_stars;
end $$;
revoke all on function public.pokehub_gym_win(uuid, text, int, int) from public;
grant execute on function public.pokehub_gym_win(uuid, text, int, int) to anon, authenticated;
notify pgrst, 'reload schema';
