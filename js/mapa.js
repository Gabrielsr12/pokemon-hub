// Arte: Kenney (CC0) — Tiny City (prédios, calçada, árvores, poste, pessoas), Tiny Town (grama, árvores, cerca, placa)
// RPG Urban Pack (personagem com 4 direções), Roguelike Base e Roguelike Indoor (interiores). Arquivos em assets/kenney/.
// A grama alta, as paredes laterais e o capacho da saída são desenhados aqui.
const Town = (() => {
  const TS = 16, MW = 52, MH = 42, SKINS = 6, WALK_EGG = 25;
  const DX = [0, 0, -1, 1], DY = [1, -1, 0, 0];          // dir: 0 baixo, 1 cima, 2 esquerda, 3 direita
  const START = [20, 17];
  const T = { active: false, x: START[0], y: START[1], dir: 0, skin: 0, mv: null, keys: [], run: false, dlg: null, busy: false,
              loaded: false, walked: 0, dirty: false, saveT: 0, raf: 0, s: 3, cool: 3, bang: 0, bump: 0, hold: 0, stepN: 0, pad: null, npcFace: {} };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const lkey = () => 'pokehub-town:' + (Rank.me && Rank.me.id || 'local');
  let M = null, Z = null;                                   // M = a vila; Z = cena atual (a vila ou uma sala)
  const idx = (x, y) => y * (Z ? Z.w : MW) + x;
  const inb = (x, y) => x >= 0 && y >= 0 && x < (Z ? Z.w : MW) && y < (Z ? Z.h : MH);
  const wait = ms => new Promise(z => setTimeout(z, ms));
  const ligaOpen = () => Gym.count >= 8;
  const GUARD = [25, 10], GUARD_OFF = [24, 12];
  const guardAt = () => ligaOpen() ? GUARD_OFF : GUARD;

  // ----- imagens
  const IMG = {};
  const SP = { base: 17, indoor: 17 };                     // os pacotes Roguelike têm 1 px entre os tiles
  const blit = (c, sh, col, row, dx, dy, s = 1) => { const p = SP[sh] || TS; c.drawImage(IMG[sh], col * p, row * p, TS, TS, dx, dy, TS * s, TS * s); };
  function loadImgs(){
    if (T.imgP) return T.imgP;
    const get = (k, src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => { IMG[k] = im; ok(); }; im.onerror = () => no(new Error(src)); im.src = src; });
    T.imgP = Promise.all([get('city', 'assets/kenney/tiny-city.png'), get('town', 'assets/kenney/tiny-town.png'), get('chars', 'assets/kenney/urban-chars.png'),
      get('base', 'assets/kenney/roguelike-base.png'), get('indoor', 'assets/kenney/roguelike-indoor.png'), PL.load()]);
    T.imgP.catch(() => { T.imgP = null; });
    return T.imgP;
  }

  // ----- o mapa (original: Vila Aurora)
  function build(){
    const N = MW * MH, g = new Array(N), obj = [], solid = new Uint8Array(N), kind = new Uint8Array(N), at = new Map(), plates = [], blds = [], npcs = [];
    const trees = [], bushes = [], rocks = [], forest = new Uint8Array(N), water = new Uint8Array(N), dirt = new Uint8Array(N), pave = new Uint8Array(N), lights = [], shadeRects = [], vines = [], stamps = [];
    const H = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) g[idx(x, y)] = ['town', 0, 0];
    const path = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { g[idx(x, y)] = ['city', 4, 7]; kind[idx(x, y)] = 3; pave[idx(x, y)] = 1; } };
    const tall = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!kind[idx(x, y)] && !solid[idx(x, y)]) { g[idx(x, y)] = ['tall']; kind[idx(x, y)] = 1; } };
    const put = (sh, c, r, x, y, block = true) => { obj.push([sh, c, r, x, y]); if (block) solid[idx(x, y)] = 1; };
    const talk = (x, y, lines) => at.set(idx(x, y), { t: 'talk', lines });
    // árvores desenhadas no código (World.Trees): copa no tile y, tronco no tile y+1
    const KINDS = ['round', 'fruit', 'lime', 'blossom', 'round', 'autumn'];
    const tree = (x, y, k) => { solid[idx(x, y)] = 1; solid[idx(x, y + 1)] = 1; trees.push({ k: typeof k === 'string' ? k : KINDS[Math.floor(H(x * 3, y * 7) * KINDS.length)], v: (x * 13 + y * 7) % 5, px: x * TS + 8, py: (y + 1) * TS + 13 }); };
    const lamp = (x, y) => { put('city', 2, 7, x, y); put('city', 2, 8, x, y + 1); lights.push([x * TS + 8, y * TS + 5, 30, '#ffa848', 1]); };
    const fence = (x0, x1, y) => { for (let x = x0; x <= x1; x++) { put('town', x === x0 ? 8 : x === x1 ? 10 : 9, 6, x, y); if (H(x, y) < .22) vines.push([x * TS + 2 + (H(y, x) * 12 | 0), y * TS + 13, 8 + (H(x, x) * 5 | 0)]); } };
    const sign = (x, y, lines) => { put('town', 11, 6, x, y); talk(x, y, lines); };
    const npc = (c, r, x, y, lines, face) => npcs.push({ x, y, dir: 0, face, spr: ['city', c, r], lines, ph: x * 97 });
    const bush = (x, y) => { solid[idx(x, y)] = 1; bushes.push({ px: x * TS + 8, py: y * TS + 14, v: (x * 5 + y) % 6 }); };
    const rock = (x, y, big) => { solid[idx(x, y)] = 1; rocks.push({ px: x * TS + 8, py: y * TS + 14, v: (x + y * 3) % 7, big }); };
    // prédio Tiny City: telhado (rh linhas) + fachada de 2 linhas, porta embaixo
    const bld = b => {
      const ox = b.blue ? 6 : 0, fy = b.y + b.rh, dy = fy + 1;
      for (let j = 0; j < b.rh; j++) for (let i = 0; i < b.w; i++) { put('city', ox + (i === 0 ? 0 : i === b.w - 1 ? 2 : 1), j === 0 ? 0 : j === b.rh - 1 ? 2 : 1, b.x + i, b.y + j); at.set(idx(b.x + i, b.y + j), { t: 'bld', b }); }
      for (let i = 0; i < b.w; i++) {
        const X = b.x + i, L = i === 0, R = i === b.w - 1, door = b.dbl ? (i === b.door || i === b.door + 1) : i === b.door;
        put('city', ox + (L ? 0 : R ? 5 : door ? (b.dbl ? 1 : 4) : i % 2 === 0 ? 4 : 3), 3, X, fy); at.set(idx(X, fy), { t: 'bld', b });
        if (door) { put('city', ox + (b.dbl ? (i === b.door ? 2 : 3) : 4), 4, X, dy, false); kind[idx(X, dy)] = 2; at.set(idx(X, dy), { t: 'door', b }); }
        else { put('city', ox + (L ? 0 : R ? 5 : 1), 4, X, dy); at.set(idx(X, dy), { t: 'bld', b }); }
      }
      if (b.plate) plates.push({ x: Math.round((b.x + b.w / 2) * TS - (b.plate[0].length * 4 + 3) / 2), y: (b.y + b.rh - 1) * TS + 4, txt: b.plate[0], col: b.plate[1] });
      lights.push([(b.x + b.door + (b.dbl ? 1 : .5)) * TS, (dy + 1) * TS + 2, b.liga ? 30 : 20, '#ffb45a']);
      shadeRects.push([b.x * TS + 2, (dy + 1) * TS, b.w * TS, 5, .5], [(b.x + b.w) * TS, b.y * TS + 10, 4, (b.rh + 2) * TS - 10, .38]);
      if (H(b.x, b.y) < .6) vines.push([b.x * TS + 1, (dy + 1) * TS - 2, 12 + (H(b.y, b.x) * 10 | 0)]);
      if (H(b.y, b.x + 1) < .5) vines.push([(b.x + b.w) * TS - 2, (dy + 1) * TS - 2, 10 + (H(b.x, 3) * 12 | 0)]);
      blds.push(b);
    };

    // borda de floresta (2 tiles), com a entrada do Bosque Aurora no sul
    const gate = (x, y) => y >= MH - 2 && (x === 25 || x === 26);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if ((y < 2 || y >= MH - 2 || x < 2 || x >= MW - 2) && !gate(x, y)) { forest[idx(x, y)] = 1; solid[idx(x, y)] = 1; }
    for (const x of [25, 26]) { dirt[idx(x, MH - 2)] = dirt[idx(x, MH - 1)] = 1; kind[idx(x, MH - 1)] = 7; }

    // caminhos
    path(25, 8, 26, 9); path(25, 10, 25, 10); path(25, 11, 26, 39);   // estrada norte-sul (portão da Liga)
    path(9, 21, 42, 22);                                              // avenida
    path(9, 29, 42, 29); path(9, 34, 42, 34);                         // ruas do sul
    path(9, 16, 9, 34); path(42, 16, 42, 34);                         // ruas dos ginásios
    path(14, 17, 14, 20); path(20, 17, 20, 20); path(31, 17, 32, 20); path(38, 17, 38, 20);   // entradas
    path(14, 28, 15, 28); path(32, 28, 32, 28);

    // Liga Pokémon, cerca e portão
    bld({ id: 'liga', x: 22, y: 3, w: 8, rh: 3, blue: true, door: 3, dbl: true, go: 'ginasios', liga: true, plate: ['LIGA', '#e0a81c'], name: 'LIGA POKEMON' });
    fence(2, 24, 10); fence(26, 49, 10);
    tree(20, 4, 'pineB'); tree(31, 4, 'pineB'); tree(20, 7, 'pine'); tree(31, 7, 'pine');
    sign(24, 11, ['LIGA POKÉMON: Elite 4 e Campeã. Só passa quem tem as 8 insígnias dos ginásios.']);

    // centro da vila
    bld({ id: 'pc', x: 12, y: 13, w: 5, rh: 2, blue: true, door: 2, go: 'pc', plate: ['PC', '#d6312b'], name: 'PC', about: 'O PC guarda os Pokémon que você capturou.' });
    bld({ id: 'casa', x: 18, y: 13, w: 5, rh: 2, door: 2, go: 'ovo', name: 'SUA CASA', about: 'Sua casa. O ovo do dia fica aqui, no ninho.' });
    bld({ id: 'market', x: 29, y: 13, w: 6, rh: 2, blue: true, door: 2, dbl: true, go: 'market', plate: ['M', '#3f9a45'], name: 'POKE MARKET', about: 'O Market troca PokéMoedas por Poké Bolas e itens de batalha.' });
    bld({ id: 'lab', x: 36, y: 13, w: 5, rh: 2, door: 2, go: 'dex', plate: ['DEX', '#2a8de0'], name: 'LABORATORIO', about: 'No Laboratório fica a Pokédex com os 1.025 Pokémon.' });
    bld({ id: 'arena', x: 12, y: 24, w: 6, rh: 2, door: 2, dbl: true, go: 'batalha', plate: ['VS', '#e0862f'], name: 'ARENA', about: 'Na Arena você joga a Batalha de cartas livre ou contra os times dos amigos.' });
    bld({ id: 'escola', x: 30, y: 24, w: 5, rh: 2, blue: true, door: 2, go: 'jogo', plate: ['?', '#8a5cc7'], name: 'ESCOLA', about: 'Na Escola tem o desafio "Quem é esse Pokémon?".' });

    // 8 ginásios: oeste de cima para baixo (1 a 4), leste de baixo para cima (5 a 8)
    const GY = [12, 18, 24, 30];
    for (let k = 0; k < 8; k++) {
      const west = k < 4, y = west ? GY[k] : GY[7 - k], x = west ? 3 : 44, n = k + 1, gy = GYMS[n - 1];
      bld({ id: 'gym' + n, x, y, w: 5, rh: 2, blue: n % 2 === 0, door: 2, gym: n, plate: [String(n), gy.col], name: 'GINASIO ' + n, go: 'ginasios' });
      if (west) path(5, y + 4, 8, y + 4); else path(43, y + 4, 46, y + 4);
    }

    // enfeites
    for (const x of [11, 17, 24, 28, 35, 41]) lamp(x, 19);
    put('city', 9, 7, 15, 18); put('city', 10, 7, 16, 18);                     // banco
    put('city', 9, 6, 33, 18); put('city', 10, 6, 34, 18); put('city', 11, 6, 35, 18);   // canteiro
    put('city', 4, 9, 27, 15); put('city', 5, 9, 28, 15); put('city', 4, 10, 27, 16); put('city', 5, 10, 28, 16);   // caminhão do Market
    put('city', 1, 9, 23, 20); put('city', 6, 8, 33, 17);
    for (const [x, y] of [[10, 11], [27, 11], [35, 11], [41, 11], [20, 24], [22, 25], [37, 24], [39, 25]]) tree(x, y);
    tree(8, 36, 'oak'); tree(43, 35, 'autumn');
    bush(19, 11); bush(23, 11); bush(2, 17); bush(49, 17);

    // lagoas nos cantos do sul (água animada, juncos e vitórias-régias)
    const pond = rows => rows.forEach(([y, x0, x1]) => { for (let x = x0; x <= x1; x++) { water[idx(x, y)] = 1; solid[idx(x, y)] = 1; } });
    pond([[36, 3, 6], [37, 2, 7], [38, 2, 7], [39, 3, 6]]);
    pond([[36, 45, 48], [37, 44, 49], [38, 44, 49], [39, 45, 48]]);
    rock(8, 38, true); rock(43, 38);
    // trilha de terra até a lagoa oeste e até o Bosque
    for (const [x, y] of [[8, 34], [8, 35], [7, 35], [43, 34], [43, 35], [44, 35]]) if (!pave[idx(x, y)] && !solid[idx(x, y)]) dirt[idx(x, y)] = 1;

    // grama alta (só onde não tem caminho nem obstáculo)
    tall(11, 30, 23, 39); tall(28, 30, 40, 39); tall(3, 3, 18, 8); tall(33, 3, 48, 8);

    // placas e pessoas
    sign(23, 17, ['VILA AURORA', 'Casa, PC, Market e Laboratório na avenida. Ginásios nas ruas dos lados. A Liga fica ao norte.']);
    sign(24, 30, ['CUIDADO: GRAMA ALTA', 'Pokémon selvagens aparecem quando você anda pela grama.']);
    sign(27, 39, ['BOSQUE AURORA', 'Siga a trilha para o sul: árvores antigas, uma cachoeira e muita grama alta. À noite aparecem vagalumes.']);
    npc(0, 9, 19, 27, ['Na ARENA dá para jogar a Batalha de cartas livre ou desafiar os times dos seus amigos!'], 'youngster');
    npc(0, 10, 27, 31, ['Ande pela grama alta! Quando um Pokémon aparecer, você vai direto para a Captura.', 'Cada 25 passos no mapa contam 1 passo para o seu ovo (até 10 por dia).'], 'picnicker');
    npcs.push({ x: 27, y: 36, dir: 0, face: 'backpacker', spr: ['city', 1, 10], ph: 500, act: { lines: ['Sou o guarda do Safari. Aqui os treinadores caçam Pokémon com Safari Balls...', 'Quer ver como é do outro lado? No SAFARI FUJÃO você é o Pokémon e tem que escapar das bolas!'], ask: 'Jogar o Safari fujão?', yes: 'FUGIR', go: 'fuga' } });
    npcs.push({ skin: 2, x: 35, y: 17, dir: 0, face: 'acetrainer', lines: ['Os ginásios abrem em ordem: vença o 1 para liberar o 2, e assim por diante.', 'Com as 8 insígnias, o guarda abre o portão da Liga lá no norte.'] });
    for (const n of npcs) solid[idx(n.x, n.y)] = 1;
    const V = { id: 'vila', outdoor: true, leaves: true, w: MW, h: MH, g, obj, solid, kind, at, plates, blds, npcs, trees, bushes, rocks, forest, water, dirt, pave, lights, shadeRects, vines, stamps, flyN: 3, fireN: 9 };
    forestTrees(V, ['oak', 'deep', 'round', 'pine', 'oak', 'autumn', 'deep', 'pineB']);
    decorate(V);
    return V;
  }
  // árvores da floresta: espaçadas (~1,5 tile) para as copas se encostarem sem virar um bloco
  function forestTrees(Z, kinds){
    const H = World.hash, cand = [];
    for (let y = 0; y < Z.h; y++) for (let x = 0; x < Z.w; x++) if (Z.forest[y * Z.w + x]) cand.push([H(x, y, 3), x, y]);
    cand.sort((a, b) => a[0] - b[0]);
    const placed = [];
    for (const [, x, y] of cand) {
      if (placed.some(p => (p[0] - x) ** 2 + (p[1] - y) ** 2 < 2.3)) continue;
      placed.push([x, y]);
      const k = kinds[Math.floor(H(x, y, 4) * kinds.length)];
      Z.trees.push({ k, v: (x * 3 + y * 5) % 5, px: x * TS + 8 + Math.round((H(x, y, 6) - .5) * 8), py: y * TS + 13 + Math.round((H(x, y, 7) - .5) * 4) });
    }
  }
  // plantas, flores, juncos, poças e mosquitinhos espalhados de forma natural
  function decorate(Z){
    const w = Z.w, h = Z.h, H = World.hash, plants = [], flowers = [], puddles = [], gnats = [];
    const inb2 = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
    const free = (x, y) => inb2(x, y) && !Z.solid[y * w + x] && !Z.kind[y * w + x] && !(Z.pave && Z.pave[y * w + x]) && !Z.water[y * w + x];
    const N4 = [[0, -1], [1, 0], [-1, 0], [0, 1]];
    const P = (k, v, x, y, ti) => plants.push({ k, v, x, y, ti });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, X = x * TS, Y = y * TS, r = H(x, y, 11);
      if (Z.forest[i]) {
        if (inb2(x, y + 1) && !Z.forest[(y + 1) * w + x] && !Z.water[(y + 1) * w + x]) for (let j = 0; j < 2; j++) { const q = H(x, y, 20 + j); P(q < .45 ? 'fern' : q < .7 ? 'tropical' : 'tuft', (x + j * 3) % 6, X + 4 + j * 8 + (q * 3 | 0), Y + 14, i); }
        else if (r < .25) P('fern', x % 6, X + 8, Y + 12, i);
        continue;
      }
      if (Z.water[i] === 1) {
        for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (!inb2(nx, ny) || Z.water[ny * w + nx] || Z.cliff && Z.cliff[ny * w + nx] || H(x, y, 30 + dx * 3 + dy) > .45) continue;
          P('reed', (x + y + dx) % 6, X + 8 + dx * 5 + (dy ? (H(x, y, 31) - .5) * 8 : 0), Y + (dy < 0 ? 6 : dy > 0 ? 15 : 11), i); }
        continue;
      }
      if (!free(x, y)) continue;
      if (Z.dirt[i]) { if (H(x, y, 7) < .09) puddles.push([X + 8, Y + 9, 4 + (H(x, y, 8) * 3 | 0)]); if (H(x, y, 9) < .3) P('tuft', x % 6, X + (H(x, y, 10) < .5 ? 2 : 14), Y + 12, i); continue; }
      const nearW = N4.some(([dx, dy]) => inb2(x + dx, y + dy) && Z.water[(y + dy) * w + x + dx] === 1), nearF = N4.some(([dx, dy]) => inb2(x + dx, y + dy) && Z.forest[(y + dy) * w + x + dx]);
      if (nearW) { if (r < .55) P('tropical', x % 6, X + 8, Y + 14, i); if (H(x, y, 40) < .4) gnats.push([X + 8, Y + 4]); }
      if (nearF && r < .55) P('fern', (x + y) % 6, X + 4 + (H(x, y, 12) * 8 | 0), Y + 13, i);
      for (let j = 0; j < 2; j++) if (H(x, y, 13 + j) < .42) P('tuft', (x * 3 + y + j) % 6, X + 3 + (H(x, y, 15 + j) * 10 | 0), Y + 6 + (H(x, y, 17 + j) * 9 | 0), i);
      const fr = H(x, y, 19);
      if (fr < .17 || Z.flowerT && Z.flowerT[i]) { const n = Z.flowerT && Z.flowerT[i] ? 5 : 1 + (H(x, y, 21) * 3 | 0), v0 = (H(x, y, 22) * 6 | 0);
        for (let j = 0; j < n; j++) { const fx = X + 2 + (H(x, y, 23 + j) * 12 | 0), fy = Y + 5 + (H(x, y, 28 + j) * 10 | 0); P('flower', (v0 + (j > 2 ? 1 : 0)) % 6 + 6 * (j & 1), fx, fy, i); flowers.push({ x: fx, y: fy }); } }
      else if (fr < .2) { P('lupine', x % 4, X + 8, Y + 13, i); flowers.push({ x: X + 8, y: Y + 6 }); }
    }
    if (Z.pave) for (let i = 0; i < w * h; i++) if (Z.pave[i] && H(i % w, (i / w) | 0, 50) < .05) puddles.push([(i % w) * TS + 8, ((i / w) | 0) * TS + 9, 4 + (H(i, 1, 51) * 3 | 0)]);
    plants.sort((a, b) => a.y - b.y);
    Z.plants = plants; Z.flowers = flowers; Z.puddles = puddles; Z.gnats = gnats.slice(0, 12);
    Z.tallList = []; for (let i = 0; i < w * h; i++) if (Z.kind[i] === 1) Z.tallList.push(i);
  }
  // ----- Bosque Aurora: floresta ao sul da vila, com nascente, cachoeira, lago e ilha
  const FMAP = [
    'TTTTTTTTTTTTTTTTTTTEETTTTTTTTTTTTTTTTTTT', 'TTTTTTTTTTTTTTTTTTT::TTTTTTTTTTTTTTTTTTT', 'TTTTTTTTTTTTTTTTT..::..TTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTT.f...::...f.TTTTTTTTTTTTTT', 'TTTTTTTTTTgggg.b...::.....Y..TTTTTTTTTTT', 'TTTTTTTTgggggggg...::...m......TTTTTTTTT',
    'TTTTTTTggggggggggg.::.......f.s..TTTTTTT', 'TTTTTTgggggYggggg..:::::::..m.....TTTTTT', 'TTTTTggggggggggg..:::...f::::.....TTTTTT',
    'TTTTTgggggggggg..::..~~~~..::.r....TTTTT', 'TTTTT.ggggggggg.::..~~~~~~..::..m..TTTTT', 'TTTTT..f.......::..~~~~~~~~..::.ll..TTTT',
    'TTTTT..r.....:::...~~~~~~~~...::.....TTT', 'TTTT....f...::.....~~~~~~~~....::..f..TT', 'TTT....b...::...f...~~~~~~...f...::...TT',
    'TTT.......::CCCCCCCCWWWWWWCCCCCCC.::..TT', 'TTT......::.CCCCCCCCWWWWWWCCCCCCC..::.TT', 'TTT.....::..CCCCCCCCWWWWWWCCCCCCC...::TT',
    'TTT....::...~~~~~~~~~~~~~~~~~~~~~~..::TT', 'TTgg..::...~~~~~~~~~~~~~~~~~~~~~~~...:TT', 'TTggg::...~~~~~~~~~~~~~~~~~~~~~~~~~..:gT',
    'TTggg:....~~~~~~~~~~~oo~~~~~~~~~~~...:gT', 'TTgggg:...~~~~~~~~~~~oo~~~~~~~~~~~..::gT', 'TTgggg::...~~~~~~~~~~~~~~~~~~~~~~...:ggT',
    'TTggggg::...~~~~~~~~~~~~~~~~~~~~...::ggT', 'TTgggggg::....~~~~~~~~~~~~~~~~....::gggT', 'TTTggggg.:::.....~~~~~~~~~.....:::gggTTT',
    'TTTgggggf..::::.f...........f.:::..ggTTT', 'TTTTgggg..b...::::::::::::::::..b..gTTTT', 'TTTTTT..f...m...........f.......TTTTTTTT',
    'TTTTTTTT............TTTTTT....TTTTTTTTTT', 'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT', 'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT', 'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT'];
  let FOREST = null;
  function makeForest(){
    const w = 40, h = FMAP.length, N = w * h, I = (x, y) => y * w + x;
    const Z = { id: 'bosque', name: 'BOSQUE AURORA', outdoor: true, w, h, g: [], obj: [], solid: new Uint8Array(N), kind: new Uint8Array(N), at: new Map(), npcs: [], trees: [], bushes: [], rocks: [], plates: [],
      forest: new Uint8Array(N), water: new Uint8Array(N), dirt: new Uint8Array(N), cliff: new Uint8Array(N), flowerT: new Uint8Array(N), pave: null, lights: [], stamps: [], vines: [], shadeRects: [],
      leaves: true, forestShrooms: true, exit: [19, 0], exitDir: 1, exitFace: 1, entry: [19, 1], fireN: 22, flyN: 4, dark: .06,
      rays: [[13 * TS, 2 * TS], [25 * TS, 5 * TS], [5 * TS, 17 * TS], [30 * TS, 24 * TS]] };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = FMAP[y][x] || 'T', i = I(x, y), X = x * TS, Y = y * TS;
      switch (ch) {
        case 'T': Z.forest[i] = 1; Z.solid[i] = 1; break;
        case 'E': Z.kind[i] = 4; Z.dirt[i] = 1; break;
        case ':': Z.dirt[i] = 1; break;
        case 'g': Z.kind[i] = 1; break;
        case '~': Z.water[i] = 1; Z.solid[i] = 1; break;
        case 'W': Z.water[i] = 2; Z.cliff[i] = 1; Z.solid[i] = 1; break;
        case 'C': Z.cliff[i] = 1; Z.solid[i] = 1; break;
        case 'o': Z.solid[i] = 1; break;
        case 'Y': Z.solid[i] = 1; Z.solid[I(x, y - 1)] = 1; Z.trees.push({ k: x < 20 ? 'oak' : 'fruit', v: 2, px: X + 8, py: Y + 13 }); break;
        case 'b': Z.solid[i] = 1; Z.bushes.push({ px: X + 8, py: Y + 14, v: (x + y) % 6 }); break;
        case 'r': Z.solid[i] = 1; Z.rocks.push({ px: X + 8, py: Y + 14, v: 3, big: true }); break;
        case 's': Z.solid[i] = 1; Z.stamps.push(['stump', X + 3, Y + 5]); break;
        case 'l': Z.solid[i] = 1; if (FMAP[y][x - 1] !== 'l') Z.stamps.push(['log', X + 6, Y + 7]); break;
        case 'm': for (let j = 0; j < 4; j++) Z.stamps.push([j === 3 ? 'mushG' : j & 1 ? 'mushR' : 'mushB', X + 1 + j * 4, Y + 6 + (j & 1) * 4]); Z.lights.push([X + 13, Y + 10, 12, '#4ac8e0']); break;
        case 'f': Z.flowerT[i] = 1; break;
      }
    }
    Z.trees.push({ k: 'round', v: 4, px: 22 * TS, py: 22 * TS + 12 });                  // árvore da ilha
    Z.rocks.push({ px: 19 * TS + 4, py: 18 * TS + 12, v: 5 }, { px: 26 * TS + 12, py: 18 * TS + 12, v: 6 });   // pedras no pé da cachoeira
    Z.npcs.push({ skin: 3, x: 31, y: 7, dir: 0, face: 'pokemonrangerf', lines: ['Bem-vindo ao BOSQUE AURORA! Eu cuido das trilhas.', 'A nascente desce pela cachoeira até o lago. Na grama alta aparecem Pokémon selvagens, como na vila.', 'À noite os vagalumes acendem e os cogumelos azuis brilham. Quando chove, o lago fica cheio de ondinhas.'] });
    for (const n of Z.npcs) Z.solid[I(n.x, n.y)] = 1;
    forestTrees(Z, ['deep', 'oak', 'pine', 'deep', 'pineB', 'oak', 'lime', 'deep']);
    decorate(Z);
    return Z;
  }
  function renderOutdoor(Z){
    Z.waterB = World.buildWater(Z); Z.cv = World.buildGround(Z, IMG, blit);
    if (PL.ok) { Z.cv = PL.ground(Z, Z.cv, IMG, blit); Z.waterB = { bodies: [], falls: Z.waterB.falls }; }   // arte do PixelLab
    for (const p of Z.plates) plate(Z.cv.getContext('2d'), p); }
  async function goForest(){
    T.busy = true; T.keys = []; Music.blip(392, .06); setTimeout(() => Music.blip(523, .08), 90);
    await dark(true);
    T.out = { x: T.x, y: MH - 3 };
    if (!FOREST) FOREST = makeForest();
    if (!FOREST.cv) renderOutdoor(FOREST);
    Z = FOREST; T.room = FOREST; T.x = T.x === 26 ? 20 : 19; T.y = 1; T.dir = 0; T.mv = null; T.cool = 3;
    await wait(100); await dark(false);
    T.busy = false; hud(); save();
  }

  // ----- desenho da camada fixa (uma vez)
  const FONT = { '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111',
    P: '111101111100100', C: '111100100100111', M: '101111111101101', L: '100100100100111', I: '111010010010111', G: '111100101101111', A: '010101111101101', D: '110101101101110', E: '111100111100111', X: '101101010101101', V: '101101101101010', S: '111100111001111', '?': '111001011000010' };
  function plate(c, p){
    const w = p.txt.length * 4 + 3, h = 9;
    c.fillStyle = '#3f2631'; c.fillRect(p.x, p.y, w, h);
    c.fillStyle = p.col; c.fillRect(p.x + 1, p.y + 1, w - 2, h - 2);
    c.fillStyle = '#fff';
    [...p.txt].forEach((ch, k) => { const f = FONT[ch]; if (!f) return; for (let i = 0; i < 15; i++) if (f[i] === '1') c.fillRect(p.x + 2 + k * 4 + i % 3, p.y + 2 + Math.floor(i / 3), 1, 1); });
  }
  function renderStatic(){ renderOutdoor(M); }

  // ----- regras de movimento
  function blocked(x, y){
    if (!inb(x, y) || Z.solid[idx(x, y)]) return true;
    if (Z === M) { const g = guardAt(); if (x === g[0] && y === g[1]) return true; }
    return false;
  }
  const okSpot = (x, y) => Number.isInteger(x) && Number.isInteger(y) && inb(x, y) && !blocked(x, y) && M.kind[idx(x, y)] !== 2 && M.kind[idx(x, y)] !== 7 && !(y <= 10 && !ligaOpen());
  function doorLock(b){
    if (b.gym && !Gym.isOpen(b.gym)) return [`${b.name} · ${GYMS[b.gym - 1].city}`, `A porta está trancada. Vença o Ginásio ${b.gym - 1} (${GYMS[b.gym - 2].city}) primeiro.`];
    if (b.liga && !ligaOpen()) return ['A Liga só abre para quem tem as 8 insígnias.'];
    return null;
  }
  const bumpS = t => { if (t - T.bump > 320) { T.bump = t; Music.blip(130, .05); } };
  function tryMove(d, t){
    if (T.dir !== d) T.dir = d;
    if (t < T.hold) return;
    const nx = T.x + DX[d], ny = T.y + DY[d];
    if (blocked(nx, ny)) { if (t - T.bump > 320) { T.bump = t; Music.blip(130, .05); } return; }
    if (Z.kind[idx(nx, ny)] === 4 && d !== (Z.exitDir || 0)) { bumpS(t); return; }
    if (Z.kind[idx(nx, ny)] === 2) {
      if (d !== 1) { if (t - T.bump > 320) { T.bump = t; Music.blip(130, .05); } return; }
      const lock = doorLock(Z.at.get(idx(nx, ny)).b); if (lock) { T.keys = []; say(lock); return; }
    }
    T.mv = { fx: T.x, fy: T.y, tx: nx, ty: ny, t0: t, dur: T.run ? 125 : 215, p: 0 }; T.stepN ^= 1;
  }
  function arrive(){
    T.dirty = true; T.walked++; if (T.cool > 0) T.cool--;
    if (T.walked % WALK_EGG === 0 && Z === M) eggStep();
    const k = Z.kind[idx(T.x, T.y)];
    if (k === 2) { enterDoor(Z.at.get(idx(T.x, T.y)).b); return; }
    if (k === 4) { exitRoom(); return; }
    if (k === 7) { goForest(); return; }
    if (Z.outdoor) { World.step(Z, T.x, T.y, T.dir, T.run); if (k === 1) GRASS.step(idx(T.x, T.y), World.t); }
    if (k === 1) { Music.blip(220 + Math.random() * 60, .03); if (T.cool <= 0 && Math.random() < .1) { encounter(); return; } }
    hud(); scheduleSave();
  }
  // ----- prédios por dentro: porta abre, tela escurece, e o treinador entra na sala
  async function enterDoor(b){
    T.busy = true; T.keys = [];
    Music.blip(523, .06); setTimeout(() => Music.blip(784, .08), 90);
    T.door = { x: T.x, y: T.y, t: performance.now() };
    await wait(220);
    await dark(true);
    T.door = null; T.out = { x: T.x, y: T.y + 1 };
    goRoom(b);
    await wait(120);
    await dark(false);
    T.busy = false; hud(); save();
  }
  function goRoom(b){
    if (!b.room) b.room = makeRoom(b);
    if (!b.room.cv && IMG.base) renderRoom(b.room);
    if (!T.out || Z === M) T.out = T.out || { x: b.x + b.door, y: b.y + b.rh + 2 };
    Z = b.room; T.room = b.room; T.x = Z.entry[0]; T.y = Z.entry[1]; T.dir = 1; T.mv = null;
    return Z;
  }
  async function exitRoom(){
    T.busy = true; T.keys = []; Music.blip(784, .06); setTimeout(() => Music.blip(523, .08), 90);
    await dark(true);
    const b = Z.b, o = T.out || { x: b.x + b.door, y: b.y + b.rh + 2 }, face = Z.exitFace || 0;
    Z = M; T.room = null; T.x = o.x; T.y = o.y; T.dir = face; T.cool = 3; T.from = false; T.out = null;
    await wait(100); await dark(false);
    T.busy = false; hud(); save();
  }
  // conversa com quem atende: a última fala pergunta se quer abrir o modo
  function run(a){
    const L = typeof a.lines === 'function' ? a.lines() : a.lines;
    if (a.face && !T.face) T.face = a.face;
    if (!a.go) { say(L); return; }
    say(L, null, { q: typeof a.ask === 'function' ? a.ask() : a.ask, yes: a.yes, go: () => open(a) });
  }
  async function open(a){
    T.busy = true; T.keys = []; T.from = true;
    Music.blip(880, .06); setTimeout(() => Music.blip(1320, .08), 90);
    await dark(true);
    T.busy = false; T.back = true; save();
    if (typeof a.go === 'function') a.go(); else location.hash = a.go;
  }
  function goBack(){ location.hash = 'mapa'; }

  const CARPET = { teal: 7, green: 10, orange: 13, gframe: 16, oframe: 19, tframe: 22 };
  function makeRoom(b){
    const D = (b.gym ? ROOM.gym : ROOM[b.id])(b);
    const w = D.w || 13, h = D.h || 10, I = (x, y) => y * w + x, ex = D.exit != null ? D.exit : w >> 1;
    const R = { id: b.id, b, name: D.name, w, h, D, solid: new Uint8Array(w * h), kind: new Uint8Array(w * h), at: new Map(), npcs: [], obj: [], deco: [], carpets: [], exit: [ex, h - 1], entry: [ex, h - 2] };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (y < 2 || x === 0 || x === w - 1 || y === h - 1) R.solid[I(x, y)] = 1;
    R.solid[I(ex, h - 1)] = 0; R.kind[I(ex, h - 1)] = 4;
    D.build({
      put: (sh, c, r, x, y, block = true) => { R.obj.push([sh, c, r, x, y]); if (block) R.solid[I(x, y)] = 1; },
      act: (x, y, a) => R.at.set(I(x, y), { t: 'act', a }),
      block: (x, y) => { R.solid[I(x, y)] = 1; },
      npc: n => { if (n.ph == null) n.ph = n.x * 131 + n.y * 71; if (n.act && n.face && !n.act.face) n.act.face = n.face; R.npcs.push(n); R.solid[I(n.x, n.y)] = 1; },
      carpet: (x0, y0, x1, y1, k) => R.carpets.push([x0, y0, x1, y1, CARPET[k]]),
      draw: f => R.deco.push(f),
    }, R);
    return R;
  }
  function renderRoom(R){
    const D = R.D, w = R.w, h = R.h, [ex, ey] = R.exit;
    const cv = document.createElement('canvas'); cv.width = w * TS; cv.height = h * TS; const c = cv.getContext('2d');
    const [fs, fc, fr] = D.floor;
    for (let y = 2; y < h - 1; y++) for (let x = 1; x < w - 1; x++) blit(c, fs, fc, fr, x * TS, y * TS);
    blit(c, fs, fc, fr, ex * TS, ey * TS);
    for (const [x0, y0, x1, y1, r0] of R.carpets) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++)
      blit(c, 'base', 10 + (x === x0 ? 0 : x === x1 ? 2 : 1), r0 + (y === y0 ? 0 : y === y1 ? 2 : 1), x * TS, y * TS);
    // parede do fundo (2 linhas de tijolo), sombra no pé da parede, laterais e frente
    const [wa, wb] = D.wall || [[6, 4], [7, 5]];
    for (let x = 0; x < w; x++) { blit(c, 'base', wa[0], wa[1], x * TS, 0); blit(c, 'base', wb[0], wb[1], x * TS, TS); }
    c.fillStyle = 'rgba(20,10,20,.22)'; c.fillRect(0, 2 * TS, w * TS, 3);
    c.fillStyle = '#3f2631'; c.fillRect(0, 0, w * TS, 2); c.fillRect(0, 2 * TS - 1, w * TS, 1);
    const wall = (x0, y0, ww, hh) => { c.fillStyle = '#3f2631'; c.fillRect(x0, y0, ww, hh); c.fillStyle = '#6b4a35'; c.fillRect(x0 + 2, y0 + 2, ww - 4, hh - 4); c.fillStyle = '#86603f'; c.fillRect(x0 + 2, y0 + 2, ww - 4, 2); };
    wall(0, 0, TS, h * TS); wall((w - 1) * TS, 0, TS, h * TS);
    wall(0, (h - 1) * TS, ex * TS, TS); wall((ex + 1) * TS, (h - 1) * TS, (w - ex - 1) * TS, TS);
    // capacho da porta
    c.fillStyle = '#3f2631'; c.fillRect(ex * TS + 1, ey * TS + 3, 14, 11); c.fillStyle = '#b5523b'; c.fillRect(ex * TS + 2, ey * TS + 4, 12, 9);
    c.fillStyle = '#e0862f'; for (let i = 0; i < 3; i++) c.fillRect(ex * TS + 3, ey * TS + 5 + i * 3, 10, 1);
    for (const [sh, col, row, x, y] of R.obj) blit(c, sh, col, row, x * TS, y * TS);
    for (const f of R.deco) f(c);
    R.cv = cv;
  }
  function nest(c, x, y){
    const X = x * TS, Y = y * TS;
    c.fillStyle = '#3f2631'; c.fillRect(X + 1, Y + 9, 14, 6); c.fillStyle = '#9a5f22'; c.fillRect(X + 2, Y + 10, 12, 4); c.fillStyle = '#c98a3a'; c.fillRect(X + 3, Y + 10, 10, 1);
    c.fillStyle = '#3f2631'; c.fillRect(X + 6, Y + 1, 4, 1); c.fillRect(X + 5, Y + 2, 6, 1); c.fillRect(X + 4, Y + 3, 8, 8);
    c.fillStyle = '#fff6dc'; c.fillRect(X + 6, Y + 2, 4, 1); c.fillRect(X + 5, Y + 3, 6, 7);
    c.fillStyle = '#5cc44a'; c.fillRect(X + 6, Y + 4, 2, 2); c.fillRect(X + 9, Y + 6, 2, 2); c.fillStyle = '#fff'; c.fillRect(X + 6, Y + 3, 1, 1);
  }
  const plant = (A, ...xy) => xy.forEach(([x, y], i) => A.put('indoor', 16 + (i % 2), 0, x, y));
  const ROOM = {
    pc: () => ({ name: 'PC DA VILA', floor: ['base', 7, 2], build(A){
      const act = { lines: ['Olá! Este é o PC da Vila Aurora.', 'Os Pokémon que você captura ficam guardados nas caixas daqui.'], ask: 'Abrir as caixas do PC?', go: 'pc' };
      [0, 1, 2, 3, 2, 1, 0].forEach((k, i) => { A.put('indoor', k, 14, 3 + i, 4); A.act(3 + i, 4, act); });
      A.npc({ x: 6, y: 3, spr: ['city', 0, 9], face: 'nurse', act });
      const pcA = { lines: ['É o computador do PC. Na tela aparecem as suas caixas de Pokémon.'], ask: 'Ligar o computador?', go: 'pc' };
      for (const x of [10, 11]) { A.put('indoor', x + 15, 8, x, 2); A.put('indoor', x + 15, 9, x, 3); A.act(x, 3, pcA); }
      A.carpet(4, 6, 8, 7, 'teal');
      plant(A, [1, 2], [1, 8], [11, 8]);
      A.put('indoor', 20, 12, 3, 1); A.put('indoor', 21, 12, 4, 1); A.put('indoor', 19, 13, 8, 1);
    } }),
    market: () => ({ name: 'POKE MARKET', floor: ['base', 8, 2], build(A){
      const act = { lines: ['Bem-vindo ao Poké Market!', 'Temos Poké, Great e Ultra Balls, e também Berries, Potions e Revive.'], ask: 'Ver os produtos?', go: 'market' };
      const SH = [['base', 16, 6], ['indoor', 19, 17], ['base', 17, 6], ['indoor', 20, 17], ['base', 18, 6], ['indoor', 21, 17]];
      for (let x = 1; x <= 11; x++) { const t = SH[(x - 1) % SH.length]; A.put(t[0], t[1], t[2], x, 2); A.act(x, 2, { lines: ['Prateleiras cheias de frutas, Berries e Poké Bolas.'] }); }
      [5, 6, 4, 0].forEach((k, i) => { A.put('indoor', k, 14, 1 + i, 5); A.act(1 + i, 5, act); });
      A.npc({ x: 2, y: 4, spr: ['city', 0, 10], face: 'clerk', act });
      for (const [y, r] of [[5, 4], [7, 5]]) for (let i = 0; i < 3; i++) { A.put('base', 11 + i, r, 7 + i, y); A.act(7 + i, y, { lines: ['Produtos em promoção. O caixa fica no balcão da esquerda.'] }); }
      A.put('base', 23, 0, 11, 4); A.put('base', 24, 0, 11, 5); A.put('base', 26, 0, 11, 7);
      plant(A, [1, 8]);
    } }),
    gym: b => { const n = b.gym, g = GYMS[n - 1];
      const CK = { rock: 'orange', water: 'teal', electric: 'oframe', grass: 'green', poison: 'tframe', psychic: 'gframe', fire: 'orange', ground: 'oframe' };
      return { name: `GINASIO ${n}`, floor: ['base', 6, 2], build(A){
        const act = { lines: () => Gym.has(n) ? ['De volta, treinador?', `A Insígnia ${g.badge} já é sua. A revanche não dá PokéMoedas, mas vale o treino.`]
                                         : [`Eu sou ${g.leader}, líder do Ginásio de ${g.city}!`, `Meus Pokémon são do tipo ${TYPE_PT[g.t]}. Vença e a Insígnia ${g.badge} é sua.`],
          ask: () => Gym.has(n) ? 'Quer a revanche?' : 'Começar a batalha?', yes: 'BATALHAR',
          go: () => { location.hash = 'ginasios'; setTimeout(() => Gym.challenge(n), 80); } };
        A.carpet(5, 3, 7, 8, CK[g.t] || 'teal');
        A.npc({ x: 6, y: 3, skin: n % 6, dir: 0, face: g.spr, act });
        for (const [x, y] of [[3, 3], [9, 3], [3, 6], [9, 6]]) { A.put('base', 15, 5, x, y); A.act(x, y, { lines: [`Uma estátua do Ginásio de ${g.city}. Embaixo está escrito: Líder ${g.leader}.`] }); }
        for (const x of [2, 4, 8, 10]) A.put('base', 51, [0, 3, 6][n % 3], x, 1);
        A.draw(c => plate(c, { x: 6 * TS + 8 - Math.round((String(n).length * 4 + 3) / 2), y: TS + 3, txt: String(n), col: g.col }));
      } };
    },
    liga: () => ({ name: 'LIGA POKEMON', w: 15, h: 12, floor: ['base', 7, 2], build(A){
      const act = { lines: ['Bem-vindo à LIGA POKÉMON!', 'Escolha 5 cartas e vença Neve, Tora, Morgana, Draco e a Campeã Aurora, uma luta depois da outra.'], ask: 'Entrar na Liga?', yes: 'ENTRAR',
        go: () => { Gym.select(9); location.hash = 'ginasios'; } };
      A.carpet(6, 3, 8, 10, 'oframe');
      A.npc({ x: 7, y: 3, skin: 4, dir: 0, face: 'leaguestafff', act });
      for (const y of [4, 6, 8]) for (const x of [4, 10]) { A.put('base', 15, 5, x, y); A.act(x, y, { lines: ['A estátua de um campeão do Hall da Fama.'] }); }
      for (const x of [2, 5, 9, 12]) A.put('base', 51, 0, x, 1);
      plant(A, [1, 2], [13, 2], [1, 10], [13, 10]);
      A.draw(c => plate(c, { x: 7 * TS + 8 - 9, y: TS + 3, txt: 'LIGA', col: '#e0a81c' }));
    } }),
    casa: () => ({ name: 'SUA CASA', floor: ['base', 8, 2], build(A){
      const egg = { lines: ['O ovo do dia está aqui no ninho, quentinho perto da lareira.'], ask: 'Olhar o ovo?', go: 'ovo' };
      A.put('base', 13, 0, 6, 1);
      A.block(6, 3); A.act(6, 3, egg); A.draw(c => nest(c, 6, 3));
      A.put('base', 17, 3, 10, 2); A.put('base', 17, 4, 10, 3);
      A.put('base', 26, 5, 11, 2); A.put('base', 26, 6, 11, 3);
      A.put('indoor', 23, 8, 1, 2); A.put('indoor', 24, 8, 2, 2); A.put('indoor', 23, 9, 1, 3); A.put('indoor', 24, 9, 2, 3);
      A.act(1, 3, { lines: ['Um piano. Você toca umas notas da música da vila.'] }); A.act(2, 3, { lines: ['Um piano. Você toca umas notas da música da vila.'] });
      A.put('base', 19, 6, 3, 6); A.put('base', 20, 6, 4, 6);
      A.carpet(5, 5, 7, 6, 'green');
      A.npc({ x: 9, y: 6, skin: 1, dir: 0, face: 'mom-johto', lines: ['Bom dia! O seu ovo está no ninho, perto da lareira.', 'Para sair, é só passar pelo capacho da porta.'] });
      plant(A, [1, 8], [11, 8]);
    } }),
    lab: () => ({ name: 'LABORATORIO', floor: ['base', 7, 2], build(A){
      const act = { lines: ['Olá! Eu estudo todos os Pokémon.', 'A Pokédex tem os 1.025, com tipos, evoluções e golpes. Cada ficha que você abre conta no Ranking.'], ask: 'Abrir a Pokédex?', go: 'dex' };
      const BK = [46, 47, 48, 49, 43, 44, 45];
      for (let x = 1; x <= 11; x++) { A.put('base', BK[x % BK.length], 14, x, 2); A.act(x, 2, { lines: ['Livros sobre os Pokémon de todas as regiões.'] }); }
      A.npc({ x: 6, y: 4, skin: 2, dir: 0, face: 'oak', act });
      for (const [x, k] of [[2, 7], [3, 8], [9, 4], [10, 7]]) { A.put('indoor', k, 14, x, 6); A.act(x, 6, { lines: ['Equipamentos do laboratório. Melhor não mexer.'] }); }
      plant(A, [1, 8], [11, 8]);
    } }),
    arena: () => ({ name: 'ARENA', floor: ['base', 6, 2], build(A){
      A.carpet(3, 3, 9, 7, 'gframe');
      A.npc({ x: 2, y: 5, skin: 3, dir: 3, face: 'leaguestaff', act: { lines: ['Eu sou o juiz da Arena.', 'Aqui se joga a Batalha de cartas livre: 5 cartas contra a CPU.'], ask: 'Jogar uma partida livre?', yes: 'JOGAR', go: 'batalha' } });
      A.npc({ x: 10, y: 5, skin: 5, dir: 2, face: 'acetrainerf', act: { lines: ['Aqui a gente desafia os times dos amigos!', 'Registre 5 Pokémon do seu PC e lute contra os times dos outros treinadores.'], ask: 'Ir para a Batalha contra amigos?', go: 'amigos' } });
      for (const x of [2, 4, 8, 10]) A.put('base', 51, 3, x, 1);
      plant(A, [1, 2], [11, 2], [1, 8], [11, 8]);
    } }),
    escola: () => ({ name: 'ESCOLA', floor: ['base', 8, 2], build(A){
      const act = { lines: ['Bem-vindo à aula!', 'Eu mostro a silhueta e você diz qual Pokémon é. Cada acerto seguido aumenta a sua sequência.'], ask: 'Começar o "Quem é esse Pokémon?"', yes: 'COMECAR', go: 'jogo' };
      for (let i = 0; i < 3; i++) { A.put('indoor', 16 + i, 14, 5 + i, 1); A.act(5 + i, 1, act); }
      A.npc({ x: 8, y: 3, skin: 1, dir: 0, face: 'teacher', act });
      for (const y of [5, 7]) for (const x of [2, 4, 8, 10]) { A.put('base', 25, 4, x, y); A.act(x, y, { lines: ['Uma carteira com um caderno cheio de desenhos de Pokémon.'] }); }
      plant(A, [1, 2], [11, 2]);
    } }),
  };
  // grama alta: o servidor sorteia na hora. Item = aviso no topo e você segue andando; Pokémon = direto para a tela de captura
  async function encounter(){
    T.busy = true; T.keys = []; if (Z.outdoor) { World.shake(Z, T.x, T.y); GRASS.shake(idx(T.x, T.y), World.t); }
    const req = Safari.mapEncounter().catch(() => ({ none: 'Sem conexão com o servidor. Tente de novo.' }));
    Music.fx('rustle');
    const r = await req;
    if (!T.active) { T.busy = false; return; }
    if (!r.species) {
      T.cool = r.item ? 6 : 3; T.busy = false; hud();
      if (r.item) { note(r.text, 'item'); Music.fx('item'); }
      else if (r.none) note(r.none, 'warn');
      return;
    }
    T.bang = performance.now(); Music.blip(880, .06); setTimeout(() => Music.blip(1175, .12), 100);
    await wait(650);
    if (!T.active) { T.busy = false; return; }
    await fade(3);
    T.cool = 4; save(); T.busy = false; T.from = true;
    location.hash = 'captura';
  }
  // aviso no topo do mapa (itens achados na grama e recados), some sozinho
  function note(txt, kind){
    let n = $('#twnote'); if (!n) { n = document.createElement('div'); n.id = 'twnote'; n.className = 'tw-note'; n.setAttribute('role', 'status'); n.setAttribute('aria-live', 'polite'); $('.tw-stage').appendChild(n); }
    n.className = 'tw-note ' + (kind || ''); n.textContent = txt; n.classList.remove('show'); void n.offsetWidth; n.classList.add('show');
    clearTimeout(note.t); note.t = setTimeout(() => n.classList.remove('show'), 2600);
  }
  async function fade(n = 1){
    const f = $('#twflash'); f.style.background = '#fff'; if (reduced) { await wait(250); return; }
    f.hidden = false;
    for (let i = 0; i < n; i++) await f.animate([{ opacity: 0 }, { opacity: n > 1 ? .95 : 1 }, { opacity: n > 1 ? 0 : 1 }], { duration: n > 1 ? 260 : 380, fill: 'forwards' }).finished;
    setTimeout(() => { f.hidden = true; f.getAnimations().forEach(a => a.cancel()); }, 400);
  }
  // escurece (dir = 1) ou clareia (dir = 0) a tela, como ao passar por uma porta
  async function dark(on){
    const f = $('#twflash'); f.style.background = '#000'; f.getAnimations().forEach(a => a.cancel());
    f.hidden = false; f.style.opacity = on ? 0 : 1;
    if (!reduced) await f.animate([{ opacity: on ? 0 : 1 }, { opacity: on ? 1 : 0 }], { duration: 260, fill: 'forwards' }).finished;
    f.getAnimations().forEach(a => a.cancel()); f.style.opacity = on ? 1 : 0; if (!on) f.hidden = true;
  }
  function eggStep(){
    Egg.step('walk').then(r => { if (r && r.gained) pop(`+1 PASSO NO OVO (${r.steps}/20)`); hud(); });
  }

  // ----- conversa (a última fala pode ter uma pergunta SIM / NÃO)
  function say(lines, done, ask){ T.dlg = { lines: lines.slice(), i: 0, done, ask, sel: 0, face: T.face || null }; T.face = null; if (ask) T.dlg.lines.push(ask.q); paintDlg(); Music.blip(990, .03); }
  function paintDlg(){
    const d = T.dlg; if (!d) { showMsg(null); return; }
    const last = d.i === d.lines.length - 1;
    if (last && d.ask) { const m = $('#twmsg'); m.hidden = false; m.classList.toggle('has-face', !!d.face);
      m.innerHTML = `${faceImg(d.face)}${esc(d.lines[d.i])}<span class="tw-ask"><button data-yes="1" class="${d.sel === 0 ? 'on' : ''}">▶ ${esc(d.ask.yes || 'SIM')}</button><button data-yes="0" class="${d.sel === 1 ? 'on' : ''}">▶ ${esc(d.ask.no || 'NAO')}</button></span>`; return; }
    showMsg(d.lines[d.i], !last, d.face);
  }
  // retrato de quem está falando (personagem dos jogos, sprite do Showdown guardado no site)
  const faceImg = f => f ? `<span class="tw-face">${SPR.trainerImg(f)}</span>` : '';
  function showMsg(txt, more, face){ const m = $('#twmsg'); m.hidden = !txt; m.classList.toggle('has-face', !!(txt && face)); if (txt) m.innerHTML = `${txt && face ? faceImg(face) : ''}${esc(txt)}${more ? ' <b class="tw-more">▼</b>' : ''}`; }
  function next(yes){
    const d = T.dlg; if (!d || d.auto) return;
    const last = d.i === d.lines.length - 1;
    if (last && d.ask) { const ok = yes != null ? yes : d.sel === 0; T.dlg = null; showMsg(null); Music.blip(ok ? 1320 : 440, .05); if (ok) d.ask.go(); else if (d.done) d.done(); return; }
    d.i++; if (d.i < d.lines.length) { paintDlg(); Music.blip(990, .03); return; }
    T.dlg = null; showMsg(null); if (d.done) d.done();
  }
  function choose(k){ const d = T.dlg; if (!d || !d.ask || d.i !== d.lines.length - 1) return false; d.sel = k; Music.blip(660, .03); paintDlg(); return true; }
  function pop(txt){ T.pop = { txt, t: performance.now() }; }
  function interact(){
    if (T.busy || T.mv) return;
    if (T.dlg) { next(); return; }
    const fx = T.x + DX[T.dir], fy = T.y + DY[T.dir]; if (!inb(fx, fy)) return;
    const g = Z === M ? guardAt() : [-1, -1];
    if (fx === g[0] && fy === g[1]) {
      T.face = 'policeman'; say(ligaOpen() ? ['Você tem as 8 insígnias! O portão da Liga está aberto. Boa sorte!'] : [`Alto lá! Só passa quem tem as 8 insígnias. Você tem ${Gym.count}.`]); return; }
    const n = Z.npcs.find(p => p.x === fx && p.y === fy);
    if (n) { n.dir = [1, 0, 3, 2][T.dir]; T.face = n.face; if (n.act) run(n.act); else say(n.lines); return; }
    const a = Z.at.get(idx(fx, fy)); if (!a) return;
    if (a.t === 'talk') { T.face = a.face; say(a.lines); return; }
    if (a.t === 'act') { T.face = a.face; run(a.a); return; }
    const b = a.b;
    if (b.gym) { const gy = GYMS[b.gym - 1], has = Gym.has(b.gym);
      say([`${b.name} · ${gy.city}`, `Líder ${gy.leader} · tipo ${TYPE_PT[gy.t]} · Insígnia ${gy.badge}${has ? ' (já é sua)' : ''}.`, Gym.isOpen(b.gym) ? 'A porta fica embaixo: entre para desafiar o líder.' : `Trancado: vença o Ginásio ${b.gym - 1} primeiro.`]); return; }
    if (b.liga) { say([`LIGA POKÉMON`, `Elite 4 e Campeã. ${League.titles ? `Você já foi campeão ${League.titles} ${League.titles > 1 ? 'vezes' : 'vez'}.` : 'Vença as 5 lutas seguidas para entrar no Hall da Fama.'}`]); return; }
    say([b.about || b.name]);
  }

  // ----- salvar a posição
  function scheduleSave(){ clearTimeout(T.saveT); T.saveT = setTimeout(save, 2500); }
  async function save(){
    clearTimeout(T.saveT); if (!Rank.me) return;
    T.dirty = false;
    const o = Z && Z !== M && T.out ? { x: T.out.x, y: T.out.y, dir: 0 } : { x: T.x, y: T.y, dir: T.dir };   // dentro de um prédio, guarda a porta
    store.set(lkey(), JSON.stringify({ ...o, skin: T.skin }));
    if (online()) { try { await Rank.rpc('pokehub_town_save', { ...ids(), p_x: o.x, p_y: o.y, p_dir: o.dir, p_skin: T.skin }); } catch (e) { console.warn('mapa', e.message); } }
  }
  async function load(){
    let d = null;
    if (online()) { try { d = one(await Rank.rpc('pokehub_town_state', ids())); } catch (e) { console.warn('mapa', e.message); } }
    if (!d) { try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} }
    Z = M; T.room = null;
    if (d && okSpot(d.x, d.y)) { T.x = d.x; T.y = d.y; T.dir = (d.dir | 0) % 4; } else { [T.x, T.y] = START; T.dir = 0; }
    T.skin = d && d.skin != null ? (d.skin | 0) % SKINS : 0;
    T.loaded = true;
  }

  // ----- grama alta do mapa (v9): moitas em pixel art desenhadas no código, 2 fileiras de tufos por tile
  // (a de trás fica atrás do personagem, a da frente esconde as pernas), balançam com o vento, abrem quando você pisa
  // e tremem sozinhas de vez em quando. Arte: 16 x 22 px (6 px passam do tile para cima).
  const GRASS = (() => {
    const PAL = { back: ['#1d4a2c', '#2b6b37', '#3f8a3e', '#5aa848'], front: ['#1b4529', '#33803b', '#4fa346', '#7cc85a', '#b5e57c'] };
    const C = new Map(), hit = new Map(); let rust = null, nextR = 2;
    // um tufo: 3 a 4 folhas pontudas saindo da mesma base
    function blades(v, row){
      const R = World.rnd(v * 131 + row * 17 + 5), out = [], base = row ? 21 : 13, n = row ? 3 : 3, x0 = row ? 0 : 2.5;
      for (let c = 0; c < n; c++) {
        const cx = x0 + 2.7 + c * (16 / n) + (R() - .5) * 1.2;
        for (const [dx, lean, hg] of [[-1.6, -2.2, 6 + R() * 2], [0, (R() - .5) * 1.2, 9 + R() * 2], [1.6, 2.2, 6 + R() * 2], [R() < .5 ? -.6 : .6, (R() - .5) * 3, 7 + R() * 2]])
          out.push({ x: cx + dx * .6, lean, hg: Math.round(row ? hg : hg - 1), base, side: Math.sign(cx - 8) || 1 });
      }
      return out;
    }
    // mode: 0 normal, 1 pisada (abre para os lados e abaixa), 2 tremendo; amp = vento em pixels no topo
    function frame(v, row, amp, mode){
      const key = v + '|' + row + '|' + amp + '|' + mode; let cv = C.get(key); if (cv) return cv;
      const W = 18, H = 22, on = new Int8Array(W * H).fill(-1), P = row ? PAL.front : PAL.back;
      for (const b of blades(v, row)) {
        const hg = mode === 1 ? Math.max(3, b.hg - 3) : b.hg, push = mode === 1 ? b.side * 2.5 : 0;
        for (let y = 0; y < hg; y++) {
          const f = y / hg, x = Math.round(1 + b.x + (b.lean + amp + push) * f * f), yy = b.base - y;
          const tone = y >= hg - 1 ? P.length - 1 : f > .6 ? P.length - 2 : f > .25 ? P.length - 3 : 1;
          const wide = y < hg * .45 ? 1 : 0;
          for (let k = 0; k <= wide; k++) { const xx = x + k; if (xx >= 0 && xx < W && yy >= 0) on[yy * W + xx] = Math.max(on[yy * W + xx], k ? Math.max(1, tone - 1) : tone); }
        }
      }
      cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const q = on[y * W + x];
        if (q >= 0) { c.fillStyle = P[q]; c.fillRect(x, y, 1, 1); }
        else if ((x > 0 && on[y * W + x - 1] >= 0) || (x < W - 1 && on[y * W + x + 1] >= 0) || (y < H - 1 && on[(y + 1) * W + x] >= 0)) { c.fillStyle = P[0]; c.fillRect(x, y, 1, 1); }
      }
      C.set(key, cv); return cv;
    }
    const vOf = i => (i * 7 + (i >> 3)) % 5;
    function state(i, t, X, Y){
      const h = hit.get(i); if (h != null && t - h < .45) return [0, 1];
      if (rust && rust.i === i && t - rust.t < 1) return [(Math.floor(t * 16) & 1) ? 1 : -1, 2];
      const w = Math.sin(t * 1.7 + X * .045 + Y * .02) + Math.sin(t * .63 + X * .011) * .6;
      return [w > .9 ? 1 : w < -.9 ? -1 : 0, 0];
    }
    function list(Z){ if (!Z.tallList) { Z.tallList = []; for (let i = 0; i < Z.w * Z.h; i++) if (Z.kind[i] === 1) Z.tallList.push(i); } return Z.tallList; }
    // as duas fileiras de todos os tiles visíveis (antes das pessoas)
    function drawAll(l, Z, ix, iy, t, V){
      const L = list(Z); if (!L.length) return;
      if ((nextR -= 1 / 60) <= 0) { nextR = 1.5 + Math.random() * 3; const c = L.filter(i => { const X = (i % Z.w) * TS, Y = ((i / Z.w) | 0) * TS; return X > V.x && X < V.x + V.w - 16 && Y > V.y && Y < V.y + V.h - 16; }); if (c.length) rust = { i: c[Math.floor(Math.random() * c.length)], t }; }
      for (const i of L) {
        const X = (i % Z.w) * TS, Y = ((i / Z.w) | 0) * TS; if (X < V.x - 18 || X > V.x + V.w || Y < V.y - 8 || Y > V.y + V.h + 8) continue;
        const [a, m] = state(i, t, X, Y), v = vOf(i);
        l.drawImage(frame(v, 0, a, m), X - 1 - ix, Y - 6 - iy);
        l.drawImage(frame(v, 1, a, m), X - 1 - ix, Y - 6 - iy);
      }
    }
    // a fileira da frente de novo, por cima das pernas de quem está no tile
    function front(l, Z, i, ix, iy, t){ const X = (i % Z.w) * TS, Y = ((i / Z.w) | 0) * TS, [a, m] = state(i, t, X, Y); l.drawImage(frame(vOf(i), 1, a, m), X - 1 - ix, Y - 6 - iy); }
    return { drawAll, front, step: (i, t) => hit.set(i, t), shake: (i, t) => { rust = { i, t }; } };
  })();
  // ----- personagens do mapa (v9): arte do PixelLab no tamanho do mapa (o jogador tem ~20 px, um pouco mais que 1 tile)
  // assets/pixellab/treinador.png: 4 linhas (frente, esquerda, direita, costas) x 5 quadros (parado + 4 do andar), células 23x23,
  // pés na linha 20. "Trocar visual" troca as cores da roupa no código (o boné, a jaqueta e a mochila mudam de tom; pele e cabelo ficam).
  // assets/pixellab/moradores.png: 8 moradores de frente, células 16x18 (pés na base).
  const PIX = (() => {
    const P = { ok: false, tr: null, np: null, skins: [] }, C = 23, NW = 16, NH = 18;
    const load = src => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = src; });
    Promise.all([load('assets/pixellab/treinador.png'), load('assets/pixellab/moradores.png')]).then(([a, b]) => { if (a && b) { P.tr = a; P.np = b; P.ok = true; } });
    const HUE = [0, 130, 205, 280, 45, 320];
    function skin(k){
      if (!k || !P.ok) return P.tr;
      if (P.skins[k]) return P.skins[k];
      const cv = document.createElement('canvas'); cv.width = P.tr.width; cv.height = P.tr.height; const c = cv.getContext('2d'); c.drawImage(P.tr, 0, 0);
      const im = c.getImageData(0, 0, cv.width, cv.height), d = im.data;
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dd = mx - mn;
        if (dd < .18) continue;                                         // cinzas, branco, preto e cabelo ficam
        const sat = dd / (1 - Math.abs(2 * l - 1));
        let h = mx === r ? ((g - b) / dd) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; h *= 60; if (h < 0) h += 360;
        if (h > 8 && h < 44 && l > .45) continue;                          // pele (tons claros de laranja)
        h = (h + HUE[k]) % 360;
        const q = (1 - Math.abs(2 * l - 1)) * sat, x = q * (1 - Math.abs((h / 60) % 2 - 1)), m = l - q / 2;
        const [R, G, B] = h < 60 ? [q, x, 0] : h < 120 ? [x, q, 0] : h < 180 ? [0, q, x] : h < 240 ? [0, x, q] : h < 300 ? [x, 0, q] : [q, 0, x];
        d[i] = (R + m) * 255; d[i + 1] = (G + m) * 255; d[i + 2] = (B + m) * 255;
      }
      c.putImageData(im, 0, 0); P.skins[k] = cv; return cv;
    }
    // jogador: dir 0 baixo, 1 cima, 2 esquerda, 3 direita; fr = -1 parado ou 0-3 do andar
    function player(l, x, y, dir, fr, k){
      if (!P.ok) return false;
      const row = [0, 3, 1, 2][dir], col = fr < 0 ? 0 : 1 + fr;
      l.drawImage(skin(k), col * C, row * C, C, C, x - 4, y - 5, C, C); return true;
    }
    // morador i (0-7), com "respiração" de 1 px de vez em quando
    function npc(l, i, x, y, t, ph){
      if (!P.ok) return false;
      const up = Math.floor((t * 1000 + (ph || 0)) / 1100) % 3 === 0 ? 1 : 0;
      l.drawImage(P.np, i * NW, 0, NW, NH - 4, x, y - 2 + up, NW, NH - 4);
      l.drawImage(P.np, i * NW, NH - 4, NW, 4, x, y + NH - 6, NW, 4); return true;
    }
    return { player, npc, get ok(){ return P.ok; } };
  })();
  // quem é quem: nome do personagem (o mesmo do retrato na conversa) -> morador do PixelLab
  // 0 rapaz de chapéu, 1 senhor de terno, 2 enfermeira, 3 professor, 4 moça de vestido verde, 5 vovô de bengala, 6 moça de avental, 7 policial
  const NPC_ART = { backpacker: 0, pokemonrangerf: 0, youngster: 0, acetrainer: 0, brock: 0, leaguestaff: 1, leaguestafff: 1, koga: 1, nurse: 2, oak: 3,
    picnicker: 4, acetrainerf: 4, misty: 4, erika: 4, roxanne: 4, teacher: 5, blaine: 5, clerk: 6, 'mom-johto': 6, sabrina: 6, policeman: 7, ltsurge: 7 };
  const npcArt = f => NPC_ART[f] != null ? NPC_ART[f] : 0;
  const LIGA_GUARD = { ph: 300 };
  // ----- desenho por quadro
  function drawChar(c, skin, dir, fr, x, y, s){
    const col = dir === 0 ? 1 : dir === 1 ? 2 : 0, row = skin * 3 + fr;
    if (dir === 3) { c.save(); c.translate(x + TS * s, y); c.scale(-1, 1); c.drawImage(IMG.chars, col * TS, row * TS, TS, TS, 0, 0, TS * s, TS * s); c.restore(); }
    else c.drawImage(IMG.chars, col * TS, row * TS, TS, TS, x, y, TS * s, TS * s);
  }
  // tudo é desenhado num canvas em pixels de arte (World.layer) e ampliado no fim com escala inteira;
  // a fração da câmera vira um deslocamento do canvas final, então a rolagem continua suave
  function draw(t){
    const cv = $('#twcv'), c = cv.getContext('2d'), s = T.s, vw = cv.width / s, vh = cv.height / s, wt = World.t;
    let px = T.x * TS, py = T.y * TS;
    if (T.mv) { px = (T.mv.fx + (T.mv.tx - T.mv.fx) * T.mv.p) * TS; py = (T.mv.fy + (T.mv.ty - T.mv.fy) * T.mv.p) * TS; }
    const fit = (p, v, m) => m <= v ? (m - v) / 2 : Math.max(0, Math.min(m - v, p - v / 2));
    let cx = fit(px + TS / 2, vw, Z.w * TS), cy = fit(py + TS / 2, vh, Z.h * TS);
    cx = Math.round(cx * s) / s; cy = Math.round(cy * s) / s;
    const ix = Math.floor(cx), iy = Math.floor(cy), LW = Math.ceil(vw) + 2, LH = Math.ceil(vh) + 2;
    const L = World.layer(LW, LH), l = L.getContext('2d'), V = { x: ix, y: iy, w: LW, h: LH }; T.view = V;
    l.imageSmoothingEnabled = false; l.globalAlpha = 1; l.globalCompositeOperation = 'source-over';
    l.fillStyle = Z.outdoor ? '#244a33' : '#1b1420'; l.fillRect(0, 0, LW, LH);
    l.drawImage(Z.cv, -ix, -iy);
    const rx = v => Math.round(v - ix), ry = v => Math.round(v - iy);
    if (Z.outdoor && PL.ok) { World.drawWater(l, Z, ix, iy, wt); PL.drawWater(l, Z, ix, iy, wt); }
    else if (Z.outdoor) { World.drawWater(l, Z, ix, iy, wt); World.drawPlants(l, Z, ix, iy, wt, V); }
    if (Z.outdoor) GRASS.drawAll(l, Z, ix, iy, wt, V);
    // sombra macia embaixo de quem anda
    const shadow = (x, y) => { l.fillStyle = 'rgba(30,20,40,.26)'; l.fillRect(rx(x + 3), ry(y + 13), 10, 2); l.fillRect(rx(x + 4), ry(y + 15), 8, 1); };
    // objetos com profundidade: árvores, arbustos, pedras e pessoas, ordenados pela base
    const E = [], inView = (x, y, a, b) => x + a > ix && x - a < ix + LW && y > iy && y - b < iy + LH;
    if (Z.outdoor) {
      for (const tr of Z.trees) if (inView(tr.px, tr.py + 4, 34, 64)) E.push([tr.py, 0, tr]);
      for (const b of Z.bushes) if (inView(b.px, b.py, 14, 20)) E.push([b.py, 1, b]);
      for (const r of Z.rocks) if (inView(r.px, r.py, 14, 20)) E.push([r.py, 2, r]);
    }
    for (const n of Z.npcs) E.push([n.y * TS + 14, 3, n]);
    if (Z === M) { const g = guardAt(); E.push([g[1] * TS + 14, 4, g]); }
    E.push([py + 14.5, 5, null]);
    E.sort((a, b) => a[0] - b[0]);
    const fr = T.mv && T.mv.p < .55 ? 1 + T.stepN : 0;
    const gx = T.mv ? (T.mv.p < .5 ? T.mv.fx : T.mv.tx) : T.x, gy = T.mv ? (T.mv.p < .5 ? T.mv.fy : T.mv.ty) : T.y;
    for (const [, k, o] of E) {
      if (k === 0 && PL.ok) { const B = PL.treeBox(o), behind = py + 14 < o.py && Math.abs(px + 8 - o.px) < B.cw + 4 && py + 16 > o.py - B.top + 4; PL.drawTree(l, o, ix, iy, wt, behind); }
      else if (k === 1 && PL.ok) PL.drawBush(l, o, ix, iy, wt);
      else if (k === 2 && PL.ok) PL.drawRock(l, o, ix, iy, Z);
      else if (k === 0) { const TT = World.makeTree(o.k, o.v), behind = py + 14 < o.py && Math.abs(px + 8 - o.px) < TT.cw + 4 && py + 16 > o.py - TT.ay + 4; World.drawTree(l, o, ix, iy, wt, behind); }
      else if (k === 1) { const B = World.bush(o.v); l.drawImage(B.img, rx(o.px - B.ax), ry(o.py - B.ay)); }
      else if (k === 2) { const R = World.rock(o.v, o.big); l.drawImage(R.img, rx(o.px - R.ax), ry(o.py - R.ay)); }
      else if (k === 3) { shadow(o.x * TS, o.y * TS); if (o.face && PIX.npc(l, npcArt(o.face), rx(o.x * TS), ry(o.y * TS), wt, o.ph)) {} else if (o.skin != null) drawChar(l, o.skin, o.dir, 0, rx(o.x * TS), ry(o.y * TS - 2), 1); else blit(l, o.spr[0], o.spr[1], o.spr[2], rx(o.x * TS), ry(o.y * TS), 1); }
      else if (k === 4 && (shadow(o[0] * TS, o[1] * TS), PIX.npc(l, 7, rx(o[0] * TS), ry(o[1] * TS), wt, LIGA_GUARD.ph))) {}
      else if (k === 4) l.drawImage(IMG.city, 1 * TS, 10 * TS, TS, TS, rx(o[0] * TS), ry(o[1] * TS), TS, TS);
      else {
        shadow(px, py); if (!PIX.player(l, rx(px), ry(py), T.dir, T.mv ? (T.stepN * 2 + (T.mv.p < .5 ? 0 : 1)) % 4 : -1, T.skin)) drawChar(l, T.skin, T.dir, fr, rx(px), ry(py - 2), 1);
        if (Z.outdoor && Z.kind[idx(gx, gy)] === 1) GRASS.front(l, Z, idx(gx, gy), ix, iy, wt);   // pernas escondidas na grama alta
      }
    }
    if (T.door) { const k = Math.min(1, (t - T.door.t) / 160); l.fillStyle = '#1b1420'; l.fillRect(rx(T.door.x * TS + 3), ry(T.door.y * TS + 3 + 11 * (1 - k)), 10, Math.round(11 * k)); }
    if (Z.outdoor) World.drawParticles(l, ix, iy, wt);
    // seta piscando perto da saída (salas e bosque)
    if (Z !== M && Math.abs(T.x - Z.exit[0]) + Math.abs(T.y - Z.exit[1]) <= 2 && !T.mv) {
      const b = Math.floor(t / 400) % 2, up = Z.exitDir === 1; l.fillStyle = '#ffd34d'; const ax = rx(Z.exit[0] * TS + 5 + (up ? 8 : 0)), ay = ry(Z.exit[1] * TS + (up ? 8 - b : 4 + b));
      if (up) { l.fillRect(ax + 2, ay, 2, 2); l.fillRect(ax + 1, ay + 2, 4, 2); l.fillRect(ax, ay + 4, 6, 2); } else { l.fillRect(ax, ay, 6, 2); l.fillRect(ax + 1, ay + 2, 4, 2); l.fillRect(ax + 2, ay + 4, 2, 2); }
    }
    if (Z.outdoor) World.drawLight(l, Z, ix, iy, wt, V, World.env.night > .5 ? [[px + 8, py + 8, 20, '#8a7a58']] : []);
    // "!" do encontro
    if (T.bang && t - T.bang < 900) {
      const bx = rx(px + 4), by = ry(py - 16);
      l.fillStyle = '#3f2631'; l.fillRect(bx - 1, by - 1, 10, 13); l.fillStyle = '#fff'; l.fillRect(bx, by, 8, 11);
      l.fillStyle = '#d6312b'; l.fillRect(bx + 3, by + 1, 2, 6); l.fillRect(bx + 3, by + 8, 2, 2);
    }
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#1b1420'; c.fillRect(0, 0, cv.width, cv.height);
    c.drawImage(L, Math.round((ix - cx) * s), Math.round((iy - cy) * s), LW * s, LH * s);
    const X = v => Math.round((v - cx) * s), Y = v => Math.round((v - cy) * s);
    // aviso rápido (passo do ovo)
    if (T.pop) {
      const k = (t - T.pop.t) / 1600; if (k > 1) T.pop = null;
      else { c.font = `${Math.max(8, 4 * s)}px ${getComputedStyle(document.body).getPropertyValue('--f-pix') || 'monospace'}`; c.textAlign = 'center';
        const tx = X(px + 8), ty = Y(py - 6 - k * 10); c.fillStyle = '#3f2631'; c.fillText(T.pop.txt, tx + Math.max(1, s / 2), ty + Math.max(1, s / 2)); c.fillStyle = '#ffd34d'; c.fillText(T.pop.txt, tx, ty); }
    }
  }
  function frame(t){
    if (!T.active) return;
    T.raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, Math.max(0, (t - (T.lastT || t)) / 1000)); T.lastT = t;
    try {
      if (T.mv) { const p = Math.min(1, (t - T.mv.t0) / T.mv.dur); T.mv.p = p; if (p >= 1) { T.x = T.mv.tx; T.y = T.mv.ty; T.mv = null; arrive(); } }
      if (!T.mv && !T.dlg && !T.busy && T.keys.length) tryMove(T.keys[T.keys.length - 1], t);
      World.update(reduced ? dt * .5 : dt, Z, T.view || { x: 0, y: 0, w: 200, h: 200 });
      draw(t);
    } catch (e) { console.error('mapa', e); }
  }
  function resize(){
    const st = $('#twstage'), cv = $('#twcv'); if (!st || st.offsetParent === null) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1), w = st.clientWidth, coarse = matchMedia('(pointer:coarse)').matches || w < 640;
    const full = !!st.closest('.gfs');
    const h = full ? Math.max(200, st.clientHeight) : Math.round(Math.max(240, Math.min(window.innerHeight * (coarse ? .5 : .66), w * (coarse ? 1 : .62), 640)));
    cv.style.height = full ? '' : h + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    T.s = Math.max(2, Math.round(Math.min(cv.width / ((coarse ? 11 : 15) * TS), cv.height / ((coarse ? 9 : 11) * TS))));
  }
  function hud(){
    const place = Z && Z !== M ? Z.name : T.y <= 9 ? 'PLANALTO DA LIGA' : M && M.kind[idx(T.x, T.y)] === 1 ? 'GRAMA ALTA' : 'VILA AURORA';
    $('#twplace').textContent = place;
    $('#twstat').textContent = `INSIGNIAS ${Gym.count}/8${Egg.hud()}`;
  }

  // ----- controles
  const KEYS = { ArrowDown: 0, s: 0, S: 0, ArrowUp: 1, w: 1, W: 1, ArrowLeft: 2, a: 2, A: 2, ArrowRight: 3, d: 3, D: 3 };
  const pressDir = d => { if (!T.keys.includes(d)) T.keys.push(d); if (!T.mv && T.dir !== d && !T.dlg) T.hold = performance.now() + 110; };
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
  // direcional na tela: o dedo pode deslizar entre as direções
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
  $('#twskin').addEventListener('click', () => { T.skin = (T.skin + 1) % SKINS; Music.blip(880, .05); save(); });
  $('#twhelp').addEventListener('click', intro);
  function intro(){ say(['Bem-vindo à VILA AURORA!', 'Ande com as setas ou WASD (no celular, com o direcional). Segure Shift ou B para correr.', 'A, Enter ou Espaço: falar com as pessoas e ler placas. Para entrar num prédio, ande até a porta. Lá dentro, fale com quem está no balcão.', 'Na grama alta aparecem Pokémon selvagens. A cada 25 passos, o seu ovo ganha 1 passo (até 10 por dia).']); }

  async function enter(){
    T.active = true; T.keys = []; T.mv = null; T.busy = false; T.dlg = null; showMsg(null);
    resize();
    if (!M) M = build();
    if (!Z) Z = M;
    try { await loadImgs(); } catch (e) { showMsg('Não foi possível carregar a arte do mapa. Recarregue a página.'); return; }
    if (!M.cv) renderStatic();
    if (!T.loaded) await load();
    if (!T.active) return;
    if (Z !== M && !Z.cv) { if (Z.outdoor) renderOutdoor(Z); else renderRoom(Z); }
    T.cool = 3; hud();
    cancelAnimationFrame(T.raf); T.raf = requestAnimationFrame(frame);
    const back = T.back; T.back = false;
    if (back) { const f = $('#twflash'); f.style.background = '#000'; f.style.opacity = 1; f.hidden = false; await dark(false); }
    else { $('#twflash').hidden = true; }
    if (!store.get('pokehub-town-hello')) { store.set('pokehub-town-hello', '1'); intro(); }
  }
  function leave(){
    if (!T.active) return;
    T.active = false; cancelAnimationFrame(T.raf); T.keys = []; T.run = false; padSet(null); T.mv = null; T.dlg = null; T.door = null;
    if (T.dirty) save();
  }
  Rank.onProfile(() => { T.loaded = false; });
  return { enter, leave, hud, get map(){ return M; }, get from(){ return T.from; }, set from(v){ T.from = v; }, goBack, room: id => { const b = M && M.blds.find(x => x.id === id); return b ? goRoom(b) : null; }, get state(){ return { x: T.x, y: T.y, dir: T.dir, skin: T.skin, busy: T.busy, dlg: !!T.dlg }; }, _t: T, _enc: () => encounter() };
})();


