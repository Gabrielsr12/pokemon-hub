-- POKE HUB v27: Loja completa com dinheiro de verdade (Pix), skins a partir de R$ 30, cosméticos e nome personalizado (dezembro de 2026)
-- Rode no SQL Editor do Supabase depois da 0025. Pode ser rodado de novo sem problema.
--
--   1) A PokéLuxo virou a LOJA: tudo é pago no Pix pelo Mercado Pago (mesmo caminho do Passe Premium, api/pix.js).
--      Catálogo na tabela pokehub_shop_item (dá para mudar preço, nome ou desligar um item no Table Editor do Supabase).
--   2) Skins de Pokémon (R$ 30 ou mais): comprar libera a skin para sempre e já entrega um Pokémon novo vestindo ela.
--      No Guarda-roupa dá para vestir a skin em outro Pokémon da mesma espécie (uma skin veste um Pokémon por vez) ou tirar.
--      Skins novas: Vivillon (8 padrões), Sawsbuck (3 estações) e Floette (3 cores). A troca por PokéMoedas acabou.
--   3) Cosméticos: molduras do avatar, cores do nome, faixas (ribbons) e cartões de treinador. Ficam no perfil e no ranking.
--   4) Nome personalizado: trocar o apelido gasta 1 "troca de nome" (todo mundo ganha 1 grátis; mais trocas na Loja).
--   5) PokéMoedas em pacotes, compradas no Pix.
--   6) Passe Premium com mais benefícios: +25% de XP no passe, +200 PokéMoedas em todo login diário,
--      moldura e cor de nome exclusivas do passe, a faixa Premier e 1 troca de nome.

-- =================================================================================== SKINS NOVAS
create or replace function public.pokehub_luxo_item(p_form text)
returns table (species int, price int)
language sql immutable set search_path = '' as $$
  select x.species, x.price from (values
    ('rock-star', 25, 6000), ('belle', 25, 6000), ('pop-star', 25, 6000), ('phd', 25, 6000), ('libre', 25, 6000), ('cosplay', 25, 6000),
    ('original-cap', 25, 10000), ('hoenn-cap', 25, 10000), ('sinnoh-cap', 25, 10000), ('unova-cap', 25, 10000),
    ('kalos-cap', 25, 10000), ('alola-cap', 25, 10000), ('partner-cap', 25, 10000), ('world-cap', 25, 15000),
    ('heart', 676, 4000), ('star', 676, 4000), ('diamond', 676, 4000), ('debutante', 676, 4000), ('matron', 676, 4000),
    ('dandy', 676, 4000), ('la-reine', 676, 4000), ('kabuki', 676, 4000), ('pharaoh', 676, 4000),
    ('fancy', 666, 0), ('poke-ball', 666, 0), ('polar', 666, 0), ('monsoon', 666, 0), ('ocean', 666, 0), ('garden', 666, 0), ('sun', 666, 0), ('elegant', 666, 0),
    ('summer', 586, 0), ('autumn', 586, 0), ('winter', 586, 0),
    ('blue', 670, 0), ('white', 670, 0), ('orange', 670, 0)
  ) as x(form, species, price) where x.form = p_form
$$;

alter table public.pokehub_catches drop constraint if exists pokehub_catches_form_check;
alter table public.pokehub_catches add constraint pokehub_catches_form_check
  check (form is null or form in ('rock-star','belle','pop-star','phd','libre','cosplay','original-cap','hoenn-cap','sinnoh-cap',
    'unova-cap','kalos-cap','alola-cap','partner-cap','world-cap','heart','star','diamond','debutante','matron','dandy','la-reine','kabuki','pharaoh',
    'fancy','poke-ball','polar','monsoon','ocean','garden','sun','elegant','summer','autumn','winter','blue','white','orange'));

-- skins agora só no Pix: a troca por PokéMoedas da PokéLuxo deixa de funcionar
revoke execute on function public.pokehub_luxo_trade(uuid, text, bigint, text) from anon, authenticated;

