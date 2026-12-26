# Histórico de versões do POKE HUB

A versão aparece no canto do menu principal e no topo da Pokédex. Ela vem de `public/js/versao.js`.

## Como versionar

- Cada atualização entregue ganha o próximo número: v26, v27, v28... (com ou sem migração nova).
- Correção pequena logo depois, sem mudança de recurso: v25.1, v25.2...
- Em cada atualização, mude o número em três lugares: `VERSAO` em `public/js/versao.js`, `version` em `package.json` (ex.: `26.0.0`) e uma seção nova no topo deste arquivo.
- Migração nova continua com o número próprio dela (`0025_...sql`); ele não precisa bater com a versão.

## v107 · 2026-12-26 · Vitória guardada

A vitória de ginásio, da Equipe Eclipse e do Modo História se perdia quando a internet caía no fim da luta. Sem migração.

- **`Market.report`** (`js/market.js`): manda o resultado até 3 vezes, com 12 s de limite cada, e diz se uma tentativa pode ter valido sem resposta.
- **Ginásio:** botão "Tentar registrar de novo"; "Revanche" só aparece depois do registro, porque abriria outra luta por cima. Se só a resposta se perdeu, `pokehub_badges` diz se a vitória valeu.
- **Equipe Eclipse:** o mesmo botão; a vitória que já tinha valido é reconhecida por `total_wins`.
- **História:** a parte fica em `S.redo`; a janela troca Jogar por "Tentar registrar de novo" e tenta sozinha ao abrir. Sem internet, ela mantém o último progresso que veio do servidor.
- Prazo do servidor: 3 horas no ginásio, 30 minutos na Eclipse e na história. Fechar ou recarregar o jogo antes de registrar ainda perde a vitória.

Para desfazer: reverter o PR.

## v106 · 2026-12-26 · Tudo cabe na tela

Correção de 13 achados do Jumento (16 a 21, 32, 39, 40, 42, 43, 44 e 46), sem migração. O visual fica em `css/ajustes-v106.css`.

- **Batalha (20):** o selo de IV vai para a linha da habilidade; nome e nível ficam inteiros no celular em pé.
- **Pokémon no ar (44):** `data/sprites-base.json`, gerado por `scripts/sprites-base.py`, traz o espaço vazio embaixo de cada sprite do Showdown, que o navegador não deixa medir.
- **Teclado (40):** o foco volta para LUTAR, ou para o próximo Pokémon, no fim do turno.
- **Celular deitado (46):** cenas da vila com personagens na escala 2x e na linha do caminho; o seu Pokémon cabe embaixo do cartão de vida.
- **Cortes no celular (16 a 19, 21, 32, 39):** Masmorra, Pesca, Liga, Copa, Temporada, Creche, e as barras de Reide, Creche e Carinho.
- **Torre fechada (42):** faltava fechar o cartão claro (`js/torre.js`) e o texto "Próximo andar" ficava ilegível dentro dele.
- **Passe (43):** preço legível no botão amarelo.

Para desfazer: reverter o PR.

## v105 · 2026-12-26 · Achei o meu Pokémon

Correção de 5 achados do Jumento (31, 36, 37, 38 e 41), sem migração.

- **Busca única (37):** `monFinder` (`js/core.js`) ignora acento, espaço e sinal, e olha o apelido e o nome da espécie. Vale no PC, Creche, Concurso, Reide, trocas, Carinho, Masmorra e ao montar o time.
- **Quem tem muitos Pokémon (36):** campo de busca no Carinho e na Masmorra. Trocas carrega o PC do amigo de 1.000 em 1.000 até o fim (antes parava em 600) e também tem busca.
- **Hora do servidor (38):** `Safari.now()` em "Duelos de hoje" e no prazo do Reide.
- **PC vazio (41):** a frase "Nenhum Pokémon com esse filtro" só aparece para quem tem Pokémon.
- **Trocar o apelido (31):** o campo pede de 3 a 16 letras, como o banco.

Para desfazer: reverter o PR.

## v104 · 2026-12-26 · A luta certa, o prêmio certo

Correção de 9 achados do Jumento (22, 23, 25, 27, 30, 34, 35, 45 e o prêmio do Reide).

- **Reide:** com conta, `finish()` usa `Market.settle`. O prêmio não é mais anunciado quando o servidor não respondeu.
- **Liga (27):** "Tentar registrar de novo", como na Torre. Se a vitória já tinha valido e só a resposta se perdeu, a Liga segue.
- **Ginásio, Eclipse e história (30):** a luta espera o `_start` do servidor. Se ele falha, o jogo avisa antes, e não depois da vitória.
- **Partida livre (45):** `B.free` marca a luta livre; a tela não reaproveita mais o fim de um duelo, da Torre ou da Liga.
- **Doce Raro e evolução (25):** sem resposta, o jogo recarrega o PC e diz o que aconteceu de verdade.
- **Quiz (23):** a pergunta só abre com a imagem pronta. Sem ela, "Tentar de novo", e a sequência continua.
- **Sair de minijogo (34):** `Quit` (`js/navegacao.js`) pergunta no botão de parar, na seta e no voltar do celular.
- **Virada do dia (35):** `NewDay` (`js/navegacao.js`) recarrega a tela aberta quando muda o dia de Brasília, sem interromper um jogo.
- **Duelo dobrado (22):** migração 0069, um começo de duelo por vez para cada treinador.

Para desfazer: reverter o PR e rodar `supabase/desfazer/0069_um_duelo_por_vez_desfazer.sql`.

## v103 · 2026-12-26 · Sem medo da internet

Correção de 5 achados do Jumento (24, 26, 28, 29 e 33).

- **Torre, vitória sem internet (26):** a tela dizia que a subida tinha acabado e oferecia "Subir de novo", que jogava fora a subida guardada. Agora o botão principal é "Tentar registrar de novo". Se o andar já tinha valido e só a resposta se perdeu, a subida segue para o próximo.
- **Torre, "Continuar" sem efeito (28):** quando um Pokémon da subida saiu do PC, a tela explica e oferece recomeçar. Ela também mostra o time da subida, e não o atual.
- **Batalha presa em "Embaralhando as cartas" (24):** se os dados da luta falham ou passam de 20 s, aparece "A luta não carregou" com "Tentar de novo". Vale para todos os modos. `lazy()` (`js/core.js`) guardava a falha para sempre; agora busca de novo.
- **Fim de minijogo sem internet (29):** Masmorra, Café, Escavação, Insetos, Laço, Pinball, Fotos e Concurso usam `Market.settle`: 3 tentativas e depois a pergunta "Tentar de novo" ou "Sair sem o prêmio". Com conta, `Market.credit` não mostra mais o saldo guardado no aparelho.
- **Botão voltar preso na Vila (33):** sair de uma luta da Equipe Eclipse ou da história volta no histórico (`openVil` e `leaveVil` em `js/viloes.js`) em vez de empilhar outra tela.
- Sem migração. Para desfazer: voltar o merge.

## v102 · 2026-12-24 · Presente não se troca

- **Trocas:** o Pokémon que nasce do ovo misterioso da beta (origem `beta`) não pode mais ser oferecido nem pedido, para ninguém criar outra conta e passar o lendário para a principal. Vale também para quem evoluir depois e para os que já nasceram. Ninguém perde Pokémon: cada um fica com o dono atual. O banco recusa, e a tela mostra um cadeado e explica. O PC também avisa em Trocar e nos dados de captura, e a tela Ovos diz isso quando ele nasce.
- Propostas abertas com um deles são encerradas pela migração (no dia da entrega não havia nenhuma, nem troca feita).
- **História:** contra Vera e Dante, a luta dizia "Vera e Dante mandou". Agora diz "mandaram" (`foeSent` em `js/batalha.js`, achado 15 do Jumento).
- Migração `0068_beta_sem_troca.sql`. Para desfazer: voltar o merge e rodar `supabase/desfazer/0068_beta_sem_troca_desfazer.sql`.

## v101 · 2026-12-23 · Revanche justa

- **História, capítulo 2:** as cartas sorteadas vinham no nível 50 e de qualquer espécie contra times evoluídos de nível maior. Em mais de 100 lutas cada, um robô que joga bem, sem usar itens, venceu 12% contra o Dr. Vulto (nível 56) e 34% contra o Ravi da parte 1 (nível 52). Agora as cartas chegam no nível do oponente, e 1 (Vulto) ou 2 (Ravi) das 5 têm vantagem de tipo, marcadas com ★ como nos ginásios. O mesmo robô passou a vencer 52% contra o Vulto e 60% contra o Ravi. Os times, os níveis e os prêmios dos rivais não mudaram. É o campo `hand` em `CHS` (`js/historia.js`).
- **Meu Time:** quando os 5 do time saem do PC, o topo da tela avisa, diz quem está defendendo no lugar e leva a montar outro time. Antes aparecia a tela de quem nunca montou um time. Amigos e o botão do menu também dizem isso.
- Sem migração. Para desfazer: voltar o merge.

## v100 · 2026-12-23 · Todo acerto vale

- **Quem é esse Pokémon?:** cada acerto paga 1 PokéMoeda até a sequência passar o recorde pessoal. Acima do recorde, paga 5, até 300 dessas por dia; depois das 300, volta a pagar 1. As de 1 não têm limite por dia. Antes eram 5 por acerto e nada depois de 300.
- Quem nunca jogou não tem recorde, então começa ganhando 5.
- O banco compara a sequência com o recorde guardado. A tela mostra quanto vale o próximo acerto. Continua valendo no máximo 1 acerto pago a cada 1,5 s.
- Páginas da v99 ainda abertas seguem com a regra antiga até recarregar.
- Migração `0067_quiz_recorde.sql`. Para desfazer: voltar o merge e rodar `supabase/desfazer/0067_quiz_recorde_desfazer.sql`.

## v99 · 2026-12-23 · Duelos de hoje

- **Time incompleto também defende:** quem ficava com menos de 5 no time de ataque sumia da lista de adversários e protegia os pontos do ranking. Agora defende o time de defesa, se estiver completo; senão o de ataque; senão o que sobrou dele, com as vagas preenchidas pelos Pokémon de nível mais alto do PC. Só fica de fora quem nunca registrou um time ou tem menos de 5 Pokémon. Quem está incompleto continua sem poder desafiar. Vale na lista de amigos, na Temporada, no Ranking, em Treinadores online e na Copa, onde a vitória sem luta fica só para o rival sem 5 Pokémon.
- **Duelos de hoje:** a lista de Batalha contra amigos mostra quantos pontos cada duelo vale (vitória e derrota), quem já valeu hoje, quantos faltam e o saldo do dia. Quem ainda vale pontos vem primeiro.
- **Torre:** sem time completo, o texto e o botão levam a Meu Time, e não mais à aba Amigos.
- Migração `0066_vaga_defendida.sql`. Para desfazer: voltar o merge e rodar `supabase/desfazer/0066_vaga_defendida_desfazer.sql`.

## v98 · 2026-12-23 · O ovo misterioso

- **Evento da versão beta:** todo treinador, novo ou antigo, recebe um ovo misterioso (30 passos) de onde sempre nasce um lendário aleatório. O jogo não conta o que há dentro; o sininho e a tela Ovos só avisam que ele apareceu. Um por conta. Para encerrar: `pokehub_beta_open()` devolve `false`.
- **Fila de ovos:** 9 lugares. O ovo do dia não espera mais o anterior chocar, e a primeira vitória do dia num duelo contra um amigo dá mais um.
- **Incubadoras:** a do ninho é de todos e não acaba. No Market, cada uma custa 300 PokéMoedas, choca 3 ovos e some; dá para ter 4 ao mesmo tempo. Cada passo vale para todos os ovos que estão chocando.
- Quem já tinha um ovo começado continua com os passos. Páginas da v97 ainda abertas seguem funcionando.
- Migração `0065_fila_ovos.sql`. Para desfazer: voltar o merge e rodar `supabase/desfazer/0065_fila_ovos_desfazer.sql`, que devolve em PokéMoedas os usos que sobraram.

## v97 · 2026-12-23 · Avisos mais claros

Correções dos achados do Jumento de 23/12.

- **Compra sem resposta:** o Market dizia "Nada foi cobrado" quando a resposta se perdia, mas a compra podia ter sido feita, e quem tentava de novo pagava duas vezes. Agora `Market.unsure` busca o saldo e a bolsa e pede para conferir. Vale para bolas, doces, itens, Megabola (com os Diamantes), pedras, MTs, varas, itens para segurar, vendas e troca por Diamantes.
- **Time incompleto:** Meu Time mostra a vaga vazia e o aviso de que ninguém consegue te desafiar. O banco encurta a lista quando um Pokémon sai do PC, e o aviso esperava uma vaga vazia.
- **Trocas:** quem aceita também é avisado quando o Pokémon que vai dar está no time de batalha.
- **Golpes de MT:** Esquecer pede um segundo toque e diz se a MT se perde. Quando o Pokémon já sabe os golpes das suas MTs, a tela diz isso.
- **Captura:** as Megabolas aparecem junto das outras bolas do topo.
- **Torre:** "NOVO RECORDE!" só aparece quando o recorde aumenta.
- **Copa:** a vitória contra um time incompleto não promete mais que você passou; o rival ainda pode lutar até a meia-noite.
- **Textos:** "1 pedido" no Café, "Vera e Dante venceram", "2 Revives" e "um Pokémon saiu do PC".
- Sem migração. Para desfazer: voltar o merge.

