// ---------- v44 (2026-12-19): Creche Pokémon (#creche). Ideia das creches dos jogos principais, com regras próprias.
// Você deixa 2 Pokémon do PC; com o tempo eles deixam um ovo que choca quando você o pega. Regras no banco: migração 0038
// (2 h / 3 h / 6 h conforme os pais se dão, 1 ovo esperando, 3 por dia, +1 nível para cada pai a cada ovo).
const Daycare = (() => {
  const K = { st: null, da: null, db: null, q: '', busy: false, active: false, skew: 0, tick: 0 };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const body = () => $('#dcbody');
  const say = t => { const m = $('#dcmsg'); if (m) m.innerHTML = t; };
  const COMPAT = {
    otimo: ['Os dois se dão muito bem!', 'São da mesma família. Um ovo a cada 2 horas.', 3],
    bom: ['Os dois se dão bem.', 'Eles têm algo em comum. Um ovo a cada 3 horas.', 2],
    pouco: ['Os dois não ligam muito um para o outro.', 'Sem nada em comum. Um ovo a cada 6 horas.', 1]
  };
  const mine = () => Safari.catches || [];
  const byId = id => mine().find(c => String(c.id) === String(id));
  const spr = c => (c.shiny && S.shiny && S.shiny[c.species]) || S.front[c.species] || '';
  const now = () => Date.now() + K.skew;
  const left = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return h ? `${h} h ${String(m).padStart(2, '0')} min` : m ? `${m} min ${String(x).padStart(2, '0')} s` : `${x} s`; };

  async function load(){
    K.st = null;
    if (online()) { try { K.st = one(await Rank.rpc('pokehub_daycare_state', ids())); } catch (e) { console.warn('creche', e.message); } }
    if (K.st) { K.skew = new Date(K.st.server_now).getTime() - Date.now(); K.da = K.st.a; K.db = K.st.b; }
    hud();
  }
  function hud(){
    const s = K.st || { eggs_today: 0, day_limit: 3, total: 0 };
    $('#dcday').textContent = `OVOS HOJE ${s.eggs_today}/${s.day_limit}`;
    $('#dctot').innerHTML = `Nascidos <b>${s.total}</b>`;
  }
  const changed = () => K.st && (String(K.da ?? '') !== String(K.st.a ?? '') || String(K.db ?? '') !== String(K.st.b ?? ''));

  function slot(id, k){
    const c = id != null ? byId(id) : null;
    if (!c) return `<div class="dc-slot empty"><span class="dc-q" aria-hidden="true">?</span><small>Escolha um Pokémon do PC aqui embaixo</small></div>`;
    return `<div class="dc-slot"><img src="${spr(c)}" alt=""><b>${esc(Safari.label(c))}${c.shiny ? ' ★' : ''}</b><small>Nível ${c.level || 5}</small>
      <button type="button" class="dc-out" data-out="${k}">Tirar</button></div>`;
  }
  function eggBox(){
    const s = K.st;
    if (changed()) return `<div class="dc-egg"><div class="dc-eggart idle" aria-hidden="true"></div><p>Você mudou os pais. Toque em <b>Deixar na creche</b> para começar.</p>
      <button type="button" class="btn primary" id="dcsave" ${K.da != null && K.db != null || K.da == null && K.db == null ? '' : 'disabled'}>Deixar na creche</button>
      ${s.since ? '<small>Trocar os pais recomeça o tempo do ovo.</small>' : ''}</div>`;
    if (s.a == null || s.b == null) return `<div class="dc-egg"><div class="dc-eggart idle" aria-hidden="true"></div><p>Deixe <b>2 Pokémon</b> para ver se eles se dão bem.</p></div>`;
    if (!s.compat) return `<div class="dc-egg"><div class="dc-eggart idle" aria-hidden="true"></div><p>Esses dois não vão deixar ovo nenhum. Tente outro par.</p></div>`;
    const [t1, t2, h] = COMPAT[s.compat];
    const kids = (s.egg_species || []).map(sp => `<img src="${S.front[sp] || ''}" alt="${esc(Safari.nameOf(sp))}" title="${esc(Safari.nameOf(sp))}">`).join('');
    const full = s.eggs_today >= s.day_limit, ready = s.ready, due = s.ready_at ? new Date(s.ready_at).getTime() - now() : 0;
    const pct = s.since && s.ready_at ? Math.min(100, Math.max(0, (now() - new Date(s.since).getTime()) / (new Date(s.ready_at) - new Date(s.since)) * 100)) : 0;
    return `<div class="dc-egg">
      <div class="dc-hearts" aria-label="${esc(t1)}">${[1, 2, 3].map(i => `<i class="${i <= h ? 'on' : ''}" aria-hidden="true">♥</i>`).join('')}</div>
      <p><b>${esc(t1)}</b><br><small>${esc(t2)}</small></p>
      <div class="dc-eggart${ready ? ' ready' : ''}" aria-hidden="true"></div>
      ${full ? `<p>Já saíram os 3 ovos de hoje. Amanhã tem mais!</p>`
        : ready ? `<button type="button" class="btn primary" id="dcget">PEGAR O OVO</button>`
        : `<div class="dc-bar"><i id="dcbar" style="width:${pct.toFixed(1)}%"></i></div><p class="dc-left">O próximo ovo sai em <b id="dcleft">${left(due)}</b></p>`}
      ${kids ? `<div class="dc-kids"><small>Do ovo pode nascer:</small>${kids}</div>` : ''}</div>`;
  }
  function draw(){
    if (!K.active) return;
    if (!K.st) {
      body().innerHTML = `<div class="dc-home"><p class="dc-off">A creche guarda os seus Pokémon no servidor. ${online() ? 'Sem conexão agora: tente de novo daqui a pouco.' : 'Entre com a sua conta (apelido e chave) para usar a creche.'}</p></div>`;
      return;
    }
    const all = mine(), list = all.filter(monFinder(K.q)).slice(0, 90);
    body().innerHTML = `<div class="dc-home">
      <section class="dc-yard"><div class="dc-sky" aria-hidden="true"></div>
        <div class="dc-pair">${slot(K.da, 'a')}${eggBox()}${slot(K.db, 'b')}</div></section>
      <section class="dc-pc"><div class="dc-pch"><h3>SEU PC</h3><input type="search" id="dcq" placeholder="Buscar Pokémon" value="${esc(K.q)}" aria-label="Buscar Pokémon"></div>
        ${list.length ? `<div class="dc-grid">${list.map(c => { const on = String(c.id) === String(K.da) || String(c.id) === String(K.db);
          return `<button type="button" class="dc-mon${on ? ' on' : ''}" data-mon="${c.id}"><img src="${spr(c)}" alt=""><span>${esc(Safari.label(c))}</span><small>Nv. ${c.level || 5}</small></button>`; }).join('')}</div>`
          : all.length ? '<p class="dc-off">Nenhum Pokémon com esse nome.</p>' : '<p class="dc-off">Você ainda não tem Pokémon no PC. Capture alguns na grama alta!</p>'}</section></div>`;
  }
  function tick(){
    if (!K.active || !K.st || !K.st.ready_at || changed()) return;
    const due = new Date(K.st.ready_at).getTime() - now();
    if (due <= 0 && !K.st.ready && K.st.eggs_today < K.st.day_limit) { K.st.ready = true; draw(); Music.fx('pop'); say('<b>Apareceu um ovo!</b> O casal da creche está com ele.'); return; }
    const el = $('#dcleft'); if (el) el.textContent = left(due);
    const b = $('#dcbar'); if (b && K.st.since) b.style.width = Math.min(100, (now() - new Date(K.st.since).getTime()) / (new Date(K.st.ready_at) - new Date(K.st.since)) * 100).toFixed(1) + '%';
  }
  function pick(id){
    const s = String(id);
    if (s === String(K.da)) K.da = null; else if (s === String(K.db)) K.db = null;
    else if (K.da == null) K.da = +id; else if (K.db == null) K.db = +id; else K.db = +id;
    Music.blip(760, .03); say(''); draw();
  }
  async function save(){
    if (K.busy) return; K.busy = true;
    try {
      let r; try { r = one(await Rank.rpc('pokehub_daycare_set', { ...ids(), p_a: K.da, p_b: K.db })); }
      catch (e) { Music.fx('nope'); say(/lendario/.test(e.message) ? 'Pokémon <b>lendários e míticos</b> não ficam na creche.' : /mesmo/.test(e.message) ? 'Escolha dois Pokémon diferentes.' : 'Não deu para deixar os Pokémon agora. Tente de novo.'); return; }
      K.st = r; K.da = r.a; K.db = r.b; hud(); draw(); Music.fx('catch');
      say(r.a == null && r.b == null ? 'Os Pokémon voltaram para o seu PC.' : r.compat ? `Pronto! ${esc(COMPAT[r.compat][0])}` : r.a != null && r.b != null ? 'Eles ficaram na creche, mas esse par não vai deixar ovo.' : '');
    } finally { K.busy = false; }
  }
  async function collect(){
    if (K.busy) return; K.busy = true;
    try {
      let r; try { r = one(await Rank.rpc('pokehub_daycare_collect', ids())); }
      catch (e) { Music.fx('nope'); say(/limite/.test(e.message) ? 'Já saíram os 3 ovos de hoje.' : /pronto/.test(e.message) ? 'O ovo ainda não está pronto.' : 'Não deu para pegar o ovo agora. Tente de novo.'); await load(); draw(); return; }
      K.st = r; K.da = r.a; K.db = r.b; hud();
      const art = $('.dc-eggart'); if (art) art.classList.add('hatch');
      Music.fx('pop'); await new Promise(z => setTimeout(z, reduced ? 300 : 1400));
      try { await Safari.load(); } catch (e) {}
      draw(); Music.fx('catch'); if (typeof FX !== 'undefined' && FX.confetti) try { FX.confetti(); } catch (e) {}
      const img = (r.shiny && S.shiny && S.shiny[r.species]) || S.front[r.species] || '';
      Pop.open('dcres', `<h2 class="rw-h">O OVO CHOCOU!</h2><div class="dc-born"><img src="${img}" alt=""></div>
        <p class="rw-sub">Nasceu <b>${esc(Safari.nameOf(r.species))}</b>${r.shiny ? ' ★ brilhante!' : ''}${r.is_new ? ' <span class="dc-new">NOVO NA POKÉDEX</span>' : ''}. Ele foi para o seu PC no nível 1.</p>
        <p class="rw-sub"><small>Os dois pais ganharam 1 nível.</small></p>`, 'Ovo da creche');
      say(`Nasceu <b>${esc(Safari.nameOf(r.species))}</b>! O próximo ovo já começou.`);
    } finally { K.busy = false; }
  }

  $('#dcbody').addEventListener('click', e => {
    const t = e.target;
    const m = t.closest('[data-mon]'); if (m) { pick(m.dataset.mon); return; }
    const o = t.closest('[data-out]'); if (o) { if (o.dataset.out === 'a') K.da = null; else K.db = null; Music.blip(600, .03); draw(); return; }
    if (t.closest('#dcsave')) { save(); return; }
    if (t.closest('#dcget')) { collect(); return; }
  });
  $('#dcbody').addEventListener('input', e => { if (e.target.id === 'dcq') { K.q = e.target.value; const pos = e.target.selectionStart; draw(); const i = $('#dcq'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) {} } } });

  async function enter(){
    K.active = true;
    body().innerHTML = '<div class="rnote">Chamando o casal da creche...</div>'; say('');
    await Promise.all([Safari.loaded ? null : Safari.load(), load()]);
    if (!K.active) return;
    draw();
    clearInterval(K.tick); K.tick = setInterval(tick, 1000);
  }
  function leave(){ if (!K.active) return; K.active = false; clearInterval(K.tick); K.tick = 0; }
  Rank.onProfile(() => { K.st = null; K.da = K.db = null; });
  return { enter, leave, load, _k: K, pick, save, collect };
})();
