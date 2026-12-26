// ---------- filters
function buildFilters(){
  const tc = $('#typechips');
  tc.innerHTML = MAIN_TYPES.map(t => `<button class="chip" data-t="${t}" aria-pressed="false"><span class="dot" style="background:${tcol(t)}"></span>${TYPE_PT[t]}</button>`).join('');
  tc.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if(!b) return; const t = b.dataset.t;
    S.types.has(t) ? S.types.delete(t) : (S.types.size >= 2 ? (S.types.clear(), tc.querySelectorAll('[data-t]').forEach(x=>x.setAttribute('aria-pressed','false')), S.types.add(t)) : S.types.add(t));
    tc.querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-pressed', S.types.has(x.dataset.t)));
    S.limit = 120; applyFilters(); });
  const genOpts = [1,2,3,4,5,6,7,8,9].map(g => `<option value="${g}">Geração ${ROMAN[g]} · ${GEN_REG[g]}</option>`).join('');
  $('#gen').insertAdjacentHTML('beforeend', genOpts); $('#ggen').insertAdjacentHTML('beforeend', genOpts);
}
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
function applyFilters(){
  const q = norm(S.q.trim());
  let abil = null;
  if (q.length >= 3 && S.dict){ abil = new Set(); for (const [id,a] of Object.entries(S.dict.abilities)) if (norm(a.n).includes(q)) abil.add(+id); }
  const showForms = S.forms || ['X','R','G'].includes(S.cat) || (q && !/^\d+$/.test(q));
  let list = S.index.filter(r => {
    const [id,name,sid,types,,gen,flags,slug] = r;
    if (!showForms && flags.includes('F')) return false;
    if (S.gen && gen !== +S.gen) return false;
    if (S.cat === 'C') { if (!Safari.has(sid)) return false; }
    else if (S.cat === 'N') { if (Safari.has(sid)) return false; }
    else if (S.cat && !flags.includes(S.cat)) return false;
    for (const t of S.types) if (!types.includes(t)) return false;
    if (q){
      if (/^\d+$/.test(q)) return String(sid).startsWith(q) || String(id) === q;
      const hit = norm(name).includes(q) || slug.includes(q.replace(/\s+/g,'-'));
      if (hit) return true;
      if (abil && abil.size && S.cachedAbil){ const ab = S.cachedAbil.get(id); return ab ? ab.some(a => abil.has(a)) : false; }
      return false;
    }
    return true;
  });
  const tot = r => r[4].reduce((a,b)=>a+b,0);
  const so = S.sort;
  if (so === 'name') list.sort((a,b) => a[1].localeCompare(b[1]));
  else if (so === 'tot') list.sort((a,b) => tot(b)-tot(a) || a[2]-b[2]);
  else if (so[0] === 's') { const k = +so[1]; list.sort((a,b) => b[4][k]-a[4][k] || a[2]-b[2]); }
  else list.sort((a,b) => a[2]-b[2] || a[0]-b[0]);
  S.list = list; render();
}
function render(){
  const g = $('#grid'); const list = S.list; const shown = list.slice(0, S.limit);
  $('#count').textContent = S.index.length ? `${list.length} de ${S.index.length} Pokémon e formas · capturados: ${Safari.count} de 1.025` : 'Carregando a Pokédex…';
  if (!list.length && S.index.length){ g.innerHTML = '<div class="empty">Nenhum Pokémon corresponde a esses filtros. Tente remover um tipo ou trocar a geração.</div>'; $('#morebtn').hidden = true; return; }
  g.innerHTML = shown.map(card).join('');
  $('#morebtn').hidden = list.length <= S.limit;
  $('#morebtn').textContent = `Mostrar mais (${list.length - S.limit} restantes)`;
}
function card(r){
  const [id,name,sid,types,stats,,flags] = r;
  const img = S.front[id] ? `<img src="${S.front[id]}" alt="" loading="lazy">` : '';
  const tag = flags.includes('M') ? 'Mítico' : flags.includes('L') ? 'Lendário' : flags.includes('X') ? 'Mega' : flags.includes('G') ? 'Gigantamax' : '';
  const tot = S.sort==='tot' ? stats.reduce((a,b)=>a+b,0) : S.sort[0]==='s' && S.sort!=='sort' ? stats[+S.sort[1]] : '';
  const got = Safari.has(sid);
  return `<button class="card ${got ? 'got' : 'unk'}" data-id="${id}"><span class="mark ${got ? '' : 'q'}" title="${got ? 'Capturado' : 'Ainda não capturado'}">${got ? '<span class="ball"></span>' : '?'}</span><div class="pic">${img}</div>
    ${tot!==''?`<span class="tot num">${tot}</span>`:''}
    <span class="no num">${pad(sid)}${tag?` · <span class="flag">${tag}</span>`:''}</span>
    <span class="nm">${esc(name)}</span><span class="types">${types.map(typeTag).join('')}</span></button>`;
}

