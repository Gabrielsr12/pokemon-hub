# POKE HUB

![POKE HUB · Vila Aurora](docs/faixa-titulo.jpg)

**Versão atual: v25** (2026-12-14). Histórico e regra de versão em [CHANGELOG.md](CHANGELOG.md).

Hub de jogos Pokémon em estilo console retrô:

- **Mapa da cidade**: um personagem andando pela Vila Aurora, visto de lado (anda para frente e para trás). Grama alta com Pokémon selvagens, prédios que abrem os outros modos (PC, Market, Pokédex, Batalha, Quem é?, Ovo, os 8 Ginásios e a Liga) e passos para o ovo.
- **Pokédex**: os 1.025 Pokémon e 326 formas, com status, tipos, fraquezas, habilidades, evoluções, golpes e entradas da Pokédex.
- **Quem é esse Pokémon?**: adivinhe pela silhueta.
- **Batalha de cartas**: 5 cartas contra a CPU, com escolha de golpes, efeitos e música. Tem o modo **Ginásios**: 8 líderes em sequência num mapa, cada um de um tipo, que dão insígnias. Depois deles vem a **Liga Pokémon** (Elite 4 + Campeã, com Hall da Fama). E o modo **Amigos**: você registra um time do seu PC e luta contra os times de outros treinadores.
- **Captura**: 30 Poké Bolas para lançar quando a grama se mexer. Se a moita tiver um Pokémon, abre uma tela de captura onde ele é revelado: dá para dar Doces (deixam ele feliz e mais fácil de pegar), lançar a bola tocando no círculo pulsante ou fugir. Quando as bolas acabam, voltam 12 horas depois.
- **Market**: loja onde você troca PokéMoedas por Poké, Great e Ultra Balls para não esperar a recarga.
- **Bag**: bolsa com os itens de batalha (Oran Berry, Sitrus Berry, Potion, Super Potion e Revive) e as Poké Bolas.
- **Ovos**: fila de ovos e incubadoras. Um ovo por dia e um pela primeira vitória do dia contra um amigo; chocam com 20 passos (Captura, Batalha, Quem é? e mapa) e dão um Pokémon para o PC.
- **PC**: caixas com os Pokémon capturados, para afagar, dar apelido, escolher como parceiro ou soltar. A Pokédex marca os capturados e mostra "?" nos que faltam.
- **Ranking**: um ranking só, o da Batalha de cartas contra outros jogadores (pontos de batalha, migração 0017). Os outros modos e minijogos guardam só recordes pessoais, que aparecem no perfil.
- **Perfil**: a foto do treinador no canto do menu abre um painel com moedas, pontos de batalha, insígnias, Liga, coleção e recordes.

