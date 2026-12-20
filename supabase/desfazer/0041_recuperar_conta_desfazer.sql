-- Desfaz a 0041 (v55, código de recuperação e cópia do perfil). Os códigos já gerados deixam de valer.
drop function if exists public.pokehub_profile_export(uuid, text);
drop function if exists public.pokehub_recover(text, text, text);
drop function if exists public.pokehub_recovery_new(uuid, text);
drop function if exists public.pokehub_recovery_status(uuid, text);
alter table public.pokehub_profiles drop column if exists recovery_at;
alter table public.pokehub_profiles drop column if exists recovery_hash;
notify pgrst, 'reload schema';