let qTimer;
$('#q').addEventListener('input', e => { clearTimeout(qTimer); qTimer = setTimeout(() => { S.q = e.target.value; S.limit = 120; ensureAbilIndex().then(applyFilters); }, 120); });
$('#gen').addEventListener('change', e => { S.gen = e.target.value; S.limit = 120; applyFilters(); });
$('#cat').addEventListener('change', e => { S.cat = e.target.value; S.limit = 120; applyFilters(); });
$('#sort').addEventListener('change', e => { S.sort = e.target.value; applyFilters(); });
$('#forms').addEventListener('change', e => { S.forms = e.target.checked; S.limit = 120; applyFilters(); });
$('#morebtn').addEventListener('click', () => { S.limit += 240; render(); });
$('#grid').addEventListener('click', e => { const c = e.target.closest('[data-id]'); if (c) openDex(+c.dataset.id); });

// ability search needs all detail chunks; load them once on first text search
let abilP = null;
function ensureAbilIndex(){
  if (!S.q || S.q.trim().length < 3 || /^\d+$/.test(S.q.trim()) || !S.chunks) return Promise.resolve();
  if (!abilP) abilP = Promise.all([...new Set(Object.values(S.chunks))].map(c => lazy(`data/details-${c}.json`))).then(parts => {
    S.cachedAbil = new Map(); for (const p of parts) for (const [id,d] of Object.entries(p)) { S.details[id] = d; S.cachedAbil.set(+id, d.ab.map(a=>a[0])); }
  });
  return abilP;
}

