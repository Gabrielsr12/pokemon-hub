-- POKE HUB 0019: mapa em side-scrolling + Jardim idle (dezembro de 2026)
-- Rode no SQL Editor depois do 0018. Pode ser rodado de novo sem problema.
--
-- 1) Mapa: agora é uma rua só, andando para a esquerda e para a direita. A posição salva vira x em pixels
--    (0 a 4000) com y = 99. Posições antigas (y de 0 a 41) continuam válidas para sites velhos.
-- 2) Jardim (fim do mapa): evento idle de captura.
--    * Para começar precisa do time de 5 Pokémon da Batalha contra amigos (pokehub_teams) e de pelo menos 1 Poké Bola.
--    * O evento dura 12 horas a partir do início, ou até as Poké Bolas acabarem (as mesmas bolas da Captura).
--      Depois disso dá para começar outro na hora, desde que tenha bolas.
--    * Hordas de 1 Pokémon selvagem por vez (mesmo sorteio da Captura: comuns aparecem mais, brilhante 1 em 256).
--      A batalha é simulada AQUI no banco, golpe a golpe: dano pelo total de atributos (BST) dos dois lados,
--      vantagem de tipo da tabela oficial, crítico 1/16. O site só mostra o registro que o banco devolve.
--    * Vencendo, até 3 Poké Bolas automáticas (Poké → Great → Ultra, nessa ordem). Chance por bola =
--      regra da Captura (1,35 x (4% + 21% x taxa/255)) x bola (Great 1,5, Ultra 2) x 1,5 (Pokémon enfraquecido),
--      no máximo 95%. Brilhante sempre fica na primeira bola. Capturado vai para o PC (paga moedas como sempre).
--    * O HP do time fica salvo entre as hordas. Se os 5 desmaiarem, o Jardim para até o treinador passar no
--      Centro Pokémon (pokehub_garden_heal), que cura todos e pega o time atual de novo.
--    * Uma horda a cada 8 segundos no mínimo (o banco recusa antes disso).

-- ============================================================================ MAPA: posição na rua
alter table public.pokehub_town drop constraint if exists pokehub_town_x_check;
alter table public.pokehub_town add constraint pokehub_town_x_check check (x between 0 and 4000);
alter table public.pokehub_town drop constraint if exists pokehub_town_y_check;
alter table public.pokehub_town add constraint pokehub_town_y_check check (y between 0 and 99);

drop function if exists public.pokehub_town_save(uuid, text, int, int, int, int);
create function public.pokehub_town_save(p_profile uuid, p_secret text, p_x int, p_y int, p_dir int, p_skin int)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_x is null or p_y is null
     or not ((p_y = 99 and p_x between 0 and 4000) or (p_y between 0 and 41 and p_x between 0 and 51)) then
    raise exception 'posicao invalida' using errcode = '22023';
  end if;
  insert into public.pokehub_town as t (profile_id, x, y, dir, skin)
  values (p_profile, p_x, p_y, coalesce(p_dir, 0) % 4, coalesce(p_skin, 0) % 6)
  on conflict (profile_id) do update set x = excluded.x, y = excluded.y, dir = excluded.dir, skin = excluded.skin, updated_at = now();
end $$;
revoke all on function public.pokehub_town_save(uuid, text, int, int, int, int) from public;
grant execute on function public.pokehub_town_save(uuid, text, int, int, int, int) to anon, authenticated;

-- ============================================================================ ATRIBUTOS E TIPOS
alter table public.pokehub_species add column if not exists bst int;
alter table public.pokehub_species add column if not exists t1 text;
alter table public.pokehub_species add column if not exists t2 text;

create table if not exists public.pokehub_type_chart (
  atk text not null, def text not null, mult numeric not null,
  primary key (atk, def)
);
alter table public.pokehub_type_chart enable row level security;
drop policy if exists "tabela de tipos visivel" on public.pokehub_type_chart;
create policy "tabela de tipos visivel" on public.pokehub_type_chart for select to anon, authenticated using (true);
revoke all on public.pokehub_type_chart from anon, authenticated;
grant select on public.pokehub_type_chart to anon, authenticated;

