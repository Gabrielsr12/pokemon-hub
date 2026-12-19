-- Desfaz a 0031 (v35, Fotógrafo do Bosque). Apaga o Álbum de fotos e o estado do passeio; moedas ganhas ficam.
drop function if exists public.pokehub_photo_end(uuid, text, jsonb);
drop function if exists public.pokehub_photo_start(uuid, text);
drop function if exists public.pokehub_photo_state(uuid, text);
drop function if exists public.pokehub_photo_lock(uuid);
drop table if exists public.pokehub_photo_album;
drop table if exists public.pokehub_photo;
notify pgrst, 'reload schema';