// ---------- routing
function route(){
  if (Site.only) return;   // v94: a conta de administrador só tem o painel
  const h = location.hash.slice(1);
  if (h === 'mapa') { setMode('town'); return; }
  if (h === 'admin') { setMode('admin'); return; }
  if (h === 'jogo') { setMode('game'); return; }
  if (h === 'arena') { Gym.mode = 'menu'; setMode('battle'); return; }
  if (h === 'batalha') { Gym.mode = 'free'; setMode('battle'); return; }
  if (h === 'ginasios') { Gym.mode = 'gym'; setMode('battle'); return; }
  if (h === 'amigos') { Gym.mode = 'duel'; setMode('battle'); return; }
  if (h === 'time' || h === 'defesa') { setMode('team'); return; }
  if (/^guia(-\w+)?$/.test(h)) { if ($('#gtview').hidden) setMode('guide'); else Guide.route(); return; }
  if (h === 'temporada') { setMode('season'); return; }
  if (h === 'copa') { setMode('cup'); return; }
  if (h === 'duelos' || /^replay-\d+$/.test(h)) { setMode('duels'); return; }
  if (h === 'torre') { Gym.mode = 'tower'; setMode('battle'); return; }
  if (h === 'viloes') { Gym.mode = 'villain'; setMode('battle'); return; }
  if (/^(missoes|metas|pedidos|medalhas)$/.test(h)) {
    const t = { missoes: 'missoes', metas: 'metas', pedidos: 'pedidos', medalhas: 'conquistas' }[h];
    if ($('#missionview').hidden) { Missions.setTab(t); setMode('missions'); } else Missions.show(t);
    return; }
  if (h === 'passe') { setMode('pass'); return; }
  if (/^(config|ajuda|creditos|erro)$/.test(h)) { if ($('#hubview').hidden) setMode('hub'); CfgUI.open({ config: 'cfg', ajuda: 'help', creditos: 'cred', erro: 'bug' }[h]); return; }
  if (h === 'historia') { if ($('#hubview').hidden) setMode('hub'); Story.open(); return; }
  if (h === 'avisos') { if ($('#hubview').hidden) setMode('hub'); Notice.open(); return; }
  if (h === 'novidades') { if ($('#hubview').hidden) setMode('hub'); News.open(); return; }
  if (h === 'diario') { if ($('#hubview').hidden) setMode('hub'); Daily.open(); return; }
  if (h === 'promocoes') { if ($('#hubview').hidden) setMode('hub'); Promo.open(); return; }
  if (h === 'online') { if ($('#hubview').hidden) setMode('hub'); Online.open(); return; }
  if (h === 'trocas') { setMode('trade'); return; }
  if (h === 'ovo') { setMode('egg'); return; }
  if (h === 'ranking') { setMode('ranking'); return; }
  if (h === 'captura') { setMode('safari'); return; }
  if (h === 'pc') { setMode('pc'); return; }
  if (h === 'market' || h === 'gadgets' || h === 'incubadoras') { setMode('market'); return; }
  if (h === 'luxo' || h === 'loja') { setMode('luxo'); return; }
  if (h === 'bolsa') { setMode('bag'); return; }
  if (h === 'fuga') { setMode('fuga'); return; }
  if (h === 'pesca') { setMode('fish'); return; }
  if (h === 'fotos') { setMode('photo'); return; }
  if (h === 'concurso') { setMode('contest'); return; }
  if (h === 'reide') { setMode('raid'); return; }
  if (h === 'escavacao') { setMode('dig'); return; }
  if (h === 'laco') { setMode('lasso'); return; }
  if (h === 'masmorra') { setMode('dungeon'); return; }
  if (h === 'pomar') { setMode('orchard'); return; }
  if (h === 'insetos') { setMode('bugs'); return; }
  if (h === 'pinball') { setMode('pinball'); return; }
  if (h === 'cafe') { setMode('cafe'); return; }
  if (h === 'carinho') { setMode('amie'); return; }
  if (h === 'creche') { setMode('daycare'); return; }
  if (h === 'evento') { setMode('event'); return; }
  const m = /^p(\d+)$/.exec(h);
  if (m && S.byId.has(+m[1])) { setMode('dex'); showDetail(+m[1]); } else if (h === 'dex') { setMode('dex'); closeDetail(true); } else { setMode('hub'); }
}
// v58: troca de tela com transição suave (View Transitions do navegador). Entrar numa tela sobe de leve; voltar ao menu
// desce. Janelas (avisos, ajustes, diário...) têm animação própria e trocam direto. Sem suporte, com Reduzir animações,
// modo economia ou aba escondida, a troca é imediata como antes.
const VT_POP = /^#(config|ajuda|creditos|erro|diario|promocoes|online|avisos|novidades|historia)$/;
function routeVT(ev){
  if (Quit.hold(ev)) return;   // v104: jogo no meio, pergunta antes de sair
  if (!document.startViewTransition || Cfg.calm() || document.hidden || VT_POP.test(location.hash) || document.querySelector('body > .cena')) { route(); return; }
  const toHub = !location.hash || location.hash === '#menu', fromHub = !$('#hubview').hidden;
  if (toHub && fromHub) { route(); return; }
  document.documentElement.dataset.vt = toHub ? 'out' : 'in';
  try {
    const t = document.startViewTransition(() => route());
    t.finished.catch(() => {}).then(() => { delete document.documentElement.dataset.vt; });
    t.ready.catch(() => {});
  } catch (e) { delete document.documentElement.dataset.vt; route(); }
}
window.addEventListener('hashchange', routeVT);
function openDex(id){ if (location.hash === '#p'+id) showDetail(id); else location.hash = 'p'+id; }

// ---------- detail
async function getDetail(id){
  if (S.details[id]) return S.details[id];
  const c = S.chunks[id]; const part = await lazy(`data/details-${c}.json`);
  Object.assign(S.details, part); return S.details[id];
}
async function getArt(id){
  const c = S.chunks[id]; const part = await lazy(`data/art-${c}.json`); return part[id];
}
async function getShiny(){ if (!S.shinyLoaded) { S.shiny = await lazy('data/shiny.json'); S.shinyLoaded = true; } return S.shiny; }

