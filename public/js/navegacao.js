// ---------- game
const G = { score:0, streak:0, answer:null, done:false };
const VIEWS = { admin:'#admview', town:'#townview', dex:'#dexview', game:'#gameview', battle:'#battleview', ranking:'#rankview', safari:'#safariview', pc:'#pcview', market:'#marketview', bag:'#bagview', egg:'#eggview', fuga:'#fugaview', luxo:'#luxoview', missions:'#missionview', trade:'#tradeview', pass:'#passview', fish:'#fishview', photo:'#fotoview', contest:'#contestview', raid:'#raidview', dig:'#digview', lasso:'#lcview', dungeon:'#mzview', orchard:'#pmview', bugs:'#isview', pinball:'#pbview', cafe:'#kfview', amie:'#kiview', daycare:'#dcview', event:'#evview', team:'#mtview', season:'#snview', cup:'#cpview', duels:'#hdview', guide:'#gtview' };
const TITLES = { admin:'ADMINISTRADOR', town:'MAPA DA CIDADE', dex:'POKÉDEX', game:'QUEM É ESSE POKÉMON?', battle:'BATALHA DE CARTAS', ranking:'RANKING', safari:'CAPTURA', pc:'PC DO TREINADOR', market:'POKÉ MARKET', bag:'BAG', egg:'OVOS', fuga:'SAFARI FUJÃO', luxo:'LOJA DE LUXO', missions:'MISSÕES E CONQUISTAS', trade:'TROCAS', pass:'PASSE DE BATALHA', fish:'PESCA NO LAGO', photo:'FOTÓGRAFO DO BOSQUE', contest:'CONCURSO POKÉMON', raid:'REIDE DA SEMANA', dig:'ESCAVAÇÃO', lasso:'LAÇO AMIGO', dungeon:'MASMORRA', orchard:'POMAR', bugs:'CONCURSO DE INSETOS', pinball:'PINBALL DA VILA', cafe:'CAFÉ DA VILA', amie:'CARINHO', daycare:'CRECHE POKÉMON', event:'EVENTO DO MÊS', team:'MEU TIME', season:'TEMPORADA DO MÊS', cup:'COPA DOS AMIGOS', duels:'DUELOS', guide:'GUIA DO TIME' };
const TRACK = { admin:'hub', town:'town', hub:'hub', ranking:'hub', dex:'dex', game:'quiz', battle:'battle', safari:'safari', pc:'pc', market:'pc', bag:'pc', egg:'pc', fuga:'fuga', luxo:'pc', missions:'pc', trade:'pc', pass:'pc', fish:'town', photo:'town', contest:'town', raid:'battle', dig:'town', lasso:'town', dungeon:'battle', orchard:'town', bugs:'town', pinball:'town', cafe:'town', amie:'town', team:'battle', season:'battle', cup:'battle', duels:'battle', guide:'pc' };
function setMode(m){
  if (Site.only || Rank.gate) return;   // painel do administrador ou página de entrada: nada do jogo abre
  if (m !== 'hub' && m !== 'ranking' && !Rank.me) { setMode('hub'); Rank.ask(() => setMode(m)); return; }
  const hub = m === 'hub';
  for (const [k, v] of Object.entries(VIEWS)) $(v).hidden = k !== m;
  $('#hubview').hidden = !hub; document.querySelector('header.top').hidden = hub;
  gfsSync();
  Music.play(TRACK[m] || 'hub');
  if (m !== 'safari') Safari.leave();
  if (m !== 'town') Town.leave();
  if (m === 'hub') Town.from = false;
  $('#m-back').hidden = !(Town.from && m !== 'town' && m !== 'hub');
  if (hub) { Market.leave(); Luxo.leave(); Bag.leave(); Egg.leave(); Fuga.leave(); Missions.leave(); Trade.leave(); Pass.leave(); Fish.leave(); Photo.leave(); Contest.leave(); Raid.leave(); Dig.leave(); Lasso.leave(); Dungeon.leave(); Orchard.leave(); Bugs.leave(); Pinball.leave(); Cafe.leave(); Amie.leave(); Daycare.leave(); MonthEvent.leave(); Season.leave(); Cup.leave(); Duels.leave(); closeDetail(true); hubEnter(); window.scrollTo(0, 0); return; }
  $('#modeTitle').textContent = TITLES[m];
  $('#ctl').hidden = $('#typechips').hidden = m !== 'dex';
  if (m !== 'dex') closeDetail(true);
  if (m === 'ranking') Rank.drawRanking();
  if (m === 'game' && !G.answer) newRound();
  if (m === 'battle') Gym.enter();
  if (m === 'safari') Safari.enter();
  if (m === 'pc') PC.enter();
  if (m === 'market') Market.enter(); else Market.leave();
  if (m === 'luxo') Luxo.enter(); else Luxo.leave();
  if (m === 'bag') Bag.enter(); else Bag.leave();
  if (m === 'egg') Egg.enter(); else Egg.leave();
  if (m === 'town') Town.enter();
  if (m === 'fuga') Fuga.enter(); else Fuga.leave();
  if (m === 'missions') Missions.enter(); else Missions.leave();
  if (m === 'trade') Trade.enter(); else Trade.leave();
  if (m === 'pass') Pass.enter(); else Pass.leave();
  if (m === 'fish') Fish.enter(); else Fish.leave();
  if (m === 'photo') Photo.enter(); else Photo.leave();
  if (m === 'contest') Contest.enter(); else Contest.leave();
  if (m === 'raid') Raid.enter(); else Raid.leave();
  if (m === 'dig') Dig.enter(); else Dig.leave();
  if (m === 'lasso') Lasso.enter(); else Lasso.leave();
  if (m === 'dungeon') Dungeon.enter(); else Dungeon.leave();
  if (m === 'orchard') Orchard.enter(); else Orchard.leave();
  if (m === 'bugs') Bugs.enter(); else Bugs.leave();
  if (m === 'pinball') Pinball.enter(); else Pinball.leave();
  if (m === 'cafe') Cafe.enter(); else Cafe.leave();
  if (m === 'amie') Amie.enter(); else Amie.leave();
  if (m === 'daycare') Daycare.enter(); else Daycare.leave();
  if (m === 'event') MonthEvent.enter(); else MonthEvent.leave();
  if (m === 'admin') Admin.enter();
  if (m === 'team') Team.enter();
  if (m === 'guide') Guide.enter(); else Guide.leave();
  if (m === 'season') Season.enter(); else Season.leave();
  if (m === 'cup') Cup.enter(); else Cup.leave();
  if (m === 'duels') Duels.enter(); else Duels.leave();
  if (m === 'ranking') Season.strip('#rksn');
  if (typeof Pop !== 'undefined') Pop.close(true);
}

