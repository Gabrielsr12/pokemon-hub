// ---------- v43 (2026-12-19): Escavação e fósseis (#escavacao). Ideia das escavações subterrâneas de Sinnoh e dos fósseis de todas
// as regiões, com regras próprias. O servidor esconde os tesouros (migração 0037: 3 escavações por dia, 20 s no mínimo);
// o site desenha a parede de pedra, as ferramentas e a estabilidade. No Laboratório, o fóssil revive como Pokémon de nível 20.
const Dig = (() => {
  const COLS = 12, ROWS = 8, STAB = 46, MIN_MS = 21000;
  const IMG = slug => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${slug}.png`;
  const FOSSIL = { 'helix-fossil': ['Fóssil Hélix', 138], 'dome-fossil': ['Fóssil Domo', 140], 'old-amber': ['Âmbar Antigo', 142], 'root-fossil': ['Fóssil Raiz', 345],
    'claw-fossil': ['Fóssil Garra', 347], 'skull-fossil': ['Fóssil Crânio', 408], 'armor-fossil': ['Fóssil Armadura', 410], 'cover-fossil': ['Fóssil Casco', 564],
    'plume-fossil': ['Fóssil Pluma', 566], 'jaw-fossil': ['Fóssil Mandíbula', 696], 'sail-fossil': ['Fóssil Vela', 698] };
  const TREAS = { nugget: 'Pepita', 'big-pearl': 'Pérola Grande', 'rare-bone': 'Osso Raro', 'star-piece': 'Pedaço de Estrela', pearl: 'Pérola', stardust: 'Pó Estelar', 'heart-scale': 'Escama Coração' };
  const STONES = () => (typeof EvoItems !== 'undefined' && EvoItems.STONES) || {};
  const nameOf = it => it.k === 'fossil' ? FOSSIL[it.code][0] : it.k === 'stone' ? (STONES()[it.code] || it.code) : (TREAS[it.code] || it.code);
  const TOOLS = { brush: { n: 'Pincel', d: 'Tira 1 camada de uma casa. Gasta pouco a parede.', cost: 1 }, hammer: { n: 'Martelo', d: 'Tira 2 camadas da casa e 1 das vizinhas. Abala mais a parede.', cost: 3 } };
  const K = { phase: 'lobby', st: null, run: null, tool: 'hammer', busy: false, active: false };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const body = () => $('#dgbody');
  const say = t => { const m = $('#dgmsg'); if (m) m.innerHTML = t; };
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  const lkey = () => 'pokehub-escavacao:' + (Rank.me && Rank.me.id || 'local');

  // ----- estado
  function lload(){ let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} d = d && typeof d === 'object' ? d : {}; if (d.day !== today()) Object.assign(d, { day: today(), digs: 0 }); return d; }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  async function load(){
    if (online()) { try { K.st = one(await Rank.rpc('pokehub_dig_state', ids())); } catch (e) { console.warn('escavacao', e.message); K.st = null; } }
    if (!K.st) { const d = lload(); K.st = { local: true, digs_today: d.digs, day_limit: 3, fossils: [] }; }
    hud();
  }
  function hud(){
    const s = K.st || { digs_today: 0, day_limit: 3, fossils: [] };
    $('#dgday').textContent = `HOJE ${s.digs_today}/${s.day_limit}`;
    $('#dgfos').innerHTML = `Fósseis <b>${(s.fossils || []).reduce((a, f) => a + f.qty, 0)}</b>`;
  }

  // ----- saguão: entrada da caverna e o Laboratório de fósseis
  function lobby(){
    K.phase = 'lobby';
    const s = K.st, left = s.day_limit - s.digs_today;
    body().innerHTML = `<div class="dg-lobby">
      <section class="dg-cave"><div class="dg-cave-art" aria-hidden="true">${['helix-fossil', 'nugget', 'thunder-stone', 'old-amber', 'star-piece'].map((c, i) => `<img src="${IMG(c)}" alt="" style="--i:${i}">`).join('')}</div>
        <div class="dg-cave-txt"><h3>Caverna da Vila Aurora</h3><p>Escolha a ferramenta e quebre a parede para achar <b>fósseis</b>, <b>pedras de evolução</b> e <b>tesouros</b> que valem PokéMoedas. Cuidado: cada golpe abala a parede, e se ela desabar a escavação acaba!</p>
        <button type="button" class="btn primary" id="dgstart" ${left > 0 ? '' : 'disabled'}>${left > 0 ? 'ESCAVAR' : 'As escavações de hoje acabaram'}</button>
        <small>${left > 0 ? `${falt(left)} ${left} escavaç${left === 1 ? 'ão' : 'ões'} hoje.` : 'Volte amanhã: são 3 por dia.'}</small></div></section>
      ${lab()}</div>`;
    say(s.local ? 'Sem conexão: os tesouros viram PokéMoedas, mas fósseis e pedras só ficam guardados com a conta conectada.' : '');
  }
  function lab(){
    const F = (K.st.fossils || []).slice().sort((a, b) => (b.qty > 0) - (a.qty > 0));
    return `<section class="dg-lab"><h3>LABORATÓRIO DE FÓSSEIS</h3>
      ${F.length ? `<div class="dg-fl">${F.map(f => { const [n, sp] = FOSSIL[f.code] || [f.code, f.species]; return `<div class="dg-f${f.qty ? '' : ' off'}">
        <img class="dg-fi" src="${IMG(f.code)}" alt=""><span class="dg-arrow" aria-hidden="true">→</span><img class="dg-fp" src="${S.front[sp] || ''}" alt="${esc(Safari.nameOf(sp))}">
        <span class="dg-fn"><b>${esc(n)}</b><small>${esc(Safari.nameOf(sp))} · ${f.qty ? `${f.qty} guardado${f.qty > 1 ? 's' : ''}` : 'nenhum guardado'}${f.revived ? ` · ${f.revived} revivido${f.revived > 1 ? 's' : ''}` : ''}</small></span>
        <button type="button" class="btn" data-revive="${f.code}" ${f.qty ? '' : 'disabled'}>Reviver</button></div>`; }).join('')}</div>`
        : '<p class="dg-empty">Você ainda não tem fósseis. Ache um na caverna e o cientista revive o Pokémon para o seu PC!</p>'}
      <p class="dg-tip">Há 11 fósseis diferentes, de Omanyte a Amaura. O Pokémon revivido chega no nível 20 (1 em 64 é brilhante).</p></section>`;
  }

  // ----- a parede
  function makeLayers(){
    const L = new Array(COLS * ROWS);
    const seed = [Math.random() * 6, Math.random() * 6];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const n = Math.sin(x * .9 + seed[0]) + Math.cos(y * 1.1 + seed[1]) + Math.random() * 1.2;
      L[y * COLS + x] = n > 1.3 ? 3 : n > .2 ? 2 : 1 + (Math.random() < .5 ? 1 : 0);
    }
    return L;
  }
  function localItems(){
    const out = [], used = new Set(), pick = (fossilOk) => {
      const r = Math.random();
      if (fossilOk && r < .3) { const c = Object.keys(FOSSIL)[Math.floor(Math.random() * 11)]; return { k: 'fossil', code: c, w: 3, h: 3, v: 0 }; }
      if (r < .55) { const c = Object.keys(STONES()).filter(k => k !== 'linking-cord')[Math.floor(Math.random() * 10)] || 'fire-stone'; return { k: 'stone', code: c, w: 2, h: 2, v: 0 }; }
      const T = [['nugget', 2, 2, 150], ['big-pearl', 2, 2, 100], ['rare-bone', 3, 1, 120], ['star-piece', 1, 1, 60], ['pearl', 1, 1, 40], ['stardust', 1, 1, 30], ['heart-scale', 1, 1, 25]][Math.floor(Math.random() * 7)];
      return { k: 'coin', code: T[0], w: T[1], h: T[2], v: T[3] }; };
    let fos = false; const n = 3 + (Math.random() < .5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const it = pick(!fos);
      for (let t = 0; t < 60; t++) {
        const x = Math.floor(Math.random() * (13 - it.w)), y = Math.floor(Math.random() * (9 - it.h)); let ok = true;
        for (let a = 0; a < it.w; a++) for (let b = 0; b < it.h; b++) if (used.has((y + b) * COLS + x + a)) ok = false;
        if (ok) { for (let a = 0; a < it.w; a++) for (let b = 0; b < it.h; b++) used.add((y + b) * COLS + x + a); out.push({ ...it, x, y }); if (it.k === 'fossil') fos = true; break; }
      }
    }
    return out;
  }
  async function start(){
    if (K.busy) return; K.busy = true; $('#dgstart').disabled = true;
    try {
      let items = null;
      if (!K.st.local) {
        try { const r = one(await Rank.rpc('pokehub_dig_start', ids())); items = r.items; K.st = r; hud(); }
        catch (e) { Music.fx('nope'); say(/limite/.test(e.message) ? 'As escavações de hoje acabaram. Volte amanhã!' : 'Sem conexão com o servidor. Tente de novo.'); $('#dgstart').disabled = false; return; }
      } else { const d = lload(); d.digs++; lsave(d); K.st.digs_today = d.digs; hud(); items = localItems(); }
      K.run = { items, L: makeLayers(), stab: STAB, found: new Set(), t0: Date.now(), hits: 0 };
      K.phase = 'dig'; Music.fx('pop');
      wall(); say('Toque nas pedras para cavar. Os achados estão escondidos em algum lugar da parede!');
    } finally { K.busy = false; }
  }
  function wall(){
    const r = K.run;
    body().innerHTML = `<div class="dg-dig">
      <div class="dg-bar"><span>PAREDE</span><div class="dg-stab" id="dgstab"><i></i></div><b class="num" id="dgstabn"></b></div>
      <div class="dg-wall" id="dgwall" style="--cols:${COLS};--rows:${ROWS}">
        <div class="dg-items">${r.items.map((it, i) => `<div class="dg-it k-${it.k}" id="dgit${i}" style="left:${it.x / COLS * 100}%;top:${it.y / ROWS * 100}%;width:${it.w / COLS * 100}%;height:${it.h / ROWS * 100}%"><img src="${IMG(it.code)}" alt="${esc(nameOf(it))}"></div>`).join('')}</div>
        <div class="dg-rocks" id="dgrocks">${r.L.map((l, i) => `<button type="button" class="dg-c l${l}" data-c="${i}" aria-label="Pedra"></button>`).join('')}</div>
        <div class="dg-crack" id="dgcrack" aria-hidden="true"></div>
      </div>
      <div class="dg-tools">${Object.entries(TOOLS).map(([k, t]) => `<button type="button" class="dg-tool${K.tool === k ? ' on' : ''}" data-tool="${k}"><i class="dg-ti ${k}" aria-hidden="true"></i><b>${t.n}</b><small>${t.d}</small></button>`).join('')}</div>
      <div class="dg-found" id="dgfound"></div>
      <div class="dg-end"><button type="button" class="btn" id="dgstop">Parar e levar o que achei</button></div></div>`;
    paint();
  }
  function paint(){
    const r = K.run; if (!r || !$('#dgstab')) return;
    $('#dgstab i').style.width = Math.max(0, r.stab / STAB * 100) + '%';
    $('#dgstab').classList.toggle('low', r.stab <= STAB * .3);
    $('#dgstabn').textContent = Math.max(0, r.stab);
    $('#dgcrack').style.opacity = Math.max(0, 1 - r.stab / STAB * 1.4).toFixed(2);
    $('#dgfound').innerHTML = r.items.map((it, i) => `<span class="dg-chip${r.found.has(i) ? ' on' : ''}"><img src="${IMG(it.code)}" alt="">${r.found.has(i) ? esc(nameOf(it)) : '???'}</span>`).join('');
  }
  function covered(it){ const r = K.run; for (let a = 0; a < it.w; a++) for (let b = 0; b < it.h; b++) if (r.L[(it.y + b) * COLS + it.x + a] > 0) return true; return false; }
  function hitCell(i){
    const r = K.run; if (!r || K.phase !== 'dig' || K.busy) return;
    const t = TOOLS[K.tool], x = i % COLS, y = Math.floor(i / COLS);
    if (r.L[i] <= 0 && K.tool === 'brush') return;
    const dec = (j, n) => { if (j < 0 || j >= r.L.length) return; r.L[j] = Math.max(0, r.L[j] - n); const el = $(`[data-c="${j}"]`); if (el) el.className = 'dg-c l' + r.L[j]; };
    dec(i, K.tool === 'hammer' ? 2 : 1);
    if (K.tool === 'hammer') { if (x > 0) dec(i - 1, 1); if (x < COLS - 1) dec(i + 1, 1); if (y > 0) dec(i - COLS, 1); if (y < ROWS - 1) dec(i + COLS, 1); }
    r.stab -= t.cost; r.hits++;
    const w = $('#dgwall'); w.classList.remove('shake', 'shake2'); void w.offsetWidth; w.classList.add(K.tool === 'hammer' ? 'shake2' : 'shake');
    Music.blip(K.tool === 'hammer' ? 160 + Math.random() * 40 : 520 + Math.random() * 80, .04);
    r.items.forEach((it, k) => { if (!r.found.has(k) && !covered(it)) { r.found.add(k); const el = $('#dgit' + k); if (el) el.classList.add('got'); Music.fx('catch'); say(`Você achou: <b>${esc(nameOf(it))}</b>!`); } });
    paint();
    if (r.found.size === r.items.length) { say('Você achou tudo o que tinha nesta parede!'); return finish('all'); }
    if (r.stab <= 0) { say('<b>A parede desabou!</b> Você fica só com o que já estava totalmente à mostra.'); w.classList.add('fall'); Music.fx('nope'); return finish('fall'); }
  }
  async function finish(why){
    const r = K.run; if (!r || K.phase !== 'dig') return; K.phase = 'judge';
    $('#dgstop').disabled = true;
    const wait = MIN_MS - (Date.now() - r.t0);
    if (wait > 0) { say((why === 'fall' ? '<b>A parede desabou!</b> ' : why === 'all' ? 'Você achou tudo! ' : '') + 'Limpando os achados...'); await new Promise(z => setTimeout(z, wait)); }
    if (K.run !== r) return;
    const found = [...r.found];
    let res = null;
    if (!K.st.local) { res = await Market.settle('pokehub_dig_end', { p_found: found }); if (!res.lost) K.st = res; }
    if (!res) { const got = found.map(i => ({ ...r.items[i], i })), c = got.reduce((a, it) => a + (it.k === 'coin' ? it.v : 0), 0); if (c) Market.credit(c, null); res = { got, coins_gained: c, local: true }; }
    else {
      if (res.coins_gained) Market.credit(res.coins_gained, res.coins);
      if ((res.got || []).some(it => it.k === 'stone') && typeof EvoItems !== 'undefined') try { EvoItems.load(); } catch (e) {}
    }
    hud(); result(res, why);
  }
  function result(res, why){
    K.phase = 'result';
    const got = res.got || [];
    const why2 = res.note || (res.reason === 'rapido' ? 'Escavação rápida demais: não valeu.' : res.reason === 'sem_escavacao' ? 'Esta escavação não estava mais aberta no servidor.' : '');
    Pop.open('dgres', `<h2 class="rw-h">${why === 'fall' ? 'A PAREDE DESABOU!' : 'ESCAVAÇÃO CONCLUÍDA'}</h2>
      <p class="rw-sub">${why2 || (got.length ? `Você levou ${got.length} achado${got.length > 1 ? 's' : ''}:` : 'Desta vez não deu para tirar nada inteiro da parede.')}</p>
      ${got.length && !why2 ? `<ul class="dg-got">${got.map(it => `<li><img src="${IMG(it.code)}" alt=""><span><b>${esc(nameOf(it))}</b><small>${it.k === 'fossil' ? (res.local ? 'Só fica guardado com a conta conectada' : `Leve ao Laboratório para reviver ${esc(Safari.nameOf(FOSSIL[it.code][1]))}`) : it.k === 'stone' ? (it.as_coins ? 'Bolsa cheia: virou 250 PokéMoedas' : res.local ? 'Só fica guardada com a conta conectada' : 'Foi para a sua bolsa de pedras') : `+${it.v} PokéMoedas`}</small></span></li>`).join('')}</ul>` : ''}
      ${res.coins_gained ? `<p class="dg-coins"><i class="coin" aria-hidden="true"></i> +${res.coins_gained} PokéMoedas</p>` : ''}`, 'Resultado da escavação');
    Music.fx(got.length ? 'catch' : 'pop');
    K.run = null; lobby();
  }
  async function revive(code){
    if (K.busy || K.st.local) { if (K.st.local) say('Reviver fósseis precisa da conta conectada.'); return; }
    K.busy = true;
    try {
      let r; try { r = one(await Rank.rpc('pokehub_fossil_revive', { ...ids(), p_code: code })); } catch (e) { Music.fx('nope'); say('Não deu para reviver agora. Tente de novo.'); return; }
      K.st = r; hud(); lobby();
      Music.fx('catch'); if (typeof FX !== 'undefined' && FX.confetti) try { FX.confetti(); } catch (e) {}
      Pop.open('dgrev', `<h2 class="rw-h">O FÓSSIL REVIVEU!</h2><div class="dg-rev"><img src="${(r.shiny && S.shiny && S.shiny[r.species]) || S.front[r.species] || ''}" alt=""></div>
        <p class="rw-sub"><b>${esc(Safari.nameOf(r.species))}</b>${r.shiny ? ' ★ brilhante!' : ''} voltou à vida e foi para o seu PC no nível ${r.level}.</p>`, 'Fóssil revivido');
      try { await Safari.load(); } catch (e) {}
    } finally { K.busy = false; }
  }

  // ----- eventos
  $('#dgbody').addEventListener('click', e => {
    const t = e.target;
    const c = t.closest('[data-c]'); if (c) { hitCell(+c.dataset.c); return; }
    const tl = t.closest('[data-tool]'); if (tl) { K.tool = tl.dataset.tool; document.querySelectorAll('.dg-tool').forEach(b => b.classList.toggle('on', b.dataset.tool === K.tool)); Music.blip(990, .03); return; }
    if (t.closest('#dgstart')) { start(); return; }
    if (t.closest('#dgstop')) {
      const r = K.run; if (!r || K.phase !== 'dig') return;
      Quit.ask('Parar de cavar?', `A escavação de hoje já foi gasta. ${r.found.size ? `Você leva o que já achou (${r.found.size} de ${r.items.length}).` : 'Você ainda não achou nada.'}`, 'Parar', () => { if (K.run === r) finish('stop'); }); return;
    }
    const rv = t.closest('[data-revive]'); if (rv && !rv.disabled) { revive(rv.dataset.revive); return; }
  });
  $('#dgfos').addEventListener('click', () => { if (K.phase === 'lobby') { const el = $('.dg-lab'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });

  async function enter(){
    K.active = true;
    if (K.phase === 'dig' || K.phase === 'judge') return;
    body().innerHTML = '<div class="rnote">Acendendo a lanterna...</div>';
    await Promise.all([Safari.loaded ? null : Safari.load(), load()]);
    if (K.active && K.phase !== 'dig') lobby();
  }
  function leave(){
    if (!K.active) return; K.active = false;
    if (K.phase === 'dig') { K.run = null; K.phase = 'lobby'; say('A escavação foi abandonada.'); }
  }
  Rank.onProfile(() => { K.st = null; K.run = null; K.phase = 'lobby'; });
  return { enter, leave, load, get phase(){ return K.phase; }, _k: K, hitCell, finish };
})();
