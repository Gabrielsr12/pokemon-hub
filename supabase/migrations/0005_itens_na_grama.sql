-- POKE HUB: itens escondidos nas moitas (Poké Ball, Great Ball e Ultra Ball)
-- Rode no SQL Editor depois do 0004. Pode ser rodado de novo sem problema.
--
-- Regras (tudo sorteado aqui no banco, o navegador só mostra o resultado):
--   * Só aparece item se o treinador tiver menos de 30 bolas no total (Poké + Great + Ultra).
--     Com 30 bolas, a moita sempre traz um Pokémon.
--   * Com espaço, 24% das moitas trazem um item: Poké Ball 70%, Great Ball 22%, Ultra Ball 8%
--     (ou seja 16,8%, 5,28% e 1,92% de cada lançamento).
--   * Lançar uma bola numa moita com item pega o item 100% das vezes e a bola lançada volta
--     para a bolsa (não é gasta). O total nunca passa de 30.
--   * Great Ball multiplica a chance de captura por 1,5 e Ultra Ball por 2 (como nos jogos).
--   * A recarga de 12 horas começa quando o total chega a 0 e devolve 30 Poké Balls.

-- 1) Great e Ultra Balls guardadas à parte (balls continua sendo as Poké Balls comuns)
alter table public.pokehub_balls add column if not exists great int not null default 0;
alter table public.pokehub_balls add column if not exists ultra int not null default 0;
alter table public.pokehub_balls drop constraint if exists pokehub_balls_great_check;
alter table public.pokehub_balls add constraint pokehub_balls_great_check check (great >= 0);
alter table public.pokehub_balls drop constraint if exists pokehub_balls_ultra_check;
alter table public.pokehub_balls add constraint pokehub_balls_ultra_check check (ultra >= 0);
alter table public.pokehub_balls drop constraint if exists pokehub_balls_total_check;
alter table public.pokehub_balls add constraint pokehub_balls_total_check check (balls + great + ultra between 0 and 30);
alter table public.pokehub_balls add column if not exists items int not null default 0;   -- itens achados (só estatística)

-- as funções mudam o formato da resposta, então são recriadas
drop function if exists public.pokehub_safari_state(uuid, text);
drop function if exists public.pokehub_safari_throw(uuid, text);
drop function if exists public.pokehub_safari_throw(uuid, text, text);