function closeDetail(fromRoute){
  $('#drawer').hidden = true; $('#scrim').hidden = true; document.body.style.overflow = '';
  S.cur = null;
  if (!fromRoute && /^#p\d+$/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search + '#dex');
}
$('#dclose').addEventListener('click', () => closeDetail()); $('#scrim').addEventListener('click', () => closeDetail());
document.addEventListener('keydown', e => {
  if ($('#drawer').hidden) return;
  if (e.key === 'Escape') closeDetail();
  if (e.target.matches('input,select')) return;
  if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1);
});
$('#dprev').addEventListener('click', () => step(-1)); $('#dnext').addEventListener('click', () => step(1));
function step(d){
  const list = S.list.length ? S.list : S.index; let i = list.findIndex(r => r[0] === S.cur);
  if (i < 0) { const cur = S.byId.get(S.cur); i = list.findIndex(r => r[2] >= cur[2]); }
  const n = list[(i + d + list.length) % list.length]; if (n) openDex(n[0]);
}

async function showDetail(id){
  S.cur = id; S.shinyView = false;
  const r = S.byId.get(id); const [, name, sid, types, stats, gen, flags] = r;
  Rank.sawPokemon(sid);
  $('#drawer').hidden = false; $('#scrim').hidden = false; document.body.style.overflow = 'hidden';
  $('#dtitle').textContent = `${pad(sid)} ${name}`;
  $('#dbody').innerHTML = `<div class="sec"><div class="note">Carregando ficha…</div></div>`;
  const [d, art] = await Promise.all([getDetail(id), getArt(id)]);
  if (S.cur !== id) return;
  const sp = S.species[sid];
  S.curArt = art;
  const tag = [sp.L&&'Lendário', sp.M&&'Mítico', sp.B&&'Bebê', flags.includes('X')&&'Mega Evolução', flags.includes('G')&&'Gigantamax', flags.includes('R')&&'Forma regional'].filter(Boolean);
  const imgSrc = art || S.front[id] || '';
  $('#dbody').innerHTML = `
    <div class="hero">
      <div class="screen" id="scr"><span class="scn">${pad(sid)}</span>
        ${imgSrc ? `<img id="heroimg" src="${imgSrc}" alt="${esc(name)}">` : '<span class="note">Sem imagem</span>'}
        <div class="tog"><button data-v="art" aria-pressed="true">Arte</button><button data-v="sprite" aria-pressed="false">Sprite</button><button data-v="shiny" aria-pressed="false">Shiny</button></div>
      </div>
      <div style="min-width:0">
        <h2>${esc(name)}</h2>
        <div class="gen">${esc(sp.g || '')} · Geração ${ROMAN[gen]} (${GEN_REG[gen]})${tag.length ? ' · <span class="flag">'+tag.join(' · ')+'</span>' : ''}</div>
        <div class="types">${types.map(typeTag).join('')}</div>
        ${Safari.has(sid) ? `<span class="capt yes"><span class="ball">${SPR.ballImg('poke')}</span>CAPTURADO</span>` : '<span class="capt">? AINDA NÃO CAPTURADO</span>'}
        ${sid <= 1025 ? `<a class="btn gt-dex" href="#guia-${sid}">Ver a melhor versão no Guia</a>` : ''}
        <p class="dex">${esc(sp.ft[0]?.[1] || 'Sem descrição na Pokédex.')}</p>${sp.ft[0]?.[1] ? '<p class="dex-en">Texto original da Pokédex, em inglês.</p>' : ''}
        <div class="facts">
          <div class="fact"><b>Altura</b><span class="num">${(d.h/10).toFixed(1)} m</span></div>
          <div class="fact"><b>Peso</b><span class="num">${(d.w/10).toFixed(1)} kg</span></div>
          <div class="fact"><b>Total</b><span class="num">${stats.reduce((a,b)=>a+b,0)}</span></div>
          <div class="fact"><b>Exp. base</b><span class="num">${d.xp ?? '—'}</span></div>
        </div>
      </div>
    </div>
    <div class="dtabs" role="tablist">
      ${[['sobre','Sobre'],['status','Status'],['tipos','Fraquezas'],['hab','Habilidades'],['evo','Evoluções'],['mov','Movimentos'],['formas','Formas']].map(([k,l]) => `<button role="tab" data-tab="${k}" aria-selected="${S.tab===k}">${l}</button>`).join('')}
    </div>
    <div id="tabbody"></div>`;
  $('#scr .tog').addEventListener('click', async e => {
    const b = e.target.closest('[data-v]'); if (!b) return; const v = b.dataset.v; const img = $('#heroimg'); if (!img) return;
    $('#scr .tog').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    if (v === 'art') { img.src = S.curArt || S.front[id]; img.style.imageRendering = ''; }
    else if (v === 'sprite') { img.src = S.front[id] || S.curArt; img.style.imageRendering = 'pixelated'; }
    else { const sh = await getShiny(); img.src = sh[id] || S.front[id]; img.style.imageRendering = 'pixelated'; }
  });
  $('.dtabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; S.tab = b.dataset.tab; store.set('dex-tab', S.tab);
    document.querySelectorAll('.dtabs button').forEach(x => x.setAttribute('aria-selected', x === b)); renderTab(id, d, sp); });
  renderTab(id, d, sp);
  $('#drawer').scrollTop = 0;
}

