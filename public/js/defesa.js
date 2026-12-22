// ---------- v87 (2026-12-22): time de defesa. O treinador guarda um time para atacar (ele joga) e outro para defender (a CPU joga
// quando um amigo desafia). A tela é a metade DEFESA de Meu Time (#time e #defesa, em meutime.js); aqui ficam as contas:
//   * contra quem defender: os times de ataque de quem mais desafiou você e, se faltar, dos outros treinadores;
//   * quanto a defesa aguenta: média dos 25 confrontos 1 contra 1 (as mesmas contas do Raio X) contra cada um deles;
//   * a melhor defesa do PC. A CPU manda as cartas em ordem sorteada e não troca, então cada carta precisa se virar sozinha:
//     por isso o peso maior é o de cada Pokémon contra todos, e não o do time que se completa.
// "Testar" é um treino: o seu ataque contra a sua defesa. Sem a migração 0060 o jogo segue com um time só. Prefixo df-.
const Defense = (() => {
  const MAX = 8, SOLO = 1.2;
  let F = null, run = 0;
  const chart = () => S.dict.chart;
  const n1 = n => (Math.round(n * 10) / 10).toLocaleString('pt-BR');
  const spr = (id, cls = '') => `<img class="${cls}" src="${S.front[id] || ''}" alt="${esc((S.byId.get(id) || [0, ''])[1])}" title="${esc((S.byId.get(id) || [0, ''])[1])}" loading="lazy">`;
  const own = () => { const t = Duel.team; return !!(t && t.def_catches && t.def_catches.length === 5); };
  // o banco já tem o time de defesa? (a coluna vem junto com o time)
  const ready = () => !!(Duel.team && Array.isArray(Duel.team.def_catches));

  // os times de ataque de quem pode vir: primeiro quem já atacou você, do mais recente para o mais antigo
  async function foes(){
    if (F && F.me === Rank.me.id && Date.now() - F.at < 120000) return F.v;
    const me = Rank.me.id, seen = new Map();
    const [log, all] = await Promise.all([
      Rank.api(`pokehub_duel_log?select=challenger,challenger_nick,challenger_avatar&defender=eq.${me}&order=ended_at.desc&limit=60`),
      Rank.api(`pokehub_team_board?select=profile_id,nickname,avatar&profile_id=neq.${me}&order=updated_at.desc&limit=${MAX}`)]);
    for (const d of log || []) { const x = seen.get(d.challenger); if (x) x.n++; else seen.set(d.challenger, { id: d.challenger, nick: d.challenger_nick, av: d.challenger_avatar, n: 1 }); }
    for (const r of all || []) if (!seen.has(r.profile_id)) seen.set(r.profile_id, { id: r.profile_id, nick: r.nickname, av: r.avatar, n: 0 });
    const l = [...seen.values()].slice(0, MAX);
    await Promise.all(l.map(async x => { x.f = (await teamMoves(x.id)).map(RaioX._.build).filter(Boolean); }));
    const v = l.filter(x => x.f.length === 5);
    F = { me, at: Date.now(), v }; return v;
  }
  // quantos dos 25 confrontos a defesa vence contra cada um, e a média
  function hold(team, list){
    const per = list.map(x => RaioX._.wins(RaioX._.grid(team, x.f)));
    return { per, avg: per.length ? per.reduce((a, b) => a + b, 0) / per.length : 0 };
  }
  // os 5 do PC que melhor defendem. Faz as contas aos poucos para a tela não travar no celular
  async function best(list, live){
    const pc = Guide._.pcList().map(f => ({ ...f, name: S.byId.get(f.id)[1], cid: f.c.id })); if (pc.length < 5) return null;
    const all = list.length ? list.flatMap(x => x.f) : Guide.data.pool.slice().sort((a, b) => Guide.data.d.sp[b.id][2] - Guide.data.d.sp[a.id][2]).slice(0, 40);
    const rows = []; let t = performance.now();
    for (const a of pc) {
      rows.push(Float32Array.from(all, d => GuideCalc.duel(chart(), a, d)));
      if (performance.now() - t > 24) { await new Promise(r => setTimeout(r)); if (live && !live()) return null; t = performance.now(); }
    }
    return GuideCalc.team(rows, [], 5, SOLO).map(i => pc[i]);
  }
  async function prepare(){ await Promise.all([Guide.load(), Safari.loaded ? 0 : Safari.load(), Held.load()]); }
  // ids do PC para o botão "Sugerir a melhor defesa" do registro
  async function suggest(live){ await prepare(); const l = await best(await foes(), live); return l && l.map(f => f.cid); }

  const level = n => n >= 15 ? ['Segura bem', 'good'] : n >= 10 ? ['Equilibrado', 'even'] : ['Passa fácil', 'hard'];
  // painel da metade DEFESA de Meu Time
  async function panel(sel){
    const me = ++run, live = () => me === run && !!$(sel) && !$('#mtview').hidden, el = $(sel); if (!el) return;
    el.innerHTML = '<p class="mt-none">Comparando a sua defesa com o ataque dos amigos...</p>';
    try {
      await prepare(); const [list, mine] = await Promise.all([foes(), teamMoves(Rank.me.id, true)]);
      if (!live()) return;
      const team = mine.map(RaioX._.build).filter(Boolean), sug = await best(list, live);
      if (!live()) return;
      const h = hold(team, list), s = sug && list.length ? hold(sug, list) : null, same = sug && sug.every(f => team.some(m => m.cid === f.cid));
      const up = sug && !same && (!list.length ? !own() : s.avg > h.avg + .2);
      el.innerHTML = `${up ? `<div class="df-sug"><b>${own() ? 'Seu PC tem uma defesa melhor' : 'A melhor defesa do seu PC'}</b>
          <span>${list.length ? `Estes 5 vencem em média <b>${n1(s.avg)} de 25</b> confrontos contra o ataque dos amigos. ${own() ? 'A sua defesa' : 'O time de ataque defendendo'} vence ${n1(h.avg)}.` : 'Ainda não há outros times para comparar, então a escolha é contra os Pokémon mais fortes do jogo.'}</span>
          <div class="rx-five">${sug.map(f => `<span>${spr(f.id)}<small>${esc(f.name)}</small></span>`).join('')}</div>
          <button class="btn primary" type="button" data-df="use:${sug.map(f => f.cid).join(',')}">Usar esta defesa</button></div>`
        : list.length ? '<p class="df-ok">O jogo não achou uma defesa melhor no seu PC hoje. Pokémon novos, golpes e itens podem mudar isso.</p>' : ''}
        ${list.length ? `<h3>CONTRA O ATAQUE DE CADA AMIGO</h3><ul class="df-list">${list.map((x, i) => { const v = level(h.per[i]); return `<li class="${v[1]}"><div class="df-who">${avatarImg(x.av) || ''}<span><b>${esc(x.nick)}</b><small>${x.n ? `Atacou você ${x.n} ${x.n === 1 ? 'vez' : 'vezes'}` : 'Ainda não atacou você'}</small></span></div>
            <span class="df-mini">${x.f.map(f => spr(f.id)).join('')}</span><div class="df-n"><b>${v[0]}</b><small>${n1(h.per[i])} de 25</small><i class="rx-bar"><i style="width:${h.per[i] * 4}%"></i></i></div></li>`; }).join('')}</ul>
        <p class="rx-n">É uma estimativa de lutas 1 contra 1, com os IVs, golpes, habilidades e itens dos dois times. Quem ataca escolhe a carta e usa a Bolsa, então na luta de verdade a defesa sofre um pouco mais.</p>` : ''}`;
    } catch (e) { console.warn('defesa', e.message); if (live()) el.innerHTML = '<p class="mt-none">Não foi possível comparar a defesa agora. Confira a internet e abra a tela de novo.</p>'; }
  }

  // treino: o seu time de ataque contra a sua própria defesa
  async function test(){
    const [a, b] = await Promise.all([teamMoves(Rank.me.id), teamMoves(Rank.me.id, true)]);
    if (a.length !== 5 || b.length !== 5) { Music.fx('nope'); return; }
    Duel.fromTrain({ id: Rank.me.id, self: true, nickname: 'defesa', avatar: Rank.me.avatar }, { a, b });
  }
  async function clear(btn){
    if (!btn.classList.contains('armed')) { btn.classList.add('armed'); const t = btn.textContent; btn.textContent = 'Toque de novo para confirmar'; setTimeout(() => { if (btn.isConnected && !btn.disabled) { btn.classList.remove('armed'); btn.textContent = t; } }, 3500); return; }
    btn.disabled = true;
    try { await Duel.saveDefense([]); Music.fx('item'); Team.redraw(); }
    catch (e) { console.warn('defesa', e.message); btn.disabled = false; btn.classList.remove('armed'); btn.textContent = 'Não deu certo. Tentar de novo'; Music.fx('nope'); }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-df]'); if (!b || b.disabled) return;
    const [k, v] = b.dataset.df.split(':'); Music.blip(880, .05);
    if (k === 'build') { Duel.wantBuild(null, 'def'); location.hash = 'amigos'; }
    else if (k === 'use') { Duel.wantBuild(v.split(',').map(Number), 'def'); location.hash = 'amigos'; }
    else if (k === 'test') test();
    else if (k === 'clear') clear(b);
    else if (k === 'open') location.hash = 'defesa';
  });
  return { own, ready, panel, suggest, reset(){ F = null; }, _: { foes, hold, best } };
})();
