const $ = s => document.querySelector(s);
const falt = n => +n === 1 ? 'Falta' : 'Faltam';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => '#' + String(n).padStart(4, '0');
const store = { get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }, set(k,v){ try { localStorage.setItem(k,v); } catch(e){} } };

const TYPE_PT = {normal:'Normal',fighting:'Lutador',flying:'Voador',poison:'Venenoso',ground:'Terrestre',rock:'Pedra',bug:'Inseto',ghost:'Fantasma',steel:'Aço',fire:'Fogo',water:'Água',grass:'Planta',electric:'Elétrico',psychic:'Psíquico',ice:'Gelo',dragon:'Dragão',dark:'Sombrio',fairy:'Fada',stellar:'Estelar',unknown:'???',shadow:'Sombra'};
const MAIN_TYPES = ['normal','fire','water','grass','electric','ice','fighting','poison','ground','flying','psychic','bug','rock','ghost','dragon','dark','steel','fairy'];
const STAT_PT = ['PS','Ataque','Defesa','At. Esp.','Def. Esp.','Velocidade'];
const STAT_COL = ['#e0574a','#ef8d3a','#e8c23a','#5f8de8','#6bbf6a','#e46d9e'];
const GEN_REG = ['','Kanto','Johto','Hoenn','Sinnoh','Unova','Kalos','Alola','Galar','Paldea'];
const ROMAN = ['','I','II','III','IV','V','VI','VII','VIII','IX'];
const METHOD = {1:'Nível',2:'Ovo',3:'Tutor',4:'MT/DT',5:'Especial',6:'Ovo (Light Ball)',7:'Purificação',8:'XD Sombrio',9:'XD Purificação',10:'Mudança de forma',11:'Zygarde Cube',12:'Treino',13:'Relembrar'};
const CLS = {physical:'Físico',special:'Especial',status:'Status'};
const GROWTH = {'slow':'Lenta','medium':'Média','fast':'Rápida','medium-slow':'Média-lenta','slow-then-very-fast':'Errática','fast-then-very-slow':'Flutuante'};
const COLOR = {black:'Preto',blue:'Azul',brown:'Marrom',gray:'Cinza',green:'Verde',pink:'Rosa',purple:'Roxo',red:'Vermelho',white:'Branco',yellow:'Amarelo'};
const HAB = {cave:'Caverna',forest:'Floresta',grassland:'Campo','mountain':'Montanha',rare:'Raro','rough-terrain':'Terreno acidentado',sea:'Mar',urban:'Urbano','waters-edge':'Beira d’água'};
const SHAPE = {ball:'Bola',squiggle:'Serpentino',fish:'Peixe',arms:'Com braços',blob:'Amorfo',upright:'Ereto',legs:'Com pernas',quadruped:'Quadrúpede',wings:'Com asas',tentacles:'Tentáculos',heads:'Várias cabeças',humanoid:'Humanoide','bug-wings':'Inseto alado',armor:'Blindado'};
const EGG = {'Amorphous':'Amorfo','Bug':'Inseto','Ditto':'Ditto','Dragon':'Dragão','Fairy':'Fada','Field':'Campo','Flying':'Voador','Grass':'Planta','Human-Like':'Humanoide','Mineral':'Mineral','Monster':'Monstro','Undiscovered':'Desconhecido','Water 1':'Água 1','Water 2':'Água 2','Water 3':'Água 3'};
// v105: busca única de Pokémon do PC (PC, Creche, Carinho, Masmorra, Concurso, Reide, trocas e montar time).
// Sem acento, espaço ou sinal: "flabebe", "mr mime" e "ho oh" acham. Vale o apelido, o nome da espécie e o número exato.
const findKey = s => String(s || '').normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
function monFinder(text){
  const raw = String(text || '').trim().toLowerCase(), q = findKey(raw);
  if (!raw) return () => true;
  if (!q) return c => (c.nickname || '').toLowerCase().includes(raw) || Safari.nameOf(c.species).toLowerCase().includes(raw);   // só sinais, como ♀
  return c => findKey(c.nickname).includes(q) || findKey(Safari.nameOf(c.species)).includes(q) || String(c.species) === q;
}
const LANG = {ja:'Japonês','ja-roma':'Japonês (romaji)',ko:'Coreano',zh:'Chinês',fr:'Francês',de:'Alemão',es:'Espanhol',it:'Italiano'};
const tcol = t => `var(--t-${MAIN_TYPES.includes(t)||t==='stellar'?t:'unknown'})`;
const typeTag = t => `<span class="type" style="background:${tcol(t)}">${SPR.typeIco(t) ? `<img class="tico" src="${SPR.typeIco(t)}" alt="" aria-hidden="true" loading="lazy" decoding="async" onerror="this.remove()">` : ''}${esc(TYPE_PT[t]||t)}</span>`;

