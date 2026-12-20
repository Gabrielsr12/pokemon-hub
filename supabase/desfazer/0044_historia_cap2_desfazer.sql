-- Desfaz a 0044 (v63, Modo História capítulo 2). Quem estava no capítulo 2 volta para o fim do capítulo 1 (4 de 4);
-- os prêmios já pagos ficam. As funções voltam a ser as da 0042.
update public.pokehub_story set chapter = 1, parts_done = 4, started_part = null, started_at = null where chapter > 1;
drop function if exists public.pokehub_story_start(uuid, text, int, int);
drop function if exists public.pokehub_story_done(uuid, text, int, int);
drop function if exists public.pokehub_story_open(uuid, int);
create or replace function public.pokehub_story_json(r public.pokehub_story)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('chapter', r.chapter, 'parts_done', r.parts_done, 'parts', 4, 'server_now', now());
$$;
revoke all on function public.pokehub_story_json(public.pokehub_story) from public, anon, authenticated;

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
