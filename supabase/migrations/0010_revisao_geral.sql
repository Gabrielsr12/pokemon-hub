-- POKE HUB: ajustes da revisão geral (dezembro de 2026)
-- Rode no SQL Editor depois do 0009. Pode ser rodado de novo sem problema.
--
-- 1) Remove uma versão antiga de pokehub_safari_throw (só com 2 parâmetros), que volta a existir
--    se alguém rodar de novo o 0002 ou o 0003 depois do 0005. Ela não conhece Great/Ultra Ball
--    nem os itens da grama, e o site não usa mais.
-- 2) Batalha de cartas: o recorde aceito passa a ser no máximo 1.950 pontos, que é o máximo possível
--    de verdade (5 nocautes x 100 + 500 pela vitória + 5 x 150 Pokémon de pé + 200 pela vida cheia).
--    Antes o limite era 2.500, então dava para mandar um recorde impossível pelo navegador.
-- 3) Índice para o banco achar mais rápido se uma espécie já está no PC (usado a cada captura e soltura).

-- 1) versão antiga da Captura ----------------------------------------------------------------
drop function if exists public.pokehub_safari_throw(uuid, text);

-- 2) limite real da Batalha ------------------------------------------------------------------
create or replace function public.pokehub_submit_score(p_profile uuid, p_secret text, p_game text, p_score int, p_finished boolean default true)
returns int language plpgsql security definer set search_path = '' as $$
declare v_max int; v_best int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_game in ('dex', 'safari') then   -- contados pelo banco; versões antigas do site ainda mandam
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
revoke all on function public.pokehub_submit_score(uuid, text, text, int, boolean) from public;
grant execute on function public.pokehub_submit_score(uuid, text, text, int, boolean) to anon, authenticated;

-- 3) índice do PC ------------------------------------------------------------------------------
create index if not exists pokehub_catches_species_idx on public.pokehub_catches (profile_id, species);

notify pgrst, 'reload schema';