update public.pokehub_species s set bst = v.bst, t1 = v.t1, t2 = v.t2 from (values
(1,318,'grass','poison'), (2,405,'grass','poison'), (3,525,'grass','poison'), (4,309,'fire',null), (5,405,'fire',null), (6,534,'fire','flying'), (7,314,'water',null), (8,405,'water',null),
(9,530,'water',null), (10,195,'bug',null), (11,205,'bug',null), (12,395,'bug','flying'), (13,195,'bug','poison'), (14,205,'bug','poison'), (15,395,'bug','poison'), (16,251,'normal','flying'),
(17,349,'normal','flying'), (18,479,'normal','flying'), (19,253,'normal',null), (20,413,'normal',null), (21,262,'normal','flying'), (22,442,'normal','flying'), (23,288,'poison',null), (24,448,'poison',null),
(25,320,'electric',null), (26,485,'electric',null), (27,300,'ground',null), (28,450,'ground',null), (29,275,'poison',null), (30,365,'poison',null), (31,505,'poison','ground'), (32,273,'poison',null),
(33,365,'poison',null), (34,505,'poison','ground'), (35,323,'fairy',null), (36,483,'fairy',null), (37,299,'fire',null), (38,505,'fire',null), (39,270,'normal','fairy'), (40,435,'normal','fairy'),
(41,245,'poison','flying'), (42,455,'poison','flying'), (43,320,'grass','poison'), (44,395,'grass','poison'), (45,490,'grass','poison'), (46,285,'bug','grass'), (47,405,'bug','grass'), (48,305,'bug','poison'),
(49,450,'bug','poison'), (50,265,'ground',null), (51,425,'ground',null), (52,290,'normal',null), (53,440,'normal',null), (54,320,'water',null), (55,500,'water',null), (56,305,'fighting',null),
(57,455,'fighting',null), (58,350,'fire',null), (59,555,'fire',null), (60,300,'water',null), (61,385,'water',null), (62,510,'water','fighting'), (63,310,'psychic',null), (64,400,'psychic',null),
(65,500,'psychic',null), (66,305,'fighting',null), (67,405,'fighting',null), (68,505,'fighting',null), (69,300,'grass','poison'), (70,390,'grass','poison'), (71,490,'grass','poison'), (72,335,'water','poison'),
(73,515,'water','poison'), (74,300,'rock','ground'), (75,390,'rock','ground'), (76,495,'rock','ground'), (77,410,'fire',null), (78,500,'fire',null), (79,315,'water','psychic'), (80,490,'water','psychic'),
(81,325,'electric','steel'), (82,465,'electric','steel'), (83,377,'normal','flying'), (84,310,'normal','flying'), (85,470,'normal','flying'), (86,325,'water',null), (87,475,'water','ice'), (88,325,'poison',null),
(89,500,'poison',null), (90,305,'water',null), (91,525,'water','ice'), (92,310,'ghost','poison'), (93,405,'ghost','poison'), (94,500,'ghost','poison'), (95,385,'rock','ground'), (96,328,'psychic',null),
(97,483,'psychic',null), (98,325,'water',null), (99,475,'water',null), (100,330,'electric',null), (101,490,'electric',null), (102,325,'grass','psychic'), (103,530,'grass','psychic'), (104,320,'ground',null),
(105,425,'ground',null), (106,455,'fighting',null), (107,455,'fighting',null), (108,385,'normal',null), (109,340,'poison',null), (110,490,'poison',null), (111,345,'ground','rock'), (112,485,'ground','rock'),
(113,450,'normal',null), (114,435,'grass',null), (115,490,'normal',null), (116,295,'water',null), (117,440,'water',null), (118,320,'water',null), (119,450,'water',null), (120,340,'water',null),
(121,520,'water','psychic'), (122,460,'psychic','fairy'), (123,500,'bug','flying'), (124,455,'ice','psychic'), (125,490,'electric',null), (126,495,'fire',null), (127,500,'bug',null), (128,490,'normal',null),
(129,200,'water',null), (130,540,'water','flying'), (131,535,'water','ice'), (132,288,'normal',null), (133,325,'normal',null), (134,525,'water',null), (135,525,'electric',null), (136,525,'fire',null),
(137,395,'normal',null), (138,355,'rock','water'), (139,495,'rock','water'), (140,355,'rock','water'), (141,495,'rock','water'), (142,515,'rock','flying'), (143,540,'normal',null), (144,580,'ice','flying'),
(145,580,'electric','flying'), (146,580,'fire','flying'), (147,300,'dragon',null), (148,420,'dragon',null), (149,600,'dragon','flying'), (150,680,'psychic',null), (151,600,'psychic',null), (152,318,'grass',null),
(153,405,'grass',null), (154,525,'grass',null), (155,309,'fire',null), (156,405,'fire',null), (157,534,'fire',null), (158,314,'water',null), (159,405,'water',null), (160,530,'water',null),
(161,215,'normal',null), (162,415,'normal',null), (163,262,'normal','flying'), (164,452,'normal','flying'), (165,265,'bug','flying'), (166,390,'bug','flying'), (167,250,'bug','poison'), (168,400,'bug','poison'),
(169,535,'poison','flying'), (170,330,'water','electric'), (171,460,'water','electric'), (172,205,'electric',null), (173,218,'fairy',null), (174,210,'normal','fairy'), (175,245,'fairy',null), (176,405,'fairy','flying'),
(177,320,'psychic','flying'), (178,470,'psychic','flying'), (179,280,'electric',null), (180,365,'electric',null), (181,510,'electric',null), (182,490,'grass',null), (183,250,'water','fairy'), (184,420,'water','fairy'),
(185,410,'rock',null), (186,500,'water',null), (187,250,'grass','flying'), (188,340,'grass','flying'), (189,460,'grass','flying'), (190,360,'normal',null), (191,180,'grass',null), (192,425,'grass',null),
(193,390,'bug','flying'), (194,210,'water','ground'), (195,430,'water','ground'), (196,525,'psychic',null), (197,525,'dark',null), (198,405,'dark','flying'), (199,490,'water','psychic'), (200,435,'ghost',null),
(201,336,'psychic',null), (202,405,'psychic',null), (203,455,'normal','psychic'), (204,290,'bug',null), (205,465,'bug','steel'), (206,415,'normal',null), (207,430,'ground','flying'), (208,510,'steel','ground'),
(209,300,'fairy',null), (210,450,'fairy',null), (211,440,'water','poison'), (212,500,'bug','steel'), (213,505,'bug','rock'), (214,500,'bug','fighting'), (215,430,'dark','ice'), (216,330,'normal',null),
(217,500,'normal',null), (218,250,'fire',null), (219,430,'fire','rock'), (220,250,'ice','ground'), (221,450,'ice','ground'), (222,410,'water','rock'), (223,300,'water',null), (224,480,'water',null),
(225,330,'ice','flying'), (226,485,'water','flying'), (227,465,'steel','flying'), (228,330,'dark','fire'), (229,500,'dark','fire'), (230,540,'water','dragon'), (231,330,'ground',null), (232,500,'ground',null),
(233,515,'normal',null), (234,465,'normal',null), (235,250,'normal',null), (236,210,'fighting',null), (237,455,'fighting',null), (238,305,'ice','psychic'), (239,360,'electric',null), (240,365,'fire',null),
(241,490,'normal',null), (242,540,'normal',null), (243,580,'electric',null), (244,580,'fire',null), (245,580,'water',null), (246,300,'rock','ground'), (247,410,'rock','ground'), (248,600,'rock','dark'),
(249,680,'psychic','flying'), (250,680,'fire','flying'), (251,600,'psychic','grass'), (252,310,'grass',null), (253,405,'grass',null), (254,530,'grass',null), (255,310,'fire',null), (256,405,'fire','fighting'),
(257,530,'fire','fighting'), (258,310,'water',null), (259,405,'water','ground'), (260,535,'water','ground'), (261,220,'dark',null), (262,420,'dark',null), (263,240,'normal',null), (264,420,'normal',null),
(265,195,'bug',null), (266,205,'bug',null), (267,395,'bug','flying'), (268,205,'bug',null), (269,385,'bug','poison'), (270,220,'water','grass'), (271,340,'water','grass'), (272,480,'water','grass'),
(273,220,'grass',null), (274,340,'grass','dark'), (275,480,'grass','dark'), (276,270,'normal','flying'), (277,455,'normal','flying'), (278,270,'water','flying'), (279,440,'water','flying'), (280,198,'psychic','fairy'),
(281,278,'psychic','fairy'), (282,518,'psychic','fairy'), (283,269,'bug','water'), (284,454,'bug','flying'), (285,295,'grass',null), (286,460,'grass','fighting'), (287,280,'normal',null), (288,440,'normal',null),
(289,670,'normal',null), (290,266,'bug','ground'), (291,456,'bug','flying'), (292,236,'bug','ghost'), (293,240,'normal',null), (294,360,'normal',null), (295,490,'normal',null), (296,237,'fighting',null),
(297,474,'fighting',null), (298,190,'normal','fairy'), (299,375,'rock',null), (300,260,'normal',null), (301,400,'normal',null), (302,380,'dark','ghost'), (303,380,'steel','fairy'), (304,330,'steel','rock'),
(305,430,'steel','rock'), (306,530,'steel','rock'), (307,280,'fighting','psychic'), (308,410,'fighting','psychic'), (309,295,'electric',null), (310,475,'electric',null), (311,405,'electric',null), (312,405,'electric',null),
(313,430,'bug',null), (314,430,'bug',null), (315,400,'grass','poison'), (316,302,'poison',null), (317,467,'poison',null), (318,305,'water','dark'), (319,460,'water','dark'), (320,400,'water',null),
(321,500,'water',null), (322,305,'fire','ground'), (323,460,'fire','ground'), (324,470,'fire',null), (325,330,'psychic',null), (326,470,'psychic',null), (327,360,'normal',null), (328,290,'ground',null),
(329,340,'ground','dragon'), (330,520,'ground','dragon'), (331,335,'grass',null), (332,475,'grass','dark'), (333,310,'normal','flying'), (334,490,'dragon','flying'), (335,458,'normal',null), (336,458,'poison',null),
(337,460,'rock','psychic'), (338,460,'rock','psychic'), (339,288,'water','ground'), (340,468,'water','ground'), (341,308,'water',null), (342,468,'water','dark'), (343,300,'ground','psychic'), (344,500,'ground','psychic'),
(345,355,'rock','grass'), (346,495,'rock','grass'), (347,355,'rock','bug'), (348,495,'rock','bug'), (349,200,'water',null), (350,540,'water',null), (351,420,'normal',null), (352,440,'normal',null),
(353,295,'ghost',null), (354,455,'ghost',null), (355,295,'ghost',null), (356,455,'ghost',null), (357,460,'grass','flying'), (358,455,'psychic',null), (359,465,'dark',null), (360,260,'psychic',null),
(361,300,'ice',null), (362,480,'ice',null), (363,290,'ice','water'), (364,410,'ice','water'), (365,530,'ice','water'), (366,345,'water',null), (367,485,'water',null), (368,485,'water',null),
(369,485,'water','rock'), (370,330,'water',null), (371,300,'dragon',null), (372,420,'dragon',null), (373,600,'dragon','flying'), (374,300,'steel','psychic'), (375,420,'steel','psychic'), (376,600,'steel','psychic'),
(377,580,'rock',null), (378,580,'ice',null), (379,580,'steel',null), (380,600,'dragon','psychic'), (381,600,'dragon','psychic'), (382,670,'water',null), (383,670,'ground',null), (384,680,'dragon','flying'),
(385,600,'steel','psychic'), (386,600,'psychic',null), (387,318,'grass',null), (388,405,'grass',null), (389,525,'grass','ground'), (390,309,'fire',null), (391,405,'fire','fighting'), (392,534,'fire','fighting'),
(393,314,'water',null), (394,405,'water',null), (395,530,'water','steel'), (396,245,'normal','flying'), (397,340,'normal','flying'), (398,485,'normal','flying'), (399,250,'normal',null), (400,410,'normal','water'),
(401,194,'bug',null), (402,384,'bug',null), (403,263,'electric',null), (404,363,'electric',null), (405,523,'electric',null), (406,280,'grass','poison'), (407,515,'grass','poison'), (408,350,'rock',null),
(409,495,'rock',null), (410,350,'rock','steel'), (411,495,'rock','steel'), (412,224,'bug',null), (413,424,'bug','grass'), (414,424,'bug','flying'), (415,244,'bug','flying'), (416,474,'bug','flying'),
(417,405,'electric',null), (418,330,'water',null), (419,495,'water',null), (420,275,'grass',null), (421,450,'grass',null), (422,325,'water',null), (423,475,'water','ground'), (424,482,'normal',null),
(425,348,'ghost','flying'), (426,498,'ghost','flying'), (427,350,'normal',null), (428,480,'normal',null), (429,495,'ghost',null), (430,505,'dark','flying'), (431,310,'normal',null), (432,452,'normal',null),
(433,285,'psychic',null), (434,329,'poison','dark'), (435,479,'poison','dark'), (436,300,'steel','psychic'), (437,500,'steel','psychic'), (438,290,'rock',null), (439,310,'psychic','fairy'), (440,220,'normal',null),
(441,411,'normal','flying'), (442,485,'ghost','dark'), (443,300,'dragon','ground'), (444,410,'dragon','ground'), (445,600,'dragon','ground'), (446,390,'normal',null), (447,285,'fighting',null), (448,525,'fighting','steel'),
(449,330,'ground',null), (450,525,'ground',null), (451,330,'poison','bug'), (452,500,'poison','dark'), (453,300,'poison','fighting'), (454,490,'poison','fighting'), (455,454,'grass',null), (456,330,'water',null),
(457,460,'water',null), (458,345,'water','flying'), (459,334,'grass','ice'), (460,494,'grass','ice'), (461,510,'dark','ice'), (462,535,'electric','steel'), (463,515,'normal',null), (464,535,'ground','rock'),
(465,535,'grass',null), (466,540,'electric',null), (467,540,'fire',null), (468,545,'fairy','flying'), (469,515,'bug','flying'), (470,525,'grass',null), (471,525,'ice',null), (472,510,'ground','flying'),
(473,530,'ice','ground'), (474,535,'normal',null), (475,518,'psychic','fighting'), (476,525,'rock','steel'), (477,525,'ghost',null), (478,480,'ice','ghost'), (479,440,'electric','ghost'), (480,580,'psychic',null),
(481,580,'psychic',null), (482,580,'psychic',null), (483,680,'steel','dragon'), (484,680,'water','dragon'), (485,600,'fire','steel'), (486,670,'normal',null), (487,680,'ghost','dragon'), (488,580,'psychic',null),
(489,480,'water',null), (490,600,'water',null), (491,600,'dark',null), (492,600,'grass',null), (493,720,'normal',null), (494,600,'psychic','fire'), (495,308,'grass',null), (496,413,'grass',null),
(497,528,'grass',null), (498,308,'fire',null), (499,418,'fire','fighting'), (500,528,'fire','fighting'), (501,308,'water',null), (502,413,'water',null), (503,528,'water',null), (504,255,'normal',null),
(505,420,'normal',null), (506,275,'normal',null), (507,370,'normal',null), (508,500,'normal',null), (509,281,'dark',null), (510,446,'dark',null), (511,316,'grass',null), (512,498,'grass',null),
(513,316,'fire',null), (514,498,'fire',null), (515,316,'water',null), (516,498,'water',null), (517,292,'psychic',null), (518,487,'psychic',null), (519,264,'normal','flying'), (520,358,'normal','flying'),
(521,488,'normal','flying'), (522,295,'electric',null), (523,497,'electric',null), (524,280,'rock',null), (525,390,'rock',null), (526,515,'rock',null), (527,323,'psychic','flying'), (528,425,'psychic','flying'),
(529,328,'ground',null), (530,508,'ground','steel'), (531,445,'normal',null), (532,305,'fighting',null), (533,405,'fighting',null), (534,505,'fighting',null), (535,294,'water',null), (536,384,'water','ground'),
(537,509,'water','ground'), (538,465,'fighting',null), (539,465,'fighting',null), (540,310,'bug','grass'), (541,380,'bug','grass'), (542,500,'bug','grass'), (543,260,'bug','poison'), (544,360,'bug','poison'),
(545,485,'bug','poison'), (546,280,'grass','fairy'), (547,480,'grass','fairy'), (548,280,'grass',null), (549,480,'grass',null), (550,460,'water',null), (551,292,'ground','dark'), (552,351,'ground','dark'),
(553,519,'ground','dark'), (554,315,'fire',null), (555,480,'fire',null), (556,461,'grass',null), (557,325,'bug','rock'), (558,485,'bug','rock'), (559,348,'dark','fighting'), (560,488,'dark','fighting'),
(561,490,'psychic','flying'), (562,303,'ghost',null), (563,483,'ghost',null), (564,355,'water','rock'), (565,495,'water','rock'), (566,401,'rock','flying'), (567,567,'rock','flying'), (568,329,'poison',null),
(569,474,'poison',null), (570,330,'dark',null), (571,510,'dark',null), (572,300,'normal',null), (573,470,'normal',null), (574,290,'psychic',null), (575,390,'psychic',null), (576,490,'psychic',null),
(577,290,'psychic',null), (578,370,'psychic',null), (579,490,'psychic',null), (580,305,'water','flying'), (581,473,'water','flying'), (582,305,'ice',null), (583,395,'ice',null), (584,535,'ice',null),
(585,335,'normal','grass'), (586,475,'normal','grass'), (587,428,'electric','flying'), (588,315,'bug',null), (589,495,'bug','steel'), (590,294,'grass','poison'), (591,464,'grass','poison'), (592,335,'water','ghost'),
(593,480,'water','ghost'), (594,470,'water',null), (595,319,'bug','electric'), (596,472,'bug','electric'), (597,305,'grass','steel'), (598,489,'grass','steel'), (599,300,'steel',null), (600,440,'steel',null),
(601,520,'steel',null), (602,275,'electric',null), (603,405,'electric',null), (604,515,'electric',null), (605,335,'psychic',null), (606,485,'psychic',null), (607,275,'ghost','fire'), (608,370,'ghost','fire'),
(609,520,'ghost','fire'), (610,320,'dragon',null), (611,410,'dragon',null), (612,540,'dragon',null), (613,305,'ice',null), (614,505,'ice',null), (615,515,'ice',null), (616,305,'bug',null),
(617,495,'bug',null), (618,471,'ground','electric'), (619,350,'fighting',null), (620,510,'fighting',null), (621,485,'dragon',null), (622,303,'ground','ghost'), (623,483,'ground','ghost'), (624,340,'dark','steel'),
(625,490,'dark','steel'), (626,490,'normal',null), (627,350,'normal','flying'), (628,510,'normal','flying'), (629,370,'dark','flying'), (630,510,'dark','flying'), (631,484,'fire',null), (632,484,'bug','steel'),
(633,300,'dark','dragon'), (634,420,'dark','dragon'), (635,600,'dark','dragon'), (636,360,'bug','fire'), (637,550,'bug','fire'), (638,580,'steel','fighting'), (639,580,'rock','fighting'), (640,580,'grass','fighting'),
(641,580,'flying',null), (642,580,'electric','flying'), (643,680,'dragon','fire'), (644,680,'dragon','electric'), (645,600,'ground','flying'), (646,660,'dragon','ice'), (647,580,'water','fighting'), (648,600,'normal','psychic'),
(649,600,'bug','steel'), (650,313,'grass',null), (651,405,'grass',null), (652,530,'grass','fighting'), (653,307,'fire',null), (654,409,'fire',null), (655,534,'fire','psychic'), (656,314,'water',null),
(657,405,'water',null), (658,530,'water','dark'), (659,237,'normal',null), (660,423,'normal','ground'), (661,278,'normal','flying'), (662,382,'fire','flying'), (663,499,'fire','flying'), (664,200,'bug',null),
(665,213,'bug',null), (666,411,'bug','flying'), (667,369,'fire','normal'), (668,507,'fire','normal'), (669,303,'fairy',null), (670,371,'fairy',null), (671,552,'fairy',null), (672,350,'grass',null),
(673,531,'grass',null), (674,348,'fighting',null), (675,495,'fighting','dark'), (676,472,'normal',null), (677,355,'psychic',null), (678,466,'psychic',null), (679,325,'steel','ghost'), (680,448,'steel','ghost'),
(681,500,'steel','ghost'), (682,341,'fairy',null), (683,462,'fairy',null), (684,341,'fairy',null), (685,480,'fairy',null), (686,288,'dark','psychic'), (687,482,'dark','psychic'), (688,306,'rock','water'),
(689,500,'rock','water'), (690,320,'poison','water'), (691,494,'poison','dragon'), (692,330,'water',null), (693,500,'water',null), (694,289,'electric','normal'), (695,481,'electric','normal'), (696,362,'rock','dragon'),
(697,521,'rock','dragon'), (698,362,'rock','ice'), (699,521,'rock','ice'), (700,525,'fairy',null), (701,500,'fighting','flying'), (702,431,'electric','fairy'), (703,500,'rock','fairy'), (704,300,'dragon',null),
(705,452,'dragon',null), (706,600,'dragon',null), (707,470,'steel','fairy'), (708,309,'ghost','grass'), (709,474,'ghost','grass'), (710,335,'ghost','grass'), (711,494,'ghost','grass'), (712,304,'ice',null),
(713,514,'ice',null), (714,245,'flying','dragon'), (715,535,'flying','dragon'), (716,680,'fairy',null), (717,680,'dark','flying'), (718,600,'dragon','ground'), (719,600,'rock','fairy'), (720,600,'psychic','ghost'),
(721,600,'fire','water'), (722,320,'grass','flying'), (723,420,'grass','flying'), (724,530,'grass','ghost'), (725,320,'fire',null), (726,420,'fire',null), (727,530,'fire','dark'), (728,320,'water',null),
(729,420,'water',null), (730,530,'water','fairy'), (731,265,'normal','flying'), (732,355,'normal','flying'), (733,485,'normal','flying'), (734,253,'normal',null), (735,418,'normal',null), (736,300,'bug',null),
(737,400,'bug','electric'), (738,500,'bug','electric'), (739,338,'fighting',null), (740,478,'fighting','ice'), (741,476,'fire','flying'), (742,304,'bug','fairy'), (743,464,'bug','fairy'), (744,280,'rock',null),
(745,487,'rock',null), (746,175,'water',null), (747,305,'poison','water'), (748,495,'poison','water'), (749,385,'ground',null), (750,500,'ground',null), (751,269,'water','bug'), (752,454,'water','bug'),
(753,250,'grass',null), (754,480,'grass',null), (755,285,'grass','fairy'), (756,405,'grass','fairy'), (757,320,'poison','fire'), (758,480,'poison','fire'), (759,340,'normal','fighting'), (760,500,'normal','fighting'),
(761,210,'grass',null), (762,290,'grass',null), (763,510,'grass',null), (764,485,'fairy',null), (765,490,'normal','psychic'), (766,490,'fighting',null), (767,230,'bug','water'), (768,530,'bug','water'),
(769,320,'ghost','ground'), (770,480,'ghost','ground'), (771,410,'water',null), (772,534,'normal',null), (773,570,'normal',null), (774,440,'rock','flying'), (775,480,'normal',null), (776,485,'fire','dragon'),
(777,435,'electric','steel'), (778,476,'ghost','fairy'), (779,475,'water','psychic'), (780,485,'normal','dragon'), (781,517,'ghost','grass'), (782,300,'dragon',null), (783,420,'dragon','fighting'), (784,600,'dragon','fighting'),
(785,570,'electric','fairy'), (786,570,'psychic','fairy'), (787,570,'grass','fairy'), (788,570,'water','fairy'), (789,200,'psychic',null), (790,400,'psychic',null), (791,680,'psychic','steel'), (792,680,'psychic','ghost'),
(793,570,'rock','poison'), (794,570,'bug','fighting'), (795,570,'bug','fighting'), (796,570,'electric',null), (797,570,'steel','flying'), (798,570,'grass','steel'), (799,570,'dark','dragon'), (800,600,'psychic',null),
(801,600,'steel','fairy'), (802,600,'fighting','ghost'), (803,420,'poison',null), (804,540,'poison','dragon'), (805,570,'rock','steel'), (806,570,'fire','ghost'), (807,600,'electric',null), (808,300,'steel',null),
(809,600,'steel',null), (810,310,'grass',null), (811,420,'grass',null), (812,530,'grass',null), (813,310,'fire',null), (814,420,'fire',null), (815,530,'fire',null), (816,310,'water',null),
(817,420,'water',null), (818,530,'water',null), (819,275,'normal',null), (820,460,'normal',null), (821,245,'flying',null), (822,365,'flying',null), (823,495,'flying','steel'), (824,180,'bug',null),
(825,335,'bug','psychic'), (826,505,'bug','psychic'), (827,245,'dark',null), (828,455,'dark',null), (829,250,'grass',null), (830,460,'grass',null), (831,270,'normal',null), (832,490,'normal',null),
(833,284,'water',null), (834,485,'water','rock'), (835,270,'electric',null), (836,490,'electric',null), (837,240,'rock',null), (838,410,'rock','fire'), (839,510,'rock','fire'), (840,260,'grass','dragon'),
(841,485,'grass','dragon'), (842,485,'grass','dragon'), (843,315,'ground',null), (844,510,'ground',null), (845,475,'flying','water'), (846,280,'water',null), (847,490,'water',null), (848,242,'electric','poison'),
(849,502,'electric','poison'), (850,305,'fire','bug'), (851,525,'fire','bug'), (852,310,'fighting',null), (853,480,'fighting',null), (854,308,'ghost',null), (855,508,'ghost',null), (856,265,'psychic',null),
(857,370,'psychic',null), (858,510,'psychic','fairy'), (859,265,'dark','fairy'), (860,370,'dark','fairy'), (861,510,'dark','fairy'), (862,520,'dark','normal'), (863,440,'steel',null), (864,510,'ghost',null),
(865,507,'fighting',null), (866,520,'ice','psychic'), (867,483,'ground','ghost'), (868,270,'fairy',null), (869,495,'fairy',null), (870,470,'fighting',null), (871,435,'electric',null), (872,185,'ice','bug'),
(873,475,'ice','bug'), (874,470,'rock',null), (875,470,'ice',null), (876,475,'psychic','normal'), (877,436,'electric','dark'), (878,330,'steel',null), (879,500,'steel',null), (880,505,'electric','dragon'),
(881,505,'electric','ice'), (882,505,'water','dragon'), (883,505,'water','ice'), (884,535,'steel','dragon'), (885,270,'dragon','ghost'), (886,410,'dragon','ghost'), (887,600,'dragon','ghost'), (888,660,'fairy',null),
(889,660,'fighting',null), (890,690,'poison','dragon'), (891,385,'fighting',null), (892,550,'fighting','dark'), (893,600,'dark','grass'), (894,580,'electric',null), (895,580,'dragon',null), (896,580,'ice',null),
(897,580,'ghost',null), (898,500,'psychic','grass'), (899,525,'normal','psychic'), (900,500,'bug','rock'), (901,550,'ground','normal'), (902,530,'water','ghost'), (903,510,'fighting','poison'), (904,510,'dark','poison'),
(905,580,'fairy','flying'), (906,310,'grass',null), (907,410,'grass',null), (908,530,'grass','dark'), (909,310,'fire',null), (910,411,'fire',null), (911,530,'fire','ghost'), (912,310,'water',null),
(913,410,'water',null), (914,530,'water','fighting'), (915,254,'normal',null), (916,489,'normal',null), (917,210,'bug',null), (918,404,'bug',null), (919,210,'bug',null), (920,450,'bug','dark'),
(921,240,'electric',null), (922,350,'electric','fighting'), (923,490,'electric','fighting'), (924,305,'normal',null), (925,470,'normal',null), (926,312,'fairy',null), (927,477,'fairy',null), (928,260,'grass','normal'),
(929,354,'grass','normal'), (930,510,'grass','normal'), (931,417,'normal','flying'), (932,280,'rock',null), (933,355,'rock',null), (934,500,'rock',null), (935,255,'fire',null), (936,525,'fire','psychic'),
(937,525,'fire','ghost'), (938,272,'electric',null), (939,495,'electric',null), (940,280,'electric','flying'), (941,490,'electric','flying'), (942,340,'dark',null), (943,505,'dark',null), (944,290,'poison','normal'),
(945,485,'poison','normal'), (946,275,'grass','ghost'), (947,480,'grass','ghost'), (948,335,'ground','grass'), (949,515,'ground','grass'), (950,450,'rock',null), (951,304,'grass',null), (952,486,'grass','fire'),
(953,270,'bug',null), (954,470,'bug','psychic'), (955,255,'psychic',null), (956,481,'psychic',null), (957,297,'fairy','steel'), (958,380,'fairy','steel'), (959,506,'fairy','steel'), (960,245,'water',null),
(961,425,'water',null), (962,485,'flying','dark'), (963,315,'water',null), (964,457,'water',null), (965,300,'steel','poison'), (966,500,'steel','poison'), (967,501,'dragon','normal'), (968,480,'steel',null),
(969,350,'rock','poison'), (970,525,'rock','poison'), (971,290,'ghost',null), (972,488,'ghost',null), (973,500,'flying','fighting'), (974,334,'ice',null), (975,521,'ice',null), (976,478,'water','psychic'),
(977,530,'water',null), (978,475,'dragon','water'), (979,535,'fighting','ghost'), (980,430,'poison','ground'), (981,520,'normal','psychic'), (982,520,'normal',null), (983,550,'dark','steel'), (984,570,'ground','fighting'),
(985,570,'fairy','psychic'), (986,570,'grass','dark'), (987,570,'ghost','fairy'), (988,570,'bug','fighting'), (989,570,'electric','ground'), (990,570,'ground','steel'), (991,570,'ice','water'), (992,570,'fighting','electric'),
(993,570,'dark','flying'), (994,570,'fire','poison'), (995,570,'rock','electric'), (996,320,'dragon','ice'), (997,423,'dragon','ice'), (998,600,'dragon','ice'), (999,300,'ghost',null), (1000,550,'steel','ghost'),
(1001,570,'dark','grass'), (1002,570,'dark','ice'), (1003,570,'dark','ground'), (1004,570,'dark','fire'), (1005,590,'dragon','dark'), (1006,590,'fairy','fighting'), (1007,670,'fighting','dragon'), (1008,670,'electric','dragon'),
(1009,590,'water','dragon'), (1010,590,'grass','psychic'), (1011,485,'grass','dragon'), (1012,308,'grass','ghost'), (1013,508,'grass','ghost'), (1014,555,'poison','fighting'), (1015,555,'poison','psychic'), (1016,555,'poison','fairy'),
(1017,550,'grass',null), (1018,600,'steel','dragon'), (1019,540,'grass','dragon'), (1020,590,'fire','dragon'), (1021,590,'electric','dragon'), (1022,590,'rock','psychic'), (1023,590,'steel','psychic'), (1024,450,'normal',null),
(1025,600,'poison','ghost')
) v(id, bst, t1, t2) where s.id = v.id;
insert into public.pokehub_type_chart (atk, def, mult) values
('normal','rock',0.5), ('normal','ghost',0.0), ('normal','steel',0.5), ('fighting','normal',2.0), ('fighting','flying',0.5), ('fighting','poison',0.5), ('fighting','rock',2.0), ('fighting','bug',0.5),
('fighting','ghost',0.0), ('fighting','steel',2.0), ('fighting','psychic',0.5), ('fighting','ice',2.0), ('fighting','dark',2.0), ('fighting','fairy',0.5), ('flying','fighting',2.0), ('flying','rock',0.5),
('flying','bug',2.0), ('flying','steel',0.5), ('flying','grass',2.0), ('flying','electric',0.5), ('poison','poison',0.5), ('poison','ground',0.5), ('poison','rock',0.5), ('poison','ghost',0.5),
('poison','steel',0.0), ('poison','grass',2.0), ('poison','fairy',2.0), ('ground','flying',0.0), ('ground','poison',2.0), ('ground','rock',2.0), ('ground','bug',0.5), ('ground','steel',2.0),
('ground','fire',2.0), ('ground','grass',0.5), ('ground','electric',2.0), ('rock','fighting',0.5), ('rock','flying',2.0), ('rock','ground',0.5), ('rock','bug',2.0), ('rock','steel',0.5),
('rock','fire',2.0), ('rock','ice',2.0), ('bug','fighting',0.5), ('bug','flying',0.5), ('bug','poison',0.5), ('bug','ghost',0.5), ('bug','steel',0.5), ('bug','fire',0.5),
('bug','grass',2.0), ('bug','psychic',2.0), ('bug','dark',2.0), ('bug','fairy',0.5), ('ghost','normal',0.0), ('ghost','ghost',2.0), ('ghost','psychic',2.0), ('ghost','dark',0.5),
('steel','rock',2.0), ('steel','steel',0.5), ('steel','fire',0.5), ('steel','water',0.5), ('steel','electric',0.5), ('steel','ice',2.0), ('steel','fairy',2.0), ('fire','rock',0.5),
('fire','bug',2.0), ('fire','steel',2.0), ('fire','fire',0.5), ('fire','water',0.5), ('fire','grass',2.0), ('fire','ice',2.0), ('fire','dragon',0.5), ('water','ground',2.0),
('water','rock',2.0), ('water','fire',2.0), ('water','water',0.5), ('water','grass',0.5), ('water','dragon',0.5), ('grass','flying',0.5), ('grass','poison',0.5), ('grass','ground',2.0),
('grass','rock',2.0), ('grass','bug',0.5), ('grass','steel',0.5), ('grass','fire',0.5), ('grass','water',2.0), ('grass','grass',0.5), ('grass','dragon',0.5), ('electric','flying',2.0),
('electric','ground',0.0), ('electric','water',2.0), ('electric','grass',0.5), ('electric','electric',0.5), ('electric','dragon',0.5), ('psychic','fighting',2.0), ('psychic','poison',2.0), ('psychic','steel',0.5),
('psychic','psychic',0.5), ('psychic','dark',0.0), ('ice','flying',2.0), ('ice','ground',2.0), ('ice','steel',0.5), ('ice','fire',0.5), ('ice','water',0.5), ('ice','grass',2.0),
('ice','ice',0.5), ('ice','dragon',2.0), ('dragon','steel',0.5), ('dragon','dragon',2.0), ('dragon','fairy',0.0), ('dark','fighting',0.5), ('dark','ghost',2.0), ('dark','psychic',2.0),
('dark','dark',0.5), ('dark','fairy',0.5), ('fairy','fighting',2.0), ('fairy','poison',0.5), ('fairy','steel',0.5), ('fairy','fire',0.5), ('fairy','dragon',2.0), ('fairy','dark',2.0)
on conflict (atk, def) do update set mult = excluded.mult;