// ---------- v104: sair no meio de um minijogo gasta a vez do dia, então o jogo pergunta antes.
// Vale para o botão de parar, a seta de voltar e o voltar do celular (hold segura a troca de tela até a resposta).
const Quit = (() => {
  const LIVE = [
    ['#mzview', () => Dungeon.phase === 'play', 'Sair da masmorra?', 'A expedição se perde: você não leva as moedas que achou e a ida de hoje já foi gasta.'],
    ['#lcview', () => Lasso.phase === 'play', 'Sair do Laço Amigo?', 'O Pokémon volta para o mato e a saída de hoje já foi gasta.'],
    ['#digview', () => Dig.phase === 'dig', 'Sair da escavação?', 'O que você já achou nesta parede se perde e a escavação de hoje já foi gasta. Para levar os achados, use o botão de parar.'],
    ['#isview', () => Bugs.phase === 'play', 'Sair do Concurso de Insetos?', 'A rodada acaba aqui e já foi gasta.'],
  ];
  let ok = false;
  function ask(title, text, yes, go){
    const m = Pop.open('quitpop', `<h3>${title}</h3><p class="rw-sub">${text}</p><div class="cf-row qt-row"><button type="button" class="btn primary" data-qt="stay">Continuar jogando</button><button type="button" class="btn" data-qt="go">${yes}</button></div>`, title);
    m.addEventListener('click', e => { const b = e.target.closest('[data-qt]'); if (!b) return; Pop.close(b.dataset.qt === 'go'); if (b.dataset.qt === 'go') go(); });
  }
  function hold(ev){
    if (ok) { ok = false; return false; }
    if (!ev || !ev.oldURL || Site.only) return false;
    const g = LIVE.find(x => !$(x[0]).hidden && x[1]()); if (!g) return false;
    const to = location.hash || '#menu', from = new URL(ev.oldURL).hash;
    if (to === from) return false;
    history.pushState(null, '', from);
    ask(g[2], g[3], 'Sair mesmo assim', () => { ok = true; location.hash = to; });
    return true;
  }
  return { ask, hold };
})();

