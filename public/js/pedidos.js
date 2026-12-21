// ---------- v61 (2026-12-20): Pedidos dos moradores (aba PEDIDOS em Missões, endereço #pedidos).
// Todo dia 3 moradores da Vila Aurora pedem algo: mostrar um Pokémon, mostrar um Pokémon treinado ou dar um item da Bolsa.
// O servidor sorteia, confere e paga (migração 0043). No mapa, quem tem pedido fala dele e leva direto para a aba.
const Requests = (() => {
  const R = { st: null, at: 0, busy: false, msg: '', thanks: {} };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  // quem é quem (o rosto do mapa) e o que diz ao receber
  const NPC = {
    gentleman: ['Vovô Bento', 'Obrigado! Na Creche, dois Pokémon que se dão bem às vezes deixam um ovo. Passe lá!'],
    scientistf: ['Dra. Lia', 'Perfeito! Anotei no quadro: você é um treinador de confiança.'],
    pokemaniac: ['Téo', 'Uau! Se um dia quiser trocar esse Pokémon, você sabe onde me achar.'],
    scientist: ['Prof. Rocha', 'Excelente! Na caverna, o Martelo racha mais rápido, mas o Pincel derruba menos a parede.'],
    psychicf: ['Dona Lua', 'Que lindo... Isso vai virar uma das minhas histórias.'],
    beauty: ['Bela', 'Que charme! Esse aí brilharia num Concurso.'],
    acetrainerf: ['Nina', 'Valeu! Um time variado ganha de quase todo mundo.'],
    blackbelt: ['Mestre Kai', 'Isso é treino de verdade! Na Torre, cada dez andares vem um chefe.'],
    fisherman: ['Seu Zé', 'Obrigado! Segredo de pescador: puxe só quando a boia afundar de vez.'],
    hiker: ['Bruno', 'Valeu! Com ajuda assim, o chefe do Reide cai rapidinho.'],
    picnicker: ['Mel', 'Oba! Vou dividir com os Pokémon do piquenique.'],
    backpacker: ['Davi', 'Valeu! No Safari fujão, mudar de direção na hora certa salva a pele.'],
    camper: ['Caio', 'Que foto ia sair! Jogue uma fruta perto deles para fazerem pose.'],
    youngster: ['Juca', 'Demais! Um dia eu vou ter um igualzinho!'],
  };
  const ITEM = { oran: ['Fruta Oran', 'Frutas Oran'], potion: ['Poção', 'Poções'] };
  const SPR = f => (window.TRAINER_PNG || {})[f] || `https://play.pokemonshowdown.com/sprites/trainers/${f}.png`;
  const nameOf = f => (NPC[f] || ['Morador'])[0];
  function text(r){
    if (r.kind === 'mostrar') return `Eu nunca vi um ${Safari.nameOf(+r.arg)} de perto! Você me mostra um?`;
    if (r.kind === 'nivel') return `Quero ver um Pokémon bem treinado, no nível ${r.arg} ou mais!`;
    const it = ITEM[r.arg] || [r.arg, r.arg];
    return r.arg === 'potion' ? 'Meu Pokémon se machucou na rota! Você tem uma Poção para me dar?' : `Meus Pokémon estão com fome... você me dá ${r.qty} ${r.qty > 1 ? it[1] : it[0]}?`;
  }
  function hint(r){
    if (r.ok) return r.kind === 'dar' ? 'Você tem na Bolsa.' : 'Você tem um no PC!';
    if (r.kind === 'mostrar') return 'Capture um na grama alta da Rota 1, no Jardim ou na Pesca e volte aqui.';
    if (r.kind === 'nivel') return 'Suba seus Pokémon de nível batalhando, no Jardim ou com doces.';
    return 'Compre no Market e volte aqui.';
  }

  async function load(force){
    if (!online()) return null;
    if (!force && R.st && Date.now() - R.at < 60000) return R.st;
    R.st = one(await Rank.rpc('pokehub_requests_state', ids())); R.at = Date.now(); badge();
    return R.st;
  }
  const pending = () => R.st ? R.st.list.filter(r => !r.done) : [];
  const ready = () => pending().filter(r => r.ok).length;
  function badge(){ try { Notice.refresh(); } catch (e) {} }
  // no mapa: o pedido de hoje deste morador (ou nada)
  const forNpc = face => pending().find(r => r.npc === face) || null;

  function html(){
    const s = R.st; if (!s) return '';
    const done = s.list.filter(r => r.done).length;
    return `<p class="ms-foot">Todo dia 3 moradores da Vila Aurora pedem uma ajuda. Atender os 3 dá mais <b>1 Ultra Ball</b>. Os pedidos mudam à meia-noite (Brasília).</p>
      ${R.msg ? `<div class="rq-msg" role="status">${R.msg}</div>` : ''}
      <div class="rq-list">${s.list.map(r => `<div class="rq-card${r.done ? ' done' : r.ok ? ' ready' : ''}">
        <img class="rq-spr" src="${SPR(r.npc)}" alt="" loading="lazy">
        <div class="rq-tx"><b>${esc(nameOf(r.npc))}</b><p>“${esc(r.done ? (NPC[r.npc] || ['', 'Obrigado!'])[1] : text(r))}”</p>
          ${r.done ? '<small class="rq-ok">PEDIDO ATENDIDO</small>' : `<small>${esc(hint(r))}</small>`}</div>
        <div class="rq-act"><span class="ms-coin"><i class="coin" aria-hidden="true"></i>${r.reward}</span>
          ${r.done ? '' : `<button class="btn${r.ok ? ' primary' : ''}" data-rq="${r.slot}" ${r.ok && !R.busy ? '' : 'disabled'}>${r.kind === 'dar' ? 'Entregar' : 'Mostrar'}</button>`}</div></div>`).join('')}</div>
      <div class="ms-card bonus${s.all_done ? ' done' : ''}"><div class="ms-txt"><b>BÔNUS: atenda os 3 pedidos de hoje</b><span class="ms-bar"><i style="width:${Math.round(done / 3 * 100)}%"></i></span><small>${done} / 3</small></div>
        <div class="ms-act">${s.all_done ? '<span class="ms-ok">GANHO</span>' : '<span class="rq-ub">+1 Ultra Ball</span>'}</div></div>`;
  }
  async function draw(box, live){
    box.innerHTML = '<div class="rnote">Carregando...</div>';
    try { await load(true); if (!live || live()) box.innerHTML = html(); }
    catch (e) { console.warn('pedidos', e.message); if (!live || live()) box.innerHTML = `<div class="rnote">${/function|404|PGRST202|does not exist/i.test(String(e.message)) ? 'O servidor ainda não tem os pedidos (falta rodar a migração 0043 no Supabase).' : 'Sem conexão com o servidor. Tente de novo.'}</div>`; }
    R.msg = '';
  }
  async function done(slot, box){
    if (R.busy) return; R.busy = true; box.innerHTML = html();
    try {
      const r = one(await Rank.rpc('pokehub_request_done', { ...ids(), p_slot: slot }));
      R.st = r; R.at = Date.now();
      if (r.reason === 'falta') { Music.fx('nope'); R.msg = 'Ainda falta o que o morador pediu.'; }
      else if (!r.reason) {
        Music.fx('catch'); Reward.refresh(r.coins);
        const who = (r.list.find(x => x.slot === slot) || {}).npc;
        R.msg = `${esc(nameOf(who))} agradece! Você ganhou ${esc(Reward.gotText(r.got))}.`;
      }
    } catch (e) { Music.fx('nope'); R.msg = 'Sem conexão com o servidor. Tente de novo.'; }
    R.busy = false; box.innerHTML = html(); R.msg = ''; badge();
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-rq]'); if (b && !b.disabled) done(+b.dataset.rq, $('#msbody')); });
  Rank.onProfile(() => { R.st = null; R.at = 0; });
  return { load, draw, forNpc, text, nameOf, ready, pending, get st(){ return R.st; } };
})();

