-- POKE HUB 0020: níveis, evolução e missões diárias e semanais (dezembro de 2026)
-- Rode no SQL Editor depois do 0019. Pode ser rodado de novo sem problema.
--
-- 1) Níveis: cada Pokémon do PC ganha nível (começa no 5) e experiência (XP).
--    XP para subir do nível N para o N+1 = 4·N + 10 (do 5 ao 20: 870 XP; do 5 ao 36: 2.790 XP). Máximo 100.
--    Quem dá XP: Jardim (+3 por horda vencida para cada Pokémon do time de pé, migração 0022),
--    Torre de Batalha (+25 por andar para os 5 do time, migração 0021) e duelos vencidos (+15 para os 5 do time).
-- 2) Evolução (pokehub_evolve): pelo nível OU pagando Doces.
--    * Nível: o da evolução oficial (ex.: Charmander no 16). Evoluções por pedra, amizade, troca etc.
--      usam nível 20 (primeiro estágio) ou 36 (segundo estágio).
--    * Doces (os mesmos da Captura): 15 no primeiro estágio, 30 no segundo, a qualquer nível.
--    * Quem tem mais de uma evolução (Eevee) escolhe. Pokémon com roupa da PokéLuxo não evolui.
--    * O Pokémon evoluído continua no mesmo lugar do PC e do time, com apelido, amizade, nível e brilho.
-- 3) Missões: 3 diárias e 3 semanais por treinador, sorteadas pelo banco (as mesmas em qualquer navegador),
--    com PokéMoedas de recompensa e um bônus por completar as 3 (diário 100, semanal 500).
--    O dia vira à meia-noite de Brasília; a semana, na segunda-feira. Dá para trocar 1 missão por dia e 1 por semana.
--    O progresso é contado por gatilhos no banco (capturas, vitórias, Jardim, duelos, ginásios, Safari fujão etc.).

-- ============================================================================ NÍVEL E XP
alter table public.pokehub_catches add column if not exists level int not null default 5;
alter table public.pokehub_catches add column if not exists xp int not null default 0;
alter table public.pokehub_catches drop constraint if exists pokehub_catches_level_check;
alter table public.pokehub_catches add constraint pokehub_catches_level_check check (level between 1 and 100);
alter table public.pokehub_catches drop constraint if exists pokehub_catches_xp_check;
alter table public.pokehub_catches add constraint pokehub_catches_xp_check check (xp >= 0);

-- uso interno: XP para vários Pokémon (ids do PC); sobe de nível quantas vezes der
create or replace function public.pokehub_xp_add(p_catches bigint[], p_xp int)
returns void language plpgsql security definer set search_path = '' as $$
declare c record; v_l int; v_x int;
begin
  if p_xp is null or p_xp <= 0 or p_catches is null then return; end if;
  for c in select x.id, x.level, x.xp from public.pokehub_catches x where x.id = any(p_catches) for update loop
    v_l := c.level; v_x := c.xp + p_xp;
    while v_l < 100 and v_x >= 4 * v_l + 10 loop v_x := v_x - (4 * v_l + 10); v_l := v_l + 1; end loop;
    if v_l >= 100 then v_l := 100; v_x := 0; end if;
    update public.pokehub_catches x set level = v_l, xp = v_x where x.id = c.id;
  end loop;
end $$;
revoke all on function public.pokehub_xp_add(bigint[], int) from public, anon, authenticated;

