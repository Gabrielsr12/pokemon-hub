// ---------- v57 (2026-12-20): Caixa de avisos (sininho no topo do menu, #avisos) e Novidades da versão (#novidades).
// Os avisos não precisam de banco novo: o sininho junta o que o jogo já sabe (selos do Diário, Passe, Missões,
// Trocas e Ovo, mais o estado do Reide e do Evento do mês). As novidades ficam na lista NEWS abaixo; a janela abre
// sozinha uma vez por versão para quem já jogava, e o que foi visto fica salvo no aparelho.
const NEWS = [
  { v: '107', data: '2026-12-26', nome: 'Vitória guardada', linhas: [
    'Ginásios, Equipe Eclipse e Modo História: se a internet cair no fim da luta, a vitória não se perde. O jogo tenta de novo sozinho e, se precisar, mostra o botão Tentar registrar de novo.',
    'Quando só a resposta do servidor se perde, o jogo confere e mostra o prêmio que já entrou, com o saldo certo.',
  ] },
  { v: '106', data: '2026-12-26', nome: 'Tudo cabe na tela', linhas: [
    'Batalha: o nome e o nível aparecem inteiros no celular, e o selo de IV foi para a linha da habilidade.',
    'Batalha: Pokémon das gerações novas não flutuam mais acima do chão.',
    'Telas pequenas: Masmorra, Pesca, Liga, Copa, Temporada, Creche, Reide, Carinho e Ranking sem textos cortados.',
    'Cenas com o celular deitado: os personagens ficam no caminho da vila, do tamanho certo.',
    'Quem joga pelo teclado volta para o botão LUTAR no fim de cada turno.',
  ] },
  { v: '105', data: '2026-12-26', nome: 'Achei o meu Pokémon', linhas: [
    'Busca igual em todo o jogo: "flabebe", "mr mime" e "ho oh" acham no PC, na Creche, no Concurso, no Reide, nas trocas e ao montar o time.',
    'Carinho e Masmorra ganharam a busca: agora dá para escolher qualquer Pokémon do seu PC.',
    'Trocas: aparece o PC inteiro do amigo, também com busca.',
    '"Duelos de hoje" e o prazo do Reide usam a hora do servidor, mesmo com o relógio do celular errado.',
  ] },
  { v: '104', data: '2026-12-26', nome: 'A luta certa, o prêmio certo', linhas: [
    'Liga: se a internet cair depois da vitória, a tentativa continua aberta e dá para tentar registrar de novo.',
    'Reide: o prêmio só aparece quando o servidor confirma, e dá para tentar de novo se a conexão cair.',
    'Ginásios, Equipe Eclipse e Modo História: a batalha só começa com o servidor avisado. Nenhuma vitória é jogada à toa.',
    'Partida livre: sempre abre uma partida nova depois de um duelo, da Torre ou da Liga.',
    'PC: Doce Raro e evolução conferem no servidor antes de dizer que não deu certo.',
    'Masmorra, Laço Amigo, Escavação e Concurso de Insetos perguntam antes de você sair no meio e gastar a vez do dia.',
    'Tela aberta depois da meia-noite: o "Volte amanhã" sai sozinho.',
  ] },
  { v: '103', data: '2026-12-26', nome: 'Sem medo da internet', linhas: [
    'Torre: se a internet cair na hora de registrar a vitória, a subida fica guardada e dá para tentar registrar de novo.',
    'Batalhas: se a luta não carregar, aparece o botão Tentar de novo. Ela não fica mais presa em "Embaralhando as cartas".',
    'Minijogos: sem internet no fim da partida, o jogo pergunta se você quer tentar de novo antes de perder o prêmio, e o saldo mostrado é sempre o certo.',
    'O botão voltar do celular não fica mais preso na Vila depois de uma luta.',
  ] },
  { v: '102', data: '2026-12-24', nome: 'Presente não se troca', linhas: [
    'O Pokémon que nasce do ovo misterioso da versão beta é só seu: ele não pode mais ser trocado.',
    'Nas trocas, um cadeado mostra quem não pode ser trocado. Todos os outros Pokémon continuam livres.',
    'Na história, a luta contra Vera e Dante agora diz que os dois "mandaram" o Pokémon.',
  ] },
  { v: '101', data: '2026-12-23', nome: 'Revanche justa', linhas: [
    'No capítulo 2 da história, as lutas contra o Dr. Vulto e a revanche do Ravi ficaram mais justas: as suas cartas chegam no mesmo nível das deles.',
    'Contra o Dr. Vulto, 1 das 5 cartas tem vantagem de tipo. Contra o Ravi, são 2. A ★ mostra quais são.',
    'Se os 5 Pokémon do seu time saírem do PC, Meu Time avisa e mostra quem está defendendo no lugar.',
  ] },
  { v: '100', data: '2026-12-23', nome: 'Todo acerto vale', linhas: [
    'No Quem é esse Pokémon?, todo acerto paga 1 PokéMoeda, mesmo quando você recomeça a sequência, e isso não tem limite por dia.',
    'Quando você passa do seu recorde, cada acerto paga 5, até 300 dessas por dia. Depois disso, volta a pagar 1.',
    'A tela mostra quanto vale o próximo acerto.',
  ] },
  { v: '99', data: '2026-12-23', nome: 'Duelos de hoje', linhas: [
    'Em Batalha contra amigos, cada treinador mostra quantos pontos você ganha ou perde contra ele e quem ainda vale pontos hoje.',
    'Mudou a regra do time incompleto: quem solta ou troca um Pokémon do time continua podendo ser desafiado. O Pokémon de nível mais alto do PC defende a vaga vazia.',
    'Para desafiar, continua sendo preciso ter os 5 do time. Meu Time mostra quem está defendendo no lugar.',
  ] },
  { v: '98', data: '2026-12-23', nome: 'O ovo misterioso', linhas: [
    'Evento da versão beta: um ovo misterioso apareceu na fila de todos os treinadores. Ninguém sabe o que dorme lá dentro.',
    'Agora existe uma fila de ovos, com 9 lugares. Além do ovo do dia, a primeira vitória do dia contra um amigo dá mais um.',
    'O Market vende incubadoras para chocar vários ovos ao mesmo tempo. Cada uma dura 3 ovos e depois some.',
  ] },
  { v: '97', data: '2026-12-23', nome: 'Avisos mais claros', linhas: [
    'Se a internet cair no meio de uma compra, o jogo agora confere o saldo e a bolsa e avisa, para você não pagar duas vezes.',
    'Meu Time mostra a vaga vazia e avisa quando o time fica incompleto, e a troca avisa antes de você dar um Pokémon do seu time.',
    'Esquecer um golpe ensinado por MT agora pede um segundo toque. Na captura, as Megabolas aparecem junto das outras bolas.',
  ] },
  { v: '96', data: '2026-12-23', nome: 'Megabola', linhas: [
    'Uma bola nova no Market: a Megabola, amarela, azul e branca, com 80% de chance de captura com qualquer Pokémon, até lendários.',
    'Ela custa 3 Diamantes, cabem até 10 na bolsa e não ocupa o lugar das outras bolas.',
    'Na tela de captura, toque em MEGA para usar. Ela nunca é gasta sozinha.',
  ] },
  { v: '95', data: '2026-12-23', nome: 'Entrar antes de jogar', linhas: [
    'O jogo agora abre numa página de entrada quando não há conta neste navegador: é só entrar ou criar a sua para começar.',
    'Quem já está com a conta aberta continua indo direto para o menu.',
  ] },
  { v: '93', data: '2026-12-23', nome: 'Avisos de manutenção', linhas: [
    'Quando o jogo parar para arrumar alguma coisa, aparece uma página com o motivo e a previsão de volta.',
    'Ela sai sozinha quando o jogo voltar. Seus Pokémon e suas moedas ficam guardados.',
  ] },
  { v: '92', data: '2026-12-23', nome: 'Gadgets', linhas: [
    'O Market ganhou a aba Gadgets: três aparelhos que aumentam para sempre o que cabe na sua bolsa. Cada nível custa mais que o anterior.',
    'Cinto de Bolas: de 30 até 130 bolas. Mochila de Batalha: de 10 até 50 de cada item. Pote de Doces: de 50 até 200 doces.',
    'Em cada luta continua valendo o máximo de 10 de cada item, então os duelos entre amigos seguem equilibrados.',
  ] },
  { v: '91', data: '2026-12-22', nome: 'Vila Aurora nova', linhas: [
    'O menu principal tem uma pintura nova da Vila Aurora, com o rio, a ponte e a casa na árvore, na tela toda.',
    'As cenas da história que acontecem na vila usam a mesma pintura, também durante o eclipse do capítulo 3.',
  ] },
  { v: '90', data: '2026-12-22', nome: 'Vulcão e ruína', linhas: [
    'Dois cenários novos de batalha: um vulcão desativado, com um lago na cratera, e uma ruína tomada pelas plantas.',
    'A Torre de Batalha agora acontece dentro da ruína. Os chefes, a cada 10 andares, continuam no estádio da Liga.',
    'O vulcão aparece em parte dos duelos entre amigos e das partidas livres. O replay mostra o mesmo lugar da luta.',
  ] },
  { v: '89', data: '2026-12-22', nome: 'Tudo no lugar', linhas: [
    'Ranking arrumado: fotos redondas, faixas do tamanho certo e todas as linhas na mesma altura, no computador e no celular.',
    'O símbolo de cada tipo fica no centro da etiqueta, na Pokédex, no Guia, no PC e em todas as telas.',
    'Nenhum Pokémon aparece mais esticado, e as Poké Bolas voltaram ao tamanho certo na Bag, na Captura e na Pokédex.',
    'Nas batalhas, os Pokémon agora pisam no chão do cenário.',
  ] },
  { v: '88', data: '2026-12-22', nome: 'Continuar o duelo', linhas: [
    'A página fechou ou a internet caiu no meio de um duelo? Agora dá para continuar de onde parou: mesmos Pokémon, mesma vida, mesmo turno.',
    'O botão CONTINUAR DUELO aparece no menu e em Batalha contra amigos. Você tem 3 horas e pode voltar até 3 vezes. Depois disso, conta como derrota.',
    'Duelo abandonado agora conta no dia em que começou e não gasta mais o duelo valendo pontos de outro dia.',
    'Se a internet cair bem no fim da luta, o resultado fica guardado e é enviado sozinho.',
  ] },
  { v: '87', data: '2026-12-22', nome: 'Time de defesa', linhas: [
    'Agora você pode ter dois times: um para atacar, que você joga, e outro para defender quando um amigo desafia você.',
    'Em Meu Time, toque em DEFESA. O jogo mostra como ela se sai contra o ataque de cada amigo e monta a melhor defesa com os Pokémon do seu PC.',
    'Dá para testar: o seu ataque luta contra a sua própria defesa, sem valer pontos.',
    'Se você não montar uma defesa, nada muda: o time de ataque continua defendendo.',
  ] },
  { v: '86', data: '2026-12-22', nome: 'Histórico de duelos e replay', linhas: [
    'Nova tela Duelos, em Social no menu: o placar entre você e cada amigo, as sequências e todos os duelos que vocês já fizeram.',
    'Os duelos entre amigos agora ficam gravados. Assista ao replay com pausa, velocidade e salto direto para cada nocaute.',
    'Quando um amigo ataca o seu time, o sininho avisa. Dá para ver a luta inteira e pedir revanche.',
    'O replay tem um link para mandar aos amigos. Só as lutas feitas a partir de agora têm gravação.',
  ] },
  { v: '85', data: '2026-12-22', nome: 'Ginásios e mapa novos', linhas: [
    'Em toda luta de ginásio, 2 das suas 5 cartas agora chegam com vantagem, marcadas com uma ★ no disco: golpes fortes contra o tipo do líder e IVs maiores que os de qualquer Pokémon dele.',
    'O mapa das insígnias foi redesenhado: cada ginásio tem a sua região, do pântano ao vulcão, e ela se acende quando você chega lá.',
    'Cada líder tem um Pokémon principal, que entra por último. A ficha dele mostra contra quais tipos ele é fraco.',
    'Vença com 4 ou 5 Pokémon de pé para ganhar 3 estrelas. A primeira revanche vencida do dia em cada ginásio agora paga de 25 a 60 PokéMoedas.',
  ] },
  { v: '84', data: '2026-12-22', nome: 'Copa dos Amigos', linhas: [
    'Nova Copa dos Amigos, em Social no menu: um torneio de mata-mata por semana com o seu time de batalha.',
    'Inscreva-se de segunda a quinta. As quartas são na sexta, a semifinal no sábado e a final no domingo.',
    'Cada um ataca o time do outro uma vez, e passa quem terminar melhor. Se faltar gente, os moradores da vila completam a chave.',
    'O campeão ganha 800 PokéMoedas e 2 Diamantes e entra na galeria. Quem luta pelo menos uma vez sempre leva prêmio.',
  ] },
  { v: '83.1', data: '2026-12-22', nome: 'Correções do Jumento', linhas: [
    'Masmorra: com a vida ou a barriga cheia, a fruta e a maçã não são mais gastas à toa.',
    'Itens para segurar: a lista agora mostra o mesmo número que usa para ordenar, do melhor para o pior.',
    'No celular, o botão de som não cobre mais as respostas do quiz, os cartões do Market nem o "i" do Reide, e os minijogos usam a tela até o fim.',
    'Títulos com acento, frases corrigidas e nenhuma letra pequena demais.',
  ] },
  { v: '83', data: '2026-12-22', nome: 'Itens para segurar', linhas: [
    'Cada Pokémon do seu time agora pode segurar um item na batalha: Sobras, Faixa de Foco, Orbe da Vida e mais 34, comprados com PokéMoedas.',
    'Não precisa pesquisar: em Meu Time ou no PC, toque no item do Pokémon e veja qual é o melhor para ele.',
    'Vale contra os amigos (atacando e defendendo), no treino, na Torre e no capítulo 3 da história. O item nunca gasta. O Raio X mostra os itens do rival.',
  ] },
  { v: '82', data: '2026-12-22', nome: 'Raio X do duelo', linhas: [
    'Em Batalha contra amigos, toque em Raio X antes de desafiar: você vê se é favorito, quem usar contra cada Pokémon do rival e os 25 confrontos.',
    'Se o seu PC tiver um time melhor contra aquele amigo, o Raio X mostra os 5 e leva para o registro com um toque.',
    'Novo Treinar: a mesma luta contra o time do amigo, sem valer pontos nem PokéMoedas.',
  ] },
  { v: '81', data: '2026-12-22', nome: 'Habilidades nas batalhas', linhas: [
    'As habilidades agora funcionam em todas as batalhas, dos dois lados: Intimidate baixa o Ataque ao entrar, Levitate escapa de Terra, Multiscale corta o dano pela metade e muito mais.',
    'Você não precisa configurar nada: cada Pokémon já luta com a melhor habilidade da espécie dele. Ela aparece no PC, no Meu Time, na Pokédex e no Guia do Time.',
    'Chegaram o sol, a chuva, a areia, a neve e os campos (Elétrico, Gramado, Psíquico e de Névoa), criados por habilidades como Drought e Drizzle.',
    'O Guia do Time foi recalculado com as habilidades. Vale abrir Meu time ideal de novo.',
  ] },
  { v: '80', data: '2026-12-22', nome: 'Guia do Time', linhas: [
    'Novo Guia do Time, no grupo Pokémon do menu: digite um Pokémon e veja a melhor versão dele, com status no máximo, os 4 melhores golpes e o passo a passo.',
    'Em Meu time ideal, o guia compara tudo o que está no seu PC e escolhe os 5 que mais se completam. Um toque leva o time para o registro.',
    'Mais fortes mostra a classificação dos 1.025 Pokémon pelas regras de batalha do POKE HUB.',
  ] },
  { v: '79', data: '2026-12-22', nome: 'Temporada do mês', linhas: [
    'As batalhas entre amigos agora têm uma temporada por mês, com classificação própria. Dezembro já conta desde o dia 1.',
    'Cada duelo que vale para o ranking dá pontos: vencer 10 (15 contra quem é mais forte), defender 5 e até perder dá 3. Eles nunca diminuem.',
    'São 5 faixas com prêmio, do Bronze ao Mestre, e um prêmio extra para os 3 primeiros quando o mês vira.',
  ] },
  { v: '78', data: '2026-12-21', nome: 'História: capítulo 3', linhas: [
    'Saiu o capítulo 3 do Modo História, A Imperatriz do Eclipse, o final da saga da Equipe Eclipse.',
    'Nas lutas do capítulo 3 você usa o Meu Time, o mesmo das batalhas entre amigos. Prepare bem os cinco!',
    'Termine o capítulo 2 para liberar o 3. São 4 partes, com prêmios de até 1.000 PokéMoedas e 3 Diamantes.',
  ] },
  { v: '77', data: '2026-12-21', nome: 'Abertura de batalha de rivais', linhas: [
    'No Modo História, as batalhas contra o rival Ravi agora começam com um vídeo de abertura.',
    'No PC e no tablet o vídeo enche a tela larga sem esticar; no celular aparece em pé.',
    'Dá para pular ou ligar o som pelos botões no canto.',
  ] },
  { v: '76', data: '2026-12-21', nome: 'Meu Time em destaque', linhas: [
    'Novo botão MEU TIME no menu, logo abaixo de JOGAR: o time da batalha entre amigos, que é o coração do jogo, com pontos e placar.',
    'A tela Meu Time mostra os 5 Pokémon com IVs, golpes e força, o que dá para melhorar agora (evoluir, IVs, MTs) e os últimos duelos.',
    'O perfil mostra o seu time no topo. E os avisos agora abrem a aba certa de Missões, Pedidos e Medalhas.',
  ] },
  { v: '75', data: '2026-12-21', nome: 'IVs no PC e Doce Raro', linhas: [
    'PC com filtros: busca por nome, nota de IV (★★★, ★★, ★), algum IV 31, brilhantes, quem pode evoluir e quem está no time. Ordene pela soma dos IVs ou por um atributo.',
    'Duelo contra amigos: cada Pokémon luta com os IVs que aparecem no PC. Ao montar o time, veja os IVs de cada um e use "Sugerir os 5 mais fortes", que agora conta os IVs.',
    'Doce Raro no Market (200 PokéMoedas): no PC, cada um sobe 1 nível na hora. Use até 10 de uma vez.',
  ] },
  { v: '74', data: '2026-12-21', nome: 'Golpes como nos jogos', linhas: [
    'Batalha com cartas renovada: paralisia, sono, veneno, queimadura, congelamento e confusão, cada um com as regras dos jogos.',
    'Cavar, Voar e Mergulho somem no 1º turno e o adversário erra. Raio Solar e outros carregam antes de atacar; Hiper Raio precisa recarregar.',
    'Golpes que sobem e baixam atributos, acertam várias vezes, sugam PS, dão recuo ou atacam primeiro. Cada botão explica o que o golpe faz.',
  ] },
  { v: '73', data: '2026-12-21', nome: 'IVs nas batalhas', linhas: [
    'O Market agora também compra: na aba Vender, os itens da bolsa viram PokéMoedas (até 500 por dia).',
    'Batalhas com cartas com IVs: cada Pokémon tem 6 IVs, de 0 a 31, que deixam os atributos mais fortes ou mais fracos.',
    'Na batalha, toque no IV do seu Pokémon para ver as barras da mão inteira. Os Pokémon do PC têm IVs fixos, que valem na Torre.',
  ] },
  { v: '71', data: '2026-12-21', nome: 'Carinho e amizade', linhas: [
    'Minijogo novo no painel Aventuras: o Carinho. Escolha um Pokémon do PC para fazer carinho, brincar e dar petiscos.',
    'Cada mimo sobe a amizade, que aparece em 5 corações. As frutas do Pomar viram petiscos.',
    'Com 2 corações ou mais, o Pokémon traz um presente por dia: PokéMoedas e, com 5 corações, uma Ultra Ball.',
    'O vídeo de introdução saiu: o site agora abre mais rápido, direto no carregamento.',
  ] },
  { v: '70', data: '2026-12-21', nome: 'Café da Vila', linhas: [
    'Minijogo novo no painel Aventuras: o Café da Vila. São 90 segundos atrás do balcão servindo os Pokémon clientes.',
    'Cada pedido tem base, extra e cobertura. Monte o copo e sirva antes que a paciência do cliente acabe.',
    'Cada pedido vale PokéMoedas, com bônus para os perfeitos, e 12 pedidos num turno dão 1 doce. São 3 turnos por dia.',
  ] },
  { v: '69', data: '2026-12-21', nome: 'Pinball da Vila', linhas: [
    'Minijogo novo no painel Aventuras: o Pinball da Vila, com 3 bolas por partida.',
    'Bata nos pára-choques para acender o Ninho. Quando um Pokémon aparecer lá, acerte o Ninho 3 vezes para capturar.',
    'Os Pokémon capturados vão para o PC, e os pontos viram PokéMoedas. São 3 partidas por dia.',
  ] },
  { v: '68', data: '2026-12-21', nome: 'Concurso de Insetos', linhas: [
    'Minijogo novo no painel Aventuras: o Concurso de Insetos. São 3 minutos no Bosque com 20 Bolas do Concurso.',
    'Toque no mato que balança e arremesse quando o anel ficar pequeno e verde. No fim, inscreva o inseto mais forte: ele vai para o PC.',
    'A força do inscrito entra no placar da semana. Os 3 primeiros ganham PokéMoedas e Ultra Balls quando a semana vira.',
  ] },
  { v: '67', data: '2026-12-21', nome: 'Pomar de Frutas', linhas: [
    'Minijogo novo no painel Aventuras: o Pomar. Plante frutas em 6 canteiros e volte para colher; o tempo corre mesmo com o site fechado.',
    'Regue 1 vez em cada fase da planta: cada rega dá +1 fruta, e a colheita vai de 2 a 6 frutas.',
    'Na Fruteira, 3 frutas viram 1 doce, dá para vender e a Oran e a Sitrus vão para a bolsa de batalha.',
  ] },
  { v: '66', data: '2026-12-20', nome: 'Masmorra Misteriosa', linhas: [
    'Minijogo novo no painel Aventuras: a Masmorra Misteriosa. Escolha um Pokémon do PC e desça 5 andares que mudam a cada expedição.',
    'Cada passo é um turno: os Pokémon selvagens andam junto com você. Cuide da vida e da barriga com frutas e maçãs.',
    'No fim do 5º andar está o tesouro: PokéMoedas, 2 Ultra Balls e +1 nível para o explorador. São 2 expedições por dia.',
  ] },
  { v: '65', data: '2026-12-20', nome: 'Laço Amigo', linhas: [
    'Minijogo novo no painel Aventuras: o Laço Amigo. Desenhe voltas em volta de um Pokémon selvagem até ele confiar em você.',
    'Cuidado com o "!": a onda de energia do Pokémon corta o laço. Se ele encostar na linha, o laço também quebra.',
    'São 3 trilhas e 3 saídas por dia. O novo amigo vai para o seu PC, e ainda ganha até 160 PokéMoedas.',
  ] },
  { v: '64', data: '2026-12-20', nome: 'Personagens novos', linhas: [
    'Os personagens das histórias foram redesenhados: agora todos têm o mesmo tamanho, com os pés no chão, no mapa e nas cenas.',
    'Seu personagem ganhou costas de verdade ao andar para cima, e os moradores da vila usam a arte nova.',
    'O rival muda com o seu perfil: quem joga com o treinador de boné vermelho enfrenta o de boné azul.',
  ] },
  { v: '63', data: '2026-12-20', nome: 'História: capítulo 2', linhas: [
    'Saiu o capítulo 2 do Modo História: A Torre Antiga. Uma luz roxa pisca no alto da torre abandonada do lago.',
    'Revanche com o Ravi, Vera e Dante de volta e um vilão novo, o Dr. Vulto, com o Amplificador Sombrio.',
    'Termine o capítulo 1 para liberar o 2. São 4 partes, com prêmios de até 700 PokéMoedas e 2 Diamantes.',
  ] },
  { v: '62', data: '2026-12-20', nome: 'Tela inicial nova', linhas: [
    'O menu principal virou a tela de entrada de um RPG: a Vila Aurora ao fundo, com céu estrelado, lua e vaga-lumes.',
    'No topo fica o seu cartão de treinador, com nível do Passe, PokéMoedas e Diamantes.',
    'Tudo o que estava no menu continua lá, agora em 5 grupos no pé da tela: Aventuras, Pokémon, Prêmios, Loja e Social.',
  ] },
  { v: '61', data: '2026-12-20', nome: 'Pedidos e medalhas', linhas: [
    'Todo dia 3 moradores da Vila Aurora pedem uma ajuda: mostrar um Pokémon, um Pokémon treinado ou dar um item.',
    'Fale com eles no mapa ou veja a aba PEDIDOS em Missões. Atender os 3 dá uma Ultra Ball extra.',
    'As conquistas viraram MEDALHAS de bronze, prata e ouro, com data e as suas estatísticas de treinador.'] },
  { v: '60', data: '2026-12-20', nome: 'Jogo offline', linhas: [
    'O POKE HUB agora abre mesmo sem internet, com tudo o que você já visitou.',
    'Dá para instalar como app: veja a seção App em Ajustes (no iPhone, Compartilhar e Adicionar à Tela de Início).',
    'Quando a internet cai aparece um aviso; prêmios e ranking esperam a conexão voltar.'] },
  { v: '59', data: '2026-12-20', nome: 'Modo História', linhas: [
    'Novo Modo História! Capítulo 1, “A Pedra Aurora”: abra pelo botão História nos minijogos.',
    'Conheça o rival Ravi e enfrente a Equipe Eclipse e o Comandante Nox em 4 partes com cenas e batalhas.',
    'Cada parte dá um prêmio, e o capítulo completo vale até 1 Diamante.'] },
  { v: '58', data: '2026-12-20', nome: 'Transições entre telas', linhas: [
    'Trocar de tela agora tem uma transição curta e suave: a tela nova sobe de leve ao entrar.',
    'Voltar ao menu desce a tela atual, para você saber para onde está indo.',
    'Com Reduzir animações ou Modo economia ligados nas Configurações, a troca continua imediata.'] },
  { v: '57', data: '2026-12-20', nome: 'Avisos e novidades', linhas: [
    'Sininho no topo do menu: mostra num lugar só os prêmios prontos, pedidos de troca, o ovo chocando, o reide e o evento do mês.',
    'Cada aviso leva direto para a tela certa com um toque.',
    'Esta janela de Novidades aparece uma vez a cada versão nova e pode ser revista pelo sininho.'] },
  { v: '56', data: '2026-12-20', nome: 'Site mais rápido', linhas: [
    'Os sprites dos Pokémon ficaram bem mais leves, com os mesmos pixels.',
    'O jogo agora baixa um arquivo só de código e um de estilo, e guarda os dois no aparelho.',
    'A fonte Nunito vem do próprio site.'] },
  { v: '55', data: '2026-12-20', nome: 'Recuperar a conta', linhas: [
    'Código de recuperação em Editar perfil, para voltar à conta se esquecer a chave.',
    'Link “Esqueci a chave” na tela de entrar.',
    'Dá para baixar uma cópia do seu perfil.'] },
  { v: '54', data: '2026-12-20', nome: 'Vídeo de introdução', linhas: [
    'Vídeo dos rivais ao abrir o site, com os botões Ativar som e Pular.',
    'Celular em pé ganhou uma versão vertical do vídeo.',
    'A Pokédex carrega por trás enquanto o vídeo toca.'] },
];

