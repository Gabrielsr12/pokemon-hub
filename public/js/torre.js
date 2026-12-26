// ---------- v11 (2026-12-13): Torre de Batalha (migração 0021)
// Lutas seguidas contra a CPU com o time de batalha (o mesmo dos duelos e do Jardim). O time é curado entre os
// andares; a CPU fica mais forte a cada um e a cada 10 andares vem um chefe. O banco confere a ordem e o tempo.
const Tower = (() => {
  const Q = { st: null, board: [], startAt: 0, loading: false };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const tot = r => r[4].reduce((a, b) => a + b, 0);
  const nm = sid => (S.byId.get(sid) || [0, '#' + sid])[1];
  // regras dos andares (iguais para todos; o banco só confere a ordem, o tempo e paga)
  const size = f => f % 10 === 0 ? 5 : f < 5 ? 3 : f < 10 ? 4 : 5;
  const cpuLv = f => Math.min(100, 44 + 2 * f);
  const youLv = lv => 50 + Math.floor((lv || 5) / 4);
  const boss = f => f % 10 === 0;
  const coins = f => 10 + 2 * f;
  const locked = () => !League.titles;   // v13.1: precisa de 1 título da Liga
  const TFOES = FOES.concat([{ spr: 'veteran', name: 'Veterano Ivo' }, { spr: 'veteranf', name: 'Veterana Rita' }, { spr: 'cooltrainer', name: 'Ás Téo' }]);
  const BOSSES = [{ spr: 'red', name: 'Mestre Rubro' }, { spr: 'blue', name: 'Mestre Azul' }, { spr: 'cynthia', name: 'Mestra Cíntia' }, { spr: 'steven', name: 'Mestre Pedro' }, { spr: 'lance', name: 'Mestre Lance' }];
  const foeOf = f => boss(f) ? BOSSES[(f / 10 - 1) % BOSSES.length] : TFOES[(f * 7 + 3) % TFOES.length];
  // time da CPU no andar f: atributos sobem com o andar; chefes usam lendários
  function team(f, exclude){
    const lo = Math.min(560, 280 + 12 * f), hi = lo + 140, B = boss(f);
    const ok = r => !r[6].includes('F') && S.front[r[0]] && !exclude.has(r[0]) && (B || (!r[6].includes('L') && !r[6].includes('M')));
    let pool = S.index.filter(r => ok(r) && tot(r) >= (B ? Math.max(500, lo) : lo) && tot(r) <= (B ? 720 : hi));
    if (pool.length < 8) pool = S.index.filter(r => ok(r) && tot(r) >= 450);
    const out = new Set();
    for (let k = 0; out.size < size(f) && k < 400; k++) out.add(pool[Math.floor(Math.random() * pool.length)][0]);
    return [...out];
  }

  // ----- tela da Torre (aba TORRE da Batalha)
  async function load(){
    if (!online()) return;
    try { Q.st = one(await Rank.rpc('pokehub_tower_state', ids())); } catch (e) { Q.st = null; Q.err = e; }
    try { Q.board = await Rank.api('pokehub_tower_board?select=profile_id,nickname,avatar,best,position,title&order=best.desc,best_at.asc&limit=30') || []; }
    catch (e) { try { Q.board = await Rank.api('pokehub_tower_board?select=profile_id,nickname,avatar,best,position&order=best.desc&limit=30') || []; } catch (x) { Q.board = []; } }
  }
  async function show(){
    Gym.mode = 'tower'; Gym.tabs();
    if (location.hash !== '#torre') history.replaceState(null, '', '#torre');
    $('#arenamenu').hidden = true; $('#battleview .bt').hidden = true; $('#gymmap').hidden = true; $('#duelview').hidden = true; $('#towerview').hidden = false;
    window.scrollTo({ top: 0, behavior: 'auto' });
    const box = $('#tomy');
    if (!online()) { box.innerHTML = '<div class="rnote">A Torre de Batalha precisa do servidor online (Supabase), porque usa o seu time de batalha salvo na conta.</div>'; $('#toboard').innerHTML = ''; return; }
    box.innerHTML = '<div class="rnote">Carregando a Torre...</div>';
    // v13.1: a Torre só abre depois de vencer a Liga Pokémon pelo menos 1 vez
    await Promise.all([Duel.loadTeam?.(), League.loaded ? null : League.load()]);
    await load(); draw();
  }
  function draw(){
    const box = $('#tomy'), st = Q.st;
    if (!st) { box.innerHTML = `<div class="rnote">${/function|404|PGRST202/i.test(String(Q.err && Q.err.message)) ? 'O servidor ainda não tem a Torre (falta rodar a migração 0021 no Supabase).' : 'Sem conexão com o servidor.'}</div>`; return; }
    const t = Duel.team, full = t && (t.catches || []).length === 5;
    const lv = id => { const c = Safari.catches.find(k => k.id === id); return c && c.level != null ? c.level : null; };
    const open = st.floor > 0, climb = st.team || [], gone = open && climb.length !== 5;   // v103: gone = alguém da subida saiu do PC
    const nf = gone ? 1 : st.floor || 1;
    const other = open && !gone && full && climb.some(c => !t.catches.includes(c.id));
    const slots = open ? climb.map(c => `<span class="du-slot${c.shiny ? ' sh' : ''}"><img src="${(c.shiny && S.shiny[c.species]) || S.front[c.species] || ''}" alt="${esc(nm(c.species))}" title="${esc(nm(c.species))}"><b class="to-lv">${youLv(c.level)}</b></span>`).join('') + '<span class="du-slot empty">?</span>'.repeat(Math.max(0, 5 - climb.length))
      : full ? t.species.map((s, i) => { const L = lv(t.catches[i]); return `<span class="du-slot${t.shiny[i] ? ' sh' : ''}"><img src="${(t.shiny[i] && S.shiny[s]) || S.front[s] || ''}" alt="${esc(nm(s))}" title="${esc(nm(s))}">${L != null ? `<b class="to-lv">${youLv(L)}</b>` : ''}</span>`; }).join('')
      : Array.from({ length: 5 }, () => '<span class="du-slot empty">?</span>').join('');
    box.innerHTML = `<div class="du-card to-card"><div class="to-floors"><div><small>RECORDE</small><b class="num">${st.best}</b><small>andar${st.best === 1 ? '' : 'es'}</small></div>
        <div><small>HOJE</small><b class="num">${st.coins_today}</b><small>de 600 moedas</small></div></div>
      <div class="du-slots">${slots}</div>
      ${locked() ? `<div class="to-go"><button class="btn primary" id="toleague">Ir para a Liga</button></div></div><div class="rnote to-lock">🔒 A Torre de Batalha abre depois que você vencer a Liga Pokémon pelo menos uma vez. Faça as 8 insígnias dos Ginásios e vença a Elite 4 e a Campeã.</div>` : `<div class="to-go">${open && !gone ? `<button class="btn primary" id="tostart">Continuar no andar ${st.floor}</button>${full ? '<button class="btn" id="torestart">Recomeçar do 1</button>' : ''}` : full ? `<button class="btn primary" id="torestart">${gone ? 'Recomeçar do' : 'Começar no'} andar 1</button>` : '<button class="btn primary" id="toteam">Montar o time</button>'}</div></div>
      ${gone ? `<div class="rnote" id="togone">Um Pokémon desta subida saiu do seu PC, então ela não pode continuar. ${full ? 'Recomece do andar 1 com o seu time atual.' : 'Monte o time e recomece do andar 1.'} O seu recorde não muda.</div>` : other ? '<div class="rnote">Esta subida continua com o time que a começou. O seu time atual entra quando você recomeçar.</div>' : ''}
      ${full || open ? '' : '<div class="rnote">A Torre usa o seu time de batalha. Escolha os 5 Pokémon na tela Meu Time.</div>'}`}
      <p class="to-next">Próximo andar: ${size(nf)} Pokémon da CPU no nível ${cpuLv(nf)}${boss(nf) ? ' · <b>CHEFE</b>' : ''}. Seus Pokémon lutam no nível 50 + nível do PC ÷ 4 (o número em cada um).</p>`;
    const me = Rank.me && Rank.me.id;
    $('#toboard').innerHTML = Q.board.length ? `<ol class="rlist to-board">${Q.board.map(r => `<li class="${r.profile_id === me ? 'me' : ''}${r.position <= 3 ? ' top' + r.position : ''}"><span class="rpos num">${r.position}</span>${avatarImg(r.avatar) || '<span></span>'}
        <span class="rnick">${esc(r.nickname)}${r.title ? `<small class="rtitle">${esc(r.title)}</small>` : ''}</span><span class="rscore num">${r.best}<small> andar${r.best === 1 ? '' : 'es'}</small></span></li>`).join('')}</ol>`
      : '<div class="rnote">Ninguém subiu a Torre ainda. Seja o primeiro!</div>';
    const s = $('#tostart'); if (s) s.addEventListener('click', () => start(false));
    const r = $('#torestart'); if (r) r.addEventListener('click', () => start(true));
    const lg = $('#toleague'); if (lg) lg.addEventListener('click', () => { Gym.select(9); location.hash = 'ginasios'; });
    const tm = $('#toteam'); if (tm) tm.addEventListener('click', () => { location.hash = 'time'; });
  }

  // ----- partida
  async function start(fresh){
    if (locked()) { Music.fx('nope'); return; }
    await whenIdle();
    let st = Q.st;
    try { if (fresh || !st || st.floor <= 0) st = Q.st = one(await Rank.rpc('pokehub_tower_start', ids())); }
    catch (e) { Music.fx('nope'); $('#tomy').insertAdjacentHTML('beforeend', `<div class="rnote">${/sem liga/.test(e.message) ? '🔒 Vença a Liga Pokémon pelo menos uma vez para abrir a Torre.' : /sem time/.test(e.message) ? 'Complete o seu time de 5 Pokémon na tela Meu Time.' : 'Sem conexão com o servidor. Tente de novo.'}</div>`); return; }
    if (!st.team || st.team.length !== 5) { Music.fx('nope'); draw(); return; }
    B.gym = null; B.league = null; B.duel = null; B.vil = null;
    B.tower = { floor: st.floor, team: st.team, you: null };
    Gym.mode = 'tower'; Gym.tabs(); Gym.showBt(); beep(660, .08); setTimeout(() => beep(990, .08), 90); setTimeout(() => beep(1320, .12), 180);
    newMatch();
  }
  // lutadores do jogador (curados a cada andar)
  async function fighters(){
    if (!B.tower.you) {
      // v31: golpes ensinados com MT/MO (pelo id do Pokémon no PC)
      const mv = new Map((await teamMoves(Rank.me && Rank.me.id)).map(x => [x.id, x]));
      B.tower.you = await Promise.all(B.tower.team.map(c => fighter(c.species, youLv(c.level), (mv.get(c.id) || {}).moves || null, IV.ofCatch(c.id), (mv.get(c.id) || {}).held)));
    }
    for (const f of B.tower.you) { f.hp = f.max; if (typeof Golpe !== 'undefined') Golpe.clearAll(f); }
    return B.tower.you;
  }
  function stageStart(){
    Q.startAt = Date.now();
    Rank.rpc('pokehub_tower_floor', { ...ids(), p_floor: B.tower.floor }).catch(e => console.warn('torre', e.message));
  }
  async function won(n){
    const left = 21000 - (Date.now() - (Q.startAt || 0)); if (left > 0) await new Promise(z => setTimeout(z, left));
    try { const r = one(await Rank.rpc('pokehub_tower_win', { ...ids(), p_floor: n })); Q.st = r; return r; }
    catch (e) { console.warn('torre', e.message); return { err: true }; }
  }
  function lost(){ if (online()) Rank.rpc('pokehub_tower_lose', ids()).then(r => { Q.st = one(r); }).catch(e => console.warn('torre', e.message)); }
  function end(won_, box){
    const n = B.tower.floor, left = alive(B.you).length, old = Q.st ? Q.st.best : 0, rec = Math.max(n - 1, old);   // old = recorde antes desta luta
    const title = won_ ? `Andar ${n} vencido!` : `A subida acabou no andar ${n}`;
    const sub = won_ ? `${left} dos seus Pokémon de pé. No próximo andar o time volta curado, mas a CPU fica mais forte${boss(n + 1) ? ' e vem um CHEFE' : ''}.`
      : `Todos os seus Pokémon desmaiaram. Seu recorde: ${rec} ${rec === 1 ? 'andar' : 'andares'}.`;
    box.innerHTML = `<div class="final"><h2 style="color:${won_ ? 'var(--good)' : 'var(--bad)'}">${esc(title)}</h2><span>${sub}</span>
      ${won_ ? '<div id="tores" class="gymrew">Registrando o andar...</div>' : ''}<span class="eggline" id="begg"></span><div class="fbtns" id="tobtns"></div></div>`;
    const btns = $('#tobtns');
    if (!won_) { lost(); btns.innerHTML = '<button class="btn primary" data-to="again">Subir de novo do andar 1</button><button class="btn" data-to="home">Voltar à Torre</button>'; }
    else register();
    // v103: sem internet a subida continua guardada no servidor, então dá para registrar o mesmo andar de novo
    function register(){ const el0 = $('#tores'), T = B.tower; el0.textContent = 'Registrando o andar...'; btns.innerHTML = ''; won(n).then(r => {
      const el = $('#tores'); if (el !== el0 || B.tower !== T) return;
      if (!r || r.err) { el.innerHTML = `<span>Sem conexão com o servidor: o andar ainda não foi registrado. <b>A sua subida está guardada.</b> Se você sair agora, talvez precise vencer o andar ${n} de novo.</span>`; btns.innerHTML = '<button class="btn primary" data-to="retry">Tentar registrar de novo</button><button class="btn" data-to="home">Voltar à Torre</button>'; return; }
      // a resposta anterior se perdeu, mas o andar já tinha valido
      if (r.reason === 'sem_partida' && r.floor === n + 1) { if (r.coins != null) Market.setCoins(r.coins); el.innerHTML = `<b>ANDAR ${n}!</b><span>O andar já estava registrado. O seu saldo foi atualizado.</span>`; next(); return; }
      if (r.reason === 'sem_partida' && r.floor === n) { el.textContent = `Passou tempo demais e esta vitória não valeu, mas a sua subida continua guardada no andar ${n}.`;
        btns.innerHTML = `<button class="btn primary" data-to="same">Lutar o andar ${n} de novo</button><button class="btn" data-to="home">Voltar à Torre</button>`; return; }
      if (r.reason) { el.textContent = r.reason === 'rapido' ? 'Vitória rápida demais: o servidor anulou esta subida.' : 'Esta subida não está mais aberta no servidor.'; B.tower.dead = true;
        btns.innerHTML = '<button class="btn primary" data-to="again">Subir de novo</button><button class="btn" data-to="home">Voltar à Torre</button>'; return; }
      Market.credit(r.gained, r.coins);
      el.innerHTML = `<b>ANDAR ${n}!</b><span>${r.gained ? `+${r.gained} PokéMoedas · ` : 'Limite de moedas de hoje atingido · '}+25 XP para o time${r.best > old && n > 1 ? ' · NOVO RECORDE!' : ''}</span>`;
      next();
    }); }
    function next(){
      btns.innerHTML = `<button class="btn primary" data-to="next">Andar ${n + 1}${boss(n + 1) ? ' (CHEFE)' : ''}</button><button class="btn" data-to="stop">Parar aqui</button>`;
      try { Safari.load(); } catch (e) {}
    }
    btns.onclick = e => {
      const b = e.target.closest('[data-to]'); if (!b || B.busy) return;
      const a = b.dataset.to;
      if (a === 'next') { B.tower.floor = n + 1; newMatch(); }
      else if (a === 'same') newMatch();
      else if (a === 'retry') register();
      else if (a === 'again') { B.tower = null; start(true); }
      else if (a === 'stop') { lost(); B.tower = null; show(); }
      else { B.tower = null; show(); }
    };
    Music.fx(won_ ? 'catch' : 'escape');
  }
  // título e oponente na batalha
  const foeName = () => foeOf(B.tower.floor).name;
  const foeSprite = () => foeOf(B.tower.floor).spr;
  $('#bmtower').addEventListener('click', () => { if (location.hash === '#torre') { Gym.mode = 'tower'; Gym.enter(); } else location.hash = 'torre'; });
  // v13: só o recorde/andar atual, para o menu da Batalha (#arena)
  async function peek(){ if (!online()) return null; try { Q.st = one(await Rank.rpc('pokehub_tower_state', ids())); } catch (e) {} return Q.st; }
  return { peek, show, start, team, fighters, stageStart, end, lost, cpuLv, youLv, foeName, foeSprite, boss };
})();