function renderTab(id, d, sp){
  const r = S.byId.get(id); const el = $('#tabbody');
  const T = { sobre: tabAbout, status: tabStats, tipos: tabTypes, hab: tabAbilities, evo: tabEvo, mov: tabMoves, formas: tabForms }[S.tab] || tabAbout;
  el.innerHTML = `<div class="sec">${T(id, d, sp, r)}</div>`;
  if (S.tab === 'mov') wireMoves(d);
  el.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => openDex(+b.dataset.go)));
}

function tabAbout(id, d, sp){
  const gr = sp.gr;
  const gender = gr < 0 ? '<span>Sem gênero</span>' : `<span class="num">♂ ${((8-gr)/8*100).toFixed(1)}% · ♀ ${(gr/8*100).toFixed(1)}%</span><div class="gbar"><i style="width:${(8-gr)/8*100}%;background:#5d8bea"></i><i style="width:${gr/8*100}%;background:#e46d9e"></i></div>`;
  const names = Object.entries(sp.o).map(([k,v]) => `<div><b>${LANG[k]||k}</b><span>${esc(v)}</span></div>`).join('');
  return `
  <div><h3>Entradas da Pokédex</h3><div class="box dexlist">${sp.ft.length ? sp.ft.map(([g,t]) => `<div><b>${esc(g)}</b><span>${esc(t)}</span></div>`).join('') : '<span class="note">Nenhuma entrada registrada.</span>'}</div></div>
  <div><h3>Criação e treino</h3><div class="box kv">
    <div><b>Gênero</b>${gender}</div>
    <div><b>Grupos de ovos</b>${esc(sp.eg.map(e=>EGG[e]||e).join(', ') || '—')}</div>
    <div><b>Ciclos de eclosão</b><span class="num">${sp.hc ?? '—'}</span>${sp.hc!=null?` <span class="note">(~${(sp.hc*257).toLocaleString('pt-BR')} passos)</span>`:''}</div>
    <div><b>Taxa de captura</b><span class="num">${sp.cr ?? '—'}</span> <span class="note">de 255</span></div>
    <div><b>Amizade base</b><span class="num">${sp.bh ?? '—'}</span></div>
    <div><b>Crescimento</b>${GROWTH[sp.grw]||sp.grw||'—'}</div>
    <div><b>EVs concedidos</b>${d.ev.map((v,i)=>v?`${v} ${STAT_PT[i]}`:'').filter(Boolean).join(', ')||'—'}</div>
    <div><b>Cor · Forma</b>${COLOR[sp.col]||sp.col||'—'} · ${SHAPE[sp.sh]||sp.sh||'—'}</div>
    <div><b>Habitat</b>${HAB[sp.hab]||'—'}</div>
    <div><b>Diferenças por gênero</b>${sp.gd?'Sim':'Não'}</div>
  </div></div>
  ${names ? `<div><h3>Nomes em outros idiomas</h3><div class="box kv">${names.replace(/<div><b>/g,'<div><b>')}</div></div>` : ''}`;
}