const News = (() => {
  const KEY = 'pokehub-novidades';
  const hadProfile = !!store.get('pokehub-profile');
  const cur = () => NEWS.find(n => n.v === VERSAO.n) || NEWS[0];
  const unseen = () => store.get(KEY) !== cur().v;
  const block = n => `<section class="nw-v"><h3><span class="nw-tag">v${esc(n.v)}</span>${esc(n.nome)}</h3><ul>${n.linhas.map(l => `<li>${esc(l)}</li>`).join('')}</ul></section>`;
  function open(){
    const n = cur(), old = NEWS.filter(x => x !== n);
    Pop.open('nwpop', `<h2 class="rw-h">NOVIDADES</h2><p class="rw-sub">O que mudou no POKE HUB.</p>
      <div class="nw-now">${block(n)}</div>
      ${old.length ? `<details class="nw-old"><summary>Versões anteriores</summary>${old.map(block).join('')}</details>` : ''}
      <div class="nw-act"><button class="btn primary" type="button" data-nw="ok">Entendi</button></div>`, 'Novidades da versão');
    Pop.el.addEventListener('click', e => { if (e.target.closest('[data-nw="ok"]')) Pop.close(); });
  }
  // fechar a janela (botão, ✕, Esc ou fora dela) marca como vista; ser trocada por outra janela não marca
  Pop.onClose.nwpop = () => { store.set(KEY, cur().v); Notice.refresh(); };
  // no menu: abre sozinha uma vez por versão, só para quem já tinha perfil (quem é novo vê a cena de chegada)
  function check(){
    if (!unseen()) return;
    if (!hadProfile) { if (Rank.me) store.set(KEY, cur().v); return; }
    setTimeout(() => { if (unseen() && !$('#hubview').hidden && !Pop.el) open(); }, 1600);
  }
  // se o Login diário abriu primeiro, as novidades vêm logo depois que ele fecha
  const prev = Pop.onClose.dlpop;
  Pop.onClose.dlpop = () => { if (typeof prev === 'function') prev(); if (hadProfile && unseen()) setTimeout(() => { if (!Pop.el && !$('#hubview').hidden) open(); }, 250); };
  return { open, check, unseen, get cur(){ return cur(); } };
})();

