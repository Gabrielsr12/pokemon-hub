// ---------- v41 (2026-12-19): Reide da semana (#reide). Um Pokémon lendário por semana, com a vida compartilhada por todos os
// treinadores (ideia dos reides de Pokémon GO e das batalhas Max/Tera, com regras próprias). Regras no banco: migração 0036
// (3 ataques por dia, 20 s no mínimo, até 3.000 de dano por ataque, prêmio da semana quando o chefe cai).
// Sem servidor, o reide funciona com um chefe só seu, guardado no navegador.
const Raid = (() => {
  const TURNS = 8, MAX_HIT = 3000, MIN_MS = 21000, TEAM = 3;
  const R = { phase: 'lobby', st: null, team: [], q: '', f: null, busy: false, active: false };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const row = sid => S.byId.get(sid) || [sid, '#' + sid, 0, ['normal'], [50, 50, 50, 50, 50, 50]];
  const types = sid => row(sid)[3] || ['normal'];
  const fmt = n => Math.round(n).toLocaleString('pt-BR');
  const sleep = ms => new Promise(r => setTimeout(r, reduced ? ms / 3 : ms));
  const body = () => $('#rdbody');
  const say = t => { const m = $('#rdmsg'); if (m) m.innerHTML = t; };
  const effv = (t, d) => { try { return eff(t, d); } catch (e) { return 1; } };
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };

  // ----- semana e chefe (o servidor manda; sem servidor, segue a mesma lista)
  const LIST = [144, 145, 146, 150, 243, 244, 245, 249, 250, 377, 378, 379, 380, 381, 382, 383, 384, 480, 481, 482, 483, 484, 485, 486, 487, 488, 491,
    638, 639, 640, 641, 642, 643, 644, 645, 646, 716, 717, 718, 785, 786, 787, 788, 791, 792, 800, 888, 889, 890, 894, 895, 1001, 1002, 1003, 1004, 1007, 1008];
  function weekStart(){ const d = new Date(today() + 'T12:00:00Z'); const k = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - k); return d.toISOString().slice(0, 10); }
  const lkey = () => 'pokehub-reide:' + (Rank.me && Rank.me.id || 'local');
  function lload(){
    let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} d = d && typeof d === 'object' ? d : {};
    const wk = weekStart();
    if (d.week !== wk) { const n = Math.round((new Date(wk) - new Date('2026-12-14')) / 6048e5); Object.assign(d, { week: wk, species: LIST[((n % LIST.length) + LIST.length) % LIST.length], max: 15000, hp: 15000, dmg: 0, claimed: false }); }
    if (d.day !== today()) Object.assign(d, { day: today(), att: 0 });
    return d;
  }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  function lstate(d){
    const ends = new Date(new Date(d.week + 'T03:00:00Z').getTime() + 6048e5).toISOString();
    return { local: true, week: d.week, ends_at: ends, boss: { species: d.species, max_hp: d.max, hp: d.hp, defeated: d.hp <= 0, final_by: d.hp <= 0 ? (Rank.me ? Rank.me.nickname : 'Você') : null },
      me: { damage: d.dmg, attacks_today: d.att }, day_limit: 3, max_hit: MAX_HIT, players: d.dmg > 0 ? 1 : 0,
      top: d.dmg > 0 ? [{ nickname: Rank.me ? Rank.me.nickname : 'Você', avatar: Rank.me ? Rank.me.avatar : 1, damage: d.dmg }] : [],
      claims: d.hp <= 0 && !d.claimed && d.dmg > 0 ? [{ week: d.week, species: d.species, damage: d.dmg }] : [] };
  }
  async function load(){
    if (online()) { try { R.st = one(await Rank.rpc('pokehub_raid_state', ids())); } catch (e) { console.warn('reide', e.message); R.st = null; } }
    if (!R.st) R.st = lstate(lload());
    hud();
  }
  function hud(){
    const s = R.st; if (!s) return;
    $('#rdday').textContent = `HOJE ${s.me.attacks_today}/${s.day_limit}`;
    const ms = new Date(s.ends_at) - Date.now(), d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5);
    // no celular vai o texto curto: o longo empurrava o botão "i" para baixo do botão de som
    $('#rdweek').innerHTML = ms > 0 ? `<span class="rd-wl">Novo chefe em ${d > 0 ? `${d} dia${d > 1 ? 's' : ''} e ` : ''}${h} h</span><span class="rd-ws">Novo chefe: ${d > 0 ? `${d} d ` : ''}${h} h</span>` : 'Novo chefe chegando';
  }

  // ----- força de um Pokémon contra o chefe
  function power(c, boss){
    const r = row(c.species), st = r[4] || [], bt = types(boss), my = types(c.species);
    const m = Math.max(...my.map(t => effv(t, bt)));
    const best = my.reduce((a, t) => effv(t, bt) > effv(a, bt) ? t : a, my[0]);
    const base = Math.max(st[1] || 50, st[3] || 50) * 1.5 + (c.level || 5) * 3 + 60;
    const def = Math.max(...bt.map(t => effv(t, my)));
    return { m, best, base: base * (c.shiny ? 1.1 : 1), def, score: base * m * 1.2 / Math.max(.5, def) };
  }
  const tagM = m => m >= 2 ? `<i class="rd-x up">×${m >= 4 ? 4 : 2}</i>` : m === 0 ? '<i class="rd-x zero">×0</i>' : m < 1 ? '<i class="rd-x down">×½</i>' : '';
  const bar = (v, max, cls = '') => `<div class="rd-bar ${cls}"><i style="width:${Math.max(0, Math.min(100, v / max * 100)).toFixed(1)}%"></i></div>`;

  // ----- saguão: chefe, ranking da semana e montagem da equipe
  function lobby(){
    R.phase = 'lobby';
    const s = R.st, b = s.boss, sp = b.species, all = (Safari.catches || []).slice(), q = R.q.trim().toLowerCase();
    const list = all.map(c => ({ c, p: power(c, sp) })).filter(x => !q || Safari.label(x.c).toLowerCase().includes(q)).sort((a, z) => z.p.score - a.p.score).slice(0, 60);
    R.team = R.team.filter(id => all.find(c => c.id === id));
    if (!R.team.length && !R.auto) { R.team = list.slice(0, TEAM).map(x => x.c.id); R.auto = true; }
    const left = s.day_limit - s.me.attacks_today, claim = (s.claims || [])[0];
    const name = Safari.nameOf(sp);
    body().innerHTML = `<div class="rd-lobby">
      <section class="rd-boss${b.defeated ? ' down' : ''}" style="--bc:${tcol(types(sp)[0])}">
        <div class="rd-bimg"><img src="${S.front[sp] || ''}" alt="${esc(name)}"></div>
        <div class="rd-binfo"><small>CHEFE DA SEMANA</small><h3>${esc(name)}</h3><div class="types">${types(sp).map(typeTag).join('')}</div>
          ${bar(b.hp, b.max_hp, 'big')}<div class="rd-hp"><b class="num">${fmt(b.hp)}</b> / ${fmt(b.max_hp)} de vida · ${s.players} ${s.players === 1 ? 'treinador atacou' : 'treinadores atacaram'}</div>
          ${b.defeated ? `<p class="rd-down">DERROTADO!${b.final_by ? ` Golpe final de <b>${esc(b.final_by)}</b>.` : ''} Um chefe novo chega na segunda.</p>` : ''}</div>
      </section>
      ${claim ? `<button type="button" class="rd-claim" data-claim="${claim.week}"><b>PEGAR O PRÊMIO DA SEMANA</b><small>Você causou ${fmt(claim.damage)} de dano em ${esc(Safari.nameOf(claim.species))}: 250 PokéMoedas e 2 Ultra Balls${claim.damage >= 5000 ? ' + 1 Diamante' : ''}</small></button>` : ''}
      <div class="rd-cols">
        <section class="rd-sec rd-topl"><h3>QUEM MAIS AJUDOU</h3>
          ${(s.top || []).length ? `<ol>${s.top.map((t, i) => `<li${Rank.me && t.nickname === Rank.me.nickname ? ' class="me"' : ''}><b>${i + 1}º</b>${avatarImg(t.avatar, 'rd-av')}<span>${esc(t.nickname)}</span><i class="num">${fmt(t.damage)}</i></li>`).join('')}</ol>` : '<p class="rd-empty">Ninguém atacou ainda. Seja o primeiro!</p>'}
          <p class="rd-mine">Seu dano na semana: <b class="num">${fmt(s.me.damage)}</b>${s.me.damage < 5000 ? ` · com 5.000 o prêmio tem +1 Diamante` : ' · Diamante garantido!'}</p></section>
        <section class="rd-sec rd-pick"><h3>SUA EQUIPE (${R.team.length}/${TEAM})</h3>
          <div class="rd-team">${[0, 1, 2].map(i => { const c = all.find(x => x.id === R.team[i]); if (!c) return '<span class="rd-slot empty">vazio</span>'; const p = power(c, sp); return `<button type="button" class="rd-slot" data-out="${c.id}" title="Tirar da equipe"><img src="${S.front[c.species] || ''}" alt="">${tagM(p.m)}<span>${esc(Safari.label(c))}</span></button>`; }).join('')}</div>
          ${all.length ? `<input type="search" class="rd-q" id="rdq" placeholder="Filtrar o PC" value="${esc(R.q)}" aria-label="Filtrar Pokémon do PC">
          <div class="rd-pc">${list.map(({ c, p }) => `<button type="button" class="rd-mon${R.team.includes(c.id) ? ' on' : ''}" data-mon="${c.id}"><img src="${S.front[c.species] || ''}" alt="">${tagM(p.m)}<span>${esc(Safari.label(c))}</span></button>`).join('')}</div>
          <p class="rd-tip">Os melhores contra ${esc(name)} aparecem primeiro. ×2 = tipo forte contra o chefe.</p>` : '<div class="rnote">Seu PC está vazio. Capture um Pokémon primeiro!</div>'}
        </section>
      </div>
      <div class="rd-go"><button type="button" class="btn primary" id="rdstart" ${R.team.length && left > 0 && !b.defeated ? '' : 'disabled'}>${b.defeated ? 'O chefe já caiu' : left > 0 ? `ATACAR ${esc(name.toUpperCase())}` : 'Os ataques de hoje acabaram'}</button>
        <small>${b.defeated ? 'Volte na segunda para o próximo lendário.' : left > 0 ? `${falt(left)} ${left} ataque${left === 1 ? '' : 's'} hoje · até ${fmt(MAX_HIT)} de dano por ataque.` : 'Volte amanhã: são 3 por dia.'}</small></div>
    </div>`;
    say(s.local ? 'Sem conexão: este chefe é só seu, guardado no navegador.' : '');
  }

  // ----- a batalha
  async function start(){
    if (R.busy || !R.team.length) return;
    R.busy = true; $('#rdstart').disabled = true;
    try {
      if (!R.st.local) {
        try { R.st = one(await Rank.rpc('pokehub_raid_start', ids())); hud(); }
        catch (e) { Music.fx('nope'); say(/limite/.test(e.message) ? 'Os ataques de hoje acabaram. Volte amanhã!' : /derrotado/.test(e.message) ? 'Outro treinador acabou de derrubar o chefe!' : 'Sem conexão com o servidor. Tente de novo.'); await load(); lobby(); return; }
      }
      const sp = R.st.boss.species, all = Safari.catches || [];
      const team = R.team.map(id => all.find(c => c.id === id)).filter(Boolean).map(c => ({ c, p: power(c, sp), hp: 100, sid: c.species, name: Safari.label(c), ty: types(c.species) }));
      R.f = { sp, bt: types(sp), name: Safari.nameOf(sp), hp0: R.st.boss.hp, max: R.st.boss.max_hp, team, dmg: 0, turn: 0, max_g: 0, charge: 0, t0: Date.now() };
      R.phase = 'fight'; Music.fx('pop');
      arena(); say(`<b>${esc(R.f.name)}</b> apareceu! Toque num Pokémon da sua equipe para atacar.`);
    } finally { R.busy = false; }
  }
  function arena(){
    const f = R.f;
    body().innerHTML = `<div class="rd-fight" style="--bc:${tcol(f.bt[0])}">
      <div class="rd-fhead"><span class="rd-turn" id="rdturn">Golpe 1 de ${TURNS}</span><span class="rd-dmg">Dano: <b class="num" id="rddmg">0</b> / ${fmt(MAX_HIT)}</span></div>
      <div class="rd-foe"><div class="rd-fname"><b>${esc(f.name)}</b> <small>CHEFE · nv 75</small><div class="types">${f.bt.map(typeTag).join('')}</div></div>
        ${bar(f.hp0, f.max, 'big')}<div class="rd-hp"><span id="rdfhp" class="num">${fmt(f.hp0)}</span> / ${fmt(f.max)}</div>
        <div class="rd-fimg" id="rdfoe"><img src="${S.front[f.sp] || ''}" alt=""><span class="rd-fly" id="rdfly"></span><span class="rd-chg" id="rdchg" hidden>CARREGANDO!</span></div></div>
      <div class="rd-maxw"><span id="rdmaxt">MAX</span><div class="rd-maxb" id="rdmax">${'<i></i>'.repeat(3)}</div></div>
      <div class="rd-mine3" id="rdteam"></div></div>`;
    paint();
  }
  function paint(){
    const f = R.f; if (!f || !$('#rdteam')) return;
    $('#rddmg').textContent = fmt(f.dmg);
    $('#rdfhp').textContent = fmt(Math.max(0, f.hp0 - f.dmg));
    const fb = $('.rd-foe .rd-bar i'); if (fb) fb.style.width = (Math.max(0, f.hp0 - f.dmg) / f.max * 100).toFixed(1) + '%';
    [...$('#rdmax').children].forEach((el, i) => el.classList.toggle('on', i < f.max_g));
    $('#rdmax').classList.toggle('full', f.max_g >= 3);
    $('#rdmaxt').textContent = f.max_g >= 3 ? 'MAX PRONTO: o próximo golpe vale o dobro!' : 'MAX';
    $('#rdchg').hidden = !f.charge;
    $('#rdturn').textContent = f.turn >= TURNS ? 'Fim do ataque' : `Golpe ${f.turn + 1} de ${TURNS}`;
    $('#rdteam').innerHTML = f.team.map((m, i) => `<button type="button" class="rd-atk${m.hp <= 0 ? ' ko' : ''}" data-hit="${i}" ${m.hp <= 0 || R.phase !== 'fight' ? 'disabled' : ''} style="--tc:${tcol(m.p.best)}">
      <img src="${S.front[m.sid] || ''}" alt=""><span class="rd-an"><b>${esc(m.name)}</b><small>${m.hp <= 0 ? 'Desmaiou' : `Golpe de ${esc(TYPE_PT[m.p.best] || m.p.best)}`}</small></span>${tagM(m.p.m)}
      ${bar(m.hp, 100, m.hp < 30 ? 'low' : '')}<span class="rd-fly2" id="rdh${i}"></span></button>`).join('');
  }
  async function fly(el, txt, cls){ if (!el) return; el.textContent = txt; el.className = el.className.split(' ')[0] + ' go ' + (cls || ''); await sleep(900); el.className = el.className.split(' ')[0]; }
  async function hit(i){
    const f = R.f; if (!f || R.phase !== 'fight' || R.busy) return;
    const m = f.team[i]; if (!m || m.hp <= 0) return;
    R.busy = true; paint();
    try {
      const mx = f.max_g >= 3;
      let d = m.p.base * m.p.m * 1.2 * rnd(.85, 1) * (mx ? 2 : 1);
      d = Math.round(Math.min(d, MAX_HIT - f.dmg, f.hp0 - f.dmg));
      f.dmg += d; f.turn++; f.max_g = mx ? 0 : Math.min(3, f.max_g + 1);
      const se = m.p.m >= 2, broke = f.charge && se;
      if (broke) f.charge = 0;
      const foe = $('#rdfoe'); foe.classList.remove('hurt'); void foe.offsetWidth; foe.classList.add('hurt');
      Music.blip(se ? 1320 : 880, .06);
      say(`${esc(m.name)} usou um golpe de <b>${esc(TYPE_PT[m.p.best] || m.p.best)}</b>${mx ? ' <b>MAX</b>' : ''}: ${fmt(d)} de dano${se ? '. <b>É super eficaz!</b>' : m.p.m < 1 ? '. Não é muito eficaz...' : '.'}${broke ? ' <b>A carga do chefe quebrou!</b>' : ''}`);
      paint(); await fly($('#rdfly'), `-${fmt(d)}`, se ? 'se' : '');
      if (f.dmg >= MAX_HIT || f.dmg >= f.hp0) return finish();
      // o chefe revida no Pokémon que atacou
      await sleep(350);
      const bm = Math.max(...f.bt.map(t => effv(t, m.ty)));
      let bd = Math.round(rnd(16, 28) * Math.max(.35, bm) * (f.charge ? 2.2 : 1));
      const big = !!f.charge; f.charge = 0;
      m.hp = Math.max(0, m.hp - bd);
      Music.blip(big ? 180 : 260, .08);
      say(`${esc(f.name)} ${big ? '<b>soltou o golpe carregado</b>' : 'revidou'} em ${esc(m.name)}${bm >= 2 ? ' (super eficaz)' : bm < 1 ? ' (resistiu)' : ''}.${m.hp <= 0 ? ` ${esc(m.name)} desmaiou!` : ''}`);
      paint(); await fly($('#rdh' + i), `-${bd}`, 'hurt');
      if (f.turn % 3 === 2 && f.turn < TURNS - 1) { f.charge = 1; say(`${esc(f.name)} está <b>carregando um golpe forte</b>! Um golpe super eficaz quebra a carga.`); Music.blip(220, .1); }
      if (f.turn >= TURNS || f.team.every(x => x.hp <= 0)) return finish();
    } finally { R.busy = false; if (R.phase === 'fight') paint(); }
  }
  async function finish(){
    const f = R.f; R.phase = 'judge'; paint();
    const ko = f.team.every(x => x.hp <= 0);
    say(`${ko ? 'Sua equipe caiu! ' : ''}Contando o dano no placar da vila...`);
    const wait = MIN_MS - (Date.now() - f.t0); if (wait > 0) await new Promise(r => setTimeout(r, wait));
    if (R.f !== f) return;
    let r = null;
    // v104: com conta, só o servidor conta o dano e paga. Se a internet cair, tenta de novo e pergunta antes de desistir
    if (!R.st.local) { r = await Market.settle('pokehub_raid_hit', { p_damage: f.dmg }); if (R.f !== f) return; if (!r.lost) R.st = r; }
    if (!r) {
      const d = lload(), dealt = Math.min(f.dmg, d.hp), fin = dealt > 0 && dealt >= d.hp, g = Math.min(60, Math.floor(dealt / 50)) + (fin ? 100 : 0);
      d.hp -= dealt; d.dmg += dealt; d.att++; lsave(d); if (g) Market.credit(g, null);
      r = { dealt, gained: g, final: fin }; R.st = lstate(d);
    } else if (r.gained) Market.credit(r.gained, r.coins);
    hud(); result(r);
  }
  function result(r){
    R.phase = 'result'; const f = R.f;
    const why = r.note ? r.note : r.reason === 'rapido' ? 'Ataque rápido demais: não valeu.' : r.reason === 'sem_ataque' ? 'Este ataque não estava mais aberto no servidor.' : r.reason === 'derrotado' ? 'Outro treinador derrubou o chefe antes de você!' : '';
    $('#rdteam').innerHTML = `<div class="rd-res"><h3>${r.final ? `VOCÊ DERRUBOU ${esc(f.name.toUpperCase())}!` : r.note ? r.lost ? 'Ataque não registrado' : 'Fim do ataque' : why ? 'Ataque sem efeito' : `${fmt(r.dealt || 0)} de dano!`}</h3>
      ${why ? `<p>${why}</p>` : `<p>A vida do chefe agora é <b class="num">${fmt(R.st.boss.hp)}</b> de ${fmt(R.st.boss.max_hp)}. Seu dano na semana: <b class="num">${fmt(R.st.me.damage)}</b>.</p>
      <p class="rd-prize"><i class="coin" aria-hidden="true"></i> +${r.gained || 0} PokéMoedas${r.final ? ' (com +100 do golpe final)' : ''}</p>`}
      <div class="fbtns"><button type="button" class="btn primary" id="rdback">Voltar ao chefe</button></div></div>`;
    say(r.lost ? 'A internet caiu e este ataque não contou.' : r.final ? 'O chefe caiu! Todo mundo que ajudou já pode pegar o prêmio da semana.' : R.st.me.attacks_today < R.st.day_limit ? 'Quer atacar de novo? Tente uma equipe com tipos fortes contra o chefe.' : 'Acabaram os ataques de hoje. Volte amanhã!');
    Music.fx(r.final ? 'catch' : 'pop');
    if (r.final && typeof FX !== 'undefined' && FX.confetti) try { FX.confetti(); } catch (e) {}
    $('#rdback').addEventListener('click', () => { R.f = null; lobby(); });
  }
  async function claim(week){
    if (R.busy) return; R.busy = true;
    try {
      let r = null, dia = false;
      if (!R.st.local) {
        try { r = one(await Rank.rpc('pokehub_raid_claim', { ...ids(), p_week: week })); dia = !!r.diamond; R.st = r; Market.credit(250, r.coins); }
        catch (e) { Music.fx('nope'); say(/ja pegou/.test(e.message) ? 'Você já pegou esse prêmio.' : 'Não deu para pegar o prêmio agora. Tente de novo.'); return; }
        if (dia && typeof Gem !== 'undefined' && Gem.v != null) Gem.set(Gem.v + 1);
      } else {
        const d = lload(); d.claimed = true; lsave(d); Market.credit(250, null); dia = d.dmg >= 5000; R.st = lstate(d);
      }
      Music.fx('catch'); if (typeof FX !== 'undefined' && FX.confetti) try { FX.confetti(); } catch (e) {}
      Pop.open('rdprize', `<h2 class="rw-h">PRÊMIO DO REIDE</h2><p class="rw-sub">O chefe caiu graças a todos os treinadores. Obrigado pela ajuda!</p>
        <ul class="rd-plist"><li><i class="coin" aria-hidden="true"></i> 250 PokéMoedas</li><li>2 Ultra Balls</li>${dia ? '<li>1 Diamante (você causou 5.000 ou mais)</li>' : ''}</ul>`, 'Prêmio do reide');
      lobby();
    } finally { R.busy = false; }
  }

  // ----- eventos
  $('#rdbody').addEventListener('click', e => {
    const t = e.target;
    const mn = t.closest('[data-mon]'); if (mn) { const id = +mn.dataset.mon || mn.dataset.mon, k = R.team.findIndex(x => String(x) === String(id));
      if (k >= 0) R.team.splice(k, 1); else if (R.team.length < TEAM) R.team.push((Safari.catches || []).find(c => String(c.id) === mn.dataset.mon).id); else { R.team[TEAM - 1] = (Safari.catches || []).find(c => String(c.id) === mn.dataset.mon).id; }
      Music.blip(1100, .03); lobby(); return; }
    const out = t.closest('[data-out]'); if (out) { R.team = R.team.filter(x => String(x) !== out.dataset.out); Music.blip(700, .03); lobby(); return; }
    if (t.closest('#rdstart')) { start(); return; }
    const h = t.closest('[data-hit]'); if (h) { hit(+h.dataset.hit); return; }
    const c = t.closest('[data-claim]'); if (c) { claim(c.dataset.claim); return; }
  });
  $('#rdbody').addEventListener('input', e => { if (e.target.id === 'rdq') { R.q = e.target.value; clearTimeout(R.qt); R.qt = setTimeout(() => { lobby(); const q = $('#rdq'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 250); } });

  async function enter(){
    R.active = true;
    if (R.phase === 'fight' || R.phase === 'judge') return;
    body().innerHTML = '<div class="rnote">Procurando o chefe da semana...</div>';
    await Promise.all([Safari.loaded ? null : Safari.load(), load()]);
    if (R.active && R.phase !== 'result') lobby();
  }
  function leave(){
    if (!R.active) return; R.active = false;
    if (R.phase === 'fight') { R.f = null; R.phase = 'lobby'; say('O ataque foi cancelado.'); }
  }
  Rank.onProfile(() => { R.st = null; R.team = []; R.auto = false; R.phase = 'lobby'; });
  return { enter, leave, load, get phase(){ return R.phase; }, _r: R, hit };
})();
