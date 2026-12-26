// ---------- Batalha contra amigos (assíncrona): times registrados com Pokémon do PC
const Duel = (() => {
  const D = { team: null, list: [], log: [], today: null, build: null, q: '', startAt: 0, loading: false };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const nm = sid => (S.byId.get(sid) || [0, '#' + sid])[1];
  const tot = sid => (S.byId.get(sid) || [0, 0, 0, 0, [0]])[4].reduce((a, b) => a + b, 0);
  const sprite = (sid, sh) => `<img src="${S.front[sid] || ''}" alt="${esc(nm(sid))}" title="${esc(nm(sid))}${sh ? ' (brilhante)' : ''}">`;
  const rec = (w, l) => `${w}V ${l}D`;
  const full = t => t && (t.catches || t.species || []).length === 5;
  // v75: os IVs fixos de cada Pokémon do PC valem no duelo e pesam na sugestão do time.
  // No nível 50, cada ponto de IV vale meio ponto no atributo: força = soma dos atributos base + IVs / 2.
  const ivc = id => IV.ofCatch(id);
  const power = c => tot(c.species) + IV.sum(ivc(c.id)) / 2;
  const stars = id => { const g = IV.grade(ivc(id)); return `<i class="pf-iv ${g.c}" aria-hidden="true">${'★'.repeat(g.s) || '·'}</i>`; };
  const teamIv = ids => { const n = ids.length ? Math.round(ids.reduce((a, id) => a + IV.sum(ivc(id)), 0) / ids.length) : 0; return { n, g: IV.grade([n, 0, 0, 0, 0, 0]) }; };

  // sem a migração 0017 as colunas de pontos não existem: tenta de novo sem elas
  const api2 = url => Rank.api(url).catch(() => Rank.api(url.replace(/,rating(_delta)?|,rated/g, '')));
  const pts = r => `${Number(r ?? 1000).toLocaleString('pt-BR')} pontos`;
  async function loadMine(){
    D.team = null;
    if (!online()) return;
    // v87: sem a migração 0060 as colunas do time de defesa não existem: segue com um time só
    const url = d => `pokehub_teams?select=catches,species,shiny,atk_wins,atk_losses,def_wins,def_losses,rating${d}&profile_id=eq.${Rank.me.id}`;
    try { D.team = one(await Rank.api(url(',def_catches,def_species,def_shiny')).catch(() => api2(url('')))) || null; }
    catch (e) { console.warn('amigos', e.message); }
  }
  async function loadList(){
    if (!online()) return;
    const q = D.q.trim().replace(/[^\p{L}\p{N}_ .-]/gu, '');
    const f = q ? `&nickname=ilike.*${encodeURIComponent(q)}*` : '';
    try { D.list = (await api2(`pokehub_team_board?select=profile_id,nickname,avatar,species,shiny,def_wins,def_losses,atk_wins,rating&profile_id=neq.${Rank.me.id}${f}&order=updated_at.desc&limit=40`)) || []; }
    catch (e) { console.warn('amigos', e.message); D.list = null; }
  }
  async function loadLog(){
    if (!online()) return;
    const me = Rank.me.id;
    try { D.log = (await api2(`pokehub_duel_log?select=id,challenger,challenger_nick,defender,defender_nick,won,result,coins,ended_at,rated,rating_delta&or=(challenger.eq.${me},defender.eq.${me})&order=ended_at.desc&limit=12`)) || []; }
    catch (e) { console.warn('amigos', e.message); D.log = []; }
  }
  // v99: "Duelos de hoje". O ranking vale 1 duelo por dia (de Brasília) contra cada amigo, contado pelo dia em que ele começou
  const brDay = d => new Date(d).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  async function loadToday(){
    D.today = null; if (!online()) return;
    try {
      const l = await Rank.api(`pokehub_duel_log?select=defender,won,rating_delta,started_at&challenger=eq.${Rank.me.id}&rated=is.true&started_at=gte.${encodeURIComponent(new Date(Date.now() - 26 * 36e5).toISOString())}`) || [];
      const day = brDay(Date.now()); D.today = new Map(l.filter(d => brDay(d.started_at) === day).map(d => [d.defender, d]));
    } catch (e) { console.warn('amigos', e.message); }
  }
  // quantos pontos o duelo valeria agora: a mesma conta de pokehub_pvp_rate, com o arredondamento do banco (meio para longe do zero)
  function stake(mine, his){
    const e = 1 / (1 + Math.pow(10, (his - mine) / 400)), rnd = x => Math.sign(x) * Math.round(Math.abs(x)), lim = v => Math.min(Math.max(v, 100 - mine), his - 100);
    return { win: lim(Math.max(rnd(32 * (1 - e)), 1)), loss: lim(Math.min(rnd(-32 * e), -1)) };
  }
  const sign = n => `${n > 0 ? '+' : ''}${n}`;
  function stakeHtml(r){
    if (!D.today || r.rating == null || !full(D.team)) return '';
    const d = D.today.get(r.profile_id);
    if (d) return `<small class="dh-row done">Já valeu hoje: <b class="du-pts ${d.rating_delta > 0 ? 'up' : 'dn'}">${sign(d.rating_delta)} pontos</b></small>`;
    const s = stake(D.team.rating ?? 1000, r.rating);
    return `<small class="dh-row">Vale hoje: <b class="du-pts up">${sign(s.win)}</b> se vencer, <b class="du-pts dn">${sign(s.loss)}</b> se perder</small>`;
  }
  function todayHtml(){
    if (!D.today || D.q || !D.list || !D.list.length || !full(D.team)) return '';
    const left = D.list.filter(r => !D.today.has(r.profile_id)).length, sum = [...D.today.values()].reduce((a, d) => a + d.rating_delta, 0);
    return `<div class="dh-head"><b>DUELOS DE HOJE</b><span>${left ? `${left === 1 ? 'Falta 1 duelo valendo' : `Faltam ${left} duelos valendo`} pontos.` : 'Você já fez todos os duelos valendo pontos de hoje. Amanhã tem mais.'}${D.today.size ? ` Saldo dos seus desafios hoje: <b class="du-pts ${sum < 0 ? 'dn' : 'up'}">${sign(sum)}</b>.` : ''}</span></div>`;
  }
  async function show(){
    Gym.mode = 'duel'; Gym.tabs();
    if (location.hash !== '#amigos') history.replaceState(null, '', '#amigos');
    $('#arenamenu').hidden = true; $('#battleview .bt').hidden = true; $('#gymmap').hidden = true; $('#towerview').hidden = true; $('#duelview').hidden = false;
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (!online()) {
      $('#dumy').innerHTML = '<div class="rnote">A batalha contra amigos precisa do servidor online (Supabase). Publique o site com o banco configurado para registrar times e desafiar outros treinadores.</div>';
      $('#dulist').innerHTML = $('#dulog').innerHTML = ''; return;
    }
    $('#dumy').innerHTML = '<div class="rnote">Carregando o seu time...</div>'; $('#dulist').innerHTML = '<div class="rnote">Carregando treinadores...</div>';
    await Promise.all([loadMine(), loadList(), loadLog(), loadToday()]);
    drawMine(); drawList(); drawLog(); Duels.decorate(); Keep.paint(); Keep.check(); Cup.strip('#ducp'); Season.strip('#dusn');
    if (D.wantBuild) { const w = D.wantBuild; D.wantBuild = null; openBuild(w.ids, w.side); }
    // v79: desafio pedido pela tela da temporada (só vale logo depois do toque)
    const w = D.wantDuel; D.wantDuel = null;
    if (w && Date.now() - w.at < 15000) { if (w.keep) { Keep.go(); return; } if (w.cup) { cupStart(w.cup); return; } if (w.raw) { train(w.info, w.raw); return; } if (full(D.team)) challenge(w.opp); else openBuild(); }
  }
  // v87: o cartão do time que defende
  function defCard(){
    const t = D.team; if (!full(t) || !Defense.ready()) return '';
    const own = Defense.own(), n = t.def_catches.length, sp = own ? t.def_species : t.species, sh = own ? t.def_shiny : t.shiny, cs = own ? t.def_catches : t.catches;
    return `<div class="du-card"><div class="du-who"><span><b>SEU TIME DE DEFESA</b><small>${own ? `Quando um amigo desafia você, é este que luta. Placar: ${rec(t.def_wins, t.def_losses)}` : n ? 'Um Pokémon da defesa saiu do PC. Até você arrumar, o time de ataque defende.' : 'Hoje o time de ataque também defende. Um time só para a defesa pode segurar melhor.'}</small></span></div>
      <div class="du-slots">${sp.map((s, i) => `<span class="du-slot${sh[i] ? ' sh' : ''}">${sprite(s, sh[i])}${stars(cs[i])}</span>`).join('')}</div>
      <div class="df-act"><button class="btn" type="button" data-du-def>${own ? 'Trocar a defesa' : 'Montar defesa'}</button></div></div>`;
  }
  function drawMine(){
    const t = D.team, box = $('#dumy'), two = full(t) && Defense.ready();
    const slots = full(t) ? t.species.map((s, i) => `<span class="du-slot${t.shiny[i] ? ' sh' : ''}">${sprite(s, t.shiny[i])}${t.catches && t.catches[i] ? stars(t.catches[i]) : ''}</span>`).join('')
      : Array.from({ length: 5 }, (_, i) => t && t.species[i] ? `<span class="du-slot">${sprite(t.species[i], t.shiny[i])}</span>` : '<span class="du-slot empty">?</span>').join('');
    box.innerHTML = `<div class="du-card"><div class="du-who">${Rank.me ? avatarImg(Rank.me.avatar) : ''}<span><b>${two ? 'SEU TIME DE ATAQUE' : 'SEU TIME'}</b><small>${!t ? 'Nenhum time registrado ainda.' : full(t) ? `${pts(t.rating)} · Ataque ${rec(t.atk_wins, t.atk_losses)}${two ? '' : ` · Defesa ${rec(t.def_wins, t.def_losses)}`}` : `${t.catches.length ? `Time incompleto: ${t.catches.length === 4 ? 'um Pokémon saiu' : `${5 - t.catches.length} Pokémon saíram`} do PC. Complete` : 'Os 5 Pokémon do time saíram do PC. Monte outro time'} para poder desafiar. ${Safari.loaded && Safari.catches.length < 5 && !Defense.own() ? 'Sem 5 Pokémon no PC, ninguém consegue te desafiar.' : `Até lá, os amigos ainda podem te desafiar, e ${Defense.own() ? 'o seu time de defesa continua lutando' : t.catches.length === 4 ? 'a vaga é defendida pelo Pokémon de nível mais alto do seu PC' : 'as vagas são defendidas pelos Pokémon de nível mais alto do seu PC'}.`}`}</small>${full(t) && t.catches ? (z => `<small class="pf-tiv">IVs do time: <b class="${z.g.c}">${z.g.n}</b> · média ${z.n} de 186</small>`)(teamIv(t.catches)) : ''}</span></div>
      <div class="du-slots">${slots}</div>
      <button class="btn${full(t) ? '' : ' primary'}" id="dubuildbtn">${two ? 'Trocar o ataque' : t ? 'Trocar o time' : 'Montar time'}</button></div>${defCard()}`;
    $('#dubuildbtn').addEventListener('click', () => openBuild());
    const df = box.querySelector('[data-du-def]'); if (df) df.addEventListener('click', () => openBuild(null, 'def'));
  }
  function drawList(){
    const box = $('#dulist');
    if (D.list === null) { box.innerHTML = '<div class="rnote">Não foi possível carregar os treinadores agora.</div>'; return; }
    if (!D.list.length) { box.innerHTML = `<div class="rnote">${D.q ? 'Nenhum treinador com time registrado tem esse apelido.' : 'Nenhum outro treinador registrou um time ainda. Chame os amigos!'}</div>`; return; }
    const can = full(D.team);
    // quem ainda vale pontos hoje vem primeiro
    const l = D.today && can ? [...D.list].sort((a, b) => D.today.has(a.profile_id) - D.today.has(b.profile_id)) : D.list;
    box.innerHTML = todayHtml() + l.map(r => `<div class="du-row"><div class="du-who">${avatarImg(r.avatar) || ''}<span><b>${esc(r.nickname)}</b><small>${pts(r.rating)} · Defesa ${rec(r.def_wins, r.def_losses)}</small><small class="hd-vs" data-hd-vs="${r.profile_id}"></small>${stakeHtml(r)}</span></div>
      <span class="du-mini">${r.species.map((s, i) => sprite(s, r.shiny[i])).join('')}</span>
      <div class="rx-acts"><button class="btn" data-raiox="${r.profile_id}" ${can ? '' : 'disabled title="Registre o seu time primeiro"'}>Raio X</button><button class="btn primary" data-duel="${r.profile_id}" ${can ? '' : 'disabled title="Registre o seu time primeiro"'}>Desafiar</button></div></div>`).join('')
      + (can ? '' : '<div class="rnote">Registre o seu time para poder desafiar.</div>');
  }
  function drawLog(){
    const box = $('#dulog'), me = Rank.me && Rank.me.id;
    if (!D.log.length) { box.innerHTML = '<div class="rnote">Nenhum duelo ainda.</div>'; return; }
    box.innerHTML = D.log.map(d => {
      const mine = d.challenger === me, won = mine ? d.won : !d.won;
      const txt = mine ? `Você ${d.won ? 'venceu' : d.result === 'desistencia' ? 'desistiu contra' : 'perdeu para'} o time de <b>${esc(d.defender_nick)}</b>${d.coins ? ` · +${d.coins} moedas` : ''}`
                       : `<b>${esc(d.challenger_nick)}</b> desafiou o seu time e ${d.won ? 'venceu' : d.result === 'desistencia' ? 'desistiu' : 'perdeu'}`;
      const dl = d.rated ? (mine ? d.rating_delta : -d.rating_delta) : 0;
      return `<div class="du-ev ${won ? 'w' : 'l'}"><i>${won ? 'V' : 'D'}</i><span>${txt}${dl ? ` · <b class="du-pts ${dl > 0 ? 'up' : 'dn'}">${dl > 0 ? '+' : ''}${dl} pontos</b>` : ''}</span><small>${new Date(d.ended_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} <span data-hd-rp="${d.id}"></span></small></div>`;
    }).join('');
  }

  // ----- montar o time com Pokémon do PC
  // pre = ids do PC já escolhidos (v80: "Usar este time" do Guia do Time)
  // side 'def' = o time de defesa (v87)
  async function openBuild(pre, side){
    const box = $('#dubuild'); box.hidden = false;
    if (!Safari.loaded) { box.innerHTML = '<div class="rnote">Abrindo o PC...</div>'; await Safari.load(); }
    const have = new Set(Safari.catches.map(c => c.id));
    const def = side === 'def' && full(D.team) && Defense.ready(), cur = def ? D.team.def_catches : full(D.team) ? D.team.catches : [];
    D.build = { def, sel: (Array.isArray(pre) ? pre.slice(0, 5) : cur).filter(id => have.has(id)), q: '', sort: 'new' };
    drawBuild();
    box.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }
  function drawBuild(){
    const box = $('#dubuild'), b = D.build, all = Safari.catches;
    if (!all.length) { box.innerHTML = '<div class="rnote">Seu PC está vazio. Capture Pokémon na Captura ou choque um ovo para montar um time.</div><div class="fbtns"><button class="btn" data-db="close">Fechar</button></div>'; return; }
    const q = b.q.trim().toLowerCase();
    const list = all.filter(c => !q || nm(c.species).toLowerCase().includes(q) || (c.nickname || '').toLowerCase().includes(q));
    if (b.sort === 'iv') list.sort((x, y) => IV.sum(ivc(y.id)) - IV.sum(ivc(x.id)) || y.id - x.id);
    else if (b.sort === 'pow') list.sort((x, y) => power(y) - power(x) || y.id - x.id);
    list.splice(300);
    const byId = new Map(all.map(c => [c.id, c]));
    box.innerHTML = `<div class="du-bhead"><b>MONTE SEU TIME${b.def ? ' DE DEFESA' : full(D.team) && Defense.ready() ? ' DE ATAQUE' : ''} (${b.sel.length}/5)</b>${b.def ? '<small class="pf-tiv">A CPU joga com este time quando um amigo desafia você. Pode repetir Pokémon do time de ataque.</small>' : ''}
        <div class="du-slots">${Array.from({ length: 5 }, (_, i) => { const c = byId.get(b.sel[i]); return c ? `<button class="du-slot" data-rm="${c.id}" aria-label="Tirar ${esc(Safari.label(c))}">${sprite(c.species, c.shiny)}</button>` : '<span class="du-slot empty">?</span>'; }).join('')}</div>
        <div class="du-bact"><input type="search" id="dubq" placeholder="Filtrar o PC" value="${esc(b.q)}" aria-label="Filtrar Pokémon do PC">
          <select id="dubsort" aria-label="Ordenar"><option value="new"${b.sort === 'new' ? ' selected' : ''}>Mais recentes</option><option value="iv"${b.sort === 'iv' ? ' selected' : ''}>Melhores IVs</option><option value="pow"${b.sort === 'pow' ? ' selected' : ''}>Mais fortes (espécie + IVs)</option></select>
          <button class="btn" data-db="auto"${b.busy ? ' disabled' : ''}>${b.busy ? 'Comparando os seus Pokémon...' : b.def ? 'Sugerir a melhor defesa' : 'Sugerir os 5 mais fortes'}</button></div>
        ${b.sel.length ? (z => `<small class="pf-tiv">IVs do time: <b class="${z.g.c}">${z.g.n}</b> · média ${z.n} de 186. Os IVs de cada Pokémon do PC valem no duelo, nos dois lados.</small>`)(teamIv(b.sel)) : '<small class="pf-tiv">Os IVs de cada Pokémon do PC valem no duelo, nos dois lados. Toque num Pokémon para ver os IVs dele.</small>'}</div>
      <div class="du-pc">${list.map(c => `<button class="du-mon${b.sel.includes(c.id) ? ' on' : ''}" data-c="${c.id}" aria-pressed="${b.sel.includes(c.id)}" title="${esc(Safari.label(c))} · IVs ${IV.grade(ivc(c.id)).n} (${IV.sum(ivc(c.id))} de 186)">${sprite(c.species, c.shiny)}<span>${esc(Safari.label(c))}</span><small class="pf-mon-iv ${IV.grade(ivc(c.id)).c}">IV ${IV.sum(ivc(c.id))}</small>${c.shiny ? '<i class="du-sh">★</i>' : ''}</button>`).join('')}</div>
      ${all.length > list.length && !q ? `<div class="rnote">Mostrando 300 de ${all.length}. Use o filtro para achar os outros.</div>` : ''}
      <div class="perr" id="duerr" role="alert"></div>
      <div class="fbtns"><button class="btn" data-db="close">Cancelar</button><button class="btn primary" data-db="save" ${b.sel.length === 5 ? '' : 'disabled'}>${b.def ? 'Registrar defesa' : 'Registrar time'}</button></div>`;
    $('#dubsort').addEventListener('change', e => { b.sort = e.target.value; Music.blip(660, .04); drawBuild(); });
    const qi = $('#dubq'); qi.addEventListener('input', () => { b.q = qi.value; const pos = qi.selectionStart; drawBuild(); const n = $('#dubq'); n.focus(); n.setSelectionRange(pos, pos); });
  }
  $('#dubuild').addEventListener('click', async e => {
    const b = D.build; if (!b) return;
    const m = e.target.closest('[data-c]'), rm = e.target.closest('[data-rm]'), a = e.target.closest('[data-db]');
    if (m) { const id = +m.dataset.c, i = b.sel.indexOf(id); if (i >= 0) b.sel.splice(i, 1); else if (b.sel.length < 5) b.sel.push(id); else { Music.fx('nope'); return; } Music.blip(i >= 0 ? 440 : 880, .04); drawBuild(); return; }
    if (rm) { b.sel = b.sel.filter(x => x !== +rm.dataset.rm); Music.blip(440, .04); drawBuild(); return; }
    if (!a) return;
    if (a.dataset.db === 'close') { $('#dubuild').hidden = true; D.build = null; return; }
    if (a.dataset.db === 'auto' && b.def) {
      b.busy = true; drawBuild(); let l = null;
      try { l = await Defense.suggest(() => D.build === b); } catch (err) { console.warn('defesa', err.message); }
      b.busy = false; if (D.build !== b) return;
      if (l) b.sel = l; Music.blip(l ? 990 : 330, .05); drawBuild();
      if (!l) $('#duerr').textContent = Safari.catches.length < 5 ? 'Você precisa de 5 Pokémon no PC.' : 'Não foi possível comparar agora. Escolha os 5 ou tente de novo.';
      return;
    }
    if (a.dataset.db === 'auto') {
      const best = new Map();
      // o melhor de cada espécie (força com IVs), depois os 5 mais fortes
      for (const c of Safari.catches) { const cur = best.get(c.species); if (!cur || power(c) > power(cur)) best.set(c.species, c); }
      b.sel = [...best.values()].sort((x, y) => power(y) - power(x)).slice(0, 5).map(c => c.id);
      if (b.sel.length < 5) for (const c of Safari.catches) { if (b.sel.length >= 5) break; if (!b.sel.includes(c.id)) b.sel.push(c.id); }
      Music.blip(990, .05); drawBuild(); return;
    }
    if (a.dataset.db === 'save') {
      a.disabled = true; $('#duerr').textContent = '';
      try {
        if (b.def) { await saveDefense(b.sel); $('#dubuild').hidden = true; D.build = null; Music.fx('item'); drawMine(); return; }
        const r = one(await Rank.rpc('pokehub_team_set', { ...ids(), p_catches: b.sel }));
        D.team = { ...(D.team || { atk_wins: 0, atk_losses: 0, def_wins: 0, def_losses: 0 }), catches: [...b.sel], species: r.species, shiny: r.shiny }; TMV.clear();
        $('#dubuild').hidden = true; D.build = null; Music.fx('item'); drawMine(); drawList();
      } catch (err) { a.disabled = false; $('#duerr').textContent = /nao encontrado/.test(err.message || '') ? 'Um desses Pokémon não está mais no seu PC.' : 'Não foi possível registrar o time agora. Tente de novo.'; }
    }
  });
  // v87: grava o time de defesa (lista vazia = o time de ataque também defende)
  async function saveDefense(sel){
    const r = one(await Rank.rpc('pokehub_team_defense_set', { ...ids(), p_catches: sel }));
    D.team = { ...D.team, def_catches: [...sel], def_species: r.species, def_shiny: r.shiny }; TMV.clear();
  }
  let qt = 0;
  $('#dusearch').addEventListener('input', e => { D.q = e.target.value; clearTimeout(qt); qt = setTimeout(async () => { await loadList(); drawList(); Duels.decorate(); }, 300); });
  // v82: Raio X do duelo (raiox.js)
  $('#dulist').addEventListener('click', e => { const x = e.target.closest('[data-raiox]'); if (x && !x.disabled) { const r = D.list.find(r => r.profile_id === x.dataset.raiox); Music.blip(880, .05); RaioX.open({ id: r.profile_id, nickname: r.nickname, avatar: r.avatar }); return; } const b = e.target.closest('[data-duel]'); if (b && !b.disabled) challenge(b.dataset.duel, b); });

  // force = o treinador já decidiu largar o duelo que estava aberto (v88, retomar.js)
  async function challenge(opp, btn, force){
    if (!online() || D.loading) return;
    if (D.team !== null && !full(D.team) || D.team === null && !$('#duelview').hidden) { openBuild(); return; }   // sem time completo: abre o registro em vez do erro do servidor
    D.loading = true; if (btn) { btn.disabled = true; btn.textContent = 'Abrindo...'; }
    await whenIdle();
    const rv = (D.list || []).find(x => x.profile_id === opp);
    if (!force && await Keep.guard({ name: rv && rv.nickname, go: () => challenge(opp, null, true) })) { D.loading = false; if (btn) { btn.disabled = false; btn.textContent = 'Desafiar'; } return; }
    let r;
    try { r = one(await Rank.rpc('pokehub_duel_start', { ...ids(), p_opponent: opp })); }
    catch (e) {
      D.loading = false; Music.fx('nope'); if (btn) { btn.disabled = false; btn.textContent = 'Desafiar'; }
      const msg = /primeiro/.test(e.message || '') ? 'Registre o seu time primeiro.' : /sem time/.test(e.message || '') ? 'Esse treinador não tem mais 5 Pokémon para defender.' : 'Sem conexão com o servidor. Tente de novo.';
      $('#dulist').insertAdjacentHTML('afterbegin', `<div class="rnote">${msg}</div>`); return;
    }
    D.loading = false;
    await openMatch(r, opp);
  }
  // v84: a luta da Copa é o mesmo duelo, aberto por pokehub_cup_start e fechado em copa.js
  async function cupStart(id, force){
    if (D.loading) return; D.loading = true; await whenIdle();
    if (!force && await Keep.guard({ name: 'o rival da Copa', cup: id, go: () => cupStart(id, true) })) { D.loading = false; return; }
    const r = await Cup.begin(id); D.loading = false;
    if (r) await openMatch(r, r.opp, { cup: r.match, round: r.round });
  }
  async function openMatch(r, opp, extra){
    B.gym = null; B.league = null; B.tower = null; B.vil = null;
    // v75: os IVs de cada lado vêm do número do Pokémon no PC (iguais aos que o dono vê no PC dele)
    // v87: do outro lado entra o time de defesa. TMV.clear: os times podem ter mudado desde o Raio X
    TMV.clear();
    const catchesOf = async (pid, def) => { const l = await teamMoves(pid, def); return l.length ? { catches: l.map(x => x.id), species: l.map(x => x.species) } : null; };
    const [mt, tt] = await Promise.all([catchesOf(Rank.me.id), catchesOf(opp, true)]);
    const align = (t, sp) => t && t.species && sp && t.species.length === sp.length && t.species.every((x, i) => x === sp[i]) ? t.catches : null;
    B.duel = { id: r.duel_id, opp, nickname: r.nickname, avatar: r.avatar, my: r.my_team, their: r.their_team, myC: align(mt, r.my_team), theirC: align(tt, r.their_team), ...extra }; Keep.begin();
    Gym.mode = 'duel'; Gym.tabs(); Gym.showBt(); beep(880, .08); setTimeout(() => beep(1320, .1), 90);
    newMatch();
  }
  // v82: treino. A mesma luta do duelo, sem abrir partida no servidor: não vale pontos, moedas nem temporada
  async function train(opp, raw){
    if (D.loading) return; await whenIdle();
    B.gym = null; B.league = null; B.tower = null; B.vil = null;
    B.duel = { train: true, opp: opp.id, info: opp, raw, nickname: opp.nickname, avatar: opp.avatar, my: raw.a.map(x => x.species), their: raw.b.map(x => x.species), myC: raw.a.map(x => x.id), theirC: raw.b.map(x => x.id) };
    Gym.mode = 'duel'; Gym.tabs(); Gym.showBt(); beep(880, .08);
    newMatch();
  }
  function endTrain(won, box){
    const d = B.duel, self = d.info.self, title = self ? won ? 'O seu ataque passou pela sua defesa' : 'A sua defesa segurou o seu ataque!' : won ? `Treino vencido contra o time de ${d.nickname}!` : `O time de ${d.nickname} venceu o treino`;
    box.innerHTML = `<div class="final"><h2 style="color:${won || self ? 'var(--good)' : 'var(--bad)'}">${esc(title)}</h2><span>${won ? `${alive(B.you).length} dos seus ficaram de pé.` : `Ainda havia ${alive(B.cpu).length} de pé do outro lado.`} O treino não vale pontos nem PokéMoedas.</span>
      <div class="fbtns"><button class="btn" id="duagain">Treinar de novo</button>${self ? '' : '<button class="btn primary" id="dugo">Desafiar valendo</button>'}<button class="btn${self ? ' primary' : ''}" id="duback">${self ? 'Voltar à defesa' : 'Voltar aos amigos'}</button></div></div>`;
    $('#duagain').addEventListener('click', () => { if (!B.busy) train(d.info, d.raw); });
    if (!self) $('#dugo').addEventListener('click', () => { if (!B.busy) challenge(d.opp); });
    $('#duback').addEventListener('click', () => { if (!B.busy) { B.duel = null; if (self) location.hash = 'defesa'; else show(); } });
    say(title);
  }
  function stageStart(at){ D.startAt = at || Date.now(); }
  // o duelo é guardado aqui: quem sai da tela durante a espera de uma vitória rápida não perde mais o resultado
  const finish = won => Keep.track(B.duel.id, send(won, B.duel.id));
  async function send(won, id){
    if (won) { const left = 21000 - (Date.now() - D.startAt); if (left > 0) await new Promise(z => setTimeout(z, left)); }
    try { return one(await Rank.rpc('pokehub_duel_end', { ...ids(), p_duel: id, p_won: !!won })); } catch (e) { console.warn('amigos', e.message); return null; }
  }
  function end(won, box){
    if (B.duel.train) return endTrain(won, box);
    if (B.duel.cup) return Cup.end(won, box);
    const d = B.duel, opp = d.opp;
    const title = won ? `Você venceu o time de ${d.nickname}!` : `O time de ${d.nickname} venceu`;
    box.innerHTML = `<div class="final"><h2 style="color:${won ? 'var(--good)' : 'var(--bad)'}">${esc(title)}</h2>
      <span>${won ? `Você nocauteou os ${B.cpu.length} Pokémon do time com ${alive(B.you).length} dos seus ainda de pé.` : `Todos os seus Pokémon desmaiaram. O time de ${esc(d.nickname)} ainda tinha ${alive(B.cpu).length} de pé.`}</span>
      <span id="dures" class="mk-price" style="justify-content:center">${won ? '<i class="coin"></i>' : ''}Registrando o duelo...</span><span class="eggline" id="begg"></span>
      <div class="fbtns"><button class="btn${won ? '' : ' primary'}" id="duagain">Revanche</button><button class="btn${won ? ' primary' : ''}" id="duback">Voltar aos amigos</button></div></div>`;
    finish(won).then(r => {
      const el = $('#dures'); if (!el) return;
      if (!r) { el.textContent = 'Sem conexão com o servidor. O resultado ficou guardado neste aparelho e vai sozinho quando a internet voltar (em até 3 horas).'; return; }
      if (r.reason) { el.textContent = { rapido: 'Vitória rápida demais: este duelo não valeu.', sem_partida: 'Este duelo não está mais aberto no servidor.' }[r.reason] || 'O duelo não valeu.'; return; }
      if (r.gained) Market.credit(r.gained, r.coins);
      if (D.team) { D.team.atk_wins = r.atk_wins; D.team.atk_losses = r.atk_losses; if (r.rating != null) D.team.rating = r.rating; }
      el.innerHTML = (won ? '<i class="coin"></i>' : '') + (won ? (r.gained ? `+${r.gained} PokéMoedas! ` : 'Vitória registrada (sem PokéMoedas: limite do dia ou já pago contra este treinador hoje). ') : 'Derrota registrada. ') + (r.rating == null ? '' : r.rated ? `Ranking: ${r.delta > 0 ? '+' : ''}${r.delta} pontos (agora ${r.rating}). ` : `Ranking: sem pontos (já valeu um duelo contra este treinador hoje). Você tem ${r.rating}. `) + `Seu placar de ataque: ${rec(r.atk_wins, r.atk_losses)}.`;
      Season.afterDuel(r, won, el); Replay.save(d.id, el);
    });
    $('#duagain').addEventListener('click', () => { if (!B.busy) challenge(opp); });
    $('#duback').addEventListener('click', () => { if (!B.busy) { B.duel = null; show(); } });
    Egg.step('battle').then(r => { const el = $('#begg'); if (el && r) el.innerHTML = Egg.line(r, 'Duelo terminado'); });
    say(title);
  }
  // v104: virou o dia com a lista aberta: só os "Duelos de hoje" mudam (um time sendo montado fica como está)
  async function newDay(){ if (!online() || $('#duelview').hidden) return; await Promise.all([loadToday(), loadList()]); drawList(); Duels.decorate(); }
  return { show, newDay, end, stageStart, wantKeep(){ D.wantDuel = { keep: true, at: Date.now() }; }, challenge, train, build: openBuild, saveDefense, loadTeam: loadMine, wantBuild(ids, side){ D.wantBuild = { ids: Array.isArray(ids) ? ids : null, side }; }, from(opp){ D.wantDuel = { opp, at: Date.now() }; location.hash = 'amigos'; }, fromCup(id){ D.wantDuel = { cup: id, at: Date.now() }; location.hash = 'amigos'; }, fromTrain(info, raw){ D.wantDuel = { info, raw, at: Date.now() }; location.hash = 'amigos'; }, get startAt(){ return D.startAt; }, get team(){ return D.team; } };
})();

