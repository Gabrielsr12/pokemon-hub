// ---------- v11 (2026-12-13): Missões diárias e semanais, metas da Pokédex e conquistas com títulos
// Tela #missoes com 3 abas. Tudo é contado e pago pelo banco (migrações 0020 e 0023); o site só mostra e resgata.
const Missions = (() => {
  const M = { tab: 'missoes', data: null, goals: null, ach: null, busy: false, clock: 0, lastCheck: 0, ev: null, gfilter: 'regiao' };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const body = () => $('#msbody');
  const fmtLeft = ms => { ms = Math.max(0, ms); const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
    return d ? `${d}d ${h}h` : h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s).padStart(2, '0')}s`; };
  const coin = n => `<span class="ms-coin"><i class="coin" aria-hidden="true"></i>${Number(n).toLocaleString('pt-BR')}</span>`;
  const bar = (have, goal) => `<span class="ms-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${have}"><i style="width:${Math.min(100, Math.round(have / Math.max(1, goal) * 100))}%"></i></span>`;
  const REG = ['', 'Kanto', 'Johto', 'Hoenn', 'Sinnoh', 'Unova', 'Kalos', 'Alola', 'Galar', 'Paldea'];
  const msg = t => { const el = $('#msmsg'); if (el) { el.textContent = t; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); } };
  const errTxt = (e, mig) => /function|404|PGRST202|does not exist/i.test(String(e && e.message || '')) ? `O servidor ainda não tem esta parte (falta rodar a migração ${mig} no Supabase).` : 'Sem conexão com o servidor. Tente de novo.';

  // ----- dados
  async function loadMissions(){ M.data = one(await Rank.rpc('pokehub_missions', ids())); M.skew = Date.parse(M.data.server_now) - Date.now(); return M.data; }
  async function loadGoals(){ M.goals = one(await Rank.rpc('pokehub_dex_goals', ids())); return M.goals; }
  async function loadAch(){
    M.ach = one(await Rank.rpc('pokehub_achievements', ids()));
    if (M.ach.new && M.ach.new.length) celebrate(M.ach.new, M.ach.gained, M.ach.coins);
    return M.ach;
  }
  async function loadEvent(){ try { M.ev = one(await Rank.rpc('pokehub_event_info', {})); } catch (e) { M.ev = null; } return M.ev; }
  function celebrate(list, gained, coins){
    Music.fx('catch');
    list.forEach((a, i) => setTimeout(() => Market.toast(0, `CONQUISTA: ${esc(a.title)}! +${a.reward}`), 300 + i * 1600));
    if (coins != null) Market.setCoins(coins);
  }

  // ----- abas
  function tabs(){ document.querySelectorAll('#mstabs [data-t]').forEach(b => b.setAttribute('aria-selected', b.dataset.t === M.tab)); }
  // v76: cada pedido de aba ganha um número; só o último desenha (antes, ao abrir pelos avisos, a aba antiga
  // carregava junto e às vezes terminava por último, mostrando a aba errada)
  async function show(t){
    M.tab = t || M.tab; tabs(); const seq = M.seq = (M.seq || 0) + 1, tab = M.tab, live = () => seq === M.seq;
    if (!online()) { body().innerHTML = '<div class="rnote">Missões, metas e conquistas precisam do servidor online (Supabase). Entre com o seu perfil na versão publicada.</div>'; return; }
    body().innerHTML = '<div class="rnote">Carregando...</div>';
    try {
      if (tab === 'missoes') { await Promise.all([loadMissions(), loadEvent()]); if (live()) drawMissions(); }
      else if (tab === 'metas') { await loadGoals(); if (live()) drawGoals(); }
      else if (tab === 'pedidos') { await Requests.draw(body(), live); }
      else { await loadAch(); if (live()) drawAch(); }
    } catch (e) { console.warn('missoes', e.message); if (live()) body().innerHTML = `<div class="rnote">${errTxt(e, M.tab === 'missoes' ? '0020' : M.tab === 'pedidos' ? '0043' : '0023')}</div>`; }
    badge();
  }

  // ----- missões
  function drawMissions(){
    const d = M.data; if (!d) return;
    const now = Date.now() + (M.skew || 0);
    const block = (per, title, ends) => {
      const list = d.missions.filter(m => m.per === per), done = list.filter(m => m.claimed).length, bonus = d['bonus_' + per], swap = d['swap_' + per];
      return `<section class="ms-sec"><h3>${title}<small data-ends="${ends}">renova em ${fmtLeft(Date.parse(ends) - now)}</small></h3>
        ${list.map(m => { const ok = m.progress >= m.goal;
          return `<div class="ms-card${m.claimed ? ' done' : ok ? ' ready' : ''}"><div class="ms-txt"><b>${esc(m.label)}</b>${bar(m.progress, m.goal)}<small>${m.progress} / ${m.goal}</small></div>
            <div class="ms-act">${coin(m.reward)}${m.claimed ? '<span class="ms-ok">RESGATADA</span>' : ok ? `<button class="btn primary" data-claim="${m.code}">Resgatar</button>`
              : swap ? `<button class="btn ms-swap" data-swap="${m.code}" title="Trocar esta missão por outra (1 vez por ${per === 'd' ? 'dia' : 'semana'})">Trocar</button>` : ''}</div></div>`; }).join('')}
        <div class="ms-card bonus${bonus.claimed ? ' done' : done >= 3 ? ' ready' : ''}"><div class="ms-txt"><b>BÔNUS: complete as 3 missões ${per === 'd' ? 'de hoje' : 'da semana'}</b>${bar(done, 3)}<small>${done} / 3</small></div>
          <div class="ms-act">${coin(bonus.reward)}${bonus.claimed ? '<span class="ms-ok">RESGATADO</span>' : done >= 3 ? `<button class="btn primary" data-claim="bonus_${per}">Resgatar</button>` : ''}</div></div></section>`;
    };
    const ev = M.ev, evName = ev ? Safari.nameOf(ev.species) : '';
    const evHtml = !ev ? '' : `<div class="ms-event${ev.active ? ' on' : ''}"><img src="${S.front[ev.species] || ''}" alt=""><span><b>${ev.active ? 'EVENTO DE FIM DE SEMANA NO JARDIM' : 'PRÓXIMO EVENTO DO JARDIM'}</b>
      <small>${ev.active ? `${esc(evName)} aparece em 1 a cada 5 hordas e a chance de brilhante é 4 vezes maior (1 em ${ev.shiny_in}). Termina em ${fmtLeft(Date.parse(ev.ends) - now)}.` : `Sábado e domingo: ${esc(evName)} aparece no Jardim e os brilhantes ficam 4 vezes mais comuns. Começa em ${fmtLeft(Date.parse(ev.starts) - now)}.`}</small></span>
      ${ev.active ? '<button class="btn primary" data-go="mapa">Ir ao Jardim</button>' : ''}</div>`;
    body().innerHTML = evHtml + block('d', 'MISSÕES DE HOJE', d.day_ends) + block('w', 'MISSÕES DA SEMANA', d.week_ends)
      + `<p class="ms-foot">Missões concluídas no total: <b>${d.done_total}</b></p>`;
    if (d.coins != null) Market.setCoins(d.coins);
  }
  async function claim(code){
    if (M.busy) return; M.busy = true;
    try { const r = one(await Rank.rpc('pokehub_mission_claim', { ...ids(), p_code: code })); M.data = r; Music.fx('catch'); Market.setCoins(r.coins); Market.toast(r.gained); drawMissions(); badge(); }
    catch (e) { Music.fx('nope'); msg(/incompleta|faltam/.test(e.message) ? 'Essa missão ainda não terminou.' : /resgatada/.test(e.message) ? 'Já resgatada.' : errTxt(e, '0020')); }
    finally { M.busy = false; }
  }
  async function swap(code, btn){
    if (M.busy) return;
    if (!btn.classList.contains('armed')) { btn.classList.add('armed'); btn.textContent = 'Confirmar?'; msg('Toque de novo para trocar esta missão. Só dá para trocar 1 por dia e 1 por semana.'); return; }
    M.busy = true;
    try { M.data = one(await Rank.rpc('pokehub_mission_swap', { ...ids(), p_code: code })); Music.blip(990, .06); drawMissions(); msg('Missão trocada!'); }
    catch (e) { Music.fx('nope'); msg(/trocou/.test(e.message) ? 'Você já trocou uma missão neste período.' : errTxt(e, '0020')); }
    finally { M.busy = false; }
  }

  // ----- metas da Pokédex
  function drawGoals(){
    const g = M.goals; if (!g) return;
    const by = grp => g.goals.filter(x => x.grp === grp);
    const tier = x => `<div class="mg-tier${x.claimed ? ' done' : x.have >= x.goal ? ' ready' : ''}"><span>${x.goal}</span>${bar(x.have, x.goal)}<small>${x.have}/${x.goal}</small>
      ${x.claimed ? '<i class="ms-ok">✓</i>' : x.have >= x.goal ? `<button class="btn primary" data-gclaim="${x.code}">+${x.reward}</button>` : `<em>${coin(x.reward)}</em>`}</div>`;
    const groupCards = (list, key, title, ico) => {
      const m = new Map(); for (const x of list) { if (!m.has(x.param)) m.set(x.param, []); m.get(x.param).push(x); }
      return [...m].map(([k, ts]) => `<div class="mg-card"><h4>${ico(k)}${title(k)}</h4>${ts.sort((a, b) => a.goal - b.goal).map(tier).join('')}</div>`).join('');
    };
    const ready = g.goals.filter(x => !x.claimed && x.have >= x.goal).length;
    const tabsH = [['regiao', 'Regiões'], ['tipo', 'Tipos'], ['geral', 'Geral']].map(([k, l]) => `<button class="mg-f${M.gfilter === k ? ' on' : ''}" data-gf="${k}">${l}</button>`).join('');
    let inner = '';
    if (M.gfilter === 'geral') inner = `<div class="mg-card wide"><h4>POKÉDEX REGISTRADA</h4>${by('geral').sort((a, b) => a.goal - b.goal).map(tier).join('')}</div>`;
    else if (M.gfilter === 'tipo') inner = groupCards(by('tipo'), 'tipo', t => esc(TYPE_PT[t] || t), t => SPR.typeIco(t) ? `<img class="tico" src="${SPR.typeIco(t)}" alt="" onerror="this.remove()">` : '');
    else inner = groupCards(by('regiao'), 'regiao', r => `${REG[+r]} <small>${ROMAN[+r]}</small>`, () => '');
    body().innerHTML = `<div class="mg-head"><div class="mg-total"><b class="num">${g.total}</b><small>de 1.025 espécies registradas</small>${bar(g.total, 1025)}</div>
        <p>Toda espécie que já passou pelo seu PC fica registrada, mesmo se você soltar ou trocar depois.${ready ? ` <b>${ready} meta${ready > 1 ? 's' : ''} pronta${ready > 1 ? 's' : ''} para resgatar!</b>` : ''}</p></div>
      <div class="mg-filter" role="group" aria-label="Tipo de meta">${tabsH}</div><div class="mg-grid">${inner}</div>`;
    if (g.coins != null) Market.setCoins(g.coins);
  }
  async function gclaim(code){
    if (M.busy) return; M.busy = true;
    try { const r = one(await Rank.rpc('pokehub_dex_goal_claim', { ...ids(), p_code: code })); M.goals = r; Music.fx('catch'); Market.setCoins(r.coins); Market.toast(r.gained); drawGoals(); badge(); }
    catch (e) { Music.fx('nope'); msg(errTxt(e, '0023')); }
    finally { M.busy = false; }
  }

  // ----- conquistas e títulos
  function drawAch(){
    const a = M.ach; if (!a) return;
    // v61: a aba virou MEDALHAS (desenho, cor por dificuldade, data e estatísticas) em js/pedidos.js
    if (typeof Medals !== 'undefined') { body().innerHTML = Medals.html(a, coin, bar); if (a.coins != null) Market.setCoins(a.coins); return; }
    const n = a.list.filter(x => x.unlocked).length;
    body().innerHTML = `<div class="ac-head"><div><small>SEU TÍTULO</small><b>${a.title ? esc(a.title) : 'Nenhum'}</b></div><span>${n} de ${a.list.length} conquistas</span>
        ${a.title ? '<button class="btn" data-title="">Tirar título</button>' : ''}</div>
      <p class="ms-foot">Cada conquista paga PokéMoedas uma vez e libera um título. O título escolhido aparece no seu perfil e nos rankings.</p>
      <div class="ac-grid">${a.list.map(x => `<div class="ac-card${x.unlocked ? ' on' : ''}${a.title === x.title ? ' cur' : ''}"><span class="ac-medal" aria-hidden="true">${x.unlocked ? '★' : '☆'}</span>
        <div><b>${esc(x.title)}</b><small>${esc(x.label)}</small>${x.unlocked ? '' : bar(x.have, x.goal) + `<small class="num">${x.have} / ${x.goal}</small>`}</div>
        <div class="ac-act">${coin(x.reward)}${x.unlocked ? (a.title === x.title ? '<span class="ms-ok">EM USO</span>' : `<button class="btn" data-title="${x.code}">Usar título</button>`) : ''}</div></div>`).join('')}</div>`;
    if (a.coins != null) Market.setCoins(a.coins);
  }
  async function setTitle(code){
    if (M.busy) return; M.busy = true;
    try { const t = await Rank.rpc('pokehub_set_title', { ...ids(), p_code: code || null }); M.ach.title = (Array.isArray(t) ? t[0] : t) || null; Rank.setTitle(M.ach.title); Music.blip(1320, .06); drawAch(); msg(M.ach.title ? `Agora você é "${M.ach.title}"!` : 'Título removido.'); }
    catch (e) { Music.fx('nope'); msg(errTxt(e, '0023')); }
    finally { M.busy = false; }
  }

  // ----- aviso no menu: bolinha no ícone quando tem algo para resgatar; conquistas novas viram toast
  async function check(force){
    if (!online() || (!force && Date.now() - M.lastCheck < 60000)) return;
    M.lastCheck = Date.now();
    let n = 0;
    try { const d = await loadMissions(); n += d.missions.filter(m => !m.claimed && m.progress >= m.goal).length;
      for (const per of ['d', 'w']) if (!d['bonus_' + per].claimed && d.missions.filter(m => m.per === per && m.claimed).length >= 3) n++; } catch (e) {}
    try { const g = await loadGoals(); n += g.goals.filter(x => !x.claimed && x.have >= x.goal).length; } catch (e) {}
    try { const a = await loadAch(); if (a.title !== undefined) Rank.setTitle(a.title || null); } catch (e) {}
    M.ready = n; badge();
  }
  function badge(){
    let n = M.ready || 0;
    if (M.data) { n = M.data.missions.filter(m => !m.claimed && m.progress >= m.goal).length; for (const per of ['d', 'w']) if (!M.data['bonus_' + per].claimed && M.data.missions.filter(m => m.per === per && m.claimed).length >= 3) n++; }
    if (M.goals) n += M.goals.goals.filter(x => !x.claimed && x.have >= x.goal).length;
    M.ready = n;
    document.querySelectorAll('.mstag').forEach(t => { t.hidden = !n; t.textContent = n > 9 ? '9+' : n; });
  }

  // ----- eventos
  $('#mstabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b && b.dataset.t !== M.tab) { Music.blip(880, .04); show(b.dataset.t); } });
  $('#missionview').addEventListener('click', e => {
    const c = e.target.closest('[data-claim]'); if (c) { claim(c.dataset.claim); return; }
    const s = e.target.closest('[data-swap]'); if (s) { swap(s.dataset.swap, s); return; }
    const g = e.target.closest('[data-gclaim]'); if (g) { gclaim(g.dataset.gclaim); return; }
    const f = e.target.closest('[data-gf]'); if (f) { M.gfilter = f.dataset.gf; Music.blip(880, .04); drawGoals(); return; }
    const t = e.target.closest('[data-title]'); if (t) { setTitle(t.dataset.title); return; }
    const go = e.target.closest('[data-go]'); if (go) { location.hash = go.dataset.go; }
  });
  // aba pedida pelo endereço (#missoes, #pedidos, #medalhas, #metas): vale para a próxima entrada na tela
  function setTab(t){ if (t) { M.tab = t; tabs(); } }
  function enter(){
    show(M.tab);
    clearInterval(M.clock);
    M.clock = setInterval(() => { const now = Date.now() + (M.skew || 0); document.querySelectorAll('#msbody [data-ends]').forEach(el => { const left = Date.parse(el.dataset.ends) - now; el.textContent = `renova em ${fmtLeft(left)}`; if (left <= 0 && !M.busy) show('missoes'); }); }, 1000);
  }
  function leave(){ clearInterval(M.clock); }
  Rank.onProfile(() => { M.data = M.goals = M.ach = null; M.lastCheck = 0; M.ready = 0; badge(); setTimeout(() => check(true), 500); });
  if (Rank.me) setTimeout(() => check(true), 2500);
  return { enter, leave, check, show, setTab, get event(){ return M.ev; }, loadEvent };
})();