const Notice = (() => {
  const N = { at: 0, raid: null, ev: null, busy: false };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const tagN = sel => { const t = document.querySelector('#hubview ' + sel); if (!t || t.hidden) return 0; const v = parseInt(t.textContent, 10); return isNaN(v) ? 1 : v; };
  const pl = (n, a, b) => n === 1 ? a : b;
  const ICON = {
    gift: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="6" width="12" height="9" fill="#1a1a1a"/><rect x="3" y="7" width="10" height="7" fill="#ef4a3f"/><rect x="7" y="7" width="2" height="7" fill="#ffd34d"/><rect x="1" y="4" width="14" height="3" fill="#1a1a1a"/><rect x="2" y="5" width="12" height="1" fill="#ff7a6e"/><rect x="4" y="1" width="3" height="3" fill="#ffd34d"/><rect x="9" y="1" width="3" height="3" fill="#ffd34d"/></svg>',
    egg: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="5" y="1" width="6" height="2" fill="#1a1a1a"/><rect x="3" y="3" width="10" height="11" fill="#1a1a1a"/><rect x="5" y="14" width="6" height="1" fill="#1a1a1a"/><rect x="5" y="2" width="6" height="2" fill="#fff6dc"/><rect x="4" y="4" width="8" height="10" fill="#fff6dc"/><rect x="6" y="5" width="2" height="2" fill="#5cc44a"/><rect x="9" y="8" width="2" height="2" fill="#5cc44a"/><rect x="5" y="10" width="2" height="2" fill="#5cc44a"/></svg>',
    trade: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="1" y="3" width="10" height="2" fill="#2a8de0"/><rect x="10" y="1" width="2" height="6" fill="#2a8de0"/><rect x="12" y="3" width="2" height="2" fill="#2a8de0"/><rect x="5" y="11" width="10" height="2" fill="#ef4a3f"/><rect x="4" y="9" width="2" height="6" fill="#ef4a3f"/><rect x="2" y="11" width="2" height="2" fill="#ef4a3f"/></svg>',
    star: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="7" y="1" width="2" height="4" fill="#ffd34d"/><rect x="1" y="5" width="14" height="3" fill="#ffd34d"/><rect x="4" y="8" width="8" height="3" fill="#ffd34d"/><rect x="3" y="11" width="4" height="3" fill="#ffd34d"/><rect x="9" y="11" width="4" height="3" fill="#ffd34d"/><rect x="7" y="6" width="2" height="2" fill="#fff6dc"/></svg>',
    raid: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="7" y="1" width="2" height="9" fill="#c9d6e8"/><rect x="6" y="2" width="1" height="7" fill="#93a9da"/><rect x="4" y="10" width="8" height="2" fill="#ffd34d"/><rect x="7" y="12" width="2" height="3" fill="#8a5a2a"/></svg>',
    event: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="3" width="12" height="12" fill="#1a1a1a"/><rect x="3" y="6" width="10" height="8" fill="#fff6dc"/><rect x="3" y="4" width="10" height="2" fill="#ef4a3f"/><rect x="5" y="1" width="2" height="4" fill="#93a9da"/><rect x="9" y="1" width="2" height="4" fill="#93a9da"/><rect x="5" y="8" width="2" height="2" fill="#8a5cff"/><rect x="9" y="10" width="2" height="2" fill="#8a5cff"/></svg>',
    news: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="2" width="12" height="12" fill="#1a1a1a"/><rect x="3" y="3" width="10" height="10" fill="#5b7bff"/><rect x="5" y="5" width="6" height="1" fill="#fff"/><rect x="5" y="7" width="6" height="1" fill="#fff"/><rect x="5" y="9" width="4" height="1" fill="#fff"/></svg>',
  };

  // reide e evento: consulta o servidor no máximo a cada 5 min (os outros avisos vêm dos selos que o menu já atualiza)
  async function fetchMore(force){
    if (!online() || N.busy || (!force && Date.now() - N.at < 5 * 6e4)) return;
    N.busy = true; N.at = Date.now();
    try { await Raid.load(); N.raid = Raid._r.st; } catch (e) { N.raid = null; }
    try { await MonthEvent.load(); N.ev = MonthEvent._e.st; } catch (e) { N.ev = null; }
    try { await Requests.load(true); } catch (e) {}
    try { await Season.load(); } catch (e) {}
    try { await Cup.load(); } catch (e) {}
    try { await Duels.loadFresh(); } catch (e) {}
    N.busy = false; refresh();
  }
  function list(){
    const out = [];
    const kp = typeof Keep !== 'undefined' && Keep.card();
    if (kp) out.push({ k: 'du', ico: 'raid', go: 'amigos', t: `Duelo em andamento contra ${kp.o.nickname}`, s: kp.note });
    if (tagN('.dltag')) out.push({ k: 'dl', ico: 'gift', go: 'diario', t: 'Prêmio do login diário pronto', s: 'Resgate o prêmio de hoje.' });
    const egg = document.querySelector('#hubview .eggtag');
    if (egg && !egg.hidden && egg.classList.contains('ready')) out.push({ k: 'egg', ico: 'egg', go: 'ovo', t: 'Seu ovo vai chocar!', s: 'Abra Ovos para ver quem nasceu.' });
    if (typeof Egg !== 'undefined' && Egg.betaNew()) out.push({ k: 'ovb', ico: 'egg', go: 'ovo', t: 'Um ovo misterioso apareceu!', s: 'Presente da versão beta. Está na sua fila de ovos.', seen: () => Egg.betaSeen() });
    const tr = tagN('.trtag'); if (tr) out.push({ k: 'tr', ico: 'trade', go: 'trocas', t: `${tr} ${pl(tr, 'pedido de troca esperando', 'pedidos de troca esperando')}`, s: 'Outro treinador quer trocar com você.' });
    const ms = tagN('.mstag'); if (ms) out.push({ k: 'ms', ico: 'star', go: 'missoes', t: `${ms} ${pl(ms, 'missão pronta para resgatar', 'missões prontas para resgatar')}`, s: 'Pegue as recompensas em Missões.' });
    const ps = tagN('.pstag'); if (ps) out.push({ k: 'ps', ico: 'gift', go: 'passe', t: `${ps} ${pl(ps, 'prêmio do Passe para pegar', 'prêmios do Passe para pegar')}`, s: 'Você subiu de nível no Passe de Batalha.' });
    if (typeof Season !== 'undefined' && Season.data) {
      const sp = Season.data.pending.length, left = Season.daysLeft();
      if (sp) out.push({ k: 'sn', ico: 'star', go: 'temporada', t: `${sp} ${pl(sp, 'prêmio da temporada pronto', 'prêmios da temporada prontos')}`, s: 'Você ganhou nas batalhas entre amigos.' });
      else if (left <= 5) out.push({ k: 'snf', ico: 'event', go: 'temporada', t: left <= 1 ? 'Último dia da temporada!' : `Faltam ${left} dias para a temporada acabar`, s: 'Ainda dá para subir na classificação.' });
    }
    const cp = typeof Cup !== 'undefined' && Cup.data, cs = cp && Cup.status();
    if (cp && cp.pending.length) out.push({ k: 'cpp', ico: 'star', go: 'copa', t: 'Prêmio da Copa dos Amigos pronto', s: 'Resgate na tela da Copa.' });
    if (cs && cs.k === 'luta') out.push({ k: 'cpl', ico: 'raid', go: 'copa', t: 'Você tem luta na Copa hoje', s: `Contra ${cs.foe.nickname}, até a meia-noite.` });
    else if (cs && cs.k === 'inscricao' && store.get('pokehub-aviso-copa') !== cp.week) out.push({ k: 'cpi', ico: 'event', go: 'copa', t: 'Inscrições abertas na Copa dos Amigos', s: 'Entre até quinta com o seu time de batalha.', seen: () => store.set('pokehub-aviso-copa', cp.week) });
    const df = typeof Duels !== 'undefined' ? Duels.fresh : [];
    if (df.length) { const w = df.filter(d => !d.won).length, l = df.length - w;
      out.push({ k: 'dfn', ico: 'raid', go: 'duelos', t: df.length === 1 ? `${df[0].challenger_nick} desafiou o seu time` : `${df.length} duelos novos contra o seu time`, s: df.length === 1 ? (w ? 'O seu time venceu. Veja como foi.' : 'O seu time perdeu. Veja como foi e peça revanche.') : `${!l ? 'O seu time venceu todos' : !w ? 'O seu time perdeu todos' : `O seu time venceu ${w} e perdeu ${l}`}. Veja como foram.` }); }
    const r = N.raid;
    if (r && r.boss) {
      if (r.claims && r.claims.length) out.push({ k: 'rdc', ico: 'raid', go: 'reide', t: 'Prêmio do reide pronto', s: 'O chefe da semana foi derrotado. Pegue sua parte.' });
      else if (!r.boss.defeated && r.me && r.me.attacks_today < r.day_limit) { const n = r.day_limit - r.me.attacks_today; out.push({ k: 'rd', ico: 'raid', go: 'reide', t: `Reide aberto: ${n} ${pl(n, 'ataque', 'ataques')} hoje`, s: `${Safari.nameOf(r.boss.species)} ainda está de pé.` }); }
    }
    const e = N.ev;
    if (e && e.tiers) {
      const ok = e.tiers.filter(t => e.points >= t.pts && !e.claimed.includes(t.n)).length;
      if (ok) out.push({ k: 'evc', ico: 'event', go: 'evento', t: `${ok} ${pl(ok, 'prêmio do evento pronto', 'prêmios do evento prontos')}`, s: 'Pegue no Evento do mês.' });
      else if (store.get('pokehub-aviso-ev') !== e.ym) out.push({ k: 'evn', ico: 'event', go: 'evento', t: 'Evento novo do mês', s: `${Safari.nameOf(e.star)} é a estrela deste mês.`, seen: () => store.set('pokehub-aviso-ev', e.ym) });
    }
    if (typeof Requests !== 'undefined' && Requests.st) {
      const ok = Requests.ready(), pend = Requests.pending().length;
      if (ok) out.push({ k: 'rqok', ico: 'gift', go: 'pedidos', t: `${ok} ${pl(ok, 'pedido de morador pronto para entregar', 'pedidos de moradores prontos para entregar')}`, s: 'Você já tem o que eles pediram.' });
      else if (pend) out.push({ k: 'rq', ico: 'star', go: 'pedidos', t: `${pend} ${pl(pend, 'morador pediu ajuda hoje', 'moradores pediram ajuda hoje')}`, s: 'Veja os pedidos em Missões.' });
    }
    if (Rank.me && News.unseen()) out.push({ k: 'nw', ico: 'news', go: 'novidades', t: `Novidades da v${News.cur.v}`, s: News.cur.nome });
    return out;
  }
  function refresh(){
    const n = list().length;
    document.querySelectorAll('.avtag').forEach(t => { t.hidden = !n; t.textContent = n > 9 ? '9+' : n; });
    const b = document.querySelector('#hubview [data-go="avisos"]');
    if (b) b.setAttribute('aria-label', n ? `Avisos: ${n} ${pl(n, 'novo', 'novos')}` : 'Avisos: nenhum aviso');
    if (Pop.el && Pop.el.id === 'avpop') draw();
    return n;
  }
  function draw(){
    const L = list(), box = Pop.el && Pop.el.querySelector('.rwin'); if (!box) return;
    box.innerHTML = `<h2 class="rw-h">AVISOS</h2>
      ${L.length ? `<ul class="av-list">${L.map(a => `<li><button type="button" class="av-it" data-av="${a.k}" data-go-to="${a.go}"><span class="av-ico">${ICON[a.ico]}</span><span class="av-tx"><b>${esc(a.t)}</b><small>${esc(a.s)}</small></span><span class="av-arr" aria-hidden="true">›</span></button></li>`).join('')}</ul>`
        : `<div class="av-empty"><b>Tudo em dia!</b><small>${online() ? 'Quando houver prêmio pronto, pedido de troca ou evento novo, ele aparece aqui.' : 'Entre com o seu perfil para receber avisos de prêmios, trocas e eventos.'}</small></div>`}
      <div class="av-foot"><button class="btn" type="button" data-go-to="novidades">Ver novidades da v${esc(News.cur.v)}</button></div>`;
  }
  function open(){
    Pop.open('avpop', '', 'Avisos'); draw();
    Pop.el.addEventListener('click', ev => {
      const b = ev.target.closest('[data-go-to]'); if (!b) return;
      const a = list().find(x => x.k === b.dataset.av); if (a && a.seen) a.seen();
      Music.blip(880, .05); const go = b.dataset.goTo;
      Pop.close(true);
      if (go === 'novidades') { if (location.hash === '#novidades') News.open(); else location.hash = 'novidades'; }
      else location.hash = go;
    });
    fetchMore(false);
  }
  // os selos mudam sozinhos quando cada parte do jogo responde; o sininho acompanha
  const mo = new MutationObserver(() => { clearTimeout(N.t); N.t = setTimeout(refresh, 60); });
  document.querySelectorAll('#hubview .dltag, #hubview .eggtag, #hubview .trtag, #hubview .mstag, #hubview .pstag').forEach(t => mo.observe(t, { attributes: true, childList: true, characterData: true, subtree: true }));
  function enter(){ refresh(); fetchMore(false); News.check(); }
  Rank.onProfile(() => { N.raid = N.ev = null; N.at = 0; refresh(); });
  return { open, enter, refresh, list };
})();
