// ---------- v68 (2026-12-21): Concurso de Insetos (#insetos). Minijogo com regras próprias: 3 minutos no Bosque com
// 20 Bolas do Concurso. O mato que balança esconde um inseto: toque nele, espere o anel ficar pequeno e arremesse.
// No fim, inscreva o inseto mais forte: ele vai para o PC e a força dele entra no placar da semana.
// O servidor sorteia os insetos e decide cada arremesso (migração 0048: 1 participação por dia).
const Bugs = (() => {
  const W = 720, H = 450, TIME = 180, BALLS = 20, N = 12;
  // mesma tabela do servidor (para jogar sem conexão)
  const POOL = [[10, 40, .85, 20, 3, 12], [13, 40, .85, 20, 3, 12], [11, 55, .75, 10, 7, 15], [14, 55, .75, 10, 7, 15], [165, 60, .7, 14, 5, 15], [167, 60, .7, 14, 5, 15],
    [46, 70, .65, 10, 8, 18], [48, 75, .6, 10, 10, 20], [12, 110, .45, 5, 12, 24], [15, 110, .45, 5, 12, 24], [49, 120, .4, 4, 15, 26], [193, 125, .4, 3, 15, 26],
    [123, 160, .3, 2, 18, 30], [127, 160, .3, 2, 18, 30], [214, 170, .28, 2, 18, 30]];
  // canteiros de mato alto (posição do pé)
  const TUFTS = [[110, 170], [260, 150], [420, 165], [590, 150], [180, 265], [350, 250], [520, 270], [660, 255], [95, 370], [270, 380], [450, 375], [620, 385]];
  const K = { phase: 'lobby', st: null, run: null, busy: false, active: false, raf: 0 };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const body = () => $('#isbody');
  const say = t => { const m = $('#ismsg'); if (m) m.innerHTML = t; };
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  const lkey = () => 'pokehub-insetos:' + (Rank.me && Rank.me.id || 'local');
  const spr = (sp, sh) => (sh && S.shiny && S.shiny[sp]) || S.front[sp] || '';
  const nm = sp => (typeof Safari !== 'undefined' && Safari.nameOf) ? Safari.nameOf(sp) : '#' + sp;
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  // ----- estado
  function lload(){ let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} d = d && typeof d === 'object' ? d : {}; if (d.day !== today()) Object.assign(d, { day: today(), runs: 0 }); d.best = d.best || 0; return d; }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  async function load(){
    K.st = null;
    if (online()) { try { K.st = one(await Rank.rpc('pokehub_bug_state', ids())); } catch (e) { console.warn('insetos', e.message); K.st = null; } }
    if (!K.st) { const d = lload(); K.st = { local: true, runs_today: d.runs, day_limit: 1, best_ever: d.best, top: [] }; }
    hud();
    const pz = K.st.prize;
    if (pz) {
      Market.credit(pz.coins, K.st.wallet);
      Pop.open('isprize', `<h2 class="rw-h">PRÊMIO DA SEMANA!</h2><p class="rw-sub">Você ficou em <b>${pz.pos}º lugar</b> no Concurso de Insetos da semana passada.</p>
        <p class="dg-coins"><i class="coin" aria-hidden="true"></i> +${pz.coins} PokéMoedas e ${pz.ultra} Ultra Ball${pz.ultra > 1 ? 's' : ''}</p>`, 'Prêmio do Concurso de Insetos');
      if (typeof FX !== 'undefined' && FX.confetti) try { FX.confetti(); } catch (e) {}
      K.st.prize = null;
    }
  }
  function hud(){
    const s = K.st || { runs_today: 0, day_limit: 1, best_ever: 0 };
    $('#isday').textContent = `HOJE ${s.runs_today}/${s.day_limit}`;
    $('#isbest').innerHTML = `Recorde <b>${s.best_ever || 0}</b>`;
  }

  // ----- saguão: entrada e placar da semana
  function lobby(){
    K.phase = 'lobby';
    const s = K.st, left = s.day_limit - s.runs_today, op = s.open && s.open.caught && s.open.caught.length ? s.open : null;
    const rows = (s.top || []).map(t => `<li class="${t.me ? 'me' : ''}"><b class="num">${t.pos}º</b><img src="${spr(t.species, t.shiny)}" alt=""><span>${esc(t.nickname || 'Treinador')}</span><i class="num">${t.score}</i></li>`).join('');
    const mine = s.mine && !(s.top || []).some(t => t.me) ? `<li class="me"><b class="num">${s.mine.pos}º</b><img src="${spr(s.mine.species, s.mine.shiny)}" alt=""><span>Você</span><i class="num">${s.mine.score}</i></li>` : '';
    body().innerHTML = `<div class="is-lobby">
      <div class="is-enter">
        <div class="is-art" aria-hidden="true">${[10, 165, 123].map((sp, i) => `<img src="${spr(sp)}" alt="" style="--i:${i}">`).join('')}</div>
        <p class="is-intro">Você tem <b>3 minutos</b> e <b>${BALLS} Bolas do Concurso</b>. Quando o mato <b>balançar</b>, toque nele para ver o inseto. Arremesse quando o <b>anel</b> estiver pequeno. No fim, inscreva o mais forte: ele vai para o <b>PC</b> e a força dele entra no placar da semana.</p>
        ${op ? `<button type="button" class="btn primary" id="isresume">Inscrever um inseto da rodada aberta</button>`
          : `<button type="button" class="btn primary is-go" id="isgo" ${left > 0 ? '' : 'disabled'}>${left > 0 ? 'Entrar no Bosque' : 'Volte amanhã'}</button>`}
        <p class="is-small">${left > 0 ? 'Vale 1 participação por dia.' : 'A participação de hoje já foi. O concurso abre de novo à meia-noite.'}</p>
      </div>
      <div class="is-board">
        <h3>Placar da semana</h3>
        ${rows || mine ? `<ol class="is-rank">${rows}${mine}</ol>` : `<p class="is-small">${s.local ? 'O placar aparece com a conta conectada.' : 'Ninguém se inscreveu ainda nesta semana. Seja o primeiro!'}</p>`}
        <p class="is-prizes">Prêmio no fim da semana: <b>1º</b> 400 PokéMoedas e 3 Ultra Balls · <b>2º</b> 250 e 2 · <b>3º</b> 150 e 1. Todo inscrito ganha na hora 10 PokéMoedas + força ÷ 5.</p>
      </div></div>`;
    say(s.local ? 'Sem conexão: dá para jogar e ganhar PokéMoedas, mas o inseto só vai para o PC com a conta conectada.' : '');
  }

  // ----- a rodada
  function localBugs(){
    const tot = POOL.reduce((a, p) => a + p[3], 0), out = [];
    for (let i = 0; i < N; i++) {
      let x = Math.random() * tot, p = POOL[0];
      for (const q of POOL) { x -= q[3]; if (x < 0) { p = q; break; } }
      const lv = p[4] + Math.floor(Math.random() * (p[5] - p[4] + 1)), sh = Math.random() < 1 / 128;
      out.push({ sp: p[0], lv, sh, rate: p[2], score: p[1] + lv * 4 + Math.floor(Math.random() * 41) + (sh ? 50 : 0), tries: 0 });
    }
    return out;
  }
  async function start(){
    if (K.busy || K.phase !== 'lobby') return; K.busy = true;
    try {
      let bugs;
      if (!K.st.local) {
        try { const r = one(await Rank.rpc('pokehub_bug_start', ids())); bugs = r.bugs; K.st = Object.assign(K.st, r); delete K.st.bugs; hud(); }
        catch (e) { Music.fx('nope'); say(/limite/.test(e.message) ? 'A participação de hoje já foi. Volte amanhã!' : 'Sem conexão com o servidor. Tente de novo.'); return; }
      } else { const d = lload(); d.runs++; lsave(d); K.st.runs_today = d.runs; hud(); bugs = localBugs(); }
      bugs.forEach(b => { b.img = new Image(); b.img.src = spr(b.sp, b.sh); });
      K.run = { bugs, queue: bugs.map((b, i) => i), balls: BALLS, net: [], wall0: Date.now(), left: TIME, tufts: TUFTS.map(([x, y]) => ({ x, y, rus: 0, bug: -1 })),
        nextRustle: 0, enc: null, leaves: [], ball: null, done: false, stars: [] };
      K.phase = 'play'; Music.fx('rustle');
      arena(); say('Fique de olho no <b>mato que balança</b>!');
      const r = K.run; r.nextRustle = performance.now() + 1200; K.last = performance.now();
      cancelAnimationFrame(K.raf); K.raf = requestAnimationFrame(loop);
    } finally { K.busy = false; }
  }
  function arena(){
    body().innerHTML = `<div class="is-play">
      <div class="is-bars"><span class="is-balls" id="isballs"><i class="is-ball" aria-hidden="true"></i> <b class="num">${BALLS}</b></span>
        <b class="is-time num" id="istime">${mmss(TIME)}</b><span class="is-net" id="isnet">Na rede <b class="num">0</b></span></div>
      <canvas id="iscv" class="is-cv" width="${W * 2}" height="${H * 2}" aria-label="Bosque: toque no mato que balança"></canvas>
      <div class="is-act" id="isact"><button type="button" class="btn" id="isstop">Encerrar</button></div></div>`;
    $('#iscv').addEventListener('pointerdown', tap);
  }
  function bars(){
    const r = K.run; if (!r) return;
    const b = $('#isballs b'); if (b) b.textContent = r.balls;
    const n = $('#isnet b'); if (n) n.textContent = r.net.length;
    const t = $('#istime'); if (t) { t.textContent = mmss(Math.max(0, Math.ceil(r.left))); t.classList.toggle('low', r.left <= 30); }
  }
  function actions(){
    const r = K.run, a = $('#isact'); if (!a || !r) return;
    a.innerHTML = r.enc && !r.ball ? `<button type="button" class="btn primary" id="isthrow">Arremessar</button><button type="button" class="btn" id="isskip">Deixar ir</button>`
      : `<button type="button" class="btn" id="isstop" ${r.ball ? 'disabled' : ''}>Encerrar</button>`;
  }
  function pos(e){ const b = $('#iscv').getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * W, y: (e.clientY - b.top) / b.height * H }; }
  function tap(e){
    const r = K.run; if (!r || K.phase !== 'play' || r.ball) return;
    e.preventDefault();
    const p = pos(e);
    if (r.enc) { const t = r.tufts[r.enc.tuft]; if (Math.hypot(p.x - t.x, p.y - (t.y - 50)) < 70) throwBall(); return; }
    let best = -1, bd = 60;
    r.tufts.forEach((t, i) => { const d = Math.hypot(p.x - t.x, p.y - (t.y - 18)); if (d < bd) { bd = d; best = i; } });
    if (best < 0) return;
    const t = r.tufts[best];
    if (t.rus > 0 && t.bug >= 0) {
      r.enc = { tuft: best, idx: t.bug, t0: performance.now(), pop: 0 }; t.rus = 0;
      const b = r.bugs[t.bug]; Music.fx('pop');
      say(`Um <b>${esc(nm(b.sp))}</b>${b.sh ? ' ★ brilhante' : ''} nível ${b.lv}! Arremesse quando o anel ficar <b>pequeno</b>.`);
      actions();
    } else {
      for (let i = 0; i < 5; i++) r.leaves.push({ x: t.x + (Math.random() - .5) * 30, y: t.y - 30, vx: (Math.random() - .5) * 60, vy: -40 - Math.random() * 30, life: .7 });
      say('Nada aqui. Procure o mato que <b>balança</b>.');
    }
  }
  // o anel encolhe de 60 para 16 em 1,1 s e recomeça
  const ring = now => { const k = ((now - K.run.enc.t0) % 1100) / 1100; return 60 - 44 * k; };
  async function throwBall(){
    const r = K.run; if (!r || !r.enc || r.ball || r.balls <= 0 || K.busy) return;
    const now = performance.now(), rad = ring(now), aim = Math.max(0, Math.min(1, 1 - (rad - 16) / 44));
    const t = r.tufts[r.enc.tuft], b = r.bugs[r.enc.idx];
    r.ball = { x0: W / 2, y0: H + 10, x1: t.x, y1: t.y - 50, t0: now, dur: 450, wob: 0 };
    r.enc.frozen = rad; actions(); Music.fx('throw');
    K.busy = true;
    let res = null;
    try {
      if (!K.st.local) {
        try { res = one(await Rank.rpc('pokehub_bug_throw', { ...ids(), p_idx: r.enc.idx, p_aim: +aim.toFixed(3) })); }
        catch (e) { console.warn('insetos', e.message); if (/tempo|sem bolas/.test(e.message)) { r.ball = null; return end('time'); } }
      }
      if (!res) {
        const ok = Math.random() < b.rate * (.55 + .45 * aim) + .05 * b.tries;
        b.tries++; res = { ok, fled: !ok && Math.random() < .3, balls: r.balls - 1, score: ok ? b.score : null };
      }
      await new Promise(z => setTimeout(z, Math.max(0, 1500 - (performance.now() - now))));
      if (K.run !== r) return;
      r.balls = res.balls; r.ball = null;
      if (res.ok) {
        b.score = res.score; r.net.push({ i: r.enc.idx, sp: b.sp, lv: b.lv, sh: b.sh, score: res.score });
        for (let i = 0; i < 8; i++) r.stars.push({ x: t.x, y: t.y - 50, vx: (Math.random() - .5) * 140, vy: -60 - Math.random() * 60, life: 1 });
        Music.fx('catch'); say(`Pegou o <b>${esc(nm(b.sp))}</b>! Força <b>${res.score}</b>.`);
        r.enc = null; r.queue.shift();
      } else if (res.fled) { Music.fx('escape'); say(`O ${esc(nm(b.sp))} escapou e voou para longe.`); r.enc = null; r.queue.shift(); }
      else { Music.fx('wobble'); say(`Quase! O ${esc(nm(b.sp))} saiu da bola. Tente de novo.`); r.enc.t0 = performance.now(); r.enc.frozen = 0; }
      bars(); actions();
      if (r.balls <= 0) end('balls');
      else if (!r.enc && !r.queue.length) end('quiet');
    } finally { K.busy = false; }
  }
  function skip(){
    const r = K.run; if (!r || !r.enc || r.ball) return;
    const b = r.bugs[r.enc.idx]; say(`O ${esc(nm(b.sp))} voltou para o mato.`); Music.fx('rustle');
    // volta para o fim da fila: pode aparecer de novo depois
    r.queue.push(r.queue.shift());
    r.enc = null; actions();
  }

  // ----- o laço do jogo
  function loop(now){
    const r = K.run; if (!r || K.phase !== 'play') return;
    const dt = Math.min(.05, (now - (K.last || now)) / 1000); K.last = now;
    r.left = TIME - (Date.now() - r.wall0) / 1000;
    if (r.left <= 0 && !r.ball && !K.busy) { r.left = 0; bars(); return end('time'); }
    if (Math.floor(r.left + dt) !== Math.floor(r.left)) bars();
    // um mato começa a balançar (um por vez) enquanto houver insetos
    const busy = r.tufts.some(t => t.rus > 0);
    if (!r.enc && !busy && r.queue.length && now > r.nextRustle) {
      const free = r.tufts.map((t, i) => i).filter(i => i !== r.lastTuft);
      const i = free[Math.floor(Math.random() * free.length)];
      r.tufts[i].rus = 4.5; r.tufts[i].bug = r.queue[0]; r.lastTuft = i; Music.fx('rustle');
    }
    for (const t of r.tufts) if (t.rus > 0) {
      t.rus -= dt;
      if (Math.random() < dt * 6) r.leaves.push({ x: t.x + (Math.random() - .5) * 36, y: t.y - 40, vx: (Math.random() - .5) * 40, vy: -30, life: .6 });
      if (t.rus <= 0) { t.rus = 0; t.bug = -1; r.nextRustle = now + 900 + Math.random() * 1600; }
    }
    if (!busy && r.enc) r.nextRustle = now + 1400;
    for (const l of r.leaves) { l.x += l.vx * dt; l.y += l.vy * dt; l.vy += 120 * dt; l.life -= dt; }
    r.leaves = r.leaves.filter(l => l.life > 0);
    for (const s of r.stars) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 160 * dt; s.life -= dt; }
    r.stars = r.stars.filter(s => s.life > 0);
    draw(r, now);
    K.raf = requestAnimationFrame(loop);
  }
  function draw(r, now){
    const cv = $('#iscv'); if (!cv) return;
    const c = cv.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0); c.imageSmoothingEnabled = false;
    if (!r.bg) r.bg = forest();
    c.drawImage(r.bg, 0, 0);
    // mato (de trás para a frente)
    r.tufts.forEach((t, i) => {
      const sway = t.rus > 0 ? Math.round(Math.sin(now / 45) * 3) : 0;
      if (r.enc && r.enc.tuft === i) drawBug(c, r, t, now);
      tuft(c, t.x, t.y, sway);
    });
    if (r.ball) {
      const b = r.ball, k = Math.min(1, (now - b.t0) / b.dur);
      let x = b.x0 + (b.x1 - b.x0) * k, y = b.y0 + (b.y1 - b.y0) * k - Math.sin(k * Math.PI) * 120;
      if (k >= 1) { x = b.x1 + Math.round(Math.sin(now / 70) * 3); y = b.y1 + 10; }
      ball(c, Math.round(x), Math.round(y));
    }
    for (const l of r.leaves) { c.fillStyle = `rgba(90,170,70,${Math.max(0, l.life / .7).toFixed(2)})`; c.fillRect(Math.round(l.x), Math.round(l.y), 4, 2); }
    for (const s of r.stars) { c.fillStyle = `rgba(255,230,100,${Math.max(0, s.life).toFixed(2)})`; c.fillRect(Math.round(s.x) - 2, Math.round(s.y) - 2, 4, 4); }
  }
  function drawBug(c, r, t, now){
    const e = r.enc, b = r.bugs[e.idx], caught = r.ball && now - r.ball.t0 > r.ball.dur;
    const up = Math.min(1, (now - e.t0) / 200), y = Math.round(t.y - 30 - 34 * up);
    if (!caught && b.img.complete && b.img.naturalWidth) c.drawImage(b.img, t.x - 48, y - 48 + Math.round(Math.sin(now / 130) * 2), 96, 96);
    if (!r.ball) {
      const rad = ring(now), good = rad < 26;
      c.strokeStyle = good ? '#7dff7a' : rad < 40 ? '#ffd34d' : '#ff7a5a'; c.lineWidth = 4;
      c.beginPath(); c.arc(t.x, y + 4, rad, 0, Math.PI * 2); c.stroke();
    }
  }
  // Bola do Concurso: verde e creme, 12x12 em grade de 2 px
  const BALL = ['00111100', '01222210', '12222221', '13333331', '14444441', '14455441', '01444410', '00111100'];
  const BCOL = { 1: '#1a1a1a', 2: '#3fae4a', 3: '#1a1a1a', 4: '#fff3d6', 5: '#ffd34d' };
  function ball(c, x, y){ BALL.forEach((row, j) => { for (let i = 0; i < 8; i++) { const v = row[i]; if (v !== '0') { c.fillStyle = BCOL[v]; c.fillRect(x - 8 + i * 2, y - 8 + j * 2, 2, 2); } } }); }
  function tuft(c, x, y, sway){
    c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x - 30, y - 4, 60, 6);
    const blades = [[-26, 30, '#2e7a32'], [-16, 44, '#3f9a3c'], [-6, 36, '#2e7a32'], [4, 48, '#4fb84a'], [14, 38, '#3f9a3c'], [24, 32, '#2e7a32']];
    for (const [dx, h, col] of blades) {
      c.fillStyle = col;
      for (let k = 0; k < h; k += 2) { const off = Math.round((k / h) * sway); c.fillRect(x + dx + off, y - k - 2, 6 - Math.floor(k / h * 4), 2); }
    }
    c.fillStyle = '#7fdc6a'; c.fillRect(x + 4 + sway, y - 48, 2, 6);
  }
  function forest(){
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
    const rnd = (() => { let z = 4242; return () => (z = (z * 16807) % 2147483647) / 2147483647; })();
    c.fillStyle = '#6dbf5a'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 220; i++) { const x = Math.floor(rnd() * W / 2) * 2, y = Math.floor(rnd() * H / 2) * 2 + 90; c.fillStyle = rnd() < .5 ? '#5aa84a' : '#82cf6a'; c.fillRect(x, y, 4, 2); }
    // trilha de terra
    c.fillStyle = '#c9a66b';
    for (let y = 90; y < H; y += 2) { const x = 340 + Math.round(Math.sin(y / 60) * 50); c.fillRect(x, y, 40 + Math.round(Math.sin(y / 23) * 4), 2); }
    // árvores no fundo
    c.fillStyle = '#1f4a22'; c.fillRect(0, 0, W, 70);
    for (let x = -20; x < W + 40; x += 46) {
      const h = 60 + Math.floor(rnd() * 30);
      c.fillStyle = '#5a3a1e'; c.fillRect(x + 18, 60, 10, 40);
      c.fillStyle = '#1f5a24'; c.fillRect(x, h - 60, 46, 60); c.fillStyle = '#2f7a32'; c.fillRect(x + 4, h - 56, 38, 40); c.fillStyle = '#4f9f45'; c.fillRect(x + 10, h - 52, 14, 8);
    }
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, 96, W, 6);
    for (let i = 0; i < 24; i++) { const x = Math.floor(rnd() * (W - 20) / 2) * 2 + 10, y = Math.floor(rnd() * (H - 130) / 2) * 2 + 120; c.fillStyle = ['#ffffff', '#ffd34d', '#ff8ab0'][i % 3]; c.fillRect(x, y, 4, 4); c.fillStyle = '#2f6b2c'; c.fillRect(x + 1, y + 4, 2, 4); }
    return cv;
  }

  // ----- fim: escolher quem inscrever
  function end(why){
    const r = K.run; if (!r || r.done) return; r.done = true; K.phase = 'judge';
    cancelAnimationFrame(K.raf);
    say(why === 'time' ? 'O apito tocou: o tempo acabou!' : why === 'balls' ? 'Suas Bolas do Concurso acabaram.' : why === 'quiet' ? 'O Bosque ficou quieto: você viu todos os insetos.' : 'Você encerrou a rodada.');
    judge(r.net);
  }
  function judge(net){
    K.phase = 'judge';
    const list = net.slice().sort((a, b) => b.score - a.score);
    K.pick = list.length ? list[0].i : null;
    body().innerHTML = `<div class="is-judge"><h3>${list.length ? 'Escolha quem inscrever' : 'Nenhum inseto na rede'}</h3>
      ${list.length ? `<div class="is-net-list">${list.map(b => `<button type="button" class="is-pick${b.i === K.pick ? ' on' : ''}" data-pick="${b.i}" aria-pressed="${b.i === K.pick}">
        <img src="${spr(b.sp, b.sh)}" alt=""><b>${esc(nm(b.sp))}${b.sh ? ' ★' : ''}</b><small>Nível ${b.lv}</small><span>Força <b class="num">${b.score}</b></span></button>`).join('')}</div>
        <p class="is-small">Só o inscrito vai para o PC. Os outros voltam para o Bosque.</p>` : '<p class="is-small">Da próxima vez, toque no mato assim que ele balançar.</p>'}
      <div class="is-end"><button type="button" class="btn primary" id="issend">${list.length ? 'Inscrever' : 'Voltar'}</button></div></div>`;
  }
  async function send(){
    if (K.busy || K.phase !== 'judge') return; K.busy = true;
    const btn = $('#issend'); if (btn) btn.disabled = true;
    try {
      const r = K.run, keep = K.pick;
      const net = r ? r.net : (K.st.open && K.st.open.caught) || [];
      const b = net.find(x => x.i === keep);
      // a rodada precisa de pelo menos 20 s para valer
      if (r && b) { const wait = 20300 - (Date.now() - r.wall0); if (wait > 0) { say('Os juízes estão medindo o inseto...'); await new Promise(z => setTimeout(z, wait)); } }
      let res = null;
      if (!K.st.local) { res = await Market.settle('pokehub_bug_end', { p_keep: b ? keep : null }); if (!res.lost) K.st = Object.assign(K.st, res); }
      if (!res) {
        const c = b ? 10 + Math.floor(b.score / 5) : 0; if (c) Market.credit(c, null);
        if (K.st.local && b) { const d = lload(); d.best = Math.max(d.best, b.score); lsave(d); K.st.best_ever = d.best; }
        res = { kept: !!b, species: b && b.sp, shiny: b && b.sh, level: b && b.lv, score: b && b.score, coins_gained: c, local: true };
      } else {
        if (res.coins_gained) Market.credit(res.coins_gained, res.coins);
        if (res.kept) try { await Safari.load(); } catch (e) {}
      }
      K.st.open = null; hud(); result(res);
    } finally { K.busy = false; }
  }
  function result(res){
    K.phase = 'result';
    const why = res.note || (res.reason === 'rapido' ? 'Rodada rápida demais: não valeu.' : res.reason === 'sem_rodada' ? 'Esta rodada não estava mais aberta no servidor.' : '');
    if (res.kept || why) {
      const mine = K.st.mine;
      Pop.open('isres', `<h2 class="rw-h">${res.note ? 'RESULTADO' : why ? 'NÃO VALEU' : 'INSCRITO!'}</h2>
        ${!why ? `<div class="lc-res ok"><img src="${spr(res.species, res.shiny)}" alt=""></div>` : ''}
        <p class="rw-sub">${why || `<b>${esc(nm(res.species))}</b>${res.shiny ? ' ★ brilhante' : ''} com força <b>${res.score}</b>${res.local ? '. Com a conta conectada, ele iria para o seu PC.' : ` foi para o seu PC no nível ${res.level}.`}`}</p>
        ${!why && !res.local && mine ? `<p class="rw-sub">${res.week_best ? 'Novo recorde seu na semana! ' : ''}Você está em <b>${mine.pos}º lugar</b> no placar da semana.</p>` : ''}
        ${res.coins_gained ? `<p class="dg-coins"><i class="coin" aria-hidden="true"></i> +${res.coins_gained} PokéMoedas</p>` : ''}`, 'Resultado do Concurso de Insetos');
      if (res.kept && typeof FX !== 'undefined' && FX.confetti) try { FX.confetti(); } catch (e) {}
    }
    K.run = null; K.pick = null; lobby();
  }

  // ----- eventos
  $('#isbody').addEventListener('click', e => {
    const t = e.target;
    if (t.closest('#isgo')) { start(); return; }
    if (t.closest('#isresume')) { judge(K.st.open.caught); say('Você saiu no meio da rodada. Escolha quem inscrever.'); return; }
    if (t.closest('#isthrow')) { throwBall(); return; }
    if (t.closest('#isskip')) { skip(); return; }
    if (t.closest('#isstop') && K.phase === 'play' && !K.run.ball) { const r = K.run; Quit.ask('Encerrar a rodada?', r.net.length ? 'A rodada de hoje já foi gasta. Você vai escolher um inseto da rede para inscrever.' : 'A rodada de hoje já foi gasta e a rede ainda está vazia.', 'Encerrar', () => { if (K.run === r && K.phase === 'play' && !r.ball) end('stop'); }); return; }
    const pk = t.closest('[data-pick]');
    if (pk && K.phase === 'judge') { K.pick = +pk.dataset.pick; document.querySelectorAll('.is-pick').forEach(el => { const on = +el.dataset.pick === K.pick; el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); }); return; }
    if (t.closest('#issend')) { send(); return; }
  });
  async function enter(){
    K.active = true;
    if (K.phase === 'play' || K.phase === 'judge') return;
    body().innerHTML = '<div class="rnote">Caminhando até o Bosque...</div>';
    await Promise.all([Safari.loaded ? null : Safari.load(), load()]);
    if (K.active && K.phase === 'lobby') lobby();
  }
  function leave(){
    if (!K.active) return; K.active = false;
    if (K.phase === 'play') { cancelAnimationFrame(K.raf); K.run = null; K.phase = 'lobby'; say(''); }
    else if (K.phase === 'judge' && K.run) { K.run = null; K.phase = 'lobby'; }
  }
  Rank.onProfile(() => { cancelAnimationFrame(K.raf); K.st = null; K.run = null; K.phase = 'lobby'; });
  return { enter, leave, load, get phase(){ return K.phase; }, _k: K };
})();
