-- POKE HUB 0012: avatares de treinador no perfil.
-- O avatar continua sendo um número: 1 a 1025 = Pokémon (como antes); 2001 a 2099 = treinador
-- (2001 + posição na lista TRAINER_AVATARS do index.html). Pode rodar de novo sem problema.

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
  check (avatar between 1 and 1025 or avatar between 2001 and 2099);