-- 2) estado da bolsa (aplica a recarga quando o prazo passou)
create function public.pokehub_safari_state(p_profile uuid, p_secret text)
returns table (balls int, great int, ultra int, refill_at timestamptz, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_b int; v_g int; v_u int; v_r timestamptz;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select b.balls, b.great, b.ultra, b.refill_at into v_b, v_g, v_u, v_r from public.pokehub_balls b where b.profile_id = p_profile;
  if not found then return query select 30, 0, 0, null::timestamptz, now(); return; end if;
  if v_b + v_g + v_u = 0 and v_r is not null and v_r <= now() then
    update public.pokehub_balls b set balls = 30, great = 0, ultra = 0, refill_at = null where b.profile_id = p_profile;
    v_b := 30; v_g := 0; v_u := 0; v_r := null;
  end if;
  return query select v_b, v_g, v_u, v_r, now();
end $$;

-- 3) lançar uma bola numa moita: o banco sorteia se há item ou Pokémon, o brilho e a captura
--    p_ball: 'poke', 'great' ou 'ultra' (se acabou a escolhida, usa outra que o treinador tiver)
create function public.pokehub_safari_throw(p_profile uuid, p_secret text, p_ball text default 'poke')
returns table (species int, shiny boolean, caught boolean, shakes int, balls int, great int, ultra int,
               refill_at timestamptz, catch_id bigint, is_new boolean, item text, used text, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_b int; v_g int; v_u int; v_r timestamptz; v_pick double precision := random();
  v_ball text := coalesce(p_ball, 'poke'); v_item text := null; v_roll double precision;
  v_sp int; v_cr int; v_sh boolean; v_ok boolean; v_shk int; v_id bigint := null; v_new boolean := false; v_cnt int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if v_ball not in ('poke', 'great', 'ultra') then v_ball := 'poke'; end if;
  insert into public.pokehub_balls as b (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select b.balls, b.great, b.ultra, b.refill_at into v_b, v_g, v_u, v_r from public.pokehub_balls b where b.profile_id = p_profile for update;
  if v_b + v_g + v_u = 0 and v_r is not null and v_r <= now() then v_b := 30; v_g := 0; v_u := 0; v_r := null; end if;
  if v_b + v_g + v_u <= 0 then
    return query select null::int, false, false, 0, 0, 0, 0, v_r, null::bigint, false, null::text, null::text, now(); return;
  end if;

  -- se a bola escolhida acabou, usa a que tiver (Poké, depois Great, depois Ultra)
  if (v_ball = 'poke' and v_b = 0) or (v_ball = 'great' and v_g = 0) or (v_ball = 'ultra' and v_u = 0) then
    v_ball := case when v_b > 0 then 'poke' when v_g > 0 then 'great' else 'ultra' end;
  end if;

  -- item na moita: só com espaço na bolsa (menos de 30 no total)
  if v_b + v_g + v_u < 30 and random() < 0.24 then
    v_roll := random();
    v_item := case when v_roll < 0.70 then 'poke' when v_roll < 0.92 then 'great' else 'ultra' end;
    if v_item = 'poke' then v_b := v_b + 1; elsif v_item = 'great' then v_g := v_g + 1; else v_u := v_u + 1; end if;
    update public.pokehub_balls b set balls = v_b, great = v_g, ultra = v_u, refill_at = null,
      throws = b.throws + 1, items = b.items + 1 where b.profile_id = p_profile;
    return query select null::int, false, false, 0, v_b, v_g, v_u, null::timestamptz, null::bigint, false, v_item, null::text, now();
    return;
  end if;

  -- Pokémon comuns aparecem mais (peso = taxa de captura + 15)
  select s.id, s.capture_rate into v_sp, v_cr from (
    select x.id, x.capture_rate, sum(x.capture_rate + 15) over (order by x.id) as cum, sum(x.capture_rate + 15) over () as tot
    from public.pokehub_species x) s
  where s.cum >= v_pick * s.tot order by s.cum limit 1;

  v_sh := random() < 1.0 / 256;                                -- brilhante: 1 em 256
  -- Poké Ball: de 5,4% (lendários) a 33,75% (comuns); Great x1,5; Ultra x2
  v_ok := random() < 1.35 * (0.04 + 0.21 * v_cr / 255.0) * case v_ball when 'great' then 1.5 when 'ultra' then 2.0 else 1.0 end;
  v_shk := case when v_ok then 3 else floor(random() * 3)::int end;

  if v_ball = 'poke' then v_b := v_b - 1; elsif v_ball = 'great' then v_g := v_g - 1; else v_u := v_u - 1; end if;
  if v_b + v_g + v_u = 0 then v_r := now() + interval '12 hours'; end if;
  update public.pokehub_balls b set balls = v_b, great = v_g, ultra = v_u, refill_at = v_r, throws = b.throws + 1 where b.profile_id = p_profile;

  if v_ok then
    v_new := not exists (select 1 from public.pokehub_catches c where c.profile_id = p_profile and c.species = v_sp);
    insert into public.pokehub_catches (profile_id, species, shiny) values (p_profile, v_sp, v_sh) returning id into v_id;
  end if;

  select count(distinct c.species) into v_cnt from public.pokehub_catches c where c.profile_id = p_profile;
  insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at)
  values (p_profile, 'safari', v_cnt, 1, now())
  on conflict (profile_id, game) do update
    set best = greatest(sc.best, excluded.best), plays = sc.plays + 1,
        updated_at = case when excluded.best > sc.best then now() else sc.updated_at end;

  return query select v_sp, v_sh, v_ok, v_shk, v_b, v_g, v_u, v_r, v_id, v_new, null::text, v_ball, now();
end $$;

revoke all on function public.pokehub_safari_state(uuid, text) from public;
revoke all on function public.pokehub_safari_throw(uuid, text, text) from public;
grant execute on function public.pokehub_safari_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_safari_throw(uuid, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
