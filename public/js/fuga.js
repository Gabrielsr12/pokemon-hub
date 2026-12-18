// ---------- Safari fujão (#fuga): shmup vertical. Você é o Pokémon selvagem e foge das bolas do treinador.
const Fuga = (() => {
  const W = 240, H = 360;
  // 1 PokéMoeda a cada 50 pontos, até 60 por fuga e 300 por dia; fuga com menos de 15 s não paga
  const RULE = { per: 50, run: 60, day: 300, min: 15000, ttl: 3600e3 };
  const BALLS = {
    safari: { r: 6, top: '#6f9a3c', spot: '#c9dc62', hp: 1, pts: 5 },
    poke:   { r: 6, top: '#e8402f', hp: 1, pts: 5 },
    great:  { r: 6, top: '#2f74e8', band: '#ef4a3f', hp: 2, pts: 10 },
    ultra:  { r: 7, top: '#34342e', band: '#ffd34d', hp: 3, pts: 15 } };
  // golpes por tipo: estilo do disparo e nome em cada estágio da evolução
  const MOVES = {
    fire:     { st: 'beam',   n: ['Brasas', 'Lança-Chamas', 'Explosão de Fogo'],      c: ['#ff5a1f', '#ffd34d'] },
    water:    { st: 'beam',   n: ['Jato d’Água', 'Hidro Bomba', 'Canhão Hidro'],      c: ['#2f8bff', '#bfe6ff'] },
    ice:      { st: 'beam',   n: ['Neve Pó', 'Raio de Gelo', 'Nevasca'],              c: ['#6fd8f0', '#ffffff'] },
    electric: { st: 'bolt',   n: ['Choque do Trovão', 'Relâmpago', 'Trovão'],         c: ['#ffe14d', '#ffffff'] },
    psychic:  { st: 'wave',   n: ['Confusão', 'Psicorraio', 'Psíquico'],              c: ['#ff6fa0', '#ffd1e6'] },
    dragon:   { st: 'wave',   n: ['Sopro do Dragão', 'Pulso do Dragão', 'Meteoro do Dragão'], c: ['#7a5cff', '#c8b8ff'] },
    ghost:    { st: 'orb',    n: ['Sombra Noturna', 'Bola Sombria', 'Bola Sombria'],  c: ['#4a2a78', '#b08cff'] },
    dark:     { st: 'orb',    n: ['Mordida', 'Pulso Sombrio', 'Pulso Sombrio'],       c: ['#2a1e24', '#ff5a6a'] },
    fairy:    { st: 'orb',    n: ['Voz Encantadora', 'Explosão Lunar', 'Explosão Lunar'], c: ['#ff9ad0', '#ffffff'] },
    poison:   { st: 'orb',    n: ['Ácido', 'Bomba de Lodo', 'Bomba de Lodo'],         c: ['#8a3ab8', '#d88cff'] },
    steel:    { st: 'orb',    n: ['Garra de Metal', 'Canhão de Flash', 'Canhão de Flash'], c: ['#8a96b0', '#ffffff'] },
    grass:    { st: 'leaf',   n: ['Folha Navalha', 'Folha Mágica', 'Tempestade de Folhas'], c: ['#3fae3a', '#b8f08a'] },
    bug:      { st: 'needle', n: ['Picada', 'Míssil de Agulha', 'Zumbido'],           c: ['#a8c020', '#f0ff90'] },
    rock:     { st: 'rock',   n: ['Lançar Rocha', 'Deslize de Pedras', 'Gume de Pedra'], c: ['#9a7a4a', '#d8c08a'] },
    ground:   { st: 'rock',   n: ['Tiro de Lama', 'Bomba de Lama', 'Terra Poder'],    c: ['#8a5a2a', '#c8955a'] },
    flying:   { st: 'blade',  n: ['Rajada de Vento', 'Corte de Ar', 'Furacão'],       c: ['#d8e8ff', '#ffffff'] },
    fighting: { st: 'aura',   n: ['Golpe Karatê', 'Esfera de Aura', 'Esfera de Aura'], c: ['#2f74e8', '#bfe6ff'] },
    normal:   { st: 'star',   n: ['Velocidade', 'Velocidade', 'Hiper Voz'],           c: ['#ffd34d', '#ffffff'] } };
  const EVO_AT = [35, 85];   // segundos para o 2º e o 3º estágio
  const MAXLV = 5;
  const F = { active: false, lv: 1, evo: null, state: 'idle', raf: 0, last: 0, t: 0, bonus: 0, lives: 3, inv: 0, shield: 0, fire: 0, nextThrow: 1.2, nextItem: 12, rain: null, nextRain: 75,
    you: null, tr: null, balls: [], shots: [], items: [], fx: [], txt: [], cap: null, keys: new Set(), drag: null, tx: null, ty: null, ptr: 'mouse',
    scroll: 0, overAt: 0, startP: null, best: 0, newBest: false, result: null, sending: false, shake: 0, flash: 0 };
  const cv = $('#fgcv'), c = cv.getContext('2d'), stage = $('#fgstage');
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const fmtN = n => Number(n).toLocaleString('pt-BR');
  const pts = () => Math.floor(F.t * 10) + F.bonus;
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  // ----- imagens
  function loadImg(src){ return new Promise(res => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }
  const svgUrl = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" '));
  const IMG = {};
  loadImg(SPR.item('oran-berry')).then(i => { IMG.oran = i; });
  loadImg(SPR.item('smoke-ball')).then(i => { IMG.smoke = i; });
  loadImg(SPR.item('pp-up')).then(i => { IMG.up = i; });
  loadImg(SPR.item('max-mushrooms')).then(i => { IMG.max = i; });
  const MAX_DUR = 8;   // segundos do modo Max (Mega, Gigantamax ou Dinamax)
  // bolas desenhadas em pixel (não dependem de internet)
  const BSPR = {};
  function ballSprite(k){
    if (BSPR[k]) return BSPR[k];
    const B = BALLS[k], r = B.r, d = r * 2 + 1, o = document.createElement('canvas'); o.width = o.height = d; const g = o.getContext('2d');
    for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) {
      const dx = x - r, dy = y - r, q = Math.hypot(dx, dy); if (q > r + .35) continue;
      let col = dy < 0 ? B.top : '#f3f3f3';
      if (dy < 0 && k === 'great' && Math.abs(dx) >= 2 && Math.abs(dx) <= 3 && dy <= -2) col = B.band;
      if (dy < 0 && k === 'ultra' && ((Math.abs(dx) === 3 && dy <= -1) || (dy === -3 && Math.abs(dx) <= 3))) col = B.band;
      if (dy < 0 && k === 'safari' && ((x * 7 + y * 13) % 5 === 0)) col = B.spot;
      if (dy === 0) col = '#1a1a1a';
      if (q > r - .65) col = '#1a1a1a';
      if (q <= 2.2) col = q <= 1.2 ? '#fff' : '#1a1a1a';
      if (dx === -Math.round(r / 2) && dy === -Math.round(r / 2)) col = '#fff';
      g.fillStyle = col; g.fillRect(x, y, 1, 1);
    }
    return (BSPR[k] = o);
  }
  // chão do Safari: grama com moitas, flores e trilhas, repetido na vertical
  let ground = null;
  function makeGround(){
    if (typeof PL !== 'undefined' && PL.ok) return PL.loopGround(W / 16, 23);   // arte do PixelLab (240x368, repete na vertical)
    const o = document.createElement('canvas'); o.width = W; o.height = H; const g = o.getContext('2d');
    g.fillStyle = '#5fae4a'; g.fillRect(0, 0, W, H);
    const h = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
    for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) { const v = h(x, y); if (v < .18) { g.fillStyle = v < .07 ? '#4f9a3e' : '#6cbf55'; g.fillRect(x, y, 4, 4); } }
    // trilha de terra que serpenteia
    for (let y = 0; y < H; y += 2) { const cx = W / 2 + Math.sin(y / H * Math.PI * 2) * 60; g.fillStyle = '#c8a86a'; g.fillRect(Math.round(cx - 14), y, 28, 2); g.fillStyle = '#b8955a'; g.fillRect(Math.round(cx - 14), y, 2, 2); g.fillRect(Math.round(cx + 12), y, 2, 2); }
    // moitas de grama alta
    const TUFT = ['...l....', '.l.lm.l.', '.lmlmdlm', 'lmdmmdmd', 'mdDmdDmd', 'dDdDdDdD'];
    const P = { l: '#9be08a', m: '#6cbf55', d: '#3f8f37', D: '#2c6b2a' };
    for (let k = 0; k < 46; k++) { const x = Math.floor(h(k, 3) * (W - 16)), y = Math.floor(h(k, 9) * (H - 10)); const cx = W / 2 + Math.sin(y / H * Math.PI * 2) * 60; if (Math.abs(x + 8 - cx) < 24) continue;
      for (const [ox, oy] of [[0, 0], [6, 2], [3, 5]]) TUFT.forEach((row, ty) => [...row].forEach((ch, tx) => { if (ch !== '.') { g.fillStyle = P[ch]; g.fillRect(x + ox + tx, y + oy + ty, 1, 1); } })); }
    // flores
    for (let k = 0; k < 40; k++) { const x = Math.floor(h(k, 21) * W), y = Math.floor(h(k, 33) * H); g.fillStyle = ['#fff6dc', '#ffd34d', '#ff9ab0'][k % 3]; g.fillRect(x, y, 2, 2); g.fillStyle = '#e0862f'; g.fillRect(x + 2, y + 2, 1, 1); }
    return o;
  }

  // ----- quem joga: um Pokémon no 1º estágio de uma linha evolutiva (sem lendários e míticos); a linha é sorteada até o fim
  const firstStage = () => {
    if (!S.species || !S.dict) return [];
    const out = [];
    for (const [sid, sp] of Object.entries(S.species)) {
      if (sp.L || sp.M) continue;
      const ch = S.dict.chains[sp.ch]; if (!ch || ch.length < 2) continue;
      const me = ch.find(x => x[0] === +sid); if (!me || me[1] != null) continue;
      if (S.front[sp.def] && S.byId.has(sp.def)) out.push(+sid);
    }
    return out;
  };
  function line(sid){
    const ch = S.dict.chains[S.species[sid].ch], out = [sid];
    for (let cur = sid; out.length < 3;) { const kids = ch.filter(x => x[1] === cur).map(x => x[0]).filter(k => S.species[k] && S.front[S.species[k].def]); if (!kids.length) break; cur = kids[Math.floor(Math.random() * kids.length)]; out.push(cur); }
    return out;
  }
  function silhouette(im){ const o = document.createElement('canvas'); o.width = o.height = 56; const g = o.getContext('2d'); if (im) pixDraw(g, im, 28, 28, 56); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, 56, 56); return o; }
  async function pickYou(sid){
    const pool = firstStage(); if (!pool.length) return;
    if (!sid || !pool.includes(sid)) sid = pool[Math.floor(Math.random() * pool.length)];
    const back = await getBack();
    const forms = await Promise.all(line(sid).map(async s2 => { const id = S.species[s2].def, r = S.byId.get(id), im = await loadImg(back[id] || S.front[id]);
      const vars = S.index.filter(x => x[2] === s2 && x[0] !== id), mg = vars.filter(x => x[6].includes('X')), gm = vars.filter(x => x[6].includes('G'));
      const mr = mg.length ? mg[Math.floor(Math.random() * mg.length)] : gm[0];
      let max = null;
      if (mr) { const mi = await loadImg(back[mr[0]] || S.front[mr[0]]); if (mi) max = { kind: mg.length ? 'mega' : 'gmax', name: mr[1], img: mi, flip: !back[mr[0]] }; }
      return { id, sid: s2, name: r[1], type: r[3][0] || 'normal', img: im, flip: !back[id], sil: silhouette(im), max }; }));
    F.you = { forms, stage: 0, x: W / 2, y: H - 46 }; useForm(0);
    store.set(lkey('mon'), String(sid));
    hudDom();
  }
  function useForm(k){ const Y = F.you, f = Y.forms[k]; Y.stage = k; Object.assign(Y, { id: f.id, sid: f.sid, name: f.name, type: f.type, img: f.img, flip: f.flip }); }
  const mv = () => MOVES[F.you && F.you.type] || MOVES.normal;
  const moveName = () => mv().n[Math.min(2, F.you ? F.you.stage : 0)];
  async function pickTrainer(){
    const t = FOES[Math.floor(Math.random() * FOES.length)];
    const fb = svgUrl(SPR.TR_FB);
    const im = (await loadImg(SPR.trainer(t.spr))) || (await loadImg(fb));
    F.tr = { x: W / 2, y: 40, vx: 0, img: im, name: t.name, stun: 0, dizzy: 0, arm: 0, say: null };
    hudDom();
  }
  const lkey = k => 'pokehub-fuga-' + k + ':' + (Rank.me && Rank.me.id || 'local');

  // ----- tamanho da tela (cabe no celular em pé)
  function fit(){
    if (!F.active) return;
    const wrap = $('#fugaview .fg'), wmax = Math.min(wrap.clientWidth || W, 520);
    const top = $('#fugaview .fg-top').offsetHeight || 40;
    const hd = document.querySelector('header.top'), hh = hd && getComputedStyle(hd).position !== 'static' ? hd.offsetHeight : 0;
    const avail = Math.max(300, innerHeight - hh - top - 40);
    let h = Math.min(avail, wmax * 1.5, 780), w = h / 1.5;
    w = Math.floor(w); h = Math.floor(w * 1.5);
    stage.style.width = w + 'px'; cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const k = Math.max(1, Math.ceil(w * (devicePixelRatio || 1) / W));
    if (cv.width !== W * k) { cv.width = W * k; cv.height = H * k; }
    F.k = k; F.cssW = w;
  }
  addEventListener('resize', () => { if (F.active) fit(); });

  // ----- partida
  function reset(){
    Object.assign(F, { t: 0, bonus: 0, lives: 3, inv: 0, shield: 0, fire: 0, nextThrow: 1.4, nextItem: rnd(10, 14), rain: null, nextRain: 75, balls: [], shots: [], items: [], fx: [], txt: [], cap: null, newBest: false, result: null, shake: 0, flash: 0, ready: 1.6 });
    if (F.you) { F.you.x = W / 2; F.you.y = H - 46; useForm(0); }
    F.lv = 1; F.evo = null; F.nextUp = rnd(7, 9); F.max = null; F.nextMax = rnd(40, 55);
    if (F.tr) Object.assign(F.tr, { x: W / 2, vx: 0, stun: 0, dizzy: 0, arm: 0, say: null });
    F.tx = F.ty = null;
  }
  function begin(){
    if (!F.you || !F.tr) return;
    reset(); F.state = 'ready'; F.best = Math.max(F.best, Rank.best('fuga'));
    $('#fgmsg').textContent = `${F.tr.name} quer capturar ${F.you.name}! Fuja das bolas.`;
    $('#fgpause').disabled = false; $('#fgswap').disabled = true;
    F.startP = serverStart();
    Music.fx('throw');
    const hd = document.querySelector('header.top'), hh = hd && getComputedStyle(hd).position !== 'static' ? hd.offsetHeight : 0;
    const r = stage.getBoundingClientRect(); if (r.top < hh || r.bottom > innerHeight) scrollTo({ top: scrollY + r.top - hh - 8, behavior: 'smooth' });
  }
  function serverStart(){
    if (!Rank.me) return Promise.resolve();
    if (online()) return Rank.rpc('pokehub_fuga_start', ids()).then(r => { r = one(r); if (r && r.best > F.best) F.best = r.best; }).catch(e => console.warn('fuga', e.message));
    const d = lload(); d.at = Date.now(); lsave(d); return Promise.resolve();
  }
  // modo sem servidor: mesmas regras no navegador
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  function lload(){ let d = null; try { d = JSON.parse(store.get(lkey('day')) || 'null'); } catch (e) {} if (!d || d.day !== today()) d = { day: today(), coins: 0, at: d && d.at || 0 }; return d; }
  const lsave = d => store.set(lkey('day'), JSON.stringify(d));

  async function finish(){
    F.state = 'over'; F.overAt = performance.now(); $('#fgpause').disabled = true; $('#fgswap').disabled = false;
    const score = pts(), secs = F.t;
    const prev = F.best; F.newBest = score > F.best; if (F.newBest) F.best = score;
    F.result = { score, secs, gained: null, reason: null };
    let r = null;
    if (Rank.me) {
      if (online()) {
        await F.startP;
        try { r = one(await Rank.rpc('pokehub_fuga_end', { ...ids(), p_score: score })); } catch (e) { console.warn('fuga', e.message); }
        if (r) { if (r.best > F.best) F.best = r.best; Market.credit(r.gained || 0, r.coins); }
      } else {
        const d = lload(), el = d.at ? Date.now() - d.at : 0; let gained = 0, reason = null;
        if (!d.at || el > RULE.ttl) reason = 'sem_partida';
        else if (el < RULE.min) reason = 'rapido';
        else { gained = Math.min(Math.floor(score / RULE.per), RULE.run, RULE.day - d.coins); if (gained <= 0) { gained = 0; reason = 'limite'; } }
        d.at = 0; d.coins += gained; lsave(d);
        if (gained) Market.credit(gained, null);
        r = { gained, reason, coins_today: d.coins };
      }
    }
    if (r) { F.result.gained = r.gained || 0; F.result.reason = r.reason; F.result.today = r.coins_today; }
    if (r && r.reason === 'invalida') { F.best = prev; F.newBest = false; } else Rank.submit('fuga', score);
    const why = { rapido: 'Fuga curta demais (menos de 15 s): não paga PokéMoedas.', limite: `Você já ganhou as ${RULE.day} PokéMoedas de hoje no Safari fujão.`,
      sem_partida: 'Esta fuga não valeu PokéMoedas (o servidor não viu o começo).', invalida: 'O servidor não aceitou esta pontuação.' }[F.result.reason];
    $('#fgmsg').textContent = `${F.you.name} foi capturado depois de ${mmss(secs)} · ${fmtN(score)} pontos${F.result.gained ? ` · +${F.result.gained} PokéMoedas` : ''}${F.newBest ? ' · NOVO RECORDE!' : ''}${why ? ' · ' + why : ''}`;
    hudDom();
  }
  function pause(on){
    if (on && F.state === 'play') { F.state = 'pause'; F.keys.clear(); F.drag = null; $('#fgpause').textContent = 'Continuar'; }
    else if (!on && F.state === 'pause') { F.state = 'play'; F.last = performance.now(); $('#fgpause').textContent = 'Pausar'; }
  }

  // ----- bolas
  function spawn(kind, x, y, ang, sp, o = {}){ const B = BALLS[kind]; F.balls.push({ kind, x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: B.r, hp: B.hp + (F.t > 30 ? 1 : 0) + (F.you ? F.you.stage : 0) + (F.lv >= 4 ? 1 : 0), rot: 0, ...o }); }
  const speed = base => base * (1 + Math.min(F.t, 150) / 170);
  function throwBalls(){
    const T = F.tr, Y = F.you, t = F.t, x = T.x + (Math.random() < .5 ? -12 : 12), y = T.y + 14, a = Math.atan2(Y.y - y, Y.x - x);
    const opts = [['aim', 3]];
    if (t > 12) opts.push(['spread', 2.2]);
    if (t > 24) opts.push(['great', 2]);
    if (t > 36) opts.push(['ultra', 1.4]);
    if (t > 48) opts.push(['bounce', 1.5]);
    if (t > 62) opts.push(['fan', 1.1]);
    let w = Math.random() * opts.reduce((s, o) => s + o[1], 0), k = 'aim';
    for (const [n, p] of opts) { w -= p; if (w <= 0) { k = n; break; } }
    if (k === 'aim') { const kk = Math.random() < .5 ? 'safari' : 'poke', n = t > 20 ? 3 : 2; for (let i = 0; i < n; i++) spawn(kk, x, y, a, speed(115) * (1 - i * .16)); }
    else if (k === 'spread') for (const d of [-.32, 0, .32]) spawn('safari', x, y, a + d, speed(95));
    else if (k === 'great') { spawn('great', x, y, a, speed(165)); if (t > 70) spawn('great', x, y, a + rnd(-.25, .25), speed(150)); }
    else if (k === 'ultra') spawn('ultra', x, y, a, speed(80), { home: 1.6 });
    else if (k === 'bounce') { const s = Math.random() < .5 ? -1 : 1; spawn('poke', x, y, Math.PI / 2 + s * .75, speed(120), { bounce: 2 }); spawn('poke', x, y, Math.PI / 2 - s * .75, speed(120), { bounce: 2 }); }
    else { const gap = Math.floor(rnd(1, 6)); for (let i = 0; i < 7; i++) if (i !== gap) spawn('safari', x, y, Math.PI / 2 + (i - 3) * .3, speed(85)); }
    T.arm = .25; Music.fx('throw');
    if (Math.random() < .18) T.say = { txt: ['VAI, BOLA!', 'TE PEGO!', 'FICA PARADO!', 'AGORA VAI!'][Math.floor(Math.random() * 4)], t: 1.2 };
  }
  function burst(x, y, col, n = 10, sp = 70){ for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = rnd(.3, 1) * sp; F.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(.3, .6), max: .6, col: i % 3 ? col : '#fff', s: Math.random() < .3 ? 3 : 2 }); } }
  function say(x, y, txt, col = '#ffd34d'){ F.txt.push({ x: clamp(x, txt.length * 4 + 4, W - txt.length * 4 - 4), y, txt, col, life: 1 }); }
  function kill(b, why){ b.dead = true; F.bonus += BALLS[b.kind].pts; burst(b.x, b.y, BALLS[b.kind].top, 8); if (why) say(b.x, b.y, '+' + BALLS[b.kind].pts, '#fff'); }

  // ----- passo do jogo
  function step(dt){
    F.scroll = (F.scroll + dt * (F.state === 'play' ? 40 : 14)) % (ground ? ground.height : H);
    for (const p of F.fx) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.life -= dt; }
    F.fx = F.fx.filter(p => p.life > 0);
    for (const s of F.txt) { s.y -= 18 * dt; s.life -= dt; }
    F.txt = F.txt.filter(s => s.life > 0);
    F.flash = Math.max(0, F.flash - dt * 3); F.shake = Math.max(0, F.shake - dt);
    const T = F.tr, Y = F.you;
    if (T && T.say) { T.say.t -= dt; if (T.say.t <= 0) T.say = null; }
    if (F.state === 'ready') { F.ready -= dt; move(dt); if (F.ready <= 0) { F.state = 'play'; T.say = { txt: 'VAI, SAFARI BALL!', t: 1.4 }; } return; }
    if (F.state === 'caught') { capture(dt); return; }
    if (F.state === 'evolve') { evolving(dt); return; }
    if (F.state !== 'play') return;
    F.t += dt; F.inv = Math.max(0, F.inv - dt); F.shield = Math.max(0, F.shield - dt);
    move(dt);
    // treinador segue o Pokémon devagar (mais rápido com o tempo); tonto, fica parado
    T.calm = Math.max(0, (T.calm || 0) - dt);
    if (T.stun > 0) { T.stun -= dt; if (T.stun <= 0) { T.say = { txt: 'AI, MINHA CABECA...', t: 1 }; F.nextThrow = .8; } }
    else {
      const want = clamp(Y.x + Math.sin(F.t * 1.3) * 40, 20, W - 20), vmax = 50 + Math.min(F.t, 120) * .6;
      T.vx = clamp((want - T.x) * 2, -vmax, vmax); T.x = clamp(T.x + T.vx * dt, 18, W - 18);
      T.arm = Math.max(0, T.arm - dt);
      F.nextThrow -= dt;
      if (F.nextThrow <= 0) { throwBalls(); F.nextThrow = Math.max(.38, 1.2 - F.t * .008) * (1 - .1 * Y.stage) * rnd(.85, 1.15); }
    }
    // chuva de bolas: fileiras com um buraco para passar
    F.nextRain -= dt;
    if (!F.rain && F.nextRain <= 0) { F.rain = { warn: 1.3, rows: 4, gap: rnd(40, W - 40), next: 0 }; say(W / 2, H / 2 - 40, 'CHUVA DE BOLAS!', '#ff5a4a'); Music.fx('nope'); }
    if (F.rain) { const R = F.rain;
      if (R.warn > 0) R.warn -= dt;
      else { R.next -= dt; if (R.next <= 0) { for (let x = 10; x < W; x += 20) if (Math.abs(x - R.gap) > 26) spawn('safari', x, -8, Math.PI / 2, speed(100), { armor: true }); R.gap = clamp(R.gap + rnd(-50, 50), 34, W - 34); R.next = .7; if (--R.rows <= 0) { F.rain = null; F.nextRain = rnd(16, 22); } } } }
    // evolui com o tempo
    if (F.max) { F.max.t -= dt; F.max.wave -= dt;
      if (F.max.wave <= 0) { F.max.wave = 1.1; F.max.ring = 0; Music.fx('pop'); }
      if (F.max.ring != null) { F.max.ring += dt * 260; F.balls.forEach(b => { if (!b.dead && Math.abs(Math.hypot(b.x - Y.x, b.y - Y.y) - F.max.ring) < 12) kill(b, true); }); if (F.max.ring > 260) F.max.ring = null; }
      if (F.max.t <= 0) { F.max = null; F.inv = 1.5; say(Y.x, Y.y - 40, 'FIM DO MODO MAX', '#ff9ad0'); hudDom(); } }
    if (!F.max && Y.forms[Y.stage + 1] && F.t >= EVO_AT[Y.stage]) { F.state = 'evolve'; F.evo = { t: 0, from: Y.forms[Y.stage], to: Y.forms[Y.stage + 1] }; F.drag = null; Music.fx('shiny'); return; }
    // golpe do Pokémon (automático)
    F.fire -= dt;
    if (F.fire <= 0) shoot();
    for (const s of F.shots) {
      s.age += dt;
      if (s.seek) { const tg = nearest(s); if (tg) { const cur = Math.atan2(s.vy, s.vx), want = Math.atan2(tg.y - s.y, tg.x - s.x); let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; const na = cur + clamp(d, -s.seek * dt, s.seek * dt), sp = Math.hypot(s.vx, s.vy); s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp; } }
      s.x += s.vx * dt; s.y += s.vy * dt; s.rot = (s.rot || 0) + dt * (s.spin || 0);
      if (s.x < -16 || s.x > W + 16) s.dead = true;
    }
    // bolas
    for (const b of F.balls) {
      if (b.home > 0) { b.home -= dt; const sp = Math.hypot(b.vx, b.vy), cur = Math.atan2(b.vy, b.vx), want = Math.atan2(Y.y - b.y, Y.x - b.x);
        let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        const na = cur + clamp(d, -2.4 * dt, 2.4 * dt), ns = Math.min(sp + 60 * dt, speed(150)); b.vx = Math.cos(na) * ns; b.vy = Math.sin(na) * ns; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.rot += dt * (b.vx >= 0 ? 9 : -9);
      if (b.bounce && (b.x < b.r || b.x > W - b.r)) { b.vx = -b.vx; b.x = clamp(b.x, b.r, W - b.r); b.bounce--; }
      if (b.y > H + 14 || b.y < -40 || b.x < -20 || b.x > W + 20) b.dead = true;
    }
    for (const s of F.shots) {
      if (s.dead) continue;
      if (s.y < -14) { s.dead = true; continue; }
      for (const b of F.balls) if (!b.dead && !(s.hits && s.hits.has(b)) && Math.abs(s.x - b.x) < b.r + s.r && Math.abs(s.y - b.y) < b.r + s.r + 2) {
        if (b.armor) { s.dead = true; burst(s.x, s.y, '#fff', 2, 30); break; }
        b.hp -= s.dmg; if (s.pierce) { (s.hits ||= new Set()).add(b); s.pierce--; } else s.dead = true;
        if (b.hp <= 0) kill(b, true); else { b.hit = .1; if (Math.random() < .5) burst(b.x, b.y, mv().c[1], 2, 40); }
        if (s.dead) break; }
      if (!s.dead && T.stun <= 0 && Math.abs(s.x - T.x) < 15 && s.y < T.y + 20 && s.y > T.y - 22) {
        s.dead = true; if (T.calm > 0) continue; T.dizzy += s.dmg / 36; if (Math.random() < .5) burst(s.x, s.y, mv().c[0], 3, 40);
        if (T.dizzy >= 1) { T.dizzy = 0; T.stun = 2.2; T.calm = 6; F.bonus += 50; say(T.x, T.y + 26, 'TONTO! +50'); T.say = { txt: '@#!', t: 1 }; Music.fx('pop'); F.balls.forEach(b => { if (b.y < T.y + 60) kill(b); }); }
      }
    }
    F.shots = F.shots.filter(s => !s.dead);
    for (const b of F.balls) if (b.hit) b.hit = Math.max(0, b.hit - dt);
    // itens que caem do céu
    F.nextItem -= dt;
    F.nextMax -= dt;
    if (F.nextMax <= 0) { F.nextMax = rnd(50, 70); if (!F.max) { F.items.push({ k: 'max', x: rnd(30, W - 30), y: -12, vy: 40, w: 0 }); say(W / 2, 40, 'COGUMELO MAX!', '#ff6fa0'); } }
    F.nextUp -= dt;
    if (F.nextUp <= 0) { F.nextUp = rnd(11, 15) + F.lv * 2; if (F.lv < MAXLV) F.items.push({ k: 'up', x: rnd(24, W - 24), y: -10, vy: 48, w: 0 }); }
    if (F.nextItem <= 0) { F.nextItem = rnd(14, 20); const oran = F.lives < 3 ? Math.random() < .65 : Math.random() < .3; F.items.push({ k: oran ? 'oran' : 'smoke', x: rnd(20, W - 20), y: -10, vy: 52, w: 0 }); }
    for (const it of F.items) {
      it.y += it.vy * dt; it.w += dt; if (it.y > H + 12) it.dead = true;
      if (Math.hypot(it.x - Y.x, it.y - Y.y) < 16) { it.dead = true; Music.fx('item');
        if (it.k === 'oran') { if (F.lives < 3) { F.lives++; say(Y.x, Y.y - 24, '+1 VIDA', '#4fdc7f'); } else { F.bonus += 100; say(Y.x, Y.y - 24, '+100', '#4fdc7f'); } }
        else if (it.k === 'max') goMax();
        else if (it.k === 'up') { if (F.lv < MAXLV) { F.lv++; say(Y.x, Y.y - 24, 'PODER NV ' + F.lv, '#ffd34d'); } else { F.bonus += 100; say(Y.x, Y.y - 24, '+100', '#ffd34d'); } }
        else { F.shield = 5; say(Y.x, Y.y - 24, 'FUMACA!', '#c0c8e0'); } }
    }
    F.items = F.items.filter(i => !i.dead);
    // bola acertou o Pokémon
    for (const b of F.balls) {
      if (b.dead) continue;
      const d = Math.hypot(b.x - Y.x, b.y - (Y.y + 2));
      if (F.max && d < 34) { kill(b, true); continue; }
      if (F.shield > 0 && d < 22) { kill(b, true); continue; }
      if (F.inv <= 0 && d < b.r + 5) { b.dead = true; caught(b); break; }
    }
    F.balls = F.balls.filter(b => !b.dead);
  }
  function move(dt){
    const Y = F.you; let dx = 0, dy = 0;
    const K = F.keys; if (K.has('l')) dx--; if (K.has('r')) dx++; if (K.has('u')) dy--; if (K.has('d')) dy++;
    if (dx || dy) { const v = K.has('slow') ? 75 : 150, n = Math.hypot(dx, dy); Y.x += dx / n * v * dt; Y.y += dy / n * v * dt; F.tx = F.ty = null; }
    else if (F.tx != null) {
      const ex = F.tx - Y.x, ey = F.ty - Y.y, d = Math.hypot(ex, ey), vmax = (F.ptr === 'mouse' ? 300 : 520) * dt;
      if (d > .5) { const k = Math.min(1, vmax / d); Y.x += ex * k; Y.y += ey * k; }
    }
    Y.x = clamp(Y.x, 12, W - 12); Y.y = clamp(Y.y, H * .42, H - 20);
  }
  // ----- golpes: dano por segundo parecido entre os estilos; nível (PP Up) e estágio aumentam
  function dps(){ return 8.3 * (1 + .25 * (F.lv - 1)) * [1, 1.15, 1.3][F.you.stage]; }
  function nearest(s){ let best = null, bd = 1e9; for (const b of F.balls) { if (b.dead || b.armor || b.y > s.y) continue; const d = Math.hypot(b.x - s.x, b.y - s.y); if (d < bd) { bd = d; best = b; } } return best; }
  function shot(o){ F.shots.push({ age: 0, r: 2, ...o }); }
  function shoot(){
    const Y = F.you, M = mv(), L = F.max ? MAXLV : F.lv, D = dps() * (F.max ? 3.5 : 1), x = Y.x, y = Y.y - (F.max ? 34 : 18), up = -Math.PI / 2;
    const fan = (n, step, sp, o) => { for (let i = 0; i < n; i++) { const a = up + (i - (n - 1) / 2) * step; shot({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, ...o }); } };
    switch (M.st) {
      case 'beam': case 'bolt': case 'wave': {          // raio contínuo: pedacinhos rápidos que formam o feixe
        const iv = .05, side = L >= 3 ? (L >= 5 ? 2 : 1) : 0, w = 3 + L + (F.max ? 6 : 0);
        F.fire = iv;
        shot({ x, y: y - 10, vx: 0, vy: -540, dmg: D * iv * (side ? .6 : 1), r: w / 2 + 2, w, ph: Math.random() * 6 });
        for (let k = 1; k <= side; k++) for (const sg of [-1, 1]) { const a = up + sg * k * .22; shot({ x: x + sg * 6, y, vx: Math.cos(a) * 500, vy: Math.sin(a) * 500, dmg: D * iv * .4 / side, r: 2, w: 2, ph: Math.random() * 6 }); }
        break; }
      case 'orb': {                                    // bolas de energia grandes que atravessam
        const iv = .42, n = L >= 4 ? 3 : L >= 2 ? 2 : 1; F.fire = iv;
        fan(n, .2, 210, { dmg: D * iv / n * 1.1, r: 4 + Math.min(L, 4) + (F.max ? 5 : 0), orb: true, pierce: L >= 5 ? 2 : L >= 3 ? 1 : 0 }); break; }
      case 'leaf': case 'needle': case 'rock': case 'blade': {   // disparos que se espalham
        const iv = M.st === 'needle' ? .16 : .3, n = [3, 3, 5, 5, 7][L - 1], step = M.st === 'blade' ? .16 : .13; F.fire = iv;
        fan(n, step, M.st === 'rock' ? 260 : 320, { dmg: D * iv / (n * .55), r: M.st === 'rock' ? 4 : 3, spin: M.st === 'leaf' || M.st === 'blade' ? 14 : 0 }); break; }
      default: {                                       // estrelas e esferas que perseguem as bolas
        const iv = .3, n = Math.ceil(L / 2) + (L >= 5 ? 1 : 0); F.fire = iv;
        fan(n, .5, 260, { dmg: D * iv / n, r: M.st === 'aura' ? 4 : 3, seek: 5, spin: 10 }); }
    }
  }
  function goMax(){
    const Y = F.you, f = Y.forms[Y.stage], m = f.max;
    F.max = { t: MAX_DUR, dur: MAX_DUR, wave: .3, ring: 0, kind: m ? m.kind : 'dmax', name: m ? m.name : 'Dinamax ' + Y.name, img: m ? m.img : Y.img, flip: m ? m.flip : Y.flip };
    F.flash = 1; F.shake = .6; F.cap = null;
    F.balls.forEach(b => kill(b)); F.tr.stun = Math.max(F.tr.stun, 1.6); F.tr.say = { txt: 'O QUE E ISSO?!', t: 1.6 };
    const label = { mega: 'MEGA EVOLUCAO!', gmax: 'GIGANTAMAX!', dmax: 'DINAMAX!' }[F.max.kind];
    say(W / 2, H / 2 - 70, label, '#ff6fa0'); say(W / 2, H / 2 - 54, pixTxt(F.max.name), '#fff');
    burst(Y.x, Y.y - 10, '#ff6fa0', 30, 150); Music.fx('shiny'); setTimeout(() => Music.fx('item'), 300);
    $('#fgmsg').textContent = `${label.replace('EVOLUCAO', 'EVOLUÇÃO')} ${F.max.name} fica invencível por ${MAX_DUR} segundos!`;
  }
  function evolving(dt){
    const E = F.evo; E.t += dt;
    if (E.t >= 2.2) {
      const Y = F.you, old = Y.name; useForm(Y.stage + 1);
      F.state = 'play'; F.evo = null; F.inv = 1.6; F.flash = 1; F.bonus += 100; if (F.lv < MAXLV) F.lv++;
      say(W / 2, H / 2 - 60, pixTxt(Y.name) + '!', '#9ff0cc'); say(W / 2, H / 2 - 44, pixTxt(moveName()), '#ffd34d');
      burst(Y.x, Y.y - 6, '#fff', 24, 120); Music.fx('catch');
      F.balls.forEach(b => { if (!b.armor && Math.hypot(b.x - Y.x, b.y - Y.y) < 120) kill(b); });
      $('#fgmsg').textContent = `${old} evoluiu para ${Y.name}! Novo golpe: ${moveName()}.`; hudDom(); F.last = performance.now();
    }
  }
  function drawShot(s){
    const M = mv(), [c1, c2] = M.c, X = Math.round(s.x), Yy = Math.round(s.y), t = performance.now() / 1000;
    if (s.w) {                                          // pedaço de raio
      c.save(); c.translate(X, Yy); if (s.vx) c.rotate(Math.atan2(s.vy, s.vx) + Math.PI / 2);
      const L = 28, w = s.w + (M.st === 'beam' ? Math.round(Math.sin(s.y / 7 + s.ph) * 1.2) : 0);
      for (let k = 0; k < L; k += 4) {
        let ox = 0;
        if (M.st === 'bolt') ox = (Math.floor((s.y + k) / 5 + s.ph) % 2 ? 3 : -3);
        if (M.st === 'wave') ox = Math.round(Math.sin((s.y + k) / 9 + t * 12) * 4);
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(ox - (w >> 1) - 2, k, w + 4, 4);
        c.fillStyle = c1; c.fillRect(ox - (w >> 1) - 1, k, w + 2, 4);
        c.fillStyle = c2; c.fillRect(ox - (w >> 2), k, Math.max(1, w >> 1), 4);
      }
      c.restore();
      if (Math.random() < .1) F.fx.push({ x: s.x + rnd(-4, 4), y: s.y + 6, vx: rnd(-20, 20), vy: rnd(10, 40), life: .25, max: .25, col: Math.random() < .5 ? c1 : c2, s: 2 });
      return;
    }
    if (s.orb) {                                         // bola de energia girando
      const r = s.r; c.fillStyle = c2; c.globalAlpha = .45; c.beginPath(); c.arc(X, Yy, r + 2 + Math.sin(t * 20) * 1, 0, 7); c.fill(); c.globalAlpha = 1;
      c.fillStyle = '#1a1a1a'; c.beginPath(); c.arc(X, Yy, r + .5, 0, 7); c.fill();
      c.fillStyle = c1; c.beginPath(); c.arc(X, Yy, r - .5, 0, 7); c.fill();
      for (let i = 0; i < 3; i++) { const a = t * 9 + i * 2.1; c.fillStyle = c2; c.fillRect(Math.round(X + Math.cos(a) * (r - 1.5)) - 1, Math.round(Yy + Math.sin(a) * (r - 1.5)) - 1, 2, 2); }
      return;
    }
    c.save(); c.translate(X, Yy); c.rotate(s.rot || Math.atan2(s.vy, s.vx) + Math.PI / 2); c.scale(1.6, 1.6);
    switch (M.st) {
      case 'leaf': c.fillStyle = '#1a1a1a'; c.fillRect(-3, -4, 6, 8); c.fillStyle = c1; c.fillRect(-2, -3, 4, 6); c.fillStyle = c2; c.fillRect(-1, -3, 1, 6); break;
      case 'needle': c.fillStyle = c1; c.fillRect(-1, -5, 2, 9); c.fillStyle = c2; c.fillRect(-1, -5, 2, 2); break;
      case 'rock': c.fillStyle = '#1a1a1a'; c.fillRect(-4, -4, 8, 8); c.fillStyle = c1; c.fillRect(-3, -3, 6, 6); c.fillStyle = c2; c.fillRect(-3, -3, 3, 2); break;
      case 'blade': c.fillStyle = '#1a1a1a'; c.fillRect(-6, -2, 12, 4); c.fillStyle = c2; c.fillRect(-5, -1, 10, 2); c.fillRect(-4, -3, 2, 2); c.fillRect(2, -3, 2, 2); c.globalAlpha = .5; c.fillStyle = '#9ab8e0'; c.fillRect(-4, 1, 8, 1); break;
      case 'aura': c.fillStyle = c2; c.globalAlpha = .5; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); c.globalAlpha = 1; c.fillStyle = c1; c.beginPath(); c.arc(0, 0, 3.5, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(-1, -1, 2, 2); break;
      default: { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(-3, -3, 7, 7); const P = ['..x..', '.xxx.', 'xxxxx', '.xxx.', 'x...x']; P.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'x') { c.fillStyle = j === 1 && i === 2 ? c2 : c1; c.fillRect(i - 2, j - 2, 1, 1); } })); }
    }
    c.restore();
  }
  function caught(b){
    F.cap = { kind: b.kind, x: F.you.x, y: F.you.y + 6, t: 0, phase: 'suck', shakes: F.lives <= 1 ? 3 : 1 + Math.floor(Math.random() * 3), n: 0 };
    F.state = 'caught'; F.flash = 1; F.drag = null; Music.fx('pop'); F.tr.say = { txt: 'PEGUEI!', t: 1.4 };
  }
  function capture(dt){
    const C = F.cap; C.t += dt;
    if (C.phase === 'suck' && C.t > .45) { C.phase = 'shake'; C.t = 0; Music.fx('wobble'); }
    else if (C.phase === 'shake' && C.t > .55) {
      C.n++; C.t = 0;
      if (C.n < C.shakes) Music.fx('wobble');
      else if (F.lives <= 1) { F.lives = 0; C.phase = 'done'; Music.fx('catch'); for (let i = 0; i < 3; i++) setTimeout(() => burst(C.x, C.y - 6, '#ffd34d', 6, 40), i * 140); finish(); }
      else {
        F.lives--; if (F.lv > 1) { F.lv--; say(C.x, C.y - 40, 'PODER NV ' + F.lv, '#ff9a8a'); } F.cap = null; F.state = 'play'; F.inv = 2.2; F.shake = .3; Music.fx('escape');
        burst(C.x, C.y, BALLS[C.kind].top, 16, 110); say(C.x, C.y - 26, 'ESCAPOU!', '#fff');
        F.balls.forEach(b => { if (Math.hypot(b.x - C.x, b.y - C.y) < 90) kill(b); });
        F.last = performance.now();
      }
    }
  }

  // ----- desenho
  function txt(s, x, y, o = {}){
    c.font = `900 ${Math.round(Math.max(7, o.size || 8) * 1.3)}px Nunito, system-ui, sans-serif`; c.textAlign = o.align || 'left'; c.textBaseline = 'top';
    c.fillStyle = '#1a1a1a'; c.fillText(s, x + 1, y + 1); c.fillStyle = o.col || '#fff'; c.fillText(s, x, y);
  }
  function heart(x, y, on){
    const P = ['.xx.xx.', 'xooxoox', 'xoooool', 'xooooox', '.xooox.', '..xox..', '...x...'];
    P.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; c.fillStyle = ch === 'x' ? '#1a1a1a' : on ? (ch === 'l' ? '#ffb3a8' : '#ef4a3f') : '#55505a'; c.fillRect(x + i, y + j, 1, 1); }));
  }
  function draw(){
    const k = F.k || 1; c.setTransform(k, 0, 0, k, 0, 0); c.imageSmoothingEnabled = false;
    const sx = F.shake > 0 ? Math.round(rnd(-2, 2)) : 0, sy = F.shake > 0 ? Math.round(rnd(-2, 2)) : 0;
    c.save(); c.translate(sx, sy);
    if (!ground) ground = makeGround();
    const off = Math.floor(F.scroll); c.drawImage(ground, 0, off - ground.height); c.drawImage(ground, 0, off);
    const T = F.tr, Y = F.you;
    // itens
    for (const it of F.items) { const bob = Math.sin(it.w * 5) * 2, im = IMG[it.k];
      if (it.k === 'max') { c.globalAlpha = .4 + .25 * Math.sin(it.w * 10); c.fillStyle = '#ff3a5a'; c.beginPath(); c.arc(it.x, it.y + bob, 15, 0, 7); c.fill(); c.globalAlpha = 1; }
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(it.x - 6, it.y + 9, 12, 2);
      if (im) c.drawImage(im, Math.round(it.x - 12), Math.round(it.y - 12 + bob), 24, 24);
      else { c.fillStyle = it.k === 'oran' ? '#3f7fe0' : it.k === 'up' ? '#ffd34d' : it.k === 'max' ? '#ff3a5a' : '#9aa0b8'; c.beginPath(); c.arc(it.x, it.y + bob, 7, 0, 7); c.fill(); }
      if (Math.floor(it.w * 6) % 2) { c.fillStyle = '#fff'; c.fillRect(Math.round(it.x + 7), Math.round(it.y - 9 + bob), 2, 2); } }
    // treinador
    if (T) {
      c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(T.x, T.y + 24, 14, 4, 0, 0, 7); c.fill();
      if (T.img) { c.save(); c.translate(Math.round(T.x), Math.round(T.y)); if (T.stun > 0) c.rotate(Math.sin(F.t * 18) * .12); if (T.arm > 0) c.translate(0, -2); pixDraw(c, T.img, 0, 0, 56); c.restore(); }
      if (T.stun > 0) for (let i = 0; i < 3; i++) { const a = F.t * 5 + i * 2.1; c.fillStyle = '#ffd34d'; c.fillRect(Math.round(T.x + Math.cos(a) * 14) - 1, Math.round(T.y - 26 + Math.sin(a) * 4) - 1, 3, 3); }
      if (F.state === 'play' || F.state === 'pause' || F.state === 'caught') { c.fillStyle = '#1a1a1a'; c.fillRect(T.x - 16, T.y + 28, 32, 4); c.fillStyle = T.stun > 0 ? '#ffd34d' : T.calm > 0 ? '#6a6a7a' : '#c060d0'; c.fillRect(T.x - 15, T.y + 29, Math.round(30 * (T.stun > 0 ? T.stun / 2.2 : T.dizzy)), 2); }
      if (T.say) { c.font = '800 9px Nunito, system-ui, sans-serif'; const w = c.measureText(T.say.txt).width + 8, bx = clamp(T.x + 18, 2, W - w - 2), by = T.y - 35;
        c.fillStyle = '#1a1a1a'; c.fillRect(bx - 1, by - 1, w + 2, 15); c.fillStyle = "#fff"; c.fillRect(bx, by, w, 13); c.fillStyle = '#1a1a1a'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(T.say.txt, bx + 4, by + 3); }
    }
    // tiros
    for (const s of F.shots) drawShot(s);
    // Pokémon
    if (Y && F.state === 'evolve') {                    // evolução: silhueta branca piscando entre as duas formas
      const E = F.evo, p = E.t / 2.2, hz = 3 + p * 14, which = p > .92 || Math.floor(E.t * hz) % 2 ? E.to : E.from, s = 56 + Math.sin(E.t * hz * Math.PI) * 4;
      c.fillStyle = `rgba(255,255,255,${.15 + p * .25})`; c.beginPath(); c.arc(Y.x, Y.y - 6, 30 + p * 10, 0, 7); c.fill();
      c.save(); c.translate(Math.round(Y.x), Math.round(Y.y - 6)); if (which.flip) c.scale(-1, 1); c.drawImage(which.sil, -s / 2, -s / 2, s, s); c.restore();
      for (let i = 0; i < 6; i++) { const a = E.t * 4 + i * 1.05, d = 34 - p * 20; c.fillStyle = '#fff'; c.fillRect(Math.round(Y.x + Math.cos(a) * d), Math.round(Y.y - 6 + Math.sin(a) * d), 2, 2); }
    }
    if (Y && F.max && F.state !== 'evolve') {
      const X = F.max, nowT = performance.now() / 1000, big = X.kind === 'mega' ? 74 : 96, p = X.t / X.dur, end = X.t < 2 && Math.floor(X.t * 8) % 2;
      const col = X.kind === 'mega' ? `hsl(${(nowT * 240) % 360},90%,65%)` : '#ff3a5a';
      c.globalAlpha = .35; c.fillStyle = col; c.beginPath(); c.arc(Y.x, Y.y - 10, 34 + Math.sin(nowT * 12) * 3, 0, 7); c.fill(); c.globalAlpha = 1;
      if (X.ring != null) { c.strokeStyle = col; c.lineWidth = 3; c.globalAlpha = Math.max(0, 1 - X.ring / 260); c.beginPath(); c.arc(Y.x, Y.y - 10, X.ring, 0, 7); c.stroke(); c.globalAlpha = 1; }
      if (X.kind !== 'mega') for (let i = 0; i < 5; i++) { const a = nowT * 2 + i * 1.26; c.fillStyle = i % 2 ? '#ff3a5a' : '#ff9aa8'; c.fillRect(Math.round(Y.x + Math.cos(a) * 22) - 4, Math.round(Y.y - 52 + Math.sin(a) * 4) - 2, 8, 4); }
      else for (let i = 0; i < 8; i++) { const a = nowT * 5 + i * .785; c.fillStyle = `hsl(${(i * 45 + nowT * 200) % 360},90%,70%)`; c.fillRect(Math.round(Y.x + Math.cos(a) * 30) - 1, Math.round(Y.y - 10 + Math.sin(a) * 30) - 1, 3, 3); }
      if (!end) { c.save(); c.translate(Math.round(Y.x), Math.round(Y.y - 14)); if (X.flip) c.scale(-1, 1); if (X.kind === 'dmax') { c.shadowColor = '#ff3a5a'; c.shadowBlur = 10; } pixDraw(c, X.img, 0, 0, big); c.restore(); }
      c.fillStyle = '#1a1a1a'; c.fillRect(0, 17, W, 3); c.fillStyle = col; c.fillRect(0, 18, Math.round(W * p), 1);
    }
    if (Y && !F.max && F.state !== 'caught' && F.state !== 'evolve' && !(F.state === 'over' && F.cap)) {
      const blink = F.inv > 0 && Math.floor(F.inv * 12) % 2;
      c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(Y.x, Y.y + 16, 13, 4, 0, 0, 7); c.fill();
      if (!blink && Y.img) { c.save(); c.translate(Math.round(Y.x), Math.round(Y.y - 6 + Math.sin(performance.now() / 140) * 1)); if (Y.flip) c.scale(-1, 1); pixDraw(c, Y.img, 0, 0, 56); c.restore(); }
      if (F.shield > 0) { const a = .35 + .2 * Math.sin(performance.now() / 90); c.fillStyle = `rgba(210,215,235,${F.shield < 1.2 && Math.floor(F.shield * 8) % 2 ? .1 : a})`; c.beginPath(); c.arc(Y.x, Y.y, 22, 0, 7); c.fill(); }
      if (F.state === 'play' || F.state === 'ready') { c.fillStyle = '#1a1a1a'; c.fillRect(Math.round(Y.x) - 2, Math.round(Y.y) + 1, 5, 5); c.fillStyle = '#fff'; c.fillRect(Math.round(Y.x) - 1, Math.round(Y.y) + 2, 3, 3); }
    }
    // bolas
    for (const b of F.balls) { const sp = ballSprite(b.kind); c.save(); c.translate(Math.round(b.x), Math.round(b.y)); c.rotate(Math.round(b.rot / (Math.PI / 4)) * Math.PI / 4); c.drawImage(sp, -b.r, -b.r); c.restore();
      if (b.armor) { c.strokeStyle = 'rgba(255,90,74,.8)'; c.lineWidth = 1; c.beginPath(); c.arc(Math.round(b.x) + .5, Math.round(b.y) + .5, b.r + 1.5, 0, 7); c.stroke(); }
      if (b.hit) { c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill(); } }
    // captura em andamento
    if (F.cap) { const C = F.cap, sp = ballSprite(C.kind); let a = 0, dy = 0;
      if (C.phase === 'suck') { const p = Math.min(1, C.t / .45); c.fillStyle = `rgba(255,255,255,${.8 * (1 - p)})`; c.beginPath(); c.arc(C.x, C.y - 10, 26 * (1 - p) + 4, 0, 7); c.fill(); dy = -Math.sin(p * Math.PI) * 10; }
      if (C.phase === 'shake') a = Math.sin(C.t / .55 * Math.PI * 2) * .5 * (C.t < .4 ? 1 : 0);
      c.save(); c.translate(Math.round(C.x), Math.round(C.y + dy)); c.rotate(a); c.scale(2, 2); c.drawImage(sp, -BALLS[C.kind].r, -BALLS[C.kind].r); c.restore();
      if (C.phase === 'done') for (let i = 0; i < 3; i++) { c.fillStyle = '#ffd34d'; c.fillRect(Math.round(C.x - 14 + i * 12), Math.round(C.y - 22 - (i % 2) * 4), 3, 3); }
    }
    for (const p of F.fx) { c.globalAlpha = Math.max(0, p.life / p.max); c.fillStyle = p.col; c.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); }
    c.globalAlpha = 1;
    for (const s of F.txt) { c.globalAlpha = Math.min(1, s.life * 2); txt(s.txt, Math.round(s.x), Math.round(s.y), { align: 'center', col: s.col }); }
    c.globalAlpha = 1;
    if (F.rain && F.rain.warn > 0 && Math.floor(F.rain.warn * 8) % 2) { c.fillStyle = 'rgba(255,90,74,.18)'; c.fillRect(0, 0, W, H); }
    c.restore();
    // HUD
    if (F.state !== 'idle') {
      c.fillStyle = 'rgba(10,16,40,.55)'; c.fillRect(0, 0, W, 14);
      txt(String(pts()).padStart(6, '0'), 4, 3, { col: '#ffd34d' });
      txt(mmss(F.t), W / 2, 3, { align: 'center' });
      for (let i = 0; i < 3; i++) heart(W - 30 + i * 9, 3, i < F.lives);
      // golpe, nível e barra até a próxima evolução
      c.fillStyle = 'rgba(10,16,40,.55)'; c.fillRect(0, H - 13, W, 13);
      txt(pixTxt(moveName()), 4, H - 10, { size: 6, col: mv().c[1] === '#ffffff' ? mv().c[0] : mv().c[1] });
      for (let i = 0; i < MAXLV; i++) { c.fillStyle = '#1a1a1a'; c.fillRect(W - 46 + i * 9, H - 10, 7, 7); c.fillStyle = i < F.lv ? '#ffd34d' : '#3a3f55'; c.fillRect(W - 45 + i * 9, H - 9, 5, 5); }
      const st = Y.stage, nx = Y.forms[st + 1];
      if (nx) { const a = st ? EVO_AT[st - 1] : 0, p = clamp((F.t - a) / (EVO_AT[st] - a), 0, 1); c.fillStyle = '#1a1a1a'; c.fillRect(0, 14, W, 3); c.fillStyle = '#9ff0cc'; c.fillRect(0, 15, Math.round(W * p), 1); }
    }
    if (F.flash > 0) { c.fillStyle = `rgba(255,255,255,${F.flash * .7})`; c.fillRect(0, 0, W, H); }
    // telas por cima
    const dim = a => { c.fillStyle = `rgba(8,12,30,${a})`; c.fillRect(0, 0, W, H); };
    const blinkOn = Math.floor(performance.now() / 450) % 2 === 0;
    if (F.state === 'idle') {
      dim(.55);
      txt('SAFARI', W / 2, 60, { align: 'center', size: 16, col: '#ffd34d' }); txt('FUJAO', W / 2, 82, { align: 'center', size: 16, col: '#ffd34d' });
      if (Y) { txt('VOCE E O', W / 2, 120, { align: 'center' }); txt(pixTxt(Y.name), W / 2, 134, { align: 'center', col: '#9ff0cc' });
        if (Y.forms.length > 1) txt('EVOLUI: ' + Y.forms.slice(1).map(f => pixTxt(f.name)).join(' > '), W / 2, 150, { align: 'center', size: 5 });
        txt('GOLPE: ' + pixTxt(moveName()), W / 2, 162, { align: 'center', size: 6, col: '#ffd34d' }); }
      txt('DESVIE DAS BOLAS', W / 2, 186, { align: 'center', size: 7 }); txt('PEGUE PP UP PARA MAIS PODER', W / 2, 198, { align: 'center', size: 6 });
      if (F.best) txt('RECORDE ' + fmtN(F.best).replace(/\./g, ' '), W / 2, 224, { align: 'center', size: 7, col: '#ffd34d' });
      if (blinkOn) txt(F.you ? 'TOQUE PARA FUGIR' : 'CARREGANDO...', W / 2, 262, { align: 'center' });
    } else if (F.state === 'ready') {
      txt(F.ready > .6 ? 'PRONTO?' : 'FUJA!', W / 2, H / 2 - 30, { align: 'center', size: 14, col: '#ffd34d' });
    } else if (F.state === 'pause') {
      dim(.6); txt('PAUSA', W / 2, H / 2 - 30, { align: 'center', size: 14, col: '#ffd34d' }); if (blinkOn) txt('TOQUE PARA CONTINUAR', W / 2, H / 2 + 4, { align: 'center', size: 7 });
    } else if (F.state === 'over') {
      const e = (performance.now() - F.overAt) / 1000;
      if (e > .9) { dim(.6);
        txt('GOTCHA!', W / 2, 70, { align: 'center', size: 16, col: '#ff5a4a' });
        txt(pixTxt(Y.name), W / 2, 100, { align: 'center', col: '#9ff0cc' }); txt('FOI CAPTURADO', W / 2, 114, { align: 'center' });
        const R = F.result || { score: pts(), secs: F.t };
        txt('TEMPO  ' + mmss(R.secs), W / 2, 150, { align: 'center' });
        txt('PONTOS ' + R.score, W / 2, 166, { align: 'center', col: '#ffd34d' });
        if (F.newBest && blinkOn) txt('NOVO RECORDE!', W / 2, 184, { align: 'center', col: '#4fdc7f' }); else if (!F.newBest) txt('RECORDE ' + F.best, W / 2, 184, { align: 'center', size: 7 });
        if (R.gained) txt('+' + R.gained + ' POKEMOEDAS', W / 2, 204, { align: 'center', col: '#ffd34d' });
        if (e > 1.6 && blinkOn) txt('TOQUE PARA JOGAR', W / 2, 250, { align: 'center' });
      }
    }
  }
  function frame(now){
    if (!F.active) return;
    const dt = Math.min(.05, (now - (F.last || now)) / 1000); F.last = now;
    F.raf = requestAnimationFrame(frame);   // agenda antes: um erro num quadro não congela o jogo
    try { if (F.state !== 'pause') step(dt); draw(); } catch (e) { if (!F.err) { F.err = 1; console.error('fuga', e); } }
  }

  // ----- controles: arrastar (toque), mouse, teclado
  function local(e){ const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }
  function tap(){
    if (F.state === 'idle') { if (F.you && F.tr) begin(); return true; }
    if (F.state === 'over') { if (performance.now() - F.overAt > 1600 && !F.sending) { pickTrainer().then(begin); } return true; }
    if (F.state === 'pause') { pause(false); return true; }
    return false;
  }
  stage.addEventListener('pointerdown', e => {
    F.ptr = e.pointerType === 'mouse' ? 'mouse' : 'touch';
    if (tap()) { e.preventDefault(); if (F.state !== 'ready') return; }
    if (F.state !== 'play' && F.state !== 'ready') return;
    e.preventDefault(); try { stage.setPointerCapture(e.pointerId); } catch (er) {}
    const [x, y] = local(e);
    F.drag = { id: e.pointerId, x, y, yx: F.you.x, yy: F.you.y };
    if (F.ptr === 'mouse') { F.tx = x; F.ty = y; }
  });
  stage.addEventListener('pointermove', e => {
    if (F.state !== 'play' && F.state !== 'ready') return;
    const [x, y] = local(e);
    if (e.pointerType === 'mouse') { F.ptr = 'mouse'; F.tx = x; F.ty = y; return; }   // mouse: o Pokémon segue a seta
    const D = F.drag; if (!D || D.id !== e.pointerId) return;
    e.preventDefault();
    F.tx = D.yx + (x - D.x) * 1.35; F.ty = D.yy + (y - D.y) * 1.35;                     // toque: arrasta de qualquer lugar da tela
  });
  const up = e => { if (F.drag && F.drag.id === e.pointerId) F.drag = null; if (e.pointerType !== 'mouse') F.tx = F.ty = null; };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('mouseleave', () => { if (F.ptr === 'mouse') F.tx = F.ty = null; });
  stage.addEventListener('contextmenu', e => e.preventDefault());
  const KEYS = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd', Shift: 'slow' };
  document.addEventListener('keydown', e => {
    if (!F.active || $('#fugaview').hidden || e.target.closest('input,select,textarea') || !$('#drawer').hidden) return;
    const k = KEYS[e.key];
    if (k) { e.preventDefault(); F.keys.add(k); return; }
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'z' || e.key === 'Z') { if (e.target.closest('button')) return; e.preventDefault(); tap(); return; }
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); pause(F.state === 'play'); }
  });
  document.addEventListener('keyup', e => { const k = KEYS[e.key]; if (k) F.keys.delete(k); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  addEventListener('blur', () => { F.keys.clear(); });
  $('#fgpause').addEventListener('click', e => { e.currentTarget.blur(); if (F.state === 'play') pause(true); else if (F.state === 'pause') pause(false); });
  $('#fgswap').addEventListener('click', async e => { e.currentTarget.blur(); if (F.state === 'play' || F.state === 'ready' || F.state === 'caught') return; await pickYou(0); F.state = 'idle'; Music.blip(880, .06); });

  function hudDom(){
    $('#fgwho').innerHTML = F.you ? `${S.front[F.you.id] ? `<img src="${S.front[F.you.id]}" alt="">` : ''}<span>VOCE: <b>${esc(pixTxt(F.you.name))}</b> · ${esc(pixTxt(moveName()))}${F.tr ? `<br>CACADOR: ${esc(pixTxt(F.tr.name))}` : ''}</span>` : 'CARREGANDO...';
    $('#fgbest').textContent = `RECORDE ${fmtN(F.best)}`;
  }
  async function enter(){
    F.active = true; F.best = Math.max(F.best, Rank.best('fuga'));
    if (typeof PL !== 'undefined' && !PL.ok) PL.load().then(o => { if (o) ground = null; });
    fit(); requestAnimationFrame(fit);
    if (!F.you) await pickYou(+store.get(lkey('mon')) || 0);
    if (!F.tr) await pickTrainer();
    hudDom();
    if (F.state === 'play' || F.state === 'ready') pause(true);
    if (!$('#fgmsg').textContent) $('#fgmsg').textContent = 'Toque na tela (ou aperte Enter) para começar a fuga.';
    cancelAnimationFrame(F.raf); F.last = performance.now(); F.raf = requestAnimationFrame(frame);
  }
  function leave(){
    if (!F.active) return;
    pause(true); F.active = false; cancelAnimationFrame(F.raf); F.keys.clear(); F.drag = null;
  }
  Rank.onProfile(() => { F.best = 0; F.you = null; if (F.state !== 'idle') { F.state = 'idle'; $('#fgmsg').textContent = ''; } });
  return { enter, leave, get state(){ return F.state; }, _f: F };
})();