## v96 · 2026-12-23 · Megabola

- **Megabola:** bola nova com o sprite da Park Ball (amarela, azul e branca) e 80% de chance de captura com qualquer Pokémon. Doces e a qualidade do arremesso não mudam essa chance; brilhante continua garantido.
- **Compra com Diamantes** no Market: 3 cada (`pokehub_mega_price` no banco, `MEGA_PRICE` em `market.js`), sempre com confirmação. Cabem até 10.
- **Lugar próprio na bolsa** (`pokehub_balls.mega`): não ocupa o Cinto de Bolas, não conta na recarga grátis de 12 h, não aparece em moitas, prêmios ou drops e não se vende.
- **Só sai quando é escolhida:** botão MEGA (tecla 4) na tela de captura. A cada Pokémon novo, a escolha volta para a bola comum. O Jardim nunca gasta Megabolas.
- Sem a migração, ela não aparece.
- Migração `0064_megabola.sql`. Para desfazer: voltar o merge e rodar `supabase/desfazer/0064_megabola_desfazer.sql`, que devolve em Diamantes as que sobraram na bolsa.

## v95 · 2026-12-23 · Entrar antes de jogar

- **Página de entrada:** sem conta neste navegador, o jogo abre numa página com Entrar e Criar conta, e o menu só aparece depois. Vale para qualquer endereço do site (`#mapa`, `#time`...), que abre logo depois da entrada, e para quem sai da conta.
- É a janela de perfil de sempre em tela cheia (`Rank.enter`, `css/entrada.css`, prefixo `en-`), com o código de recuperação. Quem já tem a conta aberta não vê nada diferente, nem sem internet.
- Os dados do jogo carregam por trás enquanto a pessoa digita (`bootData` em `core.js`).
- Com o jogo fechado, a página de manutenção ou de erro continua vindo primeiro.
- Sem migração. Para desfazer: voltar o merge.

## v94 · 2026-12-23 · Perfil só do painel

- **O perfil de administrador não joga mais:** ele abre direto no painel, em tela inteira, com Minha conta e Sair. O menu, o mapa e o resto do jogo nem carregam (`Site.only`, `Admin.only`).
- Saíram o atalho em Ajustes e a faixa de aviso, que só serviam para o administrador dentro do jogo.
- Com o jogo fechado, ninguém joga.
- O administrador não aparece como online. Em Trocas, só aparecem treinadores que têm algum Pokémon.
- Sem migração. Para desfazer: voltar o merge.

## v93 · 2026-12-23 · Painel do administrador

- **Painel do administrador** (`#admin`, `js/admin.js`, `Admin`, `css/admin.css`, prefixo `adm-`): escolhe entre Jogo no ar, Manutenção e Página de erro, com recado, previsão de volta, prévia e confirmação antes de ligar. O atalho aparece em Ajustes, só para administradores.
- **Páginas de manutenção e de erro** (`js/site.js`, `Site`, `css/site.css`, prefixo `sx-`): ficam no lugar do jogo e saem sozinhas quando ele volta. Quem está jogando é avisado em até 1 minuto. O administrador entra por "Entrar como administrador" e vê uma faixa enquanto o jogo está fechado.
- **O bloqueio também é no banco:** com o jogo fechado, `pokehub_check` responde `site fechado` para quem não é administrador.
- A previsão é só um aviso: o jogo não abre sozinho. O prazo de 3 horas dos duelos continua correndo com o jogo fechado.
- Administradores ficam em `pokehub_admins` e só entram por SQL no servidor.
- Sem a migração, o jogo fica sempre aberto.
- Migração `0063_painel_admin.sql`. Para desfazer: voltar o merge e rodar `supabase/desfazer/0063_painel_admin_desfazer.sql`.

## v92 · 2026-12-23 · Gadgets

- **Aba Gadgets no Market** (`#gadgets`, `js/estoque.js`, `Stock`, `css/estoque.css`, prefixo `es-`): três upgrades permanentes de estoque, pagos com PokéMoedas, com preço que sobe a cada nível.
  - **Cinto de Bolas:** 30 bolas no total, +10 por nível, até 130 (10 níveis, de 300 a 6.600).
  - **Mochila de Batalha:** 10 de cada item, +5 por nível, até 50 (8 níveis, de 400 a 5.300).
  - **Pote de Doces:** 50 doces, +25 por nível, até 200 (6 níveis, de 200 a 2.200).
- **O limite novo vale em tudo:** Market, moitas, prêmio de captura, Passe, login, promoções, Pomar e Jardim. O resto do código pergunta `Stock.cap('balls' | 'items' | 'candy')`; no banco, `pokehub_storage_cap`.
- **Equilíbrio:** até 10 de cada item por luta (`ITEM_FIGHT` em `batalha.js`), guardado também no duelo retomado. A recarga grátis de 12 h continua em 30 Poké Bolas.
- Com mais de 30 bolas de espaço, as bolinhas da bolsa viram uma barra com os três tipos.
- Arte própria em `assets/gadgets/` (`scripts/gadgets-arte.py`).
- Sem a migração, os limites antigos continuam e a aba avisa.
- Migração `0062_gadgets.sql`. Para desfazer: voltar o merge e rodar `supabase/desfazer/0062_gadgets_desfazer.sql`, que devolve as PokéMoedas gastas e paga o que passar dos limites antigos.

## v91 · 2026-12-22 · Vila Aurora nova

- **Pintura nova da Vila Aurora**, enviada pelo Gabriel: `assets/marca/vila-aurora.webp` (1344x756).
- **Menu principal:** a pintura cobre a tela toda. Saíram o céu azul-marinho, a lua, as nuvens e as estrelas, porque o céu já vem na pintura; os vaga-lumes ficaram.
- **Tela de carregamento:** a mesma pintura, escurecida como antes.
- **Cenas na vila** (chegada e capítulos 1, 2 e 3): fundo novo. O tamanho segue a linha dos pés (`--pe` em `cena.css`), para os personagens pisarem no chão e na ponte, não na água.
- **Eclipse do capítulo 3:** `assets/cenas/vila-aurora-eclipse.webp`, a mesma vila com a luz roxa (`scripts/eclipse-arte.py`), nas cenas e na batalha contra o Ravi.
- Os arquivos antigos (`vila-cena.webp`, `vila-panorama.jpg`, `vila-eclipse.webp`) continuam no site para quem ainda tem os roteiros guardados no aparelho.
- Só visual, sem migração. Para desfazer: voltar o merge.

## v90 · 2026-12-22 · Vulcão e ruína

- **Dois cenários de batalha** feitos pelo Gabriel, em `assets/cenarios/`: `vulcao.webp` (vulcão desativado) e `ruina.webp`.
- **Torre:** todos os andares na ruína, no lugar do ginásio. Os chefes (a cada 10 andares) continuam no estádio da Liga.
- **Duelos entre amigos e Copa:** número do duelo par = vulcão, ímpar = campo de antes, então a luta retomada e o replay mostram o mesmo lugar. Replays antigos de número par também passam a mostrar o vulcão. No treino, sorteio.
- **Partida livre:** sorteio entre o vulcão e a arena de antes.
- Enquadramento em `batalha-hud.css` (`--z` e `--bx`), sem `pixelated`, porque o traço destas pinturas é fino.
- Só visual, sem migração. Para desfazer: voltar o merge.

## v89 · 2026-12-22 · Tudo no lugar

- **Ranking** (e as listas da Temporada e da Torre): foto e moldura sempre redondas e no mesmo eixo, com ou sem moldura; a faixa do nome não estica mais (era atingida por `.rlist img{height:40px}`); linhas da mesma altura no Ranking; pontos alinhados à direita.
- **Símbolos de tipo:** centro da etiqueta alinhado com o nome (antes, 4 px abaixo).
- **Pokémon esticados:** toda imagem mantém a proporção (`img{object-fit:contain}` em `base.css`), e nas fileiras de time os pés ficam na mesma linha. No círculo do time de batalha, o desenho cabe inteiro.
- **Poké Bolas:** o `max-width:100%` geral deixava a imagem com metade do tamanho e fora do centro na Bag, na Captura e na Pokédex. As bolinhas pequenas (bolsa do Market, times da batalha) têm o miolo proporcional.
- **Batalha:** os cenários são aproximados a partir do pé da tela (`--z` e `--bx` em `batalha-hud.css`) para o adversário pisar no chão, e não flutuar na frente da arquibancada.
- **Medalhas:** a metade de baixo da Poké Bola é redonda.
- Só visual, sem migração. Para desfazer: voltar o merge.

## v88 · 2026-12-22 · Continuar o duelo

- **Duelo interrompido pode continuar** (`js/retomar.js`, `Keep`, `css/retomar.css`, prefixo `rt-`): a luta fica guardada no aparelho a cada escolha (vida, estados, itens, clima, Mega e Dynamax, replay). Se a página fechar ou o treinador sair da tela, o botão CONTINUAR DUELO aparece no menu, em Batalha contra amigos e no sininho. Vale também para a luta da Copa contra um amigo.
- **Limites, no banco:** 3 horas de prazo e 3 retomadas por duelo. O golpe já escolhido é repetido na volta, então fechar a página não serve para trocar de ideia. Passou do prazo, conta como derrota mesmo que o treinador não volte: a primeira visita de qualquer um fecha os vencidos.
- **Desafiar com um duelo aberto** agora pergunta antes: continuar ou desistir e começar outro. Antes, o duelo aberto virava derrota sem aviso.
- **Correção (achado do Jumento):** um duelo esquecido era fechado com a data do dia em que o treinador voltava e gastava o duelo valendo pontos daquele dia. O dia de um duelo agora é sempre o dia em que ele começou.
- **Correção:** quem vencia em menos de 20 s e saía da tela antes do registro perdia o resultado, e o duelo ficava aberto.
- **Resultado sem internet:** fica guardado e é enviado sozinho quando a conexão volta, com o replay.
- Os duelos antigos e os pontos já dados não mudam.
- Sem a migração, os duelos funcionam como antes e não há retomada.
- Migração `0061_retomar_duelo.sql`. Para desfazer: voltar o merge e rodar `supabase/desfazer/0061_retomar_duelo_desfazer.sql`.

## v87 · 2026-12-22 · Time de defesa

- **Dois times** em Meu Time (`#time` e `#defesa`) e em Batalha contra amigos: o de ataque, com que você desafia, sobe a Torre, joga o capítulo 3 e cuida do Jardim, e o de defesa, que a CPU controla quando alguém desafia você. O mesmo Pokémon pode estar nos dois. Sem defesa montada (ou com ela incompleta), o time de ataque defende, como antes.
- **A melhor defesa do PC** (`js/defesa.js`, `css/defesa.css`, prefixo `df-`): compara com os times de ataque de quem já desafiou você e dos outros treinadores, até 8, com as contas do Raio X. Mostra o resultado contra cada um.
- **Testar:** treino do seu ataque contra a sua defesa, sem pontos nem PokéMoedas.
- Quem vai desafiar vê o time de defesa na lista de adversários, no Ranking, na Temporada, na Copa e no Raio X.
- O filtro "time" do PC e o aviso das Trocas contam os dois times.
- Sem a migração, o jogo segue com um time só.
- Migração `0060_time_defesa.sql`. Para desfazer: voltar o merge e rodar `supabase/desfazer/0060_time_defesa_desfazer.sql`.

## v86 · 2026-12-22 · Histórico de duelos e replay

- **Duelos** (`#duelos`, `js/duelos.js`, `css/duelos.css`, prefixo `hd-`), no grupo Social do menu: placar contra cada amigo (atacando e defendendo), últimos resultados, sequências, pontos ganhos ou perdidos e a lista completa com filtros. Conta todos os duelos já feitos, a partir de `pokehub_duel_log`.
- **Replay** (`#replay-<número do duelo>`): durante o duelo, `Replay.rec` anota os acontecimentos (entradas, golpes, PS, estados, clima, frases), cerca de 7 KB por luta. Tocador com pausa, 1x/2x/4x, salto por turno, momentos da luta e destaque. Vale também para as lutas da Copa contra amigos; treino não grava.
- **Sininho** avisa quando alguém desafiou o seu time. Placar ao lado de cada treinador e link do replay em Batalha contra amigos.
- `FX.stage()` em `efeitos.js` deixa outro palco usar os efeitos dos golpes.
- Ficam guardados os 40 replays mais novos de cada treinador que atacou. O conteúdo é conferido no servidor (tamanho e dono) e de novo antes de aparecer na tela.
- Sem a migração, o histórico funciona e os replays não aparecem.
- Migração `0059_replays.sql`. Para desfazer: voltar o merge e rodar `supabase/desfazer/0059_replays_desfazer.sql`.

