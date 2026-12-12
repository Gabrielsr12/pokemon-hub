// ---------- jogo de captura (Poké Bolas, grama, sorteio) + PC do treinador
const Safari = (() => {
  const MAX = 30, REFILL_MS = 12 * 3600e3, LKEY = 'pokehub-safari';
  const C = { loaded:false, balls:MAX, great:0, ultra:0, candy:10, enc:null, ball:'poke', refill:null, skew:0, catches:[], species:new Set(), busy:false, active:false, rustle:-1, rtimer:0, clock:0, err:false };
  const BALL = { poke: 'Poké Bola', great: 'Great Ball', ultra: 'Ultra Ball' }, BONUS = { poke: 1, great: 1.5, ultra: 2 };
  const CANDY_MAX = 50, HAPPY = [1, 1.3, 1.6, 2], QUAL = [1, 1.1, 1.2];
  const KEY = { poke: 'balls', great: 'great', ultra: 'ultra' };
  const total = () => C.balls + C.great + C.ultra;
  // bola que será lançada: a escolhida, ou outra se ela acabou (mesma regra do banco)
  const usable = () => C[KEY[C.ball]] > 0 ? C.ball : C.balls > 0 ? 'poke' : C.great > 0 ? 'great' : 'ultra';
  const field = $('#sffield'), tuftsBox = $('#sftufts');
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const nameOf = sid => (S.byId.get(sid) || [0, '#' + sid])[1];
  const label = c => c.nickname || (typeof luxoName === 'function' && luxoName(c)) || nameOf(c.species);
  const wait = ms => new Promise(r => setTimeout(r, ms));

  // ----- modo sem servidor (prévia): mesmo sorteio do banco, guardado no navegador
  const blank = () => ({ balls: MAX, great: 0, ultra: 0, candy: 10, enc: null, refill: null, catches: [], seq: 1 });
  function lload(){ let d; try { d = JSON.parse(store.get(LKEY) || 'null') || blank(); } catch (e) { d = blank(); } d.great = d.great || 0; d.ultra = d.ultra || 0; if (d.candy == null) d.candy = 10; if (d.enc && Date.now() - d.enc.at > 30 * 60e3) d.enc = null; return d; }
  const ltotal = d => d.balls + d.great + d.ultra;
  function lsave(d){ store.set(LKEY, JSON.stringify(d)); }
  let cum = null;
  function pickSpecies(){
    if (!cum){ cum = []; let t = 0; for (let i = 1; i <= 1025; i++){ const sp = S.species && S.species[i]; t += ((sp && sp.cr) || 45) + 15; cum.push(t); } }
    const r = Math.random() * cum[cum.length - 1]; let lo = 0, hi = cum.length - 1;
    while (lo < hi){ const m = (lo + hi) >> 1; if (cum[m] >= r) hi = m; else lo = m + 1; }
    return lo + 1;
  }
  function setState(b, g, u, refill, now){ C.balls = b; C.great = g || 0; C.ultra = u || 0; C.refill = refill ? (typeof refill === 'number' ? refill : Date.parse(refill)) : null; if (now) C.skew = Date.parse(now) - Date.now(); }
  const now = () => Date.now() + C.skew;
  function syncSpecies(){ C.species = new Set(C.catches.map(c => c.species)); }

  // o Supabase devolve no máximo 1000 linhas por pedido: busca o PC em páginas
  async function allCatches(pid){
    const out = [], PAGE = 1000;
    for (let off = 0; off < 100000; off += PAGE) {
      const q = cols => Rank.api(`pokehub_catches?select=${cols}&profile_id=eq.${pid}&order=caught_at.desc,id.desc&limit=${PAGE}&offset=${off}`);
      let rows;
      // a coluna form (roupa da PokéLuxo) só existe depois da migração 0018
      if (C.noForm) rows = await q('id,species,shiny,nickname,friendship,caught_at') || [];
      else try { rows = await q('id,species,shiny,nickname,friendship,caught_at,form') || []; }
      catch (e) { if (!/form/.test(String(e.message || ''))) throw e; C.noForm = true; rows = await q('id,species,shiny,nickname,friendship,caught_at') || []; }
      out.push(...rows); if (rows.length < PAGE) break;
    }
    return out;
  }
  async function load(){
    if (!Rank.me) return;
    C.err = false;
    if (online()){
      try {
        const [st, rows] = await Promise.all([
          Rank.rpc('pokehub_safari_state', { p_profile: Rank.me.id, p_secret: Rank.me.secret }),
          allCatches(Rank.me.id)]);
        const s = Array.isArray(st) ? st[0] : st;
        setState(s.balls, s.great, s.ultra, s.refill_at, s.server_now); C.catches = rows || [];
        if (s.candy != null) C.candy = s.candy;
        C.enc = s.enc_species ? { species: s.enc_species, shiny: !!s.enc_shiny, candy: s.enc_candy || 0 } : null;
      } catch (e) { console.warn('captura', e.message); C.err = true; }
    } else {
      const d = lload();
      if (!ltotal(d) && d.refill && d.refill <= Date.now()){ d.balls = MAX; d.great = d.ultra = 0; d.refill = null; lsave(d); }
      setState(d.balls, d.great, d.ultra, d.refill); C.skew = 0; C.catches = d.catches;
      C.candy = d.candy; C.enc = d.enc ? { species: d.enc.species, shiny: d.enc.shiny, candy: d.enc.candy } : null;
    }
    syncSpecies(); C.loaded = true;
    render(); drawHud(); drawLast(); PC.refresh();
    if (C.active && C.enc && !E.open && !C.busy) openEnc(C.enc, true);   // voltou com um Pokémon ainda esperando
  }

  // ----- pedidos ao servidor (sem servidor: mesmas regras, guardadas no navegador)
  // 1) bola na moita: item (a bola volta) ou Pokémon (abre o encontro; a bola não é gasta)
  async function encounterReq(){
    if (online()){
      const x = one(await Rank.rpc('pokehub_safari_encounter', { p_profile: Rank.me.id, p_secret: Rank.me.secret }));
      setState(x.balls, x.great, x.ultra, x.refill_at, x.server_now); if (x.candy != null) C.candy = x.candy;
      if (x.item || x.species) Egg.thrown(true);
      if (x.item && ITEMS[x.item]) Bag.found(x.item, true);
      if (x.species) C.enc = { species: x.species, shiny: !!x.shiny, candy: 0 };
      return x.item || x.species ? x : null;
    }
    const d = lload();
    if (!ltotal(d) && d.refill && d.refill <= Date.now()){ d.balls = MAX; d.great = d.ultra = 0; d.refill = null; }
    if (ltotal(d) <= 0) { setState(0, 0, 0, d.refill); return null; }
    Egg.thrown(false); d.enc = null;
    const out = item => { lsave(d); setState(d.balls, d.great, d.ultra, d.refill); C.candy = d.candy; return { species: null, item }; };
    // item na moita: só com espaço na bolsa (24%: Poké 70%, Great 22%, Ultra 8%)
    if (ltotal(d) < MAX && Math.random() < .24){
      const q = Math.random(), item = q < .7 ? 'poke' : q < .92 ? 'great' : 'ultra';
      d[KEY[item]]++; d.refill = null; return out(item);
    }
    // item de batalha na moita (12%), se ainda cabe aquele item (máx. 10)
    if (Math.random() < .12){
      const q = Math.random(), k = q < .35 ? 'oran' : q < .55 ? 'sitrus' : q < .8 ? 'potion' : q < .93 ? 'superpotion' : 'revive';
      if (Bag.found(k, false)) return out(k);
    }
    if (d.candy <= CANDY_MAX - 3 && Math.random() < .08){ d.candy += 3; return out('candy'); }
    const sp = pickSpecies(), shiny = Math.random() < 1 / 256;
    d.enc = { species: sp, shiny, candy: 0, at: Date.now() }; lsave(d);
    C.enc = { species: sp, shiny, candy: 0 };
    return { species: sp, shiny };
  }
  // 2) dar um doce
  async function candyReq(){
    if (online()){ const x = one(await Rank.rpc('pokehub_safari_candy', { p_profile: Rank.me.id, p_secret: Rank.me.secret })); C.candy = x.candy; return x.given; }
    const d = lload(); if (!d.enc) throw new Error('sem encontro'); if (d.enc.candy >= 3) throw new Error('satisfeito'); if (d.candy < 1) throw new Error('sem doce');
    d.candy--; d.enc.candy++; lsave(d); C.candy = d.candy; return d.enc.candy;
  }
  // 3) lançar a bola no Pokémon (q: 0 bom, 1 ótimo, 2 excelente)
  async function catchReq(ball, q){
    if (online()){
      const x = one(await Rank.rpc('pokehub_safari_catch', { p_profile: Rank.me.id, p_secret: Rank.me.secret, p_ball: ball, p_quality: q }));
      setState(x.balls, x.great, x.ultra, x.refill_at, x.server_now); if (x.candy != null) C.candy = x.candy;
      if (x.drop && ITEMS[x.drop]) Bag.found(x.drop, true);
      if (x.caught) { Market.caught(x, true); C.catches.unshift({ id: x.catch_id, species: x.species, shiny: x.shiny, nickname: null, friendship: 0, caught_at: x.server_now, form: null }); C.species.add(x.species); }
      if (x.caught || x.fled) C.enc = null;
      return x;
    }
    const d = lload(); if (!d.enc) throw new Error('sem encontro');
    if (!ltotal(d) && d.refill && d.refill <= Date.now()){ d.balls = MAX; d.great = d.ultra = 0; d.refill = null; }
    if (ltotal(d) <= 0) throw new Error('sem bolas');
    let used = ball; if (!d[KEY[used]]) used = d.balls ? 'poke' : d.great ? 'great' : 'ultra';
    const sp = d.enc.species, shiny = d.enc.shiny, cr = (S.species[sp] && S.species[sp].cr) || 45;
    const caught = shiny || Math.random() < Math.min(.95, 1.35 * (.04 + .21 * cr / 255) * BONUS[used] * HAPPY[d.enc.candy] * QUAL[q]);
    const shakes = caught ? 3 : Math.floor(Math.random() * 3);
    const fled = !caught && Math.random() < (.05 + .10 * (1 - cr / 255)) * (1 - .2 * d.enc.candy);
    d[KEY[used]]--; if (!ltotal(d)) d.refill = Date.now() + REFILL_MS;
    // drop: mesmo sorteio do banco (0018): 30% das capturas, brilhante sempre; se não couber, nada
    let drop = null;
    if (caught && (shiny || Math.random() < .3)){
      const v = Math.random();
      drop = v < .25 ? 'oran' : v < .45 ? 'potion' : v < .6 ? 'sitrus' : v < .75 ? 'candy' : v < .85 ? 'superpotion' : v < .92 ? 'great' : v < .97 ? 'revive' : 'ultra';
      if (drop === 'candy') { if (d.candy + 2 <= CANDY_MAX) d.candy += 2; else drop = null; }
      else if (drop === 'great' || drop === 'ultra') { if (ltotal(d) < MAX) { d[KEY[drop]]++; d.refill = null; } else drop = null; }
      else if (!Bag.found(drop, false)) drop = null;
    }
    C.candy = d.candy;
    const is_new = caught && !d.catches.some(c => c.species === sp);
    let id = null;
    if (caught){ id = d.seq++; d.catches.unshift({ id, species: sp, shiny, nickname: null, friendship: 0, caught_at: new Date().toISOString(), form: null }); }
    if (caught || fled) d.enc = null;
    lsave(d); setState(d.balls, d.great, d.ultra, d.refill); C.catches = d.catches; syncSpecies();
    if (caught || fled) C.enc = null;
    if (caught) { Rank.submit('safari', C.species.size, true); Market.caught({ shiny, is_new }, false); }
    return { species: sp, shiny, caught, shakes, fled, balls: d.balls, great: d.great, ultra: d.ultra, catch_id: id, is_new, used, drop, candy: d.candy };
  }
  // 4) fugir
  async function fleeReq(){
    C.enc = null;
    if (online()) return Rank.rpc('pokehub_safari_flee', { p_profile: Rank.me.id, p_secret: Rank.me.secret });
    const d = lload(); d.enc = null; lsave(d);
  }
  const one = x => Array.isArray(x) ? x[0] : x;

  async function act(c, action, value){
    let f = 0;
    if (online()) f = await Rank.rpc('pokehub_pc_action', { p_profile: Rank.me.id, p_secret: Rank.me.secret, p_catch: c.id, p_action: action, p_value: value ?? null });
    else {
      const d = lload(); const x = d.catches.find(k => k.id === c.id);
      if (x){ if (action === 'pet') f = x.friendship = Math.min(255, (x.friendship || 0) + 5); if (action === 'rename') x.nickname = value || null; }
      if (action === 'release') d.catches = d.catches.filter(k => k.id !== c.id);
      lsave(d);
    }
    if (action === 'pet') c.friendship = typeof f === 'number' ? f : Math.min(255, c.friendship + 5);
    if (action === 'rename') c.nickname = value || null;
    if (action === 'release') C.catches = C.catches.filter(k => k.id !== c.id);
    syncSpecies(); render(); drawLast();
  }

  // ----- campo
  const TUFT = `<svg viewBox="0 0 16 13" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="1" y="3" width="2" height="7" fill="#173d17"/><rect x="2" y="4" width="1" height="6" fill="#6cc35a"/>
    <rect x="4" y="0" width="3" height="10" fill="#173d17"/><rect x="5" y="1" width="1" height="9" fill="#8fe07a"/>
    <rect x="8" y="2" width="2" height="8" fill="#173d17"/><rect x="8" y="3" width="1" height="7" fill="#6cc35a"/>
    <rect x="11" y="0" width="2" height="10" fill="#173d17"/><rect x="11" y="1" width="1" height="9" fill="#8fe07a"/>
    <rect x="13" y="4" width="2" height="6" fill="#173d17"/><rect x="13" y="5" width="1" height="5" fill="#6cc35a"/>
    <rect x="0" y="8" width="16" height="5" fill="#173d17"/><rect x="1" y="8" width="14" height="4" fill="#3f8f37"/>
    <rect x="2" y="9" width="3" height="1" fill="#6cc35a"/><rect x="8" y="10" width="4" height="1" fill="#2c6b2a"/></svg>`;
  const SPOTS = [];
  [[.41, .78, 0], [.59, .9, .5], [.78, 1, 0]].forEach(([y, sc, off]) => { for (let k = 0; k < 5; k++){ const i = SPOTS.length;
    SPOTS.push({ x: .1 + .8 * (k + off) / 4.5 + Math.sin(i * 7.3) * .02, y: y + Math.cos(i * 3.1) * .02, sc, z: Math.round(y * 10), i }); } });
  tuftsBox.innerHTML = SPOTS.map(s => `<button class="tuft" data-t="${s.i}" aria-label="Moita ${s.i + 1}" style="left:${(s.x * 100).toFixed(1)}%;top:${(s.y * 100).toFixed(1)}%;z-index:${s.z};scale:${s.sc}">${TUFT}</button>`).join('');
  const tuft = i => tuftsBox.children[i];

  function msg(t){ $('#sfmsg').textContent = t; }
  function fmt(ms){ ms = Math.max(0, ms); const h = Math.floor(ms / 3600e3), m = Math.floor(ms % 3600e3 / 60e3), s = Math.floor(ms % 60e3 / 1e3); return [h, m, s].map(v => String(v).padStart(2, '0')).join(':'); }
  function drawHud(){
    const g1 = C.balls, g2 = g1 + C.great, g3 = g2 + C.ultra;
    $('#sfballs').innerHTML = Array.from({ length: MAX }, (_, i) => `<span class="ball${i < g1 ? '' : i < g2 ? ' great' : i < g3 ? ' ultra' : ' used'}"></span>`).join('');
    $('#sfballs').setAttribute('aria-label', `${g3} de ${MAX} bolas: ${C.balls} Poké Bolas, ${C.great} Great Balls e ${C.ultra} Ultra Balls`);
    $('#sfleft').textContent = `${g3} / ${MAX} BOLAS · ${C.species.size} ESPECIES${(() => { try { return Egg.hud(); } catch (e) { return ''; } })()}`;
    if (g3 && !C[KEY[C.ball]]) C.ball = usable();   // a escolhida acabou: passa para a que tiver
    const cur = C.ball;
    $('#sfpick').querySelectorAll('[data-b]').forEach(b => { const n = C[KEY[b.dataset.b]]; b.querySelector('b').textContent = n; b.disabled = !n; b.setAttribute('aria-pressed', String(b.dataset.b === cur)); });
    $('#sfcandy b').textContent = C.candy;
    if (E.open) drawEncBar();
    const empty = g3 <= 0;
    field.classList.toggle('empty', empty);
    $('#sftimer').textContent = empty && C.refill ? `NOVAS BOLAS EM ${fmt(C.refill - now())}` : C.err ? 'SEM CONEXAO COM O SERVIDOR' : 'RECARGA: 12H APOS ACABAREM';
  }
  function drawLast(){
    const box = $('#sflast'); if (!box) return;
    const last = C.catches.slice(0, 12);
    box.innerHTML = last.length ? last.map(c => `<button data-c="${c.id}"><img src="${catchSprite(c)}" alt=""${c.form ? ' class="lximg"' : ''}>${c.shiny ? '<span class="shiny"><i class="star">★</i> brilhante</span>' : ''}<span>${esc(label(c))}</span></button>`).join('')
      : '<p class="note keep" style="margin:0">Nenhuma captura ainda. Sua primeira está a uma moita de distância.</p>';
  }
  $('#sflast').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { PC.select(+b.dataset.c); location.hash = 'pc'; } });
  $('#sfpc').addEventListener('click', () => { location.hash = 'pc'; });
  $('#sfmarket').addEventListener('click', () => { location.hash = 'market'; });
  $('#sfbag').addEventListener('click', () => { location.hash = 'bolsa'; });

  function schedule(){
    clearTimeout(C.rtimer);
    if (!C.active || C.busy) return;
    C.rtimer = setTimeout(() => {
      if (!C.active || C.busy) return;
      let i; do { i = Math.floor(Math.random() * SPOTS.length); } while (i === C.rustle && SPOTS.length > 1);
      C.rustle = i; const t = tuft(i); t.classList.add('rustle'); Music.fx('rustle'); leaves(i);
      const lt = setInterval(() => { if (C.rustle === i) leaves(i); }, 380);
      C.rtimer = setTimeout(() => { clearInterval(lt); if (C.rustle === i) { t.classList.remove('rustle'); C.rustle = -1; } schedule(); }, 1500 + Math.random() * 700);
      C.lt = lt;
    }, 600 + Math.random() * 1700);
  }
  function stopRustle(){ clearTimeout(C.rtimer); clearInterval(C.lt); if (C.rustle >= 0) tuft(C.rustle).classList.remove('rustle'); C.rustle = -1; }

  function pos(i){ const f = field.getBoundingClientRect(), r = tuft(i).getBoundingClientRect(); return { x: r.left - f.left + r.width / 2, y: r.top - f.top + r.height * .55, w: r.width, top: r.top - f.top, bot: r.bottom - f.top }; }
  function particle(x, y, { col = '#6cc35a', dx = 0, dy = -40, life = 600, size = 6, html = null, cls = 'sf-p' } = {}){
    const p = document.createElement('div'); p.className = cls; if (html) p.textContent = html; else { p.style.background = col; p.style.width = p.style.height = size + 'px'; }
    field.appendChild(p);
    p.animate([{ transform: `translate(${x}px,${y}px)`, opacity: 1 }, { transform: `translate(${x + dx}px,${y + dy}px)`, opacity: 0 }], { duration: life, easing: 'cubic-bezier(.2,.8,.4,1)', fill: 'forwards' }).finished.then(() => p.remove());
  }
  function leaves(i){ const p = pos(i); for (let k = 0; k < 4; k++) particle(p.x + (Math.random() - .5) * p.w * .6, p.top + p.w * .2, { col: Math.random() < .5 ? '#8fe07a' : '#3f8f37', dx: (Math.random() - .5) * 50, dy: -20 - Math.random() * 30, life: 500 + Math.random() * 300, size: 4 + Math.random() * 3 }); }
  function burst(x, y, cols, n = 14, spread = 70){ for (let k = 0; k < n; k++){ const a = Math.PI * 2 * k / n + Math.random() * .3, d = spread * (.5 + Math.random() * .6); particle(x, y, { col: cols[k % cols.length], dx: Math.cos(a) * d, dy: Math.sin(a) * d, life: 500 + Math.random() * 300, size: 5 + Math.random() * 4 }); } }
  function flash(){ const f = document.createElement('div'); f.style.cssText = 'position:absolute;inset:0;background:#fff;z-index:35;pointer-events:none'; field.appendChild(f); f.animate([{ opacity: .85 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).finished.then(() => f.remove()); }

  async function throwAt(i){
    if (C.busy || !Rank.me || E.open) return;
    if (total() <= 0) { Music.fx('nope'); msg(C.refill ? `Suas Poké Bolas acabaram. Novas em ${fmt(C.refill - now())}, ou compre mais no Market.` : 'Suas Poké Bolas acabaram. Compre mais no Market.'); return; }
    if (i !== C.rustle) { Music.blip(220, .05); msg('Essa moita está parada. Espere a grama se mexer!'); return; }
    C.busy = true; clearTimeout(C.rtimer); clearInterval(C.lt);
    const p = pos(i), f = field.getBoundingClientRect();
    const kind = usable();
    const req = encounterReq().catch(e => ({ error: e }));
    // arremesso
    Music.fx('throw'); msg(`Vai, ${BALL[kind]}!`);
    const ball = document.createElement('div'); ball.className = `ball sfball ${kind === 'poke' ? '' : kind}`; ball.innerHTML = SPR.ballImg(kind); field.appendChild(ball);
    const sx = f.width / 2, sy = f.height + 10, tx = p.x, ty = p.top + p.w * .15;
    const kf = []; for (let k = 0; k <= 12; k++){ const t = k / 12; kf.push({ transform: `translate(${sx + (tx - sx) * t - 11}px,${sy + (ty - sy) * t - Math.sin(t * Math.PI) * f.height * .3 - 11}px) rotate(${t * 900}deg)` }); }
    await ball.animate(kf, { duration: 620, easing: 'linear', fill: 'forwards' }).finished;
    const r = await req;
    tuft(i).classList.remove('rustle'); C.rustle = -1;
    if (!r || r.error){
      ball.animate([{ transform: `translate(${tx - 11}px,${ty - 11}px)` }, { transform: `translate(${tx - 11}px,${p.bot - 11}px)`, opacity: 0 }], { duration: 400, fill: 'forwards' }).finished.then(() => ball.remove());
      const m = r && r.error ? String(r.error.message || '') : '';
      msg(/calma/.test(m) ? 'Calma! Espere um pouquinho entre uma moita e outra.' : /limite/.test(m) ? 'Você já mexeu em muitas moitas hoje. Volte amanhã!'
        : r && r.error ? 'Sem conexão com o servidor. A Poké Bola não foi gasta. Tente de novo.' : `Suas Poké Bolas acabaram. Novas em ${fmt(C.refill - now())}.`);
      drawHud(); C.busy = false; schedule(); return;
    }
    if (r.item){ await foundItem(r.item, ball, p, f, tx, ty, sx, sy); C.busy = false; schedule(); return; }
    // tem um Pokémon! A moita treme, a bola volta e abre a tela de captura (ele só aparece lá)
    drawHud();
    const t = tuft(i); t.classList.add('rustle');
    flash(); Music.fx('pop'); burst(tx, ty, ['#fff', '#ffd34d'], 10, 50);
    particle(tx, p.top - 6, { html: '!', cls: 'sf-heart', dx: 0, dy: -22, life: 900 });
    msg('Tem alguma coisa na grama!');
    ball.animate([{ transform: `translate(${tx - 11}px,${ty - 11}px)` }, { transform: `translate(${tx - 11}px,${ty - 60}px)`, offset: .4 }, { transform: `translate(${sx - 11}px,${sy - 11}px)`, opacity: .3 }], { duration: 700, easing: 'ease-in', fill: 'forwards' }).finished.then(() => ball.remove());
    const pre = prepMon(r.species, r.shiny);
    await wait(750); t.classList.remove('rustle');
    await openEnc({ species: r.species, shiny: !!r.shiny, candy: 0 }, false, pre);
  }

  // ----- tela de captura ("batalha"): revela o Pokémon, círculo pulsante, doces e fugir
  const E = { open: false, busy: false, sp: 0, shiny: false, given: 0, name: '', tx: .5, ty: .5, s: 1, t0: 0, raf: 0, pull: null };
  const stage = $('#cestage'), cmon = $('#cemon'), target = $('#cetarget');
  const CANDY_SVG = `<svg viewBox="0 0 20 20" shape-rendering="crispEdges" aria-hidden="true"><polygon points="0,6 5,8 5,12 0,14" fill="#1a1a1a"/><polygon points="20,6 15,8 15,12 20,14" fill="#1a1a1a"/><polygon points="1,8 5,9 5,11 1,12" fill="#ff8ac8"/><polygon points="19,8 15,9 15,11 19,12" fill="#ff8ac8"/>
    <rect x="5" y="4" width="10" height="12" fill="#1a1a1a"/><rect x="4" y="5" width="12" height="10" fill="#1a1a1a"/><rect x="5" y="5" width="10" height="10" fill="#ff5c93"/><rect x="6" y="5" width="2" height="10" fill="#fff"/><rect x="10" y="5" width="2" height="10" fill="#fff"/><rect x="14" y="6" width="1" height="8" fill="#fff"/><rect x="6" y="6" width="3" height="1" fill="#ffe0ee"/></svg>`;
  document.querySelectorAll('.cico').forEach(x => { x.innerHTML = CANDY_SVG; });
  const crOf = sp => (S.species[sp] && S.species[sp].cr) || 45;
  const chance = () => E.shiny ? 1 : Math.min(.95, 1.35 * (.04 + .21 * crOf(E.sp) / 255) * BONUS[usable()] * HAPPY[E.given]);
  const odds = p => p >= 1 ? ['#ffd34d', 'GARANTIDA (BRILHANTE)'] : p >= .5 ? ['#5cd65c', 'FACIL'] : p >= .25 ? ['#ffd34d', 'MEDIA'] : p >= .14 ? ['#ff9a3c', 'DIFICIL'] : ['#ef4a3f', 'MUITO DIFICIL'];
  const emsg = t => { $('#cemsg').textContent = t; };
  // sprite pronto antes de aparecer: GIF animado se der, senão o sprite parado (nunca troca um pelo outro na tela)
  async function prepMon(sp, shiny){
    let src = S.front[sp] || '';
    if (shiny) { try { const sh = await getShiny(); src = sh[sp] || src; } catch (e) {} }
    const gif = await PokeAnim.preload(sp, { shiny });
    return { src: gif || src, gif: !!gif };
  }
  function drawEncBar(){
    $('#ceballs').innerHTML = ['poke', 'great', 'ultra'].map(b => { const n = C[KEY[b]];
      return `<button data-b="${b}" aria-pressed="${b === usable() && n > 0}" ${n ? '' : 'disabled'}><span class="ball${b === 'poke' ? '' : ' ' + b}">${SPR.ballImg(b)}</span>${b === 'poke' ? 'POKE' : b.toUpperCase()} <b>${n}</b></button>`; }).join('');
    const cb = $('#cecandy'); cb.querySelector('b').textContent = `x${C.candy}`; cb.disabled = E.given >= 3 || C.candy <= 0;
    cb.title = E.given >= 3 ? 'Ele já está muito feliz' : C.candy <= 0 ? 'Sem doces (compre no Market)' : 'Dar um doce (tecla D)';
    $('#cejoy').innerHTML = 'FELIZ ' + [0, 1, 2].map(k => `<i class="${k < E.given ? 'on' : ''}">♥</i>`).join('');
    $('#cejoy').setAttribute('aria-label', `Felicidade ${E.given} de 3`);
    const [col, txt] = odds(chance());
    stage.style.setProperty('--rc', col); $('#ceodds').textContent = `CHANCE: ${txt}`;
  }
  function placeTarget(){
    // lugar aleatório, longe da caixa do nome (canto de cima) e da mensagem (embaixo)
    let x, y, k = 0; do { x = .14 + Math.random() * .72; y = .3 + Math.random() * .42; k++; } while (k < 20 && x < .45 && y < .38);
    E.tx = x; E.ty = y; target.style.left = (x * 100).toFixed(1) + '%'; target.style.top = (y * 100).toFixed(1) + '%';
    target.hidden = false; target.style.animation = 'none'; void target.offsetWidth; target.style.animation = '';
    E.t0 = performance.now();
  }
  // o anel de dentro encolhe e volta: menor = arremesso melhor
  function pulse(t){
    if (!E.open) { E.raf = 0; return; }
    const P = 1500, u = ((t - E.t0) % P) / P;
    E.s = reduced ? .7 : 1 - .72 * (u < .85 ? u / .85 : 1);
    target.style.setProperty('--s', E.s.toFixed(3));
    E.raf = requestAnimationFrame(pulse);
  }
  const quality = () => E.s < .45 ? 2 : E.s < .72 ? 1 : 0;
  function popText(x, y, text, cls){
    const q = document.createElement('div'); q.className = 'ce-q ' + (cls || ''); q.textContent = text; q.style.left = x + 'px'; q.style.top = y + 'px'; stage.appendChild(q);
    q.animate([{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 -8px', offset: .25 }, { opacity: 1, translate: '0 -18px', offset: .75 }, { opacity: 0, translate: '0 -26px' }], { duration: 1100, fill: 'forwards' }).finished.then(() => q.remove());
  }
  function sparks(x, y, cols, n = 12, spread = 60){
    for (let k = 0; k < n; k++){ const a = Math.PI * 2 * k / n + Math.random() * .3, d = spread * (.5 + Math.random() * .6);
      const p = document.createElement('div'); p.className = 'sf-p'; p.style.background = cols[k % cols.length]; p.style.zIndex = 16; p.style.width = p.style.height = (5 + Math.random() * 4) + 'px'; stage.appendChild(p);
      p.animate([{ transform: `translate(${x}px,${y}px)`, opacity: 1 }, { transform: `translate(${x + Math.cos(a) * d}px,${y + Math.sin(a) * d}px)`, opacity: 0 }], { duration: 500 + Math.random() * 300, easing: 'cubic-bezier(.2,.8,.4,1)', fill: 'forwards' }).finished.then(() => p.remove()); }
  }
  function stageFlash(col = '#fff', ms = 260){ const f = document.createElement('div'); f.style.cssText = `position:absolute;inset:0;background:${col};z-index:44;pointer-events:none`; stage.appendChild(f); return f.animate([{ opacity: .9 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).finished.then(() => f.remove()); }
  function monBox(){ const sr = stage.getBoundingClientRect(), r = cmon.getBoundingClientRect(); return { x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height * .6, w: r.width, h: r.height, top: r.top - sr.top }; }

  async function openEnc(enc, resumed, pre){
    E.open = true; E.busy = true; E.sp = enc.species; E.shiny = !!enc.shiny; E.given = enc.candy || 0; E.name = nameOf(enc.species);
    C.busy = true; stopRustle();
    $('#sfenc').querySelector('.ce-result')?.remove();
    cmon.classList.remove('on'); cmon.getAnimations().forEach(a => a.cancel()); PokeAnim.reset(cmon); cmon.removeAttribute('src');
    target.hidden = true; $('#cename').textContent = '???'; emsg(resumed ? 'Um Pokémon ainda está esperando por você...' : 'Um Pokémon selvagem apareceu!');
    field.hidden = true; $('.sf-last').hidden = true; $('#sfenc').hidden = false; drawHud();
    if (!resumed) { await stageFlash('#fff', 420); }
    if (window.innerWidth < 900) $('#sfenc').scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    const m = await (pre || prepMon(E.sp, E.shiny));
    if (!E.open) return;
    // mostra só depois que o sprite certo (animado ou parado) está carregado e encaixado
    await new Promise(res => { if (cmon.getAttribute('src') === m.src && cmon.complete) return res(); cmon.onload = cmon.onerror = () => res(); cmon.src = m.src; });
    cmon.alt = E.name;
    PokeAnim.attach(cmon, E.sp, { shiny: E.shiny, noGif: !m.gif });
    await Promise.race([PokeAnim.ready(cmon), wait(1200)]);
    if (!E.open) return;
    cmon.classList.add('on');
    Music.fx('pop');
    await cmon.animate([{ opacity: 0, filter: 'brightness(0) invert(1)', transform: 'scale(.3)' }, { opacity: 1, filter: 'brightness(0) invert(1)', transform: 'scale(1.08)', offset: .55 }, { opacity: 1, filter: 'brightness(1)', transform: 'scale(1)' }], { duration: reduced ? 1 : 650, easing: 'ease-out' }).finished;
    PokeAnim.act(cmon, 'surprise');
    $('#cename').innerHTML = `${esc(pixTxt(E.name))}${E.shiny ? ' <span class="st">★</span>' : ''}`;
    if (E.shiny) { const b = monBox(); for (let k = 0; k < 3; k++) setTimeout(() => sparks(b.x, b.y - b.h * .2, ['#fff', '#ffd34d', '#9ff0cc'], 10, 70), k * 220); Music.fx('shiny'); }
    emsg(resumed ? `${E.name} ainda está aqui! Toque no círculo para lançar a bola.` : E.shiny ? `Um ${E.name} BRILHANTE apareceu! Brilhantes sempre ficam na primeira bola. Toque no círculo!` : `Um ${E.name} selvagem apareceu! Toque no círculo para lançar a bola.`);
    drawEncBar(); placeTarget(); if (!E.raf) E.raf = requestAnimationFrame(pulse);
    E.busy = false;
  }
  function closeEnc(){
    E.open = false; E.busy = false; cancelAnimationFrame(E.raf); E.raf = 0;
    cmon.getAnimations().forEach(a => a.cancel()); PokeAnim.reset(cmon); cmon.classList.remove('on');
    target.hidden = true; $('#sfenc').hidden = true; $('#sfenc').querySelector('.ce-result')?.remove();
    field.hidden = false; $('.sf-last').hidden = false;
    C.busy = false; drawHud(); drawLast(); schedule();
  }

  async function throwBall(q){
    if (!E.open || E.busy) return;
    if (total() <= 0) { Music.fx('nope'); emsg(C.refill ? `Suas bolas acabaram. Novas em ${fmt(C.refill - now())}, ou compre no Market. Ele vai esperar um pouco.` : 'Suas bolas acabaram. Compre mais no Market.'); return; }
    E.busy = true;
    const kind = usable(), sr = stage.getBoundingClientRect(), W = sr.width, H = sr.height;
    const tx = E.tx * W, ty = E.ty * H, req = catchReq(kind, q).catch(e => ({ error: e }));
    target.hidden = true;
    popText(tx, ty - 34, ['BOM!', 'OTIMO!', 'EXCELENTE!'][q], ['', 'gr', 'ex'][q]);
    Music.fx('throw');
    const ball = document.createElement('div'); ball.className = `ball sfball ${kind === 'poke' ? '' : kind}`; ball.innerHTML = SPR.ballImg(kind); stage.appendChild(ball);
    const sx = W / 2, sy = H + 12, kf = [];
    for (let k = 0; k <= 14; k++){ const t = k / 14; kf.push({ transform: `translate(${sx + (tx - sx) * t - 15}px,${sy + (ty - sy) * t - Math.sin(t * Math.PI) * H * .22 - 15}px) rotate(${t * 1080}deg) scale(${1.4 - .4 * t})` }); }
    await ball.animate(kf, { duration: reduced ? 200 : 600, easing: 'linear', fill: 'forwards' }).finished;
    const r = await req;
    if (r.error){
      const m = String(r.error.message || '');
      ball.animate([{ transform: `translate(${tx - 15}px,${ty - 15}px)` }, { transform: `translate(${tx - 15}px,${H}px)`, opacity: 0 }], { duration: 400, fill: 'forwards' }).finished.then(() => ball.remove());
      if (/sem encontro/.test(m)) { emsg(`${E.name} não está mais aqui.`); await wait(1400); closeEnc(); return; }
      emsg(/sem bolas/.test(m) ? 'Suas bolas acabaram.' : 'Sem conexão com o servidor. A bola não foi gasta. Tente de novo.');
      drawHud(); placeTarget(); E.busy = false; return;
    }
    drawHud();
    // o Pokémon vira luz e é puxado para dentro da bola
    stageFlash('#fff', 200); Music.fx('pop'); sparks(tx, ty, ['#fff', '#ffd34d'], 10, 40);
    const b = monBox(), dx = tx - b.x, dy = ty - b.y;
    E.pull = cmon.animate([{ transform: 'translate(0,0) scale(1)', filter: 'brightness(1)', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) scale(.05)`, filter: 'brightness(6) sepia(1) hue-rotate(-40deg) saturate(6)', opacity: 0 }], { duration: reduced ? 1 : 420, easing: 'ease-in', fill: 'forwards' });
    ball.animate([{ transform: `translate(${tx - 15}px,${ty - 15}px)` }, { transform: `translate(${tx - 15}px,${ty - 30}px) rotate(-20deg)` }], { duration: 300, fill: 'forwards' });
    await E.pull.finished;
    // cai, balança
    const gy = Math.min(H - 70, ty + 46);
    Music.fx('drop');
    await ball.animate([{ transform: `translate(${tx - 15}px,${ty - 30}px)` }, { transform: `translate(${tx - 15}px,${gy - 15}px)`, offset: .6 }, { transform: `translate(${tx - 15}px,${gy - 27}px)`, offset: .8 }, { transform: `translate(${tx - 15}px,${gy - 15}px)` }], { duration: 520, easing: 'ease-in', fill: 'forwards' }).finished;
    emsg('...');
    for (let k = 0; k < r.shakes; k++){
      await wait(450); Music.fx('wobble');
      await ball.animate([{ transform: `translate(${tx - 15}px,${gy - 15}px) rotate(0)` }, { transform: `translate(${tx - 19}px,${gy - 15}px) rotate(-30deg)` }, { transform: `translate(${tx - 11}px,${gy - 15}px) rotate(30deg)` }, { transform: `translate(${tx - 15}px,${gy - 15}px) rotate(0)` }], { duration: 440, easing: 'ease-in-out', fill: 'forwards' }).finished;
      emsg('.'.repeat(3 + (k + 1) * 2));
    }
    await wait(450);
    if (r.caught){
      Music.fx('click'); sparks(tx, gy, ['#ffd34d', '#fff', '#ffd34d', '#ef4a3f'], 16, 70);
      ball.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(.55)' }], { duration: 300, fill: 'forwards' });
      await wait(250); Music.fx('catch');
      drawLast(); render(); PC.refresh(); drawHud();
      emsg(r.drop ? `Peguei! ${E.name} foi capturado e estava segurando ${dropName(r.drop)}!` : `Peguei! ${E.name} foi capturado!`);
      if (r.drop) { Music.fx('item'); popText(tx, gy - 40, 'ITEM!', 'gr'); }
      await wait(900);
      const res = document.createElement('div'); res.className = 'ce-result';
      res.innerHTML = `<div><h3>PEGUEI!</h3><img src="${cmon.getAttribute('src')}" alt=""><span>${esc(E.name)}${E.shiny ? ' ★ BRILHANTE' : ''} foi para o PC${r.is_new ? ' e entrou na Pokédex' : ''}.</span><span>+${Market.catchGain(r)} POKEMOEDAS</span>${dropHtml(r.drop)}
        <div class="row"><button class="btn primary" data-ce="back">Voltar para a grama</button><button class="btn" data-ce="pc" data-c="${r.catch_id}">Ver no PC</button></div></div>`;
      stage.appendChild(res); ball.remove(); res.querySelector('[data-ce="back"]').focus();
      return;   // E.busy fica true até fechar
    }
    // escapou
    stageFlash('#fff', 260); Music.fx('escape'); ball.remove(); sparks(tx, gy, ['#fff', '#ef4a3f'], 10, 40);
    E.pull.reverse(); await E.pull.finished; E.pull.cancel(); E.pull = null;
    PokeAnim.act(cmon, 'shake');
    if (r.fled){
      emsg(`Ah, não! ${E.name} escapou e fugiu!`);
      await wait(700);
      const dir = Math.random() < .5 ? -1 : 1;
      await cmon.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${dir * 30}px,-24px)`, offset: .3 }, { transform: `translate(${dir * W * .7}px,0)`, opacity: 0 }], { duration: reduced ? 1 : 800, easing: 'ease-in', fill: 'forwards' }).finished;
      await wait(500); emsg(''); closeEnc();
      msg(`${E.name} fugiu. Fique de olho na grama!`);
      return;
    }
    emsg(r.shakes === 2 ? `Ah, não! Foi por pouco... ${E.name} escapou da bola!` : `${E.name} escapou da bola!`);
    if (total() <= 0) emsg(`${E.name} escapou e suas bolas acabaram! Compre no Market (ele espera um pouco) ou fuja.`);
    drawEncBar(); placeTarget(); E.busy = false;
  }

  // item que o Pokémon capturado estava segurando (sorteado no servidor)
  const DROP_BALL = { great: 'Great Ball', ultra: 'Ultra Ball' };
  const dropName = k => k === 'candy' ? '2 Doces' : DROP_BALL[k] || (ITEMS[k] && ITEMS[k].name) || k;
  function dropHtml(k){
    if (!k) return '';
    const ic = k === 'candy' ? CANDY_SVG : DROP_BALL[k] ? `<span class="ball ${k}">${SPR.ballImg(k)}</span>` : ITEMS[k] ? ITEMS[k].icon : '';
    const where = k === 'candy' ? 'Foi para os doces.' : DROP_BALL[k] ? 'Foi para a bolsa.' : 'Foi para a Bag.';
    return `<span class="ce-drop"><i>${ic}</i>Ele estava segurando ${esc(dropName(k))}! ${where}</span>`;
  }
  async function giveCandy(){
    if (!E.open || E.busy) return;
    if (E.given >= 3) { Music.fx('nope'); emsg(`${E.name} já está muito feliz! Agora é com a bola.`); return; }
    if (C.candy <= 0) { Music.fx('nope'); emsg('Você não tem doces. Ache nas moitas ou compre no Market.'); return; }
    E.busy = true; target.hidden = true;
    const req = candyReq().then(g => ({ g })).catch(e => ({ error: e }));
    const sr = stage.getBoundingClientRect(), b = monBox(), sx = sr.width / 2, sy = sr.height + 10;
    const c = document.createElement('div'); c.className = 'ce-fly'; c.innerHTML = CANDY_SVG; stage.appendChild(c);
    const kf = []; for (let k = 0; k <= 10; k++){ const t = k / 10; kf.push({ transform: `translate(${sx + (b.x - sx) * t - 15}px,${sy + (b.y - sy) * t - Math.sin(t * Math.PI) * sr.height * .2 - 15}px) rotate(${t * 540}deg)` }); }
    Music.blip(880, .05);
    await c.animate(kf, { duration: reduced ? 1 : 520, easing: 'linear', fill: 'forwards' }).finished;
    const r = await req; c.remove();
    if (r.error){
      const m = String(r.error.message || '');
      emsg(/satisfeito/.test(m) ? `${E.name} já está muito feliz!` : /sem doce/.test(m) ? 'Você não tem doces.' : /sem encontro/.test(m) ? `${E.name} não está mais aqui.` : 'Sem conexão com o servidor. O doce não foi gasto.');
      if (/sem encontro/.test(m)) { await wait(1200); closeEnc(); return; }
      placeTarget(); E.busy = false; drawEncBar(); return;
    }
    E.given = r.g; PokeAnim.act(cmon, 'happy'); Music.fx('heart');
    for (let k = 0; k < 3; k++) setTimeout(() => popText(b.x + (k - 1) * 26, b.top + 10, '♥', 'heart-p'), k * 120);
    const [, txt] = odds(chance());
    emsg(E.given >= 3 ? `${E.name} amou os doces! Está muito feliz (chance ${txt.toLowerCase()}).` : `${E.name} comeu o doce e ficou mais feliz! (${E.given} de 3)`);
    drawHud(); drawEncBar(); placeTarget(); E.busy = false;
  }
  async function runAway(){
    if (!E.open || E.busy) return;
    E.busy = true; target.hidden = true; Music.fx('escape');
    fleeReq().catch(e => console.warn('fugir', e.message));
    emsg('Você fugiu em segurança!');
    await cmon.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduced ? 1 : 350, fill: 'forwards' }).finished;
    await wait(250); closeEnc(); msg(`Você deixou ${E.name} para lá. Fique de olho na grama!`);
  }
  // toque/clique: dentro do círculo (com folga) lança; fora, só avisa
  stage.addEventListener('pointerdown', e => {
    if (!E.open || E.busy || target.hidden || e.target.closest('.ce-result')) return;
    const sr = stage.getBoundingClientRect(), x = e.clientX - sr.left, y = e.clientY - sr.top;
    const tr = target.getBoundingClientRect(), rad = tr.width / 2, d = Math.hypot(x - E.tx * sr.width, y - E.ty * sr.height);
    if (d <= rad * 1.45) { e.preventDefault(); throwBall(quality()); }
    else { Music.blip(220, .04); emsg('Toque dentro do círculo para lançar a bola!'); }
  });
  target.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (!E.busy) throwBall(quality()); } });
  stage.addEventListener('click', e => {
    const b = e.target.closest('[data-ce]'); if (!b) return;
    closeEnc(); msg('Fique de olho na grama...');
    if (b.dataset.ce === 'pc') { PC.select(+b.dataset.c); location.hash = 'pc'; }
  });
  $('#ceballs').addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b && !b.disabled) pick(b.dataset.b); });
  $('#cecandy').addEventListener('click', giveCandy);
  $('#cerun').addEventListener('click', runAway);

  // a moita tinha um item: ele sai da grama, vai para a bolsa e a bola lançada volta
  async function foundItem(item, ball, p, f, tx, ty, sx, sy){
    const bi = ITEMS[item], candy = item === 'candy';
    const it = document.createElement('div'); it.className = bi || candy ? 'sf-item sf-bitem' : `ball sf-item ${item === 'poke' ? '' : item}`; it.innerHTML = candy ? CANDY_SVG : bi ? bi.icon : SPR.ballImg(item); field.appendChild(it);
    flash(); Music.fx('pop'); burst(tx, ty, ['#ffd34d', '#fff', '#9ff0cc'], 14, 60);
    ball.animate([{ transform: `translate(${tx - 11}px,${ty - 11}px)` }, { transform: `translate(${tx - 11}px,${p.bot - 11}px)`, opacity: .9 }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
    await it.animate([{ transform: `translate(${tx - 17}px,${p.top + p.w * .3 - 17}px) scale(.2)`, opacity: 0 }, { transform: `translate(${tx - 17}px,${p.top - 34}px) scale(1.3)`, opacity: 1, offset: .6 }, { transform: `translate(${tx - 17}px,${p.top - 26}px) scale(1)`, opacity: 1 }], { duration: 520, easing: 'ease-out', fill: 'forwards' }).finished;
    Music.fx('item');
    const a = bi ? `uma ${bi.name}` : item === 'ultra' ? 'uma Ultra Ball' : item === 'great' ? 'uma Great Ball' : 'uma Poké Bola';
    msg(candy ? 'Você achou 3 Doces na grama! Dê doces na tela de captura para o Pokémon ficar feliz.' : bi ? `Você achou ${a} escondida na grama! Ela foi para a Bag e serve na Batalha.` : `Você achou ${a} escondida na grama! Ela foi para a bolsa.`);
    for (let k = 0; k < 2; k++) setTimeout(() => burst(tx, p.top - 10, ['#fff', '#ffd34d'], 8, 40), 150 + k * 250);
    await wait(900);
    const dest = candy ? $('#sfcandy') : bi ? $('#sfbag') : $('#sfpick [data-b="' + item + '"]'), box = dest.getBoundingClientRect();
    const hx = box.left - f.left + box.width / 2, hy = box.top - f.top + box.height / 2;
    ball.animate([{ transform: `translate(${tx - 11}px,${p.bot - 11}px)`, opacity: .9 }, { transform: `translate(${sx - 11}px,${sy - 11}px)`, opacity: 0 }], { duration: 600, easing: 'ease-in', fill: 'forwards' }).finished.then(() => ball.remove());
    await it.animate([{ transform: `translate(${tx - 17}px,${p.top - 26}px) scale(1)`, opacity: 1 }, { transform: `translate(${hx - 17}px,${hy - 17}px) scale(.5)`, opacity: .2 }], { duration: 650, easing: 'ease-in', fill: 'forwards' }).finished;
    it.remove(); drawHud(); Music.fx('click');
    const btn = dest; btn.classList.remove('bump'); void btn.offsetWidth; btn.classList.add('bump');
    await wait(400);
  }
  function pick(b){
    const say = E.open ? emsg : msg;
    if (E.open && E.busy) return;
    if (!C[KEY[b]]) { Music.fx('nope'); say(`Você não tem ${b === 'poke' ? 'Poké Bolas' : BALL[b] + 's'}.`); return; }
    C.ball = b; Music.blip(880, .05); drawHud();
    say(`${BALL[b]} pronta${b === 'poke' ? '' : ` (chance de captura x${String(BONUS[b]).replace('.', ',')})`}. ${E.open ? 'Toque no círculo!' : 'Espere a grama se mexer!'}`);
  }
  $('#sfpick').addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b && !b.disabled) pick(b.dataset.b); });
  tuftsBox.addEventListener('click', e => { const t = e.target.closest('[data-t]'); if (t) throwAt(+t.dataset.t); });
  field.addEventListener('click', e => { if (!e.target.closest('[data-t]') && !C.busy && C.rustle < 0 && e.target.closest('#sffield')) msg('Nada por aqui. Espere uma moita balançar!'); });
  document.addEventListener('keydown', e => {
    if (!C.active || e.repeat || e.target.matches('input,select,textarea')) return;
    if (E.open) {
      if (e.key === ' ' && !e.target.closest('button:not(#cetarget)')) { e.preventDefault(); if (!E.busy && !target.hidden) throwBall(quality()); return; }
      const k = e.key.toLowerCase();
      if (k === 'd') { giveCandy(); return; }
      if (k === 'f' || k === 'escape') { runAway(); return; }
      const nb = { '1': 'poke', '2': 'great', '3': 'ultra' }[e.key]; if (nb) pick(nb);
      return;
    }
    if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('button')) { e.preventDefault(); if (C.rustle >= 0) throwAt(C.rustle); else if (total() > 0) msg('Espere uma moita balançar!'); }
    const nb = { '1': 'poke', '2': 'great', '3': 'ultra' }[e.key]; if (nb && !C.busy) pick(nb);
  });

  function tick(){
    if (total() <= 0 && C.refill && C.refill - now() <= 0 && !C.reloading){ C.reloading = true; load().finally(() => { C.reloading = false; if (total() > 0) msg('Suas 30 Poké Bolas voltaram! Fique de olho na grama.'); }); }
    drawHud();
  }
  function enter(){
    C.active = true; drawHud(); drawLast();
    if (!C.loaded) load();
    else if (C.enc && !E.open) { openEnc(C.enc, true); }
    msg(total() > 0 ? 'Fique de olho na grama. Quando uma moita balançar, clique nela!' : `Suas Poké Bolas acabaram. Novas em ${fmt(C.refill - now())}, ou compre mais no Market.`);
    clearInterval(C.clock); C.clock = setInterval(tick, 1000);
    if (!C.busy) schedule();
  }
  // sair da tela não solta o Pokémon: ele espera (até 30 min) e volta quando você voltar
  function leave(){ C.active = false; stopRustle(); clearInterval(C.clock); if (E.open && !E.busy) closeEnc(); }
  Rank.onProfile(() => { C.loaded = false; load(); });

  // ----- usado pelo Market
  function applyBag(b, g, u, refill, sn){ setState(b, g, u, refill, sn); drawHud(); }
  function localBuy(ball, qty){
    const d = lload();
    if (!ltotal(d) && d.refill && d.refill <= Date.now()){ d.balls = MAX; d.great = d.ultra = 0; d.refill = null; }
    if (ltotal(d) + qty > MAX) { const e = new Error('bolsa cheia'); e.hint = String(MAX - ltotal(d)); throw e; }
    d[KEY[ball]] += qty; d.refill = null; lsave(d); applyBag(d.balls, d.great, d.ultra, null);
    return { balls: d.balls, great: d.great, ultra: d.ultra };
  }
  const bag = () => ({ balls: C.balls, great: C.great, ultra: C.ultra, candy: C.candy, refill: C.refill, now: now(), loaded: C.loaded, err: C.err });
  // doces comprados no Market (online o banco devolve o total; sem servidor guarda aqui)
  function setCandy(n){ C.candy = n; drawHud(); }
  function localCandy(qty){ const d = lload(); if (d.candy + qty > CANDY_MAX) { const e = new Error('bolsa cheia'); e.hint = String(CANDY_MAX - d.candy); throw e; } d.candy += qty; lsave(d); setCandy(d.candy); return d.candy; }
  // ovo chocado: no servidor já está no PC; sem servidor guarda aqui
  function addCatch(c){ if (C.loaded) { C.catches.unshift(c); C.species.add(c.species); } render(); drawLast(); PC.refresh(); }
  function localAdd(sp, shiny){
    const d = lload(), is_new = !d.catches.some(c => c.species === sp), id = d.seq++;
    d.catches.unshift({ id, species: sp, shiny, nickname: null, friendship: 0, caught_at: new Date().toISOString() }); lsave(d);
    C.catches = d.catches; syncSpecies(); Rank.submit('safari', C.species.size, true); render(); drawLast(); PC.refresh();
    return { id, is_new };
  }
  // PokéLuxo: o Pokémon do PC ganhou roupa (online o banco já gravou)
  function setForm(id, form, server){
    if (!server) { const d = lload(), x = d.catches.find(k => k.id === id); if (x) { x.form = form; lsave(d); } }
    const c = C.catches.find(k => k.id === id); if (c) c.form = form;
    render(); drawLast(); PC.refresh();
  }
  return { load, enter, leave, act, setForm, label, nameOf, applyBag, localBuy, bag, fmt, addCatch, localAdd, drawHud, setCandy, localCandy, CANDY_MAX, CANDY_SVG, has: sid => C.species.has(sid), get count(){ return C.species.size; }, get catches(){ return C.catches; }, get loaded(){ return C.loaded; } };
})();

