// ---------- v65 (2026-12-20): Laço Amigo (#laco). Minijogo com regras próprias: desenhe voltas em volta de um Pokémon
// selvagem com o dedo ou o mouse até ele confiar em você. Se ele encostar na linha ou a onda de energia dele cruzar a linha,
// o laço quebra e gasta energia. O servidor sorteia o Pokémon e paga o prêmio (migração 0045: 3 saídas por dia).
const Lasso = (() => {
  const W = 720, H = 450, TIME = 75, DECAY_MS = 5000;
  const TIERS = {
    1: { n: 'Trilha do Bosque', lv: 12, loops: 4, coins: 60, speed: 92, hit: 20, wave: [5200, 7600], pool: [10, 16, 19, 43, 69, 161, 165, 187, 263, 265, 396, 399, 504, 506], bg: ['#7fcf6a', '#4f9f45'] },
    2: { n: 'Beira do Rio', lv: 22, loops: 6, coins: 100, speed: 128, hit: 25, wave: [4200, 6400], pool: [25, 37, 58, 60, 77, 102, 133, 179, 194, 216, 280, 300, 403, 417, 427, 570], bg: ['#8fd6b0', '#4f9f86'] },
    3: { n: 'Encosta da Montanha', lv: 32, loops: 8, coins: 160, speed: 168, hit: 34, wave: [3400, 5200], pool: [123, 127, 128, 147, 214, 227, 246, 287, 333, 359, 371, 443, 447, 610, 633], bg: ['#c9b48a', '#8a7650'] },
  };
  const K = { phase: 'lobby', st: null, run: null, busy: false, active: false, raf: 0 };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const body = () => $('#lcbody');
  const say = t => { const m = $('#lcmsg'); if (m) m.innerHTML = t; };
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  const lkey = () => 'pokehub-laco:' + (Rank.me && Rank.me.id || 'local');
  const spr = (sp, sh) => (sh && S.shiny && S.shiny[sp]) || S.front[sp] || '';
  const nm = sp => (typeof Safari !== 'undefined' && Safari.nameOf) ? Safari.nameOf(sp) : '#' + sp;

  // ----- estado
  function lload(){ let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} d = d && typeof d === 'object' ? d : {}; if (d.day !== today()) Object.assign(d, { day: today(), runs: 0 }); d.friends = d.friends || 0; return d; }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  async function load(){
    K.st = null;
    if (online()) { try { K.st = one(await Rank.rpc('pokehub_ranger_state', ids())); } catch (e) { console.warn('laco', e.message); K.st = null; } }
    if (!K.st) { const d = lload(); K.st = { local: true, runs_today: d.runs, day_limit: 3, friends: d.friends }; }
    hud();
  }
  function hud(){
    const s = K.st || { runs_today: 0, day_limit: 3, friends: 0 };
    $('#lcday').textContent = `HOJE ${s.runs_today}/${s.day_limit}`;
    $('#lcfr').innerHTML = `Amigos <b>${s.friends || 0}</b>`;
  }

  // ----- saguão: as 3 trilhas
  function lobby(){
    K.phase = 'lobby';
    const s = K.st, left = s.day_limit - s.runs_today;
    body().innerHTML = `<div class="lc-lobby">
      <p class="lc-intro">Desenhe <b>voltas em volta do Pokémon</b> até ele confiar em você. Cuidado: se ele encostar na linha, ou se a <b>onda de energia</b> dele cruzar a linha, o laço quebra e gasta energia. ${left > 0 ? `${falt(left)} <b>${left}</b> saída${left === 1 ? '' : 's'} hoje.` : 'As saídas de hoje acabaram: volte amanhã!'}</p>
      <div class="lc-trails">${Object.entries(TIERS).map(([k, t]) => `<button type="button" class="lc-trail t${k}" data-tier="${k}" ${left > 0 ? '' : 'disabled'}>
        <span class="lc-tart" aria-hidden="true">${t.pool.slice(0, 3).map((sp, i) => `<img src="${spr(sp)}" alt="" style="--i:${i}">`).join('')}</span>
        <b>${t.n}</b><small>Nível ${t.lv} · ${t.loops} voltas</small><span class="lc-prize"><i class="coin" aria-hidden="true"></i> ${t.coins} e o Pokémon vai para o PC</span></button>`).join('')}</div></div>`;
    say(s.local ? 'Sem conexão: dá para jogar e ganhar PokéMoedas, mas o Pokémon amigo só vai para o PC com a conta conectada.' : '');
  }

  // ----- a saída
  async function start(tier){
    if (K.busy || K.phase !== 'lobby') return; K.busy = true;
    try {
      const t = TIERS[tier]; let sp, sh = false;
      if (!K.st.local) {
        try { const r = one(await Rank.rpc('pokehub_ranger_start', { ...ids(), p_tier: +tier })); K.st = r; sp = r.species; sh = !!r.shiny; hud(); }
        catch (e) { Music.fx('nope'); say(/limite/.test(e.message) ? 'As saídas de hoje acabaram. Volte amanhã!' : 'Sem conexão com o servidor. Tente de novo.'); return; }
      } else { const d = lload(); d.runs++; lsave(d); K.st.runs_today = d.runs; hud(); sp = t.pool[Math.floor(Math.random() * t.pool.length)]; }
      const img = new Image(); img.src = spr(sp, sh);
      K.run = { tier: +tier, t, sp, sh, img, x: W / 2, y: H / 2, vx: 0, vy: 0, turn: 0, dash: 0, loops: 0, energy: 100, line: [], drawing: false,
        waves: [], nextWave: 0, warn: 0, hearts: [], sparks: [], lastLoop: 0, t0: performance.now(), wall0: Date.now(), left: TIME, shake: 0, flash: 0, done: false, msgT: 0 };
      K.phase = 'play'; Music.fx('rustle');
      arena(); say(`Um <b>${esc(nm(sp))}</b>${sh ? ' ★ brilhante' : ''} selvagem! Desenhe ${t.loops} voltas em volta dele.`);
      const r = K.run; r.lastLoop = r.t0; r.nextWave = r.t0 + 2600; K.last = r.t0;
      cancelAnimationFrame(K.raf); K.raf = requestAnimationFrame(loop);
    } finally { K.busy = false; }
  }
  function arena(){
    const r = K.run;
    body().innerHTML = `<div class="lc-play">
      <div class="lc-bars"><span class="lc-lb">CONFIANÇA</span><div class="lc-loops" id="lcloops">${Array.from({ length: r.t.loops }, () => '<i></i>').join('')}</div>
        <span class="lc-lb">LAÇO</span><div class="lc-en" id="lcen"><i></i></div><b class="lc-time num" id="lctime">${TIME}</b></div>
      <canvas id="lccv" class="lc-cv" width="${W * 2}" height="${H * 2}" aria-label="Clareira: desenhe voltas em volta do Pokémon"></canvas>
      <div class="lc-end"><button type="button" class="btn" id="lcstop">Desistir</button></div></div>`;
    const cv = $('#lccv');
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
    bars();
  }
  function bars(){
    const r = K.run; if (!r) return;
    document.querySelectorAll('#lcloops i').forEach((el, i) => el.classList.toggle('on', i < r.loops));
    const en = $('#lcen'); if (en) { en.firstElementChild.style.width = Math.max(0, r.energy) + '%'; en.classList.toggle('low', r.energy <= 35); }
    const tm = $('#lctime'); if (tm) { tm.textContent = Math.max(0, Math.ceil(r.left)); tm.classList.toggle('low', r.left <= 15); }
  }

  // ----- desenho com o dedo
  function pos(e){ const b = $('#lccv').getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * W, y: (e.clientY - b.top) / b.height * H }; }
  function down(e){
    const r = K.run; if (!r || K.phase !== 'play') return;
    e.preventDefault(); try { e.target.setPointerCapture(e.pointerId); } catch (er) {}
    r.drawing = true; r.line = [pos(e)];
  }
  function move(e){
    const r = K.run; if (!r || !r.drawing || K.phase !== 'play') return;
    e.preventDefault();
    const p = pos(e), L = r.line, q = L[L.length - 1];
    if (Math.hypot(p.x - q.x, p.y - q.y) < 6) return;
    L.push(p);
    if (L.length > 500) L.splice(0, L.length - 500);
    closeCheck();
  }
  function up(){ const r = K.run; if (r) { r.drawing = false; r.line = []; } }
  // o segmento novo cruzou a própria linha? então fechou uma volta
  function cross(a, b, c, d){
    const den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x); if (!den) return null;
    const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den, u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den;
    return t > 0 && t < 1 && u > 0 && u < 1 ? { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) } : null;
  }
  function inside(poly, x, y){ let o = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) o = !o; } return o; }
  function area(poly){ let s = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) s += (poly[j].x + poly[i].x) * (poly[j].y - poly[i].y); return Math.abs(s / 2); }
  function closeCheck(){
    const r = K.run, L = r.line, n = L.length; if (n < 8) return;
    const a = L[n - 2], b = L[n - 1];
    for (let i = n - 5; i >= 1; i--) {
      const x = cross(L[i - 1], L[i], a, b); if (!x) continue;
      const poly = [x, ...L.slice(i, n - 1)];
      if (inside(poly, r.x, r.y) && area(poly) > 4000) gotLoop();
      r.line = [x, b];
      return;
    }
    // voltou quase em cima de um ponto antigo sem cruzar (volta bem certinha): também fecha
    for (let i = n - 16; i >= 0; i--) {
      if (Math.hypot(L[i].x - b.x, L[i].y - b.y) > 10) continue;
      const poly = L.slice(i, n);
      if (inside(poly, r.x, r.y) && area(poly) > 4000) gotLoop();
      r.line = [b];
      return;
    }
  }
  function gotLoop(){
    const r = K.run; r.loops++; r.lastLoop = performance.now();
    for (let i = 0; i < 4; i++) r.hearts.push({ x: r.x + (Math.random() - .5) * 60, y: r.y - 30, vy: -30 - Math.random() * 20, life: 1 });
    Music.blip(660 + r.loops * 70, .06); bars();
    if (r.loops >= r.t.loops) win();
    else say(`Mais uma volta! <b>${r.loops}/${r.t.loops}</b>`);
  }
  function breakLine(why){
    const r = K.run; if (!r || r.done) return;
    if (r.line.length > 1) for (let i = 0; i < r.line.length; i += 6) r.sparks.push({ x: r.line[i].x, y: r.line[i].y, vx: (Math.random() - .5) * 90, vy: (Math.random() - .5) * 90, life: .6 });
    r.line = []; r.drawing = false; r.energy -= r.t.hit; r.shake = .35; r.flash = .25;
    Music.fx('nope'); if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) {}
    say(why === 'wave' ? 'A onda de energia cortou o laço!' : `O ${esc(nm(r.sp))} encostou na linha e o laço quebrou!`);
    bars();
    if (r.energy <= 0) lose('energy');
  }
  // distância do ponto ao segmento
  function dseg(p, a, b){ const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy; let t = l ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); }

  // ----- o laço do jogo
  function loop(now){
    const r = K.run; if (!r || K.phase !== 'play' && K.phase !== 'anim') return;
    const dt = Math.min(.05, (now - (K.last || now)) / 1000); K.last = now;
    if (K.phase === 'play' && !r.done) step(r, now, dt);
    fxStep(r, dt); draw(r, now);
    K.raf = requestAnimationFrame(loop);
  }
  function step(r, now, dt){
    r.left -= dt;
    if (r.left <= 0) { r.left = 0; bars(); return lose('time'); }
    if (Math.floor(r.left + dt) !== Math.floor(r.left)) bars();
    // a confiança cai se você demora para fechar outra volta
    if (r.loops > 0 && now - r.lastLoop > DECAY_MS) { r.loops--; r.lastLoop = now; bars(); say('Ele está perdendo a confiança: feche outra volta logo!'); }
    // andar: muda de direção de tempos em tempos e às vezes dá um pique
    r.turn -= dt;
    if (r.turn <= 0) {
      const ang = Math.random() * Math.PI * 2, sp = r.t.speed * (.6 + Math.random() * .6);
      r.vx = Math.cos(ang) * sp; r.vy = Math.sin(ang) * sp; r.turn = 1 + Math.random() * 1.6;
      if (Math.random() < .25) r.dash = .45;
    }
    const k = r.dash > 0 ? 2.3 : 1; r.dash -= dt;
    r.x += r.vx * k * dt; r.y += r.vy * k * dt;
    if (r.x < 50) { r.x = 50; r.vx = Math.abs(r.vx); } if (r.x > W - 50) { r.x = W - 50; r.vx = -Math.abs(r.vx); }
    if (r.y < 60) { r.y = 60; r.vy = Math.abs(r.vy); } if (r.y > H - 40) { r.y = H - 40; r.vy = -Math.abs(r.vy); }
    // onda de energia: pisca um aviso e depois sai do Pokémon
    if (!r.warn && now > r.nextWave) { r.warn = now + 650; Music.blip(220, .05); }
    if (r.warn && now > r.warn) {
      r.warn = 0; r.waves.push({ x: r.x, y: r.y, rad: 14, max: 230 }); r.nextWave = now + r.t.wave[0] + Math.random() * (r.t.wave[1] - r.t.wave[0]);
      Music.blip(140, .08);
    }
    for (const w of r.waves) {
      w.rad += 250 * dt;
      if (r.line.length > 1 && r.line.some(p => Math.abs(Math.hypot(p.x - w.x, p.y - w.y) - w.rad) < 7)) { breakLine('wave'); if (K.phase !== 'play') return; }
    }
    r.waves = r.waves.filter(w => w.rad < w.max);
    // encostou na linha?
    const L = r.line, me = { x: r.x, y: r.y };
    for (let i = 1; i < L.length; i++) if (dseg(me, L[i - 1], L[i]) < 28) { breakLine('touch'); break; }
  }
  function fxStep(r, dt){
    for (const h of r.hearts) { h.y += h.vy * dt; h.life -= dt * .9; }
    r.hearts = r.hearts.filter(h => h.life > 0);
    for (const s of r.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
    r.sparks = r.sparks.filter(s => s.life > 0);
    r.shake = Math.max(0, r.shake - dt); r.flash = Math.max(0, r.flash - dt);
  }
  function draw(r, now){
    const cv = $('#lccv'); if (!cv) return;
    const c = cv.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0); c.imageSmoothingEnabled = false;
    const sx = r.shake ? Math.round((Math.random() - .5) * 6) : 0;
    c.save(); c.translate(sx, 0);
    // clareira (desenhada uma vez por saída)
    if (!r.bg) r.bg = ground(r);
    c.drawImage(r.bg, -4, 0);
    // ondas
    for (const w of r.waves) { c.strokeStyle = `rgba(255,240,120,${(1 - w.rad / w.max).toFixed(2)})`; c.lineWidth = 5; c.beginPath(); c.arc(w.x, w.y, w.rad, 0, Math.PI * 2); c.stroke(); }
    // sombra e Pokémon (96 px, escala inteira)
    c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(r.x, r.y + 22, 22, 6, 0, 0, Math.PI * 2); c.fill();
    const bob = K.phase === 'anim' ? -Math.abs(Math.sin(now / 120)) * 10 : Math.round(Math.sin(now / 160) * 2);
    if (r.img.complete && r.img.naturalWidth) {
      c.save(); if (r.vx > 0) { c.translate(Math.round(r.x) * 2, 0); c.scale(-1, 1); }
      c.drawImage(r.img, Math.round(r.x) - 48, Math.round(r.y) - 62 + bob, 96, 96); c.restore();
    } else { c.fillStyle = '#fff'; c.beginPath(); c.arc(r.x, r.y, 16, 0, Math.PI * 2); c.fill(); }
    if (r.warn) { c.fillStyle = Math.floor(now / 90) % 2 ? '#ffd34d' : '#e23b3b'; c.font = '900 22px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('!', r.x, r.y - 52); }
    // a linha do laço
    if (r.line.length > 1) {
      c.lineCap = c.lineJoin = 'round';
      c.strokeStyle = 'rgba(20,30,60,.55)'; c.lineWidth = 9; path(c, r.line); c.stroke();
      c.strokeStyle = '#ffe680'; c.lineWidth = 4; path(c, r.line); c.stroke();
    }
    for (const h of r.hearts) { c.globalAlpha = Math.max(0, h.life); heart(c, Math.round(h.x), Math.round(h.y)); }
    c.globalAlpha = 1;
    for (const s of r.sparks) { c.fillStyle = `rgba(255,230,120,${Math.max(0, s.life / .6).toFixed(2)})`; c.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 3, 3); }
    c.restore();
    if (r.flash) { c.fillStyle = `rgba(226,59,59,${(r.flash * 1.2).toFixed(2)})`; c.fillRect(0, 0, W, H); }
  }
  // chão da trilha em pixel art: tufos, flores e pedras em grade de 2 px, moita nas bordas
  function ground(r){
    const cv = document.createElement('canvas'); cv.width = W + 8; cv.height = H; const c = cv.getContext('2d');
    const [a, b] = r.t.bg, rnd = (() => { let z = r.sp * 9973 + 7; return () => (z = (z * 16807) % 2147483647) / 2147483647; })();
    c.fillStyle = a; c.fillRect(0, 0, W + 8, H);
    for (let i = 0; i < 160; i++) { const x = Math.floor(rnd() * W / 2) * 2, y = Math.floor(rnd() * H / 2) * 2; c.fillStyle = b; c.fillRect(x, y, 6, 2); c.fillRect(x + 2, y - 2, 2, 2); }
    const deco = r.tier === 1 ? ['#ffffff', '#ffd34d', '#ff8ab0'] : r.tier === 2 ? ['#e8f6ff', '#b3e0ff', '#ffffff'] : ['#7a6a52', '#9a8a70', '#5e5040'];
    for (let i = 0; i < 26; i++) {
      const x = Math.floor(rnd() * (W - 20) / 2) * 2 + 10, y = Math.floor(rnd() * (H - 40) / 2) * 2 + 20;
      c.fillStyle = deco[i % 3];
      if (r.tier === 3) { c.fillRect(x, y, 10, 6); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x, y + 6, 10, 2); }
      else { c.fillRect(x, y, 4, 4); c.fillRect(x - 2, y + 2, 2, 2); c.fillRect(x + 4, y + 2, 2, 2); c.fillStyle = '#2f6b2c'; c.fillRect(x + 1, y + 6, 2, 4); }
    }
    c.fillStyle = b; c.fillRect(0, 0, W + 8, 10); c.fillRect(0, H - 10, W + 8, 10);
    for (let x = 0; x < W + 8; x += 12) { c.fillRect(x, 10, 8, 4); c.fillRect(x + 4, H - 14, 8, 4); }
    return cv;
  }
  function path(c, L){ c.beginPath(); c.moveTo(L[0].x, L[0].y); for (let i = 1; i < L.length; i++) c.lineTo(L[i].x, L[i].y); }
  const HEART = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
  function heart(c, x, y){ c.fillStyle = '#ff5a8a'; HEART.forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '1') c.fillRect(x - 7 + i * 2, y - 6 + j * 2, 2, 2); }); }

  // ----- fim
  function win(){
    const r = K.run; r.done = true; K.phase = 'anim'; r.line = []; r.waves = [];
    Music.fx('catch'); say(`<b>${esc(nm(r.sp))}</b> confiou em você!`);
    for (let i = 0; i < 10; i++) r.hearts.push({ x: r.x + (Math.random() - .5) * 70, y: r.y - 10, vy: -40 - Math.random() * 30, life: 1.3 });
    setTimeout(() => finish(true), 1400);
  }
  function lose(why){
    const r = K.run; if (!r || r.done) return; r.done = true; K.phase = 'judge'; r.line = [];
    say(why === 'time' ? 'O tempo acabou e o Pokémon voltou para o mato.' : why === 'stop' ? 'Você desistiu desta saída.' : 'O laço ficou sem energia e o Pokémon fugiu.');
    Music.fx('escape'); finish(false);
  }
  async function finish(ok){
    const r = K.run; if (!r || r.ended) return; r.ended = true; K.phase = 'judge';
    cancelAnimationFrame(K.raf);
    const stop = $('#lcstop'); if (stop) stop.disabled = true;
    const need = ok ? r.t.loops : Math.min(r.loops, r.t.loops - 1);
    const wait = Math.max(10, 2 * need) * 1000 + 300 - (Date.now() - r.wall0);
    if (wait > 0) { say((ok ? `<b>${esc(nm(r.sp))}</b> confiou em você! ` : '') + 'Voltando para a trilha...'); await new Promise(z => setTimeout(z, wait)); }
    if (K.run !== r) return;
    let res = null;
    if (!K.st.local) { res = await Market.settle('pokehub_ranger_end', { p_ok: !!ok, p_loops: ok ? r.loops : need }); if (!res.lost) K.st = res; }
    if (!res) {
      const c = ok ? r.t.coins : 5 * need; if (c) Market.credit(c, null);
      if (K.st.local && ok) { const d = lload(); d.friends++; lsave(d); K.st.friends = d.friends; }
      res = { ok: !!ok, coins_gained: c, species: r.sp, shiny: r.sh, level: r.t.lv, loops: need, local: true };
    } else {
      if (res.coins_gained) Market.credit(res.coins_gained, res.coins);
      if (res.ok) try { await Safari.load(); } catch (e) {}
    }
    hud(); result(res);
  }
  function result(res){
    K.phase = 'result';
    const why = res.note || (res.reason === 'rapido' ? 'Saída rápida demais: não valeu.' : res.reason === 'sem_saida' ? 'Esta saída não estava mais aberta no servidor.' : '');
    const sp = res.species, img = sp ? spr(sp, res.shiny) : '';
    Pop.open('lcres', `<h2 class="rw-h">${res.note ? 'RESULTADO' : res.ok ? 'NOVO AMIGO!' : 'ELE FUGIU...'}</h2>
      ${img && !why ? `<div class="lc-res${res.ok ? ' ok' : ''}"><img src="${img}" alt=""></div>` : ''}
      <p class="rw-sub">${why || (res.ok ? `<b>${esc(nm(sp))}</b>${res.shiny ? ' ★ brilhante' : ''} ${res.local ? 'gostou de você! Com a conta conectada, ele iria para o seu PC.' : `foi para o seu PC no nível ${res.level}.`}` : `Você fechou ${res.loops || 0} volta${res.loops === 1 ? '' : 's'}. Na próxima ele confia!`)}</p>
      ${res.coins_gained ? `<p class="dg-coins"><i class="coin" aria-hidden="true"></i> +${res.coins_gained} PokéMoedas</p>` : ''}`, 'Resultado do Laço Amigo');
    if (res.ok && typeof FX !== 'undefined' && FX.confetti) try { FX.confetti(); } catch (e) {}
    K.run = null; lobby();
  }

  // ----- eventos
  $('#lcbody').addEventListener('click', e => {
    const t = e.target;
    const tr = t.closest('[data-tier]'); if (tr && !tr.disabled) { start(tr.dataset.tier); return; }
    if (t.closest('#lcstop') && K.phase === 'play') { const r = K.run; Quit.ask('Desistir desta saída?', 'O Pokémon volta para o mato e a saída de hoje já foi gasta.', 'Desistir', () => { if (K.run === r && K.phase === 'play') lose('stop'); }); return; }
  });
  async function enter(){
    K.active = true;
    if (K.phase === 'play' || K.phase === 'judge' || K.phase === 'anim') return;
    body().innerHTML = '<div class="rnote">Caminhando até a trilha...</div>';
    await Promise.all([Safari.loaded ? null : Safari.load(), load()]);
    if (K.active && K.phase === 'lobby') lobby();
  }
  function leave(){
    if (!K.active) return; K.active = false;
    if (K.phase === 'play') { cancelAnimationFrame(K.raf); K.run = null; K.phase = 'lobby'; say('A saída foi abandonada.'); }
  }
  Rank.onProfile(() => { cancelAnimationFrame(K.raf); K.st = null; K.run = null; K.phase = 'lobby'; });
  return { enter, leave, load, get phase(){ return K.phase; }, _k: K, gotLoop, breakLine };
})();