function tabStats(id, d, sp, r){
  const st = r[4];
  const calc = (b,i,lv=100) => i===0 ? (b===1?1:Math.floor((2*b+31+63)*lv/100)+lv+10) : Math.floor((Math.floor((2*b+31+63)*lv/100)+5)*1.1);
  const calcMin = (b,i,lv=100) => i===0 ? (b===1?1:Math.floor(2*b*lv/100)+lv+10) : Math.floor((Math.floor(2*b*lv/100)+5)*0.9);
  const rows = st.map((v,i) => `<div class="stat"><span>${STAT_PT[i]}</span><span class="num">${v}</span>
    <span class="bar"><i style="width:${Math.min(100,v/200*100)}%;background:${STAT_COL[i]}"></i></span>
    <span class="rng num">${calcMin(v,i)}–${calc(v,i)}</span></div>`).join('');
  const tot = st.reduce((a,b)=>a+b,0);
  return `<div><h3>Status base</h3><div class="box">${rows}
    <div class="stat" style="border-top:1px solid var(--line);margin-top:6px;padding-top:8px"><b>Total</b><b class="num">${tot}</b><span></span><span class="rng">Nível 100</span></div></div>
    <p class="note">A faixa à direita é o valor no nível 100: mínimo (0 IV, 0 EV, natureza negativa) e máximo (31 IV, 252 EV, natureza positiva).</p></div>`;
}

function defMult(types){
  const out = {};
  for (const atk of MAIN_TYPES){ let m = 1; for (const t of types) m *= (S.dict.chart[atk]?.[t] ?? 1); out[atk] = m; }
  return out;
}
const multTxt = m => m === 0.25 ? '¼×' : m === 0.5 ? '½×' : m + '×';
function tabTypes(id, d, sp, r){
  const m = defMult(r[3]);
  const groups = [[4,'Fraqueza 4×'],[2,'Fraco contra (2×)'],[0.5,'Resiste (½×)'],[0.25,'Resiste muito (¼×)'],[0,'Imune (0×)']];
  const blocks = groups.map(([v,l]) => { const ts = MAIN_TYPES.filter(t => m[t] === v); return ts.length ? `<div><h3>${l}</h3><div class="eff">${ts.map(t => `<div>${typeTag(t)}<span class="mult" style="color:${v>1?'var(--bad)':'var(--good)'}">${multTxt(v)}</span></div>`).join('')}</div></div>` : ''; }).join('');
  const atk = MAIN_TYPES.filter(t => r[3].some(own => (S.dict.chart[own]?.[t] ?? 1) > 1));
  return `${blocks}<div><h3>Golpes do mesmo tipo são super efetivos contra</h3><div class="types">${atk.map(typeTag).join('') || '<span class="note">Nenhum tipo.</span>'}</div></div>
    <div><h3>Dano recebido de cada tipo</h3><div class="eff">${MAIN_TYPES.map(t => `<div>${typeTag(t)}<span class="mult" style="color:${m[t]>1?'var(--bad)':m[t]<1?'var(--good)':'var(--muted)'}">${multTxt(m[t])}</span></div>`).join('')}</div></div>`;
}

function tabAbilities(id, d){
  Hab.load().then(() => { const el = $('#habdex'), h = Hab.info(id); if (el && h && el.dataset.id === String(id)) el.innerHTML = `<div class="ability"><strong>${esc(h.n)}<span class="ha-dex">Nas batalhas daqui</span></strong><p>${esc(h.d)}</p></div>`; });
  return `<div><h3>Habilidades</h3><div class="box" id="habdex" data-id="${id}"></div><div class="box">${d.ab.map(([a,h]) => { const x = S.dict.abilities[a] || {n:'?',e:'',f:''};
    return `<div class="ability"><strong>${esc(x.n)}${h?'<span class="hid">Oculta</span>':''}</strong><p>${esc(x.e || x.f)}</p>${x.f && x.e ? `<p><em>${esc(x.f)}</em></p>` : ''}</div>`; }).join('')}</div>
    <p class="note">Descrições em inglês, como fornecidas pela PokéAPI.</p></div>`;
}

