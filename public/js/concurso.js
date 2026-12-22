// ---------- v40 (2026-12-19): Concurso Pokémon (#concurso), inspirado nos Concursos dos jogos e do anime, sem copiar
// nenhum. Você escolhe a categoria (Beleza, Fofura, Coragem, Esperteza, Estilo), o nível e um Pokémon do PC. Primeiro os
// juízes dão a "primeira impressão" (status do Pokémon, nível, tipo, brilhante); depois são 5 apresentações contra 3 rivais.
// Apresentação da categoria certa vale mais e anima a plateia; com a plateia cheia vem o bônus. Repetir cansa os juízes.
// Regras no banco: migração 0035 (6 por dia, 35 s no mínimo, moedas pela colocação, Fita para o 1º lugar).
const Contest = (() => {
  const CATS = {
    beleza: { n: 'Beleza', col: '#4aa8ff', stat: 3, hint: 'Ataque Especial' },
    fofura: { n: 'Fofura', col: '#ff7fbf', stat: 0, hint: 'HP' },
    coragem: { n: 'Coragem', col: '#ef4a3f', stat: 1, hint: 'Ataque' },
    esperteza: { n: 'Esperteza', col: '#3fbf6a', stat: 4, hint: 'Defesa Especial' },
    estilo: { n: 'Estilo', col: '#f0b400', stat: 5, hint: 'Velocidade' } };
  const RANKS = ['', 'Normal', 'Super', 'Hiper', 'Mestre'];
  const MULT = [0, 1, 1.5, 2, 3], PRIZE = [0, 100, 60, 35, 15];
  const TYPE_CAT = { normal: 'fofura', fire: 'coragem', water: 'beleza', electric: 'estilo', grass: 'fofura', ice: 'beleza', fighting: 'coragem', poison: 'esperteza',
    ground: 'coragem', flying: 'estilo', psychic: 'esperteza', bug: 'esperteza', rock: 'coragem', ghost: 'esperteza', dragon: 'estilo', dark: 'estilo', steel: 'beleza', fairy: 'fofura' };
  const RIVALS = [{ spr: 'beauty', n: 'Beldade Luna' }, { spr: 'lass', n: 'Moça Bia' }, { spr: 'gentleman', n: 'Cavalheiro Hugo' }, { spr: 'psychicf', n: 'Médium Sol' },
    { spr: 'picnicker', n: 'Campista Ana' }, { spr: 'youngster', n: 'Jovem Léo' }, { spr: 'acetrainerf', n: 'Ás Carla' }, { spr: 'pokemaniac', n: 'Pokémaníaco Nico' }];
  const TURNS = 5, MIN_MS = 36000;
  const K = { phase: 'setup', cat: 'beleza', rank: 1, pick: null, q: '', st: null, busy: false, c: null, active: false };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const row = sid => S.byId.get(sid) || [sid, '#' + sid, 0, ['normal'], [50, 50, 50, 50, 50, 50]];
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  const lkey = () => 'pokehub-concurso:' + (Rank.me && Rank.me.id || 'local');
  const hearts = n => n > 0 ? '♥'.repeat(Math.min(n, 12)) + (n > 12 ? `+${n - 12}` : '') : '';
  const sleep = ms => new Promise(r => setTimeout(r, reduced ? ms / 3 : ms));
  const body = () => $('#ctbody');
  const say = t => { const m = $('#ctmsg'); if (m) m.innerHTML = t; };

  // ----- estado (servidor, ou navegador sem conexão)
  function lload(){ let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} d = d && typeof d === 'object' ? d : {}; if (d.day !== today()) Object.assign(d, { day: today(), plays: 0 }); d.rib = d.rib || []; return d; }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  async function load(){
    if (!Rank.me) return;
    if (online()) { try { K.st = one(await Rank.rpc('pokehub_contest_state', ids())); } catch (e) { console.warn('concurso', e.message); K.st = null; } }
    if (!K.st || !online()) { const d = lload(); K.st = { plays_today: d.plays, day_limit: 6, ribbons: d.rib, local: true }; }
    hud();
  }
  const wins = (cat, rank) => ((K.st && K.st.ribbons) || []).find(f => f.cat === cat && f.rank === rank);
  const open = (cat, rank) => rank === 1 || !!wins(cat, rank - 1);
  function hud(){
    const s = K.st || { plays_today: 0, day_limit: 6, ribbons: [] };
    $('#ctday').textContent = `HOJE ${s.plays_today}/${s.day_limit}`;
    $('#ctribbons').innerHTML = `Fitas <b>${(s.ribbons || []).length}</b>`;
  }

  // ----- aptidão de um Pokémon para a categoria (0 a 100) e a primeira impressão
  function aptitude(c, cat){
    const r = row(c.species), st = r[4][CATS[cat].stat] || 50, tm = (r[3] || []).some(t => TYPE_CAT[t] === cat);
    return Math.max(5, Math.min(100, Math.round(st / 1.6 + (c.level || 5) / 4 + (tm ? 14 : 0) + (c.shiny ? 8 : 0))));
  }
  const condition = (c, cat) => Math.max(3, Math.round(aptitude(c, cat) / 7));
  const stars = a => a >= 80 ? 3 : a >= 55 ? 2 : 1;

  // ----- apresentações do Pokémon
  function appeals(c, turn){
    const t = row(c.species)[3] || ['normal'], t1 = t[0], t2 = t[1];
    const L = [
      { id: 'a1', n: `Show de ${TYPE_PT[t1] || t1}`, cat: TYPE_CAT[t1] || 'fofura', h: 2, d: '2 corações, +2 se for da categoria do concurso.' },
      t2 ? { id: 'a2', n: `Show de ${TYPE_PT[t2] || t2}`, cat: TYPE_CAT[t2] || 'estilo', h: 2, d: '2 corações, +2 se for da categoria do concurso.' }
         : { id: 'a2', n: 'Pose caprichada', cat: 'fofura', h: 2, d: '2 corações, +2 se o concurso for de Fofura.' },
      turn === TURNS ? { id: 'fin', n: 'Grande final', cat: K.cat, h: 4, d: 'Só na última apresentação: 4 corações, +2 da categoria.' }
                     : { id: 'scare', n: 'Rugido no palco', cat: 'coragem', h: 1, fx: 'scare', d: '1 coração e cada rival perde 1 coração nesta rodada.' },
      { id: 'focus', n: 'Concentrar', cat: 'esperteza', h: 1, fx: 'focus', d: '1 coração e a próxima apresentação vale o dobro.' }];
    return L;
  }

  // ----- tela de preparação
  function setup(){
    K.phase = 'setup';
    const all = (Safari.catches || []).slice(), q = K.q.trim().toLowerCase();
    const list = all.map(c => ({ c, a: aptitude(c, K.cat) })).filter(x => !q || Safari.label(x.c).toLowerCase().includes(q)).sort((a, b) => b.a - a.a).slice(0, 60);
    if (K.pick && !all.find(c => c.id === K.pick.id)) K.pick = null;
    if (!K.pick && list.length) K.pick = list[0].c;
    if (!open(K.cat, K.rank)) K.rank = 1;
    const s = K.st || {}, left = (s.day_limit || 6) - (s.plays_today || 0);
    body().innerHTML = `<div class="ct-setup">
      <section class="ct-sec"><h3>1. CATEGORIA</h3><div class="ct-cats">${Object.entries(CATS).map(([k, v]) => `<button type="button" class="ct-cat${k === K.cat ? ' on' : ''}" data-cat="${k}" style="--c:${v.col}">${ribbon(k, 1, true)}<b>${v.n}</b><small>${v.hint}</small></button>`).join('')}</div></section>
      <section class="ct-sec"><h3>2. NÍVEL</h3><div class="ct-ranks">${[1, 2, 3, 4].map(r => { const ok = open(K.cat, r), w = wins(K.cat, r); return `<button type="button" class="ct-rank${r === K.rank ? ' on' : ''}" data-rank="${r}" ${ok ? '' : 'disabled'} title="${ok ? '' : `Vença o nível ${RANKS[r - 1]} de ${CATS[K.cat].n} para abrir`}"><b>${RANKS[r]}</b><small>${ok ? `1º lugar: ${Math.round(PRIZE[1] * MULT[r])} moedas` : '🔒 fechado'}</small>${w ? `<i>Fita ×${w.wins}</i>` : ''}</button>`; }).join('')}</div></section>
      <section class="ct-sec"><h3>3. POKÉMON</h3>
        ${all.length ? `<input type="search" class="ct-q" id="ctq" placeholder="Filtrar o PC" value="${esc(K.q)}" aria-label="Filtrar Pokémon do PC">
        <div class="ct-pc">${list.map(({ c, a }) => `<button type="button" class="ct-mon${K.pick && K.pick.id === c.id ? ' on' : ''}" data-mon="${c.id}"><img src="${S.front[c.species] || ''}" alt=""><span>${esc(Safari.label(c))}</span><small class="ct-apt" style="--c:${CATS[K.cat].col}">${'★'.repeat(stars(a))}${'☆'.repeat(3 - stars(a))}</small></button>`).join('')}</div>
        <p class="ct-tip">As estrelas mostram a aptidão para ${CATS[K.cat].n}: ${CATS[K.cat].hint} alto, tipo que combina, nível e brilhante ajudam.</p>`
        : '<div class="rnote">Seu PC está vazio. Capture um Pokémon primeiro!</div>'}</section>
      <div class="ct-go"><button type="button" class="btn primary" id="ctstart" ${K.pick && left > 0 ? '' : 'disabled'}>${left > 0 ? `Entrar no concurso${K.pick ? ` com ${esc(Safari.label(K.pick))}` : ''}` : 'Os concursos de hoje acabaram'}</button>
        <small>${left > 0 ? `${falt(left)} ${left} concurso${left === 1 ? '' : 's'} hoje.` : 'Volte amanhã: são 6 por dia.'}</small></div></div>`;
    say('');
  }
  // fita desenhada em CSS (roseta com a cor da categoria; o nível muda o miolo)
  const ribbon = (cat, rank, mini) => `<span class="ct-rib${mini ? ' mini' : ''} r${rank}" style="--c:${CATS[cat].col}" aria-hidden="true"><i></i></span>`;

  // ----- o concurso
  async function start(){
    if (K.busy || !K.pick) return;
    K.busy = true; $('#ctstart').disabled = true;
    try {
      if (online() && !(K.st && K.st.local)) {
        try { K.st = one(await Rank.rpc('pokehub_contest_start', { ...ids(), p_cat: K.cat, p_rank: K.rank })); }
        catch (e) { Music.fx('nope'); say(/limite/.test(e.message) ? 'Os concursos de hoje acabaram. Volte amanhã!' : /fechado/.test(e.message) ? 'Esse nível ainda está fechado.' : 'Sem conexão com o servidor. Tente de novo.'); $('#ctstart').disabled = false; return; }
      }
      const pool = RIVALS.slice().sort(() => Math.random() - .5).slice(0, 3);
      const sp = randomHand(3, new Set([K.pick.species]));
      const me = { you: true, name: Rank.me ? Rank.me.nickname : 'Você', av: Rank.me ? avatarImg(Rank.me.avatar, 'ct-avi') : '', sid: K.pick.species, mon: Safari.label(K.pick), shiny: K.pick.shiny, cond: condition(K.pick, K.cat), pts: 0, turn: 0, last: null };
      const rivals = pool.map((r, i) => ({ name: r.n, av: SPR.trainerImg(r.spr, { cls: 'ct-avi' }), sid: sp[i], mon: Safari.nameOf(sp[i]), cond: rnd(5, 10) + K.rank * 2, pts: 0, turn: 0 }));
      K.c = { all: [me, ...rivals], me, turn: 0, crowd: 0, focus: false, scare: false, t0: Date.now() };
      K.phase = 'show'; Music.blip(880, .06); setTimeout(() => Music.blip(1320, .08), 100);
      stage(); await intro(); await turn();
    } finally { K.busy = false; }
  }
  function stage(){
    const c = K.c;
    body().innerHTML = `<div class="ct-show" style="--c:${CATS[K.cat].col}">
      <div class="ct-head"><span class="ct-title">${ribbon(K.cat, K.rank, true)} Concurso de <b>${CATS[K.cat].n}</b> · nível ${RANKS[K.rank]}</span><span class="ct-turn" id="ctturn">Primeira impressão</span></div>
      <div class="ct-crowd" aria-label="Plateia"><span>PLATEIA</span><div class="ct-meter" id="ctmeter">${'<i></i>'.repeat(5)}</div></div>
      <div class="ct-stage">${c.all.map((p, i) => `<div class="ct-p${p.you ? ' me' : ''}" id="ctp${i}"><div class="ct-who">${p.av}<span><b>${esc(p.name)}</b><small>${esc(p.mon)}${p.shiny ? ' ★' : ''}</small></span></div>
        <div class="ct-mon-wrap"><img class="ct-poke" src="${S.front[p.sid] || ''}" alt="${esc(p.mon)}"><span class="ct-fly" id="ctf${i}"></span></div>
        <div class="ct-score"><span class="ct-h" id="cth${i}"></span><b class="num" id="ctn${i}">0</b></div></div>`).join('')}</div>
      <div class="ct-moves" id="ctmoves"></div></div>`;
  }
  function paint(){
    const c = K.c; if (!c || !$('#ctmeter')) return;
    c.all.forEach((p, i) => { $('#ctn' + i).textContent = p.pts; $('#cth' + i).textContent = hearts(Math.min(p.pts, 40) / 4 | 0); });
    [...$('#ctmeter').children].forEach((el, i) => el.classList.toggle('on', i < c.crowd));
  }
  async function pop(i, n, txt){
    const el = $('#ctf' + i), card = $('#ctp' + i); if (!el) return;
    el.textContent = n > 0 ? `+${n} ♥` : n < 0 ? `${n} ♥` : '0';
    el.className = 'ct-fly go' + (n < 0 ? ' neg' : ''); card.classList.remove('act'); void card.offsetWidth; card.classList.add('act');
    if (txt) say(txt);
    Music.blip(n > 0 ? 660 + n * 110 : 300, .05);
    await sleep(1100); el.className = 'ct-fly';
  }
  async function intro(){
    const c = K.c;
    say('Os juízes observam cada Pokémon: a <b>primeira impressão</b> já vale corações!');
    await sleep(1200);
    for (let i = 0; i < c.all.length; i++) { const p = c.all[i]; p.pts += p.cond; paint(); await pop(i, p.cond, `${esc(p.mon)} de ${esc(p.name)}: primeira impressão de <b>${p.cond}</b> corações.`); }
  }
  async function turn(){
    const c = K.c; if (!c || K.phase !== 'show' || !$('#ctturn')) return; c.turn++;
    if (c.turn > TURNS) return finish();
    $('#ctturn').textContent = `Apresentação ${c.turn} de ${TURNS}`;
    const L = appeals(K.pick, c.turn);
    $('#ctmoves').innerHTML = L.map(a => { const m = a.cat === K.cat; return `<button type="button" class="ct-ap${m ? ' match' : ''}${c.me.last === a.id ? ' rep' : ''}" data-ap="${a.id}" style="--ac:${CATS[a.cat].col}"><b>${esc(a.n)}</b><small>${esc(CATS[a.cat].n)}${m ? ' · combina!' : ''}${c.me.last === a.id ? ' · repetida (−2)' : ''}</small><span>${esc(a.d)}</span></button>`; }).join('');
    say(`Sua vez! Escolha a apresentação ${c.turn}. ${c.focus ? '<b>Concentrado: esta vale o dobro!</b>' : ''}`);
    K.appeals = L;
  }
  async function choose(id){
    const c = K.c; if (!c || K.phase !== 'show' || K.busy) return;
    const a = (K.appeals || []).find(x => x.id === id); if (!a) return;
    K.busy = true; $('#ctmoves').innerHTML = '';
    try {
      let n = a.h + (a.cat === K.cat ? 2 : 0), notes = [];
      if (c.focus) { n *= 2; c.focus = false; notes.push('dobrou com a concentração'); }
      if (c.me.last === a.id) { n -= 2; notes.push('os juízes acharam repetido'); }
      n = Math.max(0, n); c.me.last = a.id;
      if (a.fx === 'focus') c.focus = true;
      c.scare = a.fx === 'scare';
      let crowd = '';
      if (a.cat === K.cat) { c.crowd++; if (c.crowd >= 5) { n += 5; c.crowd = 0; crowd = ' <b>A plateia foi ao delírio! +5</b>'; Music.fx('catch'); } }
      c.me.pts += n; paint();
      await pop(0, n, `${esc(c.me.mon)} fez <b>${esc(a.n)}</b>${notes.length ? ` (${notes.join(', ')})` : ''}.${crowd}`);
      // rivais
      for (let i = 1; i < c.all.length; i++) {
        if (K.c !== c) return;
        const p = c.all[i]; let r = rnd(1, 3) + (Math.random() < .3 + K.rank * .08 ? 2 : 0), extra = '';
        if (Math.random() < .25) { r += 1; extra = ' A plateia gostou!'; }
        if (c.scare) { r = Math.max(0, r - 1); extra = ' Levou um susto com o rugido!'; }
        p.pts += r; paint();
        await pop(i, r, `${esc(p.mon)} de ${esc(p.name)} se apresentou.${extra}`);
      }
      c.scare = false;
    } finally { K.busy = false; }
    turn();
  }
  async function finish(){
    const c = K.c; K.phase = 'judge';
    $('#ctturn').textContent = 'Resultado';
    const order = c.all.map((p, i) => ({ p, i })).sort((a, b) => b.p.pts - a.p.pts || (a.p.you ? -1 : b.p.you ? 1 : 0));
    const place = order.findIndex(x => x.p.you) + 1;
    say('Os juízes estão somando os corações...');
    const wait = MIN_MS - (Date.now() - c.t0); if (wait > 0) await new Promise(r => setTimeout(r, wait));
    let r = null;
    if (online() && !(K.st && K.st.local)) { try { r = one(await Rank.rpc('pokehub_contest_end', { ...ids(), p_place: place })); K.st = r; } catch (e) { console.warn('concurso', e.message); } }
    if (!r) {
      const d = lload(), g = Math.round(PRIZE[place] * MULT[K.rank]); d.plays++; let nw = false;
      if (place === 1) { const f = d.rib.find(x => x.cat === K.cat && x.rank === K.rank); if (f) f.wins++; else { d.rib.push({ cat: K.cat, rank: K.rank, wins: 1 }); nw = true; } }
      lsave(d); Market.credit(g, null); r = { gained: g, new_ribbon: nw, local: true }; K.st = { plays_today: d.plays, day_limit: 6, ribbons: d.rib, local: true };
    } else if (r.gained) Market.credit(r.gained, r.coins);
    hud(); result(order, place, r);
  }
  function result(order, place, r){
    K.phase = 'result';
    const why = r.reason === 'rapido' ? 'Concurso rápido demais: não valeu prêmio.' : r.reason === 'sem_concurso' ? 'Este concurso não estava mais aberto no servidor.' : '';
    $('#ctmoves').innerHTML = `<div class="ct-res"><h3>${place === 1 ? 'VOCÊ VENCEU O CONCURSO!' : `Você ficou em ${place}º lugar`}</h3>
      <ol class="ct-rank-list">${order.map((x, k) => `<li class="${x.p.you ? 'me' : ''}"><b>${k + 1}º</b><img src="${S.front[x.p.sid] || ''}" alt=""><span>${esc(x.p.mon)} <small>de ${esc(x.p.name)}</small></span><i class="num">${x.p.pts} ♥</i></li>`).join('')}</ol>
      <p class="ct-prize">${why || `<i class="coin" aria-hidden="true"></i> +${r.gained || 0} PokéMoedas`}${place === 1 && !why ? `<br>${ribbon(K.cat, K.rank)} <b>Fita ${CATS[K.cat].n} ${RANKS[K.rank]}</b>${r.new_ribbon ? ' · NOVA!' : ''}${K.rank < 4 && r.new_ribbon ? ` · o nível ${RANKS[K.rank + 1]} abriu!` : ''}` : ''}</p>
      <div class="fbtns"><button type="button" class="btn primary" id="ctagain">Outro concurso</button><button type="button" class="btn" data-ctfitas>Ver fitas</button></div></div>`;
    say(place === 1 ? 'Parabéns! Os juízes entregaram a fita.' : 'Boa apresentação! Tente outra categoria ou outro Pokémon.');
    Music.fx(place === 1 ? 'catch' : 'pop');
    if (place === 1 && typeof FX !== 'undefined' && FX.confetti) try { FX.confetti(); } catch (e) {}
    $('#ctagain').addEventListener('click', () => { K.c = null; setup(); });
  }
  function fitas(){
    const R = (K.st && K.st.ribbons) || [];
    Pop.open('ctfitas', `<h2 class="rw-h">FITAS DE CONCURSO</h2><p class="rw-sub">Vença um concurso para ganhar a fita da categoria e abrir o próximo nível.</p>
      <div class="ct-fitas">${Object.entries(CATS).map(([k, v]) => `<div class="ct-fl"><b style="color:${v.col}">${v.n}</b><div>${[1, 2, 3, 4].map(r => { const w = R.find(f => f.cat === k && f.rank === r); return `<span class="ct-fi${w ? '' : ' off'}" title="${v.n} ${RANKS[r]}">${ribbon(k, r)}<small>${RANKS[r]}${w ? ` ×${w.wins}` : ''}</small></span>`; }).join('')}</div></div>`).join('')}</div>`, 'Fitas de concurso');
  }

  // ----- eventos
  $('#ctbody').addEventListener('click', e => {
    const t = e.target;
    const cat = t.closest('[data-cat]'); if (cat) { K.cat = cat.dataset.cat; K.pick = null; Music.blip(880, .03); setup(); return; }
    const rk = t.closest('[data-rank]'); if (rk && !rk.disabled) { K.rank = +rk.dataset.rank; Music.blip(990, .03); setup(); return; }
    const mn = t.closest('[data-mon]'); if (mn) { K.pick = (Safari.catches || []).find(c => String(c.id) === mn.dataset.mon) || null; Music.blip(1100, .03); setup(); return; }
    if (t.closest('#ctstart')) { start(); return; }
    const ap = t.closest('[data-ap]'); if (ap) { choose(ap.dataset.ap); return; }
  });
  $('#ctbody').addEventListener('input', e => { if (e.target.id === 'ctq') { K.q = e.target.value; clearTimeout(K.qt); K.qt = setTimeout(() => { setup(); const q = $('#ctq'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 250); } });
  document.addEventListener('click', e => { if (e.target.closest('[data-ctfitas]')) fitas(); });
  $('#ctribbons').addEventListener('click', fitas);

  async function enter(){
    K.active = true;
    if (K.phase === 'show' || K.phase === 'judge') return;
    body().innerHTML = '<div class="rnote">Abrindo o PC...</div>';
    await Promise.all([Safari.loaded ? null : Safari.load(), load()]);
    if (K.phase !== 'result') setup();
  }
  function leave(){
    if (!K.active) return; K.active = false;
    if (K.phase === 'show') { K.c = null; K.phase = 'setup'; say('O concurso foi cancelado.'); }
  }
  Rank.onProfile(() => { K.st = null; K.pick = null; K.phase = 'setup'; });
  return { enter, leave, load, get phase(){ return K.phase; }, _k: K, choose };
})();
