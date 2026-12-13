-- POKE HUB 0022: Jardim 2.0 e evento de fim de semana (dezembro de 2026)
-- Rode no SQL Editor depois do 0021. Pode ser rodado de novo sem problema.
--
-- 1) Enquanto você estava fora: com um evento do Jardim correndo, o time continua lutando sem o site aberto,
--    numa horda a cada 45 segundos (no máximo 400 por visita), até o evento acabar, as bolas acabarem ou o time desmaiar.
--    Na volta, pokehub_garden_state devolve o relatório (campo away): hordas, vitórias, capturados, bolas, poções e XP.
--    Com o site aberto no Jardim, continua uma horda a cada 8 segundos, como antes.
-- 2) Poção automática (opcional, desligada no começo): antes de cada horda, quem estiver de pé com a vida abaixo
--    do limite escolhido (10% a 90%) toma o item mais fraco que tiver na Bag: Oran Berry (+30%), Sitrus Berry (+25%),
--    Potion (+50%), Super Potion (+100%). Se o time todo desmaiar e tiver Revive, um Pokémon volta com 50%.
-- 3) XP: cada horda vencida dá +3 XP para cada Pokémon do time que está de pé (níveis da migração 0020).
-- 4) Evento de fim de semana (sábado e domingo, horário de Brasília): um Pokémon raro da semana aparece em
--    20% das hordas do Jardim e a chance de brilhante sobe de 1 em 256 para 1 em 64. O Pokémon muda toda semana.

alter table public.pokehub_garden add column if not exists catches bigint[] not null default '{}';
alter table public.pokehub_garden add column if not exists auto_potion boolean not null default false;
alter table public.pokehub_garden add column if not exists potion_at int not null default 40;
alter table public.pokehub_garden add column if not exists away jsonb;
alter table public.pokehub_garden add column if not exists potions_used int not null default 0;
alter table public.pokehub_garden drop constraint if exists pokehub_garden_potion_at_check;
alter table public.pokehub_garden add constraint pokehub_garden_potion_at_check check (potion_at between 10 and 90);

-- ============================================================================ EVENTO
create or replace function public.pokehub_event_info()
returns jsonb language plpgsql stable set search_path = '' as $$
declare v_d date := public.pokehub_br_today(); v_dow int; v_sat date; v_list int[] := array[147, 246, 371, 374, 443, 633, 704, 782, 885, 996, 133, 280];
  v_sp int; v_on boolean;
begin
  v_dow := extract(isodow from v_d)::int;
  v_on := v_dow in (6, 7);
  v_sat := case when v_on then v_d - (v_dow - 6) else v_d + (6 - v_dow) end;
  v_sp := v_list[1 + ((v_sat - date '2026-01-03') / 7) % cardinality(v_list)];
  return jsonb_build_object('active', v_on, 'species', v_sp, 'chance', 0.2, 'shiny_in', case when v_on then 64 else 256 end,
    'starts', (v_sat::timestamp) at time zone 'America/Sao_Paulo', 'ends', ((v_sat + 2)::timestamp) at time zone 'America/Sao_Paulo');
end $$;
grant execute on function public.pokehub_event_info() to anon, authenticated;

