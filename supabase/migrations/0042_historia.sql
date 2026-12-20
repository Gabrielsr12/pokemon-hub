-- v59 (2026-12-20): Modo História, capítulo 1 ("A Pedra Aurora"). Rode depois da 0041. Pode rodar de novo sem problema.
-- Para desfazer: supabase/desfazer/0042_historia_desfazer.sql.
--
-- O servidor guarda só o capítulo e quantas partes dele o jogador já terminou, e paga o prêmio de cada parte uma vez:
--   parte 1 (batalha contra o rival Ravi):        200 PokéMoedas + 3 Great Balls
--   parte 2 (batalha contra a Equipe Eclipse):    300 PokéMoedas + 2 Ultra Balls
--   parte 3 (cena no Bosque):                      150 PokéMoedas
--   parte 4 (batalha contra o Comandante Nox):    500 PokéMoedas + 1 Revive + 1 Diamante
-- As partes vão em ordem. Nas partes com batalha, pokehub_story_start marca o início e pokehub_story_done exige
-- pelo menos 20 segundos (e no máximo 30 minutos) de batalha.

create table if not exists public.pokehub_story (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  chapter int not null default 1,
  parts_done int not null default 0,
  started_part int,
  started_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_story enable row level security;
revoke all on public.pokehub_story from anon, authenticated;

create or replace function public.pokehub_story_lock(p_profile uuid)
returns public.pokehub_story language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_story;
begin
  insert into public.pokehub_story (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into r from public.pokehub_story x where x.profile_id = p_profile for update;
  return r;
end $$;
revoke all on function public.pokehub_story_lock(uuid) from public, anon, authenticated;

create or replace function public.pokehub_story_json(r public.pokehub_story)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('chapter', r.chapter, 'parts_done', r.parts_done, 'parts', 4, 'server_now', now());
$$;
revoke all on function public.pokehub_story_json(public.pokehub_story) from public, anon, authenticated;

create or replace function public.pokehub_story_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_story_json(public.pokehub_story_lock(p_profile));
end $$;

-- começa a batalha da parte p_part (só a próxima parte; só partes 1, 2 e 4 têm batalha)
create or replace function public.pokehub_story_start(p_profile uuid, p_secret text, p_part int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_story;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_story_lock(p_profile);
  if p_part is null or p_part <> r.parts_done + 1 or p_part not in (1, 2, 4) then raise exception 'parte fora de ordem' using errcode = 'P0001'; end if;
  update public.pokehub_story x set started_part = p_part, started_at = now(), updated_at = now() where x.profile_id = p_profile returning * into r;
  return public.pokehub_story_json(r);
end $$;

-- termina a parte p_part e paga o prêmio. reason: null (pagou), 'fora_de_ordem', 'sem_batalha', 'rapido' (< 20 s)
create or replace function public.pokehub_story_done(p_profile uuid, p_secret text, p_part int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_story; v_got jsonb := '[]'::jsonb; v_coins int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_story_lock(p_profile);
  if p_part is null or p_part <> r.parts_done + 1 or p_part > 4 then
    return public.pokehub_story_json(r) || jsonb_build_object('reason', 'fora_de_ordem');
  end if;
  if p_part in (1, 2, 4) then
    if r.started_part is distinct from p_part or r.started_at is null or now() - r.started_at > interval '30 minutes' then
      return public.pokehub_story_json(r) || jsonb_build_object('reason', 'sem_batalha');
    end if;
    if now() - r.started_at < interval '20 seconds' then
      update public.pokehub_story x set started_part = null, started_at = null where x.profile_id = p_profile returning * into r;
      return public.pokehub_story_json(r) || jsonb_build_object('reason', 'rapido');
    end if;
  end if;
  if p_part = 1 then
    v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 200), public.pokehub_give(p_profile, 'great', 3));
  elsif p_part = 2 then
    v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 300), public.pokehub_give(p_profile, 'ultra', 2));
  elsif p_part = 3 then
    v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 150));
  else
    v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 500), public.pokehub_give(p_profile, 'revive', 1), public.pokehub_give(p_profile, 'diamonds', 1));
  end if;
  update public.pokehub_story x set parts_done = p_part, started_part = null, started_at = null, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  select w.coins into v_coins from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_story_json(r) || jsonb_build_object('reason', null, 'part', p_part, 'got', v_got, 'coins', v_coins);
end $$;

revoke all on function public.pokehub_story_state(uuid, text) from public;
revoke all on function public.pokehub_story_start(uuid, text, int) from public;
revoke all on function public.pokehub_story_done(uuid, text, int) from public;
grant execute on function public.pokehub_story_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_story_start(uuid, text, int) to anon, authenticated;
grant execute on function public.pokehub_story_done(uuid, text, int) to anon, authenticated;

notify pgrst, 'reload schema';