## v85 · 2026-12-22 · Ginásios e mapa novos

- **Sua mão no ginásio:** em toda luta, 2 das 5 cartas chegam com vantagem: golpe super efetivo contra pelo menos 3 dos 5 do líder, sem fraqueza ao tipo dele, de tipos diferentes entre si quando o líder tem mais de uma fraqueza, e com a soma dos IVs maior que a de qualquer Pokémon do líder. ★ no Disco de Duelo, etiqueta VANTAGEM na janela dos IVs com a comparação com o líder e linha no registro da luta. Antes a vantagem era só no tipo da carta (podia vir sem golpe forte) e os IVs eram sorteados, quase sempre abaixo dos do líder.
- **Líderes:** cada um tem um Pokémon principal fixo, que entra por último, e uma fala própria. A ficha mostra o principal, as fraquezas, o prêmio e o recorde.
- **Estrelas** (1 a 3, pelos Pokémon de pé) e **revanche com prêmio**: a primeira vitória do dia em cada ginásio já vencido paga 20 + 5 x número do ginásio.
- **Mapa das insígnias** refeito em pixel art (`scripts/ginasios-mapa.py`, `assets/ginasios/`, `js/ginasios-mapa.js`, `css/ginasios-novo.css`, prefixo `gn-`): uma região por ginásio, as bloqueadas na sombra, o treinador anda até a próxima parada quando ganha uma insígnia, barra de progresso e estojo com estrelas. Versão deitada para telas largas e em pé para o celular.
- Correções: a foto de perfil do treinador não aparecia no mapa, e o mapa abria sempre com o Ginásio 1 selecionado.
- Migração `0058_ginasios_estrelas.sql`. Para desfazer: voltar o merge e rodar `supabase/desfazer/0058_ginasios_estrelas_desfazer.sql`.

## v84 · 2026-12-22 · Copa dos Amigos

- **Torneio da semana** (`#copa`, `js/copa.js`, `css/copa.css`, prefixo `cp-`), no grupo Social do menu: mata-mata com o time registrado. Inscrição de segunda a quinta; quartas na sexta, semifinal no sábado e final no domingo, no horário de Brasília.
- **Chave:** até 4 inscritos começa na semifinal; de 5 a 8, nas quartas; com 9 ou mais são várias chaves. Vagas que sobram viram moradores da vila. A posição sai dos pontos de batalha.
- **A luta:** cada um ataca o time do outro uma vez. Vitória ganha de derrota; depois valem Pokémon de pé e vida (ou nocautes e dano). Quem não luta perde para quem lutou. Luta interrompida pode recomeçar uma vez.
- Contra amigo, a luta também é um duelo normal: vale Ranking, Temporada, missões e PokéMoedas.
- **Prêmios:** campeão 800 PokéMoedas e 2 Diamantes, vice 500 e 1, semifinal 250 e 2 Ultra Balls, participação 100. Galeria de campeões com número de títulos.
- Resumo da Copa em Meu Time e em Batalha contra amigos, avisos no sininho e Raio X do rival da rodada.
- Migração `0057_copa.sql`. Para desfazer: voltar o merge e rodar `supabase/desfazer/0057_copa_desfazer.sql`.

## v83.1 · 2026-12-22 · Correções do relatório do Jumento

- **Masmorra:** Fruta Oran com a vida cheia e Maçã com a barriga cheia avisam e não gastam o item nem o turno.
- **Itens para segurar:** Meu Time, PC e Guia do Time mostram o número usado na ordem, já com o desconto dos itens da Escolha e do Colete Tático.
- **Som no celular (até 620 px):** nas telas com a barra "Menu", o botão fica no topo e rola com a página, sem cobrir respostas, cartões ou botões. No Reide, o texto do próximo chefe ficou curto e o "i" voltou a aparecer inteiro.
- **Minijogos:** a linha de aviso some quando está vazia e o conteúdo vai até o fim da tela (12 telas).
- **Textos:** títulos e avisos com acento (`pixTxt` não tira mais acentos), "Falta 1"/"Faltam 2" (`falt` em `core.js`), "1 treinador atacou", "Capítulos 1 a 3" e o aviso de que a descrição da Pokédex é o texto original em inglês.
- **Letras:** `small` e o contador de moedas da batalha têm no mínimo 12 px.
- Sem migração. Para desfazer: voltar o merge.

## v83 · 2026-12-22 · Itens para segurar

- **37 itens** (`js/segura.js`, `css/segura.css`, prefixo `sg-`), de 300 a 900 PokéMoedas, na prateleira nova do Market: Sobras, Faixa de Foco, Orbe da Vida, itens da Escolha, Colete Tático, Capacete Rochoso, um de força para cada tipo e outros. Um por Pokémon.
- **O melhor item sem pesquisar:** em Meu Time e no PC, a janela do item ordena por quanto cada um aumenta as vitórias daquele Pokémon e compra e entrega ali mesmo. O Guia do Time mostra os 3 melhores itens de cada espécie.
- **Onde valem:** duelo contra amigos (dos dois lados), treino, Torre e capítulo 3 da história. O item nunca gasta: o que é usado numa luta volta na seguinte.
- Conferência em 248 lutas automáticas de 3 contra 3: o lado com o item recomendado venceu 156 (63%).
- **Raio X** conta os itens dos dois times e mostra o que o rival segura. Na batalha, etiqueta no painel e faixa quando o item age.
- Itens da Escolha travam no primeiro golpe, e a trava solta se o golpe não funcionar no alvo.
- Pokémon solto ou trocado devolve o item para a bolsa do dono. O Market compra de volta pela metade.
- Migração `0056_segurar_itens.sql`. Para desfazer: voltar o merge e rodar `supabase/desfazer/0056_segurar_itens_desfazer.sql` (devolve as PokéMoedas).

## v82 · 2026-12-22 · Raio X do duelo

- **Raio X** (`js/raiox.js`, `css/raiox.css`, prefixo `rx-`), no botão ao lado de Desafiar em Batalha contra amigos. Compara os dois times como eles lutam (nível 50, IVs, golpes de MT e habilidades): favorito, equilibrado ou difícil, a melhor carta contra cada Pokémon do rival e a tabela dos 25 confrontos.
- **Time melhor contra aquele amigo:** quando o PC tem 5 que vencem mais confrontos, mostra e leva para o registro.
- **Treinar:** a mesma luta sem abrir partida no servidor. Não vale pontos, PokéMoedas nem temporada.
- Conferência em 211 lutas automáticas: com 15 ou mais confrontos vencidos ("favorito") o time ganhou cerca de 80% das lutas; com menos de 10, cerca de 20%.
- Correções: o erro interno do Market com perfil salvo sem chave (a correção da v81 estava incompleta), líderes mulheres tratadas no masculino, e desafiar sem time registrado agora abre o registro.
- Sem migração. Para desfazer: voltar o merge.

## v81 · 2026-12-22 · Habilidades nas batalhas

- **Habilidades com efeito em todas as batalhas** (livre, ginásios, Liga, Torre, história, Equipe Eclipse e amigos), dos dois lados. Regras em `js/habilidades.js` (`Hab`), ligadas em `js/batalha.js`; estilo em `css/habilidades.css`, prefixo `ha-`.
- **Sem escolha e sem sorte:** cada espécie (e cada Mega) usa sempre a melhor habilidade dela, definida por `scripts/guia-dados.mjs` com as contas da batalha e gravada em `data/habilidades.json`. São 255 habilidades com efeito (`scripts/habilidades-texto.txt`); as que dependem de itens, PP ou batalha em dupla aparecem como "sem efeito".
- **Clima e campos:** sol, chuva, areia, neve, vento, Campo Elétrico, Gramado, Psíquico e de Névoa, por 5 turnos, criados só por habilidades.
- **Na tela:** faixa com o nome quando a habilidade age, etiqueta no painel de cada Pokémon (toque para ler), golpe barrado avisado no botão, e a habilidade no PC, em Meu Time, na Pokédex e no Guia do Time.
- **CPU:** leva em conta as habilidades ao escolher o golpe. Shedinja passa a ter 1 PS, como nos jogos, por causa do Wonder Guard.
- **Guia do Time** recalculado com as habilidades. `golpes.json` ganhou `fl` (contato, soco, mordida, som, bola, corte, pulso, vento, pó e cura, das tabelas do Pokémon Showdown).
- Correção: erro interno do Market ao abrir com perfil salvo (`Luxo` antes da hora).
- Sem migração. Para desfazer: voltar o merge.

## v80 · 2026-12-22 · Guia do Time

- **Guia do Time** (`#guia`, `#guia-<número>`, `#guia-time`; `js/guia.js`, `js/guia-calc.js`, `css/guia.css`, prefixo `gt-`), pedido do Gabriel: montar a melhor equipe sem pesquisar. Fica no grupo Pokémon do menu, em Meu Time e na ficha da Pokédex.
- **Melhor versão:** busca por nome ou número e mostra a evolução mais forte da família, os status no nível 50 com IVs 31 (e da Mega) ao lado dos do seu, os 4 melhores golpes entre os naturais e as MTs/MOs, o que falta fazer (capturar, evoluir, ensinar, quanto custa), tipos fortes e fracos, a habilidade mais usada nos jogos oficiais (com aviso: habilidades não têm efeito nas batalhas do POKE HUB) e um time de 5 em volta dele.
- **Meu time ideal:** compara os Pokémon do PC como estão hoje (IVs e golpes) e escolhe os 5 que mais se completam. "Usar este time" abre o registro já preenchido.
- **Mais fortes:** as 1.025 espécies pela porcentagem de lutas 1 contra 1 vencidas contra as 568 formas finais, com filtros de tipo, lendários e "só os que eu tenho".
- Dados em `data/guia.json` (gerado por `scripts/guia-dados.mjs`, com as mesmas fórmulas da batalha) e `data/habilidades-pt.json`. Rodar o script de novo se mudarem as regras da batalha, as MTs ou as evoluções.
- Sem migração. Para desfazer: voltar o merge.

## v79 · 2026-12-22 · Temporada do mês

- **Temporada mensal das batalhas entre amigos** (`#temporada`, `js/temporada.js`, `css/temporada.css`, prefixo `sn-`). Um mês de Brasília = uma temporada. A primeira é dezembro de 2026 e já conta os duelos desde o dia 1.
- **Pontos** só dos duelos que valem para o ranking (o 1º do dia contra cada adversário): vencer 10, vencer alguém com mais pontos de batalha 15, defender 5, perder atacando 3, desistir 0. Nunca diminuem. Os pontos de batalha (carreira) continuam iguais e não zeram.
- **5 faixas** com prêmio na hora: Bronze (20), Prata (60), Ouro (120), Platina (200) e Mestre (300). No total, 2.300 PokéMoedas, 6 Diamantes, 3 Great e 3 Ultra Balls. **Pódio** quando o mês vira: 1.500 PokéMoedas + 5 Diamantes, 900 + 3 e 500 + 1. Prêmio não resgatado fica guardado.
- A tela mostra os adversários que ainda valem pontos hoje, com o botão Desafiar, a classificação e os campeões dos meses anteriores. Uma faixa resume a temporada em Meu Time, Batalha contra amigos e Ranking; o fim do duelo diz quantos pontos entraram; os avisos lembram dos prêmios e dos últimos 5 dias.
- Migração **0055** (`pokehub_season_state`, `pokehub_season_claim`, tabelas `pokehub_season_final` e `pokehub_season_claims`). Para desfazer: `supabase/desfazer/0055_temporada_desfazer.sql` e voltar o merge.

## v78 · 2026-12-21 · História: capítulo 3

- **Modo História, capítulo 3 "A Imperatriz do Eclipse"**, liberado ao terminar o capítulo 2. Fecha a saga da Equipe Eclipse: um eclipse cobre a Vila Aurora, Ravi cai no controle da Imperatriz e a Professora Celeste revela quem ela é.
- 4 partes: (1) Ravi sob o eclipse, com o vídeo de abertura de rivais (nível 58; 300 PokéMoedas + 4 Ultra Balls); (2) o Comandante Nox no portão da fortaleza (nível 59; 450 + 1 Revive); (3) cena com a Professora Celeste (250); (4) a Imperatriz Astra, com Darkrai (nível 60; 1.000 + 2 Revives + 3 Diamantes).
- **As três lutas usam o Meu Time**, o mesmo das batalhas entre amigos, com os IVs e golpes do PC. Cada um luta no nível do oponente ou no nível da Torre, o que for maior. Sem um time de 5, valem cartas sorteadas no nível do oponente. A janela mostra o time antes da luta, e quem perde tem o botão Cuidar do meu time.
- Arte nova feita com o que o site já tinha (`scripts/eclipse-arte.py`): vila, arena e salão do trono durante o eclipse (`assets/cenas/`) e a Imperatriz (`assets/personagens/imperatriz32.png`, ator `char` 12). As batalhas da história podem ter cenário próprio (`foe.bg`).
- Migração **0054** (`pokehub_story_open`, `pokehub_story_done` e `pokehub_story_json` com o capítulo 3). Para desfazer: `supabase/desfazer/0054_historia_cap3_desfazer.sql` (quem estava no capítulo 3 volta ao fim do capítulo 2) e voltar o merge.

