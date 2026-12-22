// ---------- v69 (2026-12-21): Pinball da Vila (#pinball). Minijogo com regras próprias: mesa de pinball em canvas com
// 3 bolas. Cada batida nos pára-choques enche o Ninho; com ele aceso aparece um Pokémon, e 3 batidas no Ninho capturam.
// O servidor sorteia os 3 Pokémon da partida e limita os pontos e as capturas pelo tempo (migração 0049: 3 partidas/dia).
const Pinball = (() => {
  const W = 360, H = 600, R = 7, G = 900, STEP = 1 / 480, VMAX = 1500;
  const FL = 58, REST = .52, UP = -.5, WSPD = 22;           // flipper: comprimento, ângulos e velocidade (rad/s)
  const NEED = 5, HITS = 3, SAVE = 4;                        // batidas para acender o Ninho, batidas para capturar, s de bola salva
  const POOL = [25, 39, 52, 54, 79, 133, 175, 183, 190, 216, 231, 393, 396, 399, 403, 447, 509, 519, 659, 722];
  const K = { phase: 'lobby', st: null, g: null, busy: false, active: false, raf: 0 };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const body = () => $('#pbbody');
  const say = t => { const m = $('#pbmsg'); if (m) m.innerHTML = t; };
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  const lkey = () => 'pokehub-pinball:' + (Rank.me && Rank.me.id || 'local');
  const spr = (sp, sh) => (sh && S.shiny && S.shiny[sp]) || S.front[sp] || '';
  const nm = sp => (typeof Safari !== 'undefined' && Safari.nameOf) ? Safari.nameOf(sp) : '#' + sp;

  // ----- a mesa: paredes (segmentos), pára-choques e o Ninho
  const SEGS = (() => {
    const s = [], add = (a, b) => s.push([a[0], a[1], b[0], b[1]]);
    const arc = []; for (let i = 0; i <= 24; i++) { const a = -i / 24 * Math.PI; arc.push([181 + 169 * Math.cos(a), 150 + 140 * Math.sin(a)]); }
    add([350, 610], [350, 150]); for (let i = 0; i < arc.length - 1; i++) add(arc[i], arc[i + 1]);
    add([12, 150], [12, 419]); add([12, 419], [103.5, 506.2]);   // parede e rampa da esquerda (encosta na palheta sem degrau)
    add([326, 610], [326, 190]); add([326, 419], [236.5, 506.2]); // canaleta de lançamento e rampa da direita
    add([60, 200], [60, 300]); add([302, 200], [302, 300]);     // guias laterais
    return s;
  })();
  const BUMP = [{ x: 120, y: 255, r: 20, c: '#ff5a5a' }, { x: 242, y: 255, r: 20, c: '#3f9fff' }, { x: 181, y: 335, r: 20, c: '#ffd34d' }];
  const NEST = { x: 181, y: 140, r: 24 };
  const FLIP = [{ x: 98, y: 512, side: 1 }, { x: 242, y: 512, side: -1 }];

  // ----- estado
  function lload(){ let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} d = d && typeof d === 'object' ? d : {}; if (d.day !== today()) Object.assign(d, { day: today(), games: 0 }); d.best = d.best || 0; return d; }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  async function load(){
    K.st = null;
    if (online()) { try { K.st = one(await Rank.rpc('pokehub_pinball_state', ids())); } catch (e) { console.warn('pinball', e.message); K.st = null; } }
    if (!K.st) { const d = lload(); K.st = { local: true, games_today: d.games, day_limit: 3, best_score: d.best }; }
    hud();
  }
  function hud(){
    const s = K.st || { games_today: 0, day_limit: 3, best_score: 0 };
    $('#pbday').textContent = `HOJE ${s.games_today}/${s.day_limit}`;
    $('#pbbest').innerHTML = `Recorde <b>${(s.best_score || 0).toLocaleString('pt-BR')}</b>`;
  }

  // ----- saguão
  function lobby(){
    K.phase = 'lobby';
    const s = K.st, left = s.day_limit - s.games_today;
    body().innerHTML = `<div class="pb-lobby">
      <div class="pb-art" aria-hidden="true">${[25, 133, 175].map((sp, i) => `<img src="${spr(sp)}" alt="" style="--i:${i}">`).join('')}</div>
      <p class="pb-intro">São <b>3 bolas</b>. Bata nos <b>pára-choques</b> para acender o <b>Ninho</b> lá em cima. Com ele aceso, aparece um Pokémon: acerte o Ninho <b>3 vezes</b> para capturar. Cada partida tem até 3 Pokémon, e eles vão para o seu <b>PC</b>.</p>
      <p class="pb-keys"><b>No celular:</b> toque no lado esquerdo ou direito da mesa. <b>No PC:</b> setas ou A e D; espaço lança a bola.</p>
      <button type="button" class="btn primary pb-go" id="pbgo" ${left > 0 ? '' : 'disabled'}>${left > 0 ? 'Jogar' : 'Volte amanhã'}</button>
      <p class="pb-small">${left > 0 ? `${falt(left)} <b>${left}</b> partida${left === 1 ? '' : 's'} hoje. Cada 400 pontos valem 1 PokéMoeda (até 100).` : 'As partidas de hoje acabaram.'}</p></div>`;
    say(s.local ? 'Sem conexão: dá para jogar e ganhar PokéMoedas, mas os Pokémon só vão para o PC com a conta conectada.' : '');
  }

  // ----- partida
  async function start(){
    if (K.busy || K.phase !== 'lobby') return; K.busy = true;
    try {
      let mons;
      if (!K.st.local) {
        try { const r = one(await Rank.rpc('pokehub_pinball_start', ids())); mons = r.mons; delete r.mons; K.st = r; hud(); }
        catch (e) { Music.fx('nope'); say(/limite/.test(e.message) ? 'As partidas de hoje acabaram. Volte amanhã!' : 'Sem conexão com o servidor. Tente de novo.'); return; }
      } else {
        const d = lload(); d.games++; lsave(d); K.st.games_today = d.games; hud();
        mons = [0, 1, 2].map(() => ({ sp: POOL[Math.floor(Math.random() * POOL.length)], lv: 12 + Math.floor(Math.random() * 9), sh: Math.random() < .01 }));
      }
      mons.forEach(m => { m.img = new Image(); m.img.src = spr(m.sp, m.sh); });
      K.g = { mons, mi: 0, meter: 0, hits: 0, lit: false, caught: [], score: 0, balls: 3, ball: null, ready: true,
        flip: FLIP.map(f => ({ ...f, a: f.side > 0 ? REST : Math.PI - REST, pa: 0, on: false })), flash: BUMP.map(() => 0), nf: 0,
        acc: 0, wall0: Date.now(), saveT: 0, pops: [], over: false };
      K.g.flip.forEach(f => f.pa = f.a);
      newBall();
      K.phase = 'play'; arena(); say('Toque na mesa ou aperte espaço para <b>lançar</b> a bola.');
      K.last = performance.now(); cancelAnimationFrame(K.raf); K.raf = requestAnimationFrame(loop);
    } finally { K.busy = false; }
  }
  function newBall(){ const g = K.g; g.ball = { x: 338, y: 575, vx: 0, vy: 0 }; g.ready = true; }
  function launch(){
    const g = K.g; if (!g || !g.ready || g.over) return;
    g.ready = false; g.ball.vy = -(1080 + Math.random() * 90); g.saveT = SAVE; Music.fx('throw'); say('');
  }
  function arena(){
    body().innerHTML = `<div class="pb-play">
      <div class="pb-bars"><span class="pb-score num" id="pbscore">0</span><span class="pb-balls" id="pbballs"></span><span class="pb-cap" id="pbcap"></span></div>
      <div class="pb-stage"><canvas id="pbcv" class="pb-cv" width="${W * 2}" height="${H * 2}" aria-label="Mesa de pinball: toque à esquerda ou à direita para mexer as palhetas"></canvas></div>
      <div class="pb-end"><button type="button" class="btn" id="pbstop">Encerrar</button></div></div>`;
    const cv = $('#pbcv');
    cv.addEventListener('pointerdown', pdown); cv.addEventListener('pointerup', pup); cv.addEventListener('pointercancel', pup); cv.addEventListener('pointerleave', pup);
    bars();
  }
  function bars(){
    const g = K.g; if (!g) return;
    const s = $('#pbscore'); if (s) s.textContent = g.score.toLocaleString('pt-BR');
    const b = $('#pbballs'); if (b) b.innerHTML = Array.from({ length: 3 }, (_, i) => `<i class="${i < g.balls ? 'on' : ''}"></i>`).join('');
    const c = $('#pbcap'); if (c) c.innerHTML = g.mons.map((m, i) => `<img src="${spr(m.sp, m.sh)}" alt="" class="${i < g.caught.length ? 'got' : ''}">`).join('');
  }

  // ----- controles
  const ptr = new Map();
  function pdown(e){
    const g = K.g; if (!g || K.phase !== 'play') return; e.preventDefault();
    if (g.ready) { launch(); return; }
    const b = $('#pbcv').getBoundingClientRect(), side = e.clientX - b.left < b.width / 2 ? 0 : 1;
    ptr.set(e.pointerId, side); g.flip[side].on = true; Music.blip(side ? 520 : 480, .03);
  }
  function pup(e){ const g = K.g; if (!g || !ptr.has(e.pointerId)) return; const side = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (![...ptr.values()].includes(side)) g.flip[side].on = false; }
  function key(e, on){
    if (K.phase !== 'play' || !K.g) return;
    const k = e.key.toLowerCase();
    if (['arrowleft', 'a', 'z'].includes(k)) { K.g.flip[0].on = on; e.preventDefault(); }
    else if (['arrowright', 'd', 'm', '/'].includes(k)) { K.g.flip[1].on = on; e.preventDefault(); }
    else if ((k === ' ' || k === 'arrowup' || k === 'enter') && on) { launch(); e.preventDefault(); }
  }
  addEventListener('keydown', e => { if (!e.repeat) key(e, true); else if (K.phase === 'play') e.preventDefault(); });
  addEventListener('keyup', e => key(e, false));

  // ----- física
  function loop(now){
    const g = K.g; if (!g || K.phase !== 'play') return;
    g.acc += Math.min(.05, (now - K.last) / 1000); K.last = now;
    while (g.acc >= STEP) { step(g, STEP); g.acc -= STEP; if (K.phase !== 'play') return; }
    for (let i = 0; i < g.flash.length; i++) g.flash[i] = Math.max(0, g.flash[i] - .03);
    g.nf = Math.max(0, g.nf - .03);
    for (const p of g.pops) { p.y -= .6; p.life -= .02; }
    g.pops = g.pops.filter(p => p.life > 0);
    draw(g, now);
    K.raf = requestAnimationFrame(loop);
  }
  function step(g, dt){
    for (const f of g.flip) {
      f.pa = f.a;
      const up = f.side > 0 ? UP : Math.PI - UP, rest = f.side > 0 ? REST : Math.PI - REST, tgt = f.on ? up : rest;
      const d = tgt - f.a, mv = WSPD * dt; f.a += Math.abs(d) < mv ? d : Math.sign(d) * mv;
    }
    if (g.saveT > 0) g.saveT -= dt;
    const b = g.ball; if (!b || g.ready) return;
    b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    for (const s of SEGS) seg(b, s[0], s[1], s[2], s[3], .45, 0);
    BUMP.forEach((c, i) => { if (circ(b, c, 1, 330)) { g.flash[i] = 1; addScore(g, 100, c); Music.blip(700 + i * 120, .04); if (!g.lit && g.mi < g.mons.length) { g.meter++; if (g.meter >= NEED) light(g); } } });
    if (circ(b, NEST, .8, 80)) nest(g);
    for (const f of g.flip) flipHit(b, f, dt);
    const sp = Math.hypot(b.vx, b.vy); if (sp > VMAX) { b.vx *= VMAX / sp; b.vy *= VMAX / sp; }
    // voltou para a canaleta sem força: fica pronta para lançar de novo
    if (b.x > 326 && b.y > 568 && Math.abs(b.vy) < 120) { b.x = 338; b.y = 575; b.vx = b.vy = 0; g.ready = true; }
    // parada em algum canto por 2 s: a mesa dá um empurrãozinho
    if (Math.hypot(b.vx, b.vy) < 25) { g.still = (g.still || 0) + dt; if (g.still > 2) { b.vy = -260; b.vx = (Math.random() - .5) * 200; g.still = 0; } } else g.still = 0;
    if (b.y > H + 20) drain(g);
  }
  function seg(b, x1, y1, x2, y2, e, kick){
    const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / l));
    const qx = x1 + t * dx, qy = y1 + t * dy, ex = b.x - qx, ey = b.y - qy, d = Math.hypot(ex, ey);
    if (d >= R || d === 0) return false;
    const nx = ex / d, ny = ey / d; b.x = qx + nx * R; b.y = qy + ny * R;
    const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; if (kick) { b.vx += nx * kick; b.vy += ny * kick; } }
    return true;
  }
  function circ(b, c, e, kick){
    const ex = b.x - c.x, ey = b.y - c.y, d = Math.hypot(ex, ey), m = R + c.r;
    if (d >= m || d === 0) return false;
    const nx = ex / d, ny = ey / d; b.x = c.x + nx * m; b.y = c.y + ny * m;
    const vn = b.vx * nx + b.vy * ny; if (vn >= 0) return false;
    b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; b.vx += nx * kick; b.vy += ny * kick;
    return true;
  }
  function flipHit(b, f, dt){
    const tx = f.x + Math.cos(f.a) * FL, ty = f.y + Math.sin(f.a) * FL;
    const dx = tx - f.x, dy = ty - f.y, l = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((b.x - f.x) * dx + (b.y - f.y) * dy) / l));
    const rad = 8 - 4 * t, qx = f.x + t * dx, qy = f.y + t * dy, ex = b.x - qx, ey = b.y - qy, d = Math.hypot(ex, ey);
    if (d >= R + rad || d === 0) return;
    const nx = ex / d, ny = ey / d; b.x = qx + nx * (R + rad); b.y = qy + ny * (R + rad);
    const w = (f.a - f.pa) / dt, rx = b.x - f.x, ry = b.y - f.y, cvx = -w * ry, cvy = w * rx;   // velocidade da palheta no ponto
    let ux = b.vx - cvx, uy = b.vy - cvy; const vn = ux * nx + uy * ny;
    if (vn < 0) { ux -= 1.4 * vn * nx; uy -= 1.4 * vn * ny; b.vx = ux + cvx; b.vy = uy + cvy; }
  }
  function addScore(g, n, at){ g.score += n; g.pops.push({ x: at.x, y: at.y - 24, t: '+' + n, life: 1 }); bars(); }
  function light(g){
    g.lit = true; g.hits = 0; g.meter = NEED; Music.fx('rustle');
    const m = g.mons[g.mi]; say(`Um <b>${esc(nm(m.sp))}</b>${m.sh ? ' ★ brilhante' : ''} apareceu no Ninho! Acerte ele 3 vezes.`);
  }
  function nest(g){
    g.nf = 1;
    if (!g.lit) { addScore(g, 50, NEST); Music.blip(400, .04); return; }
    g.hits++; addScore(g, 250, NEST); Music.fx('wobble');
    if (g.hits >= HITS) {
      const m = g.mons[g.mi]; g.caught.push(m); g.mi++; g.lit = false; g.meter = 0; g.hits = 0;
      addScore(g, 3000, NEST); Music.fx('catch'); say(`Capturou o <b>${esc(nm(m.sp))}</b>! +3.000`);
      if (g.mi >= g.mons.length) setTimeout(() => { if (K.g === g && !g.over) say('Os 3 Pokémon da partida foram capturados! Continue fazendo pontos.'); }, 1800);
    }
  }
  function drain(g){
    if (g.saveT > 0) { newBall(); say('<b>Bola salva!</b> Lance de novo.'); Music.fx('item'); return; }
    g.balls--; Music.fx('escape'); bars();
    if (g.balls <= 0) { g.ball = null; return finish(); }
    newBall(); say(`Bola perdida. Restam <b>${g.balls}</b>. Lance a próxima!`);
  }

  // ----- desenho
  function draw(g, now){
    const cv = $('#pbcv'); if (!cv) return;
    const c = cv.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0);
    if (!K.bg) K.bg = table();
    c.drawImage(K.bg, 0, 0, W, H);
    // Ninho
    const m = g.mons[g.mi];
    c.fillStyle = g.lit ? '#ffe680' : '#6a5230'; c.beginPath(); c.arc(NEST.x, NEST.y, NEST.r + (g.nf ? 3 : 0), 0, Math.PI * 2); c.fill();
    c.fillStyle = g.lit ? '#fff6c8' : '#8a6a40'; c.beginPath(); c.arc(NEST.x, NEST.y, NEST.r - 6, 0, Math.PI * 2); c.fill();
    if (g.lit && m && m.img.complete && m.img.naturalWidth) { c.imageSmoothingEnabled = false; c.drawImage(m.img, NEST.x - 32, NEST.y - 40 + Math.round(Math.sin(now / 150) * 2), 64, 64); }
    for (let i = 0; i < HITS; i++) { c.fillStyle = g.lit && i < g.hits ? '#ff5a8a' : 'rgba(0,0,0,.35)'; c.fillRect(NEST.x - 14 + i * 10, NEST.y + 30, 8, 6); }
    // medidor do Ninho (luzes no meio da mesa)
    for (let i = 0; i < NEED; i++) { c.fillStyle = i < g.meter ? '#7dff7a' : 'rgba(0,0,0,.3)'; c.beginPath(); c.arc(141 + i * 20, 205, 5, 0, Math.PI * 2); c.fill(); }
    // pára-choques
    BUMP.forEach((bp, i) => {
      const f = g.flash[i];
      c.fillStyle = '#1a1a1a'; c.beginPath(); c.arc(bp.x, bp.y, bp.r + 3 + f * 3, 0, Math.PI * 2); c.fill();
      c.fillStyle = f > .5 ? '#ffffff' : bp.c; c.beginPath(); c.arc(bp.x, bp.y, bp.r + f * 3, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(bp.x - 6, bp.y - 6, 5, 0, Math.PI * 2); c.fill();
    });
    // palhetas
    c.lineCap = 'round';
    for (const f of g.flip) {
      const tx = f.x + Math.cos(f.a) * FL, ty = f.y + Math.sin(f.a) * FL;
      c.strokeStyle = '#1a1a1a'; c.lineWidth = 18; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(tx, ty); c.stroke();
      c.strokeStyle = '#ff7a3a'; c.lineWidth = 12; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(tx, ty); c.stroke();
      c.fillStyle = '#fff3d6'; c.beginPath(); c.arc(f.x, f.y, 4, 0, Math.PI * 2); c.fill();
    }
    // bola
    const b = g.ball;
    if (b) {
      c.fillStyle = '#1a1a1a'; c.beginPath(); c.arc(b.x, b.y, R + 1.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#e8eef5'; c.beginPath(); c.arc(b.x, b.y, R, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(b.x - 2.5, b.y - 2.5, 2.5, 0, Math.PI * 2); c.fill();
      if (g.ready && Math.floor(now / 400) % 2) { c.fillStyle = '#ffe680'; c.font = '900 13px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('LANCE!', 338, 545); }
    }
    c.font = '900 14px Nunito, sans-serif'; c.textAlign = 'center';
    for (const p of g.pops) { c.fillStyle = `rgba(255,255,255,${p.life.toFixed(2)})`; c.fillText(p.t, p.x, p.y); }
    if (g.saveT > 0 && !g.ready) { c.fillStyle = '#7dff7a'; c.font = '900 12px Nunito, sans-serif'; c.fillText('BOLA SALVA', 170, 585); }
  }
  // fundo da mesa em pixel art (feito uma vez): campo da Vila, trilha, casinhas e as bordas
  function table(){
    const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2; const c = cv.getContext('2d'); c.scale(2, 2);
    const rnd = (() => { let z = 777; return () => (z = (z * 16807) % 2147483647) / 2147483647; })();
    c.fillStyle = '#1a2a4a'; c.fillRect(0, 0, W, H);
    // campo dentro da mesa
    c.save(); c.beginPath(); c.moveTo(350, 610); c.lineTo(350, 150);
    for (let i = 0; i <= 24; i++) { const a = -i / 24 * Math.PI; c.lineTo(181 + 169 * Math.cos(a), 150 + 140 * Math.sin(a)); }
    c.lineTo(12, 419); c.lineTo(103.5, 506.2); c.lineTo(98, 610); c.lineTo(242, 610); c.lineTo(236.5, 506.2); c.lineTo(326, 419); c.lineTo(326, 610); c.closePath(); c.clip();
    c.fillStyle = '#5aaa4a'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { c.fillStyle = rnd() < .5 ? '#4a9a3e' : '#6cc05a'; c.fillRect(Math.floor(rnd() * W / 2) * 2, Math.floor(rnd() * H / 2) * 2, 4, 2); }
    c.fillStyle = '#c9a66b'; for (let y = 380; y < 600; y += 2) c.fillRect(160 + Math.round(Math.sin(y / 30) * 6), y, 42, 2);
    // casinhas da Vila nos cantos de cima
    [[40, 110, '#e23b3b'], [292, 110, '#3f7fe0']].forEach(([x, y, roof]) => {
      c.fillStyle = '#fff3d6'; c.fillRect(x - 14, y, 28, 18); c.fillStyle = roof; c.fillRect(x - 18, y - 10, 36, 10); c.fillStyle = '#5a3a1e'; c.fillRect(x - 3, y + 8, 6, 10);
    });
    c.fillStyle = '#3a8aa8'; c.fillRect(326, 150, 24, 460);                  // canaleta
    c.fillStyle = 'rgba(255,255,255,.15)'; for (let y = 200; y < 600; y += 24) c.fillRect(334, y, 8, 10);
    c.restore();
    // bordas
    c.strokeStyle = '#1a1a1a'; c.lineWidth = 6; c.lineJoin = 'round'; c.lineCap = 'round';
    for (const s of SEGS) { c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); c.stroke(); }
    c.strokeStyle = '#ffd34d'; c.lineWidth = 2;
    for (const s of SEGS) { c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.85)'; c.font = '900 11px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('NINHO', 181, 100);
    c.fillText('PINBALL DA VILA', 181, 440);
    return cv;
  }

  // ----- fim
  async function finish(){
    const g = K.g; if (!g || g.over) return; g.over = true; K.phase = 'judge';
    cancelAnimationFrame(K.raf); const st = $('#pbstop'); if (st) st.disabled = true;
    say('Fim de jogo! Contando os pontos...');
    let res = null;
    if (!K.st.local) { try { res = one(await Rank.rpc('pokehub_pinball_end', { ...ids(), p_score: g.score, p_caught: g.caught.length })); K.st = res; } catch (e) { console.warn('pinball', e.message); } }
    if (!res) {
      const c = Math.min(100, Math.floor(g.score / 400)); if (c) Market.credit(c, null);
      const d = lload(), rec = g.score > d.best; d.best = Math.max(d.best, g.score); lsave(d); if (K.st.local) K.st.best_score = d.best;
      res = { score: g.score, record: rec, caught: g.caught.map(m => ({ sp: m.sp, lv: m.lv, sh: m.sh })), coins_gained: c, local: true };
    } else {
      if (res.coins_gained) Market.credit(res.coins_gained, res.coins);
      if (res.caught && res.caught.length) try { await Safari.load(); } catch (e) {}
    }
    hud(); result(res);
  }
  function result(res){
    K.phase = 'result';
    const why = res.reason === 'sem_partida' ? 'Esta partida não estava mais aberta no servidor.' : '';
    const got = res.caught || [];
    Pop.open('pbres', `<h2 class="rw-h">${why ? 'NÃO VALEU' : 'FIM DE JOGO'}</h2>
      ${why ? `<p class="rw-sub">${why}</p>` : `<p class="pb-final num">${(res.score || 0).toLocaleString('pt-BR')}</p><p class="rw-sub pb-pts">${res.record ? '<b>Novo recorde!</b> ' : ''}pontos</p>
      ${got.length ? `<div class="pb-got">${got.map(m => `<figure><img src="${spr(m.sp, m.sh)}" alt=""><figcaption>${esc(nm(m.sp))}${m.sh ? ' ★' : ''} · nv. ${m.lv}</figcaption></figure>`).join('')}</div>
        <p class="rw-sub">${res.local ? 'Com a conta conectada, eles iriam para o seu PC.' : `${got.length === 1 ? 'Foi' : 'Foram'} para o seu PC.`}</p>` : '<p class="rw-sub">Nenhum Pokémon capturado desta vez. Acenda o Ninho com os pára-choques!</p>'}`}
      ${res.coins_gained ? `<p class="dg-coins"><i class="coin" aria-hidden="true"></i> +${res.coins_gained} PokéMoedas</p>` : ''}`, 'Resultado do Pinball');
    if (got.length && typeof FX !== 'undefined' && FX.confetti) try { FX.confetti(); } catch (e) {}
    K.g = null; lobby();
  }

  // ----- eventos
  $('#pbbody').addEventListener('click', e => {
    const t = e.target;
    if (t.closest('#pbgo')) { start(); return; }
    if (t.closest('#pbstop') && K.phase === 'play') { K.g.ball = null; finish(); return; }
  });
  async function enter(){
    K.active = true;
    if (K.phase === 'play' || K.phase === 'judge') return;
    body().innerHTML = '<div class="rnote">Ligando a mesa...</div>';
    await Promise.all([Safari.loaded ? null : Safari.load(), load()]);
    if (K.active && K.phase === 'lobby') lobby();
  }
  function leave(){
    if (!K.active) return; K.active = false;
    // sair no meio conta a partida com os pontos até ali
    if (K.phase === 'play' && K.g) { K.g.ball = null; finish(); }
  }
  Rank.onProfile(() => { cancelAnimationFrame(K.raf); K.st = null; K.g = null; K.phase = 'lobby'; });
  return { enter, leave, load, get phase(){ return K.phase; }, _k: K, launch };
})();
