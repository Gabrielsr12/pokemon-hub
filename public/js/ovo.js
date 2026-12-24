// ---------- v98 (2026-12-23): fila de ovos, incubadoras e o ovo misterioso da beta (pedido do Gabriel, como no Pokémon GO).
// Regras no banco (migração 0065): 1 ovo por dia + 1 pela primeira vitória do dia contra um amigo; cabem 9. A incubadora do
// ninho não acaba e puxa o próximo da fila; as compradas no Market têm 3 usos (até 4 por vez) e o jogador escolhe o ovo.
// Cada passo vale para todos os ovos que estão em incubadoras. Prefixo fo-.
// Sem a 0065 (E.old) ou sem servidor, vale o ovo diário único de antes, mostrado como um ovo só no ninho.
const Egg = (() => {
  const GOAL = 20, RULES = { price: 300, uses: 3, max_inc: 4, max_eggs: 9 };
  const E = { eggs: [], incs: [], rules: RULES, next: null, total: 0, last: null, loaded: false, off: false, old: false, dayWaits: false, duelDone: true, skew: 0,
    sel: null, active: false, busy: false, armed: false, clock: 0, hatchedNow: null };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const full = () => online() && !E.old;   // a fila e as incubadoras existem
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const fmtN = n => Number(n).toLocaleString('pt-BR');
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  const nextMid = () => { const [y, m, d] = today().split('-').map(Number); return Date.UTC(y, m - 1, d + 1, 3); };   // meia-noite de Brasília (UTC-3)
  const lkey = () => 'pokehub-egg:' + (Rank.me && Rank.me.id || 'local');
  function lload(){ let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} return d && typeof d === 'object' ? d : { steps: 0, day: null, total: 0, quizAt: 0, battleAt: 0, last: null }; }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  const now = () => Date.now() + E.skew;

  const KIND = {
    dia: { n: 'Ovo do dia', d: 'Pode nascer qualquer Pokémon comum ou raro.' },
    duelo: { n: 'Ovo de duelo', d: 'Prêmio da primeira vitória do dia contra um amigo.' },
    beta: { n: 'Ovo misterioso', d: 'Comemorativo da versão beta. Ninguém na vila sabe o que dorme aí dentro.' } };
  const isReady = e => e.inc != null && e.steps >= e.goal;
  const nest = () => E.eggs.find(e => e.inc === 0);
  const at = id => E.eggs.find(e => e.inc === id);
  const inside = () => E.eggs.filter(e => e.inc != null);
  const line2 = () => E.eggs.filter(e => e.inc == null);   // esperando na fila
  const readyN = () => E.eggs.filter(isReady).length;
  // o ovo que falta menos para chocar (é o que aparece nos resumos)
  const near = () => inside().sort((a, b) => (a.goal - a.steps) - (b.goal - b.steps))[0];
  const freeInc = () => E.incs.find(i => !at(i.id));
  const pas = n => `${n} ${n === 1 ? 'passo' : 'passos'}`;

  const single = (steps, done) => { E.eggs = done ? [] : [{ id: 'ninho', kind: 'dia', steps, goal: GOAL, inc: 0 }]; E.incs = []; };
  function fromLocal(d){ single(d.steps, d.day === today()); E.next = nextMid(); E.total = d.total; E.last = d.last; E.skew = 0; }
  function setState(r){
    E.eggs = r.eggs; E.incs = r.incs; E.rules = r.rules; E.next = Date.parse(r.next_at); E.total = r.hatched; E.skew = Date.parse(r.server_now) - Date.now();
    E.dayWaits = r.day_waits; E.duelDone = r.duel_done; E.last = r.last_species ? { species: r.last_species, shiny: r.last_shiny } : null; E.loaded = true;
  }
  async function load(){
    if (!Rank.me) return false;
    const pid = Rank.me.id;
    if (online()) {
      try { const r = one(await Rank.rpc('pokehub_eggs_state', ids())); if (!Rank.me || Rank.me.id !== pid) return false; E.old = false; setState(r); }
      catch (e) {
        if (!/function|404|PGRST202/i.test(String(e.message))) { console.warn('ovo', e.message); E.off = true; paint(); return false; }
        try { const r = one(await Rank.rpc('pokehub_egg_state', ids())); if (!Rank.me || Rank.me.id !== pid) return false; E.old = true;
          single(r.steps, r.hatched_today); E.next = Date.parse(r.next_at); E.total = r.hatched; E.skew = Date.parse(r.server_now) - Date.now();
          E.last = r.last_species ? { species: r.last_species, shiny: r.last_shiny } : null; }
        catch (e2) { console.warn('ovo', e2.message); E.off = true; paint(); return false; }
      }
    } else fromLocal(lload());
    E.loaded = true; E.off = false; paint(); return true;
  }
  // soma passos na tela (o servidor já contou) e avisa quando algum ovo fica pronto
  function add(n){
    const was = readyN(); for (const e of inside()) e.steps = Math.min(e.goal, e.steps + n);
    if (readyN() > was) try { Market.toast(0, 'SEU OVO ESTÁ PRONTO PARA CHOCAR!'); } catch (e) {}
    paint();
  }
  // Captura: no servidor o gatilho já contou o passo; sem servidor conta aqui
  function thrown(server){
    if (!Rank.me) return;
    if (server) { if (E.loaded) add(1); return; }
    const d = lload(); if (d.day === today()) return;
    d.steps = Math.min(GOAL, d.steps + 1); lsave(d); E.loaded = true; single(d.steps - 1, false); add(1);
  }
  // Batalha (+5, uma a cada 30 s), Quem é? (+1 por acerto) e mapa (+1). Devolve { gained, n: ovos chocando, steps, goal, ready }
  async function step(src){
    if (!Rank.me) return null;
    let gained = 0;
    if (online()) {
      let r; try { r = one(await Rank.rpc('pokehub_egg_step', { ...ids(), p_source: src })); } catch (e) { console.warn('ovo', e.message); return null; }
      if (!r) return null;   // resposta vazia do servidor: não quebra o fim da partida
      gained = r.gained;
      if (!E.loaded || E.old || src === 'battle') await load(); else if (gained) add(gained);   // depois de um duelo pode ter chegado um ovo
    } else {
      const d = lload(), t = Date.now(), done = d.day === today(), before = d.steps;
      if (!done) {
        if (src === 'battle' && t - (d.battleAt || 0) >= 30000) { d.battleAt = t; d.steps = Math.min(GOAL, d.steps + 5); }
        if (src === 'quiz' && t - (d.quizAt || 0) >= 1500) { d.quizAt = t; d.steps = Math.min(GOAL, d.steps + 1); }
        if (src === 'walk' && t - (d.walkAt || 0) >= 5000) { if (d.walkDay !== today()) { d.walkDay = today(); d.walkN = 0; } if (d.walkN < 10) { d.walkAt = t; d.walkN++; d.steps = Math.min(GOAL, d.steps + 1); } }
      }
      lsave(d); gained = d.steps - before; E.loaded = true; single(before, done); add(gained);
    }
    const e = near(); return { gained, n: inside().length, steps: e ? e.steps : 0, goal: e ? e.goal : GOAL, ready: readyN() };
  }
  const line = (r, why) => !r.n ? `${EGG_MINI} Nenhum ovo chocando agora. <a href="#ovo">Ver a fila</a>`
    : r.ready ? `${EGG_MINI} ${r.gained ? `+${pas(r.gained)}. ` : ''}${r.ready === 1 ? 'Seu ovo está pronto!' : `${r.ready} ovos estão prontos!`} <a href="#ovo">Chocar agora</a>`
    : `${EGG_MINI} ${r.gained ? `+${pas(r.gained)} ${r.n === 1 ? 'no ovo' : `em cada um dos ${r.n} ovos`}` : `${why}: passos só a cada 30 s`} (${r.n > 1 ? 'o mais perto: ' : ''}${r.steps}/${r.goal})`;
  const hud = () => { if (!E.loaded) return ''; const n = readyN(), e = near(); return n ? (n === 1 ? ' · OVO PRONTO!' : ` · ${n} OVOS PRONTOS!`) : e ? ` · OVO ${e.steps}/${e.goal}` : ' · OVO: AMANHÃ'; };

  function pickLocal(){
    let tot = 0; const cum = [];
    for (let i = 1; i <= 1025; i++) { const r = S.byId.get(i), sp = S.species && S.species[i]; const w = r && !r[6].includes('L') && !r[6].includes('M') ? ((sp && sp.cr) || 45) + 15 : 0; tot += w; cum.push(tot); }
    const x = Math.random() * tot; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] >= x) hi = m; else lo = m + 1; }
    return lo + 1;
  }
  async function hatch(){
    const g = current(); if (E.busy || !g || !isReady(g)) return;
    E.busy = true; E.hatchedNow = null; draw(); msg('Oh? O ovo está se mexendo...');
    let r;
    try {
      if (online()) {
        r = one(await (E.old ? Rank.rpc('pokehub_egg_hatch', ids()) : Rank.rpc('pokehub_egg_open', { ...ids(), p_egg: g.id })));
        Safari.addCatch({ id: r.catch_id, species: r.species, shiny: r.shiny, nickname: null, friendship: 0, origin: g.kind === 'beta' ? 'beta' : 'ovo', caught_at: r.server_now || r.state.server_now });
      } else {
        const d = lload(); if (d.day === today() || d.steps < GOAL) throw new Error('ovo ainda nao esta pronto');
        const sp = pickLocal(), shiny = Math.random() < 1 / 128, a = Safari.localAdd(sp, shiny);
        d.steps = 0; d.day = today(); d.total++; d.last = { species: sp, shiny }; lsave(d);
        r = { species: sp, shiny, is_new: a.is_new, local: d };
      }
    } catch (e) {
      const m = String(e.message || ''); E.busy = false; Music.fx('nope');
      const ok = await load(); E.sel = null; draw();
      msg(/ja chocou|invalido/.test(m) ? 'Este ovo já chocou. Confira o seu PC.' : ok ? 'A resposta do servidor se perdeu. A tela já foi atualizada: confira se o ovo ainda está aqui.' : 'Sem conexão com o servidor. O ovo continua guardado: tente de novo.');
      return;
    }
    r.kind = g.kind; await animate(r, g);
    Market.caught({ species: r.species, shiny: r.shiny, is_new: r.is_new }, online());
    if (r.state) setState(r.state); else if (r.local) fromLocal(r.local); else { single(0, true); E.next = Date.parse(r.next_at); E.total = r.hatched; E.last = { species: r.species, shiny: r.shiny }; }
    E.hatchedNow = r; E.sel = null; E.busy = false; paint();
    const nm = Safari.nameOf(r.species), sh = r.shiny ? ' BRILHANTE' : '';
    msg(`${r.kind === 'beta' ? `Do ovo misterioso nasceu ${nm}${sh}, um LENDÁRIO! Obrigado por jogar a versão beta. Ele é só seu: não pode ser trocado.` : `Do ovo nasceu ${nm}${sh}!`} Ele foi para o PC.${r.is_new ? ' Espécie nova!' : ''}${r.uses === 0 ? ' A incubadora gastou o último uso.' : r.uses ? ` A incubadora ainda tem ${r.uses} ${r.uses === 1 ? 'uso' : 'usos'}.` : ''}`);
  }
  async function animate(r, g){
    const egg = $('#egegg'), mon = $('#egmon'), stage = $('#egstage'), name = Safari.nameOf(r.species);
    let src = S.front[r.species] || ''; if (r.shiny) { try { const sh = await getShiny(); src = sh[r.species] || src; } catch (e) {} }
    if (!reduced && E.active) {
      for (let k = 0; k < 3; k++) { Music.fx('wobble'); await egg.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-14deg)' }, { transform: 'rotate(14deg)' }, { transform: 'rotate(0)' }], { duration: 380 + k * 80 }).finished; await new Promise(z => setTimeout(z, 260)); }
      egg.innerHTML = eggSvg(2, g.kind);
      for (let k = 0; k < 4; k++) { Music.blip(660 + k * 220, .06); await egg.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(4)' }, { filter: 'brightness(1)' }], { duration: 220 - k * 30 }).finished; }
      const fl = document.createElement('div'); fl.className = 'eg-flash'; stage.appendChild(fl);
      fl.animate([{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: 0 }], { duration: g.kind === 'beta' ? 1500 : 900, fill: 'forwards' }).finished.then(() => fl.remove());
      await new Promise(z => setTimeout(z, 260));
    }
    egg.hidden = true; mon.src = src; mon.alt = name; mon.hidden = false; Music.fx(r.shiny || g.kind === 'beta' ? 'shiny' : 'catch');
    PokeAnim.attach(mon, r.species, { shiny: r.shiny, react: 'happy', delay: 700 });
    if (!reduced) mon.animate([{ transform: 'translate(-50%,-50%) scale(.1)', filter: 'brightness(6)' }, { transform: 'translate(-50%,-50%) scale(1.15)', filter: 'brightness(2)', offset: .6 }, { transform: 'translate(-50%,-50%) scale(1)', filter: 'brightness(1)' }], { duration: 600, easing: 'ease-out' });
  }

  // ----- desenho do ovo em pixels (stage 0 inteiro, 1 rachando, 2 quase abrindo; a cor muda com o tipo do ovo)
  const PAL = { dia: ['#fff6dc', '#ecd9a6', '#5cc44a', '#3f9a45'], duelo: ['#ffe9e2', '#efc0b2', '#ef4a3f', '#3d6fe0'], beta: ['#5a3fa8', '#3c2780', '#ffd34d', '#ffd34d'] };
  function eggSvg(stage, kind = 'dia'){
    const W = 16, H = 20, [c1, c2, s1, s2] = PAL[kind] || PAL.dia; let o = '', f = '';
    const R = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
    for (let y = 0; y < H; y++) {
      const t = (y + .5) / H, half = Math.max(1, Math.round(7.4 * Math.sqrt(Math.max(0, 1 - ((t - .58) / .6) ** 2)) * (t < .58 ? .72 + .28 * t / .58 : 1)));
      o += R(8 - half, y, half * 2, 1, '#1a1a1a');
      const hi = half - 1; if (hi > 0 && y > 0 && y < H - 1) f += R(8 - hi, y, hi * 2, 1, y > 14 ? c2 : c1);
    }
    // o da beta tem uma estrela dourada e pontos de luz; os outros têm manchas
    const spots = kind === 'beta' ? R(7, 6, 2, 3, s1) + R(3, 9, 10, 1, s1) + R(4, 10, 8, 1, s1) + R(5, 11, 6, 1, s1) + R(4, 12, 8, 1, s1) + R(4, 13, 3, 1, s1) + R(9, 13, 3, 1, s1) + R(7, 7, 1, 4, '#fff3b0') + R(10, 4, 1, 1, '#d9c8ff') + R(3, 15, 1, 1, '#d9c8ff') + R(12, 16, 1, 1, '#d9c8ff') + R(5, 5, 1, 2, '#b9a0f5')
      : R(6, 3, 3, 2, s1) + R(10, 8, 3, 3, s1) + R(3, 10, 3, 3, s1) + R(7, 15, 3, 2, s2) + R(5, 5, 1, 3, '#fff');
    const k = kind === 'beta' ? '#fff3b0' : '#1a1a1a';
    const crack1 = R(7, 1, 1, 2, k) + R(8, 3, 1, 2, k) + R(7, 5, 1, 1, k);
    const crack2 = crack1 + R(4, 7, 2, 1, k) + R(6, 8, 1, 2, k) + R(9, 11, 2, 1, k) + R(11, 12, 1, 2, k) + R(12, 11, 1, 1, k);
    return `<svg viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" aria-hidden="true">${o}${f}${spots}${stage >= 2 ? crack2 : stage >= 1 ? crack1 : ''}</svg>`;
  }
  const stageOf = e => isReady(e) ? 2 : e.steps >= e.goal / 2 ? 1 : 0;

  // ----- tela do ovo
  const msg = t => { $('#egmsg').textContent = t; };
  function fmt(ms){ ms = Math.max(0, ms); const h = Math.floor(ms / 3600e3), m = Math.floor(ms % 3600e3 / 60e3), s = Math.floor(ms % 60e3 / 1e3); return [h, m, s].map(v => String(v).padStart(2, '0')).join(':'); }
  // ovo no palco: o escolhido, senão um pronto, senão o do ninho
  const current = () => E.eggs.find(e => e.id === E.sel && e.inc != null) || E.eggs.find(isReady) || nest() || inside()[0] || null;
  function paint(){
    const tag = document.querySelector('#hubview .eggtag'), n = readyN(), e = near();
    if (tag) { tag.hidden = !E.loaded || !e; tag.textContent = n ? (n > 1 ? n : '!') : e ? e.steps : ''; tag.classList.toggle('ready', n > 0); }
    try { Safari.drawHud(); } catch (e) {}
    try { Town.hud(); } catch (e) {}
    shop();
    if (E.active) draw();
  }
  const say = g => !g ? (E.off ? 'Sem conexão com o servidor. Tente de novo em instantes.' : 'Nenhum ovo por aqui. Amanhã chega outro!') : isReady(g) ? 'O ovo está se mexendo! Toque em CHOCAR.'
    : g.kind === 'beta' ? `Um ovo misterioso... ele brilha no escuro. ${falt(g.goal - g.steps)} ${pas(g.goal - g.steps)}.`
    : g.steps ? `${falt(g.goal - g.steps)} ${pas(g.goal - g.steps)}. Continue jogando!` : 'Um ovo novo! Ande pela Captura e jogue partidas para chocá-lo.';
  const bar = e => `<span class="fo-bar" role="img" aria-label="${e.steps} de ${pas(e.goal)}"><i style="width:${(e.steps / e.goal * 100).toFixed(1)}%"></i></span>`;
  function incCard(i){   // i = null: a do ninho
    const e = at(i ? i.id : 0), g = e && E.busy !== true && !E.hatchedNow && current() === e;
    const name = i ? 'Incubadora' : 'Incubadora do ninho';
    return `<button type="button" class="fo-inc${e && isReady(e) ? ' ready' : ''}${g ? ' on' : ''}${e ? '' : ' empty'}" data-foinc="${i ? i.id : 0}" ${g ? 'aria-current="true"' : ''}>
      <span class="fo-art" aria-hidden="true"><img src="assets/gadgets/${i ? 'incubadora' : 'incubadora-ninho'}.png" alt="" width="96" height="96">${e ? `<span class="fo-egg">${eggSvg(stageOf(e), e.kind)}</span>` : ''}<img src="assets/gadgets/incubadora-vidro.png" alt="" width="96" height="96"></span>
      <b>${name}</b>
      ${i ? `<span class="fo-uses">${Array.from({ length: E.rules.uses }, (_, k) => `<i class="${k < i.uses ? 'on' : ''}"></i>`).join('')}<small>${i.uses} ${i.uses === 1 ? 'uso' : 'usos'}</small></span>` : '<span class="fo-uses"><small>Usos sem fim</small></span>'}
      ${e ? `${bar(e)}<small class="fo-st">${isReady(e) ? 'Pronto para chocar!' : `${KIND[e.kind].n} · ${e.steps}/${e.goal}`}</small>` : `<small class="fo-st">${i && line2().length ? 'Vazia: escolha um ovo da fila' : 'Vazia'}</small>`}</button>`;
  }
  function drawQueue(){
    const box = $('#foqueue'); box.hidden = !full() || !E.loaded; if (box.hidden) return;
    const keep = document.activeElement && box.contains(document.activeElement) ? document.activeElement : null, fk = keep && (keep.dataset.foinc != null ? `[data-foinc="${keep.dataset.foinc}"]` : keep.dataset.foput ? `[data-foput="${keep.dataset.foput}"]` : null);
    const q = line2(), fr = freeInc(), normal = E.eggs.filter(e => e.kind !== 'beta').length;
    $('#foincs').innerHTML = incCard(null) + E.incs.map(incCard).join('') + (E.incs.length < E.rules.max_inc
      ? `<a class="fo-inc fo-buy" href="#incubadoras"><span class="fo-plus" aria-hidden="true">+</span><b>Mais uma incubadora</b><small class="fo-st">${E.rules.uses} usos na loja, <span class="fo-nw">por <i class="coin" aria-hidden="true"></i>${fmtN(E.rules.price)}</span></small></a>` : '');
    $('#focount').textContent = `${normal} de ${E.rules.max_eggs} lugares`;
    $('#foline').innerHTML = q.length ? q.map((e, i) => `<li class="fo-row${e.kind === 'beta' ? ' beta' : ''}"><span class="fo-pos num">${i + 1}</span><span class="fo-mini">${eggSvg(0, e.kind)}</span>
        <span class="fo-tx"><b>${KIND[e.kind].n}</b><small>${KIND[e.kind].d}</small></span><span class="fo-goal">${pas(e.goal)}</span>
        ${fr ? `<button type="button" class="btn" data-foput="${e.id}" ${E.busy ? 'disabled' : ''}>Incubar</button>` : ''}</li>`).join('')
      : '<li class="fo-none">Nenhum ovo esperando. Os novos aparecem aqui.</li>';
    $('#fotip').textContent = normal >= E.rules.max_eggs ? `A fila está cheia${E.dayWaits ? ', e o ovo de hoje está esperando uma vaga' : ''}. Choque um ovo para abrir espaço.`
      : `${q.length && !fr ? 'O primeiro da fila entra no ninho quando ele ficar livre. Com mais incubadoras, vários ovos chocam ao mesmo tempo. ' : ''}${E.duelDone ? 'O ovo de duelo de hoje você já ganhou.' : 'Vença um duelo contra um amigo hoje para ganhar mais um ovo.'}`;
    if (fk) box.querySelector(fk)?.focus();
  }
  function draw(){
    const egg = $('#egegg'), mon = $('#egmon'), g = current(), h = E.hatchedNow;
    if (!E.busy) {
      $('#egstage').classList.toggle('beta', h ? h.kind === 'beta' : !!g && g.kind === 'beta');
      $('#egtitle').textContent = h ? 'ACABOU DE NASCER' : g ? KIND[g.kind].n.toUpperCase() : 'OVOS';
      $('#egsteps').innerHTML = g && !h ? Array.from({ length: g.goal }, (_, i) => `<i class="${i < g.steps ? 'on' : ''}"></i>`).join('') : '';
      $('#egsteps').hidden = !g || !!h; $('#egsteps').setAttribute('aria-label', g ? `${g.steps} de ${pas(g.goal)}` : '');
      $('#egcount').textContent = h ? Safari.nameOf(h.species).toUpperCase() + (h.shiny ? ' ★' : '') : g ? `${g.steps} / ${g.goal} PASSOS` : E.loaded ? 'NENHUM OVO CHOCANDO' : '';
    }
    $('#eghatch').hidden = !g || !isReady(g) || !!h; $('#eghatch').disabled = E.busy;
    $('#egmore').hidden = !h || !g || E.busy; $('#egmore').textContent = readyN() ? 'Chocar outro ovo' : 'Ver o próximo ovo';
    $('#egnext').textContent = E.next && !E.dayWaits ? `PRÓXIMO OVO DO DIA EM ${fmt(E.next - now())}` : '';
    $('#egstage').classList.toggle('ready', !!g && isReady(g) && !E.busy && !h);
    if (!E.busy && !h) {
      egg.hidden = !g; mon.hidden = true;
      if (g) { egg.innerHTML = eggSvg(stageOf(g), g.kind); egg.setAttribute('aria-label', `${KIND[g.kind].n}, ${g.steps} de ${pas(g.goal)}`); }
      else if (E.last) { const L = E.last; mon.hidden = false; mon.src = (L.shiny && S.shiny[L.species]) || S.front[L.species] || ''; mon.alt = Safari.nameOf(L.species); }
    }
    const L = E.last;
    $('#eglast').innerHTML = E.total ? `<b>OVOS CHOCADOS: ${E.total}</b>${L ? `<span>Último: ${esc(Safari.nameOf(L.species))}${L.shiny ? ' ★ brilhante' : ''}</span>` : ''}<button class="btn" data-go="pc">Abrir PC</button>` : '';
    drawQueue();
  }
  const show = id => { E.sel = id; E.hatchedNow = null; draw(); msg(say(current())); };
  async function put(id){
    const i = freeInc(); if (!i || E.busy) return;
    E.busy = true; draw();
    try { const r = one(await Rank.rpc('pokehub_egg_incubate', { ...ids(), p_egg: id, p_inc: i.id })); E.busy = false; setState(r); Music.fx('item'); paint(); show(id); $('#egstage').scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }); }
    catch (e) { E.busy = false; Music.fx('nope'); const ok = await load(); draw(); msg(ok ? 'A fila mudou e foi atualizada. Confira e tente de novo.' : 'Sem conexão com o servidor. Tente de novo em instantes.'); }
  }
  $('#eghatch').addEventListener('click', hatch);
  $('#egmore').addEventListener('click', () => show(null));
  $('#egegg').addEventListener('click', () => {
    const g = current(); if (E.busy || !g) return;
    if (isReady(g)) { hatch(); return; }
    Music.fx('wobble'); if (!reduced) $('#egegg').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-8deg)' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(0)' }], { duration: 400 });
    msg(g.kind === 'beta' ? 'Uma luz dourada piscou lá dentro. O que será que vai nascer?' : g.steps >= g.goal / 2 ? 'Dá para ouvir barulhos lá dentro! Falta pouco.' : 'Parece que vai demorar um pouco para chocar.');
  });
  document.querySelector('#eggview').addEventListener('click', e => {
    const b = e.target.closest('[data-go]'); if (b) { location.hash = b.dataset.go; return; }
    if (E.busy) return;
    const p = e.target.closest('[data-foput]'); if (p) { put(+p.dataset.foput); return; }
    const c = e.target.closest('[data-foinc]'); if (!c) return;
    const g = at(+c.dataset.foinc);
    if (g) { Music.blip(560, .04); show(g.id); $('#egstage').scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }); }
    else { Music.fx('nope'); msg(line2().length ? 'Esta incubadora está vazia. Toque em Incubar num ovo da fila.' : 'Esta incubadora está vazia, e a fila também. Ela espera o próximo ovo sem gastar usos.'); }
  });

  // ----- Market: prateleira das incubadoras
  function shop(text){
    const box = $('#mkinc'); if (!box || $('#marketview').hidden) return;
    box.closest('.mk-store').hidden = !full() || !E.loaded; if (!full() || !E.loaded) return;
    const p = E.rules.price, n = E.incs.length, max = n >= E.rules.max_inc, coins = Market.coins, short = !max && coins != null && coins < p, uses = E.incs.reduce((a, i) => a + i.uses, 0);
    const had = document.activeElement && document.activeElement.matches('[data-fobuy]');
    box.innerHTML = `<div class="fo-shop"><span class="fo-art" aria-hidden="true"><img src="assets/gadgets/incubadora.png" alt="" width="96" height="96"><span class="fo-egg">${eggSvg(0)}</span><img src="assets/gadgets/incubadora-vidro.png" alt="" width="96" height="96"></span>
      <div class="fo-shoptx"><h3>INCUBADORA</h3><p>Choca mais um ovo da fila ao mesmo tempo. Cada ovo que nasce gasta 1 uso, e depois de ${E.rules.uses} ela some.</p>
        <div class="mk-price"><i class="coin" aria-hidden="true"></i>${fmtN(p)} <small>${E.rules.uses} USOS</small></div>
        <div class="mk-own">VOCÊ TEM: ${n} de ${E.rules.max_inc}${n ? ` · ${uses} ${uses === 1 ? 'uso' : 'usos'} no total` : ''}</div></div>
      <div class="fo-shopbt"><button type="button" class="btn primary mk-buy${E.armed ? ' armed' : ''}" data-fobuy ${max || short || coins == null || E.busy ? 'disabled' : ''}>${max ? `Limite de ${E.rules.max_inc}` : E.armed ? 'Confirmar compra' : short ? `Faltam <i class="coin" aria-hidden="true"></i>${fmtN(p - coins)}` : `Comprar por <i class="coin" aria-hidden="true"></i>${fmtN(p)}`}</button>
        <a class="es-go" href="#ovo">Ver meus ovos</a></div>
      <p class="fo-shopmsg" aria-live="polite">${text || ''}</p></div>`;
    if (had) box.querySelector('[data-fobuy]')?.focus();
  }
  const mkmsg = t => { $('#mkmsg').textContent = t; shop(t); };
  async function buy(){
    if (E.busy) return; const p = E.rules.price;
    if (!E.armed) { E.armed = true; Music.blip(520, .05); mkmsg(`Comprar 1 incubadora por ${fmtN(p)} PokéMoedas? Toque em "Confirmar compra" para fechar.`); return; }
    E.armed = false; E.busy = true; mkmsg('Registrando a compra...');
    try {
      const r = one(await Rank.rpc('pokehub_incubator_buy', { ...ids(), p_have: E.incs.length }));
      E.busy = false; setState(r.state); Market.setCoins(r.coins); Music.fx('item');
      mkmsg(line2().length ? 'A incubadora já está em Ovos. Abra a fila e escolha um ovo para ela.' : 'A incubadora já está em Ovos, esperando o próximo ovo. Vazia, ela não gasta usos.');
    } catch (e) {
      const m = String(e.message || ''); Music.fx('nope');
      if (/insuficientes/.test(m)) { E.busy = false; await Market.load(); mkmsg('PokéMoedas insuficientes.'); }
      else if (/limite/.test(m)) { E.busy = false; await load(); mkmsg(`Dá para ter até ${E.rules.max_inc} incubadoras ao mesmo tempo.`); }
      else if (/mudou/.test(m)) { E.busy = false; await load(); mkmsg('O número de incubadoras mudou em outro aparelho. A vitrine foi atualizada.'); }
      else { const t = await Market.unsure(e, load); E.busy = false; mkmsg(t); }
    }
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-fobuy]'); if (b && !b.disabled) buy(); });
  function goShop(){ E.armed = false; const s = $('#mkinc').closest('.mk-store'); load().then(() => { shop(); if (!s.hidden) s.scrollIntoView({ block: 'center', behavior: 'auto' }); }); }

  async function enter(){
    E.active = true; E.hatchedNow = null; E.sel = null; draw(); msg(E.loaded ? say(current()) : 'Carregando os ovos...');
    await load(); if (!E.active) return; draw();
    if (!E.hatchedNow && !E.busy) msg(say(current()));
    betaSeen();
    clearInterval(E.clock); E.clock = setInterval(() => {
      if (!E.active || E.busy) return;
      if (E.next && E.next - now() <= 0 && !E.reloading && !E.off) { E.reloading = true; load().finally(() => { E.reloading = false; if (E.active && !E.hatchedNow) msg('Chegou um ovo novo!'); }); }
      if (E.next && !E.dayWaits) $('#egnext').textContent = `PRÓXIMO OVO DO DIA EM ${fmt(E.next - now())}`;
    }, 1000);
  }
  function leave(){ E.active = false; clearInterval(E.clock); }
  // sininho: o ovo da beta que ainda não foi visto neste aparelho
  const bkey = () => 'pokehub-ovobeta:' + (Rank.me && Rank.me.id);
  const betaSeen = () => { if (E.eggs.some(e => e.kind === 'beta')) store.set(bkey(), '1'); };
  const betaNew = () => !!Rank.me && E.eggs.some(e => e.kind === 'beta') && !store.get(bkey());
  Rank.onProfile(() => { E.loaded = false; E.old = false; E.armed = false; E.eggs = []; E.incs = []; E.last = null; E.total = 0; E.sel = null; load(); });
  if (Rank.me) setTimeout(load, 800);
  return { load, step, thrown, hatch, enter, leave, line, hud, eggSvg, shop, goShop, betaNew, betaSeen, disarm(){ E.armed = false; }, get ready(){ return readyN(); } };
})();
const EGG_MINI = '<svg class="eggmini" viewBox="0 0 16 20" shape-rendering="crispEdges" aria-hidden="true"><rect x="5" y="0" width="6" height="2" fill="#1a1a1a"/><rect x="3" y="2" width="10" height="3" fill="#1a1a1a"/><rect x="1" y="5" width="14" height="12" fill="#1a1a1a"/><rect x="3" y="17" width="10" height="3" fill="#1a1a1a"/><rect x="5" y="1" width="6" height="2" fill="#fff6dc"/><rect x="4" y="3" width="8" height="3" fill="#fff6dc"/><rect x="2" y="6" width="12" height="10" fill="#fff6dc"/><rect x="4" y="16" width="8" height="2" fill="#ecd9a6"/><rect x="6" y="4" width="3" height="2" fill="#5cc44a"/><rect x="10" y="9" width="3" height="3" fill="#5cc44a"/><rect x="3" y="11" width="3" height="3" fill="#5cc44a"/></svg>';

S.tab = store.get('dex-tab') || 'sobre';