// ---------- Sprites externos: PokeAPI/sprites (itens, insígnias, tipos) e Pokémon Showdown (treinadores, cenários).
// Toda imagem externa tem plano B: outra URL (data-alt) ou o desenho antigo em SVG/CSS (data-fb). Nada quebra se um site cair.
const SPR = (() => {
  const PK = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/';
  const PS = 'https://play.pokemonshowdown.com/';
  const MY = 'https://www.pokemythology.net/conteudo/imgs/sprites/';
  const TYPE_ID = { normal: 1, fighting: 2, flying: 3, poison: 4, ground: 5, rock: 6, bug: 7, ghost: 8, steel: 9, fire: 10, water: 11, grass: 12, electric: 13, psychic: 14, ice: 15, dragon: 16, dark: 17, fairy: 18 };
  // sprites que o pokemythology hospeda no próprio site (https); viram segunda opção se o Showdown falhar
  const MYALT = { lucas: 'Lucasplatinum.png', dawn: 'Dawnplatinum.png', hilbert: 'sprite_hilbert.png', hilda: 'sprite_hilda.png', cheren: 'sprite_cheren1.png', bianca: 'sprite_bianca1.png', n: 'sprite_n1.png' };
  const FB = new Map(); let fbn = 0;
  const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  // guarda um HTML de reserva e devolve a chave (o mesmo HTML reaproveita a mesma chave)
  const fbKey = new Map();
  function fb(html){ if (!html) return ''; let k = fbKey.get(html); if (!k) { k = 'f' + (++fbn); fbKey.set(html, k); FB.set(k, html); } return k; }
  function img(src, o = {}){
    const k = fb(o.fb || '');
    return `<img class="spr${o.cls ? ' ' + o.cls : ''}" src="${attr(src)}" alt="${attr(o.alt || '')}"${o.alt ? '' : ' aria-hidden="true"'} decoding="async"${o.lazy ? ' loading="lazy"' : ''} draggable="false"${o.alt2 ? ` data-alt="${attr(o.alt2)}"` : ''}${k ? ` data-fb="${k}"` : ''}${o.style ? ` style="${attr(o.style)}"` : ''} onerror="SPR.fail(this)">`;
  }
  function fail(el){
    if (!el || el.dataset.dead) return;
    const alt = el.dataset.alt;
    if (alt) { delete el.dataset.alt; el.src = alt; return; }
    el.dataset.dead = '1';
    const html = FB.get(el.dataset.fb);
    if (html) { const t = document.createElement('template'); t.innerHTML = html.trim(); const n = t.content.firstElementChild; if (n) { n.classList.add('sprfb', ...[...el.classList].filter(c => c !== 'spr')); el.replaceWith(n); return; } }
    el.remove();
  }
  const item = slug => PK + 'items/' + slug + '.png';
  const badge = n => PK + 'badges/' + n + '.png';
  const typeIco = t => TYPE_ID[t] ? PK + 'types/generation-viii/sword-shield/small/' + TYPE_ID[t] + '.png' : '';
  // treinadores: primeiro a cópia guardada no próprio site (js/treinadores.js), que funciona em qualquer computador/rede;
  // se o nome não estiver lá (ou o arquivo não foi enviado), busca no Showdown e depois no pokemythology
  const SDTR = name => PS + 'sprites/trainers/' + name + '.png';
  const LOCAL = name => (window.TRAINER_PNG && TRAINER_PNG[name]) || '';
  const trainer = name => LOCAL(name) || SDTR(name);
  const trainerAlt = name => LOCAL(name) ? SDTR(name) : (MYALT[name] ? MY + MYALT[name] : '');
  const bg = file => file.includes('/') ? file : PS + 'fx/' + file;   // 'assets/...' = cenário do próprio site
  // retrato de treinador; sem imagem, vira uma silhueta pixelada
  const TR_FB = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="5" y="1" width="6" height="2" fill="#d6312b"/><rect x="4" y="3" width="8" height="1" fill="#1a1a1a"/><rect x="5" y="4" width="6" height="4" fill="#f2c79a"/><rect x="6" y="5" width="1" height="1" fill="#1a1a1a"/><rect x="9" y="5" width="1" height="1" fill="#1a1a1a"/><rect x="4" y="8" width="8" height="5" fill="#2f74e8"/><rect x="3" y="9" width="1" height="3" fill="#f2c79a"/><rect x="12" y="9" width="1" height="3" fill="#f2c79a"/><rect x="5" y="13" width="2" height="3" fill="#1a1a1a"/><rect x="9" y="13" width="2" height="3" fill="#1a1a1a"/></svg>`;
  const trainerImg = (name, o = {}) => img(trainer(name), { fb: TR_FB, alt2: trainerAlt(name), ...o, cls: 'trspr' + (o.cls ? ' ' + o.cls : '') });
  // bola: o desenho em CSS fica por baixo e some só quando o sprite carregar
  // a Megabola (v96) usa o sprite da Park Ball
  const ballImg = kind => `<img class="bspr" src="${item((kind === 'mega' ? 'park' : kind) + '-ball')}" alt="" aria-hidden="true" decoding="async" draggable="false" onload="this.parentNode&&this.parentNode.classList.add('has-spr')" onerror="this.remove()">`;
  // pré-carrega um cenário e só aplica se a imagem existir
  function setBg(el, file){
    if (!el) return; const url = bg(file); el.dataset.bg = file;
    const im = new Image(); im.onload = () => { if (el.dataset.bg === file) { el.style.setProperty('--scene', `url("${new URL(url, location.href).href}")`); el.classList.add('has-scene'); el.classList.toggle('own-scene', file.startsWith('assets/')); } };
    im.onerror = () => { if (el.dataset.bg === file) clearBg(el); }; im.src = url;
  }
  function clearBg(el){ if (!el) return; delete el.dataset.bg; el.style.removeProperty('--scene'); el.classList.remove('has-scene', 'own-scene'); }
  return { img, fail, fb, item, badge, typeIco, trainer, trainerImg, ballImg, bg, setBg, clearBg, TR_FB };
})();
// v38: vitrine do Market. Os sprites de item da PokeAPI vêm num quadro de 30x30 com sobra variável em volta
// (a bola ocupa metade, a berry quase tudo). Aqui cortamos a sobra para todos ocuparem o mesmo espaço no cartão.
const SprTrim = (() => {
  const done = new Map();   // src original -> imagem cortada (data URL) ou '' quando não dá para cortar
  function cut(src){
    if (done.has(src)) return Promise.resolve(done.get(src));
    return new Promise(res => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => {
        let out = '';
        try {
          const w = im.naturalWidth, h = im.naturalHeight, c = document.createElement('canvas'); c.width = w; c.height = h;
          const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, w, h).data;
          let x0 = w, y0 = h, x1 = -1, y1 = -1;
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          if (x1 >= 0 && (x1 - x0 + 1 < w || y1 - y0 + 1 < h)) {
            const cw = x1 - x0 + 1, ch = y1 - y0 + 1, s = Math.max(cw, ch), k = document.createElement('canvas'); k.width = k.height = s;   // quadrado, sprite no centro
            k.getContext('2d').drawImage(c, x0, y0, cw, ch, Math.floor((s - cw) / 2), Math.floor((s - ch) / 2), cw, ch); out = k.toDataURL();
          }
        } catch (e) { out = ''; }
        done.set(src, out); res(out);
      };
      im.onerror = () => { done.set(src, ''); res(''); };
      im.src = src;
    });
  }
  function fit(el){
    if (!el || el.dataset.trim || !el.src || el.src.startsWith('data:')) return;
    el.dataset.trim = '1';
    cut(el.src).then(u => { if (u && el.isConnected) { el.src = u; el.classList.add('trim'); } });
  }
  // qualquer <img> que carregar dentro de um cartão do Market é cortado
  // Loja de Luxo: a skin animada (GIF) já vem justa; quando ela não existe e entra a imagem parada de 96x96
  // (com muita sobra em volta), ela ganha zoom para ficar do mesmo tamanho das outras
  document.addEventListener('load', e => {
    const t = e.target; if (!t || t.tagName !== 'IMG' || !t.closest) return;
    if (t.closest('.mk-item') || t.classList.contains('lj-rib')) fit(t);
    else if (t.closest('.lj-pic')) t.classList.toggle('pad96', /\.png($|\?)/.test(t.src) && t.naturalWidth === 96 && t.naturalHeight === 96);
  }, true);
  return { fit, cut };
})();
window.SPR = SPR; // os onerror inline dos <img> procuram SPR no escopo global
// avatares de treinador: perfil guarda 2001 + posição nesta lista (NÃO mudar a ordem; só acrescentar no fim)
const TRAINER_AVATARS = ['red', 'blue', 'ethan', 'lyra', 'lucas', 'dawn', 'hilbert', 'hilda', 'nate', 'rosa', 'cheren', 'bianca',
  'silver', 'n', 'steven', 'cynthia', 'wallace', 'lance', 'youngster', 'lass', 'hiker', 'acetrainer', 'acetrainerf', 'fisherman',
  'swimmer', 'psychic', 'blackbelt', 'beauty', 'camper', 'picnicker', 'gentleman', 'scientist', 'sailor', 'nurse', 'rocketgrunt', 'rocketgruntf',
  // v8 (2026-12-12): mais personagens dos jogos (o banco aceita até 2099, então cabem 99 no total)
  'brendan', 'may', 'kris', 'green', 'calem', 'serena', 'elio', 'selene', 'victor', 'gloria', 'florian-s', 'juliana-s', 'barry', 'hau',
  'hop', 'marnie', 'nemona-v', 'iono', 'leon', 'diantha', 'iris', 'alder', 'misty', 'brock', 'erika', 'sabrina', 'whitney', 'jasmine',
  'elesa', 'skyla', 'raihan', 'wally', 'lillie', 'gladion', 'kieran', 'yellow', 'archie-usum', 'giovanni'];
document.querySelectorAll('[data-spr]').forEach(e => { e.innerHTML = SPR.ballImg(e.dataset.spr); });
const isTrainerAv = a => a >= 2001 && a < 2001 + TRAINER_AVATARS.length;
// v39: fotos de perfil do jogador (retratos em public/assets/avatares/avatar_NN.webp, sem o anel amarelo da arte;
// o círculo é do jogo, CSS img.avpf). O perfil guarda 3000 + número (avatar_01 = 3001, o PADRÃO de quem é novo).
// Para acrescentar: scripts/recortar-avatares.py e um nome no FIM desta lista (NÃO mudar a ordem).
const PHOTO_AVATARS = ['Garoto de boné azul', 'Garota de boné rosa', 'Mestre veterano', 'Agente de óculos escuros', 'Nadador',
  'Garota de cabelo roxo', 'Pescador', 'Cientista', 'Executivo', 'Garoto de boné vermelho'];
const AVATAR_PADRAO = 3001;
const isPhotoAv = a => a >= 3001 && a < 3001 + PHOTO_AVATARS.length;
const photoId = a => 'avatar_' + String(a - 3000).padStart(2, '0');
// v42: os mesmos personagens também têm corpo inteiro (assets/avatares/corpo), rosto para diálogos (assets/avatares/rosto)
// e personagem do mapa (assets/avatares/mapa.png, formato LPC: 3 linhas por personagem x 9 quadros 32x32). scripts/personagens.py
const avatarArt = (a, kind) => isPhotoAv(a) ? `assets/avatares/${kind}/${photoId(a)}.webp` : '';
const AV_MAP = { img: null, want: false };
// v64: o rival da história depende do personagem do jogador: boné azul (01) enfrenta o de boné vermelho (10) e vice-versa;
// a treinadora de boné rosa (02) e os outros enfrentam o de boné vermelho. Devolve o índice 0-10 em assets/personagens/sprites32.png.
function rivalChar(){ const a = typeof Rank !== 'undefined' && Rank.me ? Rank.me.avatar : 0; return a === 3010 ? 0 : 9; }
function avatarSheet(a){   // { img, k } para desenhar o personagem do avatar no canvas, ou null (avatar Pokémon/treinador antigo)
  if (!isPhotoAv(a)) return null;
  if (!AV_MAP.want) { AV_MAP.want = true; const im = new Image(); im.onload = () => { AV_MAP.img = im; }; im.src = 'assets/avatares/mapa.png'; }
  return AV_MAP.img ? { img: AV_MAP.img, k: a - 3001 } : null;
}
// corpo inteiro (entrada da batalha, perfil) e rosto (diálogos); para avatares antigos cai no avatarImg de sempre
function avatarBody(a, cls = '', alt = ''){
  return isPhotoAv(a) ? `<img class="avbody${cls ? ' ' + cls : ''}" src="${avatarArt(a, 'corpo')}" alt="${alt || PHOTO_AVATARS[a - 3001]}" draggable="false">` : avatarImg(a, cls, alt);
}
function avatarFace(a, cls = '', alt = ''){
  return isPhotoAv(a) ? `<img class="avface${cls ? ' ' + cls : ''}" src="${avatarArt(a, 'rosto')}" alt="${alt || PHOTO_AVATARS[a - 3001]}" draggable="false">` : avatarImg(a, cls, alt);
}
// HTML do avatar (foto de perfil, Pokémon do pacote local ou treinador do Showdown)
function avatarImg(a, cls = '', alt = ''){
  if (isPhotoAv(a)) return `<img class="avpf${cls ? ' ' + cls : ''}" src="assets/avatares/${photoId(a)}.webp" alt="${alt || PHOTO_AVATARS[a - 3001]}" data-avatar="${photoId(a)}" draggable="false">`;
  if (isTrainerAv(a)) return SPR.trainerImg(TRAINER_AVATARS[a - 2001], { cls: 'avtr' + (cls ? ' ' + cls : ''), alt });
  return S.front[a] ? `<img${cls ? ` class="${cls}"` : ''} src="${S.front[a]}" alt="${alt}">` : '';
}

const S = { index:[], byId:new Map(), front:{}, shiny:{}, species:null, dict:null, chunks:null, details:{}, art:{},
  q:'', gen:'', cat:'', sort:'id', forms:false, types:new Set(), limit:120, list:[], cur:null, tab:'sobre', shinyView:false, artMode:'art' };

// ---------- loading with real progress
const prog = $('#prog i');
let loaded = 0, total = 1;
// v48: tela de loading (#loader) com a mesma barra de progresso real e dicas que mudam
const Loader = (() => {
  const TIPS = ['Na <b>grama alta</b> do mapa aparecem Pokémon selvagens para capturar.', 'Use <b>Doces</b> na captura: o Pokémon fica feliz e mais fácil de pegar.',
    'Deixe 2 Pokémon na <b>Creche</b> e volte depois para pegar um ovo.', 'Toda segunda-feira um <b>lendário</b> aparece no Reide da semana.',
    'No <b>Evento do mês</b>, Pokémon dos tipos em destaque valem pontos e prêmios.', 'Na <b>Escavação</b>, o Pincel abala menos a parede que o Martelo.', 'No <b>Laço Amigo</b>, quando aparecer o <b>!</b>, solte a linha: a onda de energia corta o laço.', 'Na <b>Masmorra</b>, guarde uma maçã: com a barriga vazia, a vida cai a cada passo.', 'No <b>Pomar</b>, regue em cada fase: cada rega dá +1 fruta na colheita.', 'No <b>Concurso de Insetos</b>, arremesse quando o anel estiver pequeno e verde.', 'No <b>Pinball</b>, 5 batidas nos pára-choques acendem o Ninho e chamam um Pokémon.', 'No <b>Café</b>, sirva primeiro quem está com a barra de paciência vermelha.', 'No <b>Carinho</b>, com 2 corações de amizade o Pokémon traz um presente por dia.',
    'Entre todo dia para pegar o prêmio do <b>login diário</b>.', 'Pedras de evolução da Escavação evoluem Pokémon no <b>PC</b>.'];
  let k = Math.floor(Math.random() * TIPS.length), timer = 0, done = false;
  const el = () => document.getElementById('loader');
  function tip(){ const t = document.getElementById('ldtip'); if (!t) return; t.style.opacity = 0; setTimeout(() => { k = (k + 1) % TIPS.length; t.innerHTML = 'Dica: ' + TIPS[k]; t.style.opacity = ''; }, 300); }
  if (el()) { document.getElementById('ldtip').innerHTML = 'Dica: ' + TIPS[k]; timer = setInterval(tip, 3800); }
  function set(p){ if (done) return; const b = document.getElementById('ldbar'), st = document.getElementById('ldst'), v = Math.round(Math.min(100, p));
    if (b) b.style.width = v + '%'; if (st) st.textContent = `Carregando a Pokédex… ${v}%`; }
  // v52: espera o vídeo de introdução acabar; aí a tela de loading aparece (já em 100% se os dados chegaram) e some logo depois
  let introFim = false; Intro.done.then(() => { introFim = true; });
  function hide(){ if (done) return; set(100); done = true; const ja = introFim;
    Intro.done.then(() => setTimeout(fecha, ja ? 0 : 900)); }
  function fecha(){ clearInterval(timer); const l = el(); if (!l) return; l.classList.add('out'); l.setAttribute('aria-hidden', 'true'); setTimeout(() => l.remove(), 600); }
  function fail(){ done = true; clearInterval(timer); const l = el(); if (!l) return;
    l.querySelector('.ld-in').insertAdjacentHTML('beforeend', '<div class="ld-err"><p class="ld-st">Não foi possível carregar os dados.</p><button type="button" onclick="location.reload()">Tentar de novo</button></div>');
    const b = l.querySelector('.ld-ball'); if (b) b.style.animation = 'none';
    l.querySelectorAll('.ld-bar, #ldst, #ldtip').forEach(x => { x.hidden = true; }); }
  return { set, hide, fail };
})();
async function fetchJSON(url, track){
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' ' + res.status);
  if (!track || !res.body) return res.json();
  const reader = res.body.getReader(); const parts = [];
  for(;;){ const {done, value} = await reader.read(); if (done) break; parts.push(value); loaded += value.length; prog.style.width = Math.min(98, loaded/total*100) + '%'; Loader.set(Math.min(98, loaded/total*100)); }
  const blob = new Blob(parts); return JSON.parse(await blob.text());
}
const cache = {};
// v103: um arquivo que falhou não fica guardado como falha; o próximo pedido busca de novo
const lazy = url => cache[url] || (cache[url] = fetchJSON(url).catch(e => { delete cache[url]; throw e; }));

// v95: os dados podem começar a chegar antes do boot(), por trás da página de entrada. Se falharem ali, o boot() tenta de novo.
let dataP = null;
function bootData(){
  if (dataP) return dataP;
  loaded = 0; total = 3.9e6; // v56: sprites em PNG com paleta (mesmos pixels, metade do peso)
  const p = dataP = ['index', 'front', 'dict', 'species', 'chunks'].map(n => fetchJSON(`data/${n}.json`, true));
  p.forEach(x => x.catch(() => { if (dataP === p) dataP = null; }));
  return p;
}
async function boot(){
  if (!location.hash || location.hash === '#menu') setMode('hub');
  const [idxP, frontP, dictP, specP, chP] = bootData();
  S.index = await idxP;
  for (const r of S.index) S.byId.set(r[0], r);
  buildFilters(); applyFilters();
  S.front = await frontP; render(); if (!$('#hubview').hidden) hubEnter();
  [S.dict, S.species, S.chunks] = await Promise.all([dictP, specP, chP]);
  prog.style.width = '100%'; setTimeout(() => $('#prog').hidden = true, 400);
  Loader.hide();
  applyFilters(); route();
  Safari.load();
}