## v77 · 2026-12-21 · Abertura de batalha de rivais

- **Vídeo de abertura antes das batalhas contra o rival Ravi** no Modo História (capítulo 1 e capítulo 2), pedido do Gabriel. Módulo `js/abertura.js` (`Abertura.play('rival')`, devolve uma Promise) e `css/abertura.css` (prefixo `abv-`). Pode ser reusado depois em outras cenas.
- **Duas versões do vídeo** em `assets/aberturas/` (mp4 + webm + pôster): `rival-largo` (1280x720) para PC e tablet, com os personagens no centro sem esticar e o fundo da floresta desfocado nas laterais; `rival-alto` (720x1190) para celular. A marca "CapCut AI" foi cortada.
- Botões Pular e Som; Esc, Enter ou Espaço pulam. Volume segue os Efeitos das Configurações; com "menos movimento" ligado o vídeo não toca. Depois do vídeo a batalha começa sem a entrada dos treinadores repetida.

## v76 · 2026-12-21 · Meu Time em destaque

- **Tela Meu Time** (`#time`, `js/meutime.js`, `css/meutime.css`, prefixo `mt-`), pedido do Gabriel: a batalha entre amigos é o jogo principal. Mostra pontos, placar atacando e defendendo, nota média de IVs e força do time; os 5 Pokémon com tipos, IVs, força e golpes (os ensinados por MT/MO em destaque), com Ver no PC, Golpes e Evoluir; a lista "Como deixar o time mais forte" (time incompleto, quem pode evoluir, IVs Comuns, MTs, moedas); e os últimos 5 duelos. Botões Desafiar amigos e Trocar Pokémon do time (abre a montagem direto).
- **Menu principal:** botão MEU TIME logo abaixo de JOGAR, com os 5 Pokémon e os pontos. **Perfil:** seção Meu time de batalha no topo.
- **Correção:** ao abrir Missões pelos avisos, às vezes aparecia a aba que estava aberta antes (as duas abas carregavam juntas e a antiga terminava por último). Agora o endereço escolhe a aba (`#missoes`, `#metas`, `#pedidos`, `#medalhas`) e só o último carregamento desenha.
- Sem migração.

## v75 · 2026-12-21 · IVs no PC e Doce Raro

- **Filtros do PC** (pedido do Gabriel). Busca por nome ou número, filtro por nota de IV (★★★ Incrível, ★★ ou mais, ★ ou mais, Comum), "com algum IV 31", brilhantes, quem pode evoluir, nível 100 e quem está no time contra amigos. Novas ordens: soma dos IVs e cada atributo (PS, Ataque, Defesa, At. Esp., Def. Esp., Velocidade). No modo IV, cada quadradinho mostra as estrelas ou o valor do atributo. Prefixo de CSS `pf-` (`css/pcfiltros.css`).
- **IVs no duelo contra amigos.** Cada Pokémon do time luta com os IVs fixos do PC dele (os mesmos da Torre), nos dois lados. Antes, o duelo usava uma semente por jogador e espécie. Montar o time mostra os IVs de cada um, ordena por "Melhores IVs" ou "Mais fortes (espécie + IVs)", e "Sugerir os 5 mais fortes" agora soma os IVs. O cartão do time mostra a nota média.
- **Doce Raro no Market** (migração 0053): 200 PokéMoedas, compra de 1 ou de 5, até 99 na bolsa. No PC, botão Doce Raro: usa 1, 5 ou 10 e sobe o nível na hora (até 100). Não se vende de volta. Desfazer: `supabase/desfazer/0053_doce_raro_desfazer.sql` (devolve em moedas os doces que sobrarem).

## v74 · 2026-12-21 · Golpes como nos jogos

- **Batalha com cartas mais completa** (pedido do Gabriel). Novo `js/golpes.js` com as regras e `data/golpes.json` com o efeito de cada golpe (tabelas da PokéAPI: estado e chance, vários golpes, dreno, recuo, cura, crítico, mudança de atributo, alvo). O motor em `js/batalha.js` foi refeito:
- **Estados:** paralisia (25% de não agir e Velocidade pela metade), sono (1 a 3 turnos), veneno (1/8 por turno), veneno forte do Toxic (cresce a cada turno), queimadura (1/16 e Ataque físico pela metade), congelamento (20% de descongelar por turno; fogo descongela) e confusão (2 a 5 turnos, 1/3 de se machucar). Imunidades por tipo (Elétrico não paralisa, Fogo não queima, Gelo não congela, Veneno e Aço não envenenam, pó não pega em Planta).
- **Golpes de 2 turnos:** Cavar, Voar, Mergulho, Quique e Força Fantasma somem do campo no 1º turno e o adversário erra (menos Terremoto em quem cavou, Trovão e Furacão em quem voou, Surfe em quem mergulhou, que acertam em dobro). Raio Solar, Ataque Celeste, Cabeçada de Crânio e outros carregam no 1º turno.
- **Mais regras:** recarga depois de Hiper Raio e parecidos, prioridade (Ataque Rápido age primeiro), estágios de atributo de -6 a +6 (Dança das Espadas, Rosnar...), Precisão e Evasão, golpes de 2 a 5 acertos, dreno, recuo, cura, crítico alto, recuar (flinch), Proteger e Detectar, Descanso, dano fixo, nocaute de um golpe, Autodestruição, semente que suga e golpes que prendem.
- A mão de cada Pokémon agora pode ter 1 golpe de estado (além de até 3 de dano). Os botões dos golpes explicam o efeito, o HUD mostra o estado (PAR, SONO, VEN, TOX, QUEI, GELO, CONF) e os atributos alterados, e a CPU escolhe golpes de estado quando valem a pena.
- Sem migração. Para desfazer: voltar o merge.

## v73 · 2026-12-21 · IVs nas batalhas

- **IVs nas batalhas com cartas** (`js/ivs.js`): cada Pokémon tem 6 IVs de 0 a 31 (PS, Ataque, Defesa, At. Esp., Def. Esp., Velocidade) que entram na conta dos atributos no lugar do 31 fixo de antes. Um 31 vale até +15 no atributo no nível 50.
- As cartas sorteadas ganham IVs novos a cada partida. Os Pokémon do PC têm IVs fixos (tirados do número dele no PC), que valem na Torre de Batalha e aparecem no PC com o juiz (Comum, Bom, Muito bom, Incrível). No Duelo, os IVs de cada espécie são fixos por treinador.
- Oponentes: líderes de ginásio com IV mínimo de 6 a 20, Liga com 20, Torre sobe com o andar, Equipe Eclipse com 6.
- Na batalha, o HUD mostra a etiqueta IV com estrelas; tocar na sua abre as barras dos IVs da mão inteira. O registro da batalha diz o juiz de cada carta.
- Sem migração. Para desfazer: voltar o merge.

## v72 · 2026-12-21 · O Market também compra

- **Aba Vender no Market** (`js/vender.js`, `css/vender.css`): os itens da bolsa viram PokéMoedas. Poké Bola 5 (as bolas voltam de graça), Great Ball 25, Ultra Ball 50, Doce 5, itens de batalha e pedras, Cabo de Ligação e MTs pela metade do preço da loja. MOs e varas não se vendem.
- Venda de 50 PokéMoedas ou mais, ou de pedra e MT, pede um segundo toque. Limite de 500 PokéMoedas por dia em vendas. Vender a última bola começa a recarga grátis de 12 h.
- Migração **0052** (`pokehub_sell_state`, `pokehub_market_sell`). Para desfazer: `supabase/desfazer/0052_vender_desfazer.sql` e voltar o merge.

## v71 · 2026-12-21 · Carinho e amizade

- **Minijogo novo: Carinho** (`#carinho`, no painel Aventuras do menu). Escolha um Pokémon do PC e cuide dele. Carinho: esfregar o dedo ou o mouse em cima dele até encher a barra (+3 de amizade, 3 por dia). Brincar: pegar os corações que sobem por 10 s, os dourados valem 2 (+1 a +5, 3 por dia). Petisco: dar uma fruta do Pomar (Lum +8, Sitrus +6, as outras +4; 5 por dia).
- A amizade (0 a 255) aparece como 5 corações em pixel art. Com 2 corações ou mais, o Pokémon traz um presente 1 vez por dia: 15 PokéMoedas por coração e, com 5 corações, 1 Ultra Ball.
- **O vídeo de introdução saiu** (pedido do Gabriel): o site abre direto na tela de carregamento. `js/intro.js` continua e só libera o carregamento; os arquivos de `assets/intro` ficaram no repositório.
- Migração **0051** (`pokehub_amie_state`, `pokehub_amie_act`, `pokehub_amie_gift`; o servidor guarda os limites do dia, gasta as frutas e pede 4 s entre um mimo e outro). Para desfazer: `supabase/desfazer/0051_carinho_desfazer.sql` e voltar o merge.

## v70 · 2026-12-21 · Café da Vila

- **Minijogo novo: Café da Vila** (`#cafe`, no painel Aventuras do menu). Um turno de 90 s atrás do balcão: os Pokémon clientes sentam nas 3 mesas e pedem uma bebida com base (café, chá, chocolate, leite), extra (mel, gelo, canela; só depois dos primeiros 20 s) e cobertura (chantili, Fruta Oran, biscoito). Ícones em pixel art 12x12.
- Toque nos ingredientes (ou 1-4, Q W E, A S D no teclado) e em Servir (espaço): o copo vai para quem pediu exatamente aquilo. A paciência de cada cliente vai acabando; com 3 clientes indo embora, o turno fecha.
- Prêmio: 6 PokéMoedas por pedido, +3 se o cliente tinha mais da metade da paciência, e 1 doce com 12 pedidos no turno. São 3 turnos por dia.
- Migração **0050** (`pokehub_cafe_state`, `pokehub_cafe_start`, `pokehub_cafe_end`; o servidor limita a 1 pedido a cada 3 s de turno, até 30). Para desfazer: `supabase/desfazer/0050_cafe_desfazer.sql` e voltar o merge.

## v69 · 2026-12-21 · Pinball da Vila

- **Minijogo novo: Pinball da Vila** (`#pinball`, no painel Aventuras do menu). Mesa de pinball em canvas com 3 bolas, palhetas no toque (lado esquerdo ou direito da mesa) ou no teclado (setas, A e D; espaço lança).
- Cada batida num pára-choque vale 100 pontos e acende uma luz; com 5 luzes, um Pokémon aparece no Ninho. 3 batidas no Ninho capturam ele (+3.000). Até 3 Pokémon por partida (nível 12 a 20, 1 em 100 brilhante), que vão para o PC. Bola salva nos primeiros 4 s de cada bola. Cada 400 pontos valem 1 PokéMoeda (até 100). São 3 partidas por dia.
- Migração **0049** (`pokehub_pinball_state`, `pokehub_pinball_start`, `pokehub_pinball_end`; o servidor sorteia os Pokémon e limita os pontos a 400 por segundo de jogo e as capturas a 1 a cada 20 s). Para desfazer: `supabase/desfazer/0049_pinball_desfazer.sql` e voltar o merge.

## v68 · 2026-12-21 · Concurso de Insetos

- **Minijogo novo: Concurso de Insetos** (`#insetos`, no painel Aventuras do menu). São 3 minutos no Bosque com 20 Bolas do Concurso. O mato que balança esconde um inseto: toque nele e arremesse quando o anel em volta estiver pequeno e verde (a mira aumenta a chance). Se ele sair da bola, dá para tentar de novo, mas às vezes ele voa para longe.
- 15 insetos com força diferente (força = pontos da espécie + 4 por nível + vigor; brilhante, 1 em 128, vale +50). No fim, o jogador inscreve um: ele vai para o PC e a força entra no placar da semana (vale a melhor). Na hora: 10 PokéMoedas + força ÷ 5. Quando a semana vira, 1º 400 PokéMoedas e 3 Ultra Balls, 2º 250 e 2, 3º 150 e 1 (entregue ao abrir o concurso). 1 participação por dia.
- Migração **0048** (`pokehub_bug_state`, `pokehub_bug_start`, `pokehub_bug_throw`, `pokehub_bug_end`; o servidor sorteia os 12 insetos da rodada, decide cada arremesso, confere o tempo e guarda o placar). Para desfazer: `supabase/desfazer/0048_insetos_desfazer.sql` e voltar o merge.

