-- POKE HUB 0034 (v39): fotos de perfil do jogador.
-- O avatar continua sendo um número: 1 a 1025 = Pokémon; 2001 a 2099 = treinador do Showdown;
-- 3001 a 3099 = foto de perfil (3001 = avatar_01, 3002 = avatar_02... lista PHOTO_AVATARS em js/core.js).
-- avatar_01 (garoto de boné azul) vira o padrão de quem cria perfil sem escolher. Quem já tem avatar continua com ele.
-- Pode rodar de novo sem problema. Desfazer: supabase/desfazer/0034_fotos_perfil_desfazer.sql

do $$
declare c record;
begin
  for c in
    select con.conname from pg_constraint con
    join pg_attribute att on att.attrelid = con.conrelid and att.attnum = any (con.conkey)
    where con.conrelid = 'public.pokehub_profiles'::regclass and con.contype = 'c' and att.attname = 'avatar'
  loop
    execute format('alter table public.pokehub_profiles drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.pokehub_profiles
  add constraint pokehub_profiles_avatar_check
  check (avatar between 1 and 1025 or avatar between 2001 and 2099 or avatar between 3001 and 3099);

alter table public.pokehub_profiles alter column avatar set default 3001;

-- criar perfil sem avatar (p_avatar nulo) também cai na foto padrão
do $$
declare d text;
begin
  select pg_get_functiondef('public.pokehub_create_profile(text, int)'::regprocedure) into d;
  if position('coalesce(p_avatar, 25)' in d) > 0 then
    execute replace(d, 'coalesce(p_avatar, 25)', 'coalesce(p_avatar, 3001)');
  end if;
end $$;

notify pgrst, 'reload schema';
