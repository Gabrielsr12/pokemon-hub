// ---------- Liga Pokémon (Elite 4 + Campeã, depois das 8 insígnias) e Hall da Fama
const LEAGUE = [
  { t: 'ice',      title: 'Elite',  name: 'Neve',    col: '#7fd3e8', spr: 'lorelei-lgpe', n: 3, lv: 50 },
  { t: 'fighting', title: 'Elite',  name: 'Tora',    col: '#c8553d', spr: 'bruno',   n: 3, lv: 51 },
  { t: 'ghost',    title: 'Elite',  name: 'Morgana', col: '#7a5cc4', spr: 'agatha-gen3', n: 3, lv: 52 },
  { t: 'dragon',   title: 'Elite',  name: 'Draco',   col: '#5b3fd1', spr: 'lance',   n: 3, lv: 53 },
  { t: null,       title: 'Campeã', name: 'Aurora',  col: '#ffd34d', spr: 'cynthia', n: 4, lv: 55 }];
const League = (() => {
  const YOU_LV = 60, MIN_TOT = 450;
  const Q = { titles: 0, hall: [], loaded: false, startAt: 0 };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const lkey = () => 'pokehub-league:' + (Rank.me && Rank.me.id || 'local');
  const lload = () => { try { return JSON.parse(store.get(lkey()) || '{}') || {}; } catch (e) { return {}; } };
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  const tot = r => r[4].reduce((a, b) => a + b, 0);
  const who = n => `${LEAGUE[n - 1].title} ${LEAGUE[n - 1].name}`;
  const typeName = L => L.t ? TYPE_PT[L.t] : 'vários tipos';

  async function load(){
    Q.titles = 0; Q.hall = [];
    if (!Rank.me) return;
    if (online()) {
      try { const rows = await Rank.api(`pokehub_hall?select=id,team,title,won_at&profile_id=eq.${Rank.me.id}&order=won_at.desc&limit=200`) || []; Q.hall = rows; Q.titles = rows.length; }
      catch (e) { console.warn('liga', e.message); }
    } else { const d = lload(); Q.hall = d.hall || []; Q.titles = Q.hall.length; }
    Q.loaded = true;
    try { Rank.drawChip(); } catch (e) {}
    try { Gym.paint(); } catch (e) {}
  }
  // troféu no perfil
  const mini = () => Q.titles ? `<span class="ptrophy" title="${Q.titles} título(s) na Liga Pokémon" aria-label="Campeão da Liga ${Q.titles} vez(es)">${CUP_ICO}<b>x${Q.titles}</b></span>` : '';

  // suas 5 cartas: Pokémon fortes (soma de status 450+), 1 com vantagem contra cada membro da Elite 4
  function hand(){
    const base = S.index.filter(r => !r[6].includes('F') && S.front[r[0]] && tot(r) >= MIN_TOT), out = new Set();
    for (const L of LEAGUE) if (L.t) {
      const strong = MAIN_TYPES.filter(t => (S.dict.chart[t]?.[L.t] ?? 1) > 1);
      const adv = base.filter(r => r[3].some(t => strong.includes(t)) && !r[3].includes(L.t) && !out.has(r[0]));
      out.add(adv[Math.floor(Math.random() * adv.length)][0]);
    }
    while (out.size < 5) out.add(base[Math.floor(Math.random() * base.length)][0]);
    return [...out].sort(() => Math.random() - .5);
  }
  // time de cada membro: Elite = metade mais forte do tipo (sem lendários); Campeã = Pokémon fortes de tipos variados
  function team(n, exclude){
    const L = LEAGUE[n - 1], ok = r => !r[6].includes('F') && !r[6].includes('L') && !r[6].includes('M') && S.front[r[0]] && !exclude.has(r[0]);
    let pool;
    if (L.t) { pool = S.index.filter(r => ok(r) && r[3].includes(L.t)).sort((a, b) => tot(a) - tot(b)); pool = pool.slice(Math.floor(pool.length / 2)); }
    else pool = S.index.filter(r => ok(r) && tot(r) >= 500 && tot(r) <= 600);
    const out = new Set(), used = new Set();
    for (let k = 0; out.size < L.n && k < 500; k++) {
      const r = pool[Math.floor(Math.random() * pool.length)];
      if (!L.t && used.has(r[3][0]) && k < 400) continue;   // Campeã: um tipo principal diferente por Pokémon
      out.add(r[0]); used.add(r[3][0]);
    }
    return [...out];
  }

  async function start(){
    if (Gym.count < 8) { Music.fx('nope'); return; }
    await whenIdle();
    const h = hand();
    if (online()) {
      try { await Rank.rpc('pokehub_league_start', { ...ids(), p_team: h }); }
      catch (e) { Music.fx('nope'); const el = $('#lgmsg'); if (el) el.textContent = /bloqueada/.test(e.message || '') ? 'O servidor ainda não registrou as suas 8 insígnias.' : 'Sem conexão com o servidor. Tente de novo.'; return; }
    } else { const d = lload(); d.run = { stage: 1, at: Date.now() }; lsave(d); }
    B.gym = null; B.duel = null; B.tower = null; B.vil = null; B.league = { stage: 1, hand: h, you: null };
    Gym.mode = 'gym'; Gym.tabs(); Gym.showBt(); beep(660, .08); setTimeout(() => beep(990, .08), 90); setTimeout(() => beep(1320, .12), 180);
    newMatch();
  }
  function stageStart(){ Q.startAt = Date.now(); if (!online()) { const d = lload(); if (d.run) { d.run.at = Date.now(); lsave(d); } } }
  async function lost(){
    if (online()) Rank.rpc('pokehub_league_lose', ids()).catch(e => console.warn('liga', e.message));
    else { const d = lload(); delete d.run; lsave(d); }
  }
  // vitória numa luta: o servidor confere a ordem e o tempo; no Campeão grava o Hall da Fama
  async function won(n){
    const left = 21000 - (Date.now() - (Q.startAt || 0)); if (left > 0) await new Promise(z => setTimeout(z, left));
    let r;
    if (online()) {
      try { r = one(await Rank.rpc('pokehub_league_win', { ...ids(), p_stage: n })); } catch (e) { console.warn('liga', e.message); return { err: true }; }
    } else {
      const d = lload(), run = d.run; let why = null;
      if (!run || run.stage !== n) why = 'sem_partida'; else if (Date.now() - run.at < 20000) why = 'rapido';
      r = { stage: n, champion: false, gained: 0, coins: null, reason: why };
      if (why) delete d.run;
      else if (n < 5) run.stage = n + 1;
      else {
        delete d.run; d.hall = d.hall || [];
        const today = new Date().toDateString(), paidToday = d.hall.some(h => h.coins > 0 && new Date(h.won_at).toDateString() === today);
        r.gained = !d.hall.length ? 1000 : paidToday ? 0 : 300; r.champion = true;
        d.hall.unshift({ id: Date.now(), team: B.league.hand, title: d.hall.length + 1, coins: r.gained, won_at: new Date().toISOString() });
      }
      lsave(d);
    }
    if (r.champion) { Market.credit(r.gained, r.coins); await load(); }
    return r;
  }

  // fim de cada luta (chamado pela Batalha)
  function end(won_, box){
    const n = B.league.stage, left = alive(B.you).length;
    const title = won_ ? (n < 5 ? `Você venceu ${who(n)}!` : 'VOCÊ É O CAMPEÃO DA LIGA!') : `${who(n)} venceu`;
    const sub = won_ ? (n < 5 ? `${left} dos seus Pokémon ainda de pé. Eles <b>não</b> são curados: a próxima luta começa com a vida de agora. Use a BOLSA durante a luta.` : 'Você venceu a Elite 4 e a Campeã sem curar entre as lutas.')
                     : `Todos os seus Pokémon desmaiaram na luta ${n} de 5. A tentativa acabou: na próxima você recebe 5 cartas novas.`;
    box.innerHTML = `<div class="final"><h2 style="color:${won_ ? 'var(--good)' : 'var(--bad)'}">${esc(title)}</h2><span>${sub}</span>
      ${won_ ? '<div id="lgres" class="gymrew">Registrando a vitória...</div>' : ''}${steps()}<span class="eggline" id="begg"></span><div class="fbtns" id="lgbtns"></div></div>`;
    const btns = $('#lgbtns');
    const mapBtn = (primary) => `<button class="btn${primary ? ' primary' : ''}" data-lg="map">Voltar ao mapa</button>`;
    if (!won_) { lost(); btns.innerHTML = `<button class="btn primary" data-lg="again">Tentar a Liga de novo</button>${mapBtn()}`; }
    else register();
    // v104: sem internet a tentativa continua aberta no servidor, então dá para registrar a mesma vitória de novo (como na Torre)
    function register(){ const el0 = $('#lgres'), L0 = B.league, had = Q.titles; el0.textContent = 'Registrando a vitória...'; btns.innerHTML = ''; won(n).then(async r => {
      const el = $('#lgres'); if (el !== el0 || B.league !== L0) return;
      if (!r || r.err) { L0.unsure = true; el.innerHTML = '<span>Sem conexão com o servidor: a vitória ainda não foi registrada. <b>A sua tentativa continua aberta.</b> Se você sair agora, ela acaba.</span>'; btns.innerHTML = `<button class="btn primary" data-lg="retry">Tentar registrar de novo</button>${mapBtn()}`; return; }
      // a resposta anterior se perdeu, mas a vitória já tinha valido
      if (L0.unsure && r.reason === 'sem_partida' && (n < 5 ? r.stage === n + 1 : r.titles > had)) { if (r.coins != null) Market.setCoins(r.coins); if (n === 5) { await load(); if ($('#lgres') !== el0) return; } r = { ...r, reason: null, champion: n === 5, gained: 0, late: true }; }
      L0.unsure = false;
      if (r.reason) {
        el.innerHTML = { rapido: 'Vitória rápida demais: o servidor anulou esta tentativa.', sem_partida: 'Esta tentativa não está mais aberta no servidor (outra começou ou passou de 3 horas).' }[r.reason] || 'A vitória não valeu.';
        B.league.dead = true; btns.innerHTML = `<button class="btn primary" data-lg="again">Tentar a Liga de novo</button>${mapBtn()}`; return;
      }
      if (n < 5) {
        const N = LEAGUE[n];
        el.innerHTML = `<span>Próxima luta: <b>${esc(pixTxt(`${N.title} ${N.name}`))}</b> · ${typeName(N) === 'vários tipos' ? 'vários tipos' : typeTag(N.t)} · ${N.n} Pokémon nível ${N.lv}</span>`;
        btns.innerHTML = `<button class="btn primary" data-lg="next">Enfrentar ${esc(N.title)} ${esc(N.name)} (${n + 1}/5)</button><button class="btn" data-lg="quit">Desistir</button>`;
        return;
      }
      Music.fx('catch');
      el.innerHTML = `<span class="gymrew-badge">${CUP_ICO}</span><b>HALL DA FAMA!</b><span>Seu time entrou para o Hall da Fama${Q.titles > 1 ? ` (título número ${Q.titles})` : ''}.${r.late ? ' O título já estava registrado e o seu saldo foi atualizado.' : r.gained ? ` +${r.gained} PokéMoedas!` : ' (Só 1 título por dia paga PokéMoedas.)'}</span>
        <span class="lg-team">${B.league.hand.map(id => `<img src="${S.front[id]}" alt="${esc((S.byId.get(id) || [0, ''])[1])}">`).join('')}</span>`;
      btns.innerHTML = `<button class="btn primary" data-lg="hall">Ver o Hall da Fama</button>${mapBtn()}`;
      B.league.dead = true;
    }); }
    btns.onclick = e => {
      const b = e.target.closest('[data-lg]'); if (!b || B.busy) return;
      const a = b.dataset.lg;
      if (a === 'next') { B.league.stage++; newMatch(); }
      else if (a === 'retry') register();
      else if (a === 'again') { B.league = null; start(); }
      else if (a === 'quit') { lost(); B.league = null; Gym.showMap(); }
      else if (a === 'hall') Rank.openPanel('hall');
      else { if (B.league && !B.league.dead && won_) lost(); B.league = null; Gym.showMap(); }
    };
    Egg.step('battle').then(r => { const el = $('#begg'); if (el && r) el.innerHTML = Egg.line(r, 'Luta terminada'); });
    say(title);
  }
  // as 5 lutas, com a atual destacada
  const steps = () => `<span class="lg-steps">${LEAGUE.map((L, i) => `<i class="${i + 1 < B.league.stage || (i + 1 === B.league.stage && B.phase === 'over' && alive(B.cpu).length === 0) ? 'done' : i + 1 === B.league.stage ? 'cur' : ''}" style="--c:${L.col}">${SPR.trainerImg(L.spr, { alt: who(i + 1) })}</i>`).join('')}</span>`;

  // painel da Liga no mapa dos ginásios
  function info(box){
    const open = Gym.count >= 8;
    box.innerHTML = `<div class="gi-badge" style="--c:#ffd34d">${CUP_ICO}</div>
      <div class="gi-txt"><b>LIGA POKÉMON</b>
        <span>${open ? 'Elite 4 e Campeã, uma luta depois da outra. Você recebe 5 cartas fortes de nível 60 (uma com vantagem contra cada membro da Elite) e <strong>não</strong> cura entre as lutas: só itens da BOLSA.' : `Bloqueada: vença os 8 ginásios para entrar (você tem ${Gym.count}).`}</span>
        <span class="lg-list">${LEAGUE.map((L, i) => `<span class="lg-foe${open ? '' : ' lock'}" style="--c:${L.col}">${SPR.trainerImg(L.spr, { alt: who(i + 1) })}<small>${i + 1}. ${esc(L.title)} ${esc(L.name)}</small><small>${L.t ? typeTag(L.t) : 'vários'}<span class="lg-sep"> · </span><span class="lg-nv">${L.n}×Nv.${L.lv}</span></small></span>`).join('')}</span>
        <span>${Q.titles ? `Você já entrou no Hall da Fama <strong>${Q.titles}</strong> ${Q.titles > 1 ? 'vezes' : 'vez'}.` : 'Prêmio: Hall da Fama + 1.000 PokéMoedas no primeiro título (300 nos seguintes, 1 por dia).'}</span>
        <span><button class="btn" id="lghall" type="button">Ver o Hall da Fama</button></span>
        <span class="lg-msg" id="lgmsg" role="alert"></span></div>
      <button class="btn${open ? ' primary' : ''}" id="lggo" ${open ? '' : 'disabled'}>${open ? 'Entrar na Liga' : 'Bloqueada'}</button>`;
    const b = $('#lggo'); if (b && open) b.addEventListener('click', start);
    $('#lghall').addEventListener('click', () => Rank.openPanel('hall'));
  }

  // Hall da Fama (aberto no painel do perfil e no fim da Liga)
  async function hallHtml(){
    let rows = [];
    if (online()) {
      try { rows = await Rank.api('pokehub_hall_board?select=id,profile_id,nickname,avatar,team,title,won_at&order=won_at.desc&limit=30') || []; }
      catch (e) { return '<div class="rnote">Não foi possível carregar o Hall da Fama agora.</div>'; }
    } else rows = (lload().hall || []).map(h => ({ ...h, nickname: Rank.me ? Rank.me.nickname : 'Você', avatar: Rank.me ? Rank.me.avatar : 25, profile_id: Rank.me && Rank.me.id }));
    if (!rows.length) return '<h3 class="hall-h">HALL DA FAMA</h3><div class="rnote">Ninguém venceu a Liga ainda. O primeiro time campeão aparece aqui!</div>';
    return `<h3 class="hall-h">HALL DA FAMA</h3><ol class="hall">${rows.map(r => `<li class="${Rank.me && r.profile_id === Rank.me.id ? 'me' : ''}">
      <span class="hall-who">${avatarImg(r.avatar) || ''}<span><b>${esc(r.nickname)}</b><small>${r.title}º título · ${new Date(r.won_at).toLocaleDateString('pt-BR')}</small></span></span>
      <span class="hall-team">${(r.team || []).map(id => S.front[id] ? `<img src="${S.front[id]}" alt="${esc((S.byId.get(id) || [0, ''])[1])}" title="${esc((S.byId.get(id) || [0, ''])[1])}">` : '').join('')}</span></li>`).join('')}</ol>`;
  }

  Rank.onProfile(() => { load(); });
  if (Rank.me) setTimeout(load, 900);
  return { YOU_LV, who, hand, team, start, stageStart, lost, end, info, mini, hallHtml, load, get titles(){ return Q.titles; }, get loaded(){ return Q.loaded; } };
})();

