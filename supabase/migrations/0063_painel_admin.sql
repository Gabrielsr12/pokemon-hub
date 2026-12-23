-- v93 (2026-12-23): painel do administrador, página de manutenção e página de erro (pedido do Gabriel). Rode depois da 0062.
-- Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0063_painel_admin_desfazer.sql.
--   pokehub_admins = quem é administrador. Só entra gente por SQL no servidor; o site nunca escreve aqui:
--     insert into public.pokehub_admins (profile_id) select id from public.pokehub_profiles where nickname = '<apelido>';
--   pokehub_site = uma linha só, com o estado do jogo: 'aberto', 'manutencao' ou 'erro', o recado e a previsão de volta.
--   Com o jogo fechado, pokehub_check recusa todos que não são administradores ('site fechado'). Assim uma aba antiga
--   ou um robô também não mexe em nada durante a manutenção.

create table if not exists public.pokehub_admins (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.pokehub_site (
  id boolean primary key default true check (id),
  mode text not null default 'aberto' check (mode in ('aberto', 'manutencao', 'erro')),
  msg text not null default '' check (char_length(msg) <= 240),
  back_at timestamptz,
  since timestamptz not null default now(),
  updated_by uuid references public.pokehub_profiles(id) on delete set null
);
insert into public.pokehub_site (id) values (true) on conflict (id) do nothing;
alter table public.pokehub_admins enable row level security;
alter table public.pokehub_site enable row level security;
revoke all on public.pokehub_admins, public.pokehub_site from anon, authenticated;

-- a conferência de antes (perfil + segredo), sem olhar se o jogo está aberto
create or replace function public.pokehub_check_raw(p_profile uuid, p_secret text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pokehub_profiles
                 where id = p_profile and secret_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex'))
      or exists (select 1 from public.pokehub_sessions
                 where profile_id = p_profile and secret_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex'));
$$;
revoke all on function public.pokehub_check_raw(uuid, text) from public, anon, authenticated;

create or replace function public.pokehub_check(p_profile uuid, p_secret text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.pokehub_check_raw(p_profile, p_secret) then return false; end if;
  if exists (select 1 from public.pokehub_site where mode <> 'aberto')
     and not exists (select 1 from public.pokehub_admins where profile_id = p_profile) then
    raise exception 'site fechado' using errcode = 'P0001';
  end if;
  return true;
end $$;
revoke all on function public.pokehub_check(uuid, text) from public, anon, authenticated;

-- estado do jogo, para todos. Com perfil e segredo, diz também se é administrador.
create or replace function public.pokehub_site_status(p_profile uuid default null, p_secret text default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('mode', s.mode, 'msg', s.msg, 'back_at', s.back_at, 'since', s.since, 'now', now(),
    'admin', p_profile is not null and exists (select 1 from public.pokehub_admins a where a.profile_id = p_profile)
             and public.pokehub_check_raw(p_profile, p_secret))
  from public.pokehub_site s;
$$;
revoke all on function public.pokehub_site_status(uuid, text) from public;
grant execute on function public.pokehub_site_status(uuid, text) to anon, authenticated;

-- só o administrador: abrir o jogo, ligar a manutenção ou ligar a página de erro
create or replace function public.pokehub_admin_site(p_profile uuid, p_secret text, p_mode text, p_msg text default '', p_back_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check_raw(p_profile, p_secret)
     or not exists (select 1 from public.pokehub_admins where profile_id = p_profile) then
    raise exception 'nao e administrador' using errcode = '42501';
  end if;
  if p_mode is null or p_mode not in ('aberto', 'manutencao', 'erro') then raise exception 'estado invalido' using errcode = '22023'; end if;
  if p_mode <> 'aberto' and p_back_at is not null and (p_back_at <= now() or p_back_at > now() + interval '30 days') then
    raise exception 'previsao invalida' using errcode = '22023';
  end if;
  update public.pokehub_site s set
    since = case when s.mode = p_mode then s.since else now() end,
    mode = p_mode,
    msg = case when p_mode = 'aberto' then '' else left(btrim(coalesce(p_msg, '')), 240) end,
    back_at = case when p_mode = 'aberto' then null else p_back_at end,
    updated_by = p_profile
  where s.id;
  return public.pokehub_site_status(p_profile, p_secret);
end $$;
revoke all on function public.pokehub_admin_site(uuid, text, text, text, timestamptz) from public;
grant execute on function public.pokehub_admin_site(uuid, text, text, text, timestamptz) to anon, authenticated;

notify pgrst, 'reload schema';
