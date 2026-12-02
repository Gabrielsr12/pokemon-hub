-- POKE HUB: jogo de captura (30 Poké Bolas, recarga 12 h depois que acabam) e PC do treinador
-- Rode depois do 0001_pokehub.sql. Pode ser rodado de novo sem problema.
-- O sorteio do Pokémon e da captura acontece aqui no banco, então não dá para burlar pelo navegador.

-- 1) espécies com a taxa de captura oficial (PokéAPI)
create table if not exists public.pokehub_species (
  id int primary key check (id between 1 and 1025),
  capture_rate int not null check (capture_rate between 1 and 255),
  legendary boolean not null default false,
  mythical boolean not null default false
);
insert into public.pokehub_species (id, capture_rate, legendary, mythical) values
(1,45,false,false), (2,45,false,false), (3,45,false,false), (4,45,false,false), (5,45,false,false), (6,45,false,false), (7,45,false,false), (8,45,false,false),
(9,45,false,false), (10,255,false,false), (11,120,false,false), (12,45,false,false), (13,255,false,false), (14,120,false,false), (15,45,false,false), (16,255,false,false),
(17,120,false,false), (18,45,false,false), (19,255,false,false), (20,127,false,false), (21,255,false,false), (22,90,false,false), (23,255,false,false), (24,90,false,false),
(25,190,false,false), (26,75,false,false), (27,255,false,false), (28,90,false,false), (29,235,false,false), (30,120,false,false), (31,45,false,false), (32,235,false,false),
(33,120,false,false), (34,45,false,false), (35,150,false,false), (36,25,false,false), (37,190,false,false), (38,75,false,false), (39,170,false,false), (40,50,false,false),
(41,255,false,false), (42,90,false,false), (43,255,false,false), (44,120,false,false), (45,45,false,false), (46,190,false,false), (47,75,false,false), (48,190,false,false),
(49,75,false,false), (50,255,false,false), (51,50,false,false), (52,255,false,false), (53,90,false,false), (54,190,false,false), (55,75,false,false), (56,190,false,false),
(57,75,false,false), (58,190,false,false), (59,75,false,false), (60,255,false,false), (61,120,false,false), (62,45,false,false), (63,200,false,false), (64,100,false,false),
(65,50,false,false), (66,180,false,false), (67,90,false,false), (68,45,false,false), (69,255,false,false), (70,120,false,false), (71,45,false,false), (72,190,false,false),
(73,60,false,false), (74,255,false,false), (75,120,false,false), (76,45,false,false), (77,190,false,false), (78,60,false,false), (79,190,false,false), (80,75,false,false),
(81,190,false,false), (82,60,false,false), (83,45,false,false), (84,190,false,false), (85,45,false,false), (86,190,false,false), (87,75,false,false), (88,190,false,false),
(89,75,false,false), (90,190,false,false), (91,60,false,false), (92,190,false,false), (93,90,false,false), (94,45,false,false), (95,45,false,false), (96,190,false,false),
(97,75,false,false), (98,225,false,false), (99,60,false,false), (100,190,false,false), (101,60,false,false), (102,90,false,false), (103,45,false,false), (104,190,false,false),
(105,75,false,false), (106,45,false,false), (107,45,false,false), (108,45,false,false), (109,190,false,false), (110,60,false,false), (111,120,false,false), (112,60,false,false),
(113,30,false,false), (114,45,false,false), (115,45,false,false), (116,225,false,false), (117,75,false,false), (118,225,false,false), (119,60,false,false), (120,225,false,false),
(121,60,false,false), (122,45,false,false), (123,45,false,false), (124,45,false,false), (125,45,false,false), (126,45,false,false), (127,45,false,false), (128,45,false,false),
(129,255,false,false), (130,45,false,false), (131,45,false,false), (132,35,false,false), (133,45,false,false), (134,45,false,false), (135,45,false,false), (136,45,false,false),
(137,45,false,false), (138,45,false,false), (139,45,false,false), (140,45,false,false), (141,45,false,false), (142,45,false,false), (143,25,false,false), (144,3,true,false),
(145,3,true,false), (146,3,true,false), (147,45,false,false), (148,45,false,false), (149,45,false,false), (150,3,true,false), (151,45,false,true), (152,45,false,false),
(153,45,false,false), (154,45,false,false), (155,45,false,false), (156,45,false,false), (157,45,false,false), (158,45,false,false), (159,45,false,false), (160,45,false,false),
(161,255,false,false), (162,90,false,false), (163,255,false,false), (164,90,false,false), (165,255,false,false), (166,90,false,false), (167,255,false,false), (168,90,false,false),
(169,90,false,false), (170,190,false,false), (171,75,false,false), (172,190,false,false), (173,150,false,false), (174,170,false,false), (175,190,false,false), (176,75,false,false),
(177,190,false,false), (178,75,false,false), (179,235,false,false), (180,120,false,false), (181,45,false,false), (182,45,false,false), (183,190,false,false), (184,75,false,false),
(185,65,false,false), (186,45,false,false), (187,255,false,false), (188,120,false,false), (189,45,false,false), (190,45,false,false), (191,235,false,false), (192,120,false,false),
(193,75,false,false), (194,255,false,false), (195,90,false,false), (196,45,false,false), (197,45,false,false), (198,30,false,false), (199,70,false,false), (200,45,false,false),
(201,225,false,false), (202,45,false,false), (203,60,false,false), (204,190,false,false), (205,75,false,false), (206,190,false,false), (207,60,false,false), (208,25,false,false),
(209,190,false,false), (210,75,false,false), (211,45,false,false), (212,25,false,false), (213,190,false,false), (214,45,false,false), (215,60,false,false), (216,120,false,false),
(217,60,false,false), (218,190,false,false), (219,75,false,false), (220,225,false,false), (221,75,false,false), (222,60,false,false), (223,190,false,false), (224,75,false,false),
(225,45,false,false), (226,25,false,false), (227,25,false,false), (228,120,false,false), (229,45,false,false), (230,45,false,false), (231,120,false,false), (232,60,false,false),
(233,45,false,false), (234,45,false,false), (235,45,false,false), (236,75,false,false), (237,45,false,false), (238,45,false,false), (239,45,false,false), (240,45,false,false),
(241,45,false,false), (242,30,false,false), (243,3,true,false), (244,3,true,false), (245,3,true,false), (246,45,false,false), (247,45,false,false), (248,45,false,false),
(249,3,true,false), (250,3,true,false), (251,45,false,true), (252,45,false,false), (253,45,false,false), (254,45,false,false), (255,45,false,false), (256,45,false,false),
(257,45,false,false), (258,45,false,false), (259,45,false,false), (260,45,false,false), (261,255,false,false), (262,127,false,false), (263,255,false,false), (264,90,false,false),
(265,255,false,false), (266,120,false,false), (267,45,false,false), (268,120,false,false), (269,45,false,false), (270,255,false,false), (271,120,false,false), (272,45,false,false),
(273,255,false,false), (274,120,false,false), (275,45,false,false), (276,200,false,false), (277,45,false,false), (278,190,false,false), (279,45,false,false), (280,235,false,false),
(281,120,false,false), (282,45,false,false), (283,200,false,false), (284,75,false,false), (285,255,false,false), (286,90,false,false), (287,255,false,false), (288,120,false,false),
(289,45,false,false), (290,255,false,false), (291,120,false,false), (292,45,false,false), (293,190,false,false), (294,120,false,false), (295,45,false,false), (296,180,false,false),
(297,200,false,false), (298,150,false,false), (299,255,false,false), (300,255,false,false), (301,60,false,false), (302,45,false,false), (303,45,false,false), (304,180,false,false),
(305,90,false,false), (306,45,false,false), (307,180,false,false), (308,90,false,false), (309,120,false,false), (310,45,false,false), (311,200,false,false), (312,200,false,false),
(313,150,false,false), (314,150,false,false), (315,150,false,false), (316,225,false,false), (317,75,false,false), (318,225,false,false), (319,60,false,false), (320,125,false,false),
(321,60,false,false), (322,255,false,false), (323,150,false,false), (324,90,false,false), (325,255,false,false), (326,60,false,false), (327,255,false,false), (328,255,false,false),
(329,120,false,false), (330,45,false,false), (331,190,false,false), (332,60,false,false), (333,255,false,false), (334,45,false,false), (335,90,false,false), (336,90,false,false),
(337,45,false,false), (338,45,false,false), (339,190,false,false), (340,75,false,false), (341,205,false,false), (342,155,false,false), (343,255,false,false), (344,90,false,false),
(345,45,false,false), (346,45,false,false), (347,45,false,false), (348,45,false,false), (349,255,false,false), (350,60,false,false), (351,45,false,false), (352,200,false,false),
(353,225,false,false), (354,45,false,false), (355,190,false,false), (356,90,false,false), (357,200,false,false), (358,45,false,false), (359,30,false,false), (360,125,false,false),
(361,190,false,false), (362,75,false,false), (363,255,false,false), (364,120,false,false), (365,45,false,false), (366,255,false,false), (367,60,false,false), (368,60,false,false),
(369,25,false,false), (370,225,false,false), (371,45,false,false), (372,45,false,false), (373,45,false,false), (374,3,false,false), (375,3,false,false), (376,3,false,false),
(377,3,true,false), (378,3,true,false), (379,3,true,false), (380,3,true,false), (381,3,true,false), (382,3,true,false), (383,3,true,false), (384,45,true,false),
(385,3,false,true), (386,3,false,true), (387,45,false,false), (388,45,false,false), (389,45,false,false), (390,45,false,false), (391,45,false,false), (392,45,false,false),
(393,45,false,false), (394,45,false,false), (395,45,false,false), (396,255,false,false), (397,120,false,false), (398,45,false,false), (399,255,false,false), (400,127,false,false),
(401,255,false,false), (402,45,false,false), (403,235,false,false), (404,120,false,false), (405,45,false,false), (406,255,false,false), (407,75,false,false), (408,45,false,false),
(409,45,false,false), (410,45,false,false), (411,45,false,false), (412,120,false,false), (413,45,false,false), (414,45,false,false), (415,120,false,false), (416,45,false,false),
(417,200,false,false), (418,190,false,false), (419,75,false,false), (420,190,false,false), (421,75,false,false), (422,190,false,false), (423,75,false,false), (424,45,false,false),
(425,125,false,false), (426,60,false,false), (427,190,false,false), (428,60,false,false), (429,45,false,false), (430,30,false,false), (431,190,false,false), (432,75,false,false),
(433,120,false,false), (434,225,false,false), (435,60,false,false), (436,255,false,false), (437,90,false,false), (438,255,false,false), (439,145,false,false), (440,130,false,false),
(441,30,false,false), (442,100,false,false), (443,45,false,false), (444,45,false,false), (445,45,false,false), (446,50,false,false), (447,75,false,false), (448,45,false,false),
(449,140,false,false), (450,60,false,false), (451,120,false,false), (452,45,false,false), (453,140,false,false), (454,75,false,false), (455,200,false,false), (456,190,false,false),
(457,75,false,false), (458,25,false,false), (459,120,false,false), (460,60,false,false), (461,45,false,false), (462,30,false,false), (463,30,false,false), (464,30,false,false),
(465,30,false,false), (466,30,false,false), (467,30,false,false), (468,30,false,false), (469,30,false,false), (470,45,false,false), (471,45,false,false), (472,30,false,false),
(473,50,false,false), (474,30,false,false), (475,45,false,false), (476,60,false,false), (477,45,false,false), (478,75,false,false), (479,45,false,false), (480,3,true,false),
(481,3,true,false), (482,3,true,false), (483,3,true,false), (484,3,true,false), (485,3,true,false), (486,3,true,false), (487,3,true,false), (488,3,true,false),
(489,30,false,true), (490,3,false,true), (491,3,false,true), (492,45,false,true), (493,3,false,true), (494,3,false,true), (495,45,false,false), (496,45,false,false),
(497,45,false,false), (498,45,false,false), (499,45,false,false), (500,45,false,false), (501,45,false,false), (502,45,false,false), (503,45,false,false), (504,255,false,false),
(505,255,false,false), (506,255,false,false), (507,120,false,false), (508,45,false,false), (509,255,false,false), (510,90,false,false), (511,190,false,false), (512,75,false,false),
(513,190,false,false), (514,75,false,false), (515,190,false,false), (516,75,false,false), (517,190,false,false), (518,75,false,false), (519,255,false,false), (520,120,false,false),
(521,45,false,false), (522,190,false,false), (523,75,false,false), (524,255,false,false), (525,120,false,false), (526,45,false,false), (527,190,false,false), (528,45,false,false),
(529,120,false,false), (530,60,false,false), (531,255,false,false), (532,180,false,false), (533,90,false,false), (534,45,false,false), (535,255,false,false), (536,120,false,false),
(537,45,false,false), (538,45,false,false), (539,45,false,false), (540,255,false,false), (541,120,false,false), (542,45,false,false), (543,255,false,false), (544,120,false,false),
(545,45,false,false), (546,190,false,false), (547,75,false,false), (548,190,false,false), (549,75,false,false), (550,25,false,false), (551,180,false,false), (552,90,false,false),
(553,45,false,false), (554,120,false,false), (555,60,false,false), (556,255,false,false), (557,190,false,false), (558,75,false,false), (559,180,false,false), (560,90,false,false),
(561,45,false,false), (562,190,false,false), (563,90,false,false), (564,45,false,false), (565,45,false,false), (566,45,false,false), (567,45,false,false), (568,190,false,false),
(569,60,false,false), (570,75,false,false), (571,45,false,false), (572,255,false,false), (573,60,false,false), (574,200,false,false), (575,100,false,false), (576,50,false,false),
(577,200,false,false), (578,100,false,false), (579,50,false,false), (580,190,false,false), (581,45,false,false), (582,255,false,false), (583,120,false,false), (584,45,false,false),
(585,190,false,false), (586,75,false,false), (587,200,false,false), (588,200,false,false), (589,75,false,false), (590,190,false,false), (591,75,false,false), (592,190,false,false),
(593,60,false,false), (594,75,false,false), (595,190,false,false), (596,75,false,false), (597,255,false,false), (598,90,false,false), (599,130,false,false), (600,60,false,false),
(601,30,false,false), (602,190,false,false), (603,60,false,false), (604,30,false,false), (605,255,false,false), (606,90,false,false), (607,190,false,false), (608,90,false,false),
(609,45,false,false), (610,75,false,false), (611,60,false,false), (612,45,false,false), (613,120,false,false), (614,60,false,false), (615,25,false,false), (616,200,false,false),
(617,75,false,false), (618,75,false,false), (619,180,false,false), (620,45,false,false), (621,45,false,false), (622,190,false,false), (623,90,false,false), (624,120,false,false),
(625,45,false,false), (626,45,false,false), (627,190,false,false), (628,60,false,false), (629,190,false,false), (630,60,false,false), (631,90,false,false), (632,90,false,false),
(633,45,false,false), (634,45,false,false), (635,45,false,false), (636,45,false,false), (637,15,false,false), (638,3,true,false), (639,3,true,false), (640,3,true,false),
(641,3,true,false), (642,3,true,false), (643,3,true,false), (644,3,true,false), (645,3,true,false), (646,3,true,false), (647,3,false,true), (648,3,false,true),
(649,3,false,true), (650,45,false,false), (651,45,false,false), (652,45,false,false), (653,45,false,false), (654,45,false,false), (655,45,false,false), (656,45,false,false),
(657,45,false,false), (658,45,false,false), (659,255,false,false), (660,127,false,false), (661,255,false,false), (662,120,false,false), (663,45,false,false), (664,255,false,false),
(665,120,false,false), (666,45,false,false), (667,220,false,false), (668,65,false,false), (669,225,false,false), (670,120,false,false), (671,45,false,false), (672,200,false,false),
(673,45,false,false), (674,220,false,false), (675,65,false,false), (676,160,false,false), (677,190,false,false), (678,75,false,false), (679,180,false,false), (680,90,false,false),
(681,45,false,false), (682,200,false,false), (683,140,false,false), (684,200,false,false), (685,140,false,false), (686,190,false,false), (687,80,false,false), (688,120,false,false),
(689,45,false,false), (690,225,false,false), (691,55,false,false), (692,225,false,false), (693,55,false,false), (694,190,false,false), (695,75,false,false), (696,45,false,false),
(697,45,false,false), (698,45,false,false), (699,45,false,false), (700,45,false,false), (701,100,false,false), (702,180,false,false), (703,60,false,false), (704,45,false,false),
(705,45,false,false), (706,45,false,false), (707,75,false,false), (708,120,false,false), (709,60,false,false), (710,120,false,false), (711,60,false,false), (712,190,false,false),
(713,55,false,false), (714,190,false,false), (715,45,false,false), (716,45,true,false), (717,45,true,false), (718,3,true,false), (719,3,false,true), (720,3,false,true),
(721,3,false,true), (722,45,false,false), (723,45,false,false), (724,45,false,false), (725,45,false,false), (726,45,false,false), (727,45,false,false), (728,45,false,false),
(729,45,false,false), (730,45,false,false), (731,255,false,false), (732,120,false,false), (733,45,false,false), (734,255,false,false), (735,127,false,false), (736,255,false,false),
(737,120,false,false), (738,45,false,false), (739,225,false,false), (740,60,false,false), (741,45,false,false), (742,190,false,false), (743,75,false,false), (744,190,false,false),
(745,90,false,false), (746,60,false,false), (747,190,false,false), (748,75,false,false), (749,190,false,false), (750,60,false,false), (751,200,false,false), (752,100,false,false),
(753,190,false,false), (754,75,false,false), (755,190,false,false), (756,75,false,false), (757,120,false,false), (758,45,false,false), (759,140,false,false), (760,70,false,false),
(761,235,false,false), (762,120,false,false), (763,45,false,false), (764,60,false,false), (765,45,false,false), (766,45,false,false), (767,90,false,false), (768,45,false,false),
(769,140,false,false), (770,60,false,false), (771,60,false,false), (772,3,true,false), (773,3,true,false), (774,30,false,false), (775,45,false,false), (776,70,false,false),
(777,180,false,false), (778,45,false,false), (779,80,false,false), (780,70,false,false), (781,25,false,false), (782,45,false,false), (783,45,false,false), (784,45,false,false),
(785,3,true,false), (786,3,true,false), (787,3,true,false), (788,3,true,false), (789,45,true,false), (790,45,true,false), (791,45,true,false), (792,45,true,false),
(793,45,false,false), (794,45,false,false), (795,45,false,false), (796,45,false,false), (797,45,false,false), (798,45,false,false), (799,45,false,false), (800,255,true,false),
(801,3,false,true), (802,3,false,true), (803,45,false,false), (804,45,false,false), (805,30,false,false), (806,30,false,false), (807,3,false,true), (808,3,false,true),
(809,3,false,true), (810,45,false,false), (811,45,false,false), (812,45,false,false), (813,45,false,false), (814,45,false,false), (815,45,false,false), (816,45,false,false),
(817,45,false,false), (818,45,false,false), (819,255,false,false), (820,90,false,false), (821,255,false,false), (822,120,false,false), (823,45,false,false), (824,255,false,false),
(825,120,false,false), (826,45,false,false), (827,255,false,false), (828,127,false,false), (829,190,false,false), (830,75,false,false), (831,255,false,false), (832,127,false,false),
(833,255,false,false), (834,75,false,false), (835,255,false,false), (836,45,false,false), (837,255,false,false), (838,120,false,false), (839,45,false,false), (840,255,false,false),
(841,45,false,false), (842,45,false,false), (843,255,false,false), (844,120,false,false), (845,45,false,false), (846,255,false,false), (847,60,false,false), (848,75,false,false),
(849,45,false,false), (850,190,false,false), (851,75,false,false), (852,180,false,false), (853,45,false,false), (854,120,false,false), (855,60,false,false), (856,235,false,false),
(857,120,false,false), (858,45,false,false), (859,255,false,false), (860,120,false,false), (861,45,false,false), (862,45,false,false), (863,90,false,false), (864,30,false,false),
(865,45,false,false), (866,45,false,false), (867,90,false,false), (868,200,false,false), (869,100,false,false), (870,45,false,false), (871,75,false,false), (872,190,false,false),
(873,75,false,false), (874,60,false,false), (875,60,false,false), (876,30,false,false), (877,180,false,false), (878,190,false,false), (879,90,false,false), (880,45,false,false),
(881,45,false,false), (882,45,false,false), (883,45,false,false), (884,45,false,false), (885,45,false,false), (886,45,false,false), (887,45,false,false), (888,10,true,false),
(889,10,true,false), (890,255,true,false), (891,3,true,false), (892,3,true,false), (893,3,false,true), (894,3,true,false), (895,3,true,false), (896,3,true,false),
(897,3,true,false), (898,3,true,false), (899,135,false,false), (900,115,false,false), (901,75,false,false), (902,135,false,false), (903,135,false,false), (904,135,false,false),
(905,3,true,false), (906,45,false,false), (907,45,false,false), (908,45,false,false), (909,45,false,false), (910,45,false,false), (911,45,false,false), (912,45,false,false),
(913,45,false,false), (914,45,false,false), (915,255,false,false), (916,100,false,false), (917,255,false,false), (918,120,false,false), (919,190,false,false), (920,30,false,false),
(921,190,false,false), (922,80,false,false), (923,45,false,false), (924,150,false,false), (925,75,false,false), (926,190,false,false), (927,90,false,false), (928,255,false,false),
(929,120,false,false), (930,45,false,false), (931,190,false,false), (932,255,false,false), (933,120,false,false), (934,45,false,false), (935,90,false,false), (936,25,false,false),
(937,25,false,false), (938,190,false,false), (939,50,false,false), (940,180,false,false), (941,90,false,false), (942,150,false,false), (943,75,false,false), (944,190,false,false),
(945,90,false,false), (946,190,false,false), (947,45,false,false), (948,190,false,false), (949,90,false,false), (950,120,false,false), (951,190,false,false), (952,75,false,false),
(953,190,false,false), (954,45,false,false), (955,120,false,false), (956,60,false,false), (957,190,false,false), (958,90,false,false), (959,45,false,false), (960,255,false,false),
(961,50,false,false), (962,25,false,false), (963,200,false,false), (964,45,false,false), (965,190,false,false), (966,75,false,false), (967,190,false,false), (968,25,false,false),
(969,70,false,false), (970,25,false,false), (971,120,false,false), (972,60,false,false), (973,100,false,false), (974,150,false,false), (975,50,false,false), (976,100,false,false),
(977,25,false,false), (978,100,false,false), (979,45,false,false), (980,90,false,false), (981,45,false,false), (982,45,false,false), (983,25,false,false), (984,30,false,false),
(985,50,false,false), (986,50,false,false), (987,30,false,false), (988,30,false,false), (989,30,false,false), (990,30,false,false), (991,50,false,false), (992,50,false,false),
(993,30,false,false), (994,30,false,false), (995,30,false,false), (996,45,false,false), (997,25,false,false), (998,10,false,false), (999,45,false,false), (1000,45,false,false),
(1001,6,true,false), (1002,6,true,false), (1003,6,true,false), (1004,6,true,false), (1005,10,false,false), (1006,10,false,false), (1007,3,true,false), (1008,3,true,false),
(1009,5,false,false), (1010,5,false,false), (1011,45,false,false), (1012,120,false,false), (1013,60,false,false), (1014,3,true,false), (1015,3,true,false), (1016,3,true,false),
(1017,5,true,false), (1018,10,false,false), (1019,10,false,false), (1020,10,false,false), (1021,10,false,false), (1022,10,false,false), (1023,10,false,false), (1024,255,true,false),
(1025,3,false,true)
on conflict (id) do update set capture_rate = excluded.capture_rate, legendary = excluded.legendary, mythical = excluded.mythical;

