-- v55 (2026-12-20): código de recuperação da conta e cópia do perfil. Rode depois da 0040.
-- Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0041_recuperar_conta_desfazer.sql.
--
-- Como funciona:
--   * No perfil (Editar), o jogador gera um código de recuperação de 16 letras (ex.: K7QM-2XPA-9RTB-HC4N).
--     O banco guarda só o hash (bcrypt), nunca o código. Gerar um novo cancela o anterior.
--   * Esqueceu a chave? Em "Entrar na conta" ele usa apelido + código + uma chave nova. O código vale uma vez:
--     depois de usado, some, e todos os outros navegadores (inclusive o primeiro) saem da conta.
--   * Chute errado conta no mesmo limite do login (5 erros = 15 min de espera).
--   * pokehub_profile_export devolve um resumo da conta (Pokémon, moedas, insígnias) para o jogador baixar.

alter table public.pokehub_profiles add column if not exists recovery_hash text;
alter table public.pokehub_profiles add column if not exists recovery_at timestamptz;

-- o perfil já tem código? (e quando foi criado)
create or replace function public.pokehub_recovery_status(p_profile uuid, p_secret text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare p public.pokehub_profiles;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into p from public.pokehub_profiles where id = p_profile;
  return jsonb_build_object('has', p.recovery_hash is not null, 'at', p.recovery_at, 'key', p.key_hash is not null);
end $$;

-- gera um código novo (mostra uma vez só)
create or replace function public.pokehub_recovery_new(p_profile uuid, p_secret text)
returns text language plpgsql security definer set search_path = '' as $$
declare abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea := extensions.gen_random_bytes(16); raw text := ''; i int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  for i in 0..15 loop raw := raw || substr(abc, (get_byte(b, i) % 31) + 1, 1); end loop;
  update public.pokehub_profiles set recovery_hash = extensions.crypt(raw, extensions.gen_salt('bf', 8)), recovery_at = now() where id = p_profile;
  return substr(raw, 1, 4) || '-' || substr(raw, 5, 4) || '-' || substr(raw, 9, 4) || '-' || substr(raw, 13, 4);
end $$;

-- entrar com apelido + código e criar uma chave nova. Mesmo formato de resposta do pokehub_login.
--   status: 'ok' | 'wrong' (apelido ou código errados, ou conta sem código) | 'badkey' (chave nova inválida) | 'locked'
create or replace function public.pokehub_recover(p_nickname text, p_code text, p_new_key text)
returns table (status text, id uuid, secret text, nickname text, avatar int, wait_s int)
language plpgsql security definer set search_path = '' as $$
declare p public.pokehub_profiles; v_secret text; v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if p_new_key is null or char_length(p_new_key) < 6 or char_length(p_new_key) > 64 then
    return query select 'badkey'::text, null::uuid, null::text, null::text, null::int, 0; return;
  end if;
  select * into p from public.pokehub_profiles pr where lower(btrim(pr.nickname)) = lower(btrim(coalesce(p_nickname, ''))) for update;
  if not found then return query select 'wrong'::text, null::uuid, null::text, null::text, null::int, 0; return; end if;
  if p.key_locked_until is not null and p.key_locked_until > now() then
    return query select 'locked'::text, null::uuid, null::text, null::text, null::int, ceil(extract(epoch from p.key_locked_until - now()))::int; return;
  end if;
  if p.recovery_hash is null or char_length(v_code) <> 16 or p.recovery_hash <> extensions.crypt(v_code, p.recovery_hash) then
    update public.pokehub_profiles pr
       set key_fails = case when p.key_fails + 1 >= 5 then 0 else p.key_fails + 1 end,
           key_locked_until = case when p.key_fails + 1 >= 5 then now() + interval '15 minutes' else null end
     where pr.id = p.id;
    if p.key_fails + 1 >= 5 then return query select 'locked'::text, null::uuid, null::text, null::text, null::int, 900; return; end if;
    return query select 'wrong'::text, null::uuid, null::text, null::text, null::int, 0; return;
  end if;
  v_secret := encode(extensions.gen_random_bytes(24), 'hex');
  update public.pokehub_profiles pr
     set key_hash = extensions.crypt(p_new_key, extensions.gen_salt('bf', 8)), key_fails = 0, key_locked_until = null,
         recovery_hash = null, recovery_at = null,
         secret_hash = encode(extensions.digest(encode(extensions.gen_random_bytes(24), 'hex'), 'sha256'), 'hex')
   where pr.id = p.id;
  -- quem estava em outros navegadores sai; este entra com um segredo novo
  delete from public.pokehub_sessions s where s.profile_id = p.id;
  insert into public.pokehub_sessions (profile_id, secret_hash) values (p.id, encode(extensions.digest(v_secret, 'sha256'), 'hex'));
  return query select 'ok'::text, p.id, v_secret, p.nickname, p.avatar, 0;
end $$;

-- resumo da conta para o jogador guardar (sem segredos)
create or replace function public.pokehub_profile_export(p_profile uuid, p_secret text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select jsonb_build_object(
    'jogo', 'POKE HUB', 'gerado_em', now(),
    'apelido', p.nickname, 'avatar', p.avatar, 'conta_criada_em', p.created_at, 'titulo', p.title,
    'pokemoedas', coalesce(w.coins, 0), 'diamantes', coalesce(w.diamonds, 0),
    'insignias', (select coalesce(jsonb_agg(b.gym order by b.gym), '[]'::jsonb) from public.pokehub_badges b where b.profile_id = p.id),
    'pokedex_capturados', (select count(*) from public.pokehub_dex_caught d where d.profile_id = p.id),
    'pokemon', (select coalesce(jsonb_agg(jsonb_build_object(
        'especie', c.species, 'apelido', c.nickname, 'nivel', c.level,
        'brilhante', c.shiny, 'origem', c.origin, 'desde', coalesce(c.met_at, c.caught_at)) order by c.caught_at), '[]'::jsonb)
      from public.pokehub_catches c where c.profile_id = p.id)
  ) into r
  from public.pokehub_profiles p left join public.pokehub_wallet w on w.profile_id = p.id
  where p.id = p_profile;
  return r;
end $$;

revoke all on function public.pokehub_recovery_status(uuid, text) from public;
revoke all on function public.pokehub_recovery_new(uuid, text) from public;
revoke all on function public.pokehub_recover(text, text, text) from public;
revoke all on function public.pokehub_profile_export(uuid, text) from public;
grant execute on function public.pokehub_recovery_status(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_recovery_new(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_recover(text, text, text) to anon, authenticated;
grant execute on function public.pokehub_profile_export(uuid, text) to anon, authenticated;

notify pgrst, 'reload schema';