-- =================================================================================== CATÁLOGO
create table if not exists public.pokehub_shop_item (
  code text primary key,                 -- 'skin:polar', 'frame:ouro', 'color:fogo', 'ribbon:champion', 'card:space', 'coins_m', 'rename', 'pass_premium'
  cat text not null check (cat in ('skin', 'frame', 'color', 'ribbon', 'card', 'coins', 'rename', 'pass')),
  name text not null,
  descr text not null default '',
  price numeric(10,2) not null check (price > 0),
  qty int not null default 1,            -- moedas do pacote ou trocas de nome
  sort int not null default 0,
  active boolean not null default true
);
alter table public.pokehub_shop_item enable row level security;
drop policy if exists "loja visivel" on public.pokehub_shop_item;
create policy "loja visivel" on public.pokehub_shop_item for select to anon, authenticated using (true);
revoke all on public.pokehub_shop_item from anon, authenticated;
grant select on public.pokehub_shop_item to anon, authenticated;

-- preços iniciais (rodar de novo volta para estes valores; mude depois no Table Editor se quiser)
insert into public.pokehub_shop_item (code, cat, name, descr, price, qty, sort) values
  ('pass_premium', 'pass', 'Passe de Batalha Premium', 'Trilha Premium da temporada atual, +25% de XP, +200 moedas por login e cosméticos exclusivos.', 9.90, 1, 1),
  ('skin:world-cap', 'skin', 'Pikachu Boné Mundial', 'O boné do campeão mundial. A skin mais rara.', 59.90, 1, 10),
  ('skin:original-cap', 'skin', 'Pikachu Boné Original', 'O boné da primeira jornada.', 39.90, 1, 11),
  ('skin:partner-cap', 'skin', 'Pikachu Boné Parceiro', 'O boné de "Eu escolho você!".', 39.90, 1, 12),
  ('skin:hoenn-cap', 'skin', 'Pikachu Boné de Hoenn', 'Boné vermelho e preto de Hoenn.', 39.90, 1, 13),
  ('skin:sinnoh-cap', 'skin', 'Pikachu Boné de Sinnoh', 'Boné azul e branco de Sinnoh.', 39.90, 1, 14),
  ('skin:unova-cap', 'skin', 'Pikachu Boné de Unova', 'Boné vermelho de Unova.', 39.90, 1, 15),
  ('skin:kalos-cap', 'skin', 'Pikachu Boné de Kalos', 'Boné vermelho e azul de Kalos.', 39.90, 1, 16),
  ('skin:alola-cap', 'skin', 'Pikachu Boné de Alola', 'Boné listrado de Alola.', 39.90, 1, 17),
  ('skin:rock-star', 'skin', 'Pikachu Roqueira', 'Jaqueta de couro e topete de estrela do rock.', 30.00, 1, 20),
  ('skin:belle', 'skin', 'Pikachu Bela', 'Vestido azul e laço de gala.', 30.00, 1, 21),
  ('skin:pop-star', 'skin', 'Pikachu Pop Star', 'Saia rosa, laço e muito brilho.', 30.00, 1, 22),
  ('skin:phd', 'skin', 'Pikachu Ph.D.', 'Óculos e chapéu de formatura.', 30.00, 1, 23),
  ('skin:libre', 'skin', 'Pikachu Libre', 'Máscara e capa de luta livre.', 30.00, 1, 24),
  ('skin:cosplay', 'skin', 'Pikachu Cosplay', 'O vestido de concurso original.', 30.00, 1, 25),
  ('skin:fancy', 'skin', 'Vivillon Festa', 'Asas de confete do evento especial.', 49.90, 1, 30),
  ('skin:poke-ball', 'skin', 'Vivillon Poké Ball', 'Asas com o desenho da Poké Bola.', 49.90, 1, 31),
  ('skin:polar', 'skin', 'Vivillon Polar', 'Asas de neve e gelo.', 34.90, 1, 32),
  ('skin:monsoon', 'skin', 'Vivillon Monção', 'Asas de nuvens de tempestade.', 34.90, 1, 33),
  ('skin:ocean', 'skin', 'Vivillon Oceano', 'Asas do pôr do sol na praia.', 34.90, 1, 34),
  ('skin:garden', 'skin', 'Vivillon Jardim', 'Asas de folhas verdes.', 34.90, 1, 35),
  ('skin:sun', 'skin', 'Vivillon Sol', 'Asas de sol tropical.', 34.90, 1, 36),
  ('skin:elegant', 'skin', 'Vivillon Elegante', 'Asas de leque oriental.', 34.90, 1, 37),
  ('skin:summer', 'skin', 'Sawsbuck Verão', 'Galhos cheios de folhas de verão.', 34.90, 1, 40),
  ('skin:autumn', 'skin', 'Sawsbuck Outono', 'Galhos de folhas vermelhas.', 34.90, 1, 41),
  ('skin:winter', 'skin', 'Sawsbuck Inverno', 'Galhos cobertos de neve.', 34.90, 1, 42),
  ('skin:blue', 'skin', 'Floette Azul', 'Segurando uma flor azul.', 30.00, 1, 45),
  ('skin:white', 'skin', 'Floette Branca', 'Segurando uma flor branca.', 30.00, 1, 46),
  ('skin:orange', 'skin', 'Floette Laranja', 'Segurando uma flor laranja.', 30.00, 1, 47),
  ('skin:heart', 'skin', 'Furfrou Coração', 'Tosa em forma de coração.', 30.00, 1, 50),
  ('skin:star', 'skin', 'Furfrou Estrela', 'Tosa de estrela.', 30.00, 1, 51),
  ('skin:diamond', 'skin', 'Furfrou Diamante', 'Tosa de diamante.', 30.00, 1, 52),
  ('skin:debutante', 'skin', 'Furfrou Debutante', 'Laços e cachos de baile.', 30.00, 1, 53),
  ('skin:matron', 'skin', 'Furfrou Madame', 'Penteado de madame.', 30.00, 1, 54),
  ('skin:dandy', 'skin', 'Furfrou Dândi', 'Bigode e cartola de cavalheiro.', 30.00, 1, 55),
  ('skin:la-reine', 'skin', 'Furfrou La Reine', 'Estilo de rainha.', 30.00, 1, 56),
  ('skin:kabuki', 'skin', 'Furfrou Kabuki', 'Pintura de teatro kabuki.', 30.00, 1, 57),
  ('skin:pharaoh', 'skin', 'Furfrou Faraó', 'Figurino de faraó.', 30.00, 1, 58),
  ('frame:ouro', 'frame', 'Moldura Ouro', 'Borda dourada brilhante no seu avatar.', 7.90, 1, 100),
  ('frame:pokebola', 'frame', 'Moldura Poké Bola', 'Seu avatar dentro de uma Poké Bola.', 7.90, 1, 101),
  ('frame:fogo', 'frame', 'Moldura Fogo', 'Chamas girando em volta do avatar.', 9.90, 1, 102),
  ('frame:gelo', 'frame', 'Moldura Gelo', 'Cristais de gelo em volta do avatar.', 9.90, 1, 103),
  ('frame:arcoiris', 'frame', 'Moldura Arco-íris', 'Borda que muda de cor sem parar.', 14.90, 1, 104),
  ('color:ouro', 'color', 'Nome Dourado', 'Seu nome em dourado no perfil e no ranking.', 6.90, 1, 110),
  ('color:fogo', 'color', 'Nome de Fogo', 'Seu nome em laranja e vermelho.', 6.90, 1, 111),
  ('color:gelo', 'color', 'Nome de Gelo', 'Seu nome em azul gelo.', 6.90, 1, 112),
  ('color:neon', 'color', 'Nome Neon', 'Seu nome verde neon com brilho.', 9.90, 1, 113),
  ('color:arcoiris', 'color', 'Nome Arco-íris', 'Seu nome com todas as cores, animado.', 12.90, 1, 114),
  ('ribbon:champion', 'ribbon', 'Faixa Campeão', 'Faixa ao lado do seu nome no ranking e no perfil.', 4.90, 1, 120),
  ('ribbon:legend', 'ribbon', 'Faixa Lenda', 'Faixa ao lado do seu nome no ranking e no perfil.', 4.90, 1, 121),
  ('ribbon:world-champion', 'ribbon', 'Faixa Campeão Mundial', 'Faixa ao lado do seu nome no ranking e no perfil.', 6.90, 1, 122),
  ('ribbon:galar-champion', 'ribbon', 'Faixa Campeão de Galar', 'Faixa ao lado do seu nome no ranking e no perfil.', 4.90, 1, 123),
  ('ribbon:master-rank', 'ribbon', 'Faixa Mestre', 'Faixa ao lado do seu nome no ranking e no perfil.', 4.90, 1, 124),
  ('ribbon:tower-master', 'ribbon', 'Faixa Mestre da Torre', 'Faixa ao lado do seu nome no ranking e no perfil.', 4.90, 1, 125),
  ('ribbon:best-friends', 'ribbon', 'Faixa Melhores Amigos', 'Faixa ao lado do seu nome no ranking e no perfil.', 4.90, 1, 126),
  ('ribbon:birthday', 'ribbon', 'Faixa Aniversário', 'Faixa ao lado do seu nome no ranking e no perfil.', 4.90, 1, 127),
  ('ribbon:gorgeous-royal', 'ribbon', 'Faixa Realeza', 'Faixa ao lado do seu nome no ranking e no perfil.', 6.90, 1, 128),
  ('ribbon:royal', 'ribbon', 'Faixa Real', 'Faixa ao lado do seu nome no ranking e no perfil.', 4.90, 1, 129),
  ('ribbon:classic', 'ribbon', 'Faixa Clássica', 'Faixa ao lado do seu nome no ranking e no perfil.', 4.90, 1, 130),
  ('ribbon:smile', 'ribbon', 'Faixa Sorriso', 'Faixa ao lado do seu nome no ranking e no perfil.', 4.90, 1, 131),
  ('ribbon:souvenir', 'ribbon', 'Faixa Lembrança', 'Faixa ao lado do seu nome no ranking e no perfil.', 4.90, 1, 132),
  ('card:space', 'card', 'Cartão Espacial', 'Fundo do seu cartão de treinador no perfil e no ranking.', 7.90, 1, 140),
  ('card:flame', 'card', 'Cartão Chamas', 'Fundo do seu cartão de treinador no perfil e no ranking.', 7.90, 1, 141),
  ('card:wave', 'card', 'Cartão Ondas', 'Fundo do seu cartão de treinador no perfil e no ranking.', 7.90, 1, 142),
  ('card:bloom', 'card', 'Cartão Flores', 'Fundo do seu cartão de treinador no perfil e no ranking.', 7.90, 1, 143),
  ('card:snow', 'card', 'Cartão Neve', 'Fundo do seu cartão de treinador no perfil e no ranking.', 7.90, 1, 144),
  ('card:heart', 'card', 'Cartão Corações', 'Fundo do seu cartão de treinador no perfil e no ranking.', 7.90, 1, 145),
  ('card:dream', 'card', 'Cartão Sonho', 'Fundo do seu cartão de treinador no perfil e no ranking.', 7.90, 1, 146),
  ('card:steel', 'card', 'Cartão Aço', 'Fundo do seu cartão de treinador no perfil e no ranking.', 7.90, 1, 147),
  ('rename', 'rename', 'Troca de nome', 'Mude o apelido do seu treinador uma vez.', 4.90, 1, 160),
  ('coins_s', 'coins', 'Saco de PokéMoedas', '2.500 PokéMoedas.', 4.90, 2500, 170),
  ('coins_m', 'coins', 'Baú de PokéMoedas', '7.000 PokéMoedas (40% a mais).', 9.90, 7000, 171),
  ('coins_l', 'coins', 'Cofre de PokéMoedas', '16.000 PokéMoedas (60% a mais).', 19.90, 16000, 172),
  ('coins_xl', 'coins', 'Tesouro de PokéMoedas', '45.000 PokéMoedas (80% a mais).', 49.90, 45000, 173)