-- 2) Poké Bolas de cada treinador
create table if not exists public.pokehub_balls (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  balls int not null default 30 check (balls between 0 and 30),
  refill_at timestamptz,
  throws int not null default 0
);

-- 3) Pokémon capturados (o PC)
create table if not exists public.pokehub_catches (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  species int not null references public.pokehub_species(id),
  shiny boolean not null default false,
  nickname text check (nickname is null or (char_length(nickname) between 1 and 12 and nickname ~ '^[[:alnum:]_ .À-ÿ-]+$')),
  friendship int not null default 0 check (friendship between 0 and 255),
  caught_at timestamptz not null default now()
);
create index if not exists pokehub_catches_profile_idx on public.pokehub_catches (profile_id, caught_at desc);

alter table public.pokehub_species enable row level security;
alter table public.pokehub_balls enable row level security;
alter table public.pokehub_catches enable row level security;

drop policy if exists "especies visiveis" on public.pokehub_species;
create policy "especies visiveis" on public.pokehub_species for select to anon, authenticated using (true);
drop policy if exists "capturas visiveis" on public.pokehub_catches;
create policy "capturas visiveis" on public.pokehub_catches for select to anon, authenticated using (true);

revoke all on public.pokehub_species from anon, authenticated;
grant select on public.pokehub_species to anon, authenticated;
revoke all on public.pokehub_catches from anon, authenticated;
grant select on public.pokehub_catches to anon, authenticated;
revoke all on public.pokehub_balls from anon, authenticated;   -- só pelas funções abaixo

