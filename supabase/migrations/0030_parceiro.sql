-- v34 (2026-12-19): Parceiro que te segue no mapa. Rode depois da 0029. Pode rodar de novo sem problema.
-- Para desfazer: supabase/desfazer/0030_parceiro_desfazer.sql (apaga só o que esta migração criou).
--
-- Você escolhe um Pokémon do PC para passear. Ele anda atrás de você no mapa e, de tempos em tempos, acha algo no chão:
--   * no máximo 6 achados por dia (meia-noite de Brasília) e 1 a cada 60 segundos;
--   * prêmio sorteado no servidor: PokéMoedas (10 a 30), Oran/Sitrus Berry, Poké Bolas, Great Ball ou doce;
--   * cada achado dá +3 de amizade ao parceiro (até 255). Bolsa cheia vira PokéMoedas (regra do pokehub_give).

create table if not exists public.pokehub_partner (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  catch_id bigint references public.pokehub_catches(id) on delete set null,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  finds_today int not null default 0,
  finds int not null default 0,
  last_find timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_partner enable row level security;
revoke all on public.pokehub_partner from anon, authenticated;

create or replace function public.pokehub_partner_lock(p_profile uuid)
returns public.pokehub_partner language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_partner; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_partner (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into r from public.pokehub_partner x where x.profile_id = p_profile for update;
  if r.day <> v_day then
    update public.pokehub_partner x set day = v_day, finds_today = 0 where x.profile_id = p_profile returning * into r;
  end if;
  -- parceiro trocado ou dado em troca: deixa de ser parceiro
  if r.catch_id is not null and not exists (select 1 from public.pokehub_catches c where c.id = r.catch_id and c.profile_id = p_profile) then
    update public.pokehub_partner x set catch_id = null where x.profile_id = p_profile returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.pokehub_partner_lock(uuid) from public, anon, authenticated;

create or replace function public.pokehub_partner_json(r public.pokehub_partner)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('catch_id', r.catch_id, 'finds_today', r.finds_today, 'limit', 6, 'finds', r.finds,
    'species', c.species, 'shiny', c.shiny, 'friendship', c.friendship, 'nickname', c.nickname,
    'wait', greatest(0, 60 - coalesce(extract(epoch from now() - r.last_find), 999))::int, 'server_now', now())
  from (select 1) one left join public.pokehub_catches c on c.id = r.catch_id;
$$;
revoke all on function public.pokehub_partner_json(public.pokehub_partner) from public, anon, authenticated;

create or replace function public.pokehub_partner_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_partner_json(public.pokehub_partner_lock(p_profile));
end $$;

-- p_catch null = guardar o parceiro no PC
create or replace function public.pokehub_partner_set(p_profile uuid, p_secret text, p_catch bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_partner;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_catch is not null and not exists (select 1 from public.pokehub_catches c where c.id = p_catch and c.profile_id = p_profile) then
    raise exception 'pokemon nao encontrado' using errcode = 'P0002';
  end if;
  perform public.pokehub_partner_lock(p_profile);
  update public.pokehub_partner x set catch_id = p_catch, updated_at = now() where x.profile_id = p_profile returning * into r;
  return public.pokehub_partner_json(r);
end $$;

-- o parceiro achou algo. reason: null (achou), 'sem_parceiro', 'limite', 'cedo'
create or replace function public.pokehub_partner_find(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_partner; v_pick double precision := random(); v_kind text; v_qty int; v_got jsonb := null; v_why text := null; v_coins int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_partner_lock(p_profile);
  if r.catch_id is null then v_why := 'sem_parceiro';
  elsif r.finds_today >= 6 then v_why := 'limite';
  elsif r.last_find is not null and now() - r.last_find < interval '60 seconds' then v_why := 'cedo';
  else
    if v_pick < .45 then v_kind := 'coins'; v_qty := 10 + floor(random() * 21)::int;
    elsif v_pick < .62 then v_kind := 'oran'; v_qty := 1;
    elsif v_pick < .72 then v_kind := 'sitrus'; v_qty := 1;
    elsif v_pick < .86 then v_kind := 'poke'; v_qty := 2;
    elsif v_pick < .94 then v_kind := 'great'; v_qty := 1;
    else v_kind := 'candy'; v_qty := 1; end if;
    perform public.pokehub_wallet_lock(p_profile);
    v_got := public.pokehub_give(p_profile, v_kind, v_qty, false);
    update public.pokehub_catches c set friendship = least(255, c.friendship + 3) where c.id = r.catch_id;
    update public.pokehub_partner x set finds_today = x.finds_today + 1, finds = x.finds + 1, last_find = now(), updated_at = now()
    where x.profile_id = p_profile returning * into r;
  end if;
  select w.coins into v_coins from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_partner_json(r) || jsonb_build_object('reason', v_why, 'kind', v_kind, 'qty', v_qty, 'got', v_got, 'coins', v_coins);
end $$;

revoke all on function public.pokehub_partner_state(uuid, text) from public;
revoke all on function public.pokehub_partner_set(uuid, text, bigint) from public;
revoke all on function public.pokehub_partner_find(uuid, text) from public;
grant execute on function public.pokehub_partner_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_partner_set(uuid, text, bigint) to anon, authenticated;
grant execute on function public.pokehub_partner_find(uuid, text) to anon, authenticated;

notify pgrst, 'reload schema';