## v67 · 2026-12-21 · Pomar de Frutas

- **Minijogo novo: Pomar de Frutas** (`#pomar`, no painel Aventuras do menu). São 6 canteiros para plantar Oran (2 h), Pecha (3 h), Rawst (4 h), Sitrus (6 h) ou Lum (8 h). O tempo corre no servidor, mesmo com o site fechado.
- A planta passa por 4 fases (semente, broto, muda, flor), desenhadas em pixel art 32x32 em escala inteira. Dá para regar 1 vez em cada fase, e cada rega rende +1 fruta (colheita de 2 a 6).
- Fruteira: 3 frutas viram 1 doce; qualquer fruta pode ser vendida (6 a 30 PokéMoedas cada); a Oran e a Sitrus podem ir para a bolsa de batalha (até 10 de cada).
- Migração **0047** (`pokehub_orchard_state`, `_plant`, `_water`, `_harvest`, `_use`). Para desfazer: `supabase/desfazer/0047_pomar_desfazer.sql` e voltar o merge.

## v66 · 2026-12-20 · Masmorra Misteriosa

- **Minijogo novo: Masmorra Misteriosa** (`#masmorra`, no painel Aventuras do menu). Um Pokémon do PC explora 5 andares gerados ao acaso (salas, corredores e névoa no que ainda não foi visto). Cada passo é um turno: os Pokémon selvagens andam junto, seguem e atacam quando ficam ao lado; para atacar, ande na direção deles. A barriga cai 1 a cada 2 passos e, vazia, gasta vida.
- Pelo chão: PokéMoedas, Fruta Oran (+15 de vida), Maçã (+50 de barriga) e Corda de fuga (leva à escada). Controles: setas ou WASD (Q/E/Z/C na diagonal, espaço espera), botões na tela e toque ao lado do explorador.
- Tesouro no fim do 5º andar: moedas juntadas + 150, 2 Ultra Balls e +1 nível para o explorador. Se desmaiar ou sair, leva metade das moedas. São 2 expedições por dia.
- Migração **0046** (`pokehub_dungeon_state`, `pokehub_dungeon_start`, `pokehub_dungeon_end`; o servidor sorteia a semente dos andares, confere o explorador e o tempo mínimo de 15 s por andar e limita as moedas a 45 por andar). Para desfazer: `supabase/desfazer/0046_masmorra_desfazer.sql` e voltar o merge.

## v65 · 2026-12-20 · Laço Amigo

- **Minijogo novo: Laço Amigo** (`#laco`, no painel Aventuras do menu). Com o dedo ou o mouse, desenhe voltas fechadas em volta de um Pokémon selvagem até ele confiar em você. Se ele encostar na linha, ou se a onda de energia dele (avisada com um "!") cruzar a linha, o laço quebra e gasta energia. Ficar 5 s sem fechar outra volta derruba um pouco a confiança. Cada saída dura 75 s.
- 3 trilhas: Bosque (nível 12, 4 voltas, 60 PokéMoedas), Beira do Rio (nível 22, 6 voltas, 100) e Encosta da Montanha (nível 32, 8 voltas, 160). O Pokémon amigo vai para o PC no nível da trilha (1 em 64 é brilhante). Se não der, cada volta fechada vale 5 PokéMoedas. São 3 saídas por dia.
- Migração **0045** (`pokehub_ranger_state`, `pokehub_ranger_start`, `pokehub_ranger_end`; o servidor sorteia o Pokémon e confere o tempo mínimo). Para desfazer: `supabase/desfazer/0045_ranger_desfazer.sql` e voltar o merge.

## v64 · 2026-12-20 · Personagens novos

- **Os 10 personagens das histórias foram refeitos a partir das folhas novas** (de frente e em várias posições). Cada um virou um sprite de 32x32, com os pés na mesma linha e sem esticar: `assets/personagens/sprites32.png` (frente, esquerda, direita e costas, 3 quadros cada) e `assets/personagens/frente32.png` (retratos de frente).
- **Mapa**: o personagem da foto de perfil anda com a arte nova nas 4 direções, agora com costas de verdade (`assets/avatares/mapa.png` e `mapa-costas.png`). Os moradores da vila e do jardim usam os NPCs 01 a 10 em 32x32, no tamanho real do mapa (escala inteira, sem suavizar).
- **Cenas** (chegada e Modo História): personagens com o tipo novo `char`, desenhados em 4x no PC e 3x no celular (128 e 96 px), com `image-rendering: pixelated`, sem filtro e com os pés no chão da cena. Os vilões da Equipe Eclipse viram o Agente de óculos; o Comandante é o mesmo personagem em roxo.
- **Rival pelo perfil**: quem joga com o Treinador de boné azul ou a Treinadora de boné rosa tem o de boné vermelho como rival; quem joga com o de boné vermelho tem o de boné azul como rival.
- Sem migração. Para desfazer: voltar o merge.

## v63 · 2026-12-20 · História: capítulo 2

- **Modo História, capítulo 2 "A Torre Antiga"**, liberado ao terminar o capítulo 1. Uma luz roxa pisca no alto da torre abandonada do lago: a Equipe Eclipse instalou ali o Amplificador Sombrio, que deixa os Pokémon confusos.
- 4 partes, como no capítulo 1: (1) revanche com o rival Ravi, com o time evoluído (nível 52; 250 PokéMoedas + 3 Ultra Balls); (2) Vera, Dante e o Bigodão na porta da torre (nível 54; 350 + 1 Revive); (3) cena com o Oficial Tadeu dentro da torre (200); (4) o Dr. Vulto, cientista da Equipe Eclipse, no alto da torre (nível 56; 700 + 1 Revive + 2 Diamantes). O fim deixa uma pista para o capítulo 3: a Imperatriz da Equipe Eclipse.
- A janela da História (`#historia`) ganhou abas de capítulo; o capítulo 2 fica bloqueado até o 1 acabar. Cenas em `data/cenas/historia-2-*.json`.
- Migração **0044** (`pokehub_story_open`; `pokehub_story_start` e `pokehub_story_done` ganham `p_chapter`, padrão 1). Para desfazer: `supabase/desfazer/0044_historia_cap2_desfazer.sql` (quem estava no capítulo 2 volta ao fim do capítulo 1) e voltar o merge.

## v62 · 2026-12-20 · Tela inicial nova

- **Menu principal reformulado** como tela de entrada de RPG: a Vila Aurora ocupa a tela toda (`assets/marca/vila-cena.webp`, recorte do panorama sem as faixas), com céu azul-marinho, estrelas, lua, nuvens passando, vaga-lumes e um movimento lento do cenário.
- **Topo:** cartão do treinador com avatar (abre o perfil, como antes), nome, nível do Passe com a barra de XP, PokéMoedas e Diamantes. À direita ficam Avisos e Ajustes.
- **Centro:** logo POKE HUB em destaque e o botão JOGAR maior, com "Continuar aventura" (ou "Começar aventura" sem perfil) e um brilho passando.
- **Pé:** a barra lateral e a fila de minijogos saíram da tela. Todos os atalhos continuam, agrupados em 5 botões que abrem um painel: Aventuras (história e 10 minijogos), Pokémon (PC, Pokédex, Bolsa, Ovo, Creche), Prêmios (Diário, Passe, Missões), Loja (Mercado, Luxo, Promoções) e Social (Online, Trocas, Ranking). Uma bolinha vermelha mostra o grupo que tem aviso. Setas, Enter e Esc funcionam no teclado.
- Sem migração. Arquivos: `public/css/menu-rpg.css` (novo), `public/js/hub.js` e o bloco `#hubview` de `public/index.html`. Para desfazer: voltar o merge.

## v61 · 2026-12-20 · Pedidos e medalhas

- **Pedidos dos moradores:** todo dia (meia-noite de Brasília) 3 moradores da vila fazem um pedido: mostrar um Pokémon de uma espécie (150 PokéMoedas), mostrar um Pokémon no nível 15, 20 ou 25 (120) ou dar Frutas Oran ou uma Poção da Bolsa (130; os itens saem da Bolsa). Atender os 3 dá mais 1 Ultra Ball. Cada morador tem nome e agradece com uma fala nova.
- No mapa, quem tem pedido fala dele e leva direto para a nova aba **PEDIDOS** em Missões (`#pedidos`). O sininho avisa quando há pedidos e quando você já tem o que pediram.
- **Medalhas:** a aba Conquistas virou **MEDALHAS** (`#medalhas`): cada conquista tem desenho do assunto, cor de bronze, prata ou ouro pela dificuldade, a data em que foi ganha e, no topo, as estatísticas do treinador (capturas, Pokédex, brilhantes, insígnias, duelos, Torre, evoluções e missões).
- Migração **0043** (`pokehub_requests`, `pokehub_requests_state`, `pokehub_request_done`). Para desfazer: `supabase/desfazer/0043_pedidos_desfazer.sql` e voltar o merge.

## v60 · 2026-12-20 · Jogo offline

- **Funciona sem internet:** um service worker (`sw.js`) guarda a página, o pacote de js e css, a fonte e os dados da Pokédex na primeira visita. Depois disso o jogo abre mesmo sem conexão, e cada tela já visitada (imagens e dados) também fica guardada.
- Regras do cache: página = rede primeiro (sem internet, a cópia guardada); pacote com código no nome, fonte e GSAP = cache primeiro; `data/` e `assets/` = usa a cópia e atualiza por trás (até 400 imagens). Supabase, vídeos e respostas sem CORS nunca são guardados. O build grava no `sw.js` os nomes do pacote e um código de versão, e o cache antigo é apagado quando sai uma versão nova.
- **Instalar app:** nova seção **App** em Ajustes, com o botão Instalar (Chrome, Android, PC) ou o passo a passo do iPhone.
- **Aviso de internet:** uma faixa avisa quando a conexão cai (dá para continuar jogando; prêmios e ranking esperam) e quando volta.
- Arquivos: `public/sw.js`, `js/pwa.js`, `css/pwa.css`; `vercel.json` manda o `sw.js` sem cache. Sem migração. Para desfazer: voltar o merge e publicar `scripts/sw-desinstalar.js` como `public/sw.js` (ele apaga os caches e se desinstala na próxima visita de cada jogador).

## v59 · 2026-12-20 · Modo História

- **Modo História** novo (`#historia`, botão **História** no começo dos minijogos). Capítulo 1, **A Pedra Aurora**, em 4 partes: (1) o rival **Ravi**, ajudante da Professora Celeste, desafia você; (2) a **Equipe Eclipse** (Vera, Dante e o Bigode) rouba a Pedra Aurora do laboratório; (3) pistas no Bosque, só cena; (4) confronto com o **Comandante Nox**, chefe da Equipe Eclipse. Personagens e história próprios.
- Cada parte começa com uma cena (motor de cenas da v53, roteiros em `data/cenas/historia-1-*.json`); as partes 1, 2 e 4 terminam numa batalha de cartas, com uma cena depois da vitória. Perdeu? "Tentar de novo" volta direto para a batalha. Partes concluídas podem ser revistas.
- Prêmios (uma vez por conta): parte 1 = 200 PokéMoedas + 3 Great Balls · parte 2 = 300 + 2 Ultra Balls · parte 3 = 150 · parte 4 = 500 + 1 Revive + 1 Diamante.
- O motor de cenas ganhou personagens do tipo `trainer` (sprites 2D de treinador já usados no jogo).
- Migração **0042** (`pokehub_story`, `pokehub_story_state`, `pokehub_story_start`, `pokehub_story_done`): o servidor guarda só o capítulo e as partes feitas, confere a ordem e exige pelo menos 20 s de batalha. Para desfazer: `supabase/desfazer/0042_historia_desfazer.sql` e voltar o merge.

## v58 · 2026-12-20 · Transições entre telas

- **Transição suave** ao trocar de tela (menu, mapa, minigames, Pokédex...), com a View Transitions API do próprio navegador: a tela nova sobe 12px e aparece em 220 ms; ao voltar ao menu, a tela atual desce e some. Sempre igual em todo o jogo.
- Janelas (Avisos, Ajustes, Diário, Novidades...) e cenas continuam com a animação própria e trocam direto.
- Com **Reduzir animações**, **Modo economia** (Configurações) ou a opção do aparelho de reduzir movimento, a troca é imediata como antes. Navegador sem suporte também troca direto.
- Arquivos: `css/transicoes.css` e a função `routeVT` em `js/pokedex.js`. Sem migração. Para desfazer: voltar o merge desta versão.

## v57 · 2026-12-20 · Avisos e novidades