const evoArrow = '<svg viewBox="0 0 22 14"><path d="M0 6h17V1l5 6-5 6V8H0z"/></svg>';
function condTxt(c){
  const p = [];
  const tr = {'level-up':'Subir de nível',trade:'Troca','use-item':'Usar item',shed:'Espaço livre na equipe + Poké Ball',spin:'Girar com Doce','tower-of-darkness':'Torre da Escuridão','tower-of-waters':'Torre das Águas','three-critical-hits':'3 críticos numa batalha','take-damage':'Receber dano','agile-style-move':'Golpe em estilo ágil','strong-style-move':'Golpe em estilo forte','recoil-damage':'Receber dano de recuo','use-move':'Usar golpe','three-defeated-bisharp':'Derrotar 3 Bisharp líderes','gimmighoul-coins':'999 Moedas de Gimmighoul','meltan-candies':'400 Doces de Meltan','in-battle-level-up':'Subir de nível em batalha',unclassified:'Condição especial'};
  if (c.level) p.push('Nível ' + c.level);
  else if (c.trigger && !(c.trigger==='use-item' && c.item)) p.push(tr[c.trigger] || c.trigger);
  if (c.item) p.push((c.trigger==='use-item'?'':'com ') + c.item);
  if (c.held) p.push('segurando ' + c.held);
  if (c.trigger==='trade' && c.level==null && !p.includes('Troca')) p.unshift('Troca');
  if (c.tradeFor) p.push('por ' + c.tradeFor);
  if (c.happiness) p.push('amizade alta');
  if (c.affection) p.push('afeto alto');
  if (c.beauty) p.push('beleza alta');
  if (c.time) p.push({day:'de dia',night:'à noite',dusk:'ao entardecer'}[c.time] || c.time);
  if (c.gender) p.push(c.gender==='female'?'fêmea':'macho');
  if (c.move) p.push('sabendo ' + c.move);
  if (c.moveType) p.push('com golpe ' + (TYPE_PT[c.moveType]||c.moveType));
  if (c.usedMove) p.push(`usando ${c.usedMove}${c.moveCount?` ${c.moveCount}×`:''}`);
  if (c.location) p.push('em ' + c.location);
  if (c.party) p.push(c.party + ' na equipe');
  if (c.partyType) p.push('Pokémon ' + (TYPE_PT[c.partyType]||'') + ' na equipe');
  if (c.atkdef != null) p.push(c.atkdef>0?'Ataque > Defesa':c.atkdef<0?'Ataque < Defesa':'Ataque = Defesa');
  if (c.rain) p.push('com chuva');
  if (c.upside) p.push('console de cabeça para baixo');
  if (c.steps) p.push(c.steps + ' passos');
  if (c.damage) p.push(c.damage + ' de dano');
  if (c.multi) p.push('no Union Circle');
  if (c.rock) p.push('perto de rocha especial');
  return p.join(', ');
}
function tabEvo(id, d, sp){
  const chain = S.dict.chains[sp.ch] || [];
  if (chain.length <= 1) return `<div><h3>Evoluções</h3><div class="box note">${esc(sp.n)} não evolui.</div></div>${megaBlock(sp)}`;
  const kids = {}; let root = null;
  for (const [s, from, conds] of chain) { if (from == null) root = s; else (kids[from] ||= []).push([s, conds]); }
  const node = s => { const sx = S.species[s]; const pid = sx.def; const img = S.front[pid];
    return `<button class="evonode${s===S.byId.get(S.cur)[2]?' cur':''}" data-go="${pid}">${img?`<img src="${img}" alt="">`:''}<span>${esc(sx.n)}</span><span class="note num">${pad(s)}</span></button>`; };
  const uniq = conds => { const seen = new Set(); return conds.map(condTxt).filter(t => { const k = t; if (seen.has(k)) return false; seen.add(k); return true; }); };
  const tree = s => { const ks = kids[s] || []; if (!ks.length) return node(s);
    return `<div class="tree">${node(s)}<div class="branches">${ks.map(([k,conds]) => `<div class="tree"><div class="evoarrow">${evoArrow}<span>${uniq(conds).map(esc).join('<br>ou ') || '—'}</span></div>${tree(k)}</div>`).join('')}</div></div>`; };
  return `<div><h3>Linha evolutiva</h3><div class="box evo" style="overflow-x:auto">${tree(root)}</div></div>${megaBlock(sp)}`;
}
function megaBlock(sp){
  const v = sp.var.filter(p => p !== sp.def);
  if (!v.length) return '';
  return `<div><h3>Variedades desta espécie</h3><div class="forms">${v.map(p => S.byId.get(p)).filter(Boolean).map(card).join('').replace(/data-id=/g,'data-go=')}</div></div>`;
}