-- uso interno: refaz espécies e brilho do time a partir do PC (depois de evoluir, trocar ou soltar)
create or replace function public.pokehub_team_refresh(p_profile uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.pokehub_teams t set
    catches = coalesce((select array_agg(c.id order by u.ord) from unnest(t.catches) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid and c.profile_id = t.profile_id), '{}'),
    species = coalesce((select array_agg(c.species order by u.ord) from unnest(t.catches) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid and c.profile_id = t.profile_id), '{}'),
    shiny   = coalesce((select array_agg(c.shiny order by u.ord) from unnest(t.catches) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid and c.profile_id = t.profile_id), '{}'),
    updated_at = now()
  where t.profile_id = p_profile;
end $$;
revoke all on function public.pokehub_team_refresh(uuid) from public, anon, authenticated;

-- ============================================================================ EVOLUÇÃO
create table if not exists public.pokehub_evolutions (
  from_id int not null, to_id int not null,
  min_level int not null,          -- nível para evoluir de graça
  stage int not null,              -- 0 = primeiro estágio (15 doces), 1+ = segundo (30 doces)
  primary key (from_id, to_id)
);
alter table public.pokehub_evolutions enable row level security;
drop policy if exists "evolucoes visiveis" on public.pokehub_evolutions;
create policy "evolucoes visiveis" on public.pokehub_evolutions for select to anon, authenticated using (true);
revoke all on public.pokehub_evolutions from anon, authenticated;
grant select on public.pokehub_evolutions to anon, authenticated;

insert into public.pokehub_evolutions (from_id, to_id, min_level, stage) values
(1,2,16,0),
(2,3,32,1),
(4,5,16,0),
(5,6,36,1),
(7,8,16,0),
(8,9,36,1),
(10,11,7,0),
(11,12,10,1),
(13,14,7,0),
(14,15,10,1),
(16,17,18,0),
(17,18,36,1),
(19,20,20,0),
(21,22,20,0),
(23,24,22,0),
(25,26,36,1),
(27,28,22,0),
(29,30,16,0),
(30,31,36,1),
(32,33,16,0),
(33,34,36,1),
(35,36,36,1),
(37,38,20,0),
(39,40,36,1),
(41,42,22,0),
(42,169,36,1),
(43,44,21,0),
(44,45,36,1),
(44,182,36,1),
(46,47,24,0),
(48,49,31,0),
(50,51,26,0),
(52,53,28,0),
(52,863,28,0),
(54,55,33,0),
(56,57,28,0),
(57,979,36,1),
(58,59,20,0),
(60,61,25,0),
(61,62,36,1),
(61,186,36,1),
(63,64,16,0),
(64,65,36,1),
(66,67,28,0),
(67,68,36,1),
(69,70,21,0),
(70,71,36,1),
(72,73,30,0),
(74,75,25,0),
(75,76,36,1),
(77,78,40,0),
(79,80,37,0),
(79,199,20,0),
(81,82,30,0),
(82,462,36,1),
(83,865,20,0),
(84,85,31,0),
(86,87,34,0),
(88,89,38,0),
(90,91,20,0),
(92,93,25,0),
(93,94,36,1),
(95,208,20,0),
(96,97,26,0),
(98,99,28,0),
(100,101,30,0),
(102,103,20,0),
(104,105,28,0),
(108,463,20,0),
(109,110,35,0),
(111,112,42,0),
(112,464,36,1),
(113,242,36,1),
(114,465,20,0),
(116,117,32,0),
(117,230,36,1),
(118,119,33,0),
(120,121,20,0),
(122,866,42,1),
(123,212,20,0),
(123,900,20,0),
(125,466,36,1),
(126,467,36,1),
(129,130,20,0),
(133,134,20,0),
(133,135,20,0),
(133,136,20,0),
(133,196,20,0),
(133,197,20,0),
(133,470,20,0),
(133,471,20,0),
(133,700,20,0),
(137,233,20,0),
(138,139,40,0),
(140,141,40,0),
(147,148,30,0),
(148,149,55,1),
(152,153,16,0),
(153,154,32,1),
(155,156,14,0),
(156,157,36,1),
(158,159,18,0),
(159,160,30,1),
(161,162,15,0),
(163,164,20,0),
(165,166,18,0),
(167,168,22,0),
(170,171,27,0),
(172,25,20,0),
(173,35,20,0),
(174,39,20,0),
(175,176,20,0),
(176,468,36,1),
(177,178,25,0),
(179,180,15,0),
(180,181,30,1),
(183,184,18,1),
(187,188,18,0),
(188,189,27,1),
(190,424,20,0),
(191,192,20,0),
(193,469,20,0),
(194,195,20,0),
(194,980,20,0),
(198,430,20,0),
(200,429,20,0),
(203,981,20,0),
(204,205,31,0),
(206,982,20,0),
(207,472,20,0),
(209,210,23,0),
(211,904,20,0),
(215,461,20,0),
(215,903,20,0),
(216,217,30,0),
(217,901,36,1),
(218,219,38,0),
(220,221,33,0),
(221,473,36,1),
(222,864,38,0),
(223,224,25,0),
(228,229,24,0),
(231,232,25,0),
(233,474,36,1),
(234,899,20,0),
(236,106,20,0),
(236,107,20,0),
(236,237,20,0),
(238,124,30,0),
(239,125,30,0),
(240,126,30,0),
(246,247,30,0),
(247,248,55,1),
(252,253,16,0),
(253,254,36,1),
(255,256,16,0),
(256,257,36,1),
(258,259,16,0),
(259,260,36,1),
(261,262,18,0),
(263,264,20,0),
(264,862,35,1),
(265,266,7,0),
(265,268,7,0),
(266,267,10,1),
(268,269,10,1),
(270,271,14,0),
(271,272,36,1),
(273,274,14,0),
(274,275,36,1),
(276,277,22,0),
(278,279,25,0),
(280,281,20,0),
(281,282,30,1),
(281,475,36,1),
(283,284,22,0),
(285,286,23,0),
(287,288,18,0),
(288,289,36,1),
(290,291,20,0),
(290,292,20,0),
(293,294,20,0),
(294,295,40,1),
(296,297,24,0),
(298,183,20,0),
(299,476,20,0),
(300,301,20,0),
(304,305,32,0),
(305,306,42,1),
(307,308,37,0),
(309,310,26,0),
(315,407,36,1),
(316,317,26,0),
(318,319,30,0),
(320,321,40,0),
(322,323,33,0),
(325,326,32,0),
(328,329,35,0),
(329,330,45,1),
(331,332,32,0),
(333,334,35,0),
(339,340,30,0),
(341,342,30,0),
(343,344,36,0),
(345,346,40,0),
(347,348,40,0),
(349,350,20,0),
(353,354,37,0),
(355,356,37,0),
(356,477,36,1),
(360,202,15,0),
(361,362,42,0),
(361,478,20,0),
(363,364,32,0),
(364,365,44,1),
(366,367,20,0),
(366,368,20,0),
(371,372,30,0),
(372,373,50,1),
(374,375,20,0),
(375,376,45,1),
(387,388,18,0),
(388,389,32,1),
(390,391,14,0),
(391,392,36,1),
(393,394,16,0),
(394,395,36,1),
(396,397,14,0),
(397,398,34,1),
(399,400,15,0),
(401,402,10,0),
(403,404,15,0),
(404,405,30,1),
(406,315,20,0),
(408,409,30,0),
(410,411,30,0),
(412,413,20,0),
(412,414,20,0),
(415,416,21,0),
(418,419,26,0),
(420,421,25,0),
(422,423,30,0),
(425,426,28,0),
(427,428,20,0),
(431,432,38,0),
(433,358,20,0),
(434,435,34,0),
(436,437,33,0),
(438,185,20,0),
(439,122,20,0),
(440,113,20,0),
(443,444,24,0),
(444,445,48,1),
(446,143,20,0),
(447,448,20,0),
(449,450,34,0),
(451,452,40,0),
(453,454,37,0),
(456,457,31,0),
(458,226,20,0),
(459,460,40,0),
(495,496,17,0),
(496,497,36,1),
(498,499,17,0),
(499,500,36,1),
(501,502,17,0),
(502,503,36,1),
(504,505,20,0),
(506,507,16,0),
(507,508,32,1),
(509,510,20,0),
(511,512,20,0),
(513,514,20,0),
(515,516,20,0),
(517,518,20,0),
(519,520,21,0),
(520,521,32,1),
(522,523,27,0),
(524,525,25,0),
(525,526,36,1),
(527,528,20,0),
(529,530,31,0),
(532,533,25,0),
(533,534,36,1),
(535,536,25,0),
(536,537,36,1),
(540,541,20,0),
(541,542,36,1),
(543,544,22,0),
(544,545,30,1),
(546,547,20,0),
(548,549,20,0),
(550,902,20,0),
(551,552,29,0),
(552,553,40,1),
(554,555,35,0),
(557,558,34,0),
(559,560,39,0),
(562,563,34,0),
(562,867,20,0),
(564,565,37,0),
(566,567,37,0),
(568,569,36,0),
(570,571,30,0),
(572,573,20,0),
(574,575,32,0),
(575,576,41,1),
(577,578,32,0),
(578,579,41,1),
(580,581,35,0),
(582,583,35,0),
(583,584,47,1),
(585,586,34,0),
(588,589,20,0),
(590,591,39,0),
(592,593,40,0),
(595,596,36,0),
(597,598,40,0),
(599,600,38,0),
(600,601,49,1),
(602,603,39,0),
(603,604,36,1),
(605,606,42,0),
(607,608,41,0),
(608,609,36,1),
(610,611,38,0),
(611,612,48,1),
(613,614,37,0),
(616,617,20,0),
(619,620,50,0),
(622,623,43,0),
(624,625,52,0),
(625,983,36,1),
(627,628,54,0),
(629,630,54,0),
(633,634,50,0),
(634,635,64,1),
(636,637,59,0),
(650,651,16,0),
(651,652,36,1),
(653,654,16,0),
(654,655,36,1),
(656,657,16,0),
(657,658,36,1),
(659,660,20,0),
(661,662,17,0),
(662,663,35,1),
(664,665,9,0),
(665,666,12,1),
(667,668,35,0),
(669,670,19,0),
(670,671,36,1),
(672,673,32,0),
(674,675,32,0),
(677,678,25,0),
(679,680,35,0),
(680,681,36,1),
(682,683,20,0),
(684,685,20,0),
(686,687,30,0),
(688,689,39,0),
(690,691,48,0),
(692,693,37,0),
(694,695,20,0),
(696,697,39,0),
(698,699,39,0),
(704,705,40,0),
(705,706,50,1),
(708,709,20,0),
(710,711,20,0),
(712,713,37,0),
(714,715,48,0),
(722,723,17,0),
(723,724,34,1),
(725,726,17,0),
(726,727,34,1),
(728,729,17,0),
(729,730,34,1),
(731,732,14,0),
(732,733,28,1),
(734,735,20,0),
(736,737,20,0),
(737,738,36,1),
(739,740,20,0),
(742,743,25,0),
(744,745,25,0),
(747,748,38,0),
(749,750,30,0),
(751,752,22,0),
(753,754,34,0),
(755,756,24,0),
(757,758,33,0),
(759,760,27,0),
(761,762,18,0),
(762,763,36,1),
(767,768,30,0),
(769,770,42,0),
(772,773,20,0),
(782,783,35,0),
(783,784,45,1),
(789,790,43,0),
(790,791,53,1),
(790,792,53,1),
(803,804,20,0),
(808,809,20,0),
(810,811,16,0),
(811,812,35,1),
(813,814,16,0),
(814,815,35,1),
(816,817,16,0),
(817,818,35,1),
(819,820,24,0),
(821,822,18,0),
(822,823,38,1),
(824,825,10,0),
(825,826,30,1),
(827,828,18,0),
(829,830,20,0),
(831,832,24,0),
(833,834,22,0),
(835,836,25,0),
(837,838,18,0),
(838,839,34,1),
(840,841,20,0),
(840,842,20,0),
(840,1011,20,0),
(843,844,36,0),
(846,847,26,0),
(848,849,30,0),
(850,851,28,0),
(852,853,20,0),
(854,855,20,0),
(856,857,32,0),
(857,858,42,1),
(859,860,32,0),
(860,861,42,1),
(868,869,20,0),
(872,873,20,0),
(878,879,34,0),
(884,1018,20,0),
(885,886,50,0),
(886,887,60,1),
(891,892,20,0),
(906,907,16,0),
(907,908,36,1),
(909,910,16,0),
(910,911,36,1),
(912,913,16,0),
(913,914,36,1),
(915,916,18,0),
(917,918,15,0),
(919,920,24,0),
(921,922,18,0),
(922,923,36,1),
(924,925,20,0),
(926,927,26,0),
(928,929,25,0),
(929,930,35,1),
(932,933,24,0),
(933,934,38,1),
(935,936,20,0),
(935,937,20,0),
(938,939,20,0),
(940,941,25,0),
(942,943,30,0),
(944,945,28,0),
(946,947,20,0),
(948,949,30,0),
(951,952,20,0),
(953,954,20,0),
(955,956,35,0),
(957,958,24,0),
(958,959,38,1),
(960,961,26,0),
(963,964,38,0),
(965,966,40,0),
(969,970,35,0),
(971,972,30,0),
(974,975,20,0),
(996,997,35,0),
(997,998,54,1),
(999,1000,20,0),
(1011,1019,36,1),
(1012,1013,20,0)
on conflict (from_id, to_id) do update set min_level = excluded.min_level, stage = excluded.stage;

-- custo em doces de uma evolução
create or replace function public.pokehub_evo_candy(p_stage int)
returns int language sql immutable set search_path = '' as $$ select case when p_stage = 0 then 15 else 30 end $$;
grant execute on function public.pokehub_evo_candy(int) to anon, authenticated;

-- evolui um Pokémon do PC. p_candy = true paga com doces (qualquer nível); false exige o nível
drop function if exists public.pokehub_evolve(uuid, text, bigint, int, boolean);
create function public.pokehub_evolve(p_profile uuid, p_secret text, p_catch bigint, p_to int, p_candy boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.pokehub_catches; e public.pokehub_evolutions; b public.pokehub_balls; v_cost int; v_cnt int; v_new boolean;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into c from public.pokehub_catches x where x.id = p_catch and x.profile_id = p_profile for update;
  if c.id is null then raise exception 'pokemon nao encontrado' using errcode = 'P0002'; end if;
  if c.form is not null then raise exception 'tem roupa' using errcode = 'P0001'; end if;
  select * into e from public.pokehub_evolutions x where x.from_id = c.species and x.to_id = p_to;
  if e.from_id is null then raise exception 'nao evolui assim' using errcode = 'P0001'; end if;
  v_cost := 0;
  if coalesce(p_candy, false) then
    v_cost := public.pokehub_evo_candy(e.stage);
    insert into public.pokehub_balls (profile_id) values (p_profile) on conflict (profile_id) do nothing;
    select * into b from public.pokehub_balls x where x.profile_id = p_profile for update;
    if b.candy < v_cost then raise exception 'doces insuficientes' using errcode = 'P0001', hint = b.candy::text; end if;
    update public.pokehub_balls x set candy = x.candy - v_cost where x.profile_id = p_profile;
  elsif c.level < e.min_level then
    raise exception 'nivel baixo' using errcode = 'P0001', hint = e.min_level::text;
  end if;
  v_new := not exists (select 1 from public.pokehub_catches x where x.profile_id = p_profile and x.species = p_to);
  update public.pokehub_catches x set species = p_to where x.id = p_catch;
  perform public.pokehub_team_refresh(p_profile);
  select count(distinct x.species) into v_cnt from public.pokehub_catches x where x.profile_id = p_profile;
  insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at) values (p_profile, 'safari', v_cnt, 0, now())
  on conflict (profile_id, game) do update set best = excluded.best, updated_at = now();
  perform public.pokehub_mission_bump(p_profile, 'evolve', 1);
  select * into b from public.pokehub_balls x where x.profile_id = p_profile;
  return jsonb_build_object('catch_id', p_catch, 'from', c.species, 'species', p_to, 'level', c.level, 'candy', coalesce(b.candy, 0), 'cost', v_cost, 'is_new', v_new);
end $$;

-- ============================================================================ MISSÕES
create table if not exists public.pokehub_mission_count (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  period text not null,            -- 'd:2026-12-13', 'w:2026-50' ou 'all' (total da vida)
  kind text not null,              -- 'catch', 'catch:water', 'shiny', 'battle_win', ...
  n int not null default 0,
  primary key (profile_id, period, kind)
);
create table if not exists public.pokehub_mission_claim (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  period text not null, code text not null, reward int not null default 0, claimed_at timestamptz not null default now(),
  primary key (profile_id, period, code)
);
create table if not exists public.pokehub_mission_meta (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  period text not null, skip text[] not null default '{}',
  primary key (profile_id, period)
);
alter table public.pokehub_mission_count enable row level security;
alter table public.pokehub_mission_claim enable row level security;
alter table public.pokehub_mission_meta enable row level security;
revoke all on public.pokehub_mission_count from anon, authenticated;
revoke all on public.pokehub_mission_claim from anon, authenticated;
revoke all on public.pokehub_mission_meta from anon, authenticated;

create or replace function public.pokehub_day_key() returns text language sql stable set search_path = '' as $$
  select 'd:' || to_char(public.pokehub_br_today(), 'YYYY-MM-DD') $$;
create or replace function public.pokehub_week_key() returns text language sql stable set search_path = '' as $$
  select 'w:' || to_char(public.pokehub_br_today(), 'IYYY-IW') $$;
-- próxima segunda-feira, meia-noite de Brasília
create or replace function public.pokehub_week_next() returns timestamptz language sql stable set search_path = '' as $$
  select ((date_trunc('week', public.pokehub_br_today()::timestamp) + interval '7 days')::timestamp) at time zone 'America/Sao_Paulo' $$;

create or replace function public.pokehub_type_pt(t text) returns text language sql immutable set search_path = '' as $$
  select case t when 'normal' then 'Normal' when 'fighting' then 'Lutador' when 'flying' then 'Voador' when 'poison' then 'Venenoso'
    when 'ground' then 'Terrestre' when 'rock' then 'Pedra' when 'bug' then 'Inseto' when 'ghost' then 'Fantasma' when 'steel' then 'Aço'
    when 'fire' then 'Fogo' when 'water' then 'Água' when 'grass' then 'Planta' when 'electric' then 'Elétrico' when 'psychic' then 'Psíquico'
    when 'ice' then 'Gelo' when 'dragon' then 'Dragão' when 'dark' then 'Sombrio' when 'fairy' then 'Fada' else t end $$;

-- uso interno: soma n a um contador no dia, na semana e no total
create or replace function public.pokehub_mission_bump(p_profile uuid, p_kind text, p_n int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_profile is null or p_n is null or p_n <= 0 then return; end if;
  insert into public.pokehub_mission_count as m (profile_id, period, kind, n)
  values (p_profile, public.pokehub_day_key(), p_kind, p_n), (p_profile, public.pokehub_week_key(), p_kind, p_n), (p_profile, 'all', p_kind, p_n)
  on conflict (profile_id, period, kind) do update set n = m.n + excluded.n;
end $$;
revoke all on function public.pokehub_mission_bump(uuid, text, int) from public, anon, authenticated;

-- catálogo: per 'd' (diária) ou 'w' (semanal); kind 'catch:*' recebe um tipo sorteado
create or replace function public.pokehub_mission_pool()
returns table (code text, per text, kind text, goal int, reward int, label text)
language sql immutable set search_path = '' as $$
  select * from (values
    ('d_catch',   'd', 'catch',       5,   60, 'Capture {n} Pokémon'),
    ('d_type',    'd', 'catch:*',     3,   80, 'Capture {n} Pokémon do tipo {t}'),
    ('d_battle',  'd', 'battle_win',  2,   60, 'Vença {n} partidas livres da Batalha de cartas'),
    ('d_quiz',    'd', 'quiz',       10,   50, 'Acerte {n} no "Quem é esse Pokémon?"'),
    ('d_garden',  'd', 'garden_win', 30,   70, 'Vença {n} hordas no Jardim'),
    ('d_duel',    'd', 'duel_win',    1,   60, 'Vença {n} duelo contra outro treinador'),
    ('d_fuga',    'd', 'fuga',        2,   50, 'Jogue {n} partidas do Safari fujão'),
    ('d_tower',   'd', 'tower_floor', 3,   70, 'Suba {n} andares na Torre de Batalha'),
    ('d_evolve',  'd', 'evolve',      1,   80, 'Evolua {n} Pokémon'),
    ('w_catch',   'w', 'catch',      40,  400, 'Capture {n} Pokémon'),
    ('w_type',    'w', 'catch:*',    15,  450, 'Capture {n} Pokémon do tipo {t}'),
    ('w_shiny',   'w', 'shiny',       1,  500, 'Capture {n} Pokémon brilhante'),
    ('w_garden',  'w', 'garden_win',300,  400, 'Vença {n} hordas no Jardim'),
    ('w_duel',    'w', 'duel_win',    8,  400, 'Vença {n} duelos contra outros treinadores'),
    ('w_battle',  'w', 'battle_win', 12,  350, 'Vença {n} partidas livres da Batalha de cartas'),
    ('w_tower',   'w', 'tower_floor',20,  450, 'Suba {n} andares na Torre de Batalha'),
    ('w_evolve',  'w', 'evolve',      5,  450, 'Evolua {n} Pokémon'),
    ('w_trade',   'w', 'trade',       1,  300, 'Faça {n} troca com outro treinador'),
    ('w_gym',     'w', 'gym',         1,  300, 'Conquiste {n} insígnia de ginásio nova')
  ) as x(code, per, kind, goal, reward, label)
$$;

-- missões ativas do treinador (3 diárias + 3 semanais), com progresso
create or replace function public.pokehub_missions_of(p_profile uuid)
returns table (code text, per text, period text, kind text, goal int, reward int, label text, progress int, claimed boolean)
language plpgsql stable security definer set search_path = '' as $$
declare v_d text := public.pokehub_day_key(); v_w text := public.pokehub_week_key();
begin
  return query
  with pool as (
    select m.*, case when m.per = 'd' then v_d else v_w end as pk from public.pokehub_mission_pool() m),
  ok as (   -- missões trocadas saem do sorteio
    select p.* from pool p
    where not exists (select 1 from public.pokehub_mission_meta mm where mm.profile_id = p_profile and mm.period = p.pk and p.code = any(mm.skip))),
  ranked as (
    select o.*, row_number() over (partition by o.per order by md5(p_profile::text || o.pk || o.code)) as rn from ok o),
  pick as (
    select r.code, r.per, r.pk, r.goal, r.reward, r.label,
      case when r.kind = 'catch:*' then 'catch:' || (array['water','grass','fire','bug','normal','poison','flying','psychic','rock','ground','electric','fighting'])
        [1 + get_byte(decode(md5(p_profile::text || r.pk || r.code || 't'), 'hex'), 0) % 12] else r.kind end as k
    from ranked r where r.rn <= 3)
  select p.code, p.per, p.pk, p.k, p.goal, p.reward,
    replace(replace(p.label, '{n}', p.goal::text), '{t}', public.pokehub_type_pt(split_part(p.k, ':', 2))),
    least(p.goal, coalesce((select mc.n from public.pokehub_mission_count mc where mc.profile_id = p_profile and mc.period = p.pk and mc.kind = p.k), 0)),
    exists (select 1 from public.pokehub_mission_claim cl where cl.profile_id = p_profile and cl.period = p.pk and cl.code = p.code)
  from pick p order by p.per, p.code;
end $$;
revoke all on function public.pokehub_missions_of(uuid) from public, anon, authenticated;

create or replace function public.pokehub_missions_json(p_profile uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb; v_d text := public.pokehub_day_key(); v_w text := public.pokehub_week_key();
begin
  select coalesce(jsonb_agg(jsonb_build_object('code', m.code, 'per', m.per, 'kind', m.kind, 'goal', m.goal, 'reward', m.reward,
    'label', m.label, 'progress', m.progress, 'claimed', m.claimed)), '[]'::jsonb) into v from public.pokehub_missions_of(p_profile) m;
  return jsonb_build_object('missions', v,
    'bonus_d', jsonb_build_object('reward', 100, 'claimed', exists (select 1 from public.pokehub_mission_claim c where c.profile_id = p_profile and c.period = v_d and c.code = 'bonus')),
    'bonus_w', jsonb_build_object('reward', 500, 'claimed', exists (select 1 from public.pokehub_mission_claim c where c.profile_id = p_profile and c.period = v_w and c.code = 'bonus')),
    'swap_d', not exists (select 1 from public.pokehub_mission_meta x where x.profile_id = p_profile and x.period = v_d and cardinality(x.skip) > 0),
    'swap_w', not exists (select 1 from public.pokehub_mission_meta x where x.profile_id = p_profile and x.period = v_w and cardinality(x.skip) > 0),
    'day_ends', public.pokehub_br_next(), 'week_ends', public.pokehub_week_next(),
    'done_total', coalesce((select x.n from public.pokehub_mission_count x where x.profile_id = p_profile and x.period = 'all' and x.kind = 'mission'), 0),
    'coins', (select w.coins from public.pokehub_wallet w where w.profile_id = p_profile), 'server_now', now());
end $$;
revoke all on function public.pokehub_missions_json(uuid) from public, anon, authenticated;

drop function if exists public.pokehub_missions(uuid, text);
create function public.pokehub_missions(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_wallet_lock(p_profile);
  return public.pokehub_missions_json(p_profile);
end $$;

-- resgata uma missão concluída (p_code) ou o bônus ('bonus_d' / 'bonus_w')
drop function if exists public.pokehub_mission_claim(uuid, text, text);
create function public.pokehub_mission_claim(p_profile uuid, p_secret text, p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare m record; v_gain int := 0; v_per text; v_pk text; v_done int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_code in ('bonus_d', 'bonus_w') then
    v_per := right(p_code, 1); v_pk := case when v_per = 'd' then public.pokehub_day_key() else public.pokehub_week_key() end;
    select count(*) into v_done from public.pokehub_missions_of(p_profile) x where x.per = v_per and x.claimed;
    if v_done < 3 then raise exception 'faltam missoes' using errcode = 'P0001'; end if;
    v_gain := case when v_per = 'd' then 100 else 500 end;
    insert into public.pokehub_mission_claim (profile_id, period, code, reward) values (p_profile, v_pk, 'bonus', v_gain) on conflict do nothing;
    if not found then raise exception 'ja resgatada' using errcode = 'P0001'; end if;
  else
    select * into m from public.pokehub_missions_of(p_profile) x where x.code = p_code;
    if m.code is null then raise exception 'missao invalida' using errcode = 'P0001'; end if;
    if m.claimed then raise exception 'ja resgatada' using errcode = 'P0001'; end if;
    if m.progress < m.goal then raise exception 'missao incompleta' using errcode = 'P0001'; end if;
    insert into public.pokehub_mission_claim (profile_id, period, code, reward) values (p_profile, m.period, m.code, m.reward);
    v_gain := m.reward;
    perform public.pokehub_mission_bump(p_profile, 'mission', 1);
  end if;
  perform public.pokehub_coins_add(p_profile, v_gain);
  return public.pokehub_missions_json(p_profile) || jsonb_build_object('gained', v_gain);
end $$;

-- troca uma missão ainda não resgatada por outra (1 por dia e 1 por semana)
drop function if exists public.pokehub_mission_swap(uuid, text, text);
create function public.pokehub_mission_swap(p_profile uuid, p_secret text, p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare m record;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into m from public.pokehub_missions_of(p_profile) x where x.code = p_code;
  if m.code is null then raise exception 'missao invalida' using errcode = 'P0001'; end if;
  if m.claimed then raise exception 'ja resgatada' using errcode = 'P0001'; end if;
  if exists (select 1 from public.pokehub_mission_meta x where x.profile_id = p_profile and x.period = m.period and cardinality(x.skip) > 0) then
    raise exception 'ja trocou' using errcode = 'P0001';
  end if;
  insert into public.pokehub_mission_meta as x (profile_id, period, skip) values (p_profile, m.period, array[m.code])
  on conflict (profile_id, period) do update set skip = x.skip || excluded.skip;
  return public.pokehub_missions_json(p_profile);
end $$;

-- ---------------------------------------------------------------------------- gatilhos de progresso
-- capturas (Captura, Jardim, ovo): total, por tipo e brilhantes
create or replace function public.pokehub_mission_on_catch()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_t1 text; v_t2 text;
begin
  select s.t1, s.t2 into v_t1, v_t2 from public.pokehub_species s where s.id = new.species;
  perform public.pokehub_mission_bump(new.profile_id, 'catch', 1);
  if v_t1 is not null then perform public.pokehub_mission_bump(new.profile_id, 'catch:' || v_t1, 1); end if;
  if v_t2 is not null then perform public.pokehub_mission_bump(new.profile_id, 'catch:' || v_t2, 1); end if;
  if new.shiny then perform public.pokehub_mission_bump(new.profile_id, 'shiny', 1); end if;
  return null;
end $$;
revoke all on function public.pokehub_mission_on_catch() from public, anon, authenticated;
drop trigger if exists pokehub_mission_on_catch on public.pokehub_catches;
create trigger pokehub_mission_on_catch after insert on public.pokehub_catches for each row execute function public.pokehub_mission_on_catch();

-- carteira: vitória na batalha livre (a partida fecha depois de 15 s) e acerto no "Quem é?"
create or replace function public.pokehub_mission_on_wallet()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.battle_started_at is not null and new.battle_started_at is null
     and now() - old.battle_started_at between interval '15 seconds' and interval '3 hours' then
    perform public.pokehub_mission_bump(new.profile_id, 'battle_win', 1);
  end if;
  if new.last_quiz_at is not null and new.last_quiz_at is distinct from old.last_quiz_at then
    perform public.pokehub_mission_bump(new.profile_id, 'quiz', 1);
  end if;
  return null;
end $$;
revoke all on function public.pokehub_mission_on_wallet() from public, anon, authenticated;
drop trigger if exists pokehub_mission_on_wallet on public.pokehub_wallet;
create trigger pokehub_mission_on_wallet after update on public.pokehub_wallet for each row execute function public.pokehub_mission_on_wallet();

-- duelo vencido: missão e +15 XP para os 5 do time do desafiante
create or replace function public.pokehub_mission_on_duel()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.result = 'vitoria' and old.result is distinct from 'vitoria' then
    perform public.pokehub_mission_bump(new.challenger, 'duel_win', 1);
    perform public.pokehub_xp_add((select t.catches from public.pokehub_teams t where t.profile_id = new.challenger), 15);
  end if;
  return null;
end $$;
revoke all on function public.pokehub_mission_on_duel() from public, anon, authenticated;
drop trigger if exists pokehub_mission_on_duel on public.pokehub_duels;
create trigger pokehub_mission_on_duel after update on public.pokehub_duels for each row execute function public.pokehub_mission_on_duel();

-- Jardim: hordas vencidas
create or replace function public.pokehub_mission_on_garden()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.wins > old.wins then perform public.pokehub_mission_bump(new.profile_id, 'garden_win', new.wins - old.wins); end if;
  if new.total_waves > old.total_waves then
    perform public.pokehub_mission_bump(new.profile_id, 'garden_wave', new.total_waves - old.total_waves);
  end if;
  return null;
end $$;
revoke all on function public.pokehub_mission_on_garden() from public, anon, authenticated;
drop trigger if exists pokehub_mission_on_garden on public.pokehub_garden;
create trigger pokehub_mission_on_garden after update on public.pokehub_garden for each row execute function public.pokehub_mission_on_garden();

-- insígnia nova
create or replace function public.pokehub_mission_on_badge()
returns trigger language plpgsql security definer set search_path = '' as $$
begin perform public.pokehub_mission_bump(new.profile_id, 'gym', 1); return null; end $$;
revoke all on function public.pokehub_mission_on_badge() from public, anon, authenticated;
drop trigger if exists pokehub_mission_on_badge on public.pokehub_badges;
create trigger pokehub_mission_on_badge after insert on public.pokehub_badges for each row execute function public.pokehub_mission_on_badge();

-- Safari fujão: partida terminada
create or replace function public.pokehub_mission_on_fuga()
returns trigger language plpgsql security definer set search_path = '' as $$
begin if new.runs > old.runs then perform public.pokehub_mission_bump(new.profile_id, 'fuga', new.runs - old.runs); end if; return null; end $$;
revoke all on function public.pokehub_mission_on_fuga() from public, anon, authenticated;
drop trigger if exists pokehub_mission_on_fuga on public.pokehub_fuga;
create trigger pokehub_mission_on_fuga after update on public.pokehub_fuga for each row execute function public.pokehub_mission_on_fuga();

-- título da Liga
create or replace function public.pokehub_mission_on_hall()
returns trigger language plpgsql security definer set search_path = '' as $$
begin perform public.pokehub_mission_bump(new.profile_id, 'league', 1); return null; end $$;
revoke all on function public.pokehub_mission_on_hall() from public, anon, authenticated;
drop trigger if exists pokehub_mission_on_hall on public.pokehub_hall;
create trigger pokehub_mission_on_hall after insert on public.pokehub_hall for each row execute function public.pokehub_mission_on_hall();

-- permissões
revoke all on function public.pokehub_evolve(uuid, text, bigint, int, boolean) from public;
revoke all on function public.pokehub_missions(uuid, text) from public;
revoke all on function public.pokehub_mission_claim(uuid, text, text) from public;
revoke all on function public.pokehub_mission_swap(uuid, text, text) from public;
grant execute on function public.pokehub_evolve(uuid, text, bigint, int, boolean) to anon, authenticated;
grant execute on function public.pokehub_missions(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_mission_claim(uuid, text, text) to anon, authenticated;
grant execute on function public.pokehub_mission_swap(uuid, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
