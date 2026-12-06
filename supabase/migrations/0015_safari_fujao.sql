-- POKE HUB: minigame Safari fujão (dezembro de 2026)
-- Rode no SQL Editor depois do 0014 (precisa das funções internas do 0013). Pode ser rodado de novo sem problema.
--
-- O jogo roda no navegador (shmup: você é o Pokémon e foge das bolas do treinador). O servidor:
--   * abre a fuga em pokehub_fuga_start (o relógio começa aqui);
--   * fecha em pokehub_fuga_end(p_score): a pontuação não pode passar de 60 por segundo desde o começo + 100
--     (o jogo dá 10 por segundo e, jogando muito bem, uns 30 a 40 por segundo com os bônus);
--   * guarda o recorde em pokehub_scores (jogo 'fuga', aparece no Ranking);
--   * paga 1 PokéMoeda a cada 50 pontos, até 60 por fuga e 300 por dia (meia-noite de Brasília).
--     Fuga com menos de 15 s conta para o recorde, mas não paga.
-- Limite conhecido (igual ao Quiz e à Batalha): quem sabe usar o console pode mandar uma pontuação
-- inventada, mas nunca acima do teto por segundo nem das moedas do dia.

alter table public.pokehub_scores drop constraint if exists pokehub_scores_game_check;
alter table public.pokehub_scores add constraint pokehub_scores_game_check
  check (game in ('quiz', 'battle', 'dex', 'safari', 'gym', 'league', 'duel', 'fuga'));

create table if not exists public.pokehub_fuga (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  started_at timestamptz,                                         -- fuga aberta (null = nenhuma)
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  coins_today int not null default 0,
  runs int not null default 0,
  best int not null default 0,
  last_score int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_fuga enable row level security;
revoke all on public.pokehub_fuga from anon, authenticated;

-- uso interno: trava a linha do jogador e vira o dia
create or replace function public.pokehub_fuga_lock(p_profile uuid)
returns public.pokehub_fuga
language plpgsql security definer set search_path = '' as $$
declare f public.pokehub_fuga; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_fuga (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into f from public.pokehub_fuga x where x.profile_id = p_profile for update;
  if f.day <> v_day then
    update public.pokehub_fuga x set day = v_day, coins_today = 0 where x.profile_id = p_profile returning * into f;
  end if;
  return f;
end $$;
revoke all on function public.pokehub_fuga_lock(uuid) from public, anon, authenticated;

drop function if exists public.pokehub_fuga_start(uuid, text);
create function public.pokehub_fuga_start(p_profile uuid, p_secret text)
returns table (best int, coins_today int, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
declare f public.pokehub_fuga;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  f := public.pokehub_fuga_lock(p_profile);
  update public.pokehub_fuga x set started_at = now(), updated_at = now() where x.profile_id = p_profile;
  return query select f.best, f.coins_today, now();
end $$;

-- reason: null (pagou), 'rapido' (< 15 s), 'limite' (300 do dia), 'sem_partida' (não abriu a fuga), 'invalida' (pontos demais)
drop function if exists public.pokehub_fuga_end(uuid, text, int);
create function public.pokehub_fuga_end(p_profile uuid, p_secret text, p_score int)
returns table (coins int, gained int, best int, coins_today int, reason text, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
declare f public.pokehub_fuga; v_el numeric; v_gain int := 0; v_why text := null; v_coins int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_score is null or p_score < 0 then raise exception 'pontuacao invalida' using errcode = '22023'; end if;
  f := public.pokehub_fuga_lock(p_profile);

  if f.started_at is null or now() - f.started_at > interval '1 hour' then
    v_why := 'sem_partida';
  else
    v_el := extract(epoch from now() - f.started_at);
    if p_score > floor(v_el * 60) + 100 then
      v_why := 'invalida';
    else
      perform public.pokehub_score_bump(p_profile, 'fuga', p_score);
      if v_el < 15 then v_why := 'rapido';
      else
        v_gain := least(p_score / 50, 60, 300 - f.coins_today);
        if v_gain <= 0 then v_gain := 0; v_why := 'limite'; end if;
      end if;
      update public.pokehub_fuga x
        set runs = x.runs + 1, best = greatest(x.best, p_score), last_score = p_score, coins_today = x.coins_today + v_gain
        where x.profile_id = p_profile;
    end if;
  end if;
  -- cada fuga fecha uma vez só
  update public.pokehub_fuga x set started_at = null, updated_at = now() where x.profile_id = p_profile returning * into f;
  v_coins := public.pokehub_coins_add(p_profile, v_gain);
  return query select v_coins, v_gain, f.best, f.coins_today, v_why, now();
end $$;

-- versões antigas do site que mandarem 'fuga' pelo submit_score só recebem o recorde do banco
create or replace function public.pokehub_submit_score(p_profile uuid, p_secret text, p_game text, p_score int, p_finished boolean default true)
returns int language plpgsql security definer set search_path = '' as $$
declare v_max int; v_best int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_game in ('dex', 'safari', 'fuga') then   -- contados pelo banco
    select s.best into v_best from public.pokehub_scores s where s.profile_id = p_profile and s.game = p_game;
    return coalesce(v_best, 0);
  end if;
  v_max := case p_game when 'quiz' then 2000 when 'battle' then 1950 else -1 end;
  if v_max < 0 or p_score < 0 or p_score > v_max then raise exception 'pontuacao invalida' using errcode = '22023'; end if;
  insert into public.pokehub_scores as s (profile_id, game, best, plays, updated_at)
  values (p_profile, p_game, p_score, case when p_finished then 1 else 0 end, now())
  on conflict (profile_id, game) do update
    set best = greatest(s.best, excluded.best),
        plays = s.plays + excluded.plays,
        updated_at = case when excluded.best > s.best then now() else s.updated_at end
  returning best into v_best;
  return v_best;
end $$;

revoke all on function public.pokehub_fuga_start(uuid, text) from public;
revoke all on function public.pokehub_fuga_end(uuid, text, int) from public;
revoke all on function public.pokehub_submit_score(uuid, text, text, int, boolean) from public;
grant execute on function public.pokehub_fuga_start(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_fuga_end(uuid, text, int) to anon, authenticated;
grant execute on function public.pokehub_submit_score(uuid, text, text, int, boolean) to anon, authenticated;

notify pgrst, 'reload schema';