function tabMoves(id, d){
  if (!d.mvs.length) return '<div><h3>Movimentos</h3><div class="box note">Sem dados de movimentos para esta forma.</div></div>';
  return `<div><h3>Movimentos</h3>
    <div class="mvbar"><input id="mvq" type="search" placeholder="Filtrar golpes por nome ou tipo…" aria-label="Filtrar golpes">
      <select id="mvg" aria-label="Jogo">${d.mvs.map(([g],i) => `<option value="${i}">${esc(g)}</option>`).join('')}</select>
      <select id="mvm" aria-label="Forma de aprender"></select></div>
    <div class="tablewrap" id="mvt"></div>
    <p class="note">Clique no cabeçalho para ordenar. Descrições dos golpes em inglês, como fornecidas pela PokéAPI.</p></div>`;
}
function wireMoves(d){
  if (!d.mvs.length) return;
  let sortK = 'lvl', dir = 1;
  const fillMethods = () => {
    const mv = d.mvs[+$('#mvg').value][1]; const prev = $('#mvm').value;
    const methods = [...new Set(mv.map(m => m[1]))];
    $('#mvm').innerHTML = methods.map(m => `<option value="${m}">${METHOD[m]||m} (${mv.filter(x=>x[1]===m).length})</option>`).join('') + `<option value="all">Todos (${mv.length})</option>`;
    if ([...$('#mvm').options].some(o => o.value === prev)) $('#mvm').value = prev;
  };
  const draw = () => {
    const q = norm($('#mvq').value); const m = $('#mvm').value; const mv = d.mvs[+$('#mvg').value][1];
    let rows = mv.filter(x => (m==='all' || x[1]===+m)).map(([mid,meth,lv]) => ({...S.dict.moves[mid], mid, meth, lv})).filter(x => !q || norm(x.n).includes(q) || norm(TYPE_PT[x.t]||'').includes(q));
    const key = {lvl:x=>x.meth*1000+x.lv, n:x=>x.n, t:x=>TYPE_PT[x.t], c:x=>x.c, p:x=>x.p??-1, a:x=>x.a??101, pp:x=>x.pp}[sortK];
    rows.sort((a,b) => { const A=key(a),B=key(b); return (A<B?-1:A>B?1:0)*dir || a.n.localeCompare(b.n); });
    $('#mvt').innerHTML = rows.length ? `<table><thead><tr>
      <th data-k="lvl">${m==='1'?'Nv.':'Como'}</th><th data-k="n">Golpe</th><th data-k="t">Tipo</th><th data-k="c">Classe</th><th data-k="p">Poder</th><th data-k="a">Prec.</th><th data-k="pp">PP</th><th>Efeito</th></tr></thead><tbody>
      ${rows.map(x => `<tr><td class="num">${x.meth===1?(x.lv||'Evo'):esc(METHOD[x.meth]||'')}</td><td><strong>${esc(x.n)}</strong></td><td>${typeTag(x.t)}</td><td><span class="cls">${CLS[x.c]||x.c}</span></td><td class="num">${x.p??'—'}</td><td class="num">${x.a!=null?x.a+'%':'—'}</td><td class="num">${x.pp??'—'}</td><td class="desc">${esc(x.e||x.f)}</td></tr>`).join('')}</tbody></table>`
      : '<div class="empty">Nenhum golpe encontrado.</div>';
    $('#mvt thead')?.addEventListener('click', e => { const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return; dir = sortK===k ? -dir : 1; sortK = k; draw(); });
  };
  fillMethods();
  $('#mvq').addEventListener('input', draw); $('#mvm').addEventListener('change', draw);
  $('#mvg').addEventListener('change', () => { fillMethods(); draw(); }); draw();
}

function tabForms(id, d, sp){
  const v = sp.var.map(p => S.byId.get(p)).filter(Boolean);
  return `<div><h3>Formas jogáveis (${v.length})</h3><div class="forms">${v.map(card).join('').replace(/data-id=/g,'data-go=')}</div></div>
    ${d.cos.length ? `<div><h3>Variações visuais de ${esc(S.byId.get(id)[1])}</h3><div class="formtags">${d.cos.map(c=>`<span>${esc(c)}</span>`).join('')}</div></div>` : ''}
    ${d.form ? `<p class="note keep">Esta ficha mostra a forma: ${esc(d.form)}.</p>` : ''}`;
}