Os dados vêm da base oficial da [PokéAPI v2](https://github.com/PokeAPI/pokeapi) e estão em `public/data/`. O site é estático e não precisa de framework.

## Estrutura

```
public/            site publicado
  index.html       só a estrutura das telas; carrega os arquivos abaixo
  css/             estilos separados por tela (base, tema, menu, perfil-ranking, batalha, mapa...)
  js/              scripts separados por módulo, carregados em ordem pelo index.html
                   (core → pokedex → navegacao → hub → ... → fuga → main, que chama boot())
  data/            dados da PokéAPI
  assets/          cenarios/ (fotos de fundo), pixellab/ (arte do mapa e fundos), marca/ (logo, ícones, favicon, paisagem do menu)
  favicon.ico, manifest.webmanifest   ícone da aba e do "adicionar à tela inicial"
docs/              imagens só do README
scripts/           build-config.mjs gera public/config.js com a URL e a chave do Supabase
supabase/          migrations/0001 a 0027, o banco inteiro (rode em ordem no SQL Editor)
vercel.json        diz à Vercel para rodar o build e publicar a pasta public/
```

## 1. Banco no Supabase

Projeto: **pokehub** (`wandbntqhewnuotujfet`, região São Paulo).

Abra **SQL Editor** no painel do Supabase e rode, nesta ordem, o conteúdo de `supabase/migrations/0001_pokehub.sql`, `0002_captura.sql`, `0003_chance_captura.sql`, `0004_30_pokebolas.sql`, `0005_itens_na_grama.sql`, `0006_pokemoedas_market.sql`, `0007_chave_login.sql`, `0008_bolsa_itens.sql`, `0009_ranking_correto.sql`, `0010_revisao_geral.sql`, `0011_ovo_ginasios.sql`, `0012_avatar_treinador.sql`, `0013_liga_amigos.sql`, `0014_mapa_cidade.sql`, `0015_safari_fujao.sql`, `0016_captura_batalha.sql`, `0017_ranking_batalha.sql`, `0018_drop_brilhante_luxo.sql`, `0019_mapa_lateral_jardim.sql`, `0020_missoes_evolucao.sql`, `0021_torre_trocas.sql`, `0022_jardim_evento.sql`, `0023_metas_conquistas.sql`, `0024_torre_exige_liga.sql` `0025_login_passe_promocoes.sql` `0026_loja_pix_cosmeticos.sql` `0027_diamantes.sql`, `0028_evolucao_pedras_tms.sql`, `0029_pesca.sql`, `0030_parceiro.sql`, `0031_fotos.sql`, `0032_viloes.sql`, `0033_online.sql`, `0034_fotos_perfil.sql`, `0035_concursos.sql`, `0036_reide.sql` e `0037_escavacao.sql`, `0038_creche.sql`, `0039_evento_mes.sql`, `0040_achei_erro.sql`, `0041_recuperar_conta.sql` (cole e clique em **Run**).

O 0002, o 0003 e o 0004 devem ser rodados uma vez só: o 0004 dá 15 bolas extras a quem já jogava, o 0002 dá erro se for rodado depois do 0005, e o 0003 recria uma versão antiga da Captura (o 0010 apaga essa versão se ela existir). Do 0005 em diante, todos podem ser rodados de novo sem problema.

O que ele cria:

| Objeto | Para que serve |
|---|---|
| `pokehub_profiles` | apelido e avatar de cada treinador (o apelido é único) |
| `pokehub_scores` | melhor pontuação e número de partidas por jogo |
| `pokehub_leaderboard` | view com a posição de cada treinador em cada jogo |
| `pokehub_species` | taxa de captura oficial de cada espécie (usada no sorteio) |
| `pokehub_balls` | Poké Bolas restantes e hora da recarga de cada treinador |
| `pokehub_catches` | Pokémon capturados (o PC), com apelido e amizade |
| `pokehub_wallet` | PokéMoedas de cada treinador e os limites do dia (ninguém lê direto) |
| `pokehub_bag` | itens de batalha de cada treinador (ninguém lê direto) |
| `pokehub_sessions` | um segredo para cada navegador que entrou com apelido + chave (ninguém lê direto) |
| `pokehub_dex_seen` | Pokémon que cada treinador já abriu na Pokédex (ninguém lê direto) |
| `pokehub_eggs` | ovos de cada treinador: total chocado, último ovo, dia do último ovo diário e de duelo (ninguém lê direto) |
| `pokehub_egg_queue` | fila de ovos (v98): tipo, passos e em que incubadora está (ninguém lê direto) |
| `pokehub_incubators` | incubadoras compradas e usos que restam (ninguém lê direto) |
| `pokehub_badges` | insígnias de ginásio de cada treinador (leitura pública) |
| `pokehub_gym_run` | partida de ginásio aberta no servidor (ninguém lê direto) |
| `pokehub_league_run` | tentativa da Liga aberta no servidor: cartas do jogador e próxima luta (ninguém lê direto) |
| `pokehub_hall` / `pokehub_hall_board` | Hall da Fama: cada título com o time campeão (leitura pública) |
| `pokehub_teams` / `pokehub_team_board` | time de 5 Pokémon do PC registrado por cada treinador e o placar de ataque e defesa (leitura pública) |
| `pokehub_town` | onde cada treinador parou no mapa da cidade e o visual escolhido (ninguém lê direto) |
| `pokehub_encounter` | Pokémon da tela de captura que está esperando cada treinador (espécie, brilho, doces dados) e o limite diário de moitas (ninguém lê direto) |
| `pokehub_duels` / `pokehub_duel_log` | duelos contra amigos: quem desafiou quem, os dois times e o resultado (leitura pública) |
| `pokehub_create_profile`, `pokehub_update_profile`, `pokehub_submit_score`, `pokehub_safari_state`, `pokehub_safari_throw`, `pokehub_pc_action`, `pokehub_wallet_state`, `pokehub_battle_start`, `pokehub_coins_win`, `pokehub_market_buy`, `pokehub_set_key`, `pokehub_key_status`, `pokehub_login`, `pokehub_logout`, `pokehub_bag_state`, `pokehub_bag_use`, `pokehub_market_item`, `pokehub_dex_seen`, `pokehub_egg_state`, `pokehub_egg_step`, `pokehub_egg_hatch`, `pokehub_gym_start`, `pokehub_gym_win`, `pokehub_league_start`, `pokehub_league_win`, `pokehub_league_lose`, `pokehub_team_set`, `pokehub_duel_start`, `pokehub_duel_end`, `pokehub_town_state`, `pokehub_town_save`, `pokehub_safari_encounter`, `pokehub_safari_candy`, `pokehub_safari_catch`, `pokehub_safari_flee`, `pokehub_market_candy` | únicas formas de gravar dados |

Segurança: qualquer pessoa pode **ler** o ranking, mas ninguém escreve direto nas tabelas. Cada perfil recebe um segredo aleatório que fica só no navegador do jogador. O banco guarda apenas o hash desse segredo e exige o segredo para atualizar o perfil ou enviar pontos. Para jogar em outro navegador, o treinador cria uma chave de segurança (guardada só como hash bcrypt) e entra com apelido + chave; o banco então dá um segredo novo àquele navegador. Cinco chaves erradas seguidas travam o login daquele apelido por 15 minutos, e trocar a chave desconecta os outros navegadores. As funções também rejeitam pontuações fora do limite de cada jogo e nunca diminuem um recorde. Na Captura, o banco sorteia o Pokémon, o brilho e se a captura deu certo, e controla as Poké Bolas, os Doces e a recarga de 12 horas; o navegador só mostra o resultado. O único dado que vem do navegador é a qualidade do arremesso no círculo (vale no máximo x1,2 na chance).

## 2. Subir no GitHub

```bash
cd pokehub-site
git init
git add .
git commit -m "POKE HUB"
git branch -M main
git remote add origin https://github.com/<seu-usuario>/pokehub.git
git push -u origin main
```

## 3. Publicar na Vercel

1. Em [vercel.com/new](https://vercel.com/new), importe o repositório `pokehub`.
2. **Framework Preset**: Other. Deixe **Root Directory** vazio (a raiz do repositório). O `vercel.json` já define o comando de build e a pasta `public`.

   Se você apontou o Root Directory para `public`, apague o **Build Command** (deixe vazio). O `public/config.js` já vem pronto no repositório com a URL e a chave publicável, então o site funciona sem build.
3. Em **Environment Variables**, adicione:
   - `SUPABASE_URL` = `https://wandbntqhewnuotujfet.supabase.co`
   - `SUPABASE_PUBLISHABLE_KEY` = a chave publicável do projeto (Supabase > Project Settings > API Keys)

   Se você não definir as variáveis, o build usa os valores do projeto pokehub que já estão em `scripts/build-config.mjs`.
4. Clique em **Deploy**.

## Rodar no computador

```bash
npm run dev
```

Abre o site em `http://localhost:3000`.

## Pontuação

- **Batalha**: 100 pontos por Pokémon da CPU nocauteado. Se você vencer, ganha mais 500, mais 150 por Pokémon seu de pé e até 200 pela vida que sobrou. O máximo possível é 1.950, e o banco recusa recordes acima disso (`0010_revisao_geral.sql`).
- **Quem é esse Pokémon?**: maior sequência de acertos. Errar, pular a pergunta (botão Pular) ou trocar a geração antes de responder zera a sequência.
- **Pokédex**: quantos Pokémon diferentes você já abriu na ficha. Fica guardado na conta (`pokehub_dex_seen`), então vale em qualquer navegador.
- **Captura**: quantas espécies diferentes estão no seu PC agora. O banco recalcula a cada captura e a cada Pokémon solto.

Os recordes ficam presos à conta, não ao navegador: criar ou entrar em outra conta no mesmo navegador não leva os recordes junto, e o quadro "seus recordes" do Ranking mostra os números que estão no banco (`0009_ranking_correto.sql`).

## Chances da Captura

- Os Pokémon comuns aparecem com mais frequência (peso = taxa de captura oficial + 15). Os lendários e míticos aparecem em cerca de 2,6% dos lançamentos.
- A chance de capturar vai de 5,4% (lendários) a 33,75% (os mais comuns). Na média, cerca de 1 em cada 4,5 lançamentos captura (22%).
- 1 chance em 256 de o Pokémon ser brilhante.

## Itens na grama

- Só aparecem se o treinador tiver menos de 30 bolas no total (Poké + Great + Ultra). Com 30, a moita sempre traz um Pokémon.
- Com espaço na bolsa, 24% das moitas trazem um item em vez de Pokémon: Poké Bola (70% dos itens, 16,8% das moitas), Great Ball (22%, 5,28%) ou Ultra Ball (8%, 1,92%).
- Lançar uma bola numa moita com item pega o item sempre, e a bola lançada volta para a bolsa. O total nunca passa de 30.
- O jogador escolhe a bola no topo (ou teclas 1, 2 e 3). Great Ball multiplica a chance de captura por 1,5 e Ultra Ball por 2.
- O banco sorteia tudo (`pokehub_safari_throw` com `p_ball`), então não dá para trapacear pelo navegador.

## PokéMoedas e Market

- **Quem é esse Pokémon?**: 1 moeda por acerto até a sequência passar o recorde pessoal, sem limite por dia. Acima do recorde, 5 por acerto (até 300 por dia; depois, 1). No máximo 1 acerto pago a cada 1,5 s.
- **Batalha de cartas**: 100 moedas por vitória (até 1.000 por dia). A partida é aberta no servidor e precisa durar pelo menos 15 s; cada partida paga uma vez só.
- **Captura**: 10 moedas por Pokémon capturado, +15 se for uma espécie nova no PC e +50 se for brilhante. Quem paga é um gatilho no banco, na hora da captura.
- Todo treinador começa com 100 moedas. O dia dos limites vira à meia-noite de Brasília.
- **Preços**: Poké Ball 20, Great Ball 50, Ultra Ball 100 (cada). A bolsa guarda 30 bolas no total (até 130 com o Cinto de Bolas, v92). Comprar com a bolsa vazia cancela a espera da recarga; se as bolas acabarem de novo, a recarga grátis de 12 horas recomeça.
- Saldo, recompensas e compras ficam no banco (`pokehub_coins_win`, `pokehub_market_buy`), então não dá para criar moedas pelo navegador.

Sem a configuração do Supabase, o site continua funcionando e guarda os recordes só no navegador.

## Bag e itens de batalha

| Item | Efeito | Preço |
|---|---|---|
| Oran Berry | cura 30 PS | 20 |
| Sitrus Berry | cura 1/4 dos PS máximos | 40 |
| Potion | cura 50 PS | 40 |
| Super Potion | cura 100 PS | 80 |
| Revive | revive com metade dos PS | 150 |

- Máximo de 10 de cada na Bag (até 50 com a Mochila de Batalha, v92); em cada luta, até 10 de cada. Todo treinador ganha 3 Oran Berries e 1 Potion.
- Na Batalha de cartas, na sua vez: BOLSA, escolha o item e depois a carta. Usar um item gasta o turno.
- Na Captura, 12% das moitas que não trazem bola escondem um item de batalha (Oran 35%, Sitrus 20%, Potion 25%, Super Potion 13%, Revive 7%). A bola lançada volta.
- Tudo fica no banco (`0008_bolsa_itens.sql`).

## Ovos, fila e incubadoras (v98)

- **Fila** (`pokehub_egg_queue`, migração `0065_fila_ovos.sql`): cabem 9 ovos, contando os das incubadoras. Chega 1 por dia (na primeira visita depois da meia-noite de Brasília) e 1 pela primeira vitória do dia num duelo contra um amigo. Com a fila cheia, o ovo do dia espera uma vaga até a meia-noite.
- **Incubadora do ninho**: de todos, não acaba e puxa sozinha o próximo da fila. **Incubadoras compradas** (Market, 300 PokéMoedas): 3 usos, até 4 por vez, e o jogador escolhe o ovo. O uso conta quando o ovo choca; no terceiro ela some.
- **Passos** (valem para todos os ovos em incubadoras): Captura 1 por bola lançada (gatilho no banco), Batalha 5 por partida (uma a cada 30 s), Quem é? 1 por acerto, mapa 1 a cada 25 passos (10 por dia). O ovo comum pede 20.
- Do ovo comum nasce um Pokémon aleatório (comuns aparecem mais, lendários e míticos nunca), com 1 chance em 128 de ser brilhante.
- **Ovo misterioso da beta**: 1 por conta, 30 passos, passa na frente da fila, não ocupa vaga e sempre dá um lendário (71 espécies, mesma chance, sem míticos), com origem `beta` no PC. O jogo não conta o que há dentro. Para encerrar o evento, `pokehub_beta_open()` passa a devolver `false`.
- Preço, usos e limites ficam em `pokehub_egg_rules()`. Tela em `js/ovo.js` e `css/fila-ovos.css` (prefixo `fo-`); arte em `scripts/incubadora-arte.py`.

## Ginásios (modo da Batalha de cartas)

| # | Cidade | Líder | Tipo | Insígnia | Nível do líder | Prêmio |
|---|---|---|---|---|---|---|
| 1 | Vila Pedregal | Tito | Pedra | Rocha | 46 | 150 |
| 2 | Porto Maré | Marina | Água | Onda | 47 | 200 |
| 3 | Usina Faísca | Volt | Elétrico | Raio | 48 | 250 |
| 4 | Jardim Verde | Flora | Planta | Folha | 49 | 300 |
| 5 | Pântano Roxo | Vesper | Veneno | Ferrão | 50 | 350 |
| 6 | Torre Astral | Íris | Psíquico | Mente | 51 | 400 |
| 7 | Vulcão Brasa | Ígor | Fogo | Chama | 52 | 450 |
| 8 | Deserto Duna | Saara | Terra | Terra | 53 | 500 |

- Na Batalha, a aba **GINASIOS** (ou o link `#ginasios`) abre o mapa: a estrada sai de casa, passa pelos 8 ginásios e chega à Liga. O seu parceiro fica parado no próximo ginásio, os vencidos mostram a insígnia e os bloqueados têm cadeado.
- O líder usa 5 Pokémon do tipo do ginásio, mais fortes a cada ginásio. Você recebe 5 cartas aleatórias de nível 50, e pelo menos 2 têm vantagem de tipo.
- Um ginásio só abre depois do anterior. A primeira vitória dá a insígnia e as PokéMoedas; revanche é livre e não paga. A partida é aberta no banco e precisa durar pelo menos 20 s.
- As insígnias aparecem no perfil (embaixo do apelido, no menu), no estojo do mapa e na nova aba **Ginásios** do Ranking.

## Revisão geral (dezembro de 2026)

- **Quem é esse Pokémon?**: o botão Próximo deixava pular a pergunta sem perder a sequência. Agora ele aparece como **Pular** antes da resposta e pular zera a sequência. Também não dá mais para clicar nas opções da pergunta anterior enquanto a nova imagem carrega.
- **PC**: o Supabase entrega no máximo 1.000 linhas por pedido, então quem tivesse mais de 1.000 Pokémon via só parte do PC. Agora o site busca em páginas.
- **Ranking**: o quadro "seus recordes" da Captura usa o número do banco.
- **Banco** (`0010_revisao_geral.sql`): limite real de 1.950 pontos na Batalha, remoção de uma versão antiga da Captura e um índice novo no PC.

## Sprites de treinadores, itens, insígnias e cenários

O site usa imagens direto dos repositórios públicos, sem copiar milhares de arquivos para `public/`:

| O quê | Onde aparece | De onde vem |
|---|---|---|
| Itens (Oran, Sitrus, Potion, Super Potion, Revive) | Bag, Market, Batalha (BOLSA), moitas da Captura | `raw.githubusercontent.com/PokeAPI/sprites/.../sprites/items/` |
| Poké, Great e Ultra Ball | Market, Bag, seletor e lançamento da Captura, lançamento na Batalha, ficha da Pokédex | idem (`poke-ball`, `great-ball`, `ultra-ball`) |
| Insígnias dos 8 ginásios | mapa, estojo, prêmio, chip do perfil | `.../sprites/badges/1..8.png` (mesma ordem de tipos dos ginásios) |
| Ícones de tipo | etiquetas de tipo na Pokédex e nas cartas | `.../sprites/types/generation-viii/sword-shield/small/` |
| Treinadores | líderes de ginásio, Elite 4 e Campeã, oponentes da partida livre (18 classes), tela VS, 74 avatares de perfil, retrato de quem fala no mapa | sprites de `play.pokemonshowdown.com/sprites/trainers/` **guardados dentro do site** em `js/treinadores.js` (97 sprites, ~100 KB); só um nome que não esteja lá é buscado no Showdown |
| Cenários da batalha | um por tipo de ginásio e 10 sorteados na partida livre | `play.pokemonshowdown.com/fx/bg-*.png/jpg` |
| Pokémon animados (batalha, captura, ovo, PokéLuxo) | Só 2D (pixel art), nada de modelos 3D: PokeAPI Black/White animado (até #649), Showdown `gen5ani*`, Showdown `gen5*` parado (animado no código em passos de pixel), sprite parado. Sempre em escala inteira (pixelated), pés alinhados pela base. Moitas, chão, Poké Bola e estrelas da captura são desenhados no código (`js/captura-fx.js`) | `play.pokemonshowdown.com/sprites/` e `raw.githubusercontent.com/PokeAPI/sprites` |

Se alguma imagem não carregar, o site volta sozinho para o desenho antigo (SVG/CSS) daquele item, insígnia ou cenário, e para uma silhueta pixelada no lugar do treinador. Nada trava.

Sobre o pokemythology.net: cerca de 60% das imagens da página de treinadores são do Serebii por `http://` (o navegador bloqueia em site `https`) e o resto não tem nomes, então ele entra só como segunda opção para Lucas, Dawn, Hilbert, Hilda, Cheren, Bianca e N.

Avatares de treinador são guardados como 2001 + posição na lista `TRAINER_AVATARS` do `js/core.js` (`0012_avatar_treinador.sql` libera esses números no banco). Não mude a ordem dessa lista, só acrescente no fim.

## Liga Pokémon (depois das 8 insígnias)

No mapa dos Ginásios, toque na **LIGA** no fim da estrada. Ela abre quando você tem as 8 insígnias (o banco confere).

| Luta | Treinador | Tipo | Pokémon |
|---|---|---|---|
| 1 | Elite Neve | Gelo | 3, nível 50 |
| 2 | Elite Tora | Lutador | 3, nível 51 |
| 3 | Elite Morgana | Fantasma | 3, nível 52 |
| 4 | Elite Draco | Dragão | 3, nível 53 |
| 5 | Campeã Aurora | vários tipos | 4, nível 55 |

- Você recebe 5 cartas fortes (soma de status 450 ou mais) de nível 60, e uma delas tem vantagem contra cada membro da Elite.
- As mesmas 5 cartas lutam as 5 lutas em sequência, **sem curar** entre elas. A vida e os desmaios continuam; só os itens da BOLSA (Berries, Potions, Revive) curam.
- Perder qualquer luta encerra a tentativa. Desistir no meio (botão **Desistir da Liga**, tocado duas vezes) ou começar outra tentativa também conta como derrota.
- Vencer a Campeã põe o seu time no **Hall da Fama** e paga **1.000 PokéMoedas** no primeiro título e **300** nos seguintes (no máximo 1 título pago por dia).
- O troféu com o número de títulos aparece no perfil (embaixo das insígnias). No Ranking, a aba **Liga** mostra quem tem mais títulos e, embaixo, o Hall da Fama com os times campeões.
- Os times da Elite foram ajustados por simulação: um jogador que escolhe bem as cartas e usa alguns itens vence a Liga em cerca de 4 de cada 10 tentativas.

## Batalha contra amigos (aba AMIGOS da Batalha ou `#amigos`)

- **Montar time**: escolha 5 Pokémon do seu PC (ou toque em **Sugerir os 5 mais fortes**) e toque em **Registrar time**. O banco confere que os 5 são seus.
- **Desafiar**: a lista mostra os treinadores que já registraram um time, com busca pelo apelido. Você luta com o seu time registrado contra o time deles, controlado pela CPU. Todos os Pokémon ficam no nível 50.
- Os dois times vêm do banco (`pokehub_duel_start`), então o navegador não escolhe quem luta.
- Vitória: **50 PokéMoedas**, até 5 vitórias pagas por dia e 1 por adversário por dia. Vitória em menos de 20 s não vale. Sair no meio de um duelo com mais de 20 s conta como derrota.
- O seu time ganha uma vitória de **defesa** quando alguém perde para ele, e uma derrota quando alguém vence. **Últimos duelos** mostra quem desafiou você e o resultado.
- Soltar do PC um Pokémon que está no time tira ele do time; o time fica incompleto e não pode desafiar até você montar de novo. Ele continua na lista de adversários: a vaga é defendida pelo Pokémon de nível mais alto do PC (migração 0066).
- No Ranking, a aba **Amigos** conta as vitórias como desafiante.

### O que o banco valida (e o que não)

Na Liga e nos duelos, o banco controla tudo o que dá para controlar sem rodar a batalha no servidor: quem pode entrar (8 insígnias, time registrado e completo), a ordem das lutas, o tempo mínimo de cada luta (20 s), um prêmio por título/vitória com limites diários, os times usados nos duelos e o registro de desistências. O resultado de cada turno ainda é calculado no navegador, então alguém que sabe mexer no console ainda pode forjar uma vitória, mas só dentro desses limites (no máximo 1 título pago por dia e 5 duelos pagos por dia).

## Mapa da cidade

- Abra pelo item **MAPA** no menu (ou `#mapa`). O treinador anda pela **Vila Aurora**, uma cidade original do POKE HUB.
- **Controles**: setas ou WASD andam, Shift corre, Enter, Espaço ou Z falam com as pessoas e leem placas. No celular aparecem um direcional (dá para deslizar o dedo) e os botões A (falar) e B (segure para correr).
- **Prédios**: ande até a porta para entrar. A porta abre, a tela escurece e o treinador aparece dentro da sala. Cada prédio tem o seu interior: PC (atendente no balcão e computadores), Market (caixa e prateleiras), sua Casa (o ovo no ninho perto da lareira), Laboratório (professor e estantes), Arena (juiz para a partida livre e um treinador para a Batalha contra amigos), Escola (professora e quadro), os 8 Ginásios (o líder no fim do tapete; falar com ele já começa a batalha) e a Liga. Fale com quem atende e responda SIM para abrir o modo. Para sair, passe pelo capacho da porta: o treinador volta para a frente do prédio. Ginásio ainda bloqueado fica com a porta trancada.
- **Voltar ao mapa**: nos modos abertos pelo mapa aparece um botão verde "Voltar ao mapa" no topo, que leva de volta para o mesmo lugar (dentro do prédio ou na grama).
- **Liga**: fica ao norte, atrás da cerca. O guarda só sai do portão quando o treinador tem as 8 insígnias.
- **Grama alta**: cada passo nela tem 10% de chance de um Pokémon selvagem aparecer; aí o jogo vai direto para a Captura.
- **Ovo**: a cada 25 passos no mapa o ovo ganha 1 passo (no máximo 1 a cada 5 s e 10 por dia, controlado no banco).
- **Salvo na conta**: a posição, a direção e o visual do treinador (`pokehub_town`). Ao sair de um prédio, ele aparece na porta, do lado de fora.
- **Arte**: este mapa visto de cima usava tilesets do Kenney; foi substituído pelo mapa lateral (v10) e os arquivos do Kenney saíram na limpeza da v25.

## Safari fujão

- Abra pelo item **SAFARI FUJAO** no menu, pela aba **Safari fujão** no topo, pelo guarda do Safari no mapa (na entrada da grama alta do sul) ou pelo link `#fuga`.
- Shmup vertical: você é um Pokémon selvagem sorteado no **1º estágio** de uma linha que evolui (sem lendários e míticos; o botão **Trocar** sorteia outro) e foge das bolas que um treinador lança de cima. O Pokémon ataca sozinho, sem parar.
- **Evolução**: aos 35 s ele evolui para o 2º estágio e aos 85 s para o 3º (se existir; nas linhas com ramos, o ramo é sorteado no começo). A animação pisca a silhueta entre as duas formas, limpa as bolas por perto, dá +100 pontos e +1 nível de poder. A barra fina embaixo do placar mostra quanto falta.
- **Golpes por tipo** (o 1º tipo da forma atual; o nome muda a cada estágio): raio contínuo (Fogo: Brasas > Lança-Chamas > Explosão de Fogo; Água; Gelo), raio em zigue-zague (Elétrico), raio ondulado (Psíquico, Dragão), bolas de energia que atravessam (Fantasma: Bola Sombria; Sombrio; Fada; Venenoso; Aço), disparos que se espalham (Planta: folhas; Inseto: agulhas; Pedra e Terra: rochas; Voador: lâminas de ar) e projéteis que perseguem as bolas (Normal: estrelas de Velocidade; Lutador: Esfera de Aura).
- **Upgrades (PP Up)**: de tempos em tempos cai um PP Up; cada um sobe o poder do golpe (nível 1 a 5: raios mais grossos e com raios laterais, mais bolas de energia, leques maiores, mais projéteis). Ser pego e escapar tira 1 nível. As bolas ficam mais resistentes conforme o Pokémon evolui e o poder sobe.
- **Controles**: no celular, arraste o dedo em qualquer lugar da tela (o Pokémon anda junto, sem ficar embaixo do dedo). No computador o Pokémon segue o mouse, ou use setas/WASD (Shift anda devagar). P ou Esc pausa; a fuga também pausa sozinha ao trocar de aba.
- **Bolas**: Safari Ball e Poké Ball (vêm em fila mirando você), Great Ball (rápida), Ultra Ball (persegue por 1,6 s), bolas que quicam nas paredes, leque de 7 com um buraco e, a partir de 75 s, chuva de bolas blindadas (contorno vermelho, não quebram). Depois de 30 s todas aguentam um golpe a mais. Só o pontinho branco no meio do Pokémon conta para ser pego.
- **Treinador**: acertar enche a barra de tontura (36 golpes); tonto, ele para de lançar por 2,2 s (+50 pontos) e depois fica 6 s imune.
- **Cogumelo Max** (item raro, brilha em vermelho): o primeiro cai entre 40 e 55 s e depois um a cada 50 a 70 s. Por 8 segundos o Pokémon vira a forma Mega da forma atual (ou uma das duas, como Mega Charizard X/Y), senão Gigantamax, senão "Dinamax" (o mesmo Pokémon gigante com aura vermelha). Ele fica invencível, destrói as bolas que encostam nele (até as blindadas), solta uma onda de choque a cada 1,1 s, ataca no nível 5 com 3,5 vezes mais força e o treinador fica tonto no começo. A barra colorida no topo mostra o tempo que falta e o Pokémon pisca nos últimos 2 s. Não evolui durante o modo Max (evolui logo depois).
- **Itens**: PP Up (+1 nível de poder, ou +100 no nível 5), Oran Berry (+1 vida, ou +100 com as 3 vidas cheias) e Smoke Ball (5 s de fumaça que destrói as bolas).
- **Vidas**: 3. Cada bola que pega o Pokémon balança e ele escapa; a terceira é GOTCHA e a fuga acaba.
- **Pontos**: 10 por segundo + 5/10/15 por bola destruída + 50 por tontura + 100 por evolução + 100 por item extra. Recorde na aba **Safari fujão** do Ranking.
- **PokéMoedas**: 1 a cada 50 pontos, até 60 por fuga e 300 por dia (meia-noite de Brasília). Fugas com menos de 15 s contam para o recorde, mas não pagam.
- **No banco** (`0015_safari_fujao.sql`): `pokehub_fuga_start` abre a fuga e `pokehub_fuga_end(p_score)` fecha, recusa pontuação acima de 60 por segundo desde o começo (+100), grava o recorde (`pokehub_scores`, jogo `fuga`) e paga as moedas. Como no Quiz e na Batalha, o jogo roda no navegador, então quem sabe usar o console pode inventar uma pontuação, mas nunca acima desses tetos.

## Organização em arquivos e ranking único (2026-12-12, migração 0017)

- O antigo `index.html` de 630 KB foi separado: o HTML ficou só com a estrutura (≈50 KB), o CSS foi para `public/css/` e o JavaScript para `public/js/`, um arquivo por módulo. Os scripts são normais (não são módulos ES) e dividem o mesmo escopo global, então a **ordem das tags `<script>` no `index.html` importa**: cada arquivo pode usar o que os anteriores declararam, e `js/main.js` (por último) chama `boot()`.
- **Ranking**: só a Batalha de cartas contra jogadores conta. Cada treinador com time tem pontos de batalha (começa em 1.000, estilo Elo com K = 32): vencer quem tem mais pontos rende mais, o defensor ganha ou perde os mesmos pontos, desistir conta como derrota, e só o primeiro duelo do dia contra o mesmo adversário mexe nos pontos. A 0017 recalcula os pontos com o histórico de duelos e remove a view `pokehub_leaderboard` (ranking por jogo). As abas antigas de Ranking citadas nas seções acima não existem mais; o Hall da Fama abre no painel do perfil e no fim da Liga.
- **Menu**: minimalista. Foto do treinador no canto (abre o perfil), PC, Ovo, Bolsa, Mercado e Ranking só como ícones, e a lista de jogos com a Batalha em destaque.
- Rode a `0017_ranking_batalha.sql` **antes** de publicar os arquivos novos (sem ela a tela de Ranking mostra um aviso; a Batalha contra amigos continua funcionando sem os pontos).

## Drop, brilhante garantido e PokéLuxo (2026-12-12, migração 0018)

- **Corações do doce**: na tela cheia da Captura os corações da felicidade não ficavam pintados (uma regra de CSS da tela cheia apagava a cor). Corrigido em `css/tela-cheia.css`.
- **Brilhante**: na tela de captura, um Pokémon brilhante sempre fica na bola, já na primeira (qualquer bola, sem doce). A chance aparece como GARANTIDA. Decidido no banco (`pokehub_safari_catch`).
- **Drop**: 30% dos Pokémon capturados (brilhante: sempre) estavam segurando um item. Sorteio no banco: Oran 25%, Potion 20%, Sitrus 15%, 2 Doces 15%, Super Potion 10%, Great Ball 7%, Revive 5%, Ultra Ball 3%. Se não couber (Bag 10 de cada, 50 doces, 30 bolas), não vem nada. Aparece no cartão "PEGUEI!".
- **PokéLuxo** (`#luxo`, ícone de coroa no menu e faixa no Market): troque um Pokémon do PC + PokéMoedas pela versão com roupa da mesma espécie. O Pokémon continua no PC (mesmo apelido, amizade e lugar no time), agora com a roupa (coluna `form` em `pokehub_catches`). Brilhantes não entram na troca. Catálogo (sprites da PokeAPI/sprites):
  - Pikachu Cosplay (Roqueira, Bela, Pop Star, Ph.D., Libre, Cosplay): 6.000 cada.
  - Pikachu de Boné (Original, Hoenn, Sinnoh, Unova, Kalos, Alola, Parceiro): 10.000 cada; Boné Mundial: 15.000.
  - Furfrou no Salão (Coração, Estrela, Diamante, Debutante, Madame, Dândi, La Reine, Kabuki, Faraó): 4.000 cada.
  - Preço e troca são conferidos no banco (`pokehub_luxo_item`, `pokehub_luxo_trade`). Mudar preços = nova migração + lista `LUXO` em `js/luxo.js`.
  - Na Batalha de cartas o Pokémon com roupa aparece com o sprite normal da espécie.
- Rode a `0018_drop_brilhante_luxo.sql` **antes** de publicar os arquivos novos. Sem ela o PC continua abrindo (sem roupas), mas a captura pelo site novo usa a função antiga e a troca na PokéLuxo avisa que falta a migração.

## Arte do PixelLab (2026-12-12, sem migração)

O chão do mapa, as árvores, os arbustos, as pedras, os prédios da Vila Aurora e os fundos da batalha e da captura foram gerados uma vez no [PixelLab](https://www.pixellab.ai) e ficam como PNG em `public/assets/pixellab/`. O site **não chama a API** e não precisa de chave nenhuma.

- `js/pixellab.js` (módulo `PL`, carregado antes de `mapa.js`): desenha as árvores (carvalho e cerejeira com quadros de vento), os arbustos e os prédios do mapa lateral, e monta o chão do Safari fujão com tiles Wang 16 px (água, terra e grama alta). Desde a v25 os tiles de calçada e de mata e o tronco, que só serviam ao mapa visto de cima, foram removidos.
- Vila Aurora (desde a v91): `assets/marca/vila-aurora.webp` no menu, no carregamento e nas cenas; com o eclipse, `assets/cenas/vila-aurora-eclipse.webp`.
- Fundos: `fundo-batalha.png` (CPU), `fundo-captura.png` (captura e batalha contra amigos), `fundo-ginasio.png`, `fundo-liga.png`. Desde a v90, `assets/cenarios/vulcao.webp` (parte dos duelos e da partida livre) e `ruina.webp` (Torre), pinturas do Gabriel. O Safari fujão monta o chão com os mesmos tiles.
- Penhasco e cachoeira do Bosque, interiores das salas e personagens continuam como antes.
- `?pl=0` na URL faz o Safari fujão usar o chão desenhado no código. Se algum PNG faltar, ele faz o mesmo sozinho.

## Personagens dos jogos guardados no site (2026-12-12, sem migração)

Problema: em outro computador os treinadores do Showdown não apareciam ou davam 404. Causas: (1) o site buscava cada sprite no servidor do Showdown na hora, então rede de escola/trabalho que bloqueia sites de jogos, bloqueador de anúncios ou o Showdown fora do ar deixava tudo sem imagem (no seu computador funcionava pelo cache do navegador); (2) dois nomes não existem no Showdown e davam 404 em qualquer computador: `agatha` e `lorelei` (Elite 4). Agora são `agatha-gen3` e `lorelei-lgpe`.

Correção: `js/treinadores.js` traz os 97 sprites usados pelo site embutidos (data URL), carregado antes de `js/core.js`. `SPR.trainer(nome)` usa a cópia local; se o nome não estiver lá, tenta o Showdown e depois a silhueta. Os nomes são os mesmos dos arquivos do Showdown (lista completa: `play.pokemonshowdown.com/sprites/trainers/`). O Showdown não tem uma API de imagens; os sprites são arquivos no servidor deles, por isso a cópia.

Para acrescentar um personagem: baixe `https://play.pokemonshowdown.com/sprites/trainers/NOME.png`, converta para base64 e acrescente a linha `"NOME":"data:image/png;base64,..."` em `js/treinadores.js`.

Novidades: 38 avatares novos (Brendan, May, Kris, Leaf, Calem, Serena, Elio, Selene, Victor, Gloria, Florian, Juliana, Barry, Hau, Hop, Marnie, Nemona, Iono, Leon, Diantha, Iris, Alder, Misty, Brock, Erika, Sabrina, Whitney, Jasmine, Elesa, Skyla, Raihan, Wally, Lillie, Gladion, Kieran, Yellow, Archie, Giovanni); no mapa, a caixa de fala mostra o retrato de quem está falando (Enfermeira, atendente do Market, Prof. Oak, mãe, professora, juiz, líderes, guarda da Liga, guarda-parque do bosque etc.).

### Personagens andando no mapa (2026-12-12, sem migração)

Jogador e pessoas do mapa agora são os treinadores do Showdown (antes eram os bonecos genéricos do Kenney). Como o Showdown só tem a pose de frente, `TRM` em `js/mapa.js` reduz o sprite para ~28 px de altura (média de área, contorno escuro) e anima no código: espelha para a direita, a perna da vez sobe 1 px a cada passo, o corpo sobe 1 px andando e "respira" parado. O visual do jogador: "Trocar visual" alterna entre o seu avatar de treinador (Red se o avatar for um Pokémon), Ethan, Lyra, Hilbert, Hilda e Calem; continua salvo no mesmo campo `skin` (0 a 5). Cada pessoa usa o personagem do campo `face`; se o sprite não carregar, volta o boneco antigo.

### Grama alta do mapa vai direto para a captura (2026-12-12, sem migração)

Pisou na grama alta e o sorteio caiu: o servidor (`pokehub_safari_encounter`, o mesmo das moitas) decide na hora. Se for item (Poké/Great/Ultra Ball, berry, potion, revive, doces), aparece um aviso no topo do mapa e você continua andando. Se for Pokémon, abre direto a tela de captura, sem passar pela tela das moitas; ao pegar, deixar fugir ou correr, volta sozinho para o mapa (`Safari.mapEncounter()` em `js/captura.js`, `encounter()`/`note()` em `js/mapa.js`). A grama alta do mapa agora é desenhada no código (`GRASS` em `js/mapa.js`): duas fileiras de tufos por tile, vento, abre quando você pisa, treme sozinha e esconde as pernas de quem está nela.

### Personagens do PixelLab no mapa (2026-12-12, substitui os do Showdown no mapa, sem migração)

O usuário achou os personagens do Showdown grandes demais para o mapa. Agora o mapa usa arte do PixelLab: `assets/pixellab/treinador.png` (jogador, 4 direções x parado + 4 quadros de andar, células 23x23, ~20 px de altura) e `assets/pixellab/moradores.png` (8 moradores de frente, células 16x18: rapaz de chapéu, senhor de terno, enfermeira, professor, moça de vestido, vovô de bengala, moça de avental, policial). "Trocar visual" gira as cores da roupa do jogador no código (6 combinações, mesmo campo `skin` 0 a 5). Cada pessoa do mapa usa o morador definido em `NPC_ART` (`js/mapa.js`) pelo nome do retrato. Os retratos na caixa de fala continuam sendo os do Showdown.

## Mapa lateral e Jardim idle (2026-12-12, migração 0019)

Rode `supabase/migrations/0019_mapa_lateral_jardim.sql` no SQL Editor depois do 0018.

- **Mapa em side-scrolling** (`js/mapa.js`, reescrito): a Vila Aurora virou uma rua só, vista de lado. ◀ ▶ (ou A/D) andam, Shift/B corre, ▲/Enter/A entra nos prédios e fala. Ordem: Casa (Ovo), PC, Market, Laboratório (Dex), Escola (Quem é?), Arena (+ moça da Batalha contra amigos), Rua dos 8 Ginásios, Liga (8 insígnias), Rota 1 com grama alta (mesma captura de antes), guarda do Safari fujão, Centro Pokémon e o Jardim no fim. Só arte já existente do PixelLab (prédios, árvores, arbustos, treinador, moradores); céu, montanhas, chão, grama, luz e chuva são desenhados no código. Posição salva em `pokehub_town` com `y = 99` e `x` em pixels.
- **Jardim**: hordas de 1 Pokémon selvagem por vez. O time de batalha da Batalha contra amigos (5 Pokémon) luta sozinho; vencendo, até 3 Poké Bolas automáticas (Poké → Great → Ultra) e o capturado vai para o PC. O evento dura 12 horas ou até as Poké Bolas acabarem. O HP do time fica salvo entre as hordas; se os 5 desmaiarem, cure no Centro Pokémon (que também pega o time atual) e volte.
- **Tudo decidido no banco** (`pokehub_garden_state/start/wave/heal`): sorteio do Pokémon (mesmo peso da Captura, brilhante 1/256), batalha golpe a golpe (total de atributos + tabela de tipos oficial + crítico 1/16), bolas gastas, chance de captura (regra da Captura × bola × 1,5, máx. 95%, brilhante sempre pega), janela de 12 h e no mínimo 8 s entre hordas. O site só anima o registro que o banco devolve.
- Arquivos: `js/mapa.js`, `css/jardim.css` (novo), `index.html` (link do CSS e textos do mapa), migração 0019. Prévias: `previas/v10-*.png`.

## Missões, evolução, Torre, trocas e conquistas (2026-12-13, migrações 0020 a 0023)

Rode no SQL Editor, nesta ordem e depois do 0019: `0020_missoes_evolucao.sql`, `0021_torre_trocas.sql`, `0022_jardim_evento.sql`, `0023_metas_conquistas.sql`. Todas podem ser rodadas de novo sem estragar nada.

- **Níveis e evolução (0020):** todo Pokémon do PC tem nível (começa no 5) e XP. XP para subir do nível N: 4·N + 10. Ganha XP no Jardim (+3 por horda vencida), na Torre (+25 por andar) e nos duelos (+15 para o time de quem vence). No PC, botão **Evoluir**: de graça no nível da evolução (tabela `pokehub_evolutions`, gerada da Pokédex) ou pagando Doces (15 no 1º estágio, 30 no 2º). Pokémon com roupa da PokéLuxo não evolui.
- **Missões (0020):** 3 diárias e 3 semanais por treinador (sorteio fixo por dia/semana), contadas por gatilhos no banco: captura, tipo, brilhante, batalha, quiz, Jardim, duelo, Safari fujão, Torre, evolução, troca e ginásio. Bônus de 100 (dia) e 500 (semana) ao completar as 3. Dá para trocar 1 missão por dia e 1 por semana. Tela `#missoes`, ícone no menu com bolinha quando há algo para resgatar.
- **Torre de Batalha (0021):** aba TORRE da Batalha ou `#torre`. Usa o time de batalha (5 Pokémon). CPU no nível 44 + 2 por andar, 3 a 5 Pokémon, chefe a cada 10 andares. Cada andar vencido (mín. 20 s) paga 10 + 2·andar (até 600 por dia). Ranking próprio (`pokehub_tower_board`).
- **Trocas (0021):** `#trocas` ou botão **Trocar** no PC. Proposta com o Pokémon do outro e o seu; o outro aceita ou recusa (as duas pontas confirmam). Até 5 propostas abertas, expiram em 3 dias. O banco confere os donos na hora de aceitar.
- **Jardim (0022):** relatório "enquanto você estava fora" (o banco simula 1 horda a cada 45 s desde a última visita, até 400), poção automática (engrenagem no Jardim; limite 10 a 90%), Reviver automático se o time todo desmaiar, compra de Poké Bolas pela jardineira, evento de fim de semana (sábado e domingo, horário de Brasília: um Pokémon raro aparece em 1 a cada 5 hordas e brilhante 1 em 64).
- **Metas da Pokédex e conquistas (0023):** metas por região, por tipo e gerais, contadas por espécie registrada (`pokehub_dex_caught`, vale mesmo depois de soltar ou trocar). 21 conquistas que pagam moedas e liberam títulos; o título escolhido aparece no perfil e nos rankings.
- **Mapa:** NPCs novos (Missões, Trocas, Torre e um morador com dicas), botão **Céu** (automático, dia, tarde, noite) no menu ⋯ do mapa, mais uma camada de serra ao fundo e pássaros de dia.
- Arquivos novos: `js/evolucao.js`, `js/missoes.js`, `js/torre.js`, `js/trocas.js`, `css/extras.css`. Alterados: `index.html`, `js/batalha.js`, `js/captura.js`, `js/pc.js`, `js/ginasios.js`, `js/amigos.js`, `js/liga.js`, `js/navegacao.js`, `js/pokedex.js`, `js/hub.js`, `js/perfil-ranking.js`, `js/mapa.js`, `js/mundo.js`, `css/jardim.css`.

## HUD Disco de Duelo na batalha (2026-12-13, sem migração)

Na tela de batalha (todas as modalidades: partida livre, ginásios, Liga, amigos e Torre) aparece um "Disco de Duelo" na parte de baixo: módulo redondo com o avatar do treinador, contador de PokéMoedas e 6 espaços com a equipe da partida.

- **Só exibe dados que já existem:** equipe e PS vêm de `B.you` (os mesmos lutadores da batalha), o avatar de `Rank.me.avatar` via `avatarImg` (treinadores embutidos em `js/treinadores.js` ou Pokémon), as moedas do `Market` (classe `.coinval`, que o `Market.paint()` já atualiza sozinho). Nada da batalha, da captura ou da economia mudou.
- **Sprites:** mesma cadeia do `PokeAnim` (PokeAPI B/W animado → Showdown gen5ani → Showdown gen5 → sprite do site), pedida por `PokeAnim.preload` e guardada por espécie; mudar PS ou turno não baixa a imagem de novo. Falhou a fonte externa: cai para o sprite do site; sem nenhum, o espaço mostra a silhueta. Escala inteira com `pixSize`.
- **Estados:** em campo (brilho e seta), PS baixo (barra vermelha piscando), nocauteado (cinza + selo KO), espaço vazio (tracejado com silhueta de Poké Bola). Os times têm 5 Pokémon, então o 6º espaço fica vazio; uma equipe de 6 ocupa todos.
- **Layout:** no PC a vida do seu Pokémon sobe para o canto de cima à esquerda e o Pokémon em campo sobe junto com a altura do disco; no celular em pé o disco ocupa a largura toda e o menu e a vida ficam logo acima (o disco some enquanto um painel de golpes/bolsa/Pokémon está aberto); deitado, o disco fica menor no canto.
- Arquivos novos: `js/disco-duelo.js`, `css/disco-duelo.css`. Alterado: `index.html` (1 `<link>` e 1 `<script>`). Prévias: `previas/v12-*.png`.

### Escolha pelo Disco de Duelo e partida que entrava duas vezes (2026-12-14, sem migração)

- O disco tem um espaço por Pokémon do time (5), sem o 6º vazio.
- As cartinhas saíram da tela: para mandar ao campo, trocar (menu **Pokémon**) ou usar um item da Bolsa, toque no Pokémon no disco. Os espaços que podem ser escolhidos ficam dourados e pulsando; o painel "Pokémon" virou só o título com **Voltar**. Usa as mesmas funções das cartas (`chooseCard`/`useItem`).
- Bug corrigido: dois toques seguidos (ou trocar de aba durante a abertura de um ginásio) podiam iniciar duas partidas ao mesmo tempo, e a batalha "entrava duas vezes". `newMatch` agora tem um número por partida e a de trás para; `Gym.enter` confere de novo depois de esperar.
- Arquivos: `js/disco-duelo.js`, `css/disco-duelo.css`, `js/batalha.js`, `js/ginasios.js`, `js/navegacao.js` (e `index.html` da v12). Prévias: `previas/v12-1-*.png`.

## Menu da Batalha de cartas (2026-12-14, sem migração)

- "Batalha de cartas" no menu principal agora abre `#arena`, uma tela com todos os modos em vez de começar uma partida na hora: **Partida livre** (em destaque), **Ginásios** (x/8 insígnias), **Liga Pokémon** (bloqueada até as 8 insígnias, mostra os títulos), **Contra amigos** (pontos do seu time) e **Torre de Batalha** (recorde de andar). Embaixo, atalhos para o Ranking de batalha e o seu time.
- "Sair" de uma partida livre volta para esse menu (quem veio do mapa continua voltando ao mapa). A partida em andamento fica guardada e o cartão mostra "PARTIDA EM ANDAMENTO". As abas da batalha ganharam "☰ MODOS" para voltar ao menu de dentro dos Ginásios, Amigos, Torre ou das opções da partida. O Ovo também manda para o menu.
- Os links antigos continuam iguais: `#batalha` (partida livre direto, usado pela Arena do mapa), `#ginasios`, `#amigos`, `#torre`.
- Toque duplo num cartão abre o modo só uma vez (trava de 600 ms), somado à proteção da v12.1 contra partida dupla.
- Arquivos novos: `js/arena.js`, `css/arena.css`. Alterados: `index.html`, `js/ginasios.js`, `js/navegacao.js`, `js/pokedex.js`, `js/hub.js`, `js/torre.js`, `js/amigos.js`. Entrega: `entregas/v13-menu-batalha.zip`. Prévias: `previas/v13-menu-batalha-*.png`.

### Bloqueios da Liga e da Torre (2026-12-14, sem migração)

- Liga Pokémon: bloqueada até as 8 insígnias. No menu da Batalha o cartão não abre, treme e mostra quantas insígnias faltam. No mapa dos Ginásios ela já era bloqueada, e o servidor (`pokehub_league_start`) também exige as 8.
- Torre de Batalha: bloqueada até vencer a Liga pelo menos uma vez (`League.titles >= 1`, contado no Hall da Fama). O cartão do menu mostra "VENCA A LIGA 1 VEZ". Quem entra por `#torre`, pelo menu principal ou pelo NPC do mapa vê a tela da Torre com o aviso e o botão "Ir para a Liga" em vez de "Começar". O servidor também trava (migração `0024_torre_exige_liga.sql`, rode no SQL Editor depois do 0023): `pokehub_tower_start` recusa com o erro `sem liga` quem não tem título no Hall da Fama, e subidas já abertas sem título são encerradas (o recorde fica).
- Arquivos: `js/arena.js`, `css/arena.css`, `js/torre.js`, `js/liga.js`, `supabase/migrations/0024_torre_exige_liga.sql`. Entrega: `entregas/v13-menu-batalha.zip` (atualizado). Prévias: `previas/v13-1-*.png`.

### Menu principal estilo tela de título (v14, 2026-12-14, sem migração)

- O menu principal (`#menu`) virou uma tela de título de jogo: foto do treinador no topo à esquerda, atalhos em ícone à direita (PC, Ovo, Bolsa, Mercado, **Pokédex**, PokéLuxo, Missões, Trocas, Ranking), a fila de minigames (Batalha, Safari fujão, Captura, Quem é?) acima do título **POKE HUB** e o botão grande **JOGAR**, que leva ao mapa (`#mapa`).
- JOGAR já vem selecionado: Enter começa direto. Setas/WASD continuam navegando pela posição na tela.
- A Pokédex saiu da lista de jogos e virou ícone ao lado do Mercado. A Torre continua no menu da Batalha (`#arena`), que não mudou.
- Fundo animado leve: raios girando devagar, brilho dourado pulsando, formas geométricas subindo e faíscas piscando (spans criados em `js/hub.js`, dentro de `.hb-fx`). Com "reduzir movimento" ligado tudo fica parado.
- Mais compacto no PC (tudo centralizado em ~760 px) e cabe numa tela de celular de 360 px sem rolagem.
- Arquivos alterados: `index.html`, `css/menu.css`, `css/extras.css`, `js/hub.js`. Entrega: `entregas/v14-menu-titulo.zip`. Prévias: `previas/v14-menu-titulo-*.png`.

### Limpeza, logo novo e versão (v25, 2026-12-14, sem migração)

- Logo novo na tela de título (`assets/marca/logo.webp`), paisagem da Vila Aurora no pé do menu (`vila-panorama.jpg`), ícone da Poké Bola amarela como favicon (`public/favicon.ico`, `favicon-32.png`), ícone de app (`icone-180/192/512.png` + `manifest.webmanifest`) e na Pokédex, imagem de compartilhamento (`compartilhar.jpg`).
- Versão do jogo no canto do menu e no topo da Pokédex, lida de `js/versao.js`. A cada atualização: some 1 em `VERSAO.n`, em `package.json` e escreva o que mudou em `CHANGELOG.md`.
- Removidos por não serem usados: `assets/kenney/`, `assets/cenarios/campo-lago.jpg` e `arena-lago.jpg`, `assets/pixellab/chao-pedra-grama.png`, `chao-floresta-grama.png` e `tronco.png`; o desenho do mapa visto de cima em `js/mundo.js` (de 53 KB para 2,6 KB: ficou só relógio, dia/noite e chuva) e em `js/pixellab.js`; regras `.sfball` no CSS.
- Voltaram ao repositório: `supabase/migrations/0019_mapa_lateral_jardim.sql`, `.gitignore` e `.env.example`.

## Login diário, Passe de Batalha e Promoções (2026-12-17, v26, migração 0025)

No menu, cinco ícones flutuam do lado esquerdo (só no menu): **Diário**, **Passe**, **Promo**, **Missões** e **Ranking**. Missões e Ranking saíram da fila de ícones do topo. Diário e Promoções abrem uma janela por cima do menu (`#diario`, `#promocoes`); Passe, Missões e Ranking abrem a página completa (`#passe`, `#missoes`, `#ranking`).

- **Login diário**: 1 prêmio por dia (dia de Brasília), 30 dias, cada um melhor que o anterior. Dias 7, 14, 21 e 28 são especiais; o dia 30 dá 3.000 PokéMoedas e um inicial **brilhante** surpresa no PC. Perder um dia não zera. Depois do dia 30 o calendário recomeça. A janela abre sozinha uma vez por dia quando há prêmio. Tabela `pokehub_login`, RPCs `pokehub_login_state` e `pokehub_login_claim`.
- **Passe de Batalha**: uma temporada por mês (dezembro de 2026 = temporada 1), 30 níveis de 500 XP. XP: login +150, missão diária +100, semanal +250, bônus do dia +150, bônus da semana +400, captura +10 (até 200 por dia), Turbo nas Promoções. Trilha **grátis** com moedas, bolas, doces e itens, e no nível 30 um Pikachu novo com roupa (Pikachu cosplay, muda a cada mês). Trilha **Premium** com prêmios melhores, 2 iniciais brilhantes (níveis 10 e 20) e no nível 30 um Pikachu de boné raro (Boné Mundial na temporada 1). Prêmio que não cabe na Bolsa vira PokéMoedas. Tabela `pokehub_pass`, RPCs `pokehub_pass_state` e `pokehub_pass_claim` (nível 0 = resgatar tudo). Prêmios em `pokehub_pass_rewards()`, roupas em `pokehub_pass_skin()`, preço em `pokehub_pass_price()` (R$ 9,90).
- **Promoções**: 3 ofertas por dia em PokéMoedas com desconto, 1 compra de cada por dia (o Turbo do Passe aparece todo sábado), e um atalho para o Passe Premium. Se não couber na Bolsa, a compra é recusada sem cobrar. RPCs `pokehub_promos` e `pokehub_promo_buy`.

## Loja de Luxo, cosméticos e nome personalizado (v27 e v28, migrações 0026 e 0027)

- A antiga PokéLuxo virou a **Loja de Luxo** (`#loja`): ícone de coroa **Luxo** no topo da coluna da esquerda do menu (com o seu saldo de Diamantes) e faixa grande no topo do Market.
- Tudo na Loja de Luxo é comprado com **Diamantes**. Não existe mais pagamento com dinheiro de verdade: o Pix, o Mercado Pago e as funções `api/` foram removidos na v28.
- **Como ganhar Diamantes:** trocando PokéMoedas (800 PokéMoedas = 1 Diamante, pacotes de 1, 5, 10 e 25) no Market ou na aba DIAMANTES da Loja, e no login diário (dia 7: 1, dia 14: 2, dia 21: 3, dia 30: 5). Diamantes não voltam a ser PokéMoedas. Saldo em `pokehub_wallet.diamonds`.
- Abas: **SKINS** (37 skins: Pikachu de boné 40, Boné Mundial 60, Pikachu cosplay 30, Vivillon 35 ou 50 nas raras, Sawsbuck 35, Floette 30, Furfrou 30), **VISUAL** (molduras 8 a 15, cor do nome 7 a 13, faixas 5 a 7, cartões 8), **NOME** (troca de apelido, 5), **DIAMANTES** (troca de moedas) e **PASSE** (Premium da temporada, 10). Valores em Diamantes.
- Comprar uma skin libera a skin na conta e já entrega um Pokémon novo (nível 20) vestindo ela. No **Guarda-roupa** o jogador passa a skin para outro Pokémon da mesma espécie ou tira (uma skin veste um Pokémon por vez; brilhantes não vestem).
- Cosméticos aparecem no avatar do menu, no painel de perfil e no ranking. Ficam em `pokehub_cosmetics`; o que está em uso fica em `pokehub_profiles` (`frame`, `name_color`, `ribbon`, `card`).
- Nome personalizado: trocar o apelido gasta 1 troca (`pokehub_profiles.rename_credits`, todo mundo começa com 1). Avatar continua de graça.
- Passe Premium: +25% de XP no passe, +200 PokéMoedas em todo login diário, moldura, cor de nome e faixa exclusivas e 1 troca de nome.
- **Mudar preços ou tirar itens:** no Supabase, **Table Editor > pokehub_shop_item**, edite `price` (em Diamantes) ou desmarque `active`. A taxa de troca está em `pokehub_diamond_rate()` (800).
- RPCs: `pokehub_shop_state`, `pokehub_shop_buy`, `pokehub_diamond_buy`, `pokehub_cosmetic_equip`, `pokehub_skin_apply`. Para dar Diamantes à mão: `update pokehub_wallet set diamonds = diamonds + 10 where profile_id = '<id>';`.
- Arte: skins pelos sprites da PokeAPI (`raw.githubusercontent.com/PokeAPI/sprites`); faixas e cartões copiados do [pokesprite](https://github.com/msikma/pokesprite) (licença MIT) para `public/assets/cosmeticos/`.

## Pedras, MTs/MOs, Mega e Dynamax (v31, 2026-12-18, migração 0028)

- **Evolução:** cada linha de `pokehub_evolutions` ganhou `method` (`level`, `stone` ou `trade`) e `item` (a pedra). Pelo nível é de graça; pela pedra gasta 1 pedra; por troca acontece sozinha quando o Pokémon muda de dono numa troca aceita (gatilho `pokehub_catch_traded`) ou com o Cabo de Ligação. Doces não evoluem mais. RPC `pokehub_evolve(p_profile, p_secret, p_catch, p_to, p_item)`.
- **Aviso de evolução:** `pokehub_evo_ready` devolve quem chegou ao nível da evolução e ainda não foi avisado (coluna `evo_seen`). O site pergunta ao abrir o menu, o mapa, o PC ou a Batalha, e a cada 90 s.
- **Loja:** `pokehub_item_catalog` (preços e, nas MTs/MOs, o golpe e as espécies que aprendem, tirados dos golpes dos jogos que estão no pacote da Pokédex) e `pokehub_inventory` (quanto cada treinador tem). RPCs `pokehub_items_state` e `pokehub_item_buy`. Para mudar um preço: **Table Editor > pokehub_item_catalog**, coluna `price`.
- **Golpes:** `pokehub_catches.moves` guarda 4 posições (vazio = golpe padrão). RPCs `pokehub_tm_teach`, `pokehub_tm_forget` e `pokehub_team_moves` (golpes do time, usada na Torre e nos duelos). A MT some ao usar; a MO não.
- **Dados de captura:** colunas novas em `pokehub_catches`: `ball`, `origin`, `met_at`, `ot`, `traded_at` e `trade_evo_from`. Para não reescrever funções antigas, a migração renomeia `pokehub_safari_catch`, `pokehub_garden_sim`, `pokehub_egg_hatch`, `pokehub_give` e `pokehub_shop_grant` para `..._base` e cria por cima uma "capa" com o mesmo nome que só marca a origem.
- **Moedas por captura:** o gatilho `pokehub_catch_coins` soma +300 para lendário e +500 para mítico (`pokehub_species.legendary` / `mythical`).
- **Mega e Dynamax:** só no navegador (`js/batalha.js`), sem SQL. Usa as formas Mega, Primitiva e Gigantamax que já estão no pacote da Pokédex (`data/index.json`, sprites de frente e de costas). Um truque por batalha para cada lado.

## Pesca no Lago (v33, 2026-12-19, migração 0029)

- Tela `#pesca` (menu principal ou o pescador no lago do mapa), código em `public/js/pesca.js` e `public/css/pesca.css`.
- Segure para lançar, espere a boia afundar, toque na hora e mantenha o Pokémon na faixa verde até a barra encher.
- O servidor sorteia o Pokémon no lançamento (`pokehub_fish_cast`) e só entrega em `pokehub_fish_end` se a linha ficou pelo menos 3 s na água. Limite de 15 Pokémon por dia. Estado em `pokehub_fish_state`.
- Varas: Vara Velha (todos), Vara Boa (`good-rod`, 1.500) e Super Vara (`super-rod`, 4.000) no catálogo `pokehub_item_catalog` (tipo `rod`, uma de cada, compra pelo `pokehub_item_buy`). Lago = Pokémon do tipo Água sem lendários/míticos, com limite de status base por vara (350, 480, todos) e Dratini/Dragonair nas varas Boa e Super.
- Sem servidor, a pesca funciona só com a Vara Velha e guarda no navegador.

## Parceiro que te segue (v34, 2026-12-19, migração 0030)

- No PC, "Passear" escolhe o parceiro (`pokehub_partner_set`; null guarda). Ele anda atrás do treinador no mapa (`public/js/parceiro.js`, chamado por `mapa.js`).
- A cada 30 passos tenta achar algo (`pokehub_partner_find`): 6 por dia, 1 por minuto, prêmio sorteado no servidor via `pokehub_give`, +3 de amizade. Estado em `pokehub_partner_state`.
- Para desfazer qualquer migração nova, rode o arquivo correspondente em `supabase/desfazer/`.

## Fotógrafo do Bosque (v35, 2026-12-19, migração 0031)

- Tela `#fotos` (botão Fotos do menu ou o fotógrafo perto do Jardim no mapa), código em `public/js/fotos.js` e `public/css/fotos.css`.
- `pokehub_photo_start` sorteia os Pokémon do passeio (3 voadores, 2 aquáticos e 4 outros, sem lendários e com status base até 520; Mew raro). `pokehub_photo_end` recebe até 12 fotos, só aceita espécies do passeio, limita cada nota a 1.000, exige pelo menos 20 s de passeio e paga 1 moeda a cada 150 pontos (60 por passeio, 200 por dia). O álbum (`pokehub_photo_album`) guarda a melhor nota de cada espécie; `pokehub_photo_state` devolve o álbum e as moedas do dia.
- Sem servidor, o passeio funciona e o álbum fica no navegador.

## Equipe Eclipse (v36, 2026-12-19, migração 0032)

- Trio de vilões desenhado no mapa por `public/js/viloes.js` (Vil.draw, chamado por `mapa.js`); falar com eles abre a batalha no modo `B.vil` de `batalha.js` (rota `#viloes`).
- `pokehub_villain_state` diz se o trio está no mapa e em qual ponto (spot 0 a 5); `pokehub_villain_start` marca o início; `pokehub_villain_win` exige 25 s de batalha e paga o prêmio do round via `pokehub_give`. Até 3 vitórias por dia; depois de cada uma o trio some por 90 minutos.
- Sem servidor, o trio funciona e paga só as PokéMoedas, guardando o estado no navegador.

## Treinadores online (v37, 2026-12-19, migração 0033)

- `public/js/online.js` chama `pokehub_presence_ping(perfil, chave, lugar)` ao abrir, a cada 60 s com a aba visível e ao mudar de tela; `pokehub_presence_bye` ao fechar a aba.
- `pokehub_online()` (público) lista quem mandou sinal nos últimos 3 minutos, com apelido, avatar, título, lugar e se tem time de batalha (para o botão Desafiar).
- A janela abre pelo botão Online do menu ou pelo endereço `#online`.

## Concurso Pokémon (v40, 2026-12-19, migração 0035)

- Tela `#concurso` (organizadora no mapa), código em `public/js/concurso.js` e `public/css/concurso.css`.
- `pokehub_contest_start(perfil, chave, categoria, nível)` confere o limite de 6 por dia e se o nível está aberto; `pokehub_contest_end(perfil, chave, colocação)` exige 35 s de show, paga `[100,60,35,15][lugar] × [1;1,5;2;3][nível]` moedas via `pokehub_give` e soma uma fita em `pokehub_contest_ribbons` no 1º lugar. `pokehub_contest_state` devolve o dia e as fitas.
- Sem servidor, o concurso funciona e as fitas ficam no navegador.

## Reide da semana (v41, 2026-12-19, migração 0036)

- Tela `#reide` (guarda do reide na Rota 1), código em `public/js/reide.js` e `public/css/reide.css`.
- `pokehub_raid` guarda o chefe de cada semana (segunda 00:00 de Brasília; espécie numa lista de lendários que dá a volta; 50.000 de vida, menos se o chefe nascer no meio da semana). `pokehub_raid_hit` guarda o dano de cada treinador na semana.
- `pokehub_raid_state` devolve o chefe, o seu dano, os 5 que mais ajudaram e os prêmios pendentes; `pokehub_raid_start` confere 3 ataques por dia; `pokehub_raid_hit(perfil, chave, dano)` exige 20 s de ataque, limita o dano a 3.000 e à vida que sobra, paga dano/50 moedas (até 60, +100 no golpe final); `pokehub_raid_claim(perfil, chave, semana)` paga o prêmio da semana depois que o chefe cai.
- Sem servidor, o reide funciona com um chefe só do jogador, guardado no navegador.

## Escavação e fósseis (v43, 2026-12-19, migração 0037)

- Tela `#escavacao` (cientista dos fósseis no mapa), código em `public/js/escavacao.js` e `public/css/escavacao.css`.
- `pokehub_dig_start` confere 3 escavações por dia, sorteia 3 ou 4 achados sem sobreposição numa parede de 12 x 8 (no máximo 1 fóssil) e devolve as posições. `pokehub_dig_end(perfil, chave, achados[])` exige 20 s e paga cada achado uma vez: fóssil em `pokehub_fossil`, pedra em `pokehub_inventory` (com 99 vira 250 moedas) e tesouros em PokéMoedas.
- `pokehub_fossil_revive(perfil, chave, fóssil)` gasta 1 fóssil e cria o Pokémon no PC no nível 20, com origem `fossil`. `pokehub_dig_state` devolve o dia e os fósseis.
- Sem servidor, a escavação funciona e os tesouros viram PokéMoedas; fósseis e pedras só ficam guardados com a conta conectada.

## Creche Pokémon (v44, 2026-12-19, migração 0038)

- Tela `#creche` (vovô da creche logo depois do PC no mapa), código em `public/js/creche.js` e `public/css/creche.css`.
- Tabela `pokehub_daycare` (pais `a` e `b`, `since`, ovos do dia). `pokehub_daycare_set(perfil, chave, a, b)` deixa ou tira os pais (lendários e míticos não entram) e recomeça o tempo; `pokehub_daycare_state` devolve o par, como eles se dão (`otimo` 2 h, `bom` 3 h, `pouco` 6 h) e quando sai o ovo.
- `pokehub_daycare_collect` confere o tempo e o limite de 3 por dia, cria o filhote no PC (primeira forma via `pokehub_base_species`, nível 1, amizade 120, origem `creche`) e dá +1 nível aos pais. Um pai que sai do PC (troca ou soltura) sai da creche sozinho.

## Evento do mês (v46, 2026-12-19, migração 0039)

- Tela `#evento` (contadora de histórias entre o Laboratório e a Escola no mapa), código em `public/js/evento.js` e `public/css/evento.css`.
- `pokehub_event_def(mês)` guarda os 12 temas (título, história, Pokémon estrela, tipos). `pokehub_event_state` calcula os pontos do mês a partir de `pokehub_catches` (tipos do mês, sem trocas, presentes, loja ou evento; brilhante = 3) e guarda o maior valor em `pokehub_event.best`.
- `pokehub_event_claim(perfil, chave, degrau)` paga cada degrau uma vez por mês: 10 = 300 moedas, 25 = 3 Ultra Balls, 45 = 1 Diamante, 70 = Pokémon estrela nível 30 (origem `evento`).


## Achei um erro (v51, 2026-12-20, migração 0040)

- Aba **Achei um erro** na janela Ajustes (`#erro`). O relato chama `pokehub_bug_report(p_profile, p_secret, p_kind, p_body, p_ctx)`, que valida o perfil, aceita 10 a 600 letras e até 5 relatos por perfil por dia (Brasília).
- Os relatos ficam em `pokehub_bug_reports` (só o servidor lê; `status` novo/visto/corrigido/ignorado). `ctx` guarda tela, versão, tamanho da tela, navegador e os últimos erros de JavaScript.
- Desfazer: `supabase/desfazer/0040_achei_erro_desfazer.sql`.

## Recuperar a conta (v55, 2026-12-20, migração 0041)

- Editar perfil > **Gerar código**: `pokehub_recovery_new` devolve um código de 16 caracteres (mostrado uma vez); o banco guarda só o bcrypt em `pokehub_profiles.recovery_hash`.
- Entrar > **Esqueci a chave**: `pokehub_recover(apelido, código, chave nova)` troca a chave, apaga o código, troca o segredo do perfil e as sessões (todos os navegadores saem) e devolve um segredo novo. Erros usam o mesmo bloqueio do login.
- **Baixar uma cópia do meu perfil**: `pokehub_profile_export` (resumo sem segredos, em JSON).
- Desfazer: `supabase/desfazer/0041_recuperar_conta_desfazer.sql`.

## Gadgets de estoque (v92, 2026-12-23, migração 0062)

- Aba **Gadgets** do Market (`#gadgets`, `js/estoque.js`): Cinto de Bolas, Mochila de Batalha e Pote de Doces. Níveis em `pokehub_storage`; base, passo e preços em `pokehub_storage_info`.
- Compra por `pokehub_storage_buy(p_profile, p_secret, p_kind, p_level)`: `p_level` é o nível que o jogador vê, para dois toques não comprarem dois níveis.
- Código novo que guarde bolas, itens ou doces deve usar `pokehub_storage_cap(perfil, 'balls' | 'items' | 'candy')` no banco e `Stock.cap(...)` no site.
- Desfazer: `supabase/desfazer/0062_gadgets_desfazer.sql`.

## Megabola (v96, 2026-12-23, migração 0064)

- Bola comprada com Diamantes por `pokehub_mega_buy(p_profile, p_secret, p_qty)`; fica em `pokehub_balls.mega` (0 a 10), fora do total do Cinto de Bolas e da recarga grátis.
- Preço em `pokehub_mega_price` (e `MEGA_PRICE` em `market.js`); chance em `pokehub_mega_chance` (e `MEGA_P` em `captura.js`).
- Desfazer: `supabase/desfazer/0064_megabola_desfazer.sql`.