- **Caixa de avisos:** sininho novo no topo do menu, com um número vermelho quando há algo para fazer. Ele junta num lugar só: prêmio do login diário, ovo pronto para chocar, pedidos de troca, missões e prêmios do Passe para resgatar, reide aberto (ataques que sobram hoje) ou prêmio do reide, e prêmio ou evento novo do mês. Cada aviso leva direto para a tela certa. Também abre pelo endereço `#avisos`.
- **Novidades da versão:** janela curta com as 3 mudanças principais da versão nova, e as versões anteriores logo abaixo. Abre sozinha uma vez por versão para quem já jogava (quem acabou de chegar vê a cena de chegada) e pode ser revista pelo sininho ou por `#novidades`. Se o login diário abrir primeiro, as novidades vêm logo depois.
- O sininho usa o que o jogo já sabe (os selos do menu, o reide e o evento, consultados no máximo a cada 5 min), por isso não precisou de banco novo. O que já foi visto fica salvo no aparelho.
- Arquivos: `js/avisos.js` (lista `NEWS` com o texto das novidades; acrescente a versão nova no topo a cada entrega) e `css/avisos.css`.
- Sem migração. Para desfazer: voltar o merge desta versão.

## v56 · 2026-12-20 · Site mais rápido

- **Sprites mais leves:** as imagens dos Pokémon (de frente, de costas e brilhantes) foram regravadas em PNG com paleta. Os pixels são exatamente os mesmos, mas o download da abertura caiu de cerca de 3,1 MB para 1,9 MB.
- **Um arquivo só:** no build da Vercel, `scripts/build-bundle.mjs` junta os 51 scripts em `js/app.<código>.js` e as 36 folhas de estilo em `css/app.<código>.css`, compactados com esbuild. São 85 pedidos a menos ao abrir o site. Os arquivos originais continuam no repositório como antes.
- **Cache longo:** os arquivos juntados e a fonte ficam guardados no navegador por um ano (o nome muda quando o conteúdo muda). Imagens e o GSAP ficam guardados por um dia e se atualizam sozinhos depois.
- **Fonte no próprio site:** a Nunito agora vem de `assets/fontes/` (sem passar pelo Google Fonts). A Chakra Petch, que só aparecia na moeda do Disco Duelo, saiu: tudo é Nunito.
- Sem migração. Para desfazer: voltar o merge desta versão.

## v55 · 2026-12-20 · Recuperar a conta

- **Código de recuperação:** em Editar perfil, o jogador gera um código de 16 letras e números (ex.: K7QM-2XPA-9RTB-HC4N), que aparece uma vez só, com os botões **Copiar** e **Baixar arquivo**. Gerar outro cancela o antigo.
- **Esqueci a chave:** em Entrar na conta, o link "Esqueci a chave: usar o código de recuperação" pede apelido, código e uma chave nova. O código vale uma vez; depois de usado, todos os outros navegadores saem da conta. Erros contam no mesmo limite do login (5 erros = 15 min).
- **Cópia do perfil:** "Baixar uma cópia do meu perfil" baixa um arquivo com apelido, PokéMoedas, Diamantes, insígnias, Pokédex e a lista dos seus Pokémon (sem nenhum segredo da conta).
- Migração **0041** (`pokehub_recovery_status`, `pokehub_recovery_new`, `pokehub_recover`, `pokehub_profile_export`). Para desfazer: `supabase/desfazer/0041_recuperar_conta_desfazer.sql`.

## v54 · 2026-12-20 · Vídeo de introdução

- Ao abrir o site toca o vídeo "Introdução dos rivais" (6 s); quando ele acaba aparece a tela de carregamento e depois o menu.
- Os dados da Pokédex já carregam por trás enquanto o vídeo toca, então o jogo não fica mais lento.
- Botões "Ativar som" e "Pular" (Esc, Enter e espaço também pulam). Começa sem som porque os navegadores bloqueiam som automático.
- Celular em pé ganha uma versão vertical própria do vídeo (fundo desfocado, tela cheia). PC usa a versão 16:9.
- Arquivos: `public/assets/intro/` (WebM menor para Chrome/Android, MP4 para iPhone/Safari), `js/intro.js`, `css/intro.css`. Sem migração.

## v53 · 2026-12-20 · Cenas e chegada à Vila Aurora

- **Motor de cenas** novo (`js/cena.js`): cenas com fundo, personagens que entram, andam e pulam, balões de emoção, letreiro e caixa de fala com o texto aparecendo letra por letra. O roteiro de cada cena é um arquivo simples em `data/cenas/`. As animações usam o **GSAP** (gratuito), carregado só quando uma cena toca.
- **Primeira cena: chegada à Vila Aurora.** Na primeira vez que o jogador abre o mapa, a Professora Celeste e o Pikachu do laboratório dão as boas-vindas e explicam o básico (grama alta, PC, Market, Arena, moradores e a Ajuda). Aparece uma vez por perfil neste aparelho.
- **Pular cena** no canto (ou Esc). Toque, Enter ou Espaço avançam a fala; tocar enquanto o texto aparece mostra a frase inteira.
- A velocidade do texto segue **Configurações** (Normal, Rápida, Muito rápida) e a opção Reduzir animações tira os movimentos da cena.
- Dá para **rever a cena** na aba Ajuda da janela Ajustes. GSAP entrou nos Créditos. Sem migração.

## v51 · 2026-12-20 · Ajuda, Créditos e Achei um erro

- A janela **Ajustes** ganhou abas: **Ajustes**, **Ajuda**, **Créditos** e **Achei um erro** (também pelos endereços `#ajuda`, `#creditos` e `#erro`).
- **Ajuda:** respostas rápidas (como começar, pegar Pokémon, PokéMoedas, Diamantes, quando os prêmios do dia voltam, perfil e chave de segurança).
- **Créditos:** PokeAPI, Pokémon Showdown, a arte livre do **Tuxemon (CC BY-SA 4.0)** com a lista de autores, os personagens do LPC, a fonte Nunito, e o aviso de que o POKE HUB é um projeto de fã sem ligação oficial.
- **Achei um erro:** o jogador escolhe o tipo, conta o que aconteceu e envia. A tela onde estava, a versão, o tamanho da tela e os últimos erros do navegador vão junto (nenhum dado pessoal). Até 5 relatos por dia.
- Migração **0040** (`pokehub_bug_reports` + `pokehub_bug_report`). Para desfazer: `supabase/desfazer/0040_achei_erro_desfazer.sql`.

## v50 · 2026-12-20 · Vila vista de cima

- **Mapa novo:** a Vila Aurora agora é vista de cima, em grade de 16 px, no estilo dos RPGs de GBA. Você anda nas 4 direções (setas, WASD ou o direcional), corre segurando Shift ou B, e um toque rápido só vira o personagem.
- Arte: tiles livres do projeto **Tuxemon** (CC BY-SA 4.0): grama, caminhos, lago, grama alta, mata, cerca, fonte, banco, placas e os mesmos prédios da v45. Nada de arte dos jogos oficiais. O mapa é montado por `scripts/vila-cima.py`, que também gera `public/js/vila-dados.js` (colisão e posições) e confere se toda porta, pessoa e placa dá para alcançar.
- Tudo continua no mapa: Casa (ovo), PC, Market, Laboratório, Escola, Arena, Centro Pokémon, Liga (atrás da cerca, no norte), os 8 ginásios na Rua dos Ginásios, o lago com o pescador, a grama alta da Rota 1 e as 16 pessoas que abrem os minigames. Para entrar num prédio, ande para dentro da porta; para falar, fique de frente e aperte A ou Enter.
- Na grama alta a parte de baixo do corpo some no mato. As copas das árvores passam por cima do personagem. O parceiro anda um tile atrás de você e a Equipe Eclipse aparece em 6 pontos da vila.
- **Jardim:** o portão no sul da vila leva ao Jardim, que continua visto de lado; andar para a esquerda no fim dele traz de volta ao portão.
- Os Pokémon continuam os de todas as gerações (sprites da PokeAPI). A posição salva passa a ser o tile da vila; quem estava no mapa antigo começa na frente de casa. Sem migração.
## v49 · 2026-12-20 · Configurações

- **Configurações** novas: botão **Ajustes** (engrenagem) no menu principal, botão "Configurações" no painel de som (em qualquer tela) ou o endereço `#config`.
- **Som:** volume da música e dos **efeitos sonoros** separados (o painel de som rápido também ganhou o controle de Efeitos), e liga/desliga.
- **Velocidade das batalhas e do texto:** Normal, Rápida ou Muito rápida. É a mesma escolha do seletor dentro da batalha, e agora fica salva. As próximas cenas e falas com texto usam a mesma velocidade.
- **Tamanho do texto:** Normal, Grande ou Maior, nas telas de lista e menu (Pokédex, PC, Market, janelas). Os jogos em tela cheia ficam como estão.
- **Reduzir animações:** tira tremidas, brilhos e transições, como quando o aparelho pede menos movimento (se o aparelho já pede, fica sempre ligado).
- **Modo economia:** pausa a música, reduz as animações e tira o fundo animado do menu para gastar menos bateria.
- **Vibração** curta ao capturar, achar brilhante, ganhar item ou errar, nos celulares que deixam o site vibrar (o iPhone não deixa).
- **Restaurar padrão** volta tudo como era. Tudo fica salvo no aparelho. Sem migração.

## v48 · 2026-12-20 · Tela de loading

- **Tela de loading** ao abrir o site: logo do POKE HUB sobre o panorama da Vila Aurora, uma Poké Bola girando, a barra com a porcentagem real dos dados da Pokédex e dicas do jogo que mudam a cada poucos segundos.
- Quando tudo chega, a tela some com um esmaecer. Se os dados não carregarem, aparece "Não foi possível carregar os dados" com o botão **Tentar de novo**.
- Respeita "reduzir movimento" do aparelho (a Poké Bola para de girar). Sem migração.

## v47.1 · 2026-12-20 · Minijogos compactos no celular

- **Celular:** a grade com os 11 minigames saiu da tela de título. No lugar fica um botão **Minijogos ▾**; ao tocar, a lista abre por cima do logo, sem empurrar o resto. Fecha tocando de novo, tocando fora ou com Esc. Vale para o celular em pé e deitado. No PC e no tablet nada muda. Sem migração.

## v47 · 2026-12-20 · Todos os minigames no menu

- **Menu principal:** a fila de minigames agora tem os 11 jogos: Batalha, Safari fujão, Captura, Pesca, Fotos, Quem é?, **Evento**, **Reide**, **Concurso**, **Escavação** e **Creche**. Antes os 5 últimos só abriam pelo mapa. Cada um ganhou um ícone próprio em pixel art.
- No PC largo ficam numa fila só; em telas médias, 6 por linha; no celular em pé, 4 por linha; no celular deitado, uma fila menor. Ao sair de um jogo aberto pelo menu, você volta para o menu. Sem migração.

## v46.1 · 2026-12-19 · Correções do relatório do Jumento

- **Market:** compras acima de 50 PokéMoedas, ou que deixam o saldo abaixo do preço de uma Poké Bola (20), pedem um segundo toque em "Confirmar compra", com a quantidade e o preço na mensagem (vale para bolas, doces e itens de batalha).
- **Quem é esse Pokémon?:** um acerto a menos de 1,5 s do anterior não paga PokéMoedas (regra do servidor). Agora aparece o aviso "Rápido demais: este acerto não pagou".
- **Menu:** o login diário reaproveita a resposta do servidor por 5 minutos em vez de consultar a cada volta ao menu (a virada do dia força uma consulta nova). Sem migração.

## v46 · 2026-12-19 · Evento do mês

- **Evento do mês** (`#evento`): a contadora de histórias, entre o Laboratório e a Escola no mapa, abre o cartaz do mês. Cada mês tem uma história própria inspirada nas aventuras dos filmes, um **Pokémon estrela** e 2 ou 3 **tipos em destaque**. Dezembro: *A Canção do Guardião dos Mares* (Lugia; Água, Voador e Psíquico).
- Pontos: cada Pokémon dos tipos do mês que você consegue no mês (grama alta, Jardim, pesca, ovo, creche ou fóssil) vale 1 ponto; brilhante vale 3. Trocas e presentes não contam, e soltar um Pokémon não tira pontos.
- Prêmios do mês: 10 pontos = 300 PokéMoedas, 25 = 3 Ultra Balls, 45 = 1 Diamante, 70 = o Pokémon estrela no nível 30 (origem "Prêmio do Evento do mês" no PC).
- O cartaz mostra também quantos pontos a vila inteira já juntou. Os 12 temas se repetem todo ano: Mewtwo, Celebi, Latias, Jirachi, Darkrai, Manaphy, Shaymin, Victini, Ho-Oh, Diancie, Volcanion e Lugia.
- Migração `0039_evento_mes.sql` (desfazer: `supabase/desfazer/0039_evento_mes_desfazer.sql`).

## v45 · 2026-12-19 · Mapa com arte estilo Pokémon