-- 4) ranking ganha o jogo "safari" (espécies diferentes capturadas)
alter table public.pokehub_scores drop constraint if exists pokehub_scores_game_check;
alter table public.pokehub_scores add constraint pokehub_scores_game_check check (game in ('quiz', 'battle', 'dex', 'safari'));

-- 5) estado das Poké Bolas (aplica a recarga quando o prazo passou)
create or replace function public.pokehub_safari_state(p_profile uuid, p_secret text)
returns table (balls int, refill_at timestamptz, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_b int; v_r timestamptz;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select b.balls, b.refill_at into v_b, v_r from public.pokehub_balls b where b.profile_id = p_profile;
  if not found then return query select 30, null::timestamptz, now(); return; end if;
  if v_b = 0 and v_r is not null and v_r <= now() then
    update public.pokehub_balls b set balls = 30, refill_at = null where b.profile_id = p_profile;
    v_b := 30; v_r := null;
  end if;
  return query select v_b, v_r, now();
end $$;

-- 6) lançar uma Poké Bola: o banco sorteia o Pokémon, o brilho e a captura
create or replace function public.pokehub_safari_throw(p_profile uuid, p_secret text)
returns table (species int, shiny boolean, caught boolean, shakes int, balls int, refill_at timestamptz,
               catch_id bigint, is_new boolean, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_b int; v_r timestamptz; v_pick double precision := random();
  v_sp int; v_cr int; v_sh boolean; v_ok boolean; v_shk int; v_id bigint := null; v_new boolean := false; v_cnt int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  insert into public.pokehub_balls as b (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select b.balls, b.refill_at into v_b, v_r from public.pokehub_balls b where b.profile_id = p_profile for update;
  if v_b = 0 and v_r is not null and v_r <= now() then v_b := 30; v_r := null; end if;
  if v_b <= 0 then
    return query select null::int, false, false, 0, 0, v_r, null::bigint, false, now(); return;
  end if;

  -- Pokémon comuns aparecem mais (peso = taxa de captura + 15)
  select s.id, s.capture_rate into v_sp, v_cr from (
    select x.id, x.capture_rate, sum(x.capture_rate + 15) over (order by x.id) as cum, sum(x.capture_rate + 15) over () as tot
    from public.pokehub_species x) s
  where s.cum >= v_pick * s.tot order by s.cum limit 1;

  v_sh := random() < 1.0 / 256;                                -- brilhante: 1 em 256
  v_ok := random() < 1.35 * (0.04 + 0.21 * v_cr / 255.0);      -- de 5,4% (lendários) a 33,75% (comuns)
  v_shk := case when v_ok then 3 else floor(random() * 3)::int end;

  v_b := v_b - 1;
  if v_b = 0 then v_r := now() + interval '12 hours'; end if;
  update public.pokehub_balls b set balls = v_b, refill_at = v_r, throws = b.throws + 1 where b.profile_id = p_profile;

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

  return query select v_sp, v_sh, v_ok, v_shk, v_b, v_r, v_id, v_new, now();
end $$;

-- 7) PC: afagar, dar apelido ou soltar um Pokémon
create or replace function public.pokehub_pc_action(p_profile uuid, p_secret text, p_catch bigint, p_action text, p_value text default null)
returns int
language plpgsql security definer set search_path = '' as $$
declare v_f int; v_nick text := nullif(btrim(coalesce(p_value, '')), '');
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if not exists (select 1 from public.pokehub_catches c where c.id = p_catch and c.profile_id = p_profile) then
    raise exception 'pokemon nao encontrado' using errcode = 'P0002';
  end if;
  if p_action = 'pet' then
    update public.pokehub_catches c set friendship = least(255, c.friendship + 5) where c.id = p_catch returning c.friendship into v_f;
    return v_f;
  elsif p_action = 'rename' then
    update public.pokehub_catches c set nickname = v_nick where c.id = p_catch;
    return 0;
  elsif p_action = 'release' then
    delete from public.pokehub_catches c where c.id = p_catch;
    return 0;
  end if;
  raise exception 'acao invalida' using errcode = '22023';
end $$;

revoke all on function public.pokehub_safari_state(uuid, text) from public;
revoke all on function public.pokehub_safari_throw(uuid, text) from public;
revoke all on function public.pokehub_pc_action(uuid, text, bigint, text, text) from public;
grant execute on function public.pokehub_safari_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_safari_throw(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_pc_action(uuid, text, bigint, text, text) to anon, authenticated;

-- a view do ranking passa a mostrar também o jogo "safari" (não precisa mudar nada nela)
notify pgrst, 'reload schema';
