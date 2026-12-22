const Egg = (() => {
  const GOAL = 20;
  const E = { steps: 0, done: false, next: null, total: 0, last: null, loaded: false, skew: 0, active: false, busy: false, clock: 0, hatchedNow: null };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  const nextMid = () => { const [y, m, d] = today().split('-').map(Number); return Date.UTC(y, m - 1, d + 1, 3); };   // meia-noite de Brasília (UTC-3)
  const lkey = () => 'pokehub-egg:' + (Rank.me && Rank.me.id || 'local');
  function lload(){ let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} return d && typeof d === 'object' ? d : { steps: 0, day: null, total: 0, quizAt: 0, battleAt: 0, last: null }; }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  const now = () => Date.now() + E.skew;
  const ready = () => !E.done && E.steps >= GOAL;

  function fromLocal(d){ E.steps = d.steps; E.done = d.day === today(); E.next = nextMid(); E.total = d.total; E.last = d.last; E.skew = 0; }
  async function load(){
    if (!Rank.me) return;
    if (online()) {
      try { const r = one(await Rank.rpc('pokehub_egg_state', ids()));
        E.steps = r.steps; E.done = r.hatched_today; E.next = Date.parse(r.next_at); E.total = r.hatched; E.skew = Date.parse(r.server_now) - Date.now();
        E.last = r.last_species ? { species: r.last_species, shiny: r.last_shiny } : null; }
      catch (e) { console.warn('ovo', e.message); return; }
    } else fromLocal(lload());
    E.loaded = true; paint();
  }
  function toastReady(){ try { Market.toast(0, 'SEU OVO ESTÁ PRONTO PARA CHOCAR!'); } catch (e) {} }
  // soma passos na tela (o servidor já contou) e avisa quando o ovo fica pronto
  function show(steps, done){
    const was = ready(); E.steps = steps; if (done != null) E.done = done;
    if (!was && ready()) toastReady();
    paint();
  }
  // Captura: no servidor o gatilho já contou o passo; sem servidor conta aqui
  function thrown(server){
    if (!Rank.me) return;
    if (server) { if (!E.done && E.loaded) show(Math.min(GOAL, E.steps + 1)); return; }
    const d = lload(); if (d.day === today()) return;
    d.steps = Math.min(GOAL, d.steps + 1); lsave(d); E.loaded = true; show(d.steps, false);
  }
  // Batalha (+5, uma a cada 30 s) e Quem é? (+1 por acerto)
  async function step(src){
    if (!Rank.me) return null;
    let r;
    if (online()) {
      try { r = one(await Rank.rpc('pokehub_egg_step', { ...ids(), p_source: src })); } catch (e) { console.warn('ovo', e.message); return null; }
      if (!r) return null;   // resposta vazia do servidor: não quebra o fim da partida
    } else {
      const d = lload(), t = Date.now(), done = d.day === today(), before = d.steps;
      if (!done) {
        if (src === 'battle' && t - (d.battleAt || 0) >= 30000) { d.battleAt = t; d.steps = Math.min(GOAL, d.steps + 5); }
        if (src === 'quiz' && t - (d.quizAt || 0) >= 1500) { d.quizAt = t; d.steps = Math.min(GOAL, d.steps + 1); }
        if (src === 'walk' && t - (d.walkAt || 0) >= 5000) { if (d.walkDay !== today()) { d.walkDay = today(); d.walkN = 0; } if (d.walkN < 10) { d.walkAt = t; d.walkN++; d.steps = Math.min(GOAL, d.steps + 1); } }
      }
      lsave(d); r = { steps: d.steps, gained: d.steps - before, hatched_today: done };
    }
    E.loaded = true; show(r.steps, r.hatched_today);
    return r;
  }
  const line = (r, why) => r.hatched_today ? `${EGG_MINI} O ovo de hoje já chocou. Amanhã tem outro!`
    : r.steps >= GOAL ? `${EGG_MINI} ${r.gained ? `+${r.gained} passos. ` : ''}Seu ovo está pronto! <a href="#ovo">Chocar agora</a>`
    : `${EGG_MINI} ${r.gained ? `+${r.gained} passos no ovo` : `${why}: passos só a cada 30 s`} (${r.steps}/${GOAL})`;
  const hud = () => !E.loaded ? '' : E.done ? ' · OVO: AMANHÃ' : ready() ? ' · OVO PRONTO!' : ` · OVO ${E.steps}/${GOAL}`;

  function pickLocal(){
    let tot = 0; const cum = [];
    for (let i = 1; i <= 1025; i++) { const r = S.byId.get(i), sp = S.species && S.species[i]; const w = r && !r[6].includes('L') && !r[6].includes('M') ? ((sp && sp.cr) || 45) + 15 : 0; tot += w; cum.push(tot); }
    const x = Math.random() * tot; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] >= x) hi = m; else lo = m + 1; }
    return lo + 1;
  }
  async function hatch(){
    if (E.busy || !ready()) return;
    E.busy = true; draw();
    let r;
    try {
      if (online()) {
        r = one(await Rank.rpc('pokehub_egg_hatch', ids()));
        Safari.addCatch({ id: r.catch_id, species: r.species, shiny: r.shiny, nickname: null, friendship: 0, caught_at: r.server_now });
        Market.caught({ shiny: r.shiny, is_new: r.is_new }, true);
        E.next = Date.parse(r.next_at); E.total = r.hatched;
      } else {
        const d = lload(), sp = pickLocal(), shiny = Math.random() < 1 / 128, x = Safari.localAdd(sp, shiny);
        d.steps = 0; d.day = today(); d.total = (d.total || 0) + 1; d.last = { species: sp, shiny }; lsave(d);
        Market.caught({ shiny, is_new: x.is_new }, false);
        r = { species: sp, shiny, is_new: x.is_new }; E.next = nextMid(); E.total = d.total;
      }
    } catch (e) {
      console.warn('ovo', e.message); E.busy = false; msg(/ja chocou/.test(e.message || '') ? 'O ovo de hoje já chocou. Volte amanhã!' : 'Sem conexão com o servidor. O ovo continua aqui: tente de novo.');
      await load(); draw(); return;
    }
    E.steps = 0; E.done = true; E.last = { species: r.species, shiny: r.shiny };
    await animate(r);
    E.busy = false; paint();
  }
  async function animate(r){
    const egg = $('#egegg'), mon = $('#egmon'), stage = $('#egstage'), name = Safari.nameOf(r.species);
    let src = S.front[r.species] || ''; if (r.shiny) { try { const sh = await getShiny(); src = sh[r.species] || src; } catch (e) {} }
    msg('Oh? O ovo está se mexendo...');
    if (!reduced) {
      for (let k = 0; k < 3; k++) { Music.fx('wobble'); await egg.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-14deg)' }, { transform: 'rotate(14deg)' }, { transform: 'rotate(0)' }], { duration: 380 + k * 80 }).finished; await new Promise(z => setTimeout(z, 260)); }
      egg.innerHTML = eggSvg(2);
      for (let k = 0; k < 4; k++) { Music.blip(660 + k * 220, .06); await egg.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(4)' }, { filter: 'brightness(1)' }], { duration: 220 - k * 30 }).finished; }
      const fl = document.createElement('div'); fl.className = 'eg-flash'; stage.appendChild(fl);
      fl.animate([{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: 0 }], { duration: 900, fill: 'forwards' }).finished.then(() => fl.remove());
      await new Promise(z => setTimeout(z, 260));
    }
    egg.hidden = true; mon.src = src; mon.alt = name; mon.hidden = false; Music.fx(r.shiny ? 'shiny' : 'catch');
    PokeAnim.attach(mon, r.species, { shiny: r.shiny, react: 'happy', delay: 700 });
    if (!reduced) mon.animate([{ transform: 'translate(-50%,-50%) scale(.1)', filter: 'brightness(6)' }, { transform: 'translate(-50%,-50%) scale(1.15)', filter: 'brightness(2)', offset: .6 }, { transform: 'translate(-50%,-50%) scale(1)', filter: 'brightness(1)' }], { duration: 600, easing: 'ease-out' });
    msg(`Do ovo nasceu ${r.shiny ? 'um ' + name + ' BRILHANTE' : name}! Ele foi para o PC.${r.is_new ? ' Espécie nova!' : ''}`);
    E.hatchedNow = r;
  }

  // ----- desenho do ovo em pixels (stage 0 inteiro, 1 rachando, 2 quase abrindo)
  function eggSvg(stage){
    const W = 16, H = 20; let o = '', f = '';
    for (let y = 0; y < H; y++) {
      const t = (y + .5) / H, half = Math.max(1, Math.round(7.4 * Math.sqrt(Math.max(0, 1 - ((t - .58) / .6) ** 2)) * (t < .58 ? .72 + .28 * t / .58 : 1)));
      o += `<rect x="${8 - half}" y="${y}" width="${half * 2}" height="1" fill="#1a1a1a"/>`;
      const hi = half - 1; if (hi > 0 && y > 0 && y < H - 1) f += `<rect x="${8 - hi}" y="${y}" width="${hi * 2}" height="1" fill="${y > 14 ? '#ecd9a6' : '#fff6dc'}"/>`;
    }
    const spots = '<rect x="6" y="3" width="3" height="2" fill="#5cc44a"/><rect x="10" y="8" width="3" height="3" fill="#5cc44a"/><rect x="3" y="10" width="3" height="3" fill="#5cc44a"/><rect x="7" y="15" width="3" height="2" fill="#3f9a45"/><rect x="5" y="5" width="1" height="3" fill="#fff"/>';
    const crack1 = '<rect x="7" y="1" width="1" height="2" fill="#1a1a1a"/><rect x="8" y="3" width="1" height="2" fill="#1a1a1a"/><rect x="7" y="5" width="1" height="1" fill="#1a1a1a"/>';
    const crack2 = crack1 + '<rect x="4" y="7" width="2" height="1" fill="#1a1a1a"/><rect x="6" y="8" width="1" height="2" fill="#1a1a1a"/><rect x="9" y="11" width="2" height="1" fill="#1a1a1a"/><rect x="11" y="12" width="1" height="2" fill="#1a1a1a"/><rect x="12" y="11" width="1" height="1" fill="#1a1a1a"/>';
    return `<svg viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" aria-hidden="true">${o}${f}${spots}${stage >= 2 ? crack2 : stage >= 1 ? crack1 : ''}</svg>`;
  }

  // ----- tela do ovo
  const msg = t => { $('#egmsg').textContent = t; };
  function fmt(ms){ ms = Math.max(0, ms); const h = Math.floor(ms / 3600e3), m = Math.floor(ms % 3600e3 / 60e3), s = Math.floor(ms % 60e3 / 1e3); return [h, m, s].map(v => String(v).padStart(2, '0')).join(':'); }
  function paint(){
    const tag = document.querySelector('#hubview .eggtag');
    if (tag) { tag.hidden = !E.loaded || E.done; tag.textContent = ready() ? '!' : E.steps; tag.classList.toggle('ready', ready()); }
    try { Safari.drawHud(); } catch (e) {}
    try { Town.hud(); } catch (e) {}
    if (E.active) draw();
  }
  function draw(){
    const egg = $('#egegg'), mon = $('#egmon');
    $('#egsteps').innerHTML = Array.from({ length: GOAL }, (_, i) => `<i class="${i < E.steps || E.done ? 'on' : ''}"></i>`).join('');
    $('#egsteps').setAttribute('aria-label', `${E.done ? GOAL : E.steps} de ${GOAL} passos`);
    $('#egcount').textContent = E.done ? 'OVO DE HOJE CHOCADO' : `${E.steps} / ${GOAL} PASSOS`;
    $('#eghatch').hidden = !ready(); $('#eghatch').disabled = E.busy;
    $('#egnext').textContent = E.done && E.next ? `PRÓXIMO OVO EM ${fmt(E.next - now())}` : '';
    $('#egstage').classList.toggle('ready', ready() && !E.busy);
    if (!E.busy && !E.hatchedNow) {
      if (E.done) { egg.hidden = true; const L = E.last; mon.hidden = !L; if (L) { mon.src = (L.shiny && S.shiny[L.species]) || S.front[L.species] || ''; mon.alt = Safari.nameOf(L.species); } }
      else { egg.hidden = false; mon.hidden = true; egg.innerHTML = eggSvg(ready() ? 2 : E.steps >= GOAL / 2 ? 1 : 0); }
    }
    const L = E.last;
    $('#eglast').innerHTML = E.total ? `<b>OVOS CHOCADOS: ${E.total}</b>${L ? `<span>Último: ${esc(Safari.nameOf(L.species))}${L.shiny ? ' ★ brilhante' : ''}</span>` : ''}<button class="btn" data-go="pc">Abrir PC</button>` : '';
  }
  $('#eghatch').addEventListener('click', hatch);
  $('#egegg').addEventListener('click', () => {
    if (E.busy) return;
    if (ready()) { hatch(); return; }
    Music.fx('wobble'); if (!reduced) $('#egegg').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-8deg)' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(0)' }], { duration: 400 });
    msg(E.steps >= GOAL / 2 ? 'Dá para ouvir barulhos lá dentro! Falta pouco.' : 'Parece que vai demorar um pouco para chocar.');
  });
  document.querySelector('#eggview').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) location.hash = b.dataset.go; });
  async function enter(){
    E.active = true; E.hatchedNow = null; draw();
    msg(!E.loaded ? 'Carregando o ovo...' : E.done ? 'O ovo de hoje já chocou. Amanhã chega outro!' : ready() ? 'O ovo está se mexendo! Toque em CHOCAR.' : 'Ande pela Captura e jogue partidas para chocar o ovo.');
    await load(); if (!E.active) return; draw();
    if (!E.hatchedNow) msg(E.done ? 'O ovo de hoje já chocou. Amanhã chega outro!' : ready() ? 'O ovo está se mexendo! Toque em CHOCAR.' : E.steps ? `${falt(GOAL - E.steps)} ${GOAL - E.steps} passo${GOAL - E.steps === 1 ? '' : 's'}. Continue jogando!` : 'Um ovo novo! Ande pela Captura e jogue partidas para chocá-lo.');
    clearInterval(E.clock); E.clock = setInterval(() => {
      if (!E.active) return;
      if (E.done && E.next && E.next - now() <= 0 && !E.reloading) { E.reloading = true; E.hatchedNow = null; load().finally(() => { E.reloading = false; if (!E.done) msg('Chegou um ovo novo!'); }); }
      if (E.done && E.next) $('#egnext').textContent = `PRÓXIMO OVO EM ${fmt(E.next - now())}`;
    }, 1000);
  }
  function leave(){ E.active = false; clearInterval(E.clock); }
  Rank.onProfile(() => { E.loaded = false; load(); });
  if (Rank.me) setTimeout(load, 800);
  return { load, step, thrown, hatch, enter, leave, line, hud, eggSvg };
})();
const EGG_MINI = '<svg class="eggmini" viewBox="0 0 16 20" shape-rendering="crispEdges" aria-hidden="true"><rect x="5" y="0" width="6" height="2" fill="#1a1a1a"/><rect x="3" y="2" width="10" height="3" fill="#1a1a1a"/><rect x="1" y="5" width="14" height="12" fill="#1a1a1a"/><rect x="3" y="17" width="10" height="3" fill="#1a1a1a"/><rect x="5" y="1" width="6" height="2" fill="#fff6dc"/><rect x="4" y="3" width="8" height="3" fill="#fff6dc"/><rect x="2" y="6" width="12" height="10" fill="#fff6dc"/><rect x="4" y="16" width="8" height="2" fill="#ecd9a6"/><rect x="6" y="4" width="3" height="2" fill="#5cc44a"/><rect x="10" y="9" width="3" height="3" fill="#5cc44a"/><rect x="3" y="11" width="3" height="3" fill="#5cc44a"/></svg>';

S.tab = store.get('dex-tab') || 'sobre';
