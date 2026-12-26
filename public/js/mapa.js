// ---------- Mapa da cidade em side-scrolling (v10, 2026-12-12): uma rua só, vista de lado. O treinador anda para a
// direita (até o fim do mapa) ou para a esquerda (para voltar às casas). Arte do PixelLab já gerada (assets/pixellab:
// prédios, árvores, arbustos; treinador e moradores LPC desde a v32 em assets/lpc); céu, montanhas, chão, grama, luz e chuva desenhados aqui.
// Ordem da rua: Casa, PC, Market, Laboratório, Escola, Arena, Rua dos Ginásios (1 a 8), Liga, Rota com grama alta,
// guarda do Safari, Centro Pokémon e, no fim, o JARDIM (captura idle, regras no banco: migração 0019).
const Town = (() => {
  const SKINS = 6, WALK_EGG = 25, STEP = 16, MAPW = 2900, START_X = 104, SPEED = 64, RUN = 124;
  const GX0 = 2448, GSPOT = 2528, GYOU = 2566, GWILD = 2660, GRASS0 = 1880, GRASS1 = 2236;   // Jardim e grama alta
  const T = { active: false, x: START_X, dir: 3, skin: 0, keys: [], run: false, dlg: null, busy: false, loaded: false, walked: 0, acc: 0,
              dirty: false, saveT: 0, raf: 0, s: 3, cool: 3, bang: 0, pad: null, from: false, back: false, lastT: 0, cam: 0, auto: null,
              pop: null, face: null, moving: false, dist: 0, throwT: 0, view: null, mode: 'cima', tx: 6, ty: 16, px: 96, py: 256 };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const lkey = () => 'pokehub-town:' + (Rank.me && Rank.me.id || 'local');
  const wait = ms => new Promise(z => setTimeout(z, ms));
  const H = (a, b, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
  const ligaOpen = () => Gym.count >= 8;
  const nm = sid => (S.byId && S.byId.get(sid) || [0, '#' + sid])[1];

  // ----- imagens (PixelLab)
  const IMG = {};
  function loadImgs(){
    if (T.imgP) return T.imgP;
    const get = (k, src) => new Promise(ok => { const im = new Image(); im.onload = () => { IMG[k] = im; ok(true); }; im.onerror = () => ok(false); im.src = src; });
    T.imgP = Promise.all([PL.load(), get('tr', 'assets/pixellab/treinador.png'), get('np', 'assets/pixellab/moradores.png'), get('lpc', 'assets/lpc/personagens.png'), new URLSearchParams(location.search).get('tx') === '0' ? 0 : get('tx', 'assets/tuxemon/moradores.png'), get('chao', 'assets/tuxemon/vila-chao.png'), get('cima', 'assets/tuxemon/vila-cima.png'), get('ch', 'assets/personagens/sprites32.png'), get('avb', 'assets/avatares/mapa-costas.png')]).then(r => { if (!IMG.tr || !IMG.chao || !IMG.cima) throw new Error('arte'); return r; });
    T.imgP.catch(() => { T.imgP = null; });
    return T.imgP;
  }
  const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // base visível do sprite (última linha opaca) e o centro dela
  const META = new Map();
  function meta(im){
    if (META.has(im)) return META.get(im);
    const c = cnv(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, im.width, im.height).data; let by = 0, minx = im.width, maxx = 0, top = im.height;
    for (let y = 0; y < im.height; y++) for (let i = 0; i < im.width; i++) if (d[(y * im.width + i) * 4 + 3] > 40){ by = y; if (y < top) top = y; }
    for (let y = Math.max(0, by - 3); y <= by; y++) for (let i = 0; i < im.width; i++) if (d[(y * im.width + i) * 4 + 3] > 40){ minx = Math.min(minx, i); maxx = Math.max(maxx, i); }
    const m = { ax: Math.round((minx + maxx + 1) / 2), ay: by + 1, top, w: im.width, h: im.height };
    META.set(im, m); return m;
  }
  // telhado tingido (ginásios na cor do tipo, Centro Pokémon em rosa)
  const TINT = new Map();
  function tint(im, col, part = .55, a = .45){
    const key = im.src + col + part + a; if (TINT.has(key)) return TINT.get(key);
    const c = cnv(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0);
    x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = col; x.fillRect(0, 0, im.width, Math.round(im.height * part));
    TINT.set(key, c); return c;
  }

  // ----- a rua (x em pixels da arte; cada prédio fica com a porta no centro)
  const W = (() => {
    const blds = [], npcs = [], trees = [], bushes = [], lamps = [], signs = [], fences = [], ponds = [];
    const b = (k, x, o) => blds.push({ k, x, ...o });
    const npc = (art, x, o) => npcs.push({ art, x, ph: x * 37, ...o });
    const tree = (k, x, back = true) => trees.push({ k, x, back, v: (x * 7) % 5 });
    // começo da vila: mata
    for (const [k, x] of [['pine', 8], ['oak', 34], ['pine', 52]]) tree(k, x);
    signs.push({ x: 66, lines: ['VILA AURORA', 'Siga para a direita: PC, Market, Laboratório, Escola, Arena, os 8 Ginásios, a Liga, a Rota com grama alta e, no fim da rua, o JARDIM.'] });
    b('casa', 106, { go: 'ovo', name: 'SUA CASA', face: 'mom-johto', lines: ['Sua casa. Os seus ovos ficam aqui, no ninho e nas incubadoras.'], ask: 'Ver os ovos?', yes: 'ENTRAR' });
    // v44: o vovô da Creche Pokémon (ovos de pais)
    npc(5, 238, { face: 'gentleman', lines: ['Eu e minha esposa cuidamos da CRECHE POKÉMON da vila!', 'Deixe 2 Pokémon com a gente. Se eles se derem bem, aparece um OVO de vez em quando.', 'Do ovo nasce a primeira forma de um dos pais. E os pais ainda ganham 1 nível a cada ovo!'], ask: 'Deixar Pokémon na creche?', yes: 'ENTRAR', go: 'creche' });
    lamps.push(156);
    npc(3, 166, { face: 'scientistf', lines: ['Eu cuido do quadro de MISSÕES da vila!', 'Todo dia saem 3 missões novas e toda semana mais 3. Cada uma paga PokéMoedas, e completar as 3 dá um bônus.', 'Lá também ficam as metas da Pokédex e as conquistas, que dão títulos para o seu perfil.'], ask: 'Ver as missões?', yes: 'VER', go: 'missoes' });
    npc(1, 262, { face: 'pokemaniac', lines: ['Psiu! Quer trocar Pokémon com outro treinador?', 'Você escolhe o Pokémon dele que quer e o seu que oferece. Ele precisa aceitar, e o nível vem junto.'], ask: 'Abrir as trocas?', yes: 'TROCAR', go: 'trocas' });
    npc(2, 382 + 22, { face: 'youngster', tips: true });
    b('pc', 206, { go: 'pc', name: 'PC', plate: ['PC', '#d6312b'], face: 'nurse', lines: ['Aqui fica o PC com os Pokémon que você capturou.'], ask: 'Abrir o PC?', yes: 'ABRIR' });
    b('market', 318, { go: 'market', name: 'POKÉ MARKET', plate: ['M', '#3f9a45'], face: 'clerk', lines: ['Bem-vindo ao Market! PokéMoedas viram Poké Bolas, doces e itens de batalha.'], ask: 'Entrar no Market?', yes: 'ENTRAR' });
    // v43: cientista dos fósseis (Escavação e Laboratório de fósseis)
    npc(4, 372, { face: 'scientist', lines: ['Sou o cientista dos FÓSSEIS! Na caverna da vila tem fósseis, pedras de evolução e tesouros escondidos.', 'Escolha o Pincel ou o Martelo e cave com cuidado: se a parede desabar, a escavação acaba.', 'Traga os fósseis para mim e eu revivo o Pokémon antigo para o seu PC!'], ask: 'Ir escavar na caverna?', yes: 'ESCAVAR', go: 'escavacao' });
    tree('blossom', 382);
    // v46: a contadora de histórias do Evento do mês (temas dos filmes)
    npc(3, 478, { face: 'psychicf', lines: ['Todo mês eu conto uma história nova na vila, cheia de Pokémon lendários!', 'Ache Pokémon dos tipos do mês para ganhar pontos. Com 70 pontos, o Pokémon estrela da história vem com você!'], ask: 'Ver o evento do mês?', yes: 'VER', go: 'evento' });
    b('lab', 440, { go: 'dex', name: 'LABORATÓRIO', plate: ['DEX', '#2a8de0'], face: 'oak', lines: ['Olá! No Laboratório fica a Pokédex com os 1.025 Pokémon.'], ask: 'Abrir a Pokédex?', yes: 'ABRIR' });
    lamps.push(494);
    b('escola', 544, { go: 'jogo', name: 'ESCOLA', plate: ['?', '#8a5cc7'], face: 'teacher', lines: ['Bem-vindo à aula! Eu mostro a silhueta e você diz qual Pokémon é.'], ask: 'Começar o "Quem é esse Pokémon?"', yes: 'COMEÇAR' });
    tree('oak', 604);
    b('arena', 664, { go: 'batalha', name: 'ARENA', plate: ['VS', '#e0862f'], face: 'leaguestaff', lines: ['Eu sou o juiz da Arena. Aqui se joga a Batalha de cartas livre: 5 cartas contra a CPU.'], ask: 'Jogar uma partida livre?', yes: 'JOGAR' });
    // v40: organizadora do Salão de Concursos
    npc(1, 604, { face: 'beauty', lines: ['Bem-vindo ao SALÃO DE CONCURSOS da Vila Aurora!', 'Aqui o que conta não é a força: é o show! Beleza, Fofura, Coragem, Esperteza e Estilo.', 'Agrade os juízes e a plateia para ganhar a Fita. Cada fita abre um nível mais difícil.'], ask: 'Inscrever um Pokémon?', yes: 'INSCREVER', go: 'concurso' });
    npc(4, 726, { face: 'acetrainerf', lines: ['Aqui a gente desafia os times dos amigos!', 'O seu time de batalha também é o time que luta sozinho no JARDIM, lá no fim da rua.'], ask: 'Ir para a Batalha contra amigos?', go: 'amigos' });
    lamps.push(756);
    npc(5, 808, { face: 'blackbelt', lines: ['Já ouviu falar da TORRE DE BATALHA?', 'Você sobe andar por andar contra times da CPU com o seu time de batalha. A cada 10 andares vem um chefe.', 'Cada andar paga moedas e dá XP para o time. Quanto mais alto, mais forte!'], ask: 'Ir para a Torre?', yes: 'SUBIR', go: 'torre' });
    signs.push({ x: 782, lines: ['RUA DOS GINÁSIOS', 'Os ginásios abrem em ordem: vença o 1 para liberar o 2, e assim por diante.'] });
    for (let n = 1; n <= 8; n++) {
      const x = 840 + (n - 1) * 100, gy = GYMS[n - 1];
      b('gym', x, { gym: n, name: 'GINÁSIO ' + n, plate: [String(n), gy.col] });
      if (n < 8) lamps.push(x + 50);
    }
    npc(0, 1590, { face: 'acetrainer', lines: ['Com as 8 insígnias, a Liga Pokémon abre as portas logo ali.'] });
    npc(7, 1626, { face: 'policeman', guard: true });
    b('liga', 1700, { liga: true, name: 'LIGA POKÉMON', plate: ['LIGA', '#e0a81c'] });
    // v33: lago da vila com o pescador (Pesca no Lago)
    ponds.push({ x0: 1752, x1: 1840 });
    npc(6, 1806, { face: 'fisherman', lines: ['Shhh... os Pokémon do lago se assustam fácil!', 'Segure para lançar, espere a boia afundar e puxe na hora. Depois, mantenha o Pokémon na faixa verde.', 'Com a Vara Boa e a Super Vara do Market, aparecem Pokémon maiores. Dizem que um Gyarados vermelho mora aqui...'], ask: 'Pescar no lago?', yes: 'PESCAR', go: 'pesca' });
    tree('oak', 1862);
    signs.push({ x: 1866, lines: ['ROTA 1 · GRAMA ALTA', 'Pokémon selvagens aparecem quando você anda pela grama. Lá no fim da rota fica o JARDIM.'] });
    // v41: guarda do Reide da semana (chefe lendário compartilhado)
    npc(2, 1904, { face: 'hiker', lines: ['Sentiu o chão tremer? Toda segunda aparece um POKÉMON LENDÁRIO perto da vila!', 'A vida dele é uma só para todos os treinadores: cada golpe seu ajuda a derrubar o chefe.', 'Você tem 3 ataques por dia. Quando ele cair, todo mundo que ajudou ganha o prêmio da semana!'], ask: 'Atacar o chefe da semana?', yes: 'ATACAR', go: 'reide' });
    npc(4, 1872, { face: 'picnicker', lines: ['Ande pela grama alta! Quando um Pokémon aparecer, você vai direto para a Captura.', 'Cada 25 passos no mapa contam 1 passo para o seu ovo (até 10 por dia).'] });
    for (const [k, x] of [['oak', 1930], ['autumn', 2010], ['blossom', 2090], ['oak', 2170]]) tree(k, x);
    for (const x of [1960, 2050, 2140, 2210]) bushes.push({ x, v: (x >> 3) % 2 });
    npc(0, 2262, { face: 'backpacker', lines: ['Sou o guarda do Safari. Aqui os treinadores caçam Pokémon...', 'Quer ver como é do outro lado? No SAFARI FUJÃO você é o Pokémon e tem que escapar das bolas!'], ask: 'Jogar o Safari fujão?', yes: 'FUGIR', go: 'fuga' });
    b('centro', 2346, { centro: true, name: 'CENTRO POKÉMON', plate: ['+', '#e8508a'] });
    lamps.push(2400);
    // v35: fotógrafo do Bosque (passeio de fotos)
    npc(2, 2424, { face: 'camper', lines: ['Sou o fotógrafo do Bosque Aurora! Estou montando um álbum com todos os Pokémon daqui.', 'Suba no carrinho e toque nos Pokémon para fotografar. Jogue uma fruta perto deles e eles fazem pose!', 'Foto grande, no centro e com pose vale mais. Dizem que um Pokémon rosa aparece às vezes...'], ask: 'Fazer um passeio de fotos?', yes: 'FOTOGRAFAR', go: 'fotos' });
    npc(4, GX0 + 14, { face: 'pokemonrangerf', gardener: true });
    for (const [k, x] of [['blossom', 2720], ['oak', 2790], ['pine', 2838], ['autumn', 2876]]) tree(k, x);
    fences.push([GX0 - 6, 2860]);
    return { blds, npcs, trees, bushes, lamps, signs, fences, ponds };
  })();
  const imgOf = k => k === 'centro' ? PL.IMG.centro || PL.IMG.pc : k === 'gym' ? PL.IMG.gym : PL.IMG[k];
  const zone = x => x >= GX0 - 8 ? 'garden' : x >= 1760 ? 'route' : 'town';
  const inGrass = x => x >= GRASS0 && x <= GRASS1;

  // ----- céu, nuvens e montanhas (feitos uma vez, em pixels)
  const SKY = {
    day: [[95, 168, 232], [191, 227, 245]], dusk: [[58, 70, 140], [242, 160, 110]], night: [[10, 14, 44], [40, 46, 96]],
  };
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
  function skyCols(){
    const E = World.env, h = E.h, dusk = Math.max(0, 1 - Math.min(Math.abs(h - 18.6), Math.abs(h - 6.2)) / 1.4);
    let top = mix(SKY.day[0], SKY.night[0], E.night), bot = mix(SKY.day[1], SKY.night[1], E.night);
    top = mix(top, SKY.dusk[0], dusk * .7); bot = mix(bot, SKY.dusk[1], dusk * .85);
    if (E.rain) { top = mix(top, [96, 104, 120], .55); bot = mix(bot, [150, 156, 168], .55); }
    return { top, bot, dusk };
  }
  let CLOUDS = null;
  function clouds(){
    if (CLOUDS) return CLOUDS;
    CLOUDS = [0, 1, 2].map(v => {
      const w = 46 + v * 14, h = 16 + v * 3, c = cnv(w, h), x = c.getContext('2d');
      const blobs = [[w * .3, h * .62, h * .42], [w * .52, h * .45, h * .55], [w * .72, h * .64, h * .38], [w * .16, h * .74, h * .26], [w * .86, h * .76, h * .22]];
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
        let inside = false, low = false;
        for (const [bx, by, r] of blobs) { const d = Math.hypot(xx - bx, (yy - by) * 1.25); if (d < r) { inside = true; if (yy > by + r * .25) low = true; } }
        if (!inside || yy > h - 3) continue;
        x.fillStyle = low ? '#dfe7f2' : '#ffffff'; x.fillRect(xx, yy, 1, 1);
      }
      return c;
    });
    return CLOUDS;
  }
  // perfil das montanhas: soma de senos com ruído (repete a cada 1024 px)
  const ridge = (x, seed, amp) => {
    const u = x / 1024 * Math.PI * 2;
    return amp * (.5 + .28 * Math.sin(u * 3 + seed) + .16 * Math.sin(u * 7 + seed * 2.3) + .08 * Math.sin(u * 17 + seed * 4.1) + .05 * (H(Math.floor(x / 3), seed) - .5));
  };

  // ----- personagens (PixelLab)
  // treinador.png: 4 linhas (frente, esquerda, direita, costas) x 5 quadros (parado + 4 do andar), células 23x23, pés na linha 20.
  const HUE = [0, 130, 205, 280, 45, 320], SKIN = [];
  function skinImg(k){
    if (!k) return IMG.tr;
    if (SKIN[k]) return SKIN[k];
    const cv = cnv(IMG.tr.width, IMG.tr.height), c = cv.getContext('2d'); c.drawImage(IMG.tr, 0, 0);
    const im = c.getImageData(0, 0, cv.width, cv.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const r = d[i] / 255, g = d[i + 1] / 255, bb = d[i + 2] / 255, mx = Math.max(r, g, bb), mn = Math.min(r, g, bb), l = (mx + mn) / 2, dd = mx - mn;
      if (dd < .18) continue;
      const sat = dd / (1 - Math.abs(2 * l - 1));
      let h = mx === r ? ((g - bb) / dd) % 6 : mx === g ? (bb - r) / dd + 2 : (r - g) / dd + 4; h *= 60; if (h < 0) h += 360;
      if (h > 8 && h < 44 && l > .45) continue;
      h = (h + HUE[k]) % 360;
      const q = (1 - Math.abs(2 * l - 1)) * sat, xx = q * (1 - Math.abs((h / 60) % 2 - 1)), m = l - q / 2;
      const [R, G, B] = h < 60 ? [q, xx, 0] : h < 120 ? [xx, q, 0] : h < 180 ? [0, q, xx] : h < 240 ? [0, xx, q] : h < 300 ? [xx, 0, q] : [q, 0, xx];
      d[i] = (R + m) * 255; d[i + 1] = (G + m) * 255; d[i + 2] = (B + m) * 255;
    }
    c.putImageData(im, 0, 0); SKIN[k] = cv; return cv;
  }
  // personagens.png (LPC, v32): 14 personagens (6 visuais do jogador e os moradores 0-7), 3 linhas cada (frente, esquerda,
  // direita) x 9 quadros de 32x32 (0 = parado, 1-8 = andar), pés na linha 31. Créditos em assets/lpc/CREDITOS.txt.
  const LPC_C = 32, LPC_FOOT = 31, LPC_NPC = 6;
  function drawLpc(l, k, x, y, row, col){
    l.drawImage(IMG.lpc, col * LPC_C, (k * 3 + row) * LPC_C, LPC_C, LPC_C, Math.round(x) - 16, Math.round(y) - LPC_FOOT, LPC_C, LPC_C);
  }
  function drawPlayer(l, x, y, dir, fr){
    const av = Rank.me && avatarSheet(Rank.me.avatar);   // v42: personagem da foto de perfil (avatar_01 a avatar_10)
    if (av) { const row = dir === 2 ? 1 : dir === 3 ? 2 : 0, col = fr < 0 ? 0 : 1 + fr % 8;
      return l.drawImage(av.img, col * LPC_C, (av.k * 3 + row) * LPC_C, LPC_C, LPC_C, Math.round(x) - 16, Math.round(y) - LPC_FOOT, LPC_C, LPC_C); }
    if (IMG.lpc) return drawLpc(l, T.skin, x, y, dir === 2 ? 1 : dir === 3 ? 2 : 0, fr < 0 ? 0 : 1 + fr % 8);
    fr = fr < 0 ? fr : fr % 4;
    const row = dir === 2 ? 1 : dir === 3 ? 2 : dir === 1 ? 3 : 0, col = fr < 0 ? 0 : 1 + fr;
    l.drawImage(skinImg(T.skin), col * 23, row * 23, 23, 23, x - 11, y - 20, 23, 23);
  }
  // v64: no jardim (vista de lado) o morador também usa o personagem 32x32 quando tem um; vira para o treinador quando ele chega perto
  function drawNpcLado(l, n, x, y, t, px){
    const k = NPC_CHAR[n.face];
    if (IMG.ch && k != null) {
      const d = px - x, row = Math.abs(d) < 44 && Math.abs(d) > 3 ? (d < 0 ? 1 : 2) : 0;
      return l.drawImage(IMG.ch, 0, (k * 4 + row) * 32, 32, 32, Math.round(x) - 16, Math.round(y) - 31, 32, 32);
    }
    drawNpc(l, n.art, x, y, t, n.ph, px);
  }
  // moradores.png: 8 moradores de frente, células 16x18 (pés na base)
  function drawNpc(l, i, x, y, t, ph, px){
    if (IMG.tx) {   // v45: moradores do Tuxemon (48x128 cada: 3 quadros 16x32 x frente/esquerda/direita/costas), pés na linha 31
      const d = px - x, row = Math.abs(d) < 44 && Math.abs(d) > 3 ? (d < 0 ? 1 : 2) : 0;
      return l.drawImage(IMG.tx, 16, (i * 4 + row) * 32, 16, 32, Math.round(x) - 8, Math.round(y) - 31, 16, 32);
    }
    if (IMG.lpc) {   // de frente; vira para o treinador quando ele chega perto
      const d = px - x, row = Math.abs(d) < 44 && Math.abs(d) > 3 ? (d < 0 ? 1 : 2) : 0;
      return drawLpc(l, LPC_NPC + i, x, y, row, 0);
    }
    if (!IMG.np) return;
    const up = Math.floor((t * 1000 + (ph || 0)) / 1100) % 3 === 0 ? 1 : 0;
    l.drawImage(IMG.np, i * 16, 0, 16, 14, x - 8, y - 18 + up, 16, 14);
    l.drawImage(IMG.np, i * 16, 14, 16, 4, x - 8, y - 4, 16, 4);
  }

  // ----- placas dos prédios (fonte 3x5)
  const FONT = { '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111',
    P: '111101111100100', C: '111100100100111', M: '101111111101101', L: '100100100100111', I: '111010010010111', G: '111100101101111', A: '010101111101101', D: '110101101101110', E: '111100111100111',
    X: '101101010101101', V: '101101101101010', S: '111100111001111', '?': '111001011000010', '+': '000010111010000' };
  function plate(c, txt, col, cx, y){
    const w = txt.length * 4 + 3, x = Math.round(cx - w / 2);
    c.fillStyle = '#3f2631'; c.fillRect(x, y, w, 9); c.fillStyle = col; c.fillRect(x + 1, y + 1, w - 2, 7);
    c.fillStyle = '#fff';
    [...txt].forEach((ch, k) => { const f = FONT[ch]; if (!f) return; for (let i = 0; i < 15; i++) if (f[i] === '1') c.fillRect(x + 2 + k * 4 + i % 3, y + 2 + Math.floor(i / 3), 1, 1); });
  }

  // ----- partículas (mundo): folhas, pétalas, vagalumes, chuva, estrelas da captura
  const PT = [];
  const add = o => { if (PT.length < 220) PT.push(o); };

  // ----- desenho por quadro: tudo em pixels da arte num canvas pequeno, ampliado por escala inteira
  // v33: lago no gramado de trás (elipse de água com brilho que anda, juncos e borda de terra)
  function pond(l, p, cx, BY, wt, E){
    const cxp = (p.x0 + p.x1) / 2 - cx, rx = (p.x1 - p.x0) / 2, cy = BY - 15, ry = 5;
    const edge = mix([120, 96, 62], [40, 44, 70], E.night * .4), w0 = mix([72, 150, 214], [20, 40, 90], E.night), w1 = mix([44, 112, 186], [12, 26, 64], E.night);
    for (let y = -ry - 1; y <= ry + 1; y++) { const w = Math.round((rx + 2) * Math.sqrt(Math.max(0, 1 - (y / (ry + 1.5)) ** 2))); l.fillStyle = rgb(edge); l.fillRect(Math.round(cxp - w), cy + y, w * 2, 1); }
    for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + .5)) ** 2))); l.fillStyle = rgb(mix(w0, w1, (y + ry) / (ry * 2))); l.fillRect(Math.round(cxp - w), cy + y, w * 2, 1); }
    l.fillStyle = rgb(mix(w0, [255, 255, 255], .45));
    for (let i = 0; i < 4; i++) { const y = cy - 3 + i * 2, w = rx * .7, x = cxp - w + ((wt * (5 + i * 2) + i * 17) % (w * 2)); l.fillRect(Math.round(x), y, 4, 1); }
    l.fillStyle = '#3b6b34'; for (const [dx, h] of [[-rx + 2, 7], [-rx + 5, 5], [rx - 4, 6], [rx - 7, 8]]) { l.fillRect(Math.round(cxp + dx), cy - h, 1, h); l.fillStyle = '#7a4a22'; l.fillRect(Math.round(cxp + dx), cy - h, 1, 2); l.fillStyle = '#3b6b34'; }
    // pequeno píer de madeira saindo da margem
    l.fillStyle = '#8a5a34'; l.fillRect(Math.round(cxp - rx * .35), cy - 2, 14, 2); l.fillStyle = '#4a2f1c'; l.fillRect(Math.round(cxp - rx * .35) + 1, cy, 1, 3); l.fillRect(Math.round(cxp - rx * .35) + 12, cy, 1, 3);
    // às vezes um Pokémon pula
    const jp = (wt * .35) % 1; if (jp < .08) { const k = jp / .08, jx = Math.round(cxp + rx * .35), jy = Math.round(cy - 1 - Math.sin(k * Math.PI) * 7); l.fillStyle = '#f08a3c'; l.fillRect(jx - 2, jy - 1, 4, 3); l.fillStyle = '#ffd34d'; l.fillRect(jx + 2, jy - 1, 1, 3); }
  }
  function draw(t){
    if (T.mode === 'cima') { cimaDraw(t); return; }
    const cv = $('#twcv'), c = cv.getContext('2d'), s = T.s, VW = Math.ceil(cv.width / s), VH = Math.ceil(cv.height / s), wt = World.t;
    const BY = VH - 30 - (T.inset || 0);                   // linha dos pés (acima do direcional quando ele cobre a tela)
    const HZ = BY - 30;                                    // horizonte (fundo do gramado de trás)
    // câmera: segue o treinador; no Jardim mostra a área da batalha
    let want = T.x - VW * .42;
    if (G.inside) { want = Math.round((GSPOT - 24 + GWILD + 40) / 2 - VW / 2); want = Math.max(Math.min(want, T.x - 16), T.x - VW + 16); }
    want = Math.max(0, Math.min(MAPW - VW, want));
    T.cam += (want - T.cam) * Math.min(1, (T.dt || .016) * 8); if (Math.abs(want - T.cam) < .3) T.cam = want;
    const cx = Math.round(T.cam);
    const L = World.layer(VW, VH), l = L.getContext('2d'); l.imageSmoothingEnabled = false; l.globalAlpha = 1; l.globalCompositeOperation = 'source-over';
    T.view = { cx, VW, VH, BY };
    const E = World.env, sk = skyCols();
    // céu em faixas de 3 px
    for (let y = 0; y < HZ + 4; y += 3) { const k = Math.min(1, y / Math.max(1, HZ)); l.fillStyle = rgb(mix(sk.top, sk.bot, k * k)); l.fillRect(0, y, VW, 3); }
    // estrelas e lua à noite
    if (E.night > .35) {
      l.globalAlpha = Math.min(1, (E.night - .35) * 2);
      for (let i = 0; i < 70; i++) { const x = Math.floor(H(i, 3) * 1400 - cx * .04) % 1400, y = H(i, 7) * (HZ - 30); if (x < 0 || x > VW) continue; const tw = Math.sin(wt * (1 + H(i, 9) * 2) + i) > .7; l.fillStyle = tw ? '#fff' : '#c7cff5'; l.fillRect(x, y, 1, 1); if (tw && i % 5 === 0) { l.fillRect(x - 1, y, 3, 1); l.fillRect(x, y - 1, 1, 3); } }
      const mx = VW * .78, my = 22; l.fillStyle = '#f4f0d8'; for (let y = -6; y <= 6; y++) { const w = Math.round(Math.sqrt(36 - y * y)); l.fillRect(mx - w, my + y, w * 2, 1); }
      l.fillStyle = rgb(sk.top); for (let y = -6; y <= 6; y++) { const w = Math.round(Math.sqrt(30 - y * y) || 0); l.fillRect(mx - w + 4, my + y - 1, w * 2, 1); }
      l.globalAlpha = 1;
    } else if (!E.rain) {
      const sx = VW * .2, sy = 18 + Math.abs(E.h - 13) * 3; l.fillStyle = sk.dusk > .3 ? '#ffd08a' : '#fff6c8';
      for (let y = -5; y <= 5; y++) { const w = Math.round(Math.sqrt(25 - y * y)); l.fillRect(sx - w, sy + y, w * 2, 1); }
    }
    // nuvens (andam devagar)
    const CL = clouds();
    l.globalAlpha = E.night > .5 ? .35 : E.rain ? .9 : .95;
    for (let i = 0; i < 7; i++) { const im = CL[i % 3], span = 1600, x = ((H(i, 11) * span + wt * (2 + i % 3) - cx * .08) % span + span) % span - 80, y = 8 + H(i, 13) * Math.max(10, HZ - 70); if (x > VW || x + im.width < 0) continue; l.drawImage(im, Math.round(x), Math.round(y)); }
    l.globalAlpha = 1;
    // montanhas (duas camadas) e linha de árvores ao longe: paralaxe
    const far = mix(sk.bot, [92, 120, 160], .45), mid = mix(sk.bot, [70, 120, 92], .6 - E.night * .2), wood = mix([38, 92, 58], sk.top, E.night * .5);
    // v11: serra bem ao longe (mais lenta e enevoada) atrás das montanhas, mais uma camada de paralaxe
    const haze = mix(sk.bot, far, .4);
    l.fillStyle = rgb(haze);
    for (let x = 0; x < VW; x++) { const c0 = ridge(x + cx * .05 + 700, 7.7, 34); l.fillRect(x, Math.round(HZ - 40 - c0), 1, Math.round(c0) + 30); }
    // bandos de pássaros de dia (andam com o vento e com a câmera devagar)
    if (E.night < .4 && !E.rain) {
      l.fillStyle = rgb(mix(sk.top, [30, 36, 60], .7));
      for (let f = 0; f < 3; f++) {
        const span = VW + 400, fx = ((H(f, 21) * span + wt * (9 + f * 3) - cx * .1) % span + span) % span - 200, fy = 14 + H(f, 23) * Math.max(10, HZ - 80);
        for (let i = 0; i < 4 + f; i++) { const bx = Math.round(fx - i * 7 - (i % 2) * 3), by = Math.round(fy + (i % 2 ? 4 : 0) + i * 2 + Math.sin(wt * 3 + i) * 1.2), up = Math.sin(wt * 9 + i * 1.7 + f) > 0;
          if (bx < -4 || bx > VW + 4) continue; l.fillRect(bx, by, 1, 1); l.fillRect(bx - 1, by - (up ? 1 : 0), 1, 1); l.fillRect(bx + 1, by - (up ? 1 : 0), 1, 1); l.fillRect(bx - 2, by - (up ? 2 : -1), 1, 1); l.fillRect(bx + 2, by - (up ? 2 : -1), 1, 1); }
      }
    }
    for (let x = 0; x < VW; x++) {
      const a = ridge(x + cx * .12, 1.3, 46), b2 = ridge(x + cx * .25 + 300, 4.2, 26);
      l.fillStyle = rgb(far); l.fillRect(x, Math.round(HZ - 14 - a), 1, Math.round(a) + 16);
      if (a > 36 && E.night < .6) { l.fillStyle = '#f2f4fa'; l.fillRect(x, Math.round(HZ - 14 - a), 1, Math.round((a - 36) * .6) + 1); }
      l.fillStyle = rgb(mid); l.fillRect(x, Math.round(HZ - 6 - b2), 1, Math.round(b2) + 8);
    }
    // copas ao longe (bolinhas escuras)
    l.fillStyle = rgb(wood);
    for (let i = -1; i < VW / 9 + 2; i++) { const wx = Math.floor((cx * .45) / 9) + i, x = Math.round(wx * 9 - cx * .45), r = 5 + Math.floor(H(wx, 5) * 4), y = HZ - 2 - r;
      for (let yy = -r; yy <= r; yy++) { const w = Math.round(Math.sqrt(r * r - yy * yy)); l.fillRect(x - w, y + yy, w * 2, 1); } }
    l.fillRect(0, HZ - 4, VW, 6);
    // gramado de trás (onde ficam os prédios) e calçada
    const lawn = mix([96, 170, 74], [40, 70, 60], E.night * .4);
    l.fillStyle = rgb(lawn); l.fillRect(0, HZ, VW, BY - HZ);
    l.fillStyle = rgb(mix(lawn, [60, 120, 52], .5));
    for (let x = 0; x < VW; x++) { const wx = x + cx; if (H(wx, 1) < .5) l.fillRect(x, HZ + 3 + (wx * 7) % (BY - HZ - 14), 1, 2); }
    // cercas, prédios, árvores, postes e placas do fundo
    const vis = (x, w) => x + w > cx - 10 && x - w < cx + VW + 10;
    for (const [x0, x1] of W.fences) for (let x = Math.max(x0, cx - 8); x < Math.min(x1, cx + VW + 8); x++) {
      const X = x - cx, y = BY - 22;
      if (((x - x0) % 8) === 0) { l.fillStyle = '#7a5a3a'; l.fillRect(X, y - 2, 3, 12); l.fillStyle = '#fff4dc'; l.fillRect(X, y - 3, 3, 11); l.fillRect(X + 1, y - 4, 1, 1); }
      else { l.fillStyle = '#efe2c4'; l.fillRect(X, y + 1, 1, 2); l.fillRect(X, y + 5, 1, 2); }
    }
    for (const p of W.ponds) if (vis((p.x0 + p.x1) / 2, (p.x1 - p.x0) / 2 + 4)) pond(l, p, cx, BY, wt, E);
    for (const tr of W.trees) if (vis(tr.x, 40)) PL.drawTree(l, { k: tr.k, v: tr.v, px: tr.x, py: BY - 13 }, cx, 0, wt, false);
    for (const b of W.blds) {
      const im0 = imgOf(b.k); if (!im0 || !vis(b.x, im0.width)) continue;
      const im = b.gym ? tint(im0, b.plate[1], .55, .5) : b.centro && !PL.IMG.centro ? tint(im0, '#ff4f86', .5, .55) : im0, m = meta(im0);
      const X = Math.round(b.x - m.ax - cx), Y = Math.round(BY - 10 - m.ay);
      l.drawImage(im, X, Y);
      const tx = PL.isTx[b.k === 'gym' ? 'gym' : b.k];   // v45: no Tuxemon a placa fica no alto do telhado; o Centro já tem a cruz
      if (b.plate && !(tx && b.centro && PL.IMG.centro)) plate(l, b.plate[0], b.plate[1], b.x - cx, Y + (tx ? m.top + 5 : Math.max(2, m.top + Math.round((m.ay - m.top) * .32))));
      if (b.gym && Gym.has(b.gym)) { l.fillStyle = '#ffd34d'; l.fillRect(b.x - cx + 10, Y + m.top + 4, 3, 3); }
      b.doorY = BY - 14;
    }
    for (const x of W.lamps) if (vis(x, 6)) { const X = x - cx; l.fillStyle = '#2f3440'; l.fillRect(X, BY - 34, 2, 24); l.fillRect(X - 2, BY - 11, 6, 2); l.fillStyle = E.night > .3 ? '#ffe9a0' : '#cfd6e0'; l.fillRect(X - 2, BY - 38, 6, 4); l.fillStyle = '#2f3440'; l.fillRect(X - 2, BY - 39, 6, 1); }
    for (const sg of W.signs) if (vis(sg.x, 8)) { const X = sg.x - cx; l.fillStyle = '#5a3a22'; l.fillRect(X - 1, BY - 16, 2, 8); l.fillStyle = '#3f2631'; l.fillRect(X - 7, BY - 23, 14, 9); l.fillStyle = '#c9965a'; l.fillRect(X - 6, BY - 22, 12, 7); l.fillStyle = '#8a5f34'; l.fillRect(X - 4, BY - 20, 8, 1); l.fillRect(X - 4, BY - 18, 6, 1); }
    // canteiro do Jardim: flores e arco
    gardenBack(l, cx, BY, wt);
    // caminho (pedra na vila, terra na rota, cascalho claro no Jardim)
    for (let x = 0; x < VW; x++) {
      const wx = x + cx, z = zone(wx), y0 = BY - 8;
      const base = z === 'town' ? [178, 170, 160] : inGrass(wx) ? [92, 150, 70] : z === 'route' ? [176, 132, 86] : [214, 196, 160], dark = mix(base, [60, 50, 40], .28);
      l.fillStyle = rgb(mix(base, [40, 44, 70], E.night * .35)); l.fillRect(x, y0, 1, 12);
      l.fillStyle = rgb(mix(dark, [30, 34, 60], E.night * .35));
      if (z === 'town') { if (wx % 12 === 0) l.fillRect(x, y0, 1, 12); if ((wx + 6) % 12 === 0) l.fillRect(x, y0 + 6, 1, 6); l.fillRect(x, y0 + 5, 1, 1); }
      else { if (H(wx, 2) < .18) l.fillRect(x, y0 + 2 + (H(wx, 3) * 8 | 0), 1, 1); if (H(wx, 4) < .06) l.fillRect(x, y0 + 4 + (H(wx, 5) * 5 | 0), 2, 1); }
      l.fillStyle = '#3b6b34'; if (H(wx, 6) < .3) l.fillRect(x, y0 - 1, 1, 1);
    }
    // arbustos da rota
    for (const bu of W.bushes) if (vis(bu.x, 16)) PL.drawBush(l, { px: bu.x, py: BY - 9, v: bu.v }, cx, 0, wt);
    // grama alta de trás (atrás das pernas)
    if (GRASS1 > cx && GRASS0 < cx + VW) tallGrass(l, cx, BY, wt, 0);
    // pessoas
    for (const n of W.npcs) if (vis(n.x, 10)) { shadow(l, n.x - cx, BY); drawNpcLado(l, n, n.x - cx, BY, wt, T.x - cx); }
    // v36: Equipe Eclipse (trio de vilões) e o voo deles depois da derrota
    if (typeof Vil !== 'undefined' && !G.inside) Vil.draw(l, cx, BY, wt, T.x);
    // v34: parceiro (atrás do treinador; some dentro do Jardim)
    if (typeof Partner !== 'undefined' && !G.inside) Partner.draw(l, cx, BY, wt);
    // treinador
    const fr = T.moving ? Math.floor(T.dist / (IMG.lpc || AV_MAP.img ? 4.5 : 7)) % 8 : -1;
    shadow(l, T.x - cx, BY);
    drawPlayer(l, Math.round(T.x - cx), BY - (T.throwT && t - T.throwT < 260 ? 1 : 0), G.inside && !T.moving && G.running ? 3 : T.dir, fr);
    // grama alta da frente (esconde as pernas)
    if (GRASS1 > cx && GRASS0 < cx + VW) tallGrass(l, cx, BY, wt, 1);
    // Poké Bola do Jardim e partículas
    G.drawBall(l, cx, BY, t);
    // chão da frente
    const front = mix([74, 150, 62], [30, 56, 52], E.night * .45);
    l.fillStyle = rgb(front); l.fillRect(0, BY + 4, VW, VH - BY - 4);
    l.fillStyle = rgb(mix(front, [40, 96, 44], .5)); l.fillRect(0, BY + 4, VW, 1);
    for (let x = 0; x < VW; x++) { const wx = x + cx; if (H(wx, 8) < .35) { l.fillStyle = rgb(mix(front, [150, 210, 110], .35)); l.fillRect(x, BY + 3 - (H(wx, 9) * 3 | 0), 1, 2 + (H(wx, 9) * 3 | 0)); }
      if (H(wx, 10) < .02) { l.fillStyle = ['#ffd34d', '#ff8ac8', '#ffffff', '#9fc4ff'][wx % 4]; l.fillRect(x, BY + 8 + (H(wx, 12) * 14 | 0), 2, 2); } }
    l.fillStyle = rgb(mix(front, [36, 26, 20], .55)); l.fillRect(0, VH - 8, VW, 8);
    for (let x = 0; x < VW; x++) { const wx = x + cx; if ((wx * 13) % 7 < 2) { l.fillStyle = '#4a3324'; l.fillRect(x, VH - 8 + (wx % 3), 1, 1); } }
    // partículas
    updParticles(l, cx, BY, VW, VH, wt);
    // luz: cor do horário (multiplica) + postes e portas acesas à noite
    if (E.night > .02 || E.rain) {
      l.globalCompositeOperation = 'multiply'; l.fillStyle = rgb(E.tint); l.fillRect(0, 0, VW, VH);
      if (E.night > .3) {
        l.globalCompositeOperation = 'lighter'; l.globalAlpha = Math.min(1, E.night) * .4;
        for (const x of W.lamps) if (vis(x, 30)) { glow(l, x - cx, BY - 36, 9, '#c0903a'); glow(l, x - cx, BY - 8, 16, '#6a4c22'); }
        for (const b of W.blds) if (vis(b.x, 30)) glow(l, b.x - cx, BY - 16, 9, '#a06a2a');
        glow(l, T.x - cx, BY - 10, 12, '#4a4030');
        l.globalAlpha = 1;
      }
      l.globalCompositeOperation = 'source-over';
    }
    // balão de "dá para falar/entrar" em cima de quem está perto
    const tg = !T.dlg && !T.busy && !T.moving ? target() : null;
    if (tg) { const bx = Math.round(T.x - cx), by = BY - 34 - (Math.floor(t / 300) % 2); l.fillStyle = '#1a1a1a'; l.fillRect(bx - 4, by - 1, 9, 9); l.fillStyle = '#ffd34d'; l.fillRect(bx - 3, by, 7, 7); l.fillStyle = '#1a1a1a'; if (tg.b) { l.fillRect(bx, by + 1, 1, 1); l.fillRect(bx - 1, by + 2, 3, 1); l.fillRect(bx - 2, by + 3, 5, 1); l.fillRect(bx, by + 4, 1, 2); } else { l.fillRect(bx, by + 1, 1, 3); l.fillRect(bx, by + 5, 1, 1); } }
    // "!" do encontro na grama
    if (T.bang && t - T.bang < 900) { const bx = Math.round(T.x - cx - 4), by = BY - 40; l.fillStyle = '#3f2631'; l.fillRect(bx - 1, by - 1, 10, 13); l.fillStyle = '#fff'; l.fillRect(bx, by, 8, 11); l.fillStyle = '#d6312b'; l.fillRect(bx + 3, by + 1, 2, 6); l.fillRect(bx + 3, by + 8, 2, 2); }
    c.imageSmoothingEnabled = false;
    c.drawImage(L, 0, 0, VW * s, VH * s);
    // aviso rápido (passo do ovo)
    if (T.pop) {
      const k = (t - T.pop.t) / 1600; if (k > 1) T.pop = null;
      else { c.font = `${Math.max(8, 4 * s)}px ${getComputedStyle(document.body).getPropertyValue('--f-pix') || 'monospace'}`; c.textAlign = 'center';
        const tx = (T.x - cx) * s, ty = (BY - 34 - k * 10) * s; c.fillStyle = '#3f2631'; c.fillText(T.pop.txt, tx + Math.max(1, s / 2), ty + Math.max(1, s / 2)); c.fillStyle = '#ffd34d'; c.fillText(T.pop.txt, tx, ty); }
    }
    G.place();
  }
  const shadow = (l, x, y) => { l.fillStyle = 'rgba(30,20,40,.28)'; l.fillRect(Math.round(x) - 6, y - 1, 12, 2); l.fillRect(Math.round(x) - 4, y + 1, 8, 1); };
  const GLOW = new Map();
  function glow(l, x, y, r, col){
    const k = r + col; let g = GLOW.get(k);
    if (!g) {   // luz em faixas pontilhadas (pixel art, sem borrão)
      g = cnv(r * 2, r * 2); const x2 = g.getContext('2d'); x2.fillStyle = col;
      const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) { const d = Math.hypot(x + .5 - r, y + .5 - r) / r; if (d >= 1) continue; if ((1 - d) * 1.4 > BAY[(y & 3) * 4 + (x & 3)] / 16) x2.fillRect(x, y, 1, 1); }
      GLOW.set(k, g); }
    l.drawImage(g, Math.round(x - r), Math.round(y - r));
  }
  // grama alta em duas fileiras (trás e frente), com vento e abrindo onde o treinador passa
  function tallGrass(l, cx, BY, t, row){
    const P = row ? ['#1b4529', '#2f7a38', '#47a043', '#79c757'] : ['#173f26', '#25602f', '#38823a', '#55a446'];
    const x0 = Math.max(GRASS0, cx - 6), x1 = Math.min(GRASS1, cx + T.view.VW + 6);
    for (let wx = x0; wx < x1; wx++) {
      const r = H(wx, 40 + row); if (r > (row ? .42 : .55)) continue;               // tufos irregulares, não uma cerca
      const edge = Math.min(wx - GRASS0, GRASS1 - wx), fadeIn = Math.min(1, edge / 18);
      const near = T.moving && Math.abs(wx - T.x) < 9;
      const hg = Math.round(((row ? 6 : 9) + H(wx, 41 + row) * (row ? 8 : 10)) * (.4 + .6 * fadeIn)) - (near ? 4 : 0); if (hg < 2) continue;
      const lean = Math.sin(t * 1.6 + wx * .045) * 1.8 + (H(wx, 42) - .5) * 3 + (near ? Math.sign(wx - T.x || 1) * 3 : 0) + (G.rust === wx >> 4 ? Math.sin(t * 40 + wx) * 1.5 : 0);
      const y0 = BY + (row ? 4 : -2) + (H(wx, 43) * 3 | 0);
      for (let y = 0; y < hg; y++) { const f = y / hg, x = Math.round(wx - cx + lean * f * f); l.fillStyle = P[f > .8 ? 3 : f > .5 ? 2 : f > .2 ? 1 : 0]; l.fillRect(x, y0 - y, y < hg * .35 ? 2 : 1, 1); }
    }
  }
  function updParticles(l, cx, BY, VW, VH, t){
    const E = World.env, dt = T.dt || .016;
    if (E.rain) for (let i = 0; i < 3; i++) add({ k: 'rain', x: cx + Math.random() * (VW + 40), y: -4, vx: -30, vy: 220, life: 2 });
    if (E.night > .55 && Math.random() < .05) add({ k: 'fly', x: cx + Math.random() * VW, y: BY - 10 - Math.random() * 40, vx: 0, vy: 0, life: 6, ph: Math.random() * 9 });
    if (!E.rain && Math.random() < .03) add({ k: 'leaf', x: cx + Math.random() * VW, y: -2, vx: -8 - Math.random() * 6, vy: 12 + Math.random() * 6, life: 12, col: zone(cx + VW / 2) === 'garden' ? '#ffb7d5' : ['#6fae4a', '#e0a84a', '#b5d870'][Math.floor(Math.random() * 3)], ph: Math.random() * 6 });
    for (let i = PT.length - 1; i >= 0; i--) {
      const p = PT[i]; p.life -= dt;
      if (p.k === 'fly') { p.x += Math.sin(t * .9 + p.ph) * 6 * dt; p.y += Math.cos(t * 1.3 + p.ph) * 5 * dt; }
      else if (p.k === 'leaf') { p.x += (p.vx + Math.sin(t * 2 + p.ph) * 10) * dt; p.y += p.vy * dt; if (p.y > BY + 20) p.life = 0; }
      else { p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += p.g * dt; if (p.k === 'rain' && p.y > BY + 6) { p.life = 0; add({ k: 'drop', x: p.x, y: BY + 5, vx: 0, vy: 0, life: .15 }); } }
      if (p.life <= 0) { PT.splice(i, 1); continue; }
      const X = Math.round(p.x - cx), Y = Math.round(p.y);
      if (p.k === 'rain') { l.fillStyle = 'rgba(200,215,255,.55)'; l.fillRect(X, Y, 1, 4); }
      else if (p.k === 'drop') { l.fillStyle = 'rgba(220,230,255,.7)'; l.fillRect(X - 1, Y, 3, 1); }
      else if (p.k === 'fly') { if (Math.sin(t * 3 + p.ph) > -.2) { l.fillStyle = '#fff7a0'; l.fillRect(X, Y, 1, 1); l.fillStyle = 'rgba(255,240,120,.35)'; l.fillRect(X - 1, Y - 1, 3, 3); } }
      else if (p.k === 'leaf') { l.fillStyle = p.col; l.fillRect(X, Y, 2, 1); }
      else { l.fillStyle = p.col || '#ffd34d'; l.fillRect(X, Y, p.sz || 1, p.sz || 1); }
    }
  }
  // fundo do Jardim: canteiros de flores, arco de entrada com placa e uma fonte
  function gardenBack(l, cx, BY, t){
    if (GX0 - 30 > cx + T.view.VW || 2900 < cx) return;
    const X0 = GX0 - cx;
    // canteiros
    for (let wx = GX0 + 4; wx < 2860; wx += 2) {
      const X = wx - cx; if (X < -2 || X > T.view.VW + 2) continue;
      const y = BY - 12 - (H(wx, 30) * 6 | 0);
      l.fillStyle = '#2f7a3a'; l.fillRect(X, y, 1, BY - 10 - y);
      if (H(wx, 31) < .55) { l.fillStyle = ['#ff6f9a', '#ffd34d', '#ffffff', '#b98cff', '#ff9a4a'][(wx >> 1) % 5]; const sw = Math.sin(t * 2 + wx * .2) > .7 ? 1 : 0; l.fillRect(X + sw, y - 2, 2, 2); }
    }
    // arco
    l.fillStyle = '#5a3a22'; l.fillRect(X0 - 2, BY - 44, 3, 34); l.fillRect(X0 + 30, BY - 44, 3, 34);
    l.fillStyle = '#3f8a3e'; for (let i = 0; i < 36; i++) { const a = Math.PI * i / 35, x = X0 + 15 + Math.cos(a) * 17, y = BY - 44 - Math.sin(a) * 10; l.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3); if (i % 4 === 0) { l.fillStyle = '#ff8ac8'; l.fillRect(Math.round(x), Math.round(y) - 2, 2, 2); l.fillStyle = '#3f8a3e'; } }
    l.fillStyle = '#3f2631'; l.fillRect(X0 + 1, BY - 50, 30, 9); l.fillStyle = '#7ccf6a'; l.fillRect(X0 + 2, BY - 49, 28, 7);
    const word = 'JARDIM', F2 = { J: '001001001101111', R: '110101110101101', D: '110101101101110', I: '111010010010111', M: '101111111101101', A: '010101111101101' };
    l.fillStyle = '#16361c'; [...word].forEach((ch, k) => { const f = F2[ch]; for (let i = 0; i < 15; i++) if (f[i] === '1') l.fillRect(X0 + 4 + k * 4 + i % 3, BY - 48 + Math.floor(i / 3), 1, 1); });
    // fonte
    const FX = 2780 - cx; if (FX > -20 && FX < T.view.VW + 20) {
      l.fillStyle = '#8a8f9c'; l.fillRect(FX - 12, BY - 16, 24, 6); l.fillStyle = '#b8bdc8'; l.fillRect(FX - 11, BY - 16, 22, 1); l.fillRect(FX - 2, BY - 28, 4, 12);
      l.fillStyle = '#6fb8ff'; l.fillRect(FX - 10, BY - 15, 20, 3);
      for (let i = 0; i < 6; i++) { const k = ((t * 1.5 + i / 6) % 1), x = FX + (i % 2 ? 1 : -1) * k * 9, y = BY - 30 + k * k * 16 - k * 8; l.fillStyle = 'rgba(170,215,255,.85)'; l.fillRect(Math.round(x), Math.round(y), 1, 2); }
    }
  }

  // dicas do morador curioso (uma nova a cada conversa)
  const TIPS = [
    'Os Pokémon do PC sobem de nível lutando no Jardim, na Torre de Batalha e nos duelos. No nível certo, a evolução é de graça!',
    'Alguns Pokémon evoluem com pedras de evolução (compre no Market e use no PC) e outros só numa troca com outro jogador.',
    'O Jardim continua rodando mesmo com o site fechado. Quando você volta, aparece o relatório do que aconteceu.',
    'Ligue a poção automática no Jardim (botão de engrenagem): o time usa frutas e poções da Bolsa sozinho.',
    'Nos fins de semana o Jardim tem evento: um Pokémon raro aparece mais e os brilhantes ficam 4 vezes mais comuns.',
    'Toda espécie que passa pelo seu PC conta para as metas da Pokédex, mesmo se você soltar ou trocar depois.',
    'Não gostou de uma missão? Dá para trocar uma por dia e uma por semana.',
    'Os títulos das conquistas aparecem no seu perfil e nos rankings. Escolha o seu em Missões › Conquistas.',
    'Na Batalha de cartas, trocar de Pokémon ou usar item gasta o turno. Pense antes!',
    'Você pode mudar o céu do mapa no botão ⋯ lá em cima: automático, dia, tarde ou noite.'
  ];
  // ----- quem está perto (pessoa, porta ou placa)
  function target(){
    let best = null, bd = 99;
    for (const n of W.npcs) { const d = Math.abs(n.x - T.x); if (d < 13 && d < bd) { best = { n, x: n.x }; bd = d; } }
    for (const b of W.blds) { const d = Math.abs(b.x - T.x); if (d < 14 && d < bd) { best = { b, x: b.x }; bd = d; } }
    for (const sg of W.signs) { const d = Math.abs(sg.x - T.x); if (d < 9 && d < bd) { best = { sg, x: sg.x }; bd = d; } }
    return best;
  }
  function interact(){
    if (T.mode === 'cima') { cimaInteract(); return; }
    if (T.busy) return;
    if (T.dlg) { next(); return; }
    if (typeof Vil !== 'undefined' && !G.inside && Vil.near(T.x)) { T.face = 'rocketgruntf'; say(Vil.lines(), null, { q: 'Batalhar contra a Equipe Eclipse?', yes: 'BATALHAR', go: eclipse }); return; }
    const tg = target();
    if (!tg) { const pl = typeof Partner !== 'undefined' && !G.inside && Partner.talk(pzone(T.x)); if (pl) { T.face = null; say(pl); } return; }
    talkTo(tg);
  }
  function talkTo(tg){
    if (tg.sg) { say(tg.sg.lines); return; }
    if (tg.n) {
      const n = tg.n; T.face = n.face;
      if (n.guard) { say(ligaOpen() ? ['Você tem as 8 insígnias! A porta da Liga está aberta. Boa sorte!'] : [`A Liga só abre para quem tem as 8 insígnias. Você tem ${Gym.count}.`, 'Mas a rua continua: lá no fim fica o JARDIM.']); return; }
      if (n.gardener) { G.talk(); return; }
      if (n.tips) { T.tip = ((T.tip == null ? Math.floor(Math.random() * TIPS.length) : T.tip) + 1) % TIPS.length; say(['Sabia dessa?', TIPS[T.tip]]); return; }
      // v61: morador com pedido de hoje fala dele e leva para a aba PEDIDOS
      const rq = typeof Requests !== 'undefined' && Requests.forNpc(n.face);
      if (rq) { say([`${Requests.nameOf(n.face)}: ${Requests.text(rq)}`], null, { q: 'Ver o pedido?', yes: 'VER', go: () => open('pedidos') }); return; }
      if (n.go) { say(n.lines, null, { q: n.ask, yes: n.yes, go: () => open(n.go) }); return; }
      say(n.lines); return;
    }
    door(tg.b);
  }
  function door(b){
    if (b.gym) {
      const n = b.gym, gy = GYMS[n - 1], has = Gym.has(n);
      if (!Gym.isOpen(n)) { say([`${b.name} · ${gy.city}`, `A porta está trancada. Vença o Ginásio ${n - 1} (${GYMS[n - 2].city}) primeiro.`]); return; }
      T.face = gy.spr || null;
      say([`${b.name} · ${gy.city}`, `Líder ${gy.leader} · tipo ${TYPE_PT[gy.t]} · Insígnia ${gy.badge}${has ? ' (já é sua)' : ''}.`], null,
        { q: has ? 'Quer a revanche?' : 'Desafiar o líder?', yes: 'BATALHAR', go: () => open(() => { location.hash = 'ginasios'; setTimeout(() => Gym.challenge(n), 80); }) });
      return;
    }
    if (b.liga) {
      if (!ligaOpen()) { say(['LIGA POKÉMON', `A porta só abre com as 8 insígnias. Você tem ${Gym.count}.`]); return; }
      say(['LIGA POKÉMON', `Elite 4 e Campeã. ${League.titles ? `Você já foi campeão ${League.titles} ${League.titles > 1 ? 'vezes' : 'vez'}.` : 'Vença as 5 lutas seguidas para entrar no Hall da Fama.'}`], null,
        { q: 'Entrar na Liga?', yes: 'ENTRAR', go: () => open(() => { Gym.select(9); location.hash = 'ginasios'; }) });
      return;
    }
    if (b.centro) { G.center(); return; }
    T.face = b.face;
    say(b.lines, null, { q: b.ask, yes: b.yes, go: () => open(b.go) });
  }
  async function open(go){
    T.busy = true; T.keys = []; T.from = true;
    Music.blip(880, .06); setTimeout(() => Music.blip(1320, .08), 90);
    await dark(true);
    T.busy = false; T.back = true; save();
    if (typeof go === 'function') go(); else location.hash = go;
  }
  // v104: se o servidor não abrir a luta, a tela clareia e o motivo aparece no próprio mapa
  function eclipse(){ open(async () => { T.busy = true; let m; try { m = await Vil.fight(); } finally { T.busy = false; } if (m && T.active) { T.back = false; Music.fx('nope'); await dark(false); note(m, 'bad'); } }); }
  function goBack(){ location.hash = 'mapa'; }

  // ----- andar
  function update(dt, t){
    if (T.mode === 'cima') { cimaUpdate(dt, t); return; }
    T.moving = false; G.check();
    if (T.busy || T.dlg) return;
    let d = 0;
    if (T.auto != null) { d = Math.sign(T.auto - T.x); if (Math.abs(T.auto - T.x) < 1) { T.x = T.auto; T.auto = null; d = 0; T.dir = 3; if (G.inside) G.arrived(); } }
    else { const k = T.keys[T.keys.length - 1]; if (k === 2) d = -1; else if (k === 3) d = 1; }
    if (!d) return;
    if (G.inside && G.running && d > 0) return;              // durante as hordas não passa da marca
    if (d < 0 && T.x <= LADO_MIN && !G.running) { toTop(); return; }
    const sp = (T.run || T.auto != null ? RUN : SPEED) * dt, nx = Math.max(LADO_MIN - 2, Math.min(G.limit(), T.x + d * sp));
    T.dir = d < 0 ? 2 : 3;
    if (nx === T.x) { if (t - (T.bump || 0) > 400) { T.bump = t; Music.blip(130, .04); } return; }
    const moved = Math.abs(nx - T.x); T.x = nx; T.moving = true; T.dist += moved; T.acc += moved; T.dirty = true;
    if (T.acc >= STEP) { T.acc -= STEP; stepDone(); }
    G.check();
  }
  function stepDone(){
    T.walked++; if (T.cool > 0) T.cool--;
    if (typeof Partner !== 'undefined' && !G.inside) Partner.step(txt => note(txt, 'item'));
    if (T.walked % WALK_EGG === 0) Egg.step('walk').then(r => { if (r && r.gained) pop(`+1 PASSO NO OVO (${r.steps}/${r.goal})`); hud(); }).catch(() => {});
    if (T.mode === 'cima' ? inGrassTop() : inGrass(T.x)) { Music.blip(220 + Math.random() * 60, .03); if (T.mode !== 'cima') G.rust = T.x >> 4; if (T.cool <= 0 && T.auto == null && Math.random() < .09) { encounter(); return; } }
    hud(); scheduleSave();
  }
  // grama alta: o servidor sorteia. Item = aviso no topo; Pokémon = direto para a tela de captura
  async function encounter(){
    T.busy = true; T.keys = [];
    const req = Safari.mapEncounter().catch(() => ({ none: 'Sem conexão com o servidor. Tente de novo.' }));
    Music.fx('rustle');
    const r = await req;
    if (!T.active) { T.busy = false; return; }
    if (!r.species) { T.cool = r.item ? 6 : 3; T.busy = false; hud(); if (r.item) { note(r.text, 'item'); Music.fx('item'); } else if (r.none) note(r.none, 'warn'); return; }
    T.bang = performance.now(); Music.blip(880, .06); setTimeout(() => Music.blip(1175, .12), 100);
    await wait(650);
    if (!T.active) { T.busy = false; return; }
    await fade(3);
    T.cool = 4; save(); T.busy = false; T.from = true;
    location.hash = 'captura';
  }
  function note(txt, kind){
    let n = $('#twnote'); if (!n) { n = document.createElement('div'); n.id = 'twnote'; n.setAttribute('role', 'status'); n.setAttribute('aria-live', 'polite'); $('.tw-stage').appendChild(n); }
    n.className = 'tw-note ' + (kind || ''); n.textContent = txt; n.classList.remove('show'); void n.offsetWidth; n.classList.add('show');
    clearTimeout(note.t); note.t = setTimeout(() => n.classList.remove('show'), 2800);
  }
  async function fade(n = 1){
    const f = $('#twflash'); f.style.background = '#fff'; if (reduced) { await wait(250); return; }
    f.hidden = false;
    for (let i = 0; i < n; i++) await f.animate([{ opacity: 0 }, { opacity: n > 1 ? .95 : 1 }, { opacity: n > 1 ? 0 : 1 }], { duration: n > 1 ? 260 : 380, fill: 'forwards' }).finished;
    setTimeout(() => { f.hidden = true; f.getAnimations().forEach(a => a.cancel()); }, 400);
  }
  async function dark(on){
    const f = $('#twflash'); f.style.background = '#000'; f.getAnimations().forEach(a => a.cancel());
    f.hidden = false; f.style.opacity = on ? 0 : 1;
    if (!reduced) await f.animate([{ opacity: on ? 0 : 1 }, { opacity: on ? 1 : 0 }], { duration: 260, fill: 'forwards' }).finished;
    f.getAnimations().forEach(a => a.cancel()); f.style.opacity = on ? 1 : 0; if (!on) f.hidden = true;
  }

  // ----- conversa (a última fala pode ter uma pergunta SIM / NÃO)
  function say(lines, done, ask){ T.keys = []; T.dlg = { lines: lines.slice(), i: 0, done, ask, sel: 0, face: T.face || null }; T.face = null; if (ask) T.dlg.lines.push(ask.q); paintDlg(); Music.blip(990, .03); }
  function paintDlg(){
    const d = T.dlg; if (!d) { showMsg(null); return; }
    const last = d.i === d.lines.length - 1;
    if (last && d.ask) { const m = $('#twmsg'); m.hidden = false; m.classList.toggle('has-face', !!d.face);
      m.classList.toggle('has-me', !!meFace()); m.innerHTML = `${faceImg(d.face)}${meFace()}${esc(d.lines[d.i])}<span class="tw-ask"><button data-yes="1" class="${d.sel === 0 ? 'on' : ''}">▶ ${esc(d.ask.yes || 'SIM')}</button><button data-yes="0" class="${d.sel === 1 ? 'on' : ''}">▶ ${esc(d.ask.no || 'NÃO')}</button></span>`; return; }
    showMsg(d.lines[d.i], !last, d.face);
  }
  const faceImg = f => f && SPR.trainerImg ? `<span class="tw-face">${SPR.trainerImg(f)}</span>` : '';
  // v42: rosto do seu personagem à direita quando o diálogo pede a sua resposta
  const meFace = () => Rank.me && isPhotoAv(Rank.me.avatar) ? `<span class="tw-face tw-me">${avatarFace(Rank.me.avatar, '', Rank.me.nickname || '')}</span>` : '';
  function showMsg(txt, more, face){ const m = $('#twmsg'); m.hidden = !txt; m.classList.toggle('has-face', !!(txt && face)); m.classList.remove('has-me'); if (txt) m.innerHTML = `${txt && face ? faceImg(face) : ''}${esc(txt)}${more ? ' <b class="tw-more">▼</b>' : ''}`; }
  function next(yes){
    const d = T.dlg; if (!d) return;
    const last = d.i === d.lines.length - 1;
    if (last && d.ask) { const ok = yes != null ? yes : d.sel === 0; T.dlg = null; showMsg(null); Music.blip(ok ? 1320 : 440, .05); if (ok) d.ask.go(); else if (d.ask.no_go) d.ask.no_go(); else if (d.done) d.done(); return; }
    d.i++; if (d.i < d.lines.length) { paintDlg(); Music.blip(990, .03); return; }
    T.dlg = null; showMsg(null); if (d.done) d.done();
  }
  function choose(k){ const d = T.dlg; if (!d || !d.ask || d.i !== d.lines.length - 1) return false; d.sel = k; Music.blip(660, .03); paintDlg(); return true; }
  function pop(txt){ T.pop = { txt, t: performance.now() }; }

  // ======================================================================= JARDIM (captura idle)
  // O banco decide tudo (pokehub_garden_*): o site só mostra a horda, a batalha golpe a golpe e as bolas.
  const G = (() => {
    const g = { inside: false, st: null, running: false, cancel: false, skew: 0, hp: [], slot: -1, wild: null, ball: null, rust: -1, el: null, loading: false, told: false };
    const ms = v => reduced ? Math.min(v, 120) : v;
    const sleep = async v => { const end = performance.now() + v; while (performance.now() < end) { if (!alive()) return false; await wait(Math.min(120, end - performance.now())); } return alive(); };
    const alive = () => T.active && g.inside && !g.cancel;
    const now = () => Date.now() + g.skew;
    const total = st => st ? st.balls + st.great + st.ultra : 0;
    const rpc = (fn) => Rank.rpc(fn, ids());
    // ---- DOM: placar, time e os dois Pokémon (GIFs 2D animados do PokeAnim por cima do canvas)
    function dom(){
      if (g.el) return g.el;
      const el = document.createElement('div'); el.className = 'gd'; el.id = 'twgd'; el.hidden = true;
      el.innerHTML = `<div class="gd-hud" aria-live="polite"><b class="gd-t">JARDIM</b><span class="gd-time"></span><span class="gd-balls"></span><span class="gd-info"></span>
          <button class="gd-cfg" type="button" aria-label="Poção automática e itens" title="Poção automática">⚙</button><button class="gd-exit" type="button">◀ Sair</button></div>
        <div class="gd-ev" hidden></div>
        <div class="gd-panel" hidden role="dialog" aria-modal="false"></div>
        <div class="gd-team" aria-label="Seu time"></div>
        <div class="gd-mon gd-you"><div class="gd-bar"><i></i></div><div class="gd-body"><img alt=""></div></div>
        <div class="gd-mon gd-wild"><div class="gd-name"></div><div class="gd-bar"><i></i></div><div class="gd-body"><img alt=""></div></div>
        <div class="gd-fx"></div><div class="gd-log" aria-live="polite"></div>`;
      $('.tw-stage').appendChild(el);
      el.querySelector('.gd-exit').addEventListener('click', () => { leaveGarden(); });
      el.querySelector('.gd-cfg').addEventListener('click', () => { const pn = q('.gd-panel'); if (!pn.hidden && pn.dataset.k === 'cfg') closePanel(); else settings(); });
      el.querySelector('.gd-panel').addEventListener('click', panelClick);
      el.querySelector('.gd-panel').addEventListener('input', e => { if (e.target.name === 'at') { const o = q('.gd-at b'); if (o) o.textContent = e.target.value + '%'; } });
      el.querySelector('.gd-panel').addEventListener('change', e => { if (e.target.name === 'auto' || e.target.name === 'at') saveSettings(); });
      return (g.el = el);
    }
    const q = s => dom().querySelector(s);
    function paint(){
      const st = g.st; if (!st) return;
      const el = dom();
      const left = st.active ? Math.max(0, Date.parse(st.ends_at) - now()) : 0, hh = Math.floor(left / 36e5), mm = Math.floor(left / 6e4) % 60, ss = Math.floor(left / 1e3) % 60;
      q('.gd-time').textContent = st.active ? `${hh}h ${String(mm).padStart(2, '0')}m ${String(ss).padStart(2, '0')}s` : st.ended_at ? 'EVENTO ENCERRADO' : 'PARADO';
      q('.gd-balls').innerHTML = `<i class="gb"></i>${st.balls}${st.great ? ` <i class="gb great"></i>${st.great}` : ''}${st.ultra ? ` <i class="gb ultra"></i>${st.ultra}` : ''}`;
      q('.gd-info').textContent = `HORDA ${st.wave} · ${st.caught} CAPTURADO${st.caught === 1 ? '' : 'S'}`;
      const sp = st.species && st.species.length ? st.species : st.team_species || [];
      const hp = g.hp.length ? g.hp : st.hp && st.hp.length ? st.hp : sp.map(() => 100);
      const lv = st.levels || [];
      q('.gd-team').innerHTML = sp.map((id, i) => `<span class="gt${hp[i] <= 0 ? ' ko' : ''}${i === g.slot ? ' on' : ''}" title="${esc(nm(id))}${lv[i] != null ? ' · Nv. ' + lv[i] : ''}: ${hp[i]}%">${lv[i] != null ? `<em>${lv[i]}</em>` : ''}<img src="${(st.shiny && st.shiny[i] && S.shiny[id]) || S.front[id] || ''}" alt="${esc(nm(id))}"><b style="--hp:${hp[i]}%" class="${hp[i] < 25 ? 'red' : hp[i] < 50 ? 'yel' : ''}"></b></span>`).join('');
      el.classList.toggle('fainted', !!st.fainted);
      const ev = st.event, eb = q('.gd-ev');
      if (ev && ev.active && ev.species) { const sid = [].concat(ev.species)[0];
        if (eb.dataset.sid !== String(sid)) { eb.dataset.sid = sid; eb.innerHTML = `<img src="${S.front[sid] || ''}" alt=""><span><b>EVENTO</b>${esc(nm(sid))} · brilho 1/${ev.shiny_in}</span>`; }
        eb.hidden = false; } else eb.hidden = true;
      q('.gd-cfg').classList.toggle('on', !!st.auto_potion);
    }
    // ---- painel: relatório de quando você estava fora e ajustes da poção automática
    const ITN = { oran: 'Fruta Oran', sitrus: 'Fruta Sitrus', potion: 'Poção', superpotion: 'Superpoção', revive: 'Reviver' };
    function openPanel(k, html){ const pn = q('.gd-panel'); pn.dataset.k = k; pn.innerHTML = html; pn.hidden = false; const f = pn.querySelector('button,input'); if (f && !matchMedia('(pointer:coarse)').matches) setTimeout(() => f.focus(), 30); }
    function closePanel(){ const pn = g.el && q('.gd-panel'); if (pn) { pn.hidden = true; pn.innerHTML = ''; pn.dataset.k = ''; } }
    function settings(){
      const st = g.st; if (!st || !online()) { log('Entre com o seu perfil para usar a poção automática.'); return; }
      const b = st.bag || {}, at = st.potion_at || 40;
      Music.blip(880, .04);
      openPanel('cfg', `<h3>POÇÃO AUTOMÁTICA</h3>
        <label class="gd-sw"><input type="checkbox" name="auto"${st.auto_potion ? ' checked' : ''}><span>Usar itens da Bolsa sozinho</span></label>
        <label class="gd-at">Curar quando o PS ficar abaixo de <b>${at}%</b><input type="range" name="at" min="10" max="90" step="5" value="${at}"></label>
        <p>Antes de cada horda, o Pokémon mais ferido abaixo do limite usa o item mais fraco que tiver (Oran, Sitrus, Poção, Superpoção). Se o time todo desmaiar, um Reviver levanta o primeiro com metade do PS.</p>
        <div class="gd-bag">${Object.keys(ITN).map(k => `<span><b>${b[k] || 0}</b>${ITN[k]}</span>`).join('')}</div>
        <p class="gd-small">Itens usados neste evento: ${st.potions_used || 0}. Compre mais itens no Market.</p>
        <div class="gd-pbtn"><button class="gd-btn" data-p="close">OK</button></div>`);
    }
    async function saveSettings(){
      const pn = q('.gd-panel'), a = pn.querySelector('[name=auto]'), r = pn.querySelector('[name=at]'); if (!a || !r) return;
      try { const st = one(await Rank.rpc('pokehub_garden_settings', { ...ids(), p_auto: a.checked, p_at: +r.value })); if (st) { g.st.auto_potion = st.auto_potion; g.st.potion_at = st.potion_at; } Music.blip(1320, .04); paint(); }
      catch (e) { log(/function|404|PGRST202/i.test(e.message) ? 'O servidor ainda não tem a poção automática (migração 0022).' : 'Sem conexão. A configuração não foi salva.'); }
    }
    function away(a){
      if (!a || !a.waves) return;
      const mins = Math.max(1, Math.round((Date.parse(a.to) - Date.parse(a.from)) / 6e4)), dur = mins >= 60 ? `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m` : `${mins} min`;
      const caught = a.caught || [], more = (a.n_caught || 0) - caught.length;
      const end = a.fainted ? 'O time todo desmaiou. Cure no Centro Pokémon para continuar.' : a.ended === 'sem_bolas' ? 'As Poké Bolas acabaram e o evento terminou.' : a.ended ? 'O evento de 12 horas terminou.' : 'O evento continua!';
      Music.fx('catch');
      openPanel('away', `<h3>ENQUANTO VOCÊ ESTAVA FORA</h3><p class="gd-small">${dur} de Jardim no automático</p>
        <div class="gd-stats"><span><b>${a.waves}</b>hordas</span><span><b>${a.wins}</b>vitórias</span><span><b>${a.n_caught || 0}</b>capturados</span><span><b>${a.balls}</b>bolas usadas</span><span><b>${a.potions}</b>itens usados</span><span><b>+${a.xp}</b>XP por Pokémon</span></div>
        ${caught.length ? `<div class="gd-caught">${caught.map(c => `<img src="${(c.shiny && S.shiny[c.species]) || S.front[c.species] || ''}" alt="${esc(nm(c.species))}" title="${esc(nm(c.species))}${c.shiny ? ' ★' : ''}${c.new ? ' (novo!)' : ''}" class="${c.shiny ? 'sh' : ''}${c.new ? ' new' : ''}">`).join('')}${more > 0 ? `<i>+${more}</i>` : ''}</div>` : '<p>Nenhuma captura desta vez.</p>'}
        <p>${end}</p><div class="gd-pbtn">${a.ended === 'sem_bolas' ? '<button class="gd-btn" data-p="buy">Comprar bolas</button>' : ''}<button class="gd-btn" data-p="close">OK</button></div>`);
      for (const c of caught) if (c.id) { try { Safari.addCatch({ id: c.id, species: c.species, shiny: !!c.shiny, nickname: null, friendship: 0, caught_at: new Date().toISOString() }); } catch (e) {} }
    }
    function panelClick(e){
      const b = e.target.closest('[data-p]'); if (!b) return;
      const k = b.dataset.p, was = q('.gd-panel').dataset.k;
      closePanel();
      if (k === 'buy') offerBuy();
      else if (was === 'away' && g.st && g.st.active && !g.st.fainted && !g.running) T.auto = GSPOT;
      else if (was === 'away' && g.st && g.st.fainted) faintedMsg();
      else if (was === 'away' && g.st && !g.st.active) talk();
    }
    // ---- comprar Poké Bolas com PokéMoedas sem sair do Jardim
    function offerBuy(){
      const st = g.st || {}, coins = st.coins != null ? st.coins : 0, room = Math.max(0, Stock.cap('balls') - total(st)), qty = Math.min(10, room, Math.floor(coins / 20));
      T.face = 'pokemonrangerf';
      if (!room) { say([`A sua bolsa de Poké Bolas está cheia (${Stock.cap('balls')}).`]); return; }
      if (qty <= 0) { say([`Você tem ${coins} PokéMoedas e cada Poké Bola custa 20. Ganhe moedas nas missões, na Batalha ou no Quem é esse Pokémon?.`]); return; }
      say([`Posso te vender Poké Bolas aqui mesmo. Você tem ${coins} PokéMoedas.`], null, { q: `Comprar ${qty} Poké Bolas por ${qty * 20} moedas?`, yes: 'COMPRAR', go: () => buy(qty) });
    }
    async function buy(qty){
      T.busy = true;
      try {
        const r = one(await Rank.rpc('pokehub_market_buy', { ...ids(), p_ball: 'poke', p_qty: qty }));
        try { Safari.applyBag(r.balls, r.great, r.ultra, r.refill_at, r.server_now); Market.setCoins(r.coins); } catch (e) {}
        Object.assign(g.st, { balls: r.balls, great: r.great, ultra: r.ultra, coins: r.coins }); paint();
        T.busy = false; Music.fx('item');
        say([`Pronto! Agora você tem ${total(g.st)} Poké Bolas.`], null, g.st.active ? null : { q: 'Começar um evento agora?', yes: 'COMEÇAR', go: start });
      } catch (e) { T.busy = false; T.face = 'pokemonrangerf'; say([/insuficientes/.test(e.message) ? 'PokéMoedas insuficientes.' : /cheia|limite/.test(e.message) ? 'A sua bolsa está cheia.' : 'Sem conexão com o servidor. Nada foi cobrado.']); }
    }
    // posiciona os Pokémon do DOM no lugar certo do mundo (chamado a cada quadro)
    function place(){
      if (!g.el || g.el.hidden || !T.view) return;
      const cv = $('#twcv'), k = cv.clientWidth / cv.width * T.s, V = T.view, box = Math.round(42 * k);
      for (const [sel, wx] of [['.gd-you', GYOU], ['.gd-wild', GWILD]]) {
        const m = g.el.querySelector(sel); m.style.width = m.style.height = box + 'px';
        m.style.left = Math.round((wx - V.cx) * k - box / 2) + 'px'; m.style.top = Math.round((V.BY + 2) * k - box) + 'px';
      }
      g.k = k;
    }
    const scr = (wx, wy) => ({ x: (wx - T.view.cx) * g.k, y: wy * g.k });
    function setMon(sel, id, shiny){
      const img = q(sel + ' img'), m = q(sel);
      if (!id) { m.classList.remove('show'); PokeAnim.reset(img); img.removeAttribute('src'); return; }
      m.classList.add('show');
      img.src = (shiny && S.shiny[id]) || S.front[id] || ''; img.alt = nm(id);
      PokeAnim.attach(img, id, { shiny: !!shiny });
    }
    function bar(sel, v){ const b = q(sel + ' .gd-bar i'); b.style.width = Math.max(0, v) + '%'; b.className = v < 25 ? 'red' : v < 50 ? 'yel' : ''; }
    function log(txt){ const L = q('.gd-log'); L.textContent = txt; L.classList.remove('show'); void L.offsetWidth; L.classList.add('show'); }
    function float(wx, txt, cls){
      if (!g.k) return; const p = scr(wx, T.view.BY - 46), d = document.createElement('span');
      d.className = 'gd-pop ' + (cls || ''); d.textContent = txt; d.style.left = Math.round(p.x) + 'px'; d.style.top = Math.round(p.y) + 'px';
      q('.gd-fx').appendChild(d); setTimeout(() => d.remove(), 1100);
    }
    const anim = (sel, frames, dur) => { const b = q(sel + ' .gd-body'); if (reduced) return Promise.resolve(); return b.animate(frames, { duration: dur, easing: 'steps(6,end)' }).finished.catch(() => {}); };
    const px = n => Math.round(n * (g.k || 3)) + 'px';
    // ---- entrar / sair
    async function enterZone(){
      g.inside = true; g.cancel = false; dom().hidden = false; document.body.classList.add('in-garden');
      if (!online()) { paintOffline(); T.face = 'pokemonrangerf'; say(['JARDIM', 'O Jardim usa o seu time de batalha, que fica salvo na sua conta. Entre com o seu perfil (com internet) para jogar.']); return; }
      await load();
      if (!g.inside) return;
      if (!g.st) { log('Sem conexão com o servidor.'); return; }
      if (g.st.away && g.st.away.waves) return;                 // o relatório fica aberto; o OK decide o próximo passo
      if (g.st.active && !g.st.fainted) { T.auto = GSPOT; log('O evento continua! Indo para o gramado...'); return; }
      if (g.st.active && g.st.fainted) { faintedMsg(); return; }
      if (!g.told) { g.told = true; talk(); }
    }
    function paintOffline(){ g.st = { active: false, balls: 0, great: 0, ultra: 0, wave: 0, caught: 0, species: [], hp: [] }; paint(); }
    function leaveZone(){
      closePanel();
      g.inside = false; g.cancel = true; g.told = false; document.body.classList.remove('in-garden');
      if (g.el) { g.el.hidden = true; setMon('.gd-you', 0); setMon('.gd-wild', 0); }
      g.ball = null; g.slot = -1;
    }
    function leaveGarden(){ if (T.dlg) { T.dlg = null; showMsg(null); } g.cancel = true; T.auto = GX0 - 40; }
    function check(){ const z = T.x >= GX0 - 2; if (z && !g.inside) enterZone(); else if (!z && g.inside) leaveZone(); }
    const limit = () => g.inside && g.running ? GSPOT : g.st && g.st.active && !g.st.fainted ? GSPOT + 14 : MAPW - 40;
    async function load(){
      if (g.loading) return; g.loading = true;
      try { apply(one(await rpc('pokehub_garden_state'))); }
      catch (e) { console.warn('jardim', e.message); if (/pokehub_garden_state|function|404/i.test(e.message)) note('O Jardim precisa da migração 0019 no banco.', 'warn'); }
      finally { g.loading = false; }
    }
    function apply(st, fresh = true){
      if (!st) return; g.st = st; if (fresh) g.skew = Date.parse(st.server_now) - Date.now(); g.hp = (st.hp || []).slice();
      try { Safari.applyBag(st.balls, st.great, st.ultra, st.refill_at, st.server_now); } catch (e) {}
      if (st.coins != null) { try { Market.setCoins(st.coins); } catch (e) {} }
      paint();
      if (st.away && g.inside) away(st.away);
    }
    // ---- conversa com a jardineira (começar o evento)
    function talk(){
      T.face = 'pokemonrangerf';
      if (!online()) { say(['O Jardim usa o seu time de batalha, que fica na sua conta. Entre com o seu perfil para jogar.']); return; }
      const st = g.st; if (!st) { load().then(() => g.st && talk()); return; }
      if (st.active && !st.fainted) { say(['O evento está correndo! Fique no gramado e o seu time batalha sozinho.', `Faltam ${q('.gd-time').textContent}. Seus Pokémon capturados vão direto para o PC.`]); return; }
      if (st.active && st.fainted) { faintedMsg(); return; }
      const intro = ['Bem-vindo ao JARDIM! Aqui aparecem hordas de Pokémon selvagens, um de cada vez.', 'O seu time de batalha luta sozinho. Vencendo, você lança até 3 Poké Bolas automaticamente e quem for pego vai para o PC.', 'O evento dura 12 horas ou até as suas Poké Bolas acabarem. Se o time todo desmaiar, cure no Centro Pokémon e volte.'];
      if (st.ended_at && st.wave) intro.unshift(`Último evento: ${st.wave} hordas, ${st.caught} capturado${st.caught === 1 ? '' : 's'} (${st.end_reason === 'sem_bolas' ? 'as Poké Bolas acabaram' : 'as 12 horas passaram'}).`);
      if (!st.has_team) { say([...intro, 'Mas você ainda não tem um time de batalha! Monte um com 5 Pokémon do seu PC na Batalha contra amigos.'], null, { q: 'Montar o time agora?', yes: 'MONTAR', go: () => open('amigos') }); return; }
      const ev = st.event;
      if (ev && ev.active && ev.species) intro.push(`É fim de semana: ${nm([].concat(ev.species)[0])} aparece no gramado e os brilhantes estão 4 vezes mais comuns!`);
      if (total(st) <= 0) { say([...intro, st.refill_at ? `Suas Poké Bolas acabaram. Novas em ${Safari.fmt(Date.parse(st.refill_at) - now())}.` : 'Suas Poké Bolas acabaram.'], null, { q: 'Comprar Poké Bolas com PokéMoedas?', yes: 'COMPRAR', go: offerBuy }); return; }
      say(intro, null, { q: `Começar o evento? (${total(st)} bolas)`, yes: 'COMEÇAR', go: start });
    }
    async function start(){
      T.busy = true;
      try { apply(one(await rpc('pokehub_garden_start'))); }
      catch (e) { T.busy = false; const m = String(e.message || ''); T.face = 'pokemonrangerf'; say([/sem time/.test(m) ? 'Você precisa de um time de 5 Pokémon na Batalha contra amigos.' : /sem bolas/.test(m) ? 'Suas Poké Bolas acabaram.' : 'Sem conexão com o servidor. Tente de novo.']); return; }
      T.busy = false; Music.fx('item'); log('O evento começou! 12 horas no relógio.');
      T.auto = GSPOT;
    }
    function arrived(){ if (g.st && g.st.active && !g.st.fainted && !g.running) run(); }
    function faintedMsg(){ T.face = 'pokemonrangerf'; say(['Seu time todo desmaiou!', 'Leve os seus Pokémon ao CENTRO POKÉMON (um pouco para trás, à esquerda) para curar. Depois é só voltar: o evento continua.']); }
    // ---- Centro Pokémon
    function center(){
      T.face = 'nurse';
      if (!online()) { say(['Bem-vindo ao Centro Pokémon!', 'Aqui eu curo o time que luta no Jardim. Entre com o seu perfil para usar.']); return; }
      say(['Bem-vindo ao Centro Pokémon!', 'Aqui eu curo e revivo o time que luta no Jardim. Se você trocou o time na Batalha contra amigos, ele entra agora.'], null, { q: 'Curar os seus Pokémon?', yes: 'CURAR', go: heal });
    }
    async function heal(){
      T.busy = true;
      try {
        const st = one(await rpc('pokehub_garden_heal'));
        await dark(true); Music.fx('pc'); await wait(ms(500)); await dark(false);
        apply(st);
        T.busy = false; T.face = 'nurse';
        say(['Prontinho! Seus Pokémon estão em plena forma.', st.active ? 'O evento do Jardim continua. Boa sorte!' : 'Volte sempre!']);
      } catch (e) { T.busy = false; say(['Sem conexão com o servidor. Tente de novo.']); }
    }
    // ---- as hordas
    async function run(){
      if (g.running) return; g.running = true; g.cancel = false;
      try {
        while (alive()) {
          const st = g.st; if (!st || !st.active || st.fainted) break;
          const gap = st.last_wave ? Date.parse(st.last_wave) + 8300 - now() : 400;
          if (gap > 0 && !(await sleep(gap))) break;
          let r;
          try { r = one(await rpc('pokehub_garden_wave')); }
          catch (e) {
            const m = String(e.message || '');
            if (/calma/.test(m)) { if (!(await sleep(1500))) break; continue; }
            await load();
            if (/desmaiado/.test(m)) { faintedMsg(); break; }
            if (/sem evento/.test(m)) { ended(); break; }
            log('Sem conexão. Tentando de novo...'); if (!(await sleep(5000))) break; continue;
          }
          if (!r) break;
          // o resultado já vale: PC e bolas atualizam na hora, mesmo que o treinador saia no meio da animação
          if (r.caught && r.catch_id) { try { Safari.addCatch({ id: r.catch_id, species: r.wild.species, shiny: !!r.wild.shiny, nickname: null, friendship: 0, caught_at: new Date().toISOString() }); } catch (e) {} }
          const st2 = r.state; g.skew = Date.parse(st2.server_now) - Date.now(); try { Safari.applyBag(st2.balls, st2.great, st2.ultra, st2.refill_at, st2.server_now); } catch (e) {}
          if (!r.wild) { apply(st2); ended(); break; }
          await play(r);
          apply(st2, false);
          if (st2.fainted) { log('O seu time desmaiou! Vá ao Centro Pokémon.'); Music.fx('escape'); if (alive()) faintedMsg(); break; }
          if (!st2.active) { if (alive()) ended(); break; }
        }
      } finally { g.running = false; g.slot = -1; if (g.el) setMon('.gd-wild', 0); paint(); }
    }
    function ended(){
      const st = g.st || {}; T.face = 'pokemonrangerf'; Music.fx('item');
      say([`Fim do evento! ${st.end_reason === 'sem_bolas' ? 'Suas Poké Bolas acabaram.' : 'As 12 horas passaram.'}`, `Hordas: ${st.wave || 0} · vitórias: ${st.wins || 0} · capturados: ${st.caught || 0}. Os capturados já estão no PC.`],
        null, st.end_reason === 'sem_bolas' ? { q: 'Comprar mais Poké Bolas com PokéMoedas?', yes: 'COMPRAR', go: offerBuy } : null);
    }
    // uma horda: o selvagem chega, a luta acontece golpe a golpe (registro do banco), depois as bolas
    async function play(r){
      const w = r.wild, wn = nm(w.species);
      g.hp = (g.st.hp || []).slice();
      const first = r.log.length ? r.log[0].s : g.hp.findIndex(v => v > 0);
      if (first !== g.slot) { g.slot = first; setMon('.gd-you', g.st.species[first], g.st.shiny[first]); }
      bar('.gd-you', g.hp[g.slot]); paint();
      q('.gd-wild .gd-name').textContent = `${wn}${w.shiny ? ' ★' : ''}`;
      bar('.gd-wild', 100); const wb = q('.gd-wild .gd-body'); wb.style.opacity = '0'; wb.style.transform = '';
      for (const p of (r.potions || []).filter(p => !p.after)) {
        if (!alive()) return;
        if (p.s !== g.slot && g.hp[p.s] > 0) { g.slot = p.s; setMon('.gd-you', g.st.species[p.s], g.st.shiny[p.s]); }
        g.hp[p.s] = p.hp; if (p.s === g.slot) bar('.gd-you', p.hp); paint();
        Music.fx('item'); log(`${nm(g.st.species[p.s])} usou ${ITN[p.item] || p.item}!`); float(GYOU, `+PS`, 'heal'); burst(GYOU, '#7cf09a', 6);
        await sleep(ms(700));
      }
      setMon('.gd-wild', w.species, w.shiny);
      await Promise.race([PokeAnim.ready(q('.gd-wild img')), wait(3000)]);
      const ent = anim('.gd-wild', [{ transform: `translateX(${px(70)})`, opacity: 0 }, { transform: 'none', opacity: 1 }], ms(700));
      wb.style.opacity = '';
      Music.fx('rustle'); log(`Um ${wn}${w.shiny ? ' BRILHANTE' : ''} selvagem apareceu!${w.event ? ' (EVENTO)' : ''}`); if (w.shiny) { Music.fx('shiny'); burst(GWILD, '#ffe27a', 14); }
      await ent; if (!alive()) return;
      await sleep(ms(350));
      for (const e of r.log) {
        if (!alive()) return;
        if (e.a === 'y') {
          if (e.s !== g.slot) { g.slot = e.s; setMon('.gd-you', g.st.species[e.s], g.st.shiny[e.s]); bar('.gd-you', g.hp[e.s]); paint(); log(`Vai, ${nm(g.st.species[e.s])}!`); Music.fx('pop');
            await anim('.gd-you', [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], ms(380)); await sleep(ms(250)); }
          await anim('.gd-you', [{ transform: 'none' }, { transform: `translateX(${px(10)})` }, { transform: 'none' }], ms(260));
          hit('.gd-wild', GWILD, e); bar('.gd-wild', e.hp);
        } else {
          await anim('.gd-wild', [{ transform: 'none' }, { transform: `translateX(${px(-10)})` }, { transform: 'none' }], ms(260));
          hit('.gd-you', GYOU, e); g.hp[e.s] = e.hp; bar('.gd-you', e.hp); paint();
          if (e.hp <= 0) { await sleep(ms(300)); log(`${nm(g.st.species[e.s])} desmaiou!`); Music.fx('escape'); await anim('.gd-you', [{ transform: 'none', opacity: 1 }, { transform: `translateY(${px(14)})`, opacity: 0 }], ms(500)); q('.gd-you').classList.remove('show'); }
        }
        if (!(await sleep(ms(520)))) return;
      }
      if (r.won) {
        log(`${wn} foi derrotado!${r.xp ? ` +${r.xp} XP para o time` : ''}`);
        await anim('.gd-wild', [{ transform: 'none' }, { transform: `translateY(${px(3)}) scaleY(.9)` }], ms(300)); q('.gd-wild .gd-body').style.transform = `translateY(${px(3)}) scaleY(.9)`;
        if (!r.tries.length) { log('Sem Poké Bolas para lançar...'); await sleep(ms(700)); }
        for (const tr of r.tries) { if (!alive()) return; await throwBall(tr, w, wn); if (tr.ok) break; }
        q('.gd-wild .gd-body').style.transform = '';
        if (!r.caught && alive()) { log(`${wn} fugiu!`); await anim('.gd-wild', [{ transform: 'none', opacity: 1 }, { transform: `translateX(${px(90)})`, opacity: 0 }], ms(600)); }
      } else if (r.fled) {
        log(`${wn} cansou da luta e fugiu!`); await anim('.gd-wild', [{ transform: 'none', opacity: 1 }, { transform: `translateX(${px(90)})`, opacity: 0 }], ms(600));
      } else {
        log(`${wn} venceu o seu time...`); await anim('.gd-wild', [{ transform: 'none' }, { transform: `translateY(${px(-6)})` }, { transform: 'none' }], ms(400));
        const rv = (r.potions || []).find(p => p.after);
        if (rv && alive()) { await sleep(ms(500)); Music.fx('item'); log(`Reviver! ${nm(g.st.species[rv.s])} voltou com metade do PS.`); burst(GYOU, '#ffd34d', 10); await sleep(ms(900)); }
      }
      setMon('.gd-wild', 0);
    }
    function hit(sel, wx, e){
      Music.blip(e.e > 1 ? 160 : 220, .05);
      anim(sel, [{ opacity: 1 }, { opacity: .1 }, { opacity: 1 }, { opacity: .1 }, { opacity: 1 }], ms(360));
      float(wx, `-${e.d}`, e.c ? 'crit' : '');
      if (e.c) setTimeout(() => float(wx, 'CRÍTICO!', 'crit small'), 160);
      if (e.e > 1) setTimeout(() => float(wx, 'SUPER EFETIVO!', 'sup small'), 260); else if (e.e < 1) setTimeout(() => float(wx, 'NÃO MUITO EFETIVO', 'weak small'), 260);
      burst(wx, e.e > 1 ? '#ffd34d' : '#ffffff', e.c ? 8 : 4);
    }
    function burst(wx, col, n){ const BY = T.view ? T.view.BY : 150; for (let i = 0; i < n; i++) add({ k: 'spark', x: wx + (Math.random() - .5) * 16, y: BY - 18 - Math.random() * 16, vx: (Math.random() - .5) * 70, vy: -30 - Math.random() * 50, g: 160, life: .5 + Math.random() * .3, col, sz: Math.random() < .3 ? 2 : 1 }); }
    // ---- Poké Bola em pixel art (no canvas): arco, suga o Pokémon, cai, balança e fecha ou estoura
    const tween = (dur, f) => new Promise(res => { const t0 = performance.now(); const step = () => { if (!alive()) return res(false); const k = Math.min(1, (performance.now() - t0) / Math.max(1, dur)); f(k); if (k < 1) requestAnimationFrame(step); else res(true); }; requestAnimationFrame(step); });
    async function throwBall(tr, w, wn){
      const BY = T.view.BY, kind = tr.ball;
      log(`${tr.ball === 'great' ? 'Great Ball' : tr.ball === 'ultra' ? 'Ultra Ball' : 'Poké Bola'}, vai!`);
      T.throwT = performance.now(); Music.fx('throw');
      const x0 = T.x + 6, y0 = BY - 16, x1 = GWILD - 2, y1 = BY - 24;
      g.ball = { kind, x: x0, y: y0, rot: 0, open: false };
      if (!(await tween(ms(520), k => { g.ball.x = x0 + (x1 - x0) * k; g.ball.y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 26; g.ball.rot = Math.floor(k * 8); }))) return;
      g.ball.open = true; Music.fx('pop'); burst(x1, '#ffffff', 8);
      await anim('.gd-wild', [{ transform: 'none', opacity: 1, filter: 'none' }, { transform: 'scale(.15)', opacity: 0, filter: 'brightness(0) invert(35%) sepia(1) saturate(30) hue-rotate(-40deg)' }], ms(320));
      q('.gd-wild').classList.add('in-ball');
      g.ball.open = false;
      if (!(await tween(ms(300), k => { g.ball.y = y1 + (BY - 4 - y1) * (k * k); g.ball.rot = 0; }))) return;
      Music.fx('drop');
      for (let i = 0; i < tr.shakes; i++) {
        if (!(await sleep(ms(300)))) return;
        Music.fx('wobble'); g.ball.lit = true;
        if (!(await tween(ms(420), k => { g.ball.wob = Math.round(Math.sin(k * Math.PI * 2) * 2); }))) return;
        g.ball.wob = 0; g.ball.lit = false;
      }
      if (!(await sleep(ms(320)))) return;
      if (tr.ok) {
        Music.fx('click'); g.ball.done = true; burst(GWILD, '#ffd34d', 12); await sleep(ms(200)); Music.fx('catch');
        log(`Peguei! ${wn}${w.shiny ? ' brilhante' : ''} foi para o PC.`); float(GWILD, 'CAPTURADO!', 'sup');
        await sleep(ms(1100)); g.ball = null; q('.gd-wild').classList.remove('in-ball');
      } else {
        Music.fx('escape'); g.ball = null; burst(GWILD, '#ff7a6a', 8);
        q('.gd-wild').classList.remove('in-ball');
        await anim('.gd-wild', [{ transform: 'scale(.3)', opacity: 0 }, { transform: `translateY(${px(3)}) scaleY(.9)`, opacity: 1 }], ms(260));
        log(['Ah, não! Escapou!', 'Quase! Foi por pouco!', 'Ele saiu da bola!'][tr.shakes] || 'Escapou!');
        await sleep(ms(500));
      }
    }
    const BALLC = { poke: ['#e83a30', '#a8231a'], great: ['#2f74e8', '#1c4aa8'], ultra: ['#2e2e2e', '#161616'] };
    function drawBall(l, cx, BY){
      const b = g.ball; if (!b) return;
      const X = Math.round(b.x - cx) + (b.wob || 0), Y = Math.round(b.y), [top, sh] = BALLC[b.kind] || BALLC.poke;
      l.fillStyle = 'rgba(30,20,40,.28)'; if (Y > BY - 8) l.fillRect(X - 3, BY - 1, 7, 1);
      const rows = ['..###..', '.#ttt#.', '#ttttt#', '#######', '#bbbbb#', '.#bbb#.', '..###..'];
      for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
        const ch = rows[(b.rot & 1) && y !== 3 ? y : y][x]; if (ch === '.') continue;
        l.fillStyle = ch === '#' ? '#151515' : ch === 't' ? (x > 3 && y > 1 ? sh : top) : (x > 3 ? '#c3c3cf' : '#f4f4f4');
        l.fillRect(X - 3 + x, Y - 3 + y - (b.open && y < 3 ? 2 : 0), 1, 1);
      }
      l.fillStyle = '#151515'; l.fillRect(X - 1, Y - 1, 3, 3); l.fillStyle = b.lit ? '#ff5a4a' : b.done ? '#ffd34d' : '#ffffff'; l.fillRect(X, Y, 1, 1);
      if (b.kind === 'ultra') { l.fillStyle = '#ffd34d'; l.fillRect(X - 2, Y - 2, 1, 1); l.fillRect(X + 2, Y - 2, 1, 1); }
    }
    function tick(){ if (g.inside && g.st && g.st.active && T.active) { const t = q('.gd-time'), left = Math.max(0, Date.parse(g.st.ends_at) - now()); if (left <= 0 && !g.running) { load(); } paint(); } }
    setInterval(tick, 1000);
    return { check, limit, arrived, talk, center, place, drawBall, get inside(){ return g.inside; }, get running(){ return g.running; }, get rust(){ return g.rust; }, set rust(v){ g.rust = v; },
      reset(){ leaveZone(); g.st = null; }, _g: g };
  })();

  // ======================================================================= v48: VILA VISTA DE CIMA (grade de 16 px)
  // O mapa (chão, prédios, copas) vem pronto de scripts/vila-cima.py com os tiles livres do Tuxemon; a grade de colisão e
  // as posições ficam em js/vila-dados.js (VILA). As falas e o que cada porta/pessoa abre continuam em W (acima).
  // O JARDIM continua visto de lado: o portão no sul da vila leva para a cena lateral, e a borda esquerda dela traz de volta.
  const TL = 16, GATE_BACK = [38, 39], LADO_MIN = 2322;
  const C = { mv: null, turnT: 0, ptile: null, pfrom: null, pk: 1, phop: 0, pmove: false, npcDir: {}, bumpT: 0 };
  const npcAt = new Map(), bldDoor = new Map();
  for (const n of W.npcs) { const p = VILA.npcs[n.face]; if (p) { n.tx = p[0]; n.ty = p[1]; n.d0 = p[2]; npcAt.set(p[0] + ',' + p[1], n); } }
  for (const b of W.blds) { const id = b.gym ? 'gym' + b.gym : b.k, v = VILA.blds[id]; if (v) { Object.assign(b, { tx: v.x, ty: v.y, tw: v.w, th: v.h, door: v.door }); bldDoor.set(v.door[0] + ',' + v.door[1], b); } }
  const SIGN_TXT = {
    vila: W.signs[0].lines,
    liga: ['LIGA POKÉMON', 'Só entra quem tem as 8 insígnias dos ginásios.'],
    ginasios: W.signs.find(s => /GIN/.test(s.lines[0])).lines,
    rota: W.signs.find(s => /ROTA/.test(s.lines[0])).lines,
    jardim: ['JARDIM ↓', 'Siga pelo portão no sul. O seu time de batalha luta sozinho contra hordas de Pokémon selvagens.'],
    lago: ['LAGO DA VILA', 'Fale com o pescador na margem para pescar.'],
  };
  const signAt = new Map(Object.entries(VILA.signs).map(([k, p]) => [p[0] + ',' + p[1], { lines: SIGN_TXT[k] || [k] }]));
  const cell = (x, y) => x < 0 || y < 0 || x >= VILA.w || y >= VILA.h ? '#' : VILA.grid[y][x];
  const vilTiles = () => { if (typeof Vil === 'undefined' || !Vil.present() || !Vil.st) return null; const s = VILA.spots[((Vil.st.spot % VILA.spots.length) + VILA.spots.length) % VILA.spots.length]; return s; };
  const vilHit = (x, y) => { const s = vilTiles(); return !!s && y === s[1] && x >= s[0] - 1 && x <= s[0] + 1; };
  const DX = [0, 0, -1, 1], DY = [1, -1, 0, 0];
  function blocked(x, y){ const c = cell(x, y); return c === '#' || c === '~' || npcAt.has(x + ',' + y) || vilHit(x, y); }
  const inGrassTop = () => cell(T.tx, T.ty) === 'g';
  function place(x, y, dir){ T.tx = x; T.ty = y; T.px = x * TL; T.py = y * TL; T.dir = dir; C.mv = null; C.ptile = [x - DX[dir], y - DY[dir]]; if (blocked(...C.ptile)) C.ptile = [x, y]; C.pfrom = C.ptile.slice(); C.pk = 1; }
  // ----- andar de tile em tile (toque rápido só vira o corpo, como nos jogos de GBA)
  function cimaUpdate(dt, t){
    if (T.busy || T.dlg) { T.moving = false; return; }
    const sp = (T.run ? 7.5 : 3.9) * dt;
    if (C.mv) {
      C.mv.k += sp;
      if (C.mv.k < 1) { const m = C.mv; T.px = (m.x0 + (m.x1 - m.x0) * m.k) * TL; T.py = (m.y0 + (m.y1 - m.y0) * m.k) * TL; C.pk = m.k; T.moving = true; T.dist += sp * TL; return; }
      const left = C.mv.k - 1; T.tx = C.mv.x1; T.ty = C.mv.y1; T.px = T.tx * TL; T.py = T.ty * TL; C.mv = null; C.pk = 1; C.ptile = C.pfrom2;
      T.acc += TL; T.dirty = true;
      if (cell(T.tx, T.ty) === 'J') { toGarden(); return; }
      if (T.acc >= STEP) { T.acc -= STEP; stepDone(); }
      if (T.busy) return;
      if (!tryStep(t, true)) { T.moving = false; return; }
      C.mv.k += left; return;
    }
    T.moving = false;
    tryStep(t, false);
  }
  function tryStep(t, chain){
    const k = T.keys[T.keys.length - 1]; if (k == null) return false;
    if (!chain && k !== T.dir && t - C.turnT > 140) { T.dir = k; C.turnT = t; return false; }   // só vira
    if (!chain && t - C.turnT < 90) return false;
    T.dir = k;
    const nx = T.tx + DX[k], ny = T.ty + DY[k];
    if (blocked(nx, ny)) {
      const b = k === 1 && bldDoor.get(nx + ',' + ny);
      if (b && t - C.bumpT > 600) { C.bumpT = t; T.keys = []; door(b); return false; }
      if (t - (T.bump || 0) > 400) { T.bump = t; Music.blip(130, .04); }
      return false;
    }
    C.mv = { x0: T.tx, y0: T.ty, x1: nx, y1: ny, k: 0 };
    C.pfrom = C.ptile ? C.ptile.slice() : [T.tx, T.ty]; C.pfrom2 = [T.tx, T.ty];
    T.moving = true; return true;
  }
  // ----- Jardim (cena lateral) e volta
  function toGarden(){
    T.mode = 'lado'; T.x = GX0 + 26; T.dir = 3; T.cam = T.x - 120; T.keys = []; save();
    fade(1); G.check();
  }
  function toTop(){
    G.reset(); T.mode = 'cima'; place(GATE_BACK[0], GATE_BACK[1], 1); T.keys = []; fade(1); save();
  }
  // ----- quem está na frente (pessoa, porta, placa ou vilões)
  function cimaTarget(){
    const fx = T.tx + DX[T.dir], fy = T.ty + DY[T.dir], key = fx + ',' + fy;
    if (vilHit(fx, fy)) return { vil: true };
    const n = npcAt.get(key); if (n) return { n };
    const b = T.dir === 1 && bldDoor.get(key); if (b) return { b };
    const sg = signAt.get(key); if (sg) return { sg };
    return null;
  }
  function cimaInteract(){
    if (T.busy) return;
    if (T.dlg) { next(); return; }
    if (C.mv) return;
    const tg = cimaTarget();
    if (!tg) { const pl = typeof Partner !== 'undefined' && C.ptile && C.ptile[0] === T.tx + DX[T.dir] && C.ptile[1] === T.ty + DY[T.dir] && Partner.talk(pzoneTop()); if (pl) { T.face = null; say(pl); } return; }
    if (tg.vil) { T.face = 'rocketgruntf'; say(Vil.lines(), null, { q: 'Batalhar contra a Equipe Eclipse?', yes: 'BATALHAR', go: eclipse }); return; }
    if (tg.n) C.npcDir[tg.n.face] = T.dir === 0 ? 1 : T.dir === 1 ? 0 : T.dir === 2 ? 3 : 2;   // a pessoa vira para você
    if (tg.n && tg.n.gardener) return;
    talkTo(tg);
  }
  const pzoneTop = () => { const c = C.ptile ? cell(C.ptile[0], C.ptile[1]) : '.'; if (c === 'g') return 'grass'; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (cell(T.tx + dx, T.ty + dy) === '~') return 'lake'; return T.ty >= 29 ? 'route' : 'town'; };
  // ----- desenho
  const BACK = new Map();
  // personagem de costas: a mesma arte de frente com o rosto coberto pela cor do cabelo/boné (a arte só tem frente e lados)
  function backOf(img, sy){
    const key = img.src + sy; if (BACK.has(key)) return BACK.get(key);
    const c = cnv(img.width, 32), x = c.getContext('2d'); x.drawImage(img, 0, sy, img.width, 32, 0, 0, img.width, 32);
    const id = x.getImageData(0, 0, c.width, 32), d = id.data;
    for (let f = 0; f * 32 < c.width; f++) {
      let top = 32, bot = 0; for (let y = 0; y < 32; y++) for (let i = 0; i < 32; i++) if (d[(y * c.width + f * 32 + i) * 4 + 3] > 40) { top = Math.min(top, y); bot = Math.max(bot, y); }
      if (top >= bot) continue;
      const hy = top + Math.round((bot - top) * .36), cnt = new Map();
      const skin = (r, g, b) => r > 150 && r > g && g > b && r - b > 40 && r - b < 150;
      for (let y = top; y <= Math.min(hy, top + 5); y++) for (let i = 0; i < 32; i++) { const o = (y * c.width + f * 32 + i) * 4; if (d[o + 3] > 40 && !skin(d[o], d[o + 1], d[o + 2]) && d[o] + d[o + 1] + d[o + 2] > 60) { const k = (d[o] >> 3) << 10 | (d[o + 1] >> 3) << 5 | d[o + 2] >> 3; cnt.set(k, (cnt.get(k) || 0) + 1); } }
      let best = 0, bk = -1; for (const [k, v] of cnt) if (v > best) { best = v; bk = k; }
      if (bk < 0) continue;
      const R = (bk >> 10) << 3, Gc = ((bk >> 5) & 31) << 3, B = (bk & 31) << 3;
      for (let y = top; y <= hy; y++) for (let i = 0; i < 32; i++) { const o = (y * c.width + f * 32 + i) * 4; if (d[o + 3] > 40 && (skin(d[o], d[o + 1], d[o + 2]) || y > top + 2 && d[o] + d[o + 1] + d[o + 2] > 520)) { d[o] = R; d[o + 1] = Gc; d[o + 2] = B; } }
    }
    x.putImageData(id, 0, 0); BACK.set(key, c); return c;
  }
  function playerTop(l, X, Y, dir, fr){
    const av = Rank.me && avatarSheet(Rank.me.avatar), col = fr < 0 ? 0 : 1 + fr % 8;
    if (dir === 1 && av && IMG.avb) { l.drawImage(IMG.avb, col * 32, av.k * 32, 32, 32, Math.round(X) - 16, Math.round(Y) - 31, 32, 32); return; }   // v64: costas de verdade
    if (dir === 1 && (av || IMG.lpc)) {
      const img = av ? av.img : IMG.lpc, k = av ? av.k : T.skin, bk = backOf(img, k * 3 * 32);
      l.drawImage(bk, col * 32, 0, 32, 32, Math.round(X) - 16, Math.round(Y) - 31, 32, 32); return;
    }
    drawPlayer(l, X, Y, dir === 1 ? 0 : dir, fr);
  }
  // rosto do morador -> personagem (0-10 = NPC 01 a 10 e o Comandante); quem não está aqui continua com o sprite antigo
  const NPC_CHAR = { gentleman: 2, scientistf: 7, pokemaniac: 3, youngster: 0, scientist: 6, psychicf: 5, beauty: 1, acetrainerf: 5, blackbelt: 3,
    acetrainer: 9, policeman: 8, fisherman: 4, hiker: 6, picnicker: 1, backpacker: 6, camper: 9, pokemonrangerf: 7 };
  function npcTop(l, n, X, Y){
    const d = C.npcDir[n.face] != null ? C.npcDir[n.face] : n.d0, row = d === 0 ? 0 : d === 1 ? 3 : d === 2 ? 1 : 2;
    // v64: moradores com os personagens 32x32 (assets/personagens/sprites32.png), pés na linha 31, tamanho real (escala inteira do mapa)
    const k = NPC_CHAR[n.face];
    if (IMG.ch && k != null) { l.drawImage(IMG.ch, 0, (k * 4 + row) * 32, 32, 32, Math.round(X) - 16, Math.round(Y) - 31, 32, 32); return; }
    if (IMG.tx) { l.drawImage(IMG.tx, 16, (n.art * 4 + row) * 32, 16, 32, Math.round(X) - 8, Math.round(Y) - 31, 16, 32); return; }
    drawNpc(l, n.art, X, Y, World.t, n.ph, X);
  }
  function cimaDraw(t){
    const cv = $('#twcv'), c = cv.getContext('2d'), s = T.s, VW = Math.ceil(cv.width / s), VH = Math.ceil(cv.height / s), wt = World.t;
    const MW = VILA.w * TL, MH = VILA.h * TL, ins = T.inset || 0;
    let cx = Math.round(T.px + 8 - VW / 2), cy = Math.round(T.py + 8 - (VH - ins) / 2);
    cx = MW <= VW ? Math.round((MW - VW) / 2) : Math.max(0, Math.min(MW - VW, cx));
    cy = MH <= VH - ins ? Math.round((MH - VH) / 2) : Math.max(0, Math.min(MH - VH + ins, cy));
    const L = World.layer(VW, VH), l = L.getContext('2d'); l.imageSmoothingEnabled = false; l.globalAlpha = 1; l.globalCompositeOperation = 'source-over';
    T.view = { cx, cy, VW, VH, BY: VH };
    l.fillStyle = '#2d5a3a'; l.fillRect(0, 0, VW, VH);
    l.drawImage(IMG.chao, cx, cy, VW, VH, 0, 0, VW, VH);
    // brilho que anda na água do lago
    l.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 9; i++) { const wx = 4 * TL + ((i * 37 + wt * 6) % (7 * TL)), wy = 21 * TL + (i * 23 % (6 * TL)); if (cell(wx / TL | 0, wy / TL | 0) === '~') l.fillRect(Math.round(wx - cx), Math.round(wy - cy), 4, 1); }
    // placas dos prédios (no alto do telhado) e estrela da insígnia já ganha
    for (const b of W.blds) if (b.tx != null && b.plate && !b.centro) {
      const X = (b.tx + b.tw / 2) * TL - cx, Y = b.ty * TL - cy + (b.k === 'casa' ? 18 : 4); if (X < -20 || X > VW + 20 || Y < -20 || Y > VH + 20) continue;
      plate(l, b.plate[0], b.plate[1], X, Y);
      if (b.gym && Gym.has(b.gym)) { l.fillStyle = '#ffd34d'; l.fillRect(Math.round(X + 10), Y + 2, 3, 3); }
    }
    // pessoas, parceiro, vilões e o treinador, de cima para baixo
    const list = [];
    for (const n of W.npcs) if (n.tx != null) { const X = n.tx * TL + 8 - cx, Y = n.ty * TL + 15 - cy; if (X > -20 && X < VW + 20 && Y > -10 && Y < VH + 40) list.push({ y: Y, f: () => { shadowTop(l, X, Y); npcTop(l, n, X, Y); } }); }
    const vs = vilTiles();
    if (vs || (typeof Vil !== 'undefined' && Vil._v && Vil._v.blast)) { const sp = vs || C.vilLast; if (sp) { C.vilLast = sp; const X = sp[0] * TL + 8 - cx, Y = sp[1] * TL + 15 - cy; list.push({ y: Y, f: () => Vil.draw(l, Vil.x - X, Y, wt, Vil.x + (T.px + 8 - cx - X)) }); } }
    if (typeof Partner !== 'undefined' && Partner.on && C.ptile && Partner._p.img) {
      const a = C.mv ? C.pfrom : C.ptile, b = C.mv ? C.pfrom2 : C.ptile, k = C.mv ? C.mv.k : 1;
      const X = (a[0] + (b[0] - a[0]) * k) * TL + 8 - cx, Y = (a[1] + (b[1] - a[1]) * k) * TL + 15 - cy, mv = !!C.mv && (a[0] !== b[0] || a[1] !== b[1]);
      if (b[0] !== a[0]) C.pface = b[0] > a[0] ? 1 : -1; else if (!mv) C.pface = (T.px + 8 - cx) >= X ? 1 : -1;
      if (mv) C.phop += (T.dt || .016) * 12; else C.phop = 0;
      list.push({ y: Y - .5, f: () => { const P = Partner._p, sx = P.x, sf = P.face, sm = P.moving, sh = P.hop; P.x = 0; P.face = C.pface || 1; P.moving = mv; P.hop = C.phop; Partner.draw(l, -Math.round(X), Math.round(Y), wt); P.x = sx; P.face = sf; P.moving = sm; P.hop = sh; grassOver(l, X, Y, cx, cy); } });
    }
    const PX = T.px + 8 - cx, PY = T.py + 15 - cy, fr = T.moving ? Math.floor(T.dist / 4.5) % 8 : -1;
    list.push({ y: PY, f: () => { shadowTop(l, PX, PY); playerTop(l, PX, PY, T.dir, fr); grassOver(l, PX, PY, cx, cy); } });
    list.sort((a, b) => a.y - b.y).forEach(o => o.f());
    l.drawImage(IMG.cima, cx, cy, VW, VH, 0, 0, VW, VH);
    updParticles(l, cx, VH - 20, VW, VH, wt);
    // luz do horário + portas acesas à noite
    const E = World.env;
    if (E.night > .02 || E.rain) {
      l.globalCompositeOperation = 'multiply'; l.fillStyle = rgb(E.tint); l.fillRect(0, 0, VW, VH);
      if (E.night > .3) {
        l.globalCompositeOperation = 'lighter'; l.globalAlpha = Math.min(1, E.night) * .45;
        for (const b of W.blds) if (b.door) glow(l, b.door[0] * TL + 8 - cx, b.door[1] * TL + 12 - cy, 12, '#a06a2a');
        glow(l, PX, PY - 8, 14, '#4a4030');
        l.globalAlpha = 1;
      }
      l.globalCompositeOperation = 'source-over';
    }
    const tg = !T.dlg && !T.busy && !T.moving ? cimaTarget() : null;
    if (tg) { const bx = Math.round(PX), by = Math.round(PY) - 42 - (Math.floor(t / 300) % 2); l.fillStyle = '#1a1a1a'; l.fillRect(bx - 4, by - 1, 9, 9); l.fillStyle = '#ffd34d'; l.fillRect(bx - 3, by, 7, 7); l.fillStyle = '#1a1a1a'; if (tg.b) { l.fillRect(bx, by + 1, 1, 1); l.fillRect(bx - 1, by + 2, 3, 1); l.fillRect(bx - 2, by + 3, 5, 1); l.fillRect(bx, by + 4, 1, 2); } else { l.fillRect(bx, by + 1, 1, 3); l.fillRect(bx, by + 5, 1, 1); } }
    if (T.bang && t - T.bang < 900) { const bx = Math.round(PX - 4), by = Math.round(PY) - 46; l.fillStyle = '#3f2631'; l.fillRect(bx - 1, by - 1, 10, 13); l.fillStyle = '#fff'; l.fillRect(bx, by, 8, 11); l.fillStyle = '#d6312b'; l.fillRect(bx + 3, by + 1, 2, 6); l.fillRect(bx + 3, by + 8, 2, 2); }
    c.imageSmoothingEnabled = false;
    c.drawImage(L, 0, 0, VW * s, VH * s);
    if (T.pop) {
      const k = (t - T.pop.t) / 1600; if (k > 1) T.pop = null;
      else { c.font = `800 ${Math.max(12, 4 * s)}px Nunito, sans-serif`; c.textAlign = 'center';
        const tx = PX * s, ty = (PY - 40 - k * 10) * s; c.fillStyle = '#3f2631'; c.fillText(T.pop.txt, tx + Math.max(1, s / 2), ty + Math.max(1, s / 2)); c.fillStyle = '#ffd34d'; c.fillText(T.pop.txt, tx, ty); }
    }
  }
  const shadowTop = (l, x, y) => { l.fillStyle = 'rgba(30,20,40,.25)'; l.fillRect(Math.round(x) - 5, Math.round(y) - 1, 10, 2); l.fillRect(Math.round(x) - 3, Math.round(y) + 1, 6, 1); };
  // na grama alta a parte de baixo do corpo some (o tile de grama é redesenhado por cima dos pés)
  function grassOver(l, X, Y, cx, cy){
    const wx = Math.floor((X + cx) / TL), wy = Math.floor((Y + cy) / TL); if (cell(wx, wy) !== 'g') return;
    l.drawImage(IMG.chao, wx * TL, wy * TL + 7, TL, TL - 7, wx * TL - cx, wy * TL + 7 - cy, TL, TL - 7);
  }
  // ----- salvar a posição (x em pixels, y = 99 marca o mapa lateral)
  function scheduleSave(){ clearTimeout(T.saveT); T.saveT = setTimeout(save, 2500); }
  async function save(){
    clearTimeout(T.saveT); if (!Rank.me) return;
    T.dirty = false;
    // v48: x/y = tile da vila vista de cima (0-51, 0-41); no Jardim salva o portão. y = 99 era o mapa lateral antigo.
    const o = T.mode === 'cima' ? { x: T.tx, y: T.ty, dir: T.dir } : { x: GATE_BACK[0], y: GATE_BACK[1], dir: 1 };
    store.set(lkey(), JSON.stringify({ ...o, skin: T.skin }));
    if (online()) { try { await Rank.rpc('pokehub_town_save', { ...ids(), p_x: o.x, p_y: o.y, p_dir: o.dir, p_skin: T.skin }); } catch (e) { console.warn('mapa', e.message); } }
  }
  async function load(){
    let d = null;
    if (online()) { try { d = one(await Rank.rpc('pokehub_town_state', ids())); } catch (e) { console.warn('mapa', e.message); } }
    const okTop = v => v && v.y !== 99 && v.x >= 0 && v.x < VILA.w && v.y >= 0 && v.y < VILA.h && !blocked(v.x, v.y) && cell(v.x, v.y) !== 'J';
    if (!okTop(d)) { try { const l2 = JSON.parse(store.get(lkey()) || 'null'); d = okTop(l2) ? l2 : d; } catch (e) {} }
    T.mode = 'cima'; T.x = START_X;
    if (okTop(d)) place(d.x, d.y, (d.dir | 0) % 4); else place(VILA.start[0], VILA.start[1], 0);
    T.skin = d && d.skin != null ? (d.skin | 0) % SKINS : 0;
    T.cam = T.x - 120; T.loaded = true;
  }

  // v34: lugar onde o parceiro está (para as reações)
  const pzone = x => inGrass(x) ? 'grass' : W.ponds.some(p => x > p.x0 - 30 && x < p.x1 + 30) ? 'lake' : zone(x);
  function frame(t){
    if (!T.active) return;
    T.raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, Math.max(0, (t - (T.lastT || t)) / 1000)); T.lastT = t; T.dt = dt;
    try {
      update(dt, t);
      if (typeof Partner !== 'undefined') Partner.update(dt, T.mode === 'cima' ? { x: 0, dir: 3, run: T.run, zone: pzoneTop() } : { x: T.x, dir: T.dir, run: T.run, zone: pzone(T.x) });
      if ((T.hudT = (T.hudT || 0) - dt) <= 0) { T.hudT = .5; hud(); }
      World.update(reduced ? dt * .5 : dt, { outdoor: false }, { x: 0, y: 0, w: 1, h: 1 });
      draw(t);
    } catch (e) { console.error('mapa', e); }
  }
  function resize(){
    const st = $('#twstage'), cv = $('#twcv'); if (!st || st.offsetParent === null) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1), w = st.clientWidth, coarse = matchMedia('(pointer:coarse)').matches || w < 640;
    const full = !!st.closest('.gfs');
    const h = full ? Math.max(200, st.clientHeight) : Math.round(Math.max(240, Math.min(window.innerHeight * (coarse ? .5 : .66), w * (coarse ? 1 : .62), 640)));
    cv.style.height = full ? '' : h + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    // altura do mundo entre ~150 e ~210 pixels da arte (escala inteira); no celular em pé, um pouco mais perto
    T.s = Math.max(2, Math.round(Math.min(cv.height / (coarse ? 150 : 175), cv.width / (coarse ? 200 : 260))));
    // no celular em tela cheia o direcional fica por cima do canvas: a rua sobe para ficar acima dele
    const pad = $('#twpad'), sr = st.getBoundingClientRect(), pr = pad && pad.offsetParent ? pad.getBoundingClientRect() : null;
    const over = pr && pr.height && pr.top < sr.bottom && pr.bottom > sr.top ? sr.bottom - pr.top : 0;
    T.inset = Math.max(0, Math.round(over * dpr / T.s) - 20);
  }
  function hud(){
    if (T.mode === 'cima') {
      const c = cell(T.tx, T.ty);
      $('#twplace').textContent = c === 'g' ? 'GRAMA ALTA' : T.ty <= 10 ? 'LIGA POKÉMON' : T.ty >= 33 ? 'ROTA 1' : T.tx >= 22 && T.ty >= 19 ? 'RUA DOS GINÁSIOS' : 'VILA AURORA';
      $('#twstat').textContent = `INSÍGNIAS ${Gym.count}/8${Egg.hud()}`; return;
    }
    const z = zone(T.x), gi = W.blds.find(b => b.gym && Math.abs(b.x - T.x) < 50);
    $('#twplace').textContent = z === 'garden' ? 'JARDIM' : inGrass(T.x) ? 'GRAMA ALTA' : z === 'route' ? 'ROTA 1' : gi ? 'RUA DOS GINÁSIOS' : T.x > 1640 ? 'LIGA POKÉMON' : 'VILA AURORA';
    $('#twstat').textContent = `INSÍGNIAS ${Gym.count}/8${Egg.hud()}`;
  }

  // ----- controles: ◀ ▶ andam, ▲ (ou A) entra / fala
  const KEYS = { ArrowLeft: 2, a: 2, A: 2, ArrowRight: 3, d: 3, D: 3, ArrowUp: 1, w: 1, W: 1, ArrowDown: 0, s: 0, S: 0 };
  const pressDir = d => { if (T.mode !== 'cima') { if (d === 1) { interact(); return; } if (d === 0) return; } T.auto = null; if (!T.keys.includes(d)) T.keys.push(d); };
  const releaseDir = d => { T.keys = T.keys.filter(k => k !== d); };
  document.addEventListener('keydown', e => {
    if (!T.active || e.target.closest('input,select,textarea,.modal')) return;
    if (e.key in KEYS) { e.preventDefault(); if (T.dlg && T.dlg.ask) { const k = KEYS[e.key]; if (!e.repeat && (k === 2 || k === 3)) choose(k === 2 ? 0 : 1); return; } if (!e.repeat) pressDir(KEYS[e.key]); return; }
    if ((e.key === 'Escape' || e.key === 'x' || e.key === 'X' || e.key === 'Backspace') && T.dlg && T.dlg.ask && T.dlg.i === T.dlg.lines.length - 1) { e.preventDefault(); next(false); return; }
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'z' || e.key === 'Z') { if (e.target.closest('button') && e.key !== 'z' && e.key !== 'Z' && !e.target.closest('#twpad')) return; e.preventDefault(); if (!e.repeat) interact(); return; }
    if (e.key === 'Shift' || e.key === 'x' || e.key === 'X') T.run = true;
  });
  document.addEventListener('keyup', e => { if (e.key in KEYS) releaseDir(KEYS[e.key]); if (e.key === 'Shift' || e.key === 'x' || e.key === 'X') T.run = false; });
  window.addEventListener('blur', () => { T.keys = []; T.run = false; });
  window.addEventListener('resize', () => { if (T.active) resize(); });
  const dpad = $('#twdpad');
  function padDir(e){
    const r = dpad.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < r.width * .12) return null;
    return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0);
  }
  function padSet(d){
    if (T.pad === d) return; if (T.pad != null) releaseDir(T.pad); T.pad = d; if (d != null && T.dlg && T.dlg.ask && (d === 2 || d === 3)) choose(d === 2 ? 0 : 1); else if (d != null) pressDir(d);
    dpad.querySelectorAll('[data-d]').forEach(b => b.classList.toggle('on', +b.dataset.d === d));
  }
  dpad.addEventListener('pointerdown', e => { e.preventDefault(); try { dpad.setPointerCapture(e.pointerId); } catch (x) {} padSet(padDir(e)); });
  dpad.addEventListener('pointermove', e => { if (T.pad !== null || e.buttons) if (dpad.hasPointerCapture && dpad.hasPointerCapture(e.pointerId)) padSet(padDir(e)); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) dpad.addEventListener(ev, () => padSet(null));
  $('#twa').addEventListener('pointerdown', e => { e.preventDefault(); interact(); });
  $('#twa').addEventListener('click', e => { if (e.detail === 0) interact(); });
  const bb = $('#twb');
  bb.addEventListener('pointerdown', e => { e.preventDefault(); if (T.dlg && T.dlg.ask && T.dlg.i === T.dlg.lines.length - 1) { next(false); return; } T.run = true; bb.classList.add('on'); try { bb.setPointerCapture(e.pointerId); } catch (x) {} });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) bb.addEventListener(ev, () => { T.run = false; bb.classList.remove('on'); });
  $('#twmsg').addEventListener('click', e => { const b = e.target.closest('[data-yes]'); if (b) { next(b.dataset.yes === '1'); return; } if (T.dlg) next(); });
  $('#twcv').addEventListener('click', () => { if (T.dlg && !T.dlg.ask) next(); });
  // Trocar visual: com foto de perfil, passa para o próximo personagem (e a foto do perfil acompanha); senão, os visuais LPC antigos
  $('#twskin').addEventListener('click', async () => {
    const me = Rank.me;
    if (me && isPhotoAv(me.avatar)) { const nx = 3001 + (me.avatar - 3001 + 1) % PHOTO_AVATARS.length; Music.blip(880, .05); try { await Rank.setAvatar(nx); } catch (e) { console.warn('mapa', e.message); } return; }
    T.skin = (T.skin + 1) % SKINS; Music.blip(880, .05); save();
  });
  $('#twhelp').addEventListener('click', intro);
  // céu do mapa: automático (relógio) ou fixo em dia, tarde ou noite; vale para o mundo todo (World.env)
  const SKY_OPT = ['auto', 'dia', 'tarde', 'noite'], SKY_TXT = { auto: 'automático', dia: 'dia', tarde: 'tarde', noite: 'noite' };
  const skyBtn = () => { let v = 'auto'; try { v = localStorage.getItem('pokehub-ceu') || 'auto'; } catch (e) {} $('#twsky').textContent = 'Céu: ' + (SKY_TXT[v] || 'automático'); return v; };
  skyBtn();
  $('#twsky').addEventListener('click', () => {
    const v = SKY_OPT[(SKY_OPT.indexOf(skyBtn()) + 1) % SKY_OPT.length];
    try { if (v === 'auto') localStorage.removeItem('pokehub-ceu'); else localStorage.setItem('pokehub-ceu', v); } catch (e) {}
    skyBtn(); World.refreshEnv(); Music.blip(990, .05); pop('Céu: ' + SKY_TXT[v]);
  });
  function intro(){
    if (T.mode !== 'cima') { say(['JARDIM', 'Aqui a vista é de lado: ▶ vai para o gramado das hordas e ◀ volta para a vila. Segure Shift ou B para correr.']); return; }
    say(['Bem-vindo à VILA AURORA!', 'Agora a vila é vista de cima: ande com as setas (ou o direcional) nas 4 direções. Segure Shift ou B para correr.', 'Fique de frente para uma pessoa ou placa e aperte A, Enter ou Espaço para falar. Para entrar num prédio, ande para dentro da porta.', 'Na grama alta aparecem Pokémon selvagens. O portão no sul da vila leva ao JARDIM, onde o seu time luta sozinho.']); }

  async function enter(){
    T.active = true; T.keys = []; T.busy = false; T.dlg = null; T.auto = null; showMsg(null);
    resize();
    try { await loadImgs(); } catch (e) { showMsg('Não foi possível carregar a arte do mapa. Recarregue a página.'); return; }
    if (!T.loaded) await load();
    if (typeof Partner !== 'undefined') Partner.load();
    if (typeof Vil !== 'undefined') Vil.load().then(() => Vil.onMap());
    if (typeof Requests !== 'undefined') Requests.load().catch(() => {});
    if (!T.active) return;
    T.cool = 3; hud();
    cancelAnimationFrame(T.raf); T.lastT = 0; T.raf = requestAnimationFrame(frame);
    setTimeout(() => { if (T.active) resize(); }, 350);
    const back = T.back; T.back = false;
    if (back) { const f = $('#twflash'); f.style.background = '#000'; f.style.opacity = 1; f.hidden = false; await dark(false); }
    else { $('#twflash').hidden = true; }
    G.check();
    if (!store.get('pokehub-town-hello-v48')) { store.set('pokehub-town-hello-v48', '1'); intro(); }
  }
  function leave(){
    if (!T.active) return;
    T.active = false; cancelAnimationFrame(T.raf); T.keys = []; T.run = false; padSet(null); T.dlg = null; T.auto = null;
    G.reset();
    if (T.dirty) save();
  }
  Rank.onProfile(() => { T.loaded = false; G.reset(); });
  return { enter, leave, hud, get from(){ return T.from; }, set from(v){ T.from = v; }, goBack,
    get state(){ return { x: T.x, dir: T.dir, skin: T.skin, busy: T.busy, dlg: !!T.dlg, garden: G.inside }; }, _t: T, _g: G._g, _enc: () => encounter(), GX0, GSPOT };
})();