-- multiplicador de um golpe do tipo a contra quem tem os tipos d1/d2 (só as diferenças de 1 estão na tabela)
create or replace function public.pokehub_type_mult(a text, d1 text, d2 text)
returns numeric language sql stable set search_path = '' as $$
  select coalesce((select mult from public.pokehub_type_chart where atk = a and def = d1), 1)
       * case when d2 is null then 1 else coalesce((select mult from public.pokehub_type_chart where atk = a and def = d2), 1) end;
$$;

-- ============================================================================ JARDIM
create table if not exists public.pokehub_garden (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  started_at timestamptz,
  ends_at timestamptz,
  ended_at timestamptz,                  -- null enquanto o evento corre
  end_reason text,                       -- 'tempo' ou 'sem_bolas'
  species int[] not null default '{}',   -- time do evento (cópia do time de batalha)
  shiny boolean[] not null default '{}',
  hp int[] not null default '{}',        -- 0 a 100 por Pokémon
  fainted boolean not null default false,
  wave int not null default 0,
  wins int not null default 0,
  losses int not null default 0,
  caught int not null default 0,
  balls_used int not null default 0,
  last_wave timestamptz,
  total_waves int not null default 0,
  total_caught int not null default 0,
  events int not null default 0
);
alter table public.pokehub_garden enable row level security;
revoke all on public.pokehub_garden from anon, authenticated;