-- ============================================================================ JARDIM
create or replace function public.pokehub_garden_json(p_profile uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.pokehub_garden; b public.pokehub_balls; t public.pokehub_teams; bg public.pokehub_bag; v_active boolean; v_lv jsonb;
begin
  select * into g from public.pokehub_garden x where x.profile_id = p_profile;
  select * into b from public.pokehub_balls x where x.profile_id = p_profile;
  select * into t from public.pokehub_teams x where x.profile_id = p_profile;
  select * into bg from public.pokehub_bag x where x.profile_id = p_profile;
  select coalesce(jsonb_agg(coalesce(c.level, 0) order by u.ord), '[]'::jsonb) into v_lv
    from unnest(coalesce(g.catches, '{}')) with ordinality u(cid, ord) left join public.pokehub_catches c on c.id = u.cid;
  v_active := g.started_at is not null and g.ended_at is null and g.ends_at > now();
  return jsonb_build_object(
    'active', coalesce(v_active, false),
    'started_at', g.started_at, 'ends_at', g.ends_at, 'ended_at', g.ended_at, 'end_reason', g.end_reason,
    'species', to_jsonb(coalesce(g.species, '{}')), 'shiny', to_jsonb(coalesce(g.shiny, '{}')), 'hp', to_jsonb(coalesce(g.hp, '{}')), 'levels', v_lv,
    'fainted', coalesce(g.fainted, false), 'wave', coalesce(g.wave, 0), 'wins', coalesce(g.wins, 0), 'losses', coalesce(g.losses, 0),
    'caught', coalesce(g.caught, 0), 'balls_used', coalesce(g.balls_used, 0), 'last_wave', g.last_wave,
    'total_waves', coalesce(g.total_waves, 0), 'total_caught', coalesce(g.total_caught, 0),
    'balls', coalesce(b.balls, 30), 'great', coalesce(b.great, 0), 'ultra', coalesce(b.ultra, 0), 'refill_at', b.refill_at,
    'has_team', coalesce(cardinality(t.catches) = 5, false),
    'team_species', to_jsonb(coalesce(t.species, '{}')), 'team_shiny', to_jsonb(coalesce(t.shiny, '{}')),
    'auto_potion', coalesce(g.auto_potion, false), 'potion_at', coalesce(g.potion_at, 40), 'potions_used', coalesce(g.potions_used, 0),
    'bag', jsonb_build_object('oran', coalesce(bg.oran, 3), 'sitrus', coalesce(bg.sitrus, 0), 'potion', coalesce(bg.potion, 1), 'superpotion', coalesce(bg.superpotion, 0), 'revive', coalesce(bg.revive, 0)),
    'coins', (select w.coins from public.pokehub_wallet w where w.profile_id = p_profile),
    'event', public.pokehub_event_info(),
    'server_now', now());
end $$;
revoke all on function public.pokehub_garden_json(uuid) from public, anon, authenticated;

-- uso interno: UMA horda (o chamador já travou a linha e conferiu que o evento corre e o time está de pé)
create or replace function public.pokehub_garden_sim(p_profile uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  g public.pokehub_garden; b public.pokehub_balls; bg public.pokehub_bag; v_hp int[]; v_pick double precision := random();
  v_sp int; v_cr int; v_sh boolean; v_wb int; v_wt1 text; v_wt2 text; v_whp int := 100; v_ev jsonb := public.pokehub_event_info(); v_feat boolean := false;
  v_log jsonb := '[]'::jsonb; v_slot int; v_mb int; v_mt1 text; v_mt2 text; e numeric; d int; v_turn int := 0;
  v_won boolean := false; v_fled boolean := false; v_crit boolean; i int; v_it text; v_heal int;
  v_tries jsonb := '[]'::jsonb; v_ball text; v_p double precision; v_ok boolean := false; v_shk int; v_used int := 0;
  v_id bigint := null; v_new boolean := false; v_cnt int; v_end text := null; v_left int; v_pots jsonb := '[]'::jsonb; v_npot int := 0;
  v_catches bigint[]; v_alive bigint[] := '{}'; v_revived boolean := false;
begin
  select * into g from public.pokehub_garden x where x.profile_id = p_profile;
  v_catches := g.catches;
  if coalesce(cardinality(v_catches), 0) <> coalesce(cardinality(g.species), 0) then
    select t.catches into v_catches from public.pokehub_teams t where t.profile_id = p_profile;
  end if;
  b := public.pokehub_garden_balls(p_profile);
  if b.balls + b.great + b.ultra <= 0 then
    update public.pokehub_garden x set ended_at = now(), end_reason = 'sem_bolas' where x.profile_id = p_profile;
    return jsonb_build_object('ended', 'sem_bolas');
  end if;
  v_hp := g.hp;

  -- poção automática antes da horda
  if g.auto_potion then
    bg := public.pokehub_bag_lock(p_profile);
    for i in 1 .. coalesce(cardinality(v_hp), 0) loop
      while v_hp[i] > 0 and v_hp[i] < g.potion_at loop
        v_it := case when bg.oran > 0 then 'oran' when bg.sitrus > 0 then 'sitrus' when bg.potion > 0 then 'potion' when bg.superpotion > 0 then 'superpotion' else null end;
        exit when v_it is null;
        v_heal := case v_it when 'oran' then 30 when 'sitrus' then 25 when 'potion' then 50 else 100 end;
        bg := public.pokehub_bag_add(p_profile, v_it, -1);
        v_hp[i] := least(100, v_hp[i] + v_heal); v_npot := v_npot + 1;
        v_pots := v_pots || jsonb_build_object('item', v_it, 's', i - 1, 'hp', v_hp[i]);
      end loop;
    end loop;
    if v_npot > 0 then update public.pokehub_bag x set used = x.used + v_npot where x.profile_id = p_profile; end if;
  end if;

  -- Pokémon selvagem: comuns aparecem mais (peso = taxa de captura + 15); no fim de semana o raro da semana em 20%
  if (v_ev->>'active')::boolean and random() < (v_ev->>'chance')::numeric then
    select s.id, s.capture_rate, coalesce(s.bst, 300), coalesce(s.t1, 'normal'), s.t2 into v_sp, v_cr, v_wb, v_wt1, v_wt2
    from public.pokehub_species s where s.id = (v_ev->>'species')::int;
    v_feat := v_sp is not null;
  end if;
  if v_sp is null then
    select s.id, s.capture_rate, coalesce(s.bst, 300), coalesce(s.t1, 'normal'), s.t2 into v_sp, v_cr, v_wb, v_wt1, v_wt2 from (
      select x.id, x.capture_rate, x.bst, x.t1, x.t2, sum(x.capture_rate + 15) over (order by x.id) as cum, sum(x.capture_rate + 15) over () as tot
      from public.pokehub_species x) s
    where s.cum >= v_pick * s.tot order by s.cum limit 1;
  end if;
  v_sh := random() < 1.0 / (v_ev->>'shiny_in')::int;

  -- batalha: o primeiro Pokémon de pé ataca, o selvagem responde; quem cai é trocado pelo próximo
  loop
    v_slot := null;
    for i in 1 .. coalesce(cardinality(v_hp), 0) loop
      if v_hp[i] > 0 then v_slot := i; exit; end if;
    end loop;
    if v_slot is null then exit; end if;
    select coalesce(s.bst, 300), coalesce(s.t1, 'normal'), s.t2 into v_mb, v_mt1, v_mt2 from public.pokehub_species s where s.id = g.species[v_slot];
    e := greatest(public.pokehub_type_mult(v_mt1, v_wt1, v_wt2), case when v_mt2 is null then 0 else public.pokehub_type_mult(v_mt2, v_wt1, v_wt2) end);
    e := greatest(e, 0.25);
    v_crit := random() < 1.0 / 16;
    d := round((16 + random() * 10) * power(v_mb::numeric / greatest(v_wb, 1), 0.9) * e * case when v_crit then 1.5 else 1 end);
    d := greatest(3, least(100, d));
    v_whp := greatest(0, v_whp - d);
    v_log := v_log || jsonb_build_object('a', 'y', 's', v_slot - 1, 'd', d, 'e', e, 'c', v_crit, 'hp', v_whp);
    if v_whp = 0 then v_won := true; exit; end if;
    e := greatest(public.pokehub_type_mult(v_wt1, v_mt1, v_mt2), case when v_wt2 is null then 0 else public.pokehub_type_mult(v_wt2, v_mt1, v_mt2) end);
    e := greatest(e, 0.25);
    v_crit := random() < 1.0 / 16;
    d := round((9 + random() * 8) * power(v_wb::numeric / greatest(v_mb, 1), 0.9) * e * case when v_crit then 1.5 else 1 end);
    d := greatest(2, least(100, d));
    v_hp[v_slot] := greatest(0, v_hp[v_slot] - d);
    v_log := v_log || jsonb_build_object('a', 'w', 's', v_slot - 1, 'd', d, 'e', e, 'c', v_crit, 'hp', v_hp[v_slot]);
    v_turn := v_turn + 1;
    if v_turn >= 40 then v_fled := true; exit; end if;
  end loop;

  -- time todo desmaiado: Revive automático (um Pokémon volta com 50%)
  if not v_won and not v_fled and g.auto_potion then
    bg := public.pokehub_bag_lock(p_profile);
    if bg.revive > 0 then
      perform public.pokehub_bag_add(p_profile, 'revive', -1);
      update public.pokehub_bag x set used = x.used + 1 where x.profile_id = p_profile;
      v_hp[1] := 50; v_revived := true; v_npot := v_npot + 1;
      v_pots := v_pots || jsonb_build_object('item', 'revive', 's', 0, 'hp', 50, 'after', true);
    end if;
  end if;

  -- vitória: até 3 bolas, da mais simples para a melhor
  if v_won then
    for i in 1 .. 3 loop
      exit when b.balls + b.great + b.ultra <= 0;
      v_ball := case when b.balls > 0 then 'poke' when b.great > 0 then 'great' else 'ultra' end;
      if v_ball = 'poke' then b.balls := b.balls - 1; elsif v_ball = 'great' then b.great := b.great - 1; else b.ultra := b.ultra - 1; end if;
      v_used := v_used + 1;
      v_p := least(0.95, 1.35 * (0.04 + 0.21 * v_cr / 255.0) * case v_ball when 'great' then 1.5 when 'ultra' then 2.0 else 1.0 end * 1.5);
      v_ok := v_sh or random() < v_p;
      v_shk := case when v_ok then 3 else floor(random() * 3)::int end;
      v_tries := v_tries || jsonb_build_object('ball', v_ball, 'ok', v_ok, 'shakes', v_shk);
      exit when v_ok;
    end loop;
    if b.balls + b.great + b.ultra = 0 then b.refill_at := now() + interval '12 hours'; end if;
    update public.pokehub_balls x set balls = b.balls, great = b.great, ultra = b.ultra, refill_at = b.refill_at where x.profile_id = p_profile;
    if v_ok then
      v_new := not exists (select 1 from public.pokehub_catches c where c.profile_id = p_profile and c.species = v_sp);
      insert into public.pokehub_catches (profile_id, species, shiny) values (p_profile, v_sp, v_sh) returning id into v_id;
      select count(distinct c.species) into v_cnt from public.pokehub_catches c where c.profile_id = p_profile;
      insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at)
      values (p_profile, 'safari', v_cnt, 1, now())
      on conflict (profile_id, game) do update
        set best = greatest(sc.best, excluded.best), plays = sc.plays + 1,
            updated_at = case when excluded.best > sc.best then now() else sc.updated_at end;
    end if;
    -- XP para quem está de pé
    for i in 1 .. coalesce(cardinality(v_hp), 0) loop
      if v_hp[i] > 0 and v_catches is not null and i <= cardinality(v_catches) then v_alive := v_alive || v_catches[i]; end if;
    end loop;
    perform public.pokehub_xp_add(v_alive, 3);
  end if;

  v_left := b.balls + b.great + b.ultra;
  if v_left <= 0 then v_end := 'sem_bolas'; end if;
  update public.pokehub_garden x set
    hp = v_hp, fainted = not v_won and not v_fled and not v_revived, wave = x.wave + 1, total_waves = x.total_waves + 1,
    wins = x.wins + case when v_won then 1 else 0 end, losses = x.losses + case when not v_won and not v_fled then 1 else 0 end,
    caught = x.caught + case when v_ok then 1 else 0 end, total_caught = x.total_caught + case when v_ok then 1 else 0 end,
    balls_used = x.balls_used + v_used, potions_used = x.potions_used + v_npot, last_wave = now(),
    catches = coalesce(v_catches, x.catches),
    ended_at = case when v_end is not null then now() else null end, end_reason = v_end
  where x.profile_id = p_profile;

  return jsonb_build_object('wild', jsonb_build_object('species', v_sp, 'shiny', v_sh, 'bst', v_wb, 't1', v_wt1, 't2', v_wt2, 'event', v_feat),
    'log', v_log, 'won', v_won, 'fled', v_fled, 'tries', v_tries, 'caught', v_ok, 'catch_id', v_id, 'is_new', v_new,
    'potions', v_pots, 'xp', case when v_won then 3 else 0 end, 'xp_n', cardinality(v_alive), 'balls_used', v_used, 'ended', v_end);
end $$;
revoke all on function public.pokehub_garden_sim(uuid) from public, anon, authenticated;

-- uso interno: hordas que aconteceram com o site fechado (1 a cada 45 s, no máximo 400 por visita)
create or replace function public.pokehub_garden_catchup(p_profile uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare g public.pokehub_garden; v_n int; v_k int := 0; r jsonb; v_rep jsonb; v_caught jsonb; v_until timestamptz;
begin
  select * into g from public.pokehub_garden x where x.profile_id = p_profile for update;
  if g.started_at is null or g.ended_at is not null or g.fainted then return; end if;
  v_until := least(now(), g.ends_at);
  v_n := least(400, floor(extract(epoch from v_until - coalesce(g.last_wave, g.started_at)) / 45)::int);
  if v_n < 1 then return; end if;
  v_rep := coalesce(g.away, jsonb_build_object('from', coalesce(g.last_wave, g.started_at), 'waves', 0, 'wins', 0, 'losses', 0, 'balls', 0, 'potions', 0, 'xp', 0, 'caught', '[]'::jsonb, 'n_caught', 0));
  v_caught := v_rep->'caught';
  while v_k < v_n loop
    r := public.pokehub_garden_sim(p_profile);
    v_k := v_k + 1;
    if r->'wild' is null then v_rep := v_rep || jsonb_build_object('ended', r->>'ended'); exit; end if;
    v_rep := jsonb_set(v_rep, '{waves}', to_jsonb((v_rep->>'waves')::int + 1));
    if (r->>'won')::boolean then v_rep := jsonb_set(v_rep, '{wins}', to_jsonb((v_rep->>'wins')::int + 1)); end if;
    if not (r->>'won')::boolean and not (r->>'fled')::boolean then v_rep := jsonb_set(v_rep, '{losses}', to_jsonb((v_rep->>'losses')::int + 1)); end if;
    v_rep := jsonb_set(v_rep, '{balls}', to_jsonb((v_rep->>'balls')::int + (r->>'balls_used')::int));
    v_rep := jsonb_set(v_rep, '{potions}', to_jsonb((v_rep->>'potions')::int + jsonb_array_length(r->'potions')));
    v_rep := jsonb_set(v_rep, '{xp}', to_jsonb((v_rep->>'xp')::int + (r->>'xp')::int));
    if (r->>'caught')::boolean then
      v_rep := jsonb_set(v_rep, '{n_caught}', to_jsonb((v_rep->>'n_caught')::int + 1));
      if jsonb_array_length(v_caught) < 40 then v_caught := v_caught || jsonb_build_object('species', r->'wild'->'species', 'shiny', r->'wild'->'shiny', 'id', r->'catch_id', 'new', r->'is_new'); end if;
    end if;
    select * into g from public.pokehub_garden x where x.profile_id = p_profile;
    if g.fainted then v_rep := v_rep || jsonb_build_object('fainted', true); exit; end if;
    if g.ended_at is not null then v_rep := v_rep || jsonb_build_object('ended', g.end_reason); exit; end if;
  end loop;
  v_rep := jsonb_set(v_rep, '{caught}', v_caught) || jsonb_build_object('to', now());
  update public.pokehub_garden x set away = v_rep, last_wave = now() where x.profile_id = p_profile;
end $$;
revoke all on function public.pokehub_garden_catchup(uuid) from public, anon, authenticated;

-- estado (abre o Jardim): primeiro roda as hordas de quando o site estava fechado; o relatório vem uma vez só
drop function if exists public.pokehub_garden_state(uuid, text);
create function public.pokehub_garden_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_away jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_garden_balls(p_profile);
  perform public.pokehub_garden_catchup(p_profile);
  perform public.pokehub_garden_expire(p_profile);
  select x.away into v_away from public.pokehub_garden x where x.profile_id = p_profile for update;
  if v_away is not null then update public.pokehub_garden x set away = null where x.profile_id = p_profile; end if;
  return public.pokehub_garden_json(p_profile) || jsonb_build_object('away', v_away);
end $$;

drop function if exists public.pokehub_garden_start(uuid, text);
create function public.pokehub_garden_start(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.pokehub_garden; t public.pokehub_teams; b public.pokehub_balls;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  insert into public.pokehub_garden (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into g from public.pokehub_garden x where x.profile_id = p_profile for update;
  perform public.pokehub_garden_expire(p_profile);
  select * into g from public.pokehub_garden x where x.profile_id = p_profile;
  if g.started_at is not null and g.ended_at is null and g.ends_at > now() then
    return public.pokehub_garden_json(p_profile);
  end if;
  select * into t from public.pokehub_teams x where x.profile_id = p_profile;
  if t.profile_id is null or cardinality(t.catches) <> 5 then raise exception 'sem time' using errcode = 'P0001'; end if;
  b := public.pokehub_garden_balls(p_profile);
  if b.balls + b.great + b.ultra <= 0 then raise exception 'sem bolas' using errcode = 'P0001', hint = coalesce(b.refill_at::text, ''); end if;
  update public.pokehub_garden x set started_at = now(), ends_at = now() + interval '12 hours', ended_at = null, end_reason = null,
    species = t.species, shiny = t.shiny, catches = t.catches, hp = array[100, 100, 100, 100, 100], fainted = false, away = null,
    wave = 0, wins = 0, losses = 0, caught = 0, balls_used = 0, potions_used = 0, last_wave = null, events = x.events + 1
  where x.profile_id = p_profile;
  return public.pokehub_garden_json(p_profile);
end $$;

drop function if exists public.pokehub_garden_heal(uuid, text);
create function public.pokehub_garden_heal(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.pokehub_teams;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  insert into public.pokehub_garden (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  perform 1 from public.pokehub_garden x where x.profile_id = p_profile for update;
  select * into t from public.pokehub_teams x where x.profile_id = p_profile;
  update public.pokehub_garden x set hp = array[100, 100, 100, 100, 100], fainted = false,
    species = case when cardinality(t.catches) = 5 then t.species else x.species end,
    shiny = case when cardinality(t.catches) = 5 then t.shiny else x.shiny end,
    catches = case when cardinality(t.catches) = 5 then t.catches else x.catches end,
    last_wave = case when x.fainted then now() else x.last_wave end   -- desmaiado não acumula hordas de "fora"
  where x.profile_id = p_profile;
  return public.pokehub_garden_json(p_profile);
end $$;

-- uma horda com o site aberto (mínimo 8 s entre elas)
drop function if exists public.pokehub_garden_wave(uuid, text);
create function public.pokehub_garden_wave(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.pokehub_garden; r jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into g from public.pokehub_garden x where x.profile_id = p_profile for update;
  if not found then raise exception 'sem evento' using errcode = 'P0001'; end if;
  perform public.pokehub_garden_expire(p_profile);
  select * into g from public.pokehub_garden x where x.profile_id = p_profile;
  if g.started_at is null or g.ended_at is not null then raise exception 'sem evento' using errcode = 'P0001'; end if;
  if g.fainted then raise exception 'desmaiado' using errcode = 'P0001'; end if;
  if g.last_wave is not null and g.last_wave > now() - interval '8 seconds' then
    raise exception 'calma' using errcode = 'P0001', hint = ceil(extract(epoch from g.last_wave + interval '8 seconds' - now()))::text;
  end if;
  r := public.pokehub_garden_sim(p_profile);
  return r || jsonb_build_object('state', public.pokehub_garden_json(p_profile));
end $$;

-- liga/desliga a poção automática e o limite de vida (10 a 90%)
drop function if exists public.pokehub_garden_settings(uuid, text, boolean, int);
create function public.pokehub_garden_settings(p_profile uuid, p_secret text, p_auto boolean, p_at int)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  insert into public.pokehub_garden (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  update public.pokehub_garden x set auto_potion = coalesce(p_auto, x.auto_potion), potion_at = greatest(10, least(90, coalesce(p_at, x.potion_at)))
  where x.profile_id = p_profile;
  return public.pokehub_garden_json(p_profile);
end $$;

-- quem já está com um evento correndo passa a ter os ids do time
update public.pokehub_garden g set catches = t.catches from public.pokehub_teams t
where t.profile_id = g.profile_id and cardinality(g.catches) = 0 and t.species = g.species;

revoke all on function public.pokehub_garden_state(uuid, text) from public;
revoke all on function public.pokehub_garden_start(uuid, text) from public;
revoke all on function public.pokehub_garden_heal(uuid, text) from public;
revoke all on function public.pokehub_garden_wave(uuid, text) from public;
revoke all on function public.pokehub_garden_settings(uuid, text, boolean, int) from public;
grant execute on function public.pokehub_garden_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_garden_start(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_garden_heal(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_garden_wave(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_garden_settings(uuid, text, boolean, int) to anon, authenticated;

notify pgrst, 'reload schema';