on conflict (code) do update set cat = excluded.cat, name = excluded.name, descr = excluded.descr, price = excluded.price, qty = excluded.qty, sort = excluded.sort;

-- =================================================================================== O QUE CADA TREINADOR TEM
create table if not exists public.pokehub_cosmetics (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  code text not null,                    -- 'skin:polar', 'frame:passe', 'color:ouro', 'ribbon:premier', 'card:space'
  source text not null default 'loja',   -- loja, passe, antigo
  acquired_at timestamptz not null default now(),
  primary key (profile_id, code)
);
alter table public.pokehub_cosmetics enable row level security;
revoke all on public.pokehub_cosmetics from anon, authenticated;

-- skins que já estavam no PC (PokéLuxo antiga, Passe) contam como suas
insert into public.pokehub_cosmetics (profile_id, code, source)
select distinct c.profile_id, 'skin:' || c.form, 'antigo' from public.pokehub_catches c where c.form is not null
on conflict do nothing;

alter table public.pokehub_profiles add column if not exists frame text;
alter table public.pokehub_profiles add column if not exists name_color text;
alter table public.pokehub_profiles add column if not exists ribbon text;
alter table public.pokehub_profiles add column if not exists card text;
alter table public.pokehub_profiles add column if not exists rename_credits int not null default 1;
grant select (frame, name_color, ribbon, card) on public.pokehub_profiles to anon, authenticated;