-- uso interno: fecha o evento que passou das 12 h
create or replace function public.pokehub_garden_expire(p_profile uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.pokehub_garden g set ended_at = g.ends_at, end_reason = 'tempo'
  where g.profile_id = p_profile and g.ended_at is null and g.ends_at is not null and g.ends_at <= now();
end $$;
revoke all on function public.pokehub_garden_expire(uuid) from public, anon, authenticated;

-- uso interno: bolas do treinador, com a recarga de 12 h aplicada (mesma regra da Captura)
create or replace function public.pokehub_garden_balls(p_profile uuid)
returns public.pokehub_balls language plpgsql security definer set search_path = '' as $$
declare b public.pokehub_balls;
begin
  insert into public.pokehub_balls (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into b from public.pokehub_balls x where x.profile_id = p_profile for update;
  if b.balls + b.great + b.ultra = 0 and b.refill_at is not null and b.refill_at <= now() then
    update public.pokehub_balls x set balls = 30, great = 0, ultra = 0, refill_at = null where x.profile_id = p_profile returning * into b;
  end if;
  return b;
end $$;
revoke all on function public.pokehub_garden_balls(uuid) from public, anon, authenticated;

-- uso interno: estado do Jardim em JSON
create or replace function public.pokehub_garden_json(p_profile uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.pokehub_garden; b public.pokehub_balls; t public.pokehub_teams; v_active boolean;
begin
  select * into g from public.pokehub_garden x where x.profile_id = p_profile;
  select * into b from public.pokehub_balls x where x.profile_id = p_profile;
  select * into t from public.pokehub_teams x where x.profile_id = p_profile;
  v_active := g.started_at is not null and g.ended_at is null and g.ends_at > now();
  return jsonb_build_object(
    'active', coalesce(v_active, false),
    'started_at', g.started_at, 'ends_at', g.ends_at, 'ended_at', g.ended_at, 'end_reason', g.end_reason,
    'species', to_jsonb(coalesce(g.species, '{}')), 'shiny', to_jsonb(coalesce(g.shiny, '{}')), 'hp', to_jsonb(coalesce(g.hp, '{}')),
    'fainted', coalesce(g.fainted, false), 'wave', coalesce(g.wave, 0), 'wins', coalesce(g.wins, 0), 'losses', coalesce(g.losses, 0),
    'caught', coalesce(g.caught, 0), 'balls_used', coalesce(g.balls_used, 0), 'last_wave', g.last_wave,
    'total_waves', coalesce(g.total_waves, 0), 'total_caught', coalesce(g.total_caught, 0),
    'balls', coalesce(b.balls, 30), 'great', coalesce(b.great, 0), 'ultra', coalesce(b.ultra, 0), 'refill_at', b.refill_at,
    'has_team', coalesce(cardinality(t.catches) = 5, false),
    'team_species', to_jsonb(coalesce(t.species, '{}')), 'team_shiny', to_jsonb(coalesce(t.shiny, '{}')),
    'server_now', now());
end $$;
revoke all on function public.pokehub_garden_json(uuid) from public, anon, authenticated;

-- estado (abre o Jardim)
drop function if exists public.pokehub_garden_state(uuid, text);
create function public.pokehub_garden_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_garden_expire(p_profile);
  perform public.pokehub_garden_balls(p_profile);
  return public.pokehub_garden_json(p_profile);
end $$;

-- começa um evento de 12 h (ou devolve o que já está correndo)
drop function if exists public.pokehub_garden_start(uuid, text);
create function public.pokehub_garden_start(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.pokehub_garden; t public.pokehub_teams; b public.pokehub_balls;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  insert into public.pokehub_garden (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into g from public.pokehub_garden x where x.profile_id = p_profile for update;
  perform public.pokehub_garden_expire(p_profile);
  select * into g from public.pokehub_garden x where x.profile_id = p_profile;
  if g.started_at is not null and g.ended_at is null and g.ends_at > now() then
    return public.pokehub_garden_json(p_profile);
  end if;
  select * into t from public.pokehub_teams x where x.profile_id = p_profile;
  if t.profile_id is null or cardinality(t.catches) <> 5 then raise exception 'sem time' using errcode = 'P0001'; end if;
  b := public.pokehub_garden_balls(p_profile);
  if b.balls + b.great + b.ultra <= 0 then raise exception 'sem bolas' using errcode = 'P0001', hint = coalesce(b.refill_at::text, ''); end if;
  update public.pokehub_garden x set started_at = now(), ends_at = now() + interval '12 hours', ended_at = null, end_reason = null,
    species = t.species, shiny = t.shiny, hp = array[100, 100, 100, 100, 100], fainted = false,
    wave = 0, wins = 0, losses = 0, caught = 0, balls_used = 0, last_wave = null, events = x.events + 1
  where x.profile_id = p_profile;
  return public.pokehub_garden_json(p_profile);
end $$;

-- Centro Pokémon: cura e revive o time (e pega o time de batalha atual, se estiver completo)
drop function if exists public.pokehub_garden_heal(uuid, text);
create function public.pokehub_garden_heal(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.pokehub_teams;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  insert into public.pokehub_garden (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  perform 1 from public.pokehub_garden x where x.profile_id = p_profile for update;
  select * into t from public.pokehub_teams x where x.profile_id = p_profile;
  update public.pokehub_garden x set hp = array[100, 100, 100, 100, 100], fainted = false,
    species = case when cardinality(t.catches) = 5 then t.species else x.species end,
    shiny = case when cardinality(t.catches) = 5 then t.shiny else x.shiny end
  where x.profile_id = p_profile;
  return public.pokehub_garden_json(p_profile);
end $$;

-- uma horda: o banco sorteia o Pokémon, simula a batalha e, vencendo, lança até 3 bolas
drop function if exists public.pokehub_garden_wave(uuid, text);
create function public.pokehub_garden_wave(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  g public.pokehub_garden; b public.pokehub_balls; v_hp int[]; v_pick double precision := random();
  v_sp int; v_cr int; v_sh boolean; v_wb int; v_wt1 text; v_wt2 text; v_whp int := 100;
  v_log jsonb := '[]'::jsonb; v_slot int; v_mb int; v_mt1 text; v_mt2 text; e numeric; d int; v_turn int := 0;
  v_won boolean := false; v_fled boolean := false; v_crit boolean; i int;
  v_tries jsonb := '[]'::jsonb; v_ball text; v_p double precision; v_ok boolean := false; v_shk int; v_used int := 0;
  v_id bigint := null; v_new boolean := false; v_cnt int; v_end text := null; v_left int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into g from public.pokehub_garden x where x.profile_id = p_profile for update;
  if not found then raise exception 'sem evento' using errcode = 'P0001'; end if;
  perform public.pokehub_garden_expire(p_profile);
  select * into g from public.pokehub_garden x where x.profile_id = p_profile;
  if g.started_at is null or g.ended_at is not null then raise exception 'sem evento' using errcode = 'P0001'; end if;
  if g.fainted then raise exception 'desmaiado' using errcode = 'P0001'; end if;
  if g.last_wave is not null and g.last_wave > now() - interval '8 seconds' then
    raise exception 'calma' using errcode = 'P0001', hint = ceil(extract(epoch from g.last_wave + interval '8 seconds' - now()))::text;
  end if;

  b := public.pokehub_garden_balls(p_profile);
  if b.balls + b.great + b.ultra <= 0 then
    update public.pokehub_garden x set ended_at = now(), end_reason = 'sem_bolas' where x.profile_id = p_profile;
    return jsonb_build_object('ended', 'sem_bolas', 'state', public.pokehub_garden_json(p_profile));
  end if;

  -- Pokémon selvagem: comuns aparecem mais (peso = taxa de captura + 15), brilhante 1 em 256
  select s.id, s.capture_rate, coalesce(s.bst, 300), coalesce(s.t1, 'normal'), s.t2 into v_sp, v_cr, v_wb, v_wt1, v_wt2 from (
    select x.id, x.capture_rate, x.bst, x.t1, x.t2, sum(x.capture_rate + 15) over (order by x.id) as cum, sum(x.capture_rate + 15) over () as tot
    from public.pokehub_species x) s
  where s.cum >= v_pick * s.tot order by s.cum limit 1;
  v_sh := random() < 1.0 / 256;

  -- batalha: o primeiro Pokémon de pé ataca, o selvagem responde; quem cai é trocado pelo próximo
  v_hp := g.hp;
  loop
    v_slot := null;
    for i in 1 .. coalesce(cardinality(v_hp), 0) loop
      if v_hp[i] > 0 then v_slot := i; exit; end if;
    end loop;
    if v_slot is null then exit; end if;
    select coalesce(s.bst, 300), coalesce(s.t1, 'normal'), s.t2 into v_mb, v_mt1, v_mt2 from public.pokehub_species s where s.id = g.species[v_slot];
    -- ataque do time (o melhor dos dois tipos)
    e := greatest(public.pokehub_type_mult(v_mt1, v_wt1, v_wt2), case when v_mt2 is null then 0 else public.pokehub_type_mult(v_mt2, v_wt1, v_wt2) end);
    e := greatest(e, 0.25);
    v_crit := random() < 1.0 / 16;
    d := round((16 + random() * 10) * power(v_mb::numeric / greatest(v_wb, 1), 0.9) * e * case when v_crit then 1.5 else 1 end);
    d := greatest(3, least(100, d));
    v_whp := greatest(0, v_whp - d);
    v_log := v_log || jsonb_build_object('a', 'y', 's', v_slot - 1, 'd', d, 'e', e, 'c', v_crit, 'hp', v_whp);
    if v_whp = 0 then v_won := true; exit; end if;
    -- ataque do selvagem
    e := greatest(public.pokehub_type_mult(v_wt1, v_mt1, v_mt2), case when v_wt2 is null then 0 else public.pokehub_type_mult(v_wt2, v_mt1, v_mt2) end);
    e := greatest(e, 0.25);
    v_crit := random() < 1.0 / 16;
    d := round((9 + random() * 8) * power(v_wb::numeric / greatest(v_mb, 1), 0.9) * e * case when v_crit then 1.5 else 1 end);
    d := greatest(2, least(100, d));
    v_hp[v_slot] := greatest(0, v_hp[v_slot] - d);
    v_log := v_log || jsonb_build_object('a', 'w', 's', v_slot - 1, 'd', d, 'e', e, 'c', v_crit, 'hp', v_hp[v_slot]);
    v_turn := v_turn + 1;
    if v_turn >= 40 then v_fled := true; exit; end if;   -- luta longa demais: o selvagem foge
  end loop;

  -- vitória: até 3 bolas, da mais simples para a melhor
  if v_won then
    for i in 1 .. 3 loop
      exit when b.balls + b.great + b.ultra <= 0;
      v_ball := case when b.balls > 0 then 'poke' when b.great > 0 then 'great' else 'ultra' end;
      if v_ball = 'poke' then b.balls := b.balls - 1; elsif v_ball = 'great' then b.great := b.great - 1; else b.ultra := b.ultra - 1; end if;
      v_used := v_used + 1;
      v_p := least(0.95, 1.35 * (0.04 + 0.21 * v_cr / 255.0) * case v_ball when 'great' then 1.5 when 'ultra' then 2.0 else 1.0 end * 1.5);
      v_ok := v_sh or random() < v_p;
      v_shk := case when v_ok then 3 else floor(random() * 3)::int end;
      v_tries := v_tries || jsonb_build_object('ball', v_ball, 'ok', v_ok, 'shakes', v_shk);
      exit when v_ok;
    end loop;
    if b.balls + b.great + b.ultra = 0 then b.refill_at := now() + interval '12 hours'; end if;
    update public.pokehub_balls x set balls = b.balls, great = b.great, ultra = b.ultra, refill_at = b.refill_at where x.profile_id = p_profile;
    if v_ok then
      v_new := not exists (select 1 from public.pokehub_catches c where c.profile_id = p_profile and c.species = v_sp);
      insert into public.pokehub_catches (profile_id, species, shiny) values (p_profile, v_sp, v_sh) returning id into v_id;
      select count(distinct c.species) into v_cnt from public.pokehub_catches c where c.profile_id = p_profile;
      insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at)
      values (p_profile, 'safari', v_cnt, 1, now())
      on conflict (profile_id, game) do update
        set best = greatest(sc.best, excluded.best), plays = sc.plays + 1,
            updated_at = case when excluded.best > sc.best then now() else sc.updated_at end;
    end if;
  end if;

  v_left := b.balls + b.great + b.ultra;
  if v_left <= 0 then v_end := 'sem_bolas'; end if;
  update public.pokehub_garden x set
    hp = v_hp, fainted = not v_won and not v_fled, wave = x.wave + 1, total_waves = x.total_waves + 1,
    wins = x.wins + case when v_won then 1 else 0 end, losses = x.losses + case when not v_won and not v_fled then 1 else 0 end,
    caught = x.caught + case when v_ok then 1 else 0 end, total_caught = x.total_caught + case when v_ok then 1 else 0 end,
    balls_used = x.balls_used + v_used, last_wave = now(),
    ended_at = case when v_end is not null then now() else null end, end_reason = v_end
  where x.profile_id = p_profile;

  return jsonb_build_object('wild', jsonb_build_object('species', v_sp, 'shiny', v_sh, 'bst', v_wb, 't1', v_wt1, 't2', v_wt2),
    'log', v_log, 'won', v_won, 'fled', v_fled, 'tries', v_tries, 'caught', v_ok, 'catch_id', v_id, 'is_new', v_new,
    'ended', v_end, 'state', public.pokehub_garden_json(p_profile));
end $$;

revoke all on function public.pokehub_garden_state(uuid, text) from public;
revoke all on function public.pokehub_garden_start(uuid, text) from public;
revoke all on function public.pokehub_garden_heal(uuid, text) from public;
revoke all on function public.pokehub_garden_wave(uuid, text) from public;
grant execute on function public.pokehub_garden_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_garden_start(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_garden_heal(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_garden_wave(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_type_mult(text, text, text) to anon, authenticated;
