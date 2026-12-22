-- v86: replays dos duelos entre amigos (js/duelos.js).
--   * O histórico e o placar contra cada amigo saem de pokehub_duel_log, que já existe: nada muda nos duelos antigos.
--   * Aqui entra só a gravação da luta: uma lista de acontecimentos (quem entrou, golpe usado, PS, frases), sem imagens.
--     Quem atacou envia depois do fim do duelo; os dois lados e os amigos podem assistir (leitura pública, como o histórico).
--   * Só vale para um duelo do próprio treinador, terminado há menos de 15 minutos, uma vez por duelo, até 120 KB.
--   * Ficam guardados os 40 replays mais novos de cada treinador que atacou; os mais antigos saem sozinhos.
create table if not exists public.pokehub_duel_replays (
  duel_id bigint primary key references public.pokehub_duels(id) on delete cascade,
  challenger uuid not null references public.pokehub_profiles(id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists pokehub_duel_replays_challenger_idx on public.pokehub_duel_replays (challenger, duel_id desc);
alter table public.pokehub_duel_replays enable row level security;
drop policy if exists "replays visiveis" on public.pokehub_duel_replays;
create policy "replays visiveis" on public.pokehub_duel_replays for select to anon, authenticated using (true);
revoke all on public.pokehub_duel_replays from anon, authenticated;
grant select on public.pokehub_duel_replays to anon, authenticated;

create or replace function public.pokehub_duel_replay_save(p_profile uuid, p_secret text, p_duel bigint, p_data jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or jsonb_typeof(p_data->'ev') is distinct from 'array'
     or jsonb_typeof(p_data->'a') is distinct from 'array' or jsonb_typeof(p_data->'b') is distinct from 'array'
     or octet_length(p_data::text) > 120000 then
    raise exception 'replay invalido' using errcode = '22023';
  end if;
  if jsonb_array_length(p_data->'ev') not between 1 and 6000 or jsonb_array_length(p_data->'a') > 5 or jsonb_array_length(p_data->'b') > 5 then
    raise exception 'replay invalido' using errcode = '22023';
  end if;
  if not exists (select 1 from public.pokehub_duels d where d.id = p_duel and d.challenger = p_profile
                 and d.result in ('vitoria', 'derrota') and d.ended_at > now() - interval '15 minutes') then
    return false;
  end if;
  insert into public.pokehub_duel_replays (duel_id, challenger, data) values (p_duel, p_profile, p_data) on conflict (duel_id) do nothing;
  get diagnostics v_n = row_count;
  delete from public.pokehub_duel_replays r where r.challenger = p_profile and r.duel_id in (
    select x.duel_id from public.pokehub_duel_replays x where x.challenger = p_profile order by x.duel_id desc offset 40);
  return v_n > 0;
end $$;
revoke all on function public.pokehub_duel_replay_save(uuid, text, bigint, jsonb) from public;
grant execute on function public.pokehub_duel_replay_save(uuid, text, bigint, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