-- trocar o apelido gasta 1 troca de nome (o avatar continua livre)
create or replace function public.pokehub_update_profile(p_profile uuid, p_secret text, p_nickname text, p_avatar int)
returns void language plpgsql security definer set search_path = '' as $$
declare p public.pokehub_profiles;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into p from public.pokehub_profiles x where x.id = p_profile for update;
  if btrim(p_nickname) is distinct from p.nickname then
    if p.rename_credits <= 0 then raise exception 'sem troca de nome' using errcode = 'P0001'; end if;
    update public.pokehub_profiles x set nickname = btrim(p_nickname), avatar = p_avatar, rename_credits = x.rename_credits - 1 where x.id = p_profile;
  else
    update public.pokehub_profiles x set avatar = p_avatar where x.id = p_profile;
  end if;
end $$;

-- =================================================================================== PASSE PREMIUM COM MAIS BENEFÍCIOS
-- +25% de XP para quem tem o Premium da temporada
create or replace function public.pokehub_pass_add_xp(p_profile uuid, p_n int, p_src text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_pass; v_n int := coalesce(p_n, 0); v_today date := public.pokehub_br_today(); v_cap int;
begin
  if p_profile is null or v_n <= 0 then return; end if;
  r := public.pokehub_pass_lock(p_profile);
  if p_src = 'catch' then
    if r.xp_day is distinct from v_today then r.catch_xp := 0; end if;
    v_cap := least(v_n, 200 - r.catch_xp);
    if v_cap <= 0 then return; end if;
    update public.pokehub_pass x set xp = x.xp + case when r.premium then (v_cap * 5 + 3) / 4 else v_cap end, xp_day = v_today, catch_xp = r.catch_xp + v_cap
    where x.profile_id = p_profile and x.season = r.season;
  else
    if r.premium then v_n := (v_n * 5 + 3) / 4; end if;
    update public.pokehub_pass x set xp = x.xp + v_n where x.profile_id = p_profile and x.season = r.season;
  end if;
end $$;
revoke all on function public.pokehub_pass_add_xp(uuid, int, text) from public, anon, authenticated;

-- login diário: Premium ganha +200 PokéMoedas todo dia
create or replace function public.pokehub_login_claim(p_profile uuid, p_secret text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.pokehub_login; v_today date := public.pokehub_br_today(); v_day int; t record; v_got jsonb := '[]'::jsonb; v_prem boolean;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  insert into public.pokehub_login (profile_id) values (p_profile) on conflict do nothing;
  select * into l from public.pokehub_login x where x.profile_id = p_profile for update;
  if l.last_day = v_today then raise exception 'ja resgatou hoje' using errcode = 'P0001'; end if;
  if l.claimed >= 30 then l.claimed := 0; l.cycles := l.cycles + 1; end if;
  v_day := l.claimed + 1;
  for t in select x.kind, x.qty from public.pokehub_login_rewards() x where x.day = v_day loop
    v_got := v_got || public.pokehub_give(p_profile, t.kind, t.qty, false);
  end loop;
  select coalesce(bool_or(x.premium), false) into v_prem from public.pokehub_pass x where x.profile_id = p_profile and x.season = public.pokehub_pass_season();
  if v_prem then v_got := v_got || (public.pokehub_give(p_profile, 'coins', 200, false) || jsonb_build_object('premium', true)); end if;
  update public.pokehub_login x set claimed = v_day, last_day = v_today, cycles = l.cycles, total = x.total + 1 where x.profile_id = p_profile;
  perform public.pokehub_pass_add_xp(p_profile, 150, 'login');
  return public.pokehub_login_json(p_profile) || jsonb_build_object('got', v_got, 'day', v_day);
end $$;

-- =================================================================================== ENTREGA DO QUE FOI PAGO
create or replace function public.pokehub_shop_grant(p_profile uuid, p_item text, p_season text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare it public.pokehub_shop_item; v_form text; v_sp int; v_id bigint;
begin
  select * into it from public.pokehub_shop_item x where x.code = p_item;
  if it.code is null then raise exception 'item invalido' using errcode = '22023'; end if;
  if it.cat = 'pass' then
    insert into public.pokehub_pass as ps (profile_id, season, premium, paid_at) values (p_profile, p_season, true, now())
    on conflict (profile_id, season) do update set premium = true, paid_at = coalesce(ps.paid_at, now());
    insert into public.pokehub_cosmetics (profile_id, code, source) values (p_profile, 'frame:passe', 'passe'), (p_profile, 'color:passe', 'passe'), (p_profile, 'ribbon:premier', 'passe')
    on conflict do nothing;
    update public.pokehub_profiles x set rename_credits = x.rename_credits + 1 where x.id = p_profile;
  elsif it.cat = 'coins' then
    perform public.pokehub_give(p_profile, 'coins', it.qty, false);
  elsif it.cat = 'rename' then
    update public.pokehub_profiles x set rename_credits = x.rename_credits + it.qty where x.id = p_profile;
  elsif it.cat = 'skin' then
    insert into public.pokehub_cosmetics (profile_id, code) values (p_profile, it.code) on conflict do nothing;
    v_form := substr(it.code, 6);
    -- se a skin ainda não está vestida em ninguém, chega um Pokémon novo vestindo ela
    if not exists (select 1 from public.pokehub_catches c where c.profile_id = p_profile and c.form = v_form) then
      select x.species into v_sp from public.pokehub_luxo_item(v_form) x;
      insert into public.pokehub_catches (profile_id, species, shiny, level, form) values (p_profile, v_sp, false, 20, v_form) returning id into v_id;
    end if;
  else
    insert into public.pokehub_cosmetics (profile_id, code) values (p_profile, it.code) on conflict do nothing;
  end if;
  return jsonb_build_object('item', it.code, 'cat', it.cat, 'catch_id', v_id);
end $$;
revoke all on function public.pokehub_shop_grant(uuid, text, text) from public, anon, authenticated;

-- jogador: abre (ou reaproveita) um pedido Pix de um item da Loja
create or replace function public.pokehub_pix_buy(p_profile uuid, p_secret text, p_item text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare it public.pokehub_shop_item; o public.pokehub_pix_order; v_season text := public.pokehub_pass_season();
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into it from public.pokehub_shop_item x where x.code = p_item and x.active;
  if it.code is null then raise exception 'item invalido' using errcode = '22023'; end if;
  if it.cat = 'pass' and exists (select 1 from public.pokehub_pass x where x.profile_id = p_profile and x.season = v_season and x.premium) then
    raise exception 'ja premium' using errcode = 'P0001';
  end if;
  if it.cat in ('skin', 'frame', 'color', 'ribbon', 'card') and exists (select 1 from public.pokehub_cosmetics c where c.profile_id = p_profile and c.code = it.code) then
    raise exception 'ja tem' using errcode = 'P0001';
  end if;
  select * into o from public.pokehub_pix_order x
   where x.profile_id = p_profile and x.item = it.code and x.season = v_season and x.status = 'pending' and x.created_at > now() - interval '1 day' and x.amount = it.price
   order by x.created_at desc limit 1;
  if o.id is null then
    if (select count(*) from public.pokehub_pix_order x where x.profile_id = p_profile and x.created_at > now() - interval '1 day') >= 15 then
      raise exception 'muitos pedidos' using errcode = 'P0001';
    end if;
    insert into public.pokehub_pix_order (profile_id, season, item, amount) values (p_profile, v_season, it.code, it.price) returning * into o;
  end if;
  return jsonb_build_object('id', o.id, 'item', o.item, 'name', it.name, 'amount', o.amount, 'season', o.season, 'status', o.status,
    'qr_code', o.qr_code, 'qr_base64', o.qr_base64, 'ticket_url', o.ticket_url, 'expires_at', o.expires_at);
end $$;

-- compatível com a v26: o botão antigo do Passe Premium
create or replace function public.pokehub_pix_order_new(p_profile uuid, p_secret text)
returns jsonb language sql security definer set search_path = '' as $$ select public.pokehub_pix_buy(p_profile, p_secret, 'pass_premium') $$;

-- só o servidor: ler pedido (agora com o nome do item para o Mercado Pago)
create or replace function public.pokehub_pix_get(p_order uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(o) || jsonb_build_object('item_name', coalesce(i.name, 'Passe de Batalha Premium'))
  from public.pokehub_pix_order o left join public.pokehub_shop_item i on i.code = o.item where o.id = p_order $$;

-- só o servidor: confirma o pagamento e entrega o item
create or replace function public.pokehub_pix_paid(p_order uuid, p_mp_id text, p_amount numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o public.pokehub_pix_order; g jsonb;
begin
  select * into o from public.pokehub_pix_order x where x.id = p_order for update;
  if o.id is null then raise exception 'pedido nao encontrado' using errcode = 'P0001'; end if;
  if o.status = 'paid' then return jsonb_build_object('status', 'paid', 'already', true); end if;
  if coalesce(p_amount, 0) + 0.001 < o.amount then raise exception 'valor menor que o pedido' using errcode = 'P0001'; end if;
  update public.pokehub_pix_order x set status = 'paid', paid_at = now(), paid_amount = p_amount, mp_payment_id = coalesce(p_mp_id, x.mp_payment_id)
  where x.id = p_order;
  g := public.pokehub_shop_grant(o.profile_id, o.item, o.season);
  return jsonb_build_object('status', 'paid', 'already', false, 'profile_id', o.profile_id, 'season', o.season, 'grant', g);
end $$;

-- jogador: situação de um pedido seu (com o item)
create or replace function public.pokehub_pix_order_get(p_profile uuid, p_secret text, p_order uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o public.pokehub_pix_order;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into o from public.pokehub_pix_order x where x.id = p_order and x.profile_id = p_profile;
  if o.id is null then raise exception 'pedido nao encontrado' using errcode = 'P0001'; end if;
  return jsonb_build_object('id', o.id, 'item', o.item, 'amount', o.amount, 'season', o.season, 'status', o.status, 'expires_at', o.expires_at, 'paid_at', o.paid_at);
end $$;

-- =================================================================================== LOJA, GUARDA-ROUPA E COSMÉTICOS
create or replace function public.pokehub_shop_json(p_profile uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'items', (select jsonb_agg(jsonb_build_object('code', i.code, 'cat', i.cat, 'name', i.name, 'descr', i.descr, 'price', i.price, 'qty', i.qty) order by i.sort, i.code)
              from public.pokehub_shop_item i where i.active),
    'owned', coalesce((select jsonb_agg(c.code order by c.code) from public.pokehub_cosmetics c where c.profile_id = p_profile), '[]'::jsonb),
    'equip', (select jsonb_build_object('frame', p.frame, 'name_color', p.name_color, 'ribbon', p.ribbon, 'card', p.card) from public.pokehub_profiles p where p.id = p_profile),
    'rename_credits', (select p.rename_credits from public.pokehub_profiles p where p.id = p_profile),
    'nickname', (select p.nickname from public.pokehub_profiles p where p.id = p_profile),
    'premium', exists (select 1 from public.pokehub_pass x where x.profile_id = p_profile and x.season = public.pokehub_pass_season() and x.premium),
    'worn', coalesce((select jsonb_agg(jsonb_build_object('form', c.form, 'catch_id', c.id, 'species', c.species)) from public.pokehub_catches c where c.profile_id = p_profile and c.form is not null), '[]'::jsonb),
    'coins', (select w.coins from public.pokehub_wallet w where w.profile_id = p_profile)) $$;
revoke all on function public.pokehub_shop_json(uuid) from public, anon, authenticated;

create or replace function public.pokehub_shop_state(p_profile uuid, p_secret text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_shop_json(p_profile);
end $$;

-- usa (ou tira, com p_code null) um cosmético: p_slot frame | name_color | ribbon | card
create or replace function public.pokehub_cosmetic_equip(p_profile uuid, p_secret text, p_slot text, p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_pre text := case p_slot when 'frame' then 'frame:' when 'name_color' then 'color:' when 'ribbon' then 'ribbon:' when 'card' then 'card:' end;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if v_pre is null then raise exception 'tipo invalido' using errcode = '22023'; end if;
  if p_code is not null and not exists (select 1 from public.pokehub_cosmetics c where c.profile_id = p_profile and c.code = v_pre || p_code) then
    raise exception 'nao tem' using errcode = 'P0001';
  end if;
  update public.pokehub_profiles x set
    frame = case when p_slot = 'frame' then p_code else x.frame end,
    name_color = case when p_slot = 'name_color' then p_code else x.name_color end,
    ribbon = case when p_slot = 'ribbon' then p_code else x.ribbon end,
    card = case when p_slot = 'card' then p_code else x.card end
  where x.id = p_profile;
  return public.pokehub_shop_json(p_profile);
end $$;

-- Guarda-roupa: veste uma skin sua num Pokémon do PC da mesma espécie (tira de quem estava com ela), ou tira (p_form null)
create or replace function public.pokehub_skin_apply(p_profile uuid, p_secret text, p_catch bigint, p_form text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.pokehub_catches; v_sp int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into c from public.pokehub_catches x where x.id = p_catch and x.profile_id = p_profile for update;
  if c.id is null then raise exception 'pokemon nao encontrado' using errcode = 'P0001'; end if;
  if p_form is null then
    update public.pokehub_catches x set form = null where x.id = p_catch;
  else
    if not exists (select 1 from public.pokehub_cosmetics k where k.profile_id = p_profile and k.code = 'skin:' || p_form) then raise exception 'nao tem' using errcode = 'P0001'; end if;
    select x.species into v_sp from public.pokehub_luxo_item(p_form) x;
    if v_sp is null or v_sp <> c.species then raise exception 'especie errada' using errcode = 'P0001'; end if;
    if c.shiny then raise exception 'brilhante' using errcode = 'P0001'; end if;
    update public.pokehub_catches x set form = null where x.profile_id = p_profile and x.form = p_form and x.id <> p_catch;
    update public.pokehub_catches x set form = p_form where x.id = p_catch;
  end if;
  return public.pokehub_shop_json(p_profile);
end $$;

-- =================================================================================== PERMISSÕES
revoke all on function public.pokehub_pix_buy(uuid, text, text) from public;
revoke all on function public.pokehub_shop_state(uuid, text) from public;
revoke all on function public.pokehub_cosmetic_equip(uuid, text, text, text) from public;
revoke all on function public.pokehub_skin_apply(uuid, text, bigint, text) from public;
grant execute on function public.pokehub_pix_buy(uuid, text, text) to anon, authenticated;
grant execute on function public.pokehub_shop_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_cosmetic_equip(uuid, text, text, text) to anon, authenticated;
grant execute on function public.pokehub_skin_apply(uuid, text, bigint, text) to anon, authenticated;
revoke all on function public.pokehub_pix_order_new(uuid, text) from public;
grant execute on function public.pokehub_pix_order_new(uuid, text) to anon, authenticated;
revoke all on function public.pokehub_pix_get(uuid) from public, anon, authenticated;
revoke all on function public.pokehub_pix_paid(uuid, text, numeric) from public, anon, authenticated;
grant execute on function public.pokehub_pix_get(uuid) to service_role;
grant execute on function public.pokehub_pix_paid(uuid, text, numeric) to service_role;
