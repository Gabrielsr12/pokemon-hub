-- POKE HUB: PokéMoedas (ganhas ao vencer nos minijogos) e Market de Poké Bolas
-- Rode no SQL Editor depois do 0005. Pode ser rodado de novo sem problema.
--
-- Saldo, recompensas e compras ficam todos aqui no banco; o navegador só mostra o resultado.
--
-- Quanto se ganha:
--   * Quem é esse Pokémon?: 5 moedas por acerto (no máximo 1 a cada 1,5 s e 300 moedas por dia).
--   * Batalha de cartas: 100 moedas por vitória. A partida precisa ter sido aberta no servidor
--     pelo menos 15 s antes (pokehub_battle_start) e cada partida paga uma vez só.
--     No máximo 1.000 moedas por dia (10 vitórias).
--   * Captura: 10 moedas por Pokémon capturado, +15 se for uma espécie nova no PC
--     e +50 se for brilhante. Sem limite diário (já é limitado pelas bolas).
--   * Todo treinador começa com 100 moedas.
--   O "dia" dos limites é o dia de Brasília (vira à meia-noite).
--
-- Preços no Market (por unidade): Poké Ball 20, Great Ball 50, Ultra Ball 100.
-- A bolsa continua com no máximo 30 bolas no total. Comprar com a bolsa vazia cancela a
-- espera da recarga de 12 horas (ela recomeça se as bolas acabarem de novo).

-- 1) carteira de cada treinador (ninguém lê nem escreve direto: só pelas funções abaixo)
create table if not exists public.pokehub_wallet (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  coins int not null default 100 check (coins >= 0),
  earned bigint not null default 0,
  spent bigint not null default 0,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  quiz_today int not null default 0,
  battle_today int not null default 0,
  last_quiz_at timestamptz,
  battle_started_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_wallet enable row level security;
revoke all on public.pokehub_wallet from anon, authenticated;

-- 2) uso interno: cria a carteira se faltar, zera os limites quando o dia vira e trava a linha
create or replace function public.pokehub_wallet_lock(p_profile uuid)
returns public.pokehub_wallet
language plpgsql security definer set search_path = '' as $$
declare w public.pokehub_wallet; v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_wallet (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into w from public.pokehub_wallet where profile_id = p_profile for update;
  if w.day <> v_today then
    update public.pokehub_wallet set day = v_today, quiz_today = 0, battle_today = 0 where profile_id = p_profile
    returning * into w;
  end if;
  return w;
end $$;
revoke all on function public.pokehub_wallet_lock(uuid) from public, anon, authenticated;

-- 3) Captura: cada Pokémon capturado paga moedas na hora (gatilho na tabela do PC)
create or replace function public.pokehub_catch_coins()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_gain int := 10;
begin
  if not exists (select 1 from public.pokehub_catches c
                 where c.profile_id = new.profile_id and c.species = new.species and c.id <> new.id) then
    v_gain := v_gain + 15;
  end if;
  if new.shiny then v_gain := v_gain + 50; end if;
  perform public.pokehub_wallet_lock(new.profile_id);
  update public.pokehub_wallet set coins = coins + v_gain, earned = earned + v_gain, updated_at = now()
  where profile_id = new.profile_id;
  return new;
end $$;
revoke all on function public.pokehub_catch_coins() from public, anon, authenticated;
drop trigger if exists pokehub_catch_coins on public.pokehub_catches;
create trigger pokehub_catch_coins after insert on public.pokehub_catches
  for each row execute function public.pokehub_catch_coins();

