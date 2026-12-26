// ---------- v71 (2026-12-21): Carinho e amizade (#carinho). Minijogo com regras próprias: escolha um Pokémon do PC e
// cuide dele. Carinho = esfregar o dedo (ou o mouse) sobre ele até encher a barra; Brincar = pegar os corações que sobem
// por 10 s; Petisco = dar uma fruta do Pomar. Tudo sobe a amizade (0 a 255, 5 corações). Com 2 corações ou mais, o
// Pokémon dá um presente por dia. O servidor guarda os limites do dia e a amizade (migração 0051).
const Amie = (() => {
  const LIM = { carinho: 3, brincar: 3, petisco: 5 };
  const RUB = 1600, PLAY = 10, COOL = 4200;
  const BERRY = { oran: { n: 'Fruta Oran', g: 4 }, pecha: { n: 'Fruta Pecha', g: 4 }, rawst: { n: 'Fruta Rawst', g: 4 }, sitrus: { n: 'Fruta Sitrus', g: 6 }, lum: { n: 'Fruta Lum', g: 8 } };
  const ITEM = k => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${k}-berry.png`;
  const MINI = sp => sp <= 809 ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-vii/icons/${sp}.png` : (S.front[sp] || '');
  // coração em pixel art 7x6
  const HEART = ['.kk.kk.', 'krrkrrk', 'krwrrrk', 'krrrrrk', '.krrrk.', '..krk..'];
  const K = { phase: 'home', st: null, pick: null, busy: false, active: false, raf: 0, last: 0, g: null };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const body = () => $('#kibody');
  const say = t => { const m = $('#kimsg'); if (m) m.innerHTML = t; };
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  const lkey = () => 'pokehub-carinho:' + (Rank.me && Rank.me.id || 'local');
  const nm = sp => (typeof Safari !== 'undefined' && Safari.nameOf) ? Safari.nameOf(sp) : '#' + sp;
  const big = c => (c.shiny && S.shiny && S.shiny[c.species]) || S.front[c.species] || '';
  const name = c => c.nickname || nm(c.species);
  const cur = () => (Safari.catches || []).find(x => x.id === K.pick);
  const hearts = f => Math.min(5, (f || 0) / 51);
  const HAND = ['...k.k.k.', '..kwkwkwk', '..kwkwkwk', 'k.kwkwkwk', 'kwkwwwwwk', 'kwwwwwwwk', '.kwwwwwwk', '..kwwwwk.', '...kkkk..'];
  const GIFT = ['.kk...kk.', 'kyyk.kyyk', '.kkkykkk.', 'kpppypppk', 'kkkkykkkk', 'krrryrrrk', 'krrryrrrk', 'krrryrrrk', 'kkkkkkkkk'];
  const PAL = { k: '#1a1a1a', r: '#ff5a8a', w: '#ffd0e0', y: '#ffd34d', p: '#ff8a8a' };
  function pix(rows, px, cls, pal){
    const P = pal || PAL, W = rows[0].length, H = rows.length;
    let r = ''; rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const c = P[row[x]]; if (c) r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c}"/>`; } });
    return `<svg class="ki-hs${cls ? ' ' + cls : ''}" viewBox="0 0 ${W} ${H}" width="${px}" height="${Math.round(px * H / W)}" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`;
  }
  const heart = (px, cls) => pix(HEART, px, cls);
  function meter(f){
    const h = hearts(f);
    return `<div class="ki-meter" role="img" aria-label="Amizade: ${Math.floor(h)} de 5 corações">${[0, 1, 2, 3, 4].map(i => {
      const k = Math.max(0, Math.min(1, h - i));
      return `<span class="ki-h"><span class="ki-h0">${heart(28)}</span><span class="ki-h1" style="width:${(k * 100).toFixed(0)}%">${heart(28)}</span></span>`;
    }).join('')}</div>`;
  }

  // ----- estado (sem conexão: limites do dia no aparelho e amizade só neste aparelho)
  function lload(){ let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} d = d && typeof d === 'object' ? d : {}; if (d.day !== today()) Object.assign(d, { day: today(), pets: 0, plays: 0, snacks: 0, gift: false }); d.total = d.total || 0; return d; }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  const lstate = d => ({ local: true, pets_today: d.pets, plays_today: d.plays, snacks_today: d.snacks, limits: LIM, gift_ready: !d.gift, total: d.total, berries: {} });
  async function load(){
    K.st = null;
    if (online()) { try { K.st = one(await Rank.rpc('pokehub_amie_state', ids())); } catch (e) { console.warn('carinho', e.message); K.st = null; } }
    if (!K.st) K.st = lstate(lload());
    hud();
  }
  function hud(){
    const s = K.st || { gift_ready: true, total: 0 };
    $('#kiday').textContent = s.gift_ready ? 'PRESENTE: HOJE' : 'PRESENTE: AMANHÃ';
    $('#kibest').innerHTML = `Mimos <b>${s.total || 0}</b>`;
  }
  const left = k => (K.st.limits || LIM)[k] - (K.st[{ carinho: 'pets_today', brincar: 'plays_today', petisco: 'snacks_today' }[k]] || 0);

  // ----- tela principal
  function team(){
    const all = (Safari.catches || []).filter(monFinder(K.q));
    all.sort((a, b) => (b.friendship || 0) - (a.friendship || 0) || (b.level || 5) - (a.level || 5) || a.species - b.species);
    // v105: a busca alcança o PC inteiro; quem está escolhido aparece sempre
    const l = all.slice(0, 30), c = !K.q && cur(); if (c && !l.includes(c)) l.unshift(c);
    return l;
  }
  const cards = list => list.length ? list.map(x => `<button type="button" class="ki-mon${x.id === K.pick ? ' on' : ''}" data-pick="${x.id}" aria-pressed="${x.id === K.pick}">
        <img src="${MINI(x.species)}" alt=""><b>${esc(name(x))}</b><small>${'♥'.repeat(Math.floor(hearts(x.friendship)))}${'♡'.repeat(5 - Math.floor(hearts(x.friendship)))}</small></button>`).join('') : '<p class="ki-none">Nenhum Pokémon com esse nome.</p>';
  function home(){
    K.phase = 'home'; stopLoop();
    const list = team();
    if (!cur()) K.pick = (list[0] || (Safari.catches || [])[0] || {}).id;
    const c = cur();
    if (!c) { body().innerHTML = '<div class="ki-empty"><p>Seu PC está vazio.</p><p>Capture um Pokémon na Captura e volte aqui para fazer carinho nele!</p></div>'; say(''); return; }
    const s = K.st, f = c.friendship || 0, hz = Math.floor(hearts(f));
    const b = s.berries || {}, nb = Object.values(b).reduce((a, q) => a + (q || 0), 0);
    body().innerHTML = `<div class="ki-wrap">
      <div class="ki-side"><input type="search" class="ki-q" id="kiq" placeholder="Buscar Pokémon" maxlength="16" value="${esc(K.q || '')}" autocomplete="off" spellcheck="false" autocapitalize="off" aria-label="Buscar Pokémon do PC">
      <section class="ki-team" id="kiteam" aria-label="Escolha o Pokémon">${cards(list)}</section></div>
      <section class="ki-main">
        <div class="ki-stage" id="kistage"><div class="ki-floor" aria-hidden="true"></div><img class="ki-pk" id="kipk" src="${big(c)}" alt="${esc(name(c))}" draggable="false"><div class="ki-fx" id="kifx" aria-hidden="true"></div></div>
        <div class="ki-name"><b>${esc(name(c))}</b><span class="num">Amizade ${f}/255</span></div>
        ${meter(f)}
        <div class="ki-acts">
          <button type="button" class="ki-act" data-act="carinho" ${left('carinho') > 0 ? '' : 'disabled'}><span class="ki-ai" aria-hidden="true">${pix(HAND, 24, '', { k: '#1a1a1a', w: '#ffd9b0' })}</span><b>Carinho</b><small>${left('carinho')} de ${LIM.carinho} hoje · +3</small></button>
          <button type="button" class="ki-act" data-act="brincar" ${left('brincar') > 0 ? '' : 'disabled'}><span class="ki-ai" aria-hidden="true">${heart(22)}</span><b>Brincar</b><small>${left('brincar')} de ${LIM.brincar} hoje · até +5</small></button>
          <button type="button" class="ki-act" data-act="petisco" ${left('petisco') > 0 ? '' : 'disabled'}><span class="ki-ai" aria-hidden="true"><img src="${ITEM('oran')}" alt=""></span><b>Petisco</b><small>${left('petisco')} de ${LIM.petisco} hoje · ${nb} fruta${nb === 1 ? '' : 's'}</small></button>
          <button type="button" class="ki-act gift" data-act="presente" ${s.gift_ready ? '' : 'disabled'}><span class="ki-ai" aria-hidden="true">${pix(GIFT, 24, '', { k: '#1a1a1a', y: '#ffd34d', p: '#ff8a8a', r: '#e23b3b' })}</span><b>Presente</b><small>${s.gift_ready ? (hz >= 2 ? `${15 * hz} PokéMoedas${hz >= 5 ? ' + Ultra Ball' : ''}` : 'Precisa de 2 corações') : 'Já ganhou hoje'}</small></button>
        </div>
        <div class="ki-panel" id="kipanel"></div>
      </section></div>`;
    say(s.local ? 'Sem conexão: a amizade fica só neste aparelho e os petiscos precisam da conta conectada.' : `Escolha um Pokémon e cuide dele. Com <b>2 corações</b> ou mais ele traz um presente por dia.`);
  }

  // ----- carinho: esfregar sobre o Pokémon
  function startPet(){
    K.phase = 'pet'; K.g = { rub: 0, x: null, y: null, spark: 0 };
    lockActs(true);
    $('#kistage').classList.add('pet');
    $('#kipanel').innerHTML = `<p class="ki-how">Passe o dedo (ou arraste o mouse) <b>em cima do Pokémon</b>, para lá e para cá, até encher a barra.</p>
      <div class="ki-bar"><i id="kirub"></i></div><button type="button" class="btn" data-cancel>Cancelar</button>`;
    say('Faça carinho com calma...');
  }
  function rub(e){
    const g = K.g, st = $('#kistage'); if (!g || !st) return;
    const r = st.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const pk = $('#kipk').getBoundingClientRect(), on = e.clientX > pk.left && e.clientX < pk.right && e.clientY > pk.top && e.clientY < pk.bottom;
    if (g.x != null && on) {
      const d = Math.min(60, Math.hypot(x - g.x, y - g.y));
      g.rub += d; g.spark += d;
      if (g.spark > 110) { g.spark = 0; pop(x, y, 18); Music.blip(700 + Math.random() * 300, .02); }
      $('#kipk').classList.add('wig');
      const bar = $('#kirub'); if (bar) bar.style.width = Math.min(100, g.rub / RUB * 100).toFixed(1) + '%';
      if (g.rub >= RUB) { K.phase = 'busy'; $('#kistage').classList.remove('pet'); act('carinho', 0, null); }
    }
    g.x = x; g.y = y;
  }
  function pop(x, y, px){
    const fx = $('#kifx'); if (!fx) return;
    const el = document.createElement('span'); el.className = 'ki-pop'; el.style.left = x + 'px'; el.style.top = y + 'px'; el.innerHTML = heart(px || 18);
    fx.appendChild(el); setTimeout(() => el.remove(), 900);
  }

  // ----- brincar: pegar os corações que sobem
  function startPlay(){
    K.phase = 'play'; lockActs(true);
    const st = $('#kistage'); st.classList.add('play');
    K.g = { t0: performance.now(), score: 0, next: 0, list: [], seq: 0 };
    $('#kipanel').innerHTML = `<p class="ki-how">Toque nos <b>corações</b> antes que eles saiam por cima! Os dourados valem 2.</p>
      <div class="ki-pbar"><span class="num" id="kitime">${PLAY}</span><span>Corações <b class="num" id="kiscore">0</b></span></div>`;
    say('Valendo!'); Music.fx('pop');
    K.last = performance.now(); stopLoop(); K.raf = requestAnimationFrame(loop);
  }
  function loop(t){
    const g = K.g; if (!g || K.phase !== 'play') return;
    const dt = Math.min(.05, (t - K.last) / 1000); K.last = t;
    const el = (t - g.t0) / 1000, st = $('#kistage'); if (!st) return;
    if (el >= PLAY) return endPlay();
    const W = st.clientWidth, H = st.clientHeight;
    g.next -= dt;
    if (g.next <= 0) {
      g.next = .38 + Math.random() * .3;
      const gold = Math.random() < .15, sz = gold ? 34 : 40, d = document.createElement('button');
      d.type = 'button'; d.className = 'ki-fly' + (gold ? ' gold' : ''); d.dataset.h = ++g.seq; d.setAttribute('aria-label', gold ? 'Coração dourado' : 'Coração');
      d.innerHTML = gold ? pix(HEART, sz, '', { k: '#1a1a1a', r: '#ffc02e', w: '#fff3b0' }) : heart(sz);
      st.appendChild(d);
      g.list.push({ id: g.seq, el: d, x: 10 + Math.random() * (W - sz - 20), y: H, vy: 90 + Math.random() * 70 + el * 6, sw: Math.random() * 6.28, gold });
    }
    g.list = g.list.filter(h => {
      if (h.dead) return false;
      h.y -= h.vy * dt; h.sw += dt * 3;
      if (h.y < -50) { h.el.remove(); return false; }
      h.el.style.transform = `translate(${(h.x + Math.sin(h.sw) * 14).toFixed(1)}px,${h.y.toFixed(1)}px)`;
      return true;
    });
    const tm = $('#kitime'); if (tm) tm.textContent = Math.ceil(PLAY - el);
    K.raf = requestAnimationFrame(loop);
  }
  function catchHeart(btn){
    const g = K.g; if (!g || K.phase !== 'play') return;
    const h = g.list.find(x => x.id === +btn.dataset.h); if (!h || h.dead) return;
    h.dead = true; g.score += h.gold ? 2 : 1;
    const st = $('#kistage').getBoundingClientRect(), r = btn.getBoundingClientRect();
    pop(r.left - st.left + r.width / 2, r.top - st.top, 14); btn.remove();
    Music.blip(h.gold ? 980 : 760, .03);
    const s = $('#kiscore'); if (s) s.textContent = g.score;
    $('#kipk').classList.remove('hop'); void $('#kipk').offsetWidth; $('#kipk').classList.add('hop');
  }
  function endPlay(){
    const g = K.g; stopLoop(); K.phase = 'busy';
    document.querySelectorAll('.ki-fly').forEach(x => x.remove());
    const st = $('#kistage'); if (st) st.classList.remove('play');
    say(`Você pegou <b>${g.score}</b> coraç${g.score === 1 ? 'ão' : 'ões'}!`);
    act('brincar', g.score, null);
  }
  function stopLoop(){ cancelAnimationFrame(K.raf); K.raf = 0; }

  // ----- petisco
  function showSnacks(){
    K.phase = 'snack'; lockActs(true);
    const b = K.st.berries || {}, list = Object.keys(BERRY).filter(k => b[k] > 0);
    $('#kipanel').innerHTML = K.st.local ? '<p class="ki-how">Os petiscos usam as frutas do Pomar, que ficam guardadas na sua conta. Conecte-se para dar petiscos.</p><button type="button" class="btn" data-cancel>Voltar</button>'
      : list.length ? `<p class="ki-how">Escolha uma fruta do Pomar. Lum dá +8, Sitrus +6 e as outras +4.</p>
      <div class="ki-berries">${list.map(k => `<button type="button" class="ki-berry" data-berry="${k}"><img src="${ITEM(k)}" alt=""><b>${BERRY[k].n}</b><small>x${b[k]} · +${BERRY[k].g}</small></button>`).join('')}</div>
      <button type="button" class="btn" data-cancel>Voltar</button>`
      : '<p class="ki-how">Você não tem frutas. Plante e colha no <b>Pomar</b> e volte com petiscos!</p><button type="button" class="btn" data-cancel>Voltar</button>';
  }

  // ----- servidor
  function lockActs(on){ document.querySelectorAll('.ki-act,.ki-mon').forEach(b => { if (on) b.disabled = true; }); const m = document.querySelector('.ki-main'); if (m && on && K.phase !== 'home') m.classList.add('doing'); }
  async function act(kind, score, berry){
    const c = cur(); if (!c || K.busy) return;
    if (K.cool && Date.now() < K.cool) { await new Promise(z => setTimeout(z, K.cool - Date.now())); }
    K.busy = true;
    try {
      let r = null;
      if (!K.st.local) {
        try { r = one(await Rank.rpc('pokehub_amie_act', { ...ids(), p_catch: c.id, p_kind: kind, p_score: score || 0, p_berry: berry })); K.st = r; }
        catch (e) {
          Music.fx('nope');
          say(/limite/.test(e.message) ? 'Isso já acabou por hoje. Volte amanhã!' : /calma/.test(e.message) ? 'Calma! Espere um pouquinho entre um mimo e outro.' : /sem fruta/.test(e.message) ? 'Essa fruta acabou.' : 'Sem conexão com o servidor. Tente de novo.');
          await load(); home(); return;
        }
      } else {
        const d = lload(), key = { carinho: 'pets', brincar: 'plays', petisco: 'snacks' }[kind];
        const gain = kind === 'carinho' ? 3 : 1 + Math.min(4, Math.floor((score || 0) / 3)), before = c.friendship || 0;
        d[key]++; d.total++; lsave(d); K.st = lstate(d);
        r = { friendship: Math.min(255, before + gain), gained: Math.min(255, before + gain) - before };
      }
      const before = Math.floor(hearts(c.friendship));
      c.friendship = r.friendship;
      K.cool = Date.now() + COOL;
      hud(); home(); cheer(r.gained);
      const now = Math.floor(hearts(c.friendship));
      say(now > before ? `<b>${esc(name(c))}</b> ganhou um coração novo! Agora são <b>${now}</b>.`
        : r.gained ? `<b>${esc(name(c))}</b> adorou! Amizade +${r.gained}.` : `<b>${esc(name(c))}</b> já está com a amizade no máximo!`);
      if (now > before && typeof FX !== 'undefined' && FX.confetti) try { FX.confetti(); } catch (e) {}
    } finally { K.busy = false; }
  }
  function cheer(n){
    const st = $('#kistage'), pk = $('#kipk'); if (!st || !pk) return;
    Music.fx(n ? 'catch' : 'item');
    pk.classList.remove('hop'); void pk.offsetWidth; pk.classList.add('hop');
    const w = st.clientWidth, h = st.clientHeight;
    for (let i = 0; i < 6; i++) setTimeout(() => pop(w / 2 + (Math.random() - .5) * 140, h * .55 + (Math.random() - .5) * 60, 20), i * 90);
    if (n) { const t = document.createElement('span'); t.className = 'ki-plus num'; t.textContent = '+' + n; $('#kifx').appendChild(t); setTimeout(() => t.remove(), 1200); }
  }
  async function gift(){
    const c = cur(); if (!c || K.busy) return;
    K.busy = true; lockActs(true);
    try {
      let r = null;
      if (!K.st.local) {
        try { r = one(await Rank.rpc('pokehub_amie_gift', { ...ids(), p_catch: c.id })); K.st = r; }
        catch (e) { Music.fx('nope'); say('Sem conexão com o servidor. Tente de novo.'); home(); return; }
      } else {
        const d = lload(), hz = Math.floor(hearts(c.friendship));
        if (d.gift) r = { reason: 'ja_ganhou' };
        else if (hz < 2) r = { reason: 'pouca_amizade' };
        else { d.gift = true; lsave(d); r = { hearts: hz, coins_gained: 15 * hz, ultra: 0, local: true }; Market.credit(r.coins_gained, null); }
        K.st = lstate(lload());
      }
      hud(); home();
      if (r.reason === 'ja_ganhou') { say('O presente de hoje já foi entregue. Volte amanhã!'); return; }
      if (r.reason === 'pouca_amizade') { Music.fx('nope'); say(`<b>${esc(name(c))}</b> ainda está ficando seu amigo. Com <b>2 corações</b> ele traz um presente.`); return; }
      if (!r.local && r.coins_gained) Market.credit(r.coins_gained, r.coins);
      if (r.ultra) { try { Safari.load(); } catch (e) {} }
      Music.fx('catch');
      Pop.open('kires', `<h2 class="rw-h">UM PRESENTE!</h2>
        <div class="ki-gift" aria-hidden="true"><img src="${big(c)}" alt="">${heart(40)}</div>
        <p class="rw-sub"><b>${esc(name(c))}</b> trouxe um presente para você!</p>
        <p class="dg-coins"><i class="coin" aria-hidden="true"></i> +${r.coins_gained} PokéMoedas</p>
        ${r.ultra ? '<p class="dg-coins">+1 Ultra Ball</p>' : ''}`, 'Presente da amizade');
      if (typeof FX !== 'undefined' && FX.confetti) try { FX.confetti(); } catch (e) {}
    } finally { K.busy = false; }
  }

  // ----- eventos
  $('#kibody').addEventListener('click', e => {
    const t = e.target;
    const p = t.closest('[data-pick]'); if (p && K.phase === 'home') { K.pick = +p.dataset.pick; Music.blip(600, .02); home(); return; }
    const h = t.closest('.ki-fly'); if (h) { catchHeart(h); return; }
    if (t.closest('[data-cancel]')) { home(); say(''); return; }
    const b = t.closest('[data-berry]'); if (b && K.phase === 'snack') { K.phase = 'busy'; act('petisco', 0, b.dataset.berry); return; }
    const a = t.closest('[data-act]'); if (!a || a.disabled || K.phase !== 'home' || K.busy) return;
    const k = a.dataset.act;
    if (k === 'carinho') startPet(); else if (k === 'brincar') startPlay(); else if (k === 'petisco') showSnacks(); else if (k === 'presente') gift();
  });
  // os corações também respondem ao toque direto (mais rápido que o click no celular)
  $('#kibody').addEventListener('pointerdown', e => {
    const h = e.target.closest('.ki-fly'); if (h) { e.preventDefault(); catchHeart(h); return; }
    if (K.phase === 'pet' && e.target.closest('#kistage')) { K.g.x = null; K.down = true; rub(e); }
  });
  $('#kibody').addEventListener('pointermove', e => {
    if (K.phase !== 'pet') return;
    if (K.down || e.buttons || e.pointerType === 'touch') rub(e);
  });
  addEventListener('pointerup', () => { K.down = false; if (K.g && K.phase === 'pet') { K.g.x = null; const pk = $('#kipk'); if (pk) pk.classList.remove('wig'); } });

  $('#kibody').addEventListener('input', e => { if (e.target.id !== 'kiq') return; K.q = e.target.value; $('#kiteam').innerHTML = cards(team()); });
  async function enter(){
    K.active = true;
    if (K.phase === 'busy') return;
    body().innerHTML = '<div class="rnote">Procurando seus Pokémon...</div>';
    await Promise.all([Safari.loaded ? null : Safari.load(), load()]);
    if (K.active) home();
  }
  function leave(){
    if (!K.active) return; K.active = false;
    stopLoop(); if (K.phase !== 'busy') K.phase = 'home';
  }
  Rank.onProfile(() => { stopLoop(); K.st = null; K.pick = null; K.g = null; K.phase = 'home'; });
  return { enter, leave, load, get phase(){ return K.phase; }, _k: K };
})();
