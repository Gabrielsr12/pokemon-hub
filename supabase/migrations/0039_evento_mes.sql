-- v46 (2026-12-19): Evento do mês (ideia dos filmes Pokémon, com histórias próprias). Rode depois da 0038.
-- Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0039_evento_mes_desfazer.sql.
--
-- Cada mês (horário de Brasília) tem um tema com um Pokémon estrela (lendário ou mítico) e 2 ou 3 tipos em destaque.
-- Pontos do mês = Pokémon dos tipos em destaque que você conseguiu no mês (captura, Jardim, pesca, ovo, creche, fóssil),
-- +2 se for brilhante. Prêmios, uma vez por mês cada:
--   10 pontos -> 300 PokéMoedas;   25 -> 3 Ultra Balls;   45 -> 1 Diamante;   70 -> o Pokémon estrela no nível 30.
-- Os pontos guardam o maior valor já visto no mês (soltar um Pokémon não tira pontos).

create table if not exists public.pokehub_event (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  ym text not null,
  best int not null default 0,
  claimed int[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (profile_id, ym)
);
alter table public.pokehub_event enable row level security;
revoke all on public.pokehub_event from anon, authenticated;

-- mês atual em Brasília: 'AAAA-MM'
create or replace function public.pokehub_event_ym()
returns text language sql stable set search_path = '' as $$ select to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM') $$;

-- tema do mês (repete todo ano): n = mês 1..12
create or replace function public.pokehub_event_def(p_month int)
returns jsonb language sql immutable set search_path = '' as $$
  select case p_month
    when 1  then '{"key":"clone","title":"O Clone da Ilha Nova","star":150,"types":["psychic","fighting","poison"],"story":"Numa ilha cercada de tempestade, um Pokémon criado em laboratório desafia os maiores treinadores. Mostre que a força vem da amizade!"}'
    when 2  then '{"key":"bosque","title":"O Guardião do Tempo da Floresta","star":251,"types":["grass","bug","psychic"],"story":"Um pequeno Pokémon atravessa o tempo para proteger o bosque. Ajude a floresta a crescer encontrando Pokémon de Planta, Inseto e Psíquico."}'
    when 3  then '{"key":"canais","title":"Os Gêmeos da Cidade dos Canais","star":380,"types":["water","dragon","psychic"],"story":"Dois dragões invisíveis protegem uma cidade cortada por canais. Dizem que só aparecem para quem cuida bem da água."}'
    when 4  then '{"key":"estrela","title":"A Estrela dos Mil Anos","star":385,"types":["steel","psychic","fairy"],"story":"A cada mil anos um cometa passa e acorda um Pokémon que realiza desejos. Faça o seu pedido enquanto o cometa brilha!"}'
    when 5  then '{"key":"pesadelo","title":"O Pesadelo da Lua Nova","star":491,"types":["dark","ghost"],"story":"Na lua nova, a vila tem sonhos estranhos. Encontre Pokémon Sombrios e Fantasmas para descobrir quem anda pelos sonhos."}'
    when 6  then '{"key":"mar","title":"O Príncipe do Templo do Mar","star":490,"types":["water","ice"],"story":"Um pequeno Pokémon nasceu longe de casa e procura o templo escondido no fundo do mar. Leve-o de volta!"}'
    when 7  then '{"key":"flores","title":"O Campo de Flores Gracídea","star":492,"types":["grass","fairy","normal"],"story":"Um Pokémon que espalha flores por onde passa se perdeu na vila. Siga o perfume e encontre os Pokémon do campo."}'
    when 8  then '{"key":"vitoria","title":"A Chama da Vitória","star":494,"types":["fire","fighting"],"story":"Um Pokémon que traz a vitória dorme sob o castelo do festival. Quem mostrar coragem nas trilhas pode acordá-lo."}'
    when 9  then '{"key":"arcoiris","title":"A Torre do Arco-Íris","star":250,"types":["fire","flying","electric"],"story":"Depois da tempestade, um arco-íris surge sobre a torre antiga. Dizem que um Pokémon lendário voa por ali."}'
    when 10 then '{"key":"joia","title":"A Joia do Reino de Cristal","star":719,"types":["rock","fairy","steel"],"story":"O coração do reino de cristal está perdendo o brilho. Só uma princesa de joias pode criar um novo, se você ajudar."}'
    when 11 then '{"key":"vulcao","title":"O Vulcão de Vapor","star":721,"types":["fire","water","ground"],"story":"Um Pokémon que solta vapor protege a vila das máquinas. Encontre Pokémon de Fogo, Água e Terra para ganhar a confiança dele."}'
    else         '{"key":"mares","title":"A Canção do Guardião dos Mares","star":249,"types":["water","flying","psychic"],"story":"Três ilhas perderam o equilíbrio e o mar ficou agitado. O guardião das profundezas só aparece para quem escuta a canção do oceano."}'
  end::jsonb;
$$;
revoke all on function public.pokehub_event_def(int) from public;
grant execute on function public.pokehub_event_def(int) to anon, authenticated;

-- pontos ao vivo do mês (Pokémon que você conseguiu, sem trocas nem presentes)
create or replace function public.pokehub_event_live(p_profile uuid, p_ym text)
returns int language sql stable security definer set search_path = '' as $$
  with d as (select public.pokehub_event_def(substr(p_ym, 6, 2)::int) j,
                    (p_ym || '-01')::timestamp at time zone 'America/Sao_Paulo' t0)
  select coalesce(sum(case when c.shiny then 3 else 1 end), 0)::int
  from public.pokehub_catches c join public.pokehub_species s on s.id = c.species, d
  where c.profile_id = p_profile and c.traded_at is null
    and coalesce(c.origin, 'captura') not in ('presente', 'loja', 'evento')
    and coalesce(c.met_at, c.caught_at) >= d.t0 and coalesce(c.met_at, c.caught_at) < d.t0 + interval '1 month'
    and (s.t1 in (select jsonb_array_elements_text(d.j->'types')) or s.t2 in (select jsonb_array_elements_text(d.j->'types')));
$$;
revoke all on function public.pokehub_event_live(uuid, text) from public, anon, authenticated;

create or replace function public.pokehub_event_lock(p_profile uuid)
returns public.pokehub_event language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_event; v_ym text := public.pokehub_event_ym(); v_live int;
begin
  insert into public.pokehub_event (profile_id, ym) values (p_profile, v_ym) on conflict (profile_id, ym) do nothing;
  select * into r from public.pokehub_event x where x.profile_id = p_profile and x.ym = v_ym for update;
  v_live := least(999, public.pokehub_event_live(p_profile, v_ym));
  if v_live > r.best then
    update public.pokehub_event x set best = v_live, updated_at = now() where x.profile_id = p_profile and x.ym = v_ym returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.pokehub_event_lock(uuid) from public, anon, authenticated;

create or replace function public.pokehub_event_json(r public.pokehub_event)
returns jsonb language sql stable security definer set search_path = '' as $$
  select public.pokehub_event_def(substr(r.ym, 6, 2)::int) || jsonb_build_object(
    'ym', r.ym, 'points', r.best, 'claimed', to_jsonb(r.claimed),
    'tiers', '[{"n":1,"pts":10,"kind":"coins","qty":300},{"n":2,"pts":25,"kind":"ultra","qty":3},{"n":3,"pts":45,"kind":"diamonds","qty":1},{"n":4,"pts":70,"kind":"star","qty":1}]'::jsonb,
    'ends_at', ((r.ym || '-01')::timestamp + interval '1 month') at time zone 'America/Sao_Paulo',
    'town_points', (select coalesce(sum(e.best), 0) from public.pokehub_event e where e.ym = r.ym),
    'players', (select count(*) from public.pokehub_event e where e.ym = r.ym and e.best > 0),
    'server_now', now());
$$;
revoke all on function public.pokehub_event_json(public.pokehub_event) from public, anon, authenticated;

create or replace function public.pokehub_event_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_event_json(public.pokehub_event_lock(p_profile));
end $$;

-- pega o prêmio de um degrau (1..4) do mês atual
create or replace function public.pokehub_event_claim(p_profile uuid, p_secret text, p_tier int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_event; v_need int; v_g jsonb := null; v_sp int; v_sh boolean; v_id bigint; v_coins int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_tier is null or p_tier < 1 or p_tier > 4 then raise exception 'premio invalido' using errcode = '22023'; end if;
  r := public.pokehub_event_lock(p_profile);
  v_need := (array[10, 25, 45, 70])[p_tier];
  if r.best < v_need then raise exception 'pontos insuficientes' using errcode = 'P0001'; end if;
  if p_tier = any(r.claimed) then raise exception 'ja pegou' using errcode = 'P0001'; end if;
  if p_tier = 1 then v_g := public.pokehub_give(p_profile, 'coins', 300);
  elsif p_tier = 2 then v_g := public.pokehub_give(p_profile, 'ultra', 3);
  elsif p_tier = 3 then v_g := public.pokehub_give(p_profile, 'diamonds', 1);
  else
    v_sp := (public.pokehub_event_def(substr(r.ym, 6, 2)::int)->>'star')::int;
    v_sh := random() < 1.0 / 64;
    insert into public.pokehub_catches (profile_id, species, shiny, level, friendship, origin)
    values (p_profile, v_sp, v_sh, 30, 70, 'evento') returning id into v_id;
    v_g := jsonb_build_object('kind', 'star', 'species', v_sp, 'shiny', v_sh, 'catch_id', v_id, 'level', 30);
  end if;
  update public.pokehub_event x set claimed = x.claimed || p_tier, updated_at = now()
  where x.profile_id = p_profile and x.ym = r.ym returning * into r;
  select w.coins into v_coins from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_event_json(r) || jsonb_build_object('gift', v_g, 'tier', p_tier, 'coins', v_coins);
end $$;

revoke all on function public.pokehub_event_ym() from public;
grant execute on function public.pokehub_event_ym() to anon, authenticated;
revoke all on function public.pokehub_event_state(uuid, text) from public;
revoke all on function public.pokehub_event_claim(uuid, text, int) from public;
grant execute on function public.pokehub_event_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_event_claim(uuid, text, int) to anon, authenticated;

notify pgrst, 'reload schema';