-- 4) saldo atual
drop function if exists public.pokehub_wallet_state(uuid, text);
create function public.pokehub_wallet_state(p_profile uuid, p_secret text)
returns table (coins int, quiz_today int, battle_today int, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
declare w public.pokehub_wallet;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  w := public.pokehub_wallet_lock(p_profile);
  return query select w.coins, w.quiz_today, w.battle_today, now();
end $$;

-- 5) Batalha: abre a partida no servidor (o relógio da vitória começa aqui)
drop function if exists public.pokehub_battle_start(uuid, text);
create function public.pokehub_battle_start(p_profile uuid, p_secret text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_wallet_lock(p_profile);
  update public.pokehub_wallet set battle_started_at = now() where profile_id = p_profile;
end $$;

-- 6) recompensa por vitória: p_game = 'quiz' (acerto) ou 'battle' (partida vencida)
--    gained = 0 quando não paga; reason explica: 'cooldown', 'limite', 'sem_partida', 'rapido'
drop function if exists public.pokehub_coins_win(uuid, text, text);
create function public.pokehub_coins_win(p_profile uuid, p_secret text, p_game text)
returns table (coins int, gained int, reason text, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
declare w public.pokehub_wallet; v_gain int := 0; v_why text := null;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_game not in ('quiz', 'battle') then raise exception 'jogo invalido' using errcode = '22023'; end if;
  w := public.pokehub_wallet_lock(p_profile);

  if p_game = 'quiz' then
    if w.last_quiz_at is not null and now() - w.last_quiz_at < interval '1.5 seconds' then v_why := 'cooldown';
    elsif w.quiz_today + 5 > 300 then v_why := 'limite';
    else v_gain := 5;
      update public.pokehub_wallet set quiz_today = quiz_today + 5, last_quiz_at = now() where profile_id = p_profile;
    end if;
  else
    if w.battle_started_at is null or now() - w.battle_started_at > interval '3 hours' then v_why := 'sem_partida';
    elsif now() - w.battle_started_at < interval '15 seconds' then v_why := 'rapido';
    elsif w.battle_today + 100 > 1000 then v_why := 'limite';
    else v_gain := 100;
      update public.pokehub_wallet set battle_today = battle_today + 100 where profile_id = p_profile;
    end if;
    -- cada partida paga uma vez só (mesmo se foi rápida demais)
    if v_why is distinct from 'sem_partida' then
      update public.pokehub_wallet set battle_started_at = null where profile_id = p_profile;
    end if;
  end if;

  update public.pokehub_wallet as x set coins = x.coins + v_gain, earned = x.earned + v_gain, updated_at = now()
  where x.profile_id = p_profile returning x.coins into w.coins;
  return query select w.coins, v_gain, v_why, now();
end $$;

-- 7) Market: compra bolas com moedas, respeitando o limite de 30 na bolsa
drop function if exists public.pokehub_market_buy(uuid, text, text, int);
create function public.pokehub_market_buy(p_profile uuid, p_secret text, p_ball text, p_qty int)
returns table (coins int, balls int, great int, ultra int, refill_at timestamptz, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  w public.pokehub_wallet; v_b int; v_g int; v_u int; v_r timestamptz; v_price int; v_cost int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  v_price := case p_ball when 'poke' then 20 when 'great' then 50 when 'ultra' then 100 else null end;
  if v_price is null then raise exception 'bola invalida' using errcode = '22023'; end if;
  if p_qty is null or p_qty < 1 or p_qty > 30 then raise exception 'quantidade invalida' using errcode = '22023'; end if;

  insert into public.pokehub_balls as b (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select b.balls, b.great, b.ultra, b.refill_at into v_b, v_g, v_u, v_r from public.pokehub_balls b where b.profile_id = p_profile for update;
  if v_b + v_g + v_u = 0 and v_r is not null and v_r <= now() then v_b := 30; v_g := 0; v_u := 0; v_r := null; end if;
  if v_b + v_g + v_u + p_qty > 30 then raise exception 'bolsa cheia' using errcode = 'P0001', hint = (30 - v_b - v_g - v_u)::text; end if;

  w := public.pokehub_wallet_lock(p_profile);
  v_cost := v_price * p_qty;
  if w.coins < v_cost then raise exception 'moedas insuficientes' using errcode = 'P0001', hint = w.coins::text; end if;

  if p_ball = 'poke' then v_b := v_b + p_qty; elsif p_ball = 'great' then v_g := v_g + p_qty; else v_u := v_u + p_qty; end if;
  update public.pokehub_balls b set balls = v_b, great = v_g, ultra = v_u, refill_at = null where b.profile_id = p_profile;
  update public.pokehub_wallet x set coins = x.coins - v_cost, spent = x.spent + v_cost, updated_at = now()
  where x.profile_id = p_profile returning x.coins into w.coins;
  return query select w.coins, v_b, v_g, v_u, null::timestamptz, now();
end $$;

revoke all on function public.pokehub_wallet_state(uuid, text) from public;
revoke all on function public.pokehub_battle_start(uuid, text) from public;
revoke all on function public.pokehub_coins_win(uuid, text, text) from public;
revoke all on function public.pokehub_market_buy(uuid, text, text, int) from public;
grant execute on function public.pokehub_wallet_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_battle_start(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_coins_win(uuid, text, text) to anon, authenticated;
grant execute on function public.pokehub_market_buy(uuid, text, text, int) to anon, authenticated;

notify pgrst, 'reload schema';
