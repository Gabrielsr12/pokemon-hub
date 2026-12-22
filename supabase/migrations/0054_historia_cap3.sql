-- v78 (2026-12-21): Modo História, capítulo 3 ("A Imperatriz do Eclipse"). Rode depois da 0053. Pode rodar de novo sem problema.
-- Para desfazer: supabase/desfazer/0054_historia_cap3_desfazer.sql.
--
-- Mesma tabela e mesmas regras da 0044 (terminar o capítulo 2 libera o 3; partes 1, 2 e 4 com batalha de 20 s a 30 min;
-- cada prêmio pago uma vez). Prêmios do capítulo 3:
--   parte 1 (Ravi sob o eclipse):              300 PokéMoedas + 4 Ultra Balls
--   parte 2 (Comandante Nox no portão):        450 PokéMoedas + 1 Revive
--   parte 3 (cena com a Professora Celeste):   250 PokéMoedas
--   parte 4 (Imperatriz Astra):                1000 PokéMoedas + 2 Revives + 3 Diamantes

create or replace function public.pokehub_story_json(r public.pokehub_story)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('chapter', r.chapter, 'parts_done', r.parts_done, 'parts', 4, 'chapters', 3, 'server_now', now());
$$;

create or replace function public.pokehub_story_open(p_profile uuid, p_chapter int)
returns public.pokehub_story language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_story;
begin
  r := public.pokehub_story_lock(p_profile);
  if p_chapter = r.chapter + 1 and p_chapter <= 3 and r.parts_done >= 4 then
    update public.pokehub_story x set chapter = p_chapter, parts_done = 0, started_part = null, started_at = null, updated_at = now()
    where x.profile_id = p_profile returning * into r;
  end if;
  return r;
end $$;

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
  elsif v_ch = 2 then
    if p_part = 1 then v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 250), public.pokehub_give(p_profile, 'ultra', 3));
    elsif p_part = 2 then v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 350), public.pokehub_give(p_profile, 'revive', 1));
    elsif p_part = 3 then v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 200));
    else v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 700), public.pokehub_give(p_profile, 'revive', 1), public.pokehub_give(p_profile, 'diamonds', 2));
    end if;
  else
    if p_part = 1 then v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 300), public.pokehub_give(p_profile, 'ultra', 4));
    elsif p_part = 2 then v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 450), public.pokehub_give(p_profile, 'revive', 1));
    elsif p_part = 3 then v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 250));
    else v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', 1000), public.pokehub_give(p_profile, 'revive', 2), public.pokehub_give(p_profile, 'diamonds', 3));
    end if;
  end if;
  update public.pokehub_story x set parts_done = p_part, started_part = null, started_at = null, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  select w.coins into v_coins from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_story_json(r) || jsonb_build_object('reason', null, 'chapter_done', v_ch, 'part', p_part, 'got', v_got, 'coins', v_coins);
end $$;

revoke all on function public.pokehub_story_json(public.pokehub_story) from public, anon, authenticated;
revoke all on function public.pokehub_story_open(uuid, int) from public, anon, authenticated;
revoke all on function public.pokehub_story_done(uuid, text, int, int) from public;
grant execute on function public.pokehub_story_done(uuid, text, int, int) to anon, authenticated;

notify pgrst, 'reload schema';
