-- v63 (2026-12-20): Modo História, capítulo 2 ("A Torre Antiga"). Rode depois da 0043. Pode rodar de novo sem problema.
-- Para desfazer: supabase/desfazer/0044_historia_cap2_desfazer.sql.
--
-- Usa a mesma tabela pokehub_story da 0042 (capítulo atual + partes feitas nele). Quem terminou as 4 partes do capítulo 1
-- passa para o capítulo 2 ao começar a parte 1 dele. As funções ganham o parâmetro p_chapter (padrão 1, então o site
-- antigo continua funcionando). Prêmios do capítulo 2, pagos uma vez:
--   parte 1 (revanche contra o rival Ravi):        250 PokéMoedas + 3 Ultra Balls
--   parte 2 (Vera e Dante na entrada da torre):     350 PokéMoedas + 1 Revive
--   parte 3 (cena dentro da torre):                 200 PokéMoedas
--   parte 4 (Dr. Vulto no alto da torre):           700 PokéMoedas + 1 Revive + 2 Diamantes
-- Como no capítulo 1, as partes com batalha (1, 2 e 4) exigem pokehub_story_start antes e de 20 s a 30 min de batalha.

create or replace function public.pokehub_story_json(r public.pokehub_story)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('chapter', r.chapter, 'parts_done', r.parts_done, 'parts', 4, 'chapters', 2, 'server_now', now());
$$;
revoke all on function public.pokehub_story_json(public.pokehub_story) from public, anon, authenticated;

-- se o jogador terminou o capítulo anterior e pediu o seguinte, abre o capítulo seguinte (do zero)
create or replace function public.pokehub_story_open(p_profile uuid, p_chapter int)
returns public.pokehub_story language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_story;
begin
  r := public.pokehub_story_lock(p_profile);
  if p_chapter = r.chapter + 1 and p_chapter <= 2 and r.parts_done >= 4 then
    update public.pokehub_story x set chapter = p_chapter, parts_done = 0, started_part = null, started_at = null, updated_at = now()
    where x.profile_id = p_profile returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.pokehub_story_open(uuid, int) from public, anon, authenticated;

drop function if exists public.pokehub_story_start(uuid, text, int);
drop function if exists public.pokehub_story_done(uuid, text, int);

create or replace function public.pokehub_story_start(p_profile uuid, p_secret text, p_part int, p_chapter int default 1)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_story;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_story_open(p_profile, coalesce(p_chapter, 1));
  if coalesce(p_chapter, 1) <> r.chapter or p_part is null or p_part <> r.parts_done + 1 or p_part not in (1, 2, 4) then
    raise exception 'parte fora de ordem' using errcode = 'P0001';
  end if;
  update public.pokehub_story x set started_part = p_part, started_at = now(), updated_at = now() where x.profile_id = p_profile returning * into r;
  return public.pokehub_story_json(r);
end $$;

-- termina a parte p_part do capítulo p_chapter e paga o prêmio. reason: null (pagou), 'fora_de_ordem', 'sem_batalha', 'rapido' (< 20 s)
create or replace function public.pokehub_story_done(p_profile uuid, p_secret text, p_part int, p_chapter int default 1)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_story; v_ch int := coalesce(p_chapter, 1); v_got jsonb := '[]'::jsonb; v_coins int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_story_open(p_profile, v_ch);
  if v_ch <> r.chapter or p_part is null or p_part <> r.parts_done + 1 or p_part > 4 then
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
  if v_ch = 1 then
    if p_part = 1 then v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 200), public.pokehub_give(p_profile, 'great', 3));
    elsif p_part = 2 then v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 300), public.pokehub_give(p_profile, 'ultra', 2));
    elsif p_part = 3 then v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 150));
    else v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 500), public.pokehub_give(p_profile, 'revive', 1), public.pokehub_give(p_profile, 'diamonds', 1));
    end if;
  else
    if p_part = 1 then v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 250), public.pokehub_give(p_profile, 'ultra', 3));
    elsif p_part = 2 then v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 350), public.pokehub_give(p_profile, 'revive', 1));
    elsif p_part = 3 then v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 200));
    else v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 700), public.pokehub_give(p_profile, 'revive', 1), public.pokehub_give(p_profile, 'diamonds', 2));
    end if;
  end if;
  update public.pokehub_story x set parts_done = p_part, started_part = null, started_at = null, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  select w.coins into v_coins from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_story_json(r) || jsonb_build_object('reason', null, 'chapter_done', v_ch, 'part', p_part, 'got', v_got, 'coins', v_coins);
end $$;

revoke all on function public.pokehub_story_start(uuid, text, int, int) from public;
revoke all on function public.pokehub_story_done(uuid, text, int, int) from public;
grant execute on function public.pokehub_story_start(uuid, text, int, int) to anon, authenticated;
grant execute on function public.pokehub_story_done(uuid, text, int, int) to anon, authenticated;

notify pgrst, 'reload schema';
