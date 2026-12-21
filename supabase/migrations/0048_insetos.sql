-- v68 (2026-12-21): Concurso de Insetos (#insetos). Minijogo com regras próprias: 3 minutos no Bosque com 20 Bolas do
-- Concurso para pegar insetos escondidos no mato; no fim você inscreve o inseto mais forte e ele vai para o PC.
-- Rode depois da 0047. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0048_insetos_desfazer.sql.
--
-- 1 participação por dia (meia-noite de Brasília; conta quando começa). O servidor sorteia os 12 insetos da rodada
-- (espécie, nível, força e 1 em 128 brilhante) e decide cada arremesso. A força do inscrito entra no placar da semana
-- (vale a melhor da semana). Prêmio na hora: 10 PokéMoedas + força / 5. Prêmio da semana, entregue na semana
-- seguinte ao abrir o concurso: 1º lugar 400 PokéMoedas e 3 Ultra Balls, 2º 250 e 2, 3º 150 e 1.

create table if not exists public.pokehub_bug_run (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  runs_today int not null default 0,
  started_at timestamptz,
  balls int not null default 0,
  bugs jsonb,                 -- [{sp, lv, score, sh, rate, caught, fled}]
  total_runs int not null default 0,
  best_ever int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_bug_run enable row level security;
revoke all on public.pokehub_bug_run from anon, authenticated;

create table if not exists public.pokehub_bug_week (
  week date not null,
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  score int not null,
  species int not null,
  shiny boolean not null default false,
  level int not null,
  at timestamptz not null default now(),
  claimed boolean not null default false,
  primary key (week, profile_id)
);
create index if not exists pokehub_bug_week_rank on public.pokehub_bug_week (week, score desc, at);
alter table public.pokehub_bug_week enable row level security;
revoke all on public.pokehub_bug_week from anon, authenticated;

-- espécie -> pontos base, chance de captura, peso do sorteio e faixa de nível
create or replace function public.pokehub_bug_pool()
returns jsonb language sql immutable set search_path = '' as $$
  select '[{"sp":10,"b":40,"c":0.85,"w":20,"l":[3,12]},{"sp":13,"b":40,"c":0.85,"w":20,"l":[3,12]},
    {"sp":11,"b":55,"c":0.75,"w":10,"l":[7,15]},{"sp":14,"b":55,"c":0.75,"w":10,"l":[7,15]},
    {"sp":165,"b":60,"c":0.7,"w":14,"l":[5,15]},{"sp":167,"b":60,"c":0.7,"w":14,"l":[5,15]},
    {"sp":46,"b":70,"c":0.65,"w":10,"l":[8,18]},{"sp":48,"b":75,"c":0.6,"w":10,"l":[10,20]},
    {"sp":12,"b":110,"c":0.45,"w":5,"l":[12,24]},{"sp":15,"b":110,"c":0.45,"w":5,"l":[12,24]},
    {"sp":49,"b":120,"c":0.4,"w":4,"l":[15,26]},{"sp":193,"b":125,"c":0.4,"w":3,"l":[15,26]},
    {"sp":123,"b":160,"c":0.3,"w":2,"l":[18,30]},{"sp":127,"b":160,"c":0.3,"w":2,"l":[18,30]},
    {"sp":214,"b":170,"c":0.28,"w":2,"l":[18,30]}]'::jsonb;
$$;
revoke all on function public.pokehub_bug_pool() from public, anon, authenticated;

create or replace function public.pokehub_bug_lock(p_profile uuid)
returns public.pokehub_bug_run language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_bug_run; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_bug_run (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into r from public.pokehub_bug_run x where x.profile_id = p_profile for update;
  if r.day <> v_day then
    update public.pokehub_bug_run x set day = v_day, runs_today = 0 where x.profile_id = p_profile returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.pokehub_bug_lock(uuid) from public, anon, authenticated;

-- placar da semana: top 10, minha posição e a rodada aberta (sem revelar os insetos ainda não achados)
create or replace function public.pokehub_bug_json(r public.pokehub_bug_run)
returns jsonb language sql stable security definer set search_path = '' as $$
  with w as (select public.pokehub_raid_week() as wk),
  rk as (select b.profile_id, b.score, b.species, b.shiny, b.level, rank() over (order by b.score desc, b.at) as pos
         from public.pokehub_bug_week b, w where b.week = w.wk)
  select jsonb_build_object('runs_today', r.runs_today, 'day_limit', 1, 'total_runs', r.total_runs, 'best_ever', r.best_ever,
    'next_reset', public.pokehub_br_next(), 'week_ends', public.pokehub_week_next(),
    'top', coalesce((select jsonb_agg(jsonb_build_object('pos', rk.pos, 'nickname', p.nickname, 'avatar', p.avatar, 'score', rk.score,
        'species', rk.species, 'shiny', rk.shiny, 'me', rk.profile_id = r.profile_id) order by rk.pos)
      from rk join public.pokehub_profiles p on p.id = rk.profile_id where rk.pos <= 10), '[]'::jsonb),
    'mine', (select jsonb_build_object('pos', rk.pos, 'score', rk.score, 'species', rk.species, 'shiny', rk.shiny) from rk where rk.profile_id = r.profile_id),
    'open', case when r.started_at is not null and now() - r.started_at < interval '4 minutes' then jsonb_build_object(
      'started_at', r.started_at, 'balls', r.balls,
      'caught', (select coalesce(jsonb_agg(jsonb_build_object('i', o - 1, 'sp', e->'sp', 'lv', e->'lv', 'score', e->'score', 'sh', e->'sh') order by o), '[]'::jsonb)
                 from jsonb_array_elements(r.bugs) with ordinality as t(e, o) where (e->>'caught')::boolean)) end);
$$;
revoke all on function public.pokehub_bug_json(public.pokehub_bug_run) from public, anon, authenticated;

-- entrega o prêmio da semana passada (1º, 2º e 3º) uma vez
create or replace function public.pokehub_bug_claim(p_profile uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_wk date := public.pokehub_raid_week() - 7; v_pos int; v_coins int; v_ultra int; v_g jsonb;
begin
  select x.pos into v_pos from (select b.profile_id, b.claimed, rank() over (order by b.score desc, b.at) as pos
    from public.pokehub_bug_week b where b.week = v_wk) x where x.profile_id = p_profile and not x.claimed;
  if v_pos is null or v_pos > 3 then return null; end if;
  update public.pokehub_bug_week b set claimed = true where b.week = v_wk and b.profile_id = p_profile and not b.claimed;
  if not found then return null; end if;
  v_coins := case v_pos when 1 then 400 when 2 then 250 else 150 end; v_ultra := 4 - v_pos;
  v_g := public.pokehub_give(p_profile, 'coins', v_coins);
  v_g := public.pokehub_give(p_profile, 'ultra', v_ultra);
  return jsonb_build_object('pos', v_pos, 'coins', v_coins, 'ultra', v_ultra);
end $$;
revoke all on function public.pokehub_bug_claim(uuid) from public, anon, authenticated;

create or replace function public.pokehub_bug_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_c jsonb; r public.pokehub_bug_run;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_bug_lock(p_profile);
  v_c := public.pokehub_bug_claim(p_profile);
  return public.pokehub_bug_json(r) || jsonb_build_object('prize', v_c, 'wallet', (select w.coins from public.pokehub_wallet w where w.profile_id = p_profile));
end $$;

create or replace function public.pokehub_bug_start(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_bug_run; v_pool jsonb := public.pokehub_bug_pool(); v_tot int; v_bugs jsonb := '[]'::jsonb; v_x numeric; e jsonb; v_lv int; v_sh boolean;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_bug_lock(p_profile);
  if r.runs_today >= 1 then raise exception 'limite do dia' using errcode = 'P0001'; end if;
  select sum((x->>'w')::int) into v_tot from jsonb_array_elements(v_pool) x;
  for i in 1..12 loop
    v_x := random() * v_tot;
    for e in select x from jsonb_array_elements(v_pool) x loop
      v_x := v_x - (e->>'w')::int;
      exit when v_x < 0;
    end loop;
    v_lv := (e->'l'->>0)::int + floor(random() * ((e->'l'->>1)::int - (e->'l'->>0)::int + 1))::int;
    v_sh := random() < 1.0 / 128;
    v_bugs := v_bugs || jsonb_build_array(jsonb_build_object('sp', (e->>'sp')::int, 'lv', v_lv, 'sh', v_sh, 'rate', (e->>'c')::numeric,
      'score', (e->>'b')::int + v_lv * 4 + floor(random() * 41)::int + case when v_sh then 50 else 0 end, 'caught', false, 'fled', false, 'tries', 0));
  end loop;
  update public.pokehub_bug_run x set started_at = now(), balls = 20, bugs = v_bugs, runs_today = x.runs_today + 1,
    total_runs = x.total_runs + 1, updated_at = now() where x.profile_id = p_profile returning * into r;
  -- o site recebe só a espécie e o nível (a força aparece quando pega)
  return public.pokehub_bug_json(r) || jsonb_build_object('bugs',
    (select jsonb_agg(jsonb_build_object('sp', b->'sp', 'lv', b->'lv', 'sh', b->'sh') order by o) from jsonb_array_elements(v_bugs) with ordinality t(b, o)));
end $$;

-- p_aim de 0 a 1: quão certinho foi o arremesso (anel menor = melhor)
create or replace function public.pokehub_bug_throw(p_profile uuid, p_secret text, p_idx int, p_aim numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_bug_run; b jsonb; v_aim numeric := greatest(0, least(coalesce(p_aim, 0), 1)); v_ok boolean; v_fled boolean := false;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_bug_lock(p_profile);
  if r.started_at is null or now() - r.started_at > interval '190 seconds' then raise exception 'tempo esgotado' using errcode = 'P0001'; end if;
  if r.balls <= 0 then raise exception 'sem bolas' using errcode = 'P0001'; end if;
  if p_idx is null or p_idx < 0 or p_idx >= jsonb_array_length(r.bugs) then raise exception 'inseto invalido' using errcode = '22023'; end if;
  b := r.bugs->p_idx;
  if (b->>'caught')::boolean or (b->>'fled')::boolean then raise exception 'inseto invalido' using errcode = '22023'; end if;
  v_ok := random() < (b->>'rate')::numeric * (0.55 + 0.45 * v_aim) + 0.05 * (b->>'tries')::int;
  if not v_ok then v_fled := random() < 0.3; end if;
  b := b || jsonb_build_object('caught', v_ok, 'fled', v_fled, 'tries', (b->>'tries')::int + 1);
  update public.pokehub_bug_run x set balls = x.balls - 1, bugs = jsonb_set(x.bugs, array[p_idx::text], b), updated_at = now()
  where x.profile_id = p_profile returning * into r;
  return jsonb_build_object('ok', v_ok, 'fled', v_fled, 'balls', r.balls, 'idx', p_idx,
    'score', case when v_ok then (b->>'score')::int end, 'sp', b->'sp', 'lv', b->'lv', 'sh', b->'sh');
end $$;

-- p_keep: índice do inseto inscrito (um que foi pego) ou null para sair sem inscrever
create or replace function public.pokehub_bug_end(p_profile uuid, p_secret text, p_keep int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_bug_run; b jsonb; v_wk date := public.pokehub_raid_week(); v_coins int := 0; v_id bigint; v_g jsonb; v_wallet int; v_prev int; v_best boolean := false;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_bug_lock(p_profile);
  if r.started_at is null or now() - r.started_at > interval '10 minutes' then
    return public.pokehub_bug_json(r) || jsonb_build_object('reason', 'sem_rodada', 'coins_gained', 0);
  end if;
  if p_keep is not null and p_keep >= 0 and p_keep < jsonb_array_length(r.bugs) and ((r.bugs->p_keep)->>'caught')::boolean then
    if now() - r.started_at < interval '20 seconds' then
      update public.pokehub_bug_run x set started_at = null, bugs = null where x.profile_id = p_profile returning * into r;
      return public.pokehub_bug_json(r) || jsonb_build_object('reason', 'rapido', 'coins_gained', 0);
    end if;
    b := r.bugs->p_keep;
    insert into public.pokehub_catches (profile_id, species, shiny, level, origin)
    values (p_profile, (b->>'sp')::int, (b->>'sh')::boolean, (b->>'lv')::int, 'insetos') returning id into v_id;
    v_coins := 10 + (b->>'score')::int / 5;
    select w.score into v_prev from public.pokehub_bug_week w where w.week = v_wk and w.profile_id = p_profile;
    if v_prev is null or (b->>'score')::int > v_prev then
      v_best := true;
      insert into public.pokehub_bug_week as w (week, profile_id, score, species, shiny, level)
      values (v_wk, p_profile, (b->>'score')::int, (b->>'sp')::int, (b->>'sh')::boolean, (b->>'lv')::int)
      on conflict (week, profile_id) do update set score = excluded.score, species = excluded.species, shiny = excluded.shiny, level = excluded.level, at = now();
    end if;
    v_g := public.pokehub_give(p_profile, 'coins', v_coins);
  end if;
  update public.pokehub_bug_run x set started_at = null, bugs = null, balls = 0,
    best_ever = greatest(x.best_ever, coalesce((b->>'score')::int, 0)), updated_at = now()
  where x.profile_id = p_profile returning * into r;
  select w.coins into v_wallet from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_bug_json(r) || jsonb_build_object('reason', null, 'kept', b is not null, 'catch_id', v_id, 'species', b->'sp', 'shiny', b->'sh',
    'level', b->'lv', 'score', b->'score', 'week_best', v_best, 'coins_gained', v_coins, 'coins', v_wallet);
end $$;

revoke all on function public.pokehub_bug_state(uuid, text) from public;
revoke all on function public.pokehub_bug_start(uuid, text) from public;
revoke all on function public.pokehub_bug_throw(uuid, text, int, numeric) from public;
revoke all on function public.pokehub_bug_end(uuid, text, int) from public;
grant execute on function public.pokehub_bug_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_bug_start(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_bug_throw(uuid, text, int, numeric) to anon, authenticated;
grant execute on function public.pokehub_bug_end(uuid, text, int) to anon, authenticated;

notify pgrst, 'reload schema';
