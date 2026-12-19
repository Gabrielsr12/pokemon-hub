-- Desfaz a 0034 (v39, fotos de perfil). Quem estava com uma foto volta para o Pikachu (25).
update public.pokehub_profiles set avatar = 25 where avatar between 3001 and 3099;
alter table public.pokehub_profiles drop constraint if exists pokehub_profiles_avatar_check;
alter table public.pokehub_profiles
  add constraint pokehub_profiles_avatar_check
  check (avatar between 1 and 1025 or avatar between 2001 and 2099);
alter table public.pokehub_profiles alter column avatar set default 25;
do $$
declare d text;
begin
  select pg_get_functiondef('public.pokehub_create_profile(text, int)'::regprocedure) into d;
  if position('coalesce(p_avatar, 3001)' in d) > 0 then
    execute replace(d, 'coalesce(p_avatar, 3001)', 'coalesce(p_avatar, 25)');
  end if;
end $$;
notify pgrst, 'reload schema';