- **Arte nova no mapa da vila**, mais limpa e fácil de enxergar, no traço das sprites da PokeAPI: prédios (Centro Pokémon com a cruz, Market azul, PC, Laboratório, Escola, Arena, Ginásios, Liga e sua casa), árvores, arbustos, pedras e os 8 moradores agora vêm do pacote livre do **Tuxemon**.
- O seu personagem continua o da foto de perfil (v42). Os ginásios mantêm o telhado na cor do tipo; as placas ficam no alto do telhado, e o Centro Pokémon usa a própria cruz.
- O Bosque das fotos e o Safari fujão também usam as árvores, arbustos e pedras novos.
- Arte do Tuxemon com licença CC BY-SA 4.0: créditos em `assets/tuxemon/CREDITOS.txt` e `assets/tuxemon/ATTRIBUTIONS-tuxemon.md`. A arte do PixelLab continua como reserva (`?tx=0` na URL volta para ela).
- Sem migração. Para desfazer, basta voltar os arquivos `js/mapa.js` e `js/pixellab.js` (ou apagar `assets/tuxemon/`).

## v44 · 2026-12-19 · Creche Pokémon

- **Creche Pokémon** (`#creche`): o vovô da creche, logo depois do PC no mapa, cuida de 2 Pokémon do seu PC.
- Com o tempo os pais deixam um **ovo**, que choca na hora em que você o pega: nasce a primeira forma da espécie de um dos pais (Charizard dá Charmander, Pikachu dá Pichu), no nível 1 e gostando muito de você. O Ditto combina com qualquer um, mas nunca passa a própria espécie.
- Tempo do ovo: **2 h** para pais da mesma família, **3 h** com um tipo em comum (ou com Ditto), **6 h** para os outros. Os corações na tela mostram como o par se dá. Só cabe 1 ovo esperando; até 3 ovos por dia. Trocar os pais recomeça o tempo.
- A cada ovo, os dois pais ganham **1 nível**. Brilhante: 1 em 64, ou 1 em 24 se um dos pais for brilhante. Lendários e míticos não entram.
- No PC, a origem aparece como "Nasceu na Creche". A lista de treinadores online mostra "Na Creche Pokémon".
- Migração `0038_creche.sql` (desfazer: `supabase/desfazer/0038_creche_desfazer.sql`).

## v43 · 2026-12-19 · Escavação e fósseis

- **Escavação** (`#escavacao`): o cientista dos fósseis, entre o Market e o Laboratório, leva você para a caverna da vila. Cada parede (12 x 8 casas) esconde 3 ou 4 achados.
- Duas ferramentas: **Pincel** (tira 1 camada, abala pouco) e **Martelo** (tira 2 camadas da casa e 1 das vizinhas, abala mais). Pedra escura é mais dura. Se a barra da parede acabar, ela desaba e você leva só o que já estava totalmente à mostra.
- Achados: **fósseis** (11 tipos, de Omanyte a Amaura), **pedras de evolução** (vão para a bolsa e servem no PC para evoluir) e **tesouros** que viram PokéMoedas (Pepita 150, Osso Raro 120, Pérola Grande 100, Pedaço de Estrela 60, Pérola 40, Pó Estelar 30, Escama Coração 25).
- **Laboratório de fósseis**: o fóssil revive como Pokémon de nível 20 no PC (1 em 64 brilhante). No PC, a origem aparece como "Revivido de um fóssil".
- 3 escavações por dia, contadas quando a escavação começa.
- Migração `0037_escavacao.sql` (desfazer: `supabase/desfazer/0037_escavacao_desfazer.sql`). A v42 ficou para os personagens completos (outra conversa).

## v42 · 2026-12-19 · Personagens completos

- **Os 10 personagens das fotos de perfil agora são completos** (artes do Gabriel): cada `avatar_01` a `avatar_10` ganhou corpo inteiro, rosto para os diálogos e um personagem para andar no mapa.
- **Mapa:** quem usa uma foto de perfil anda pela vila com aquele personagem (parado, andando para os dois lados). O botão *Trocar visual* passa para o próximo personagem e a foto do perfil acompanha. Na Pesca também aparece o seu personagem. Quem usa avatar de Pokémon ou de treinador antigo continua com os visuais de antes.
- **Diálogos:** quando um morador faz uma pergunta (Entrar? Jogar?), o rosto do seu personagem aparece à direita, respondendo.
- **Batalha:** na entrada (VS), o seu personagem aparece de corpo inteiro; num duelo contra amigo, o dele também.
- **Perfil:** o personagem aparece de corpo inteiro ao lado do nome.
- Os 32x32 prontos que vieram junto perdiam os pixels pretos (os ternos sumiam), então o personagem do mapa é gerado a partir do corpo inteiro: `python3 scripts/personagens.py corpos.png rostos.png`.
- Sem migração. Arquivos novos: `assets/avatares/corpo/`, `assets/avatares/rosto/`, `assets/avatares/mapa.png`.

## v41 · 2026-12-19 · Reide da semana

- **Reide da semana** (`#reide`): toda segunda-feira aparece um Pokémon lendário perto da vila, com **uma vida só para todos os treinadores**. Fale com o guarda do reide na Rota 1, logo depois do lago.
- Monte uma equipe de 3 Pokémon do PC (os melhores contra o chefe aparecem primeiro, com etiqueta ×2 para tipo forte) e ataque: até 8 golpes por ataque, 3 ataques por dia, no máximo 3.000 de dano por ataque.
- O chefe revida no Pokémon que atacou e, a cada 3 golpes, carrega um ataque forte que um golpe super eficaz quebra. A barra **Max** enche a cada 3 golpes e dobra o próximo.
- Cada ataque paga 1 PokéMoeda a cada 50 de dano (até 60); o golpe final vale +100. Placar "Quem mais ajudou" com os 5 que mais causaram dano.
- Quando o chefe cai, todo mundo que ajudou pega o **prêmio da semana**: 250 PokéMoedas e 2 Ultra Balls, e +1 Diamante para quem causou 5.000 ou mais.
- O primeiro chefe (Articuno) chegou no sábado, então vem com menos vida (15.000). A partir de segunda são 50.000.
- Migração `0036_reide.sql` (desfazer: `supabase/desfazer/0036_reide_desfazer.sql`).

## v40 · 2026-12-19 · Concurso Pokémon

- **Concurso Pokémon** (`#concurso`): fale com a organizadora no começo da cidade e inscreva um Pokémon do PC. Inspirado nos Concursos dos jogos e do anime, com regras próprias.
- 5 categorias (Beleza, Fofura, Coragem, Esperteza e Estilo), cada uma ligada a um status; as estrelas mostram a aptidão de cada Pokémon.
- 4 níveis (Normal, Super, Hiper e Mestre). Cada nível abre quando você vence o anterior na mesma categoria.
- O show: primeira impressão e 5 apresentações contra 3 rivais. Golpe do tipo certo enche a plateia; plateia cheia dá bônus; repetir a mesma apresentação perde corações; Concentrar dobra a próxima; Rugido no palco assusta os rivais.
- Prêmio pela colocação (100/60/35/15 moedas, vezes 1, 1,5, 2 ou 3 pelo nível) e uma **Fita** para cada 1º lugar, guardada no perfil. Até 6 concursos por dia.
- Migração `0035_concursos.sql` (desfazer: `supabase/desfazer/0035_concursos_desfazer.sql`). A v39 e a migração 0034 ficaram para as fotos de perfil.

## v39 · 2026-12-19 · Fotos de perfil

- **Fotos de perfil do jogador** (pedido do Gabriel): 10 retratos novos de treinador, `avatar_01` a `avatar_10`, todos em círculo (o círculo é o do jogo; o anel amarelo da arte original ficou de fora).
- **avatar_01** (garoto de boné azul) é a foto padrão de todo jogador novo, mesmo se ele não escolher nada. Quem já tinha avatar continua com o dele.
- **Trocar a qualquer momento:** o painel do perfil ganhou a seção *Foto de perfil* com as 10 fotos; um toque troca na hora (menu, ranking, online, duelos, Disco de Duelo). Em *Editar perfil* as fotos aparecem primeiro, antes dos Pokémon e treinadores.
- Para acrescentar personagens no mesmo padrão: `python3 scripts/recortar-avatares.py folha.png 11` e o nome no fim de `PHOTO_AVATARS` em `js/core.js`.
- Migração nova: `0034_fotos_perfil.sql` (aceita os números 3001 a 3099 e muda o padrão para 3001) e `supabase/desfazer/0034_fotos_perfil_desfazer.sql`. Arquivos novos: `assets/avatares/avatar_01.webp` a `avatar_10.webp`, `css/avatares.css`.

## v38 · 2026-12-19 · Vitrine alinhada

- **Market:** todos os itens (bolas, doce, berries, poções, pedras, MTs e varas) agora aparecem do mesmo tamanho. O site corta a sobra transparente em volta de cada sprite antes de mostrar, então a Poké Bola não fica mais minúscula ao lado da berry.
- Cartões da mesma fileira com a mesma altura; preço, quantidade e botão de comprar sempre alinhados no pé do cartão. Os botões de quantidade não saem mais do cartão nos Itens de Batalha, e "Comprar por 150" não quebra linha.
- MTs: o tipo do golpe virou uma etiqueta própria em cima da descrição.
- No celular, o Market mostra 2 itens por fileira (a página ficou cerca de 25% menor) e a faixa da Loja de Luxo foi reorganizada.
- **Loja de Luxo:** as skins aparecem todas do mesmo tamanho (o Pikachu de boné era metade do Furfrou, e os Pikachu cosplay eram minúsculos). As faixas também ficaram do mesmo tamanho, e o diamante do preço alinhou com o texto do botão.
- Sem migração. Arquivo novo: `css/vitrine.css`; o corte dos sprites fica em `js/core.js` (SprTrim).

## v37 · 2026-12-19 · Treinadores online

- **Lista de jogadores online** (pedido do Gabriel): botão **Online** na lateral do menu, com o número de treinadores jogando agora.
- A lista mostra avatar, nome com cosméticos, título, **onde cada um está** (andando pelo mapa, pescando, na Torre, fotografando...) e há quanto tempo está online. Ela se atualiza sozinha a cada 30 segundos.
- **Desafiar:** quem tem time de batalha registrado ganha o botão Desafiar, que abre o duelo contra o time dele.
- O jogo avisa o servidor a cada minuto, só enquanto a aba está aberta e visível; ao fechar a aba, o treinador sai da lista.
- Migração nova: `0033_online.sql` (e `supabase/desfazer/0033_online_desfazer.sql`). Arquivos novos: `js/online.js` e `css/online.css`.

## v36 · 2026-12-19 · Equipe Eclipse

- **Trio de vilões no mapa (inspirado no anime):** Vera, Dante e o Purrloin falante Bigode aparecem em algum ponto da rua da vila com um saco de coisas roubadas. Chegue perto (aparece um "!") e fale com eles para batalhar.
- **3 rounds por dia**, cada um mais forte, com times de Pokémon Venenosos e Sombrios (nível 48, 52 e 56). O último Pokémon é sempre o do Bigode.
- **Prêmios:** 1º round 150 PokéMoedas + 3 Great Balls; 2º round 250 + 2 Ultra Balls; 3º round 400 + 1 Revive + 1 Diamante. Se a bolsa estiver cheia, o item vira PokéMoedas.
- Ao vencer, você volta ao mapa e vê o trio **sair voando pelos ares** até virar uma estrelinha. Eles reaparecem em outro ponto 90 minutos depois.
- Perder não custa nada: eles continuam no mesmo lugar para a revanche.
- **Correção:** o fundo dos cartões de perfil (cosméticos) não carregava porque o endereço da imagem era lido a partir da pasta `css/`.
- Migração nova: `0032_viloes.sql` (e `supabase/desfazer/0032_viloes_desfazer.sql`). Arquivo novo: `js/viloes.js`.

## v35 · 2026-12-19 · Fotógrafo do Bosque

- **Passeio de fotos (inspirado no Pokémon Snap):** um carrinho anda sozinho pelo Bosque Aurora e você **toca nos Pokémon para fotografar**. São 12 fotos por passeio. Entrada pelo botão **Fotos** do menu principal ou pelo fotógrafo do mapa, perto do Jardim.
- Os Pokémon **andam na grama, se escondem nos arbustos, voam e pulam dos lagos**. Quem aparece é sorteado no servidor a cada passeio, e um Pokémon rosa raro aparece às vezes.
- **Frutas:** 10 por passeio. Jogue perto de um Pokémon e ele corre para comer e **faz pose**.
- **Nota de cada foto (até 1.000):** tamanho no quadro, centro, pose, bônus para dois da mesma espécie juntos.
- **Álbum do Bosque:** guarda a melhor foto de cada espécie (com estrelas).
- **PokéMoedas:** 1 a cada 150 pontos, até 60 por passeio e 200 por dia.
- Migração nova: `0031_fotos.sql` (e `supabase/desfazer/0031_fotos_desfazer.sql` para voltar atrás). Arquivos novos: `js/fotos.js` e `css/fotos.css`.