// ---------- v61: Medalhas (aba MEDALHAS em Missões, no lugar da lista de conquistas). Cada conquista vira uma medalha
// com desenho próprio do assunto, cor pela dificuldade (bronze, prata, ouro), progresso e data em que foi ganha.
const Medals = (() => {
  // assunto da conquista pelo começo do código (catch_100 -> catch)
  const ICON = {
    catch: '<rect x="5" y="5" width="14" height="14" rx="7" fill="#ef4a3f"/><rect x="5" y="12" width="14" height="7" fill="#f3f3f3"/><rect x="5" y="11" width="14" height="2" fill="#1a1a1a"/><rect x="10" y="10" width="4" height="4" fill="#fff" stroke="#1a1a1a"/>',
    dex: '<rect x="6" y="4" width="12" height="16" fill="#d6312b"/><rect x="8" y="9" width="8" height="6" fill="#9ff0cc"/><rect x="8" y="5" width="3" height="3" fill="#2a8de0"/>',
    shiny: '<path d="M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z" fill="#ffd34d"/>',
    badges: '<path d="M12 3l8 5v8l-8 5-8-5V8z" fill="#7fd6ff"/><path d="M12 7l4 3v4l-4 3-4-3v-4z" fill="#2a8de0"/>',
    league: '<rect x="7" y="4" width="10" height="8" fill="#ffd34d"/><rect x="4" y="5" width="3" height="4" fill="#ffd34d"/><rect x="17" y="5" width="3" height="4" fill="#ffd34d"/><rect x="10" y="12" width="4" height="4" fill="#c99a1a"/><rect x="7" y="16" width="10" height="3" fill="#c99a1a"/>',
    duel: '<path d="M5 5l9 9-2 2-9-9z" fill="#c9d6e8"/><path d="M19 5l-9 9 2 2 9-9z" fill="#c9d6e8"/><rect x="4" y="16" width="5" height="3" fill="#8a5a2a"/><rect x="15" y="16" width="5" height="3" fill="#8a5a2a"/>',
    tower: '<rect x="8" y="5" width="8" height="15" fill="#8a5cff"/><rect x="7" y="3" width="2" height="3" fill="#8a5cff"/><rect x="11" y="3" width="2" height="3" fill="#8a5cff"/><rect x="15" y="3" width="2" height="3" fill="#8a5cff"/><rect x="11" y="15" width="2" height="5" fill="#1a1a1a"/>',
    evolve: '<path d="M12 3l7 8h-4v9H9v-9H5z" fill="#4fdc7f"/>',
    garden: '<path d="M12 20V10M12 10c0-4 4-6 7-6 0 4-3 7-7 6zM12 13c0-3-3-5-6-5 0 3 2 6 6 5z" stroke="#4f9a45" stroke-width="2" fill="#7cc06a"/>',
    mission: '<rect x="6" y="4" width="12" height="16" fill="#fff6dc"/><rect x="8" y="7" width="8" height="1.5" fill="#93a9da"/><rect x="8" y="11" width="8" height="1.5" fill="#93a9da"/><rect x="8" y="15" width="5" height="1.5" fill="#93a9da"/>',
    trade: '<path d="M4 8h12l-3-3M20 16H8l3 3" stroke="#2a8de0" stroke-width="2.5" fill="none"/>',
    level: '<path d="M12 4l7 7h-4v8H9v-8H5z" fill="#ff9a3d"/><rect x="5" y="19" width="14" height="2" fill="#ff9a3d"/>',
  };
  const kindOf = code => String(code).split('_')[0];
  const fmtDate = at => { try { return new Date(at).toLocaleDateString('pt-BR'); } catch (e) { return ''; } };
  function tiers(list){
    // a ordem dentro do mesmo assunto define bronze, prata e ouro (o primeiro é bronze, o último é ouro)
    const by = {}; list.forEach(x => { (by[kindOf(x.code)] = by[kindOf(x.code)] || []).push(x); });
    const t = {}; Object.values(by).forEach(g => g.sort((a, b) => a.goal - b.goal).forEach((x, i) => { t[x.code] = g.length === 1 ? 'ouro' : i === 0 ? 'bronze' : i === g.length - 1 ? 'ouro' : 'prata'; }));
    return t;
  }
  function stats(list){
    const max = k => Math.max(0, ...list.filter(x => kindOf(x.code) === k).map(x => x.have));
    return [['Capturas', max('catch')], ['Espécies na Pokédex', max('dex')], ['Brilhantes', max('shiny')], ['Insígnias', max('badges')], ['Duelos vencidos', max('duel')], ['Andar da Torre', max('tower')], ['Evoluções', max('evolve')], ['Missões feitas', max('mission')]];
  }
  function html(a, coin, bar){
    const t = tiers(a.list), n = a.list.filter(x => x.unlocked).length;
    const medal = x => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[kindOf(x.code)] || ICON.shiny}</svg>`;
    return `<div class="ac-head"><div><small>SEU TÍTULO</small><b>${a.title ? esc(a.title) : 'Nenhum'}</b></div><span>${n} de ${a.list.length} medalhas</span>
        ${a.title ? '<button class="btn" data-title="">Tirar título</button>' : ''}</div>
      <section class="md-stats" aria-label="Estatísticas do treinador">${stats(a.list).map(([l, v]) => `<div><b class="num">${Number(v).toLocaleString('pt-BR')}</b><small>${l}</small></div>`).join('')}</section>
      <p class="ms-foot">Cada medalha paga PokéMoedas uma vez e libera um título para o seu perfil e os rankings. As cores mostram a dificuldade: bronze, prata e ouro.</p>
      <div class="md-grid">${a.list.map(x => `<div class="md-card${x.unlocked ? ' on' : ''}${a.title === x.title ? ' cur' : ''} md-${t[x.code]}">
        <span class="md-medal">${medal(x)}</span>
        <b>${esc(x.title)}</b><small>${esc(x.label)}</small>
        ${x.unlocked ? `<small class="md-date">Ganha em ${fmtDate(x.at)}</small>` : bar(x.have, x.goal) + `<small class="num">${x.have} / ${x.goal}</small>`}
        <div class="md-act">${coin(x.reward)}${x.unlocked ? (a.title === x.title ? '<span class="ms-ok">EM USO</span>' : `<button class="btn" data-title="${x.code}">Usar título</button>`) : ''}</div></div>`).join('')}</div>`;
  }
  return { html };
})();
