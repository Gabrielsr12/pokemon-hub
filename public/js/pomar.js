// ---------- v67 (2026-12-21): Pomar de Frutas (#pomar). Minijogo com regras próprias: 6 canteiros para plantar frutas,
// regar 1 vez em cada fase (semente, broto, muda, flor) e colher. Cada rega rende +1 fruta. As frutas viram doces, PokéMoedas
// ou, a Oran e a Sitrus, itens da bolsa de batalha. O tempo corre no servidor (migração 0047), mesmo com o site fechado.
const Orchard = (() => {
  const SLOTS = 6, PX = 32, SC = 4;
  const BERRY = {
    oran: { n: 'Fruta Oran', min: 120, price: 6, c: '#3f7fe0', d: '#22489a', fl: '#bfe0ff', bag: true },
    pecha: { n: 'Fruta Pecha', min: 180, price: 8, c: '#ff9ec0', d: '#c0567e', fl: '#ffe0ec' },
    rawst: { n: 'Fruta Rawst', min: 240, price: 10, c: '#b8f0ff', d: '#3a8aa8', fl: '#e0ffe8' },
    sitrus: { n: 'Fruta Sitrus', min: 360, price: 18, c: '#ffd34d', d: '#b8861a', fl: '#fff3b0', bag: true },
    lum: { n: 'Fruta Lum', min: 480, price: 30, c: '#9be34f', d: '#4f8a1a', fl: '#f0ffd0' },
  };
  const STAGE = ['Semente', 'Broto', 'Muda', 'Flor', 'Frutos!'];
  const ITEM = k => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${k}-berry.png`;
  const K = { st: null, busy: false, active: false, timer: 0, skew: 0, pick: null };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const body = () => $('#pmbody');
  const say = t => { const m = $('#pmmsg'); if (m) m.innerHTML = t; };
  const lkey = () => 'pokehub-pomar:' + (Rank.me && Rank.me.id || 'local');
  const now = () => Date.now() + K.skew;
  const stageOf = p => Math.min(4, Math.floor((now() - Date.parse(p.planted_at)) / 60000 * 4 / BERRY[p.berry].min));
  const yieldOf = p => 2 + [0, 1, 2, 3].reduce((a, i) => a + ((p.watered >> i) & 1), 0);
  const fmt = ms => { const m = Math.max(0, Math.ceil(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`; };

  // ----- servidor ou, sem conexão, o mesmo jogo guardado no aparelho
  function lload(){ let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} d = d && typeof d === 'object' ? d : {}; d.plots = d.plots || []; d.berries = d.berries || {}; d.harvested = d.harvested || 0; return d; }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  const err = m => { const e = new Error(m); throw e; };
  const LOCAL = {
    pokehub_orchard_state: () => null,
    pokehub_orchard_plant(d, a){ if (d.plots.some(p => p.slot === a.p_slot)) err('canteiro ocupado'); d.plots.push({ slot: a.p_slot, berry: a.p_berry, planted_at: new Date().toISOString(), watered: 0 }); },
    pokehub_orchard_water(d, a){ const p = d.plots.find(x => x.slot === a.p_slot); if (!p) err('canteiro vazio'); const s = stageOf(p); if (s >= 4) err('ja deu frutos'); if ((p.watered >> s) & 1) err('ja regado'); p.watered |= 1 << s; },
    pokehub_orchard_harvest(d, a){ const p = d.plots.find(x => x.slot === a.p_slot); if (!p) err('canteiro vazio'); if (stageOf(p) < 4) err('ainda crescendo'); const n = yieldOf(p); d.plots = d.plots.filter(x => x !== p); d.berries[p.berry] = Math.min(999, (d.berries[p.berry] || 0) + n); d.harvested += n; return { got: n, berry: p.berry }; },
    pokehub_orchard_use(d, a){
      const q = a.p_mode === 'doce' ? a.p_qty * 3 : a.p_qty; if ((d.berries[a.p_berry] || 0) < q) err('frutas insuficientes');
      if (a.p_mode === 'bolsa') err('bolsa precisa da conta');
      let extra = { mode: a.p_mode, used: q, made: 0, coins_gained: 0 };
      if (a.p_mode === 'doce') { Safari.localCandy(a.p_qty); extra.made = a.p_qty; }
      else { extra.coins_gained = q * BERRY[a.p_berry].price; Market.credit(extra.coins_gained, null); }
      d.berries[a.p_berry] -= q; return extra;
    },
  };
  async function call(fn, args){
    if (online()) { const r = one(await Rank.rpc(fn, { ...ids(), ...(args || {}) })); setSt(r); return r; }
    const d = lload(), extra = LOCAL[fn](d, args || {}) || {}; lsave(d);
    const r = { local: true, server_now: new Date().toISOString(), plots: d.plots.map(p => ({ ...p })), berries: d.berries, harvested: d.harvested, ...extra };
    setSt(r); return r;
  }
  function setSt(r){ if (!r) return; K.st = r; if (r.server_now) K.skew = Date.parse(r.server_now) - Date.now(); }
  async function load(){
    try { await call('pokehub_orchard_state'); } catch (e) { console.warn('pomar', e.message); if (!K.st) { const d = lload(); setSt({ local: true, plots: d.plots, berries: d.berries, harvested: d.harvested }); } }
    hud();
  }
  function hud(){ const s = K.st || {}; $('#pmhv').innerHTML = `Colhidas <b>${s.harvested || 0}</b>`; }

  // ----- tela
  function render(){
    const s = K.st; if (!s) return;
    const plots = Array.from({ length: SLOTS }, (_, i) => s.plots.find(p => p.slot === i) || null);
    body().innerHTML = `<div class="pm-wrap">
      <section class="pm-garden">${plots.map((p, i) => plot(p, i)).join('')}</section>
      <section class="pm-box"><h3>FRUTEIRA</h3>${fruits()}</section></div>`;
    plots.forEach((p, i) => draw($('#pmc' + i), p));
    say(s.local ? 'Sem conexão: o pomar fica guardado só neste aparelho e a bolsa de batalha precisa da conta conectada.' : '');
  }
  function plot(p, i){
    if (!p) return `<div class="pm-plot empty"><canvas id="pmc${i}" width="${PX * SC}" height="${PX * SC}" aria-hidden="true"></canvas>
      <b>Canteiro ${i + 1}</b><small>Vazio</small><button type="button" class="btn primary" data-plant="${i}">Plantar</button></div>`;
    const B = BERRY[p.berry], st = stageOf(p), wet = st < 4 && ((p.watered >> st) & 1);
    const left = Date.parse(p.planted_at) + B.min * 60000 - now();
    const next = st < 4 ? Date.parse(p.planted_at) + (st + 1) * B.min * 15000 - now() : 0;
    return `<div class="pm-plot${st >= 4 ? ' ripe' : ''}"><canvas id="pmc${i}" width="${PX * SC}" height="${PX * SC}" aria-label="${esc(B.n)}: ${STAGE[st]}"></canvas>
      <b>${esc(B.n)}</b><small>${STAGE[st]} · <span class="pm-drops">${[0, 1, 2, 3].map(k => `<i class="${(p.watered >> k) & 1 ? 'on' : ''}"></i>`).join('')}</span></small>
      ${st >= 4 ? `<button type="button" class="btn primary" data-harvest="${i}">Colher ${yieldOf(p)}</button>`
        : `<small class="pm-time" data-left="${i}">Frutos em ${fmt(left)}</small>
           <button type="button" class="btn pm-water" data-water="${i}" ${wet ? 'disabled' : ''}>${wet ? 'Regado' : 'Regar'}</button>`}
      ${st < 4 && wet ? `<small class="pm-next">Próxima fase em ${fmt(next)}</small>` : ''}</div>`;
  }
  function fruits(){
    const b = K.st.berries || {}, list = Object.keys(BERRY).filter(k => b[k] > 0);
    if (!list.length) return '<p class="pm-empty">Nenhuma fruta guardada ainda. Plante, regue e colha!</p>';
    return `<div class="pm-fl">${list.map(k => { const B = BERRY[k], q = b[k]; return `<div class="pm-f">
      <img src="${ITEM(k)}" alt=""><span class="pm-fn"><b>${esc(B.n)} ×${q}</b><small>Vende por ${B.price} cada</small></span>
      <span class="pm-fa"><button type="button" class="btn" data-use="${k}" data-mode="doce" ${q >= 3 ? '' : 'disabled'} title="3 frutas viram 1 doce">3 → 1 doce</button>
      ${B.bag ? `<button type="button" class="btn" data-use="${k}" data-mode="bolsa" title="Leva 1 para a bolsa de batalha">Bolsa</button>` : ''}
      <button type="button" class="btn" data-use="${k}" data-mode="vender">Vender 1</button>
      <button type="button" class="btn" data-use="${k}" data-mode="vender" data-all="1">Vender todas (${q * B.price})</button></span></div>`; }).join('')}</div>
      <p class="pm-tip">Doces acalmam o Pokémon na Captura. A Oran e a Sitrus da bolsa curam na batalha.</p>`;
  }
  // canteiro em pixel art (32x32, escala inteira 4x)
  function draw(cv, p){
    if (!cv) return;
    const c = cv.getContext('2d'); c.setTransform(SC, 0, 0, SC, 0, 0); c.imageSmoothingEnabled = false;
    const st = p ? stageOf(p) : -1, wet = p && st < 4 && ((p.watered >> st) & 1), B = p ? BERRY[p.berry] : null;
    c.fillStyle = '#7fbf5a'; c.fillRect(0, 0, PX, PX);
    c.fillStyle = '#6aa84a'; for (let i = 0; i < 6; i++) c.fillRect((i * 11) % 30, (i * 7) % 8, 2, 1);
    c.fillStyle = '#3a2716'; c.fillRect(3, 18, 26, 12);
    c.fillStyle = wet ? '#4a3220' : '#8a5a34'; c.fillRect(4, 19, 24, 10);
    c.fillStyle = wet ? '#3a2716' : '#a8774a'; for (let x = 5; x < 28; x += 4) c.fillRect(x, 21, 2, 1), c.fillRect(x + 2, 25, 2, 1);
    if (wet) { c.fillStyle = '#8fd0ff'; c.fillRect(7, 20, 1, 1); c.fillRect(19, 26, 1, 1); c.fillRect(24, 22, 1, 1); }
    if (!p) return;
    const stem = '#2f7a2c', leaf = '#4fb84a', leaf2 = '#7fdc6a';
    if (st === 0) { c.fillStyle = '#5a3a1e'; c.fillRect(13, 20, 6, 2); c.fillRect(14, 19, 4, 1); c.fillStyle = B.d; c.fillRect(15, 18, 2, 2); }
    if (st === 1) { c.fillStyle = stem; c.fillRect(15, 15, 2, 6); c.fillStyle = leaf; c.fillRect(11, 14, 4, 2); c.fillRect(17, 13, 4, 2); c.fillStyle = leaf2; c.fillRect(12, 14, 2, 1); c.fillRect(18, 13, 2, 1); }
    if (st >= 2) {
      c.fillStyle = stem; c.fillRect(15, st >= 3 ? 10 : 12, 2, st >= 3 ? 11 : 9);
      c.fillStyle = '#1f5a1c'; c.fillRect(8, st >= 3 ? 5 : 9, 16, st >= 3 ? 12 : 8); c.fillRect(6, st >= 3 ? 8 : 11, 20, st >= 3 ? 7 : 4);
      c.fillStyle = leaf; c.fillRect(9, st >= 3 ? 6 : 10, 14, st >= 3 ? 10 : 6); c.fillRect(7, st >= 3 ? 9 : 12, 18, st >= 3 ? 5 : 2);
      c.fillStyle = leaf2; c.fillRect(11, st >= 3 ? 7 : 11, 4, 2); c.fillRect(18, st >= 3 ? 10 : 12, 3, 1);
    }
    if (st === 3) { c.fillStyle = B.fl; for (const [x, y] of [[10, 8], [19, 7], [14, 12], [21, 12], [8, 12]]) { c.fillRect(x, y, 2, 2); } c.fillStyle = '#ffd34d'; for (const [x, y] of [[10, 8], [19, 7], [14, 12], [21, 12], [8, 12]]) c.fillRect(x, y, 1, 1); }
    if (st === 4) {
      for (const [x, y] of [[9, 7], [19, 6], [13, 11], [21, 11], [7, 12], [16, 6]].slice(0, yieldOf(p))) {
        c.fillStyle = B.d; c.fillRect(x, y, 4, 4); c.fillStyle = B.c; c.fillRect(x, y, 3, 3); c.fillStyle = '#fff'; c.fillRect(x, y, 1, 1);
      }
    }
  }
  function tick(){
    if (!K.active || !K.st) return;
    let redraw = false;
    (K.st.plots || []).forEach(p => {
      const st = stageOf(p);
      if (p._st != null && p._st !== st) redraw = true; p._st = st;
      const el = document.querySelector(`[data-left="${p.slot}"]`);
      if (el) el.textContent = `Frutos em ${fmt(Date.parse(p.planted_at) + BERRY[p.berry].min * 60000 - now())}`;
    });
    if (redraw) { Music.fx('pop'); render(); }
  }

  // ----- ações
  function pickSeed(i){
    Pop.open('pmseed', `<h2 class="rw-h">PLANTAR NO CANTEIRO ${i + 1}</h2><p class="rw-sub">Escolha a fruta. Regue 1 vez em cada fase para colher mais (de 2 a 6 frutas).</p>
      <div class="pm-seeds">${Object.entries(BERRY).map(([k, B]) => `<button type="button" class="pm-seed" data-seed="${k}" data-slot="${i}">
        <img src="${ITEM(k)}" alt=""><span><b>${esc(B.n)}</b><small>${fmt(B.min * 60000)} · vende por ${B.price}${B.bag ? ' · vai para a bolsa' : ''}</small></span></button>`).join('')}</div>`, 'Escolher a fruta');
  }
  async function act(fn, args, ok){
    if (K.busy) return; K.busy = true;
    try { const r = await call(fn, args); render(); hud(); if (ok) ok(r); }
    catch (e) {
      Music.fx('nope');
      const m = String(e.message || '');
      say(/sem espaco/.test(m) ? `A bolsa de batalha está cheia (até ${Stock.cap('items')} de cada fruta).` : /insuficientes/.test(m) ? 'Frutas insuficientes.' : /ja regado/.test(m) ? 'Este canteiro já foi regado nesta fase.' : /crescendo/.test(m) ? 'Ainda está crescendo.' : /conta/.test(m) ? 'A bolsa de batalha precisa da conta conectada.' : 'Não deu certo agora. Tente de novo.');
      try { await load(); render(); } catch (er) {}
    } finally { K.busy = false; }
  }
  body().addEventListener('click', e => {
    const t = e.target;
    const pl = t.closest('[data-plant]'); if (pl) { pickSeed(+pl.dataset.plant); return; }
    const w = t.closest('[data-water]'); if (w && !w.disabled) { const i = +w.dataset.water; act('pokehub_orchard_water', { p_slot: i }, () => { Music.blip(700, .05); say('Você regou o canteiro. +1 fruta na colheita!'); const cv = $('#pmc' + i); if (cv) cv.parentElement.classList.add('splash'); }); return; }
    const h = t.closest('[data-harvest]'); if (h) { act('pokehub_orchard_harvest', { p_slot: +h.dataset.harvest }, r => { Music.fx('catch'); say(`Você colheu <b>${r.got} ${esc(BERRY[r.berry].n)}</b>!`); }); return; }
    const u = t.closest('[data-use]'); if (u && !u.disabled) {
      const k = u.dataset.use, mode = u.dataset.mode, q = u.dataset.all ? (K.st.berries[k] || 0) : 1;
      act('pokehub_orchard_use', { p_berry: k, p_mode: mode, p_qty: q }, r => {
        if (mode === 'vender') { if (!r.local) Market.credit(r.coins_gained, r.coins); Music.blip(990, .04); say(`Vendeu ${r.used} por <b>${r.coins_gained} PokéMoedas</b>.`); }
        if (mode === 'doce') { if (!r.local && r.candy != null) Safari.setCandy(r.candy); Music.fx('item'); say('3 frutas viraram <b>1 doce</b>!'); }
        if (mode === 'bolsa') { try { Bag.load(); } catch (er) {} Music.fx('item'); say(`1 ${esc(BERRY[k].n)} foi para a bolsa de batalha.`); }
      });
    }
  });
  document.addEventListener('click', e => {
    const s = e.target.closest('[data-seed]'); if (!s) return;
    const slot = +s.dataset.slot, k = s.dataset.seed;
    Pop.close(true);
    act('pokehub_orchard_plant', { p_slot: slot, p_berry: k }, () => { Music.fx('pop'); say(`Você plantou uma <b>${esc(BERRY[k].n)}</b>. Regue agora para ganhar +1 fruta!`); });
  });
  async function enter(){
    K.active = true;
    body().innerHTML = '<div class="rnote">Abrindo o portão do pomar...</div>';
    await Promise.all([Safari.loaded ? null : Safari.load(), load()]);
    if (!K.active) return;
    render();
    clearInterval(K.timer); K.timer = setInterval(tick, 1000);
  }
  function leave(){ if (!K.active) return; K.active = false; clearInterval(K.timer); }
  Rank.onProfile(() => { K.st = null; });
  return { enter, leave, load, _k: K, render, BERRY };
})();