## v34 · 2026-12-19 · Parceiro que te segue

- **Leve um Pokémon para passear:** no PC, toque em **Passear** e ele passa a andar atrás de você no mapa da vila (inspirado no Pikachu de Pokémon Yellow e no anime). "Guardar" devolve ao PC.
- O parceiro **reage ao lugar**: balão de "!" na grama alta, ondinhas perto do lago, "zzz" à noite, gota na chuva, coração e notinha musical quando está feliz.
- **Ele acha coisas no chão** enquanto você anda: PokéMoedas (10 a 30), Oran ou Sitrus Berry, Poké Bolas, Great Ball ou doce. Até **6 achados por dia** (1 por minuto), e cada achado dá **+3 de amizade** ao parceiro.
- **Fale com ele:** aperte A/Enter perto dele (longe de portas e pessoas) para ver como ele está e quantos achados faltam no dia.
- Migração nova: `0030_parceiro.sql` (e `supabase/desfazer/0030_parceiro_desfazer.sql` para voltar atrás). Arquivo novo: `js/parceiro.js`.

## v33 · 2026-12-19 · Pesca no Lago

- **Minigame novo: Pesca no Lago** (menu principal, ícone "Pesca", ou fale com o pescador no lago do mapa). Segure para lançar (a força decide a distância), espere a boia **afundar** e toque na hora. Depois, segure e solte para manter o Pokémon dentro da faixa verde até a barra encher. Puxar antes da hora espanta o Pokémon.
- **Varas como nos jogos:** a **Vara Velha** (todo mundo tem) pesca os pequenos, como Magikarp, Poliwag e Tentacool. A **Vara Boa** (1.500 PokéMoedas) traz os médios e Dratini, com uma faixa verde maior. A **Super Vara** (4.000) traz os grandes, como Gyarados, Lapras e Milotic, com brilhantes 2x mais fáceis. As duas ficam numa prateleira nova do Market, **VARAS DE PESCA**, e são para sempre.
- Os Pokémon do lago são os do tipo Água (sem lendários nem míticos) e a dificuldade vem da taxa de captura: calmo, agitado, bravo ou furioso (cor do Pokémon na barra).
- Até **15 Pokémon pescados por dia** (meia-noite de Brasília). Cada um vai para o PC com a origem "Pescado no lago" e paga as PokéMoedas da captura (+10, +15 espécie nova, +50 brilhante). Conta também para missões, Passe e Pokédex como qualquer captura.
- **Mapa:** um lago novo entre a Liga e a Rota 1, com píer, juncos, um Pokémon que pula de vez em quando e o pescador.
- Migração nova: `0029_pesca.sql`. Arquivos novos: `js/pesca.js` e `css/pesca.css`.

## v32 · 2026-12-19 · Personagens LPC no mapa

- **Treinador e moradores novos no mapa da vila:** agora são personagens do Liberated Pixel Cup (LPC), com 8 quadros de caminhada para a esquerda e para a direita. Antes o andar tinha só 4 quadros.
- **Trocar visual** continua com 6 opções, agora 6 personagens diferentes (3 meninos e 3 meninas, com cabelos, tons de pele e roupas variados).
- Os moradores ficam de frente e **viram para o seu lado** quando você chega perto.
- Arquivos novos: `assets/lpc/personagens.png` e `assets/lpc/CREDITOS.txt` (a licença do LPC pede os créditos dos autores). Se a imagem não carregar, o mapa volta para os personagens antigos do PixelLab. Sem migração nova.

## v31 · 2026-12-18 · Pedras de evolução, MTs/MOs, Mega e Dynamax

- **Captura sem spoiler:** as PokéMoedas da captura (aviso e saldo) só aparecem depois do "Peguei!". Antes o aviso surgia enquanto a bola ainda balançava.
- **Lendários e míticos valem mais:** +300 PokéMoedas por lendário e +500 por mítico, somados aos +10 da captura, +15 da espécie nova e +50 do brilhante.
- **Evolução como nos jogos:** por nível (de graça), por **pedra de evolução** (gasta a pedra) ou por **troca** com outro jogador (Kadabra, Machoke, Haunter, Graveler, Onix, Scyther... evoluem na hora em que chegam). O **Cabo de Ligação** evolui esses sem precisar trocar. Doces não evoluem mais.
- **Aviso "É possível evoluir esse Pokémon!"** quando um Pokémon chega ao nível da evolução (uma vez por Pokémon), com botão para abrir no PC. No PC, o selo EVO marca quem já pode evoluir. Também avisa quando um Pokémon evoluiu numa troca.
- **Dados de captura no PC:** dia e hora da captura, a Poké Bola usada, a origem (grama, Jardim, ovo, prêmio, loja), o treinador original e quando chegou por troca. Capturas antigas aparecem como "Bola não registrada".
- **Market:** prateleira **PEDRAS DE EVOLUÇÃO** (10 pedras de 500 a 600 PokéMoedas e o Cabo de Ligação por 800) e prateleira **MTs E MOs** (30 MTs de 300 a 600, que somem ao usar, e 8 MOs de 1.000, que ficam para sempre).
- **Golpes no PC:** ensine golpes com MT/MO aos seus Pokémon (só quem aprende aquele golpe nos jogos) e escolha qual golpe sai. "Esquecer" volta ao golpe de antes. Os golpes valem no time da Torre e dos duelos contra amigos.
- **Mega Evolução e Dynamax nas batalhas:** uma vez por batalha, escolha Mega Evoluir (Pokémon com Mega, incluindo Mega X/Y e Reversão Primitiva) ou Dynamax (PS em dobro e Golpes Max por 3 turnos; quem tem forma Gigantamax usa o visual dela). A CPU, os líderes, a Liga, a Torre e os times dos amigos também usam.
- Migração nova: `0028_evolucao_pedras_tms.sql`. Arquivos novos: `js/evo-itens.js` e `css/evolucao-itens.css`.

## v30 · 2026-12-18 · Fonte simples e legível

- Todo o texto do jogo agora usa uma fonte só, a **Nunito**: arredondada, simples e fácil de ler em qualquer tamanho. As fontes pixeladas (Press Start 2P, Pixelify Sans e VT323) saíram dos textos. O logo continua sendo a arte de antes.
- Os tamanhos foram ajustados para a fonte nova, e nenhum texto fica abaixo de 12 px. Os números usam algarismos de largura igual.
- O Safari fujão também desenha os textos do jogo em Nunito.
- O `index.html` agora carrega só a Nunito e a Chakra Petch (usada nas moedas da batalha). Sem migração nova.

## v29 · 2026-12-18 · Fontes pequenas legíveis

- As fontes continuam as mesmas, mas nenhum texto fica mais minúsculo. Os textos em Press Start 2P que eram de 5 a 8 px (etiquetas do menu, tipos, contadores, legendas) passaram para a Pixelify Sans de 12 a 13 px, que ocupa quase a mesma largura e é bem mais fácil de ler. Títulos e botões continuam na Press Start 2P, agora com no mínimo 10 px.
- Números em VT323 (como o #0001 da Pokédex e o HP da batalha) ficaram com no mínimo 14 px, e textos normais com no mínimo 12 px.
- No Safari fujão, os textos do jogo e o balão do treinador ficaram um pouco maiores.
- Variável nova no CSS: `--f-small` (em `css/tema.css`). Sem migração nova.

## v28 · 2026-12-18 · Diamantes no lugar do dinheiro

- Moeda nova: **Diamante**. 800 PokéMoedas = 1 Diamante, trocando no Market ou na Loja de Luxo. O login diário também dá Diamantes (dias 7, 14, 21 e 30).
- A Loja de Luxo (skins, visual, troca de nome e Passe Premium) agora cobra em Diamantes. Pacotes de PokéMoedas saíram.
- Todo pagamento com dinheiro de verdade foi removido: Pix, Mercado Pago, `api/pix.js`, `api/pix-webhook.js`, `api/_pix.js` e `js/pix.js`.
- Loja de Luxo ganhou o ícone **Luxo** (coroa com o saldo de Diamantes) no topo da coluna da esquerda do menu e uma faixa no topo do Market.
- Migração nova: `0027_diamantes.sql`.

## v27 · 2026-12-17 · Loja completa no Pix

- A PokéLuxo virou a Loja, toda paga no Pix: skins (a partir de R$ 30), molduras, cor do nome, faixas, cartões de treinador, troca de nome, pacotes de PokéMoedas e o Passe Premium.
- Skins novas: Vivillon (8 padrões), Sawsbuck (3 estações) e Floette (3 flores). Guarda-roupa para passar a skin para outro Pokémon da mesma espécie.
- Cosméticos aparecem no menu, no perfil e no ranking.
- Trocar o apelido agora gasta uma troca de nome (todo mundo começa com 1).
- Passe Premium ganhou +25% de XP, +200 PokéMoedas por login, cosméticos exclusivos e 1 troca de nome.
- Migração nova: `0026_loja_pix_cosmeticos.sql`.

## v26 · 2026-12-17 · Login diário, Passe de Batalha e Promoções

- Ícones flutuando do lado esquerdo do menu: Diário, Passe, Promo, Missões e Ranking (Missões e Ranking saíram do topo).
- Login diário de 30 dias com prêmios cada vez melhores; dia 30 dá um inicial brilhante. Abre sozinho uma vez por dia.
- Passe de Batalha mensal (30 níveis): trilha grátis com um Pikachu de roupa no nível 30 e trilha Premium paga no Pix (R$ 9,90) com prêmios melhores, 2 brilhantes e um Pikachu de boné raro.
- Pix pelo Mercado Pago: funções `api/pix.js` e `api/pix-webhook.js` na Vercel (precisam de `MP_ACCESS_TOKEN` e `SUPABASE_SECRET_KEY`).
- Promoções: 3 ofertas por dia em PokéMoedas e atalho para o Passe Premium.
- Migração nova: `0025_login_passe_promocoes.sql`.

## v25 · 2026-12-14 · Limpeza e logo novo

- Logo novo na tela de título, paisagem da Vila Aurora no fundo do menu, ícone da Poké Bola amarela como favicon, ícone de app e na Pokédex, imagem de compartilhamento.
- Versão visível no menu e na Pokédex.
- Removidos arquivos e código sem uso: tilesets do Kenney, 2 fotos de cenário antigas, 3 PNGs do PixelLab do mapa visto de cima, o desenho antigo do mapa em `mundo.js` e `pixellab.js`, regras `.sfball` do CSS.
- Voltaram ao repositório: migração 0019, `.gitignore` e `.env.example`.
- Sem migração nova.

## v1 a v24 · contadas pelas migrações do banco

As versões anteriores são contadas pelas migrações, uma por atualização. Também houve entregas só de visual entre elas (tela cheia, arquivos separados, arte do PixelLab, Disco de Duelo, menu da Batalha, menu de título); essas entregas usavam rótulos antigos (v3 a v14) que não seguem esta numeração.

| Versão | Migração | O que trouxe |
|---|---|---|
| v1 | `0001_pokehub.sql` | Base do POKE HUB: perfis e recordes |
| v2 | `0002_captura.sql` | Captura com PC |
| v3 | `0003_chance_captura.sql` | Chance de captura |
| v4 | `0004_30_pokebolas.sql` | 30 Poké Bolas |
| v5 | `0005_itens_na_grama.sql` | Itens na grama |
| v6 | `0006_pokemoedas_market.sql` | PokéMoedas e Market |
| v7 | `0007_chave_login.sql` | Login com apelido e chave |
| v8 | `0008_bolsa_itens.sql` | Bag com itens de batalha |
| v9 | `0009_ranking_correto.sql` | Ranking correto (recordes por conta) |
| v10 | `0010_revisao_geral.sql` | Revisão geral e correções |
| v11 | `0011_ovo_ginasios.sql` | Ovo diário e Ginásios |
| v12 | `0012_avatar_treinador.sql` | Avatares de treinador |
| v13 | `0013_liga_amigos.sql` | Liga Pokémon e batalha contra amigos |
| v14 | `0014_mapa_cidade.sql` | Mapa da cidade (visto de cima) |
| v15 | `0015_safari_fujao.sql` | Safari fujão |
| v16 | `0016_captura_batalha.sql` | Captura em tela de batalha |
| v17 | `0017_ranking_batalha.sql` | Ranking da batalha (PvP) |
| v18 | `0018_drop_brilhante_luxo.sql` | Drop na captura, brilhante e PokéLuxo |
| v19 | `0019_mapa_lateral_jardim.sql` | Mapa lateral e Jardim |
| v20 | `0020_missoes_evolucao.sql` | Missões, níveis e evolução |
| v21 | `0021_torre_trocas.sql` | Torre de Batalha e trocas |
| v22 | `0022_jardim_evento.sql` | Jardim offline e eventos |
| v23 | `0023_metas_conquistas.sql` | Metas e conquistas |
| v24 | `0024_torre_exige_liga.sql` | Torre exige vencer a Liga |
