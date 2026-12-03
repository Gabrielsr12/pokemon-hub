-- POKE HUB: entrar na conta em qualquer navegador com o apelido e uma chave de segurança
-- Rode no SQL Editor depois do 0006. Pode ser rodado de novo sem problema.
--
-- Como funciona:
--   * Cada treinador pode criar uma chave (6 a 64 caracteres). O banco guarda só o hash
--     da chave (bcrypt, via pgcrypto), nunca a chave em si.
--   * Para entrar em outro navegador, o jogador digita apelido + chave. Se estiver certa,
--     o banco cria um segredo novo só para aquele navegador (como já acontece no primeiro
--     acesso). Todos os jogos continuam usando o mesmo par perfil + segredo de antes.
--   * Quem já jogava continua com tudo (Pokémon, moedas, recordes): só precisa criar a chave
--     no navegador em que já joga (botão Editar).
--   * Proteção contra chute: 5 chaves erradas seguidas travam o login daquele apelido por 15 min.
--   * Trocar a chave desconecta os outros navegadores que entraram com a chave antiga.

-- 1) colunas novas no perfil (ninguém lê pela API: o select público continua só id, nickname, avatar, created_at)
alter table public.pokehub_profiles add column if not exists key_hash text;
alter table public.pokehub_profiles add column if not exists key_fails int not null default 0;
alter table public.pokehub_profiles add column if not exists key_locked_until timestamptz;

-- 2) um segredo por navegador que entrou com a chave
create table if not exists public.pokehub_sessions (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  secret_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists pokehub_sessions_profile_idx on public.pokehub_sessions (profile_id, secret_hash);
alter table public.pokehub_sessions enable row level security;
revoke all on public.pokehub_sessions from anon, authenticated;

-- 3) a checagem usada por todas as funções passa a aceitar também os segredos desses navegadores
create or replace function public.pokehub_check(p_profile uuid, p_secret text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pokehub_profiles
                 where id = p_profile and secret_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex'))
      or exists (select 1 from public.pokehub_sessions
                 where profile_id = p_profile and secret_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex'));
$$;
revoke all on function public.pokehub_check(uuid, text) from public, anon, authenticated;

-- 4) este perfil já tem chave?
create or replace function public.pokehub_key_status(p_profile uuid, p_secret text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return (select key_hash is not null from public.pokehub_profiles where id = p_profile);
end $$;

-- 5) criar ou trocar a chave (precisa estar logado neste navegador)
create or replace function public.pokehub_set_key(p_profile uuid, p_secret text, p_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_me text := encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex');
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_key is null or char_length(p_key) < 6 or char_length(p_key) > 64 then
    raise exception 'chave invalida' using errcode = '22023';
  end if;
  update public.pokehub_profiles
     set key_hash = extensions.crypt(p_key, extensions.gen_salt('bf', 8)), key_fails = 0, key_locked_until = null
   where id = p_profile;
  -- desconecta os outros navegadores que entraram com a chave antiga (este continua)
  delete from public.pokehub_sessions where profile_id = p_profile and secret_hash <> v_me;
end $$;

-- 6) entrar com apelido + chave. Responde com status em vez de erro, para o contador de erros ficar salvo.
--    status: 'ok' | 'wrong' (apelido ou chave errados) | 'nokey' (perfil ainda sem chave) | 'locked' (espere wait_s segundos)
create or replace function public.pokehub_login(p_nickname text, p_key text)
returns table (status text, id uuid, secret text, nickname text, avatar int, wait_s int)
language plpgsql security definer set search_path = '' as $$
declare p public.pokehub_profiles; v_secret text;
begin
  select * into p from public.pokehub_profiles pr where lower(btrim(pr.nickname)) = lower(btrim(coalesce(p_nickname, ''))) for update;
  if not found then return query select 'wrong'::text, null::uuid, null::text, null::text, null::int, 0; return; end if;
  if p.key_locked_until is not null and p.key_locked_until > now() then
    return query select 'locked'::text, null::uuid, null::text, null::text, null::int, ceil(extract(epoch from p.key_locked_until - now()))::int; return;
  end if;
  if p.key_hash is null then return query select 'nokey'::text, null::uuid, null::text, null::text, null::int, 0; return; end if;
  if p.key_hash <> extensions.crypt(coalesce(p_key, ''), p.key_hash) then
    update public.pokehub_profiles pr
       set key_fails = case when p.key_fails + 1 >= 5 then 0 else p.key_fails + 1 end,
           key_locked_until = case when p.key_fails + 1 >= 5 then now() + interval '15 minutes' else null end
     where pr.id = p.id;
    if p.key_fails + 1 >= 5 then return query select 'locked'::text, null::uuid, null::text, null::text, null::int, 900; return; end if;
    return query select 'wrong'::text, null::uuid, null::text, null::text, null::int, 0; return;
  end if;
  v_secret := encode(extensions.gen_random_bytes(24), 'hex');
  update public.pokehub_profiles pr set key_fails = 0, key_locked_until = null where pr.id = p.id;
  insert into public.pokehub_sessions (profile_id, secret_hash) values (p.id, encode(extensions.digest(v_secret, 'sha256'), 'hex'));
  -- guarda no máximo os 20 navegadores mais recentes
  delete from public.pokehub_sessions s where s.profile_id = p.id and s.id not in
    (select s2.id from public.pokehub_sessions s2 where s2.profile_id = p.id order by s2.id desc limit 20);
  return query select 'ok'::text, p.id, v_secret, p.nickname, p.avatar, 0;
end $$;

-- 7) sair: apaga o segredo deste navegador (se ele entrou com a chave)
create or replace function public.pokehub_logout(p_profile uuid, p_secret text)
returns void language sql security definer set search_path = '' as $$
  delete from public.pokehub_sessions
   where profile_id = p_profile and secret_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex');
$$;

revoke all on function public.pokehub_key_status(uuid, text) from public;
revoke all on function public.pokehub_set_key(uuid, text, text) from public;
revoke all on function public.pokehub_login(text, text) from public;
revoke all on function public.pokehub_logout(uuid, text) from public;
grant execute on function public.pokehub_key_status(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_set_key(uuid, text, text) to anon, authenticated;
grant execute on function public.pokehub_login(text, text) to anon, authenticated;
grant execute on function public.pokehub_logout(uuid, text) to anon, authenticated;