// ---------- v104: a tela que ficou aberta depois da meia-noite (de Brasília, no relógio do servidor) recarrega sozinha,
// para o "Volte amanhã" sair. Quem está no meio de um jogo não é interrompido: a tela recarrega quando ele acabar.
const NewDay = (() => {
  const day = () => new Date(Safari.now()).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const SCREENS = { '#mzview': () => Dungeon, '#lcview': () => Lasso, '#digview': () => Dig, '#isview': () => Bugs, '#pbview': () => Pinball, '#kfview': () => Cafe, '#kiview': () => Amie, '#contestview': () => Contest,
    '#raidview': () => Raid, '#fishview': () => Fish, '#fotoview': () => Photo, '#pmview': () => Orchard, '#dcview': () => Daycare, '#evview': () => MonthEvent, '#missionview': () => Missions, '#snview': () => Season };
  let seen = null, busy = false;
  const mark = () => { seen = day(); };
  async function check(){
    if (busy || document.hidden || !Rank.me || Rank.gate || Site.only) return;
    if (!seen) return mark();
    const d = day(); if (d === seen) return;
    if (Pop.el || /^(INPUT|TEXTAREA)$/.test(document.activeElement && document.activeElement.tagName || '')) return;
    const k = Object.keys(SCREENS).find(s => !$(s).hidden);
    busy = true;
    try {
      if (k) {
        const m = SCREENS[k]();
        if (m.phase && !/^(lobby|setup|home)$/.test(m.phase)) return;
        if (k === '#fishview' || k === '#fotoview') await m.load(); else await m.enter();
      } else if (!$('#battleview').hidden && Gym.mode === 'duel' && $('#battleview .bt').hidden) await Duel.newDay();
      seen = d;
    } catch (e) { console.warn('novo dia', e.message); } finally { busy = false; }
  }
  addEventListener('hashchange', () => { if (Rank.me) mark(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(check, 600); });
  setInterval(check, 30000);
  return { check };
})();

// ---------- v3: telas de jogo em tela cheia + dicas no ícone "i"
// Batalha, Captura, Mapa e Safari fujão ocupam a tela inteira (classe .gfs no contêiner, body.gfull).
const GFS_SEL = ['#battleview .bt', '#battleview .amenu', '#safariview .sf', '#townview .tw', '#fugaview .fg', '#fishview .fs', '#fotoview .ft', '#contestview .ct', '#raidview .rd', '#digview .dg', '#lcview .lc', '#mzview .mz', '#pmview .pm', '#isview .is', '#pbview .pb', '#kfview .kf', '#kiview .ki', '#dcview .dc', '#evview .ev'];
function gfsSync(){
  let on = null;
  for (const sel of GFS_SEL) {
    const el = document.querySelector(sel); if (!el) continue;
    const vis = !el.closest('[hidden]'); el.classList.toggle('gfs', vis); if (vis) on = el;
  }
  document.body.classList.toggle('gfull', !!on);
  // as abas da batalha (livre, ginásios, amigos) sobem para a barra de cima durante a partida
  const bm = document.querySelector('#battleview .bmodes'), slot = $('#btslot'), bv = $('#battleview');
  if (bm && slot) {
    const inBt = !!on && on.matches('.bt');
    if (inBt && bm.parentElement !== slot) slot.appendChild(bm);
    else if (!inBt && bm.parentElement === slot) bv.insertBefore(bm, bv.firstElementChild);
  }
  if (!on || !on.matches('.bt')) { const bt = $('#battleview .bt'); bt.classList.remove('optsopen'); $('#btmore').setAttribute('aria-expanded', 'false'); }
  if (typeof Tips !== 'undefined') Tips.close();
}
{
  let q = false;
  new MutationObserver(() => { if (q) return; q = true; queueMicrotask(() => { q = false; gfsSync(); }); })
    .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
}
document.addEventListener('click', e => {
  const back = e.target.closest('.gback');
  if (back) {
    if (back.id === 'btback') {
      if (B.gym && !B.busy) { Gym.showMap(); return; }
      if (B.league || B.duel || B.tower || B.vil) { $('#bnew').click(); return; }
      // v13: sair da partida livre volta para o menu da Batalha (quem veio do mapa volta ao mapa)
      if ($('#m-back').hidden) { location.hash = 'arena'; return; }
    }
    if (!$('#m-back').hidden) $('#m-back').click(); else location.hash = 'menu';
    return;
  }
  const bt = $('#battleview .bt');
  if (e.target.closest('#btmore')) { const o = bt.classList.toggle('optsopen'); $('#btmore').setAttribute('aria-expanded', o); return; }
  if (e.target.closest('#blogbtn')) { const o = bt.classList.toggle('showlog'); $('#blogbtn').setAttribute('aria-pressed', o); bt.classList.remove('optsopen'); $('#btmore').setAttribute('aria-expanded', 'false'); return; }
  const gm = e.target.closest('.gm-btn');
  document.querySelectorAll('.gtop.mopen').forEach(t => { if (!gm || t !== gm.closest('.gtop')) { t.classList.remove('mopen'); t.querySelector('.gm-btn').setAttribute('aria-expanded', 'false'); } });
  if (gm) { const t = gm.closest('.gtop'), o = t.classList.toggle('mopen'); gm.setAttribute('aria-expanded', o); return; }
  if (e.target.closest('#sflastbtn')) {
    const sf = $('#safariview .sf'), o = sf.classList.toggle('showlast'); $('#sflastbtn').setAttribute('aria-pressed', o);
    $('.sf-last').style.top = (sf.querySelector('.sf-top').offsetHeight + 8) + 'px'; return;
  }
  // clicar fora fecha o menu de opções da batalha
  if (bt.classList.contains('optsopen') && !e.target.closest('#btopts')) { bt.classList.remove('optsopen'); $('#btmore').setAttribute('aria-expanded', 'false'); }
  else if (e.target.closest('#btopts button:not(#blogbtn), #btopts .bmodes button')) { bt.classList.remove('optsopen'); $('#btmore').setAttribute('aria-expanded', 'false'); }
});

// ---------- v3.1: HUD minimalista da batalha. Menu de ações (Lutar, Pokémon, Bolsa, Fugir) e painéis próprios
// ui: root (menu), fight (golpes), mon (trocar / escolher Pokémon), bag (itens), none (animação ou fim)
function btUi(){
  const bt = document.querySelector('#battleview .bt'); if (!bt) return;
  if (B.busy && !B.item) B.ui = 'root';
  let ui = 'none';
  if (B.started && B.phase !== 'over') {
    if (B.item && !B.busy) ui = 'mon';
    else if (B.phase === 'pick' && !B.busy) ui = 'mon';
    else if (B.phase === 'move' && !B.busy) ui = B.bagOpen ? 'bag' : (B.ui || 'root');
  }
  bt.dataset.ui = ui;
  const t = { fight: 'GOLPES', bag: 'BOLSA',
    mon: B.item ? `${ITEMS[B.item] ? ITEMS[B.item].pix : 'ITEM'}: EM QUAL POKÉMON?` : B.phase === 'pick' ? (B.ay ? 'SEU POKÉMON DESMAIOU: ESCOLHA OUTRO NO DISCO' : 'ESCOLHA SEU POKÉMON NO DISCO') : 'TROCAR: TOQUE NO DISCO (GASTA O TURNO)' }[ui] || '';
  $('#bsheett').textContent = t;
  $('#bsheetback').hidden = !(ui === 'fight' || ui === 'bag' || (ui === 'mon' && B.phase === 'move' && !B.item));
  const n = bt.querySelector('.bt-menu .bagn'); if (n) try { n.textContent = Bag.total(); } catch (e) {}
}
{
  // as Poké Bolas de cada time ficam dentro do quadro de vida
  const hc = $('#bhc'), hy = $('#bhy'), tc = $('#bteamc'), ty = $('#bteamy');
  if (hc && tc) hc.appendChild(tc); if (hy && ty) hy.appendChild(ty);
  $('#battleview .bt-menu').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || B.busy) return;
    const a = b.dataset.act;
    if (a === 'run') { $('#btback').click(); return; }
    if (a === 'bag') { B.bagOpen = true; B.ui = 'root'; } else { B.ui = a; B.bagOpen = false; }
    Music.blip(880, .05); drawAll();
    const f = document.querySelector('#battleview .bt-sheet button:not([disabled]):not(#bsheetback), #battleview .bt-sheet .pcard:not(:disabled)');
    if (f && e.detail === 0) f.focus({ preventScroll: true });
  });
  const back = () => { if (B.busy) return; B.ui = 'root'; B.bagOpen = false; Music.blip(440, .05); drawAll(); };
  $('#bsheetback').addEventListener('click', back);
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' && e.key !== 'Backspace') return;
    const bt = document.querySelector('#battleview .bt.gfs'); if (!bt || $('#bsheetback').hidden || bt.dataset.ui === 'root' || bt.dataset.ui === 'none') return;
    if (e.target.closest && e.target.closest('input, select, textarea')) return;
    e.preventDefault(); back();
  });
}
// Dicas: os textos de ajuda saem da tela e ficam num balão que só abre no clique do "i".
var Tips = (() => {
  const SEL = 'p.note:not(.keep), #hint, .gym-head > p, .mk-how';
  const OWN = '.gym, .duel, .bt, .sf, .tw, .fg, .fs, .ft, .ct, .rd, .dg, .dc, .ev, .mk, .rank, .sec > div, main.wrap';
  let pop = null, cur = null;
  const owner = el => el.closest(OWN) || el.parentElement;
  function scan(root){
    const els = [...(root.matches && root.matches(SEL) ? [root] : []), ...root.querySelectorAll(SEL)].filter(el => !el.closest('.tipsrc, .tippop'));
    if (!els.length) return;
    const groups = new Map();
    for (const el of els) { const o = owner(el); if (!o) continue; if (!groups.has(o)) groups.set(o, []); groups.get(o).push(el); }
    for (const [o, list] of groups) {
      let src = [...o.children].find(c => c.classList.contains('tipsrc'));
      if (!src) {
        src = document.createElement('div'); src.className = 'tipsrc'; src.hidden = true;
        for (const el of list) src.appendChild(el);
        o.appendChild(src);
        const b = document.createElement('button'); b.type = 'button'; b.className = 'tipi';
        b.setAttribute('aria-label', 'Informações e dicas'); b.setAttribute('aria-expanded', 'false'); b.title = 'Informações';
        b.innerHTML = '<span aria-hidden="true">i</span>'; b._src = src;
        const anc = [...o.querySelectorAll('[data-tip-anchor], h2, h3')].find(a => !a.closest('.tipsrc') && owner(a) === o || a.matches('[data-tip-anchor]') && a.closest(OWN) === o);
        if (anc) anc.appendChild(b);
        else { const row = document.createElement('div'); row.className = 'tiprow'; row.appendChild(b); o.prepend(row); }
      } else for (const el of list) src.appendChild(el);
    }
  }
  function body(src){
    return [...src.children].map(c => {
      if (c.matches('p, span')) return `<p>${c.innerHTML}</p>`;
      const k = c.cloneNode(true); k.removeAttribute('id'); k.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); return k.outerHTML;
    }).join('');
  }
  function place(){
    if (!pop || !cur) return;
    const r = cur.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    const x = Math.max(10, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 10));
    let y = r.bottom + 8; if (y + h > innerHeight - 10 && r.top - h - 8 >= 10) y = r.top - h - 8;
    y = Math.max(10, Math.min(y, innerHeight - h - 10));
    pop.style.left = Math.round(x) + 'px'; pop.style.top = Math.round(y) + 'px';
  }
  function open(b){
    close(); cur = b; b.setAttribute('aria-expanded', 'true');
    pop = document.createElement('div'); pop.className = 'tippop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Informações');
    pop.innerHTML = `<div class="tiphd"><span>INFORMAÇÕES</span><button type="button" class="tipx" aria-label="Fechar">×</button></div>${body(b._src)}`;
    document.body.appendChild(pop); place();
    pop.querySelector('.tipx').focus({ preventScroll: true });
  }
  function close(){
    if (cur) cur.setAttribute('aria-expanded', 'false');
    if (pop) pop.remove(); pop = cur = null;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('.tipi');
    if (b) { e.preventDefault(); e.stopPropagation(); if (cur === b) close(); else open(b); return; }
    if (!pop) return;
    if (e.target.closest('.tipx') || !e.target.closest('.tippop')) { const was = cur; close(); if (e.target.closest('.tipx') && was) was.focus({ preventScroll: true }); }
  }, true);
  addEventListener('keydown', e => { if (pop && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); const was = cur; close(); if (was) was.focus({ preventScroll: true }); } }, true);
  addEventListener('resize', () => place());
  addEventListener('scroll', e => { if (pop && !(e.target instanceof Element && e.target.closest('.tippop'))) close(); }, true);
  // dicas que aparecem depois (fichas da Pokédex etc.)
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && !n.closest('.tipsrc, .tippop') && (n.matches(SEL) || n.querySelector(SEL))) scan(n.closest(OWN) || n); })
    .observe(document.body, { childList: true, subtree: true });
  scan(document);
  return { scan, close };
})();
$('#m-back').addEventListener('click', () => { location.hash = 'mapa'; });
$('#m-home').addEventListener('click', () => { location.hash = 'menu'; });
