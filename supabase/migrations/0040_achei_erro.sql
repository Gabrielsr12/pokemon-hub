-- v50 (2026-12-20): "Achei um erro". O jogador conta o problema dentro do jogo e o relato fica guardado aqui. Rode depois da 0039.
-- Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0040_achei_erro_desfazer.sql.
-- Só o servidor lê a tabela (Claude confere os relatos e corrige nas próximas versões). Limite: 5 relatos por perfil por dia (Brasília).

create table if not exists public.pokehub_bug_reports (
  id bigserial primary key,
  profile_id uuid references public.pokehub_profiles(id) on delete set null,
  kind text not null check (kind in ('visual', 'nao_funciona', 'premio', 'texto', 'ideia', 'outro')),
  body text not null check (char_length(body) between 10 and 600),
  ctx jsonb not null default '{}'::jsonb,
  status text not null default 'novo' check (status in ('novo', 'visto', 'corrigido', 'ignorado')),
  created_at timestamptz not null default now()
);
create index if not exists pokehub_bug_reports_profile_idx on public.pokehub_bug_reports (profile_id, created_at desc);
alter table public.pokehub_bug_reports enable row level security;
revoke all on public.pokehub_bug_reports from anon, authenticated;
revoke all on sequence public.pokehub_bug_reports_id_seq from anon, authenticated;

create or replace function public.pokehub_bug_report(p_profile uuid, p_secret text, p_kind text, p_body text, p_ctx jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare n int; d0 timestamptz; b text := btrim(coalesce(p_body, '')); c jsonb := coalesce(p_ctx, '{}'::jsonb); rid bigint;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_kind is null or p_kind not in ('visual', 'nao_funciona', 'premio', 'texto', 'ideia', 'outro') then raise exception 'tipo invalido' using errcode = '22023'; end if;
  if char_length(b) < 10 then raise exception 'texto curto' using errcode = '22023'; end if;
  b := left(b, 600);
  if jsonb_typeof(c) <> 'object' or octet_length(c::text) > 4000 then c := '{}'::jsonb; end if;
  d0 := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  perform 1 from public.pokehub_profiles where id = p_profile for update;
  select count(*) into n from public.pokehub_bug_reports where profile_id = p_profile and created_at >= d0;
  if n >= 5 then raise exception 'limite do dia' using errcode = 'P0001'; end if;
  insert into public.pokehub_bug_reports (profile_id, kind, body, ctx) values (p_profile, p_kind, b, c) returning id into rid;
  return jsonb_build_object('id', rid, 'left', 4 - n);
end $$;
revoke all on function public.pokehub_bug_report(uuid, text, text, text, jsonb) from public;
grant execute on function public.pokehub_bug_report(uuid, text, text, text, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
