// ---------- v35 (2026-12-19): Fotógrafo do Bosque (#fotos), inspirado no Pokémon Snap. O carrinho anda sozinho pelo
// Bosque; toque na cena para tirar uma foto ali (12 fotos por passeio) ou jogue frutas para os Pokémon chegarem perto e
// fazerem pose. Cada foto ganha nota por tamanho, centro e pose. O Álbum guarda a melhor foto de cada espécie.
// Regras no banco: migração 0031 (quem aparece é sorteado no servidor; moedas: 1 a cada 150 pontos, 60 por passeio, 200 por dia).
const Photo = (() => {
  const W = 256, H = 160, FILM = 12, FRUITS = 10, SPEED = 34, LEN = 1900, FW = 92, FH = 64;
  const LANE = { back: { y: 112, k: .58, par: .7 }, front: { y: 148, k: 1, par: 1 } };
  const PONDS = [[560, 740], [1280, 1460]];
  const F = { active: false, state: 'idle', cam: 0, t: 0, film: FILM, fruits: FRUITS, mode: 'cam', mons: [], fruit: [], shots: [], flash: 0, raf: 0, last: 0, k: 1,
              pool: [], album: new Map(), today: 0, busy: false, aim: null, res: null, trees: null };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  const lkey = () => 'pokehub-fotos:' + (Rank.me && Rank.me.id || 'local');
  function lload(){ let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} d = d && typeof d === 'object' ? d : { album: {} }; if (d.day !== today()) { d.day = today(); d.coins = 0; } d.album = d.album || {}; return d; }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  const cv = () => $('#ftcv');
  const types = sid => (S.byId.get(sid) || [0, '', 0, []])[3];
  const stars = p => p >= 700 ? 3 : p >= 400 ? 2 : 1;

  // ----- sprites recortados (olhando para a esquerda e para a direita)
  const SPR = new Map();
  function sprite(sid){
    if (SPR.has(sid)) return SPR.get(sid);
    const o = { ok: false }; SPR.set(sid, o);
    const im = new Image(); im.onload = () => {
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, im.width, im.height).data; let x0 = im.width, x1 = 0, y0 = im.height, y1 = 0;
      for (let y = 0; y < im.height; y++) for (let i = 0; i < im.width; i++) if (d[(y * im.width + i) * 4 + 3] > 30) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < x0) return;
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      const mk = flip => { const q = document.createElement('canvas'); q.width = w; q.height = h; const g = q.getContext('2d'); if (flip) { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(im, x0, y0, w, h, 0, 0, w, h); return q; };
      Object.assign(o, { ok: true, w, h, left: mk(false), right: mk(true) });
    };
    im.src = S.front[sid] || '';
    return o;
  }

  // ----- quem aparece e onde
  function spawns(pool){
    const fly = pool.filter(s => s !== 151 && types(s).includes('flying')), wat = pool.filter(s => types(s).includes('water') && !types(s).includes('flying')),
          land = pool.filter(s => s !== 151 && !fly.includes(s) && !wat.includes(s));
    const L = [];
    for (let x = 230; x < LEN - 120; x += rnd(95, 140)) {
      const inPond = PONDS.find(p => x > p[0] && x < p[1]);
      let sid, kind, lane = Math.random() < .45 ? 'back' : 'front';
      if (inPond && wat.length) { sid = wat[(Math.random() * wat.length) | 0]; kind = 'swim'; lane = 'front'; }
      else if (fly.length && Math.random() < .3) { sid = fly[(Math.random() * fly.length) | 0]; kind = 'fly'; lane = Math.random() < .5 ? 'back' : 'front'; }
      else if (land.length) { sid = land[(Math.random() * land.length) | 0]; kind = lane === 'front' && Math.random() < .45 ? 'bush' : 'walk'; }
      else continue;
      L.push(mon(sid, kind, lane, x));
    }
    for (const p of PONDS) if (wat.length) L.push(mon(wat[(Math.random() * wat.length) | 0], 'swim', 'front', (p[0] + p[1]) / 2 + rnd(-30, 30)));
    if (pool.includes(151)) L.push(Object.assign(mon(151, 'fly', 'back', 1500), { mew: true }));
    return L;
  }
  function mon(sid, kind, lane, x){ sprite(sid); return { sid, kind, lane, x, x0: x, y: 0, vx: 0, face: Math.random() < .5 ? -1 : 1, t: rnd(0, 6), happy: 0, hop: 0, peek: 0, alt: rnd(26, 58), seen: false }; }

  // ----- passeio
  async function start(){
    if (F.busy) return; F.busy = true; $('#ftstart').disabled = true;
    let pool = null;
    if (online()) { try { pool = one(await Rank.rpc('pokehub_photo_start', ids())).pool; } catch (e) { console.warn('fotos', e.message); } }
    if (!pool) pool = localPool();
    F.busy = false; $('#ftstart').disabled = false;
    Object.assign(F, { pool, cam: 0, t: 0, film: FILM, fruits: FRUITS, mode: 'cam', fruit: [], shots: [], flash: 0, res: null, state: 'run', startedAt: Date.now() });
    F.mons = spawns(pool); $('#ftover').hidden = true; $('#ftres').hidden = true; hud(); say('O carrinho já está andando! <b>Toque</b> num Pokémon para fotografar.'); Music.blip(990, .06);
  }
  function localPool(){
    const pick = (ok, n) => { const L = []; for (let i = 1; i <= 1025; i++) { const r = S.byId.get(i), sp = S.species && S.species[i]; if (!r || (sp && (sp.L || sp.M)) || r[4].reduce((a, b) => a + b, 0) > 520 || !ok(r[3])) continue; L.push([i, -Math.log(1 - Math.random()) / (((sp && sp.cr) || 45) + 15)]); } return L.sort((a, b) => a[1] - b[1]).slice(0, n).map(z => z[0]); };
    const p = [...pick(t => t.includes('flying'), 3), ...pick(t => t.includes('water') && !t.includes('flying'), 2), ...pick(t => !t.includes('water') && !t.includes('flying'), 4)];
    if (Math.random() < .03) p.push(151); return p;
  }
  async function finish(){
    if (F.state !== 'run') return;
    F.state = 'busy'; say('Revelando as fotos...');
    const photos = F.shots.filter(s => s.s).map(s => ({ s: s.s, p: s.p }));
    let r = null;
    if (online()) { try { r = one(await Rank.rpc('pokehub_photo_end', { ...ids(), p_photos: photos })); } catch (e) { console.warn('fotos', e.message); } }
    if (!r) {
      const d = lload(), total = photos.reduce((a, b) => a + b.p, 0), gain = Math.max(0, Math.min(Math.floor(total / 150), 60, 200 - d.coins)), nw = [], up = [];
      for (const ph of photos) { const o = d.album[ph.s]; if (o == null) { d.album[ph.s] = ph.p; nw.push(ph.s); } else if (ph.p > o) { d.album[ph.s] = ph.p; up.push(ph.s); } }
      d.coins += gain; lsave(d); if (gain) Market.credit(gain, null);
      r = { total, gained: gain, new: nw, better: up, local: true, reason: gain || total < 150 ? null : 'limite' };
    } else if (r.gained) Market.credit(r.gained, r.coins);
    await load();
    F.res = r; F.state = 'done'; results(r);
  }

  // ----- foto: nota do melhor Pokémon dentro do quadro
  function screenOf(m){
    const L = LANE[m.lane], sp = SPR.get(m.sid); if (!sp || !sp.ok) return null;
    const k = L.k * Math.min(1, 46 / Math.max(sp.h, sp.w * .8)) * (m.kind === 'fly' ? .8 : 1), w = sp.w * k, h = sp.h * k;
    const sx = m.x - F.cam * L.par, base = m.kind === 'fly' ? L.y - 40 - m.alt * L.k : m.kind === 'swim' ? L.y + 2 : L.y;
    const vis = m.kind === 'bush' ? Math.max(0, Math.min(1, m.peek)) : m.kind === 'swim' ? .6 + .4 * Math.min(1, m.hop) : 1;
    return { sx, sy: base - m.y, w, h, vis, k };
  }
  function shoot(px, py){
    if (F.state !== 'run' || F.film <= 0) return;
    F.film--; F.flash = 1; Music.fx('click');
    const fx0 = px - FW / 2, fy0 = py - FH / 2; let best = null;
    for (const m of F.mons) {
      const s = screenOf(m); if (!s || s.vis <= .05) continue;
      const cx = s.sx, cy = s.sy - s.h * s.vis / 2;
      if (cx < fx0 || cx > fx0 + FW || cy < fy0 || cy > fy0 + FH) continue;
      const size = Math.min(1, (s.h * s.vis) / 50) * 450, d = Math.hypot(cx - px, cy - py), center = Math.max(0, 1 - d / 46) * 300;
      const pose = m.happy > 0 ? 250 : (m.hop > .4 || m.kind === 'fly') ? 140 : 60;
      const same = F.mons.filter(o => o !== m && o.sid === m.sid && (() => { const q = screenOf(o); return q && q.vis > .2 && q.sx > fx0 && q.sx < fx0 + FW && q.sy - q.h / 2 > fy0 && q.sy - q.h / 2 < fy0 + FH; })()).length;
      const p = Math.min(1000, Math.round(size + center + pose + Math.min(2, same) * 100 + (m.mew ? 200 : 0)));
      if (!best || p > best.p) best = { s: m.sid, p, pose: m.happy > 0 ? 'pose' : null, mew: !!m.mew };
    }
    // miniatura da foto (recorte do canvas na hora)
    const c = cv(), t = document.createElement('canvas'); t.width = 138; t.height = 96; const g = t.getContext('2d');
    try { g.drawImage(c, Math.max(0, fx0 * F.k), Math.max(0, fy0 * F.k), FW * F.k, FH * F.k, 0, 0, 138, 96); } catch (e) {}
    const url = t.toDataURL('image/jpeg', .8);
    F.shots.push({ ...(best || { s: null, p: 0 }), url });
    say(best ? `Clique! <b>${esc(Safari.nameOf(best.s))}</b>: ${best.p} pontos${best.pose ? ' (fez pose!)' : ''}${best.mew ? ' <b>Um Mew!?</b>' : ''}` : 'Clique! Só saiu paisagem nessa foto.');
    hud();
    if (F.film <= 0) setTimeout(finish, 900);
  }
  function throwFruit(px, py){
    if (F.state !== 'run' || F.fruits <= 0) return;
    F.fruits--; Music.fx('throw');
    const lane = py < (LANE.back.y + LANE.front.y) / 2 - 8 ? 'back' : 'front', L = LANE[lane];
    F.fruit.push({ x: px + F.cam * L.par, lane, t: 0, life: 7 });
    hud();
  }

  // ----- atualização
  function update(dt){
    F.t += dt;
    if (F.flash > 0) F.flash -= dt * 3;
    if (F.state === 'run') { F.cam += SPEED * dt; if (F.cam >= LEN - W) { F.cam = LEN - W; finish(); } }
    for (const f of F.fruit) { f.t += dt; f.life -= dt; }
    F.fruit = F.fruit.filter(f => f.life > 0);
    for (const m of F.mons) {
      m.t += dt; if (m.happy > 0) m.happy -= dt;
      const L = LANE[m.lane], sx = m.x - F.cam * L.par;
      if (sx < -60 || sx > W + 60) continue;
      // fruta perto: corre até ela e faz pose
      const fr = F.fruit.find(f => f.lane === m.lane && f.t > .5 && Math.abs(f.x - m.x) < 70);
      if (fr && m.kind !== 'fly') {
        if (m.kind === 'bush') { m.kind = 'walk'; m.peek = 1; }
        const d = fr.x - m.x; if (Math.abs(d) > 6) { m.x += Math.sign(d) * 40 * dt; m.face = Math.sign(d); m.hop += dt * 10; } else if (m.happy <= 0) { m.happy = 2.6; Music.blip(1320, .04); }
      } else if (m.kind === 'walk') {
        if (Math.random() < dt * .4) m.vx = Math.random() < .4 ? 0 : (Math.random() < .5 ? -1 : 1) * rnd(8, 18);
        m.x += m.vx * dt; if (Math.abs(m.x - m.x0) > 60) { m.vx = -Math.sign(m.x - m.x0) * 12; } if (m.vx) m.face = Math.sign(m.vx);
        if (m.vx) m.hop += dt * 8;
      } else if (m.kind === 'bush') {
        m.peek = Math.max(0, Math.sin(m.t * .9) * 1.3 - .2);
      } else if (m.kind === 'fly') {
        m.x += (m.mew ? 34 : 14) * m.face * dt; m.y = Math.sin(m.t * 2) * 6; m.hop = Math.abs(Math.sin(m.t * 6));
      } else if (m.kind === 'swim') {
        m.hop = Math.max(0, Math.sin(m.t * .8) * 2 - 1.2); m.y = m.hop * 10;
      }
      if (m.kind === 'walk' || m.happy > 0) m.y = m.happy > 0 ? Math.abs(Math.sin(m.t * 9)) * 6 : Math.abs(Math.sin(m.hop)) * (m.vx ? 2 : 0);
    }
  }

  // ----- desenho
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
  function treesList(){ if (F.trees) return F.trees; const L = []; const K = ['oak', 'pine', 'blossom', 'autumn']; for (let x = 0; x < LEN; x += 38 + (World.hash(x, 1) * 40 | 0)) L.push({ k: K[(World.hash(x, 2) * 4) | 0], v: 0, x }); return F.trees = L; }
  function draw(){
    const c = cv().getContext('2d'), E = World.env, n = Math.min(.6, E.night), t = F.t;
    c.setTransform(F.k, 0, 0, F.k, 0, 0); c.imageSmoothingEnabled = false;
    const top = mix([110, 180, 236], [20, 28, 70], n), bot = mix([214, 238, 248], [60, 70, 120], n);
    for (let y = 0; y < 100; y += 2) { c.fillStyle = rgb(mix(top, bot, y / 100)); c.fillRect(0, y, W, 2); }
    c.fillStyle = rgb(mix([120, 150, 186], bot, .4)); for (let x = 0; x < W; x++) { const h = 22 + Math.sin((x + F.cam * .15) * .03) * 10 + Math.sin((x + F.cam * .15) * .08) * 4; c.fillRect(x, 96 - h, 1, h + 10); }
    c.fillStyle = rgb(mix([52, 110, 66], [20, 40, 40], n)); for (let x = 0; x < W; x++) { const h = 10 + Math.sin((x + F.cam * .35) * .11) * 4; c.fillRect(x, 102 - h, 1, h + 6); }
    // árvores do fundo (PixelLab)
    if (typeof PL !== 'undefined' && PL.ok) for (const tr of treesList()) { const sx = tr.x - F.cam * .55; if (sx < -50 || sx > W + 50) continue; c.save(); c.translate(0, 0); PL.drawTree(c, { k: tr.k, v: 0, px: tr.x, py: 100 }, F.cam * .55, 0, t, false); c.restore(); }
    // gramado de trás e de frente
    c.fillStyle = rgb(mix([96, 170, 74], [40, 70, 60], n)); c.fillRect(0, 100, W, 18);
    c.fillStyle = rgb(mix([84, 156, 64], [36, 64, 54], n)); c.fillRect(0, 118, W, H - 118);
    c.fillStyle = rgb(mix([176, 140, 92], [70, 60, 60], n)); c.fillRect(0, 150, W, 6);
    // lagos na faixa da frente
    for (const p of PONDS) { const a = p[0] - F.cam, b = p[1] - F.cam; if (b < 0 || a > W) continue; c.fillStyle = rgb(mix([60, 140, 210], [20, 40, 90], n)); c.fillRect(Math.round(a), 134, Math.round(b - a), 18); c.fillStyle = rgb(mix([150, 210, 245], [60, 80, 130], n)); for (let i = 0; i < 6; i++) c.fillRect(Math.round(a + ((t * 8 + i * 29) % (b - a))), 138 + (i % 3) * 4, 5, 1); }
    // Pokémon de trás, frutas, Pokémon da frente
    const order = ['back', 'front'];
    for (const ln of order) {
      for (const f of F.fruit) if (f.lane === ln) { const L = LANE[ln], sx = f.x - F.cam * L.par, k = Math.min(1, f.t / .5), y = L.y - 3 - Math.sin(k * Math.PI) * 30 * (1 - k * .3); c.fillStyle = '#1a1a1a'; c.fillRect(sx - 3, y - 3, 6, 6); c.fillStyle = '#ef4a3f'; c.fillRect(sx - 2, y - 2, 4, 4); c.fillStyle = '#3fae3a'; c.fillRect(sx, y - 4, 2, 2); }
      for (const m of F.mons) {
        if (m.lane !== ln) continue; const s = screenOf(m); if (!s || s.sx < -40 || s.sx > W + 40) continue;
        const sp = SPR.get(m.sid), im = m.face > 0 ? sp.right : sp.left, hv = Math.round(s.h * s.vis);
        if (hv <= 0) continue;
        if (m.kind !== 'fly' && m.kind !== 'swim') { c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(Math.round(s.sx - s.w * .35), Math.round(LANE[ln].y - 1), Math.round(s.w * .7), 2); }
        c.drawImage(im, 0, 0, sp.w, Math.max(1, Math.round(sp.h * s.vis)), Math.round(s.sx - s.w / 2), Math.round(s.sy - hv), Math.round(s.w), hv);
        if (m.mew) { c.fillStyle = '#ffd1f0'; for (let i = 0; i < 4; i++) { const a = t * 3 + i * 1.57; c.fillRect(Math.round(s.sx + Math.cos(a) * 14), Math.round(s.sy - s.h / 2 + Math.sin(a) * 10), 2, 2); } }
        if (m.happy > 0) { c.fillStyle = '#ffd34d'; c.fillRect(Math.round(s.sx + 6), Math.round(s.sy - hv - 6), 2, 2); c.fillRect(Math.round(s.sx - 8), Math.round(s.sy - hv - 3), 2, 2); }
        if (m.kind === 'swim') { c.fillStyle = 'rgba(190,230,255,.8)'; c.fillRect(Math.round(s.sx - s.w / 2 - 2), Math.round(s.sy), Math.round(s.w + 4), 1); }
      }
      // arbustos na frente dos Pokémon escondidos
      if (ln === 'front' && typeof PL !== 'undefined' && PL.ok) for (const m of F.mons) if (m.kind === 'bush') { const sx = m.x - F.cam; if (sx > -30 && sx < W + 30) PL.drawBush(c, { px: m.x, py: LANE.front.y + 1, v: m.sid }, F.cam, 0, t); }
    }
    c.fillStyle = rgb(mix([64, 130, 52], [30, 56, 44], n)); for (let x = 0; x < W; x++) if (World.hash(x + (F.cam | 0), 9) < .4) c.fillRect(x, 156 - (World.hash(x + (F.cam | 0), 8) * 4 | 0), 1, 6);
    // mira
    if (F.aim && F.state === 'run') {
      const { x, y } = F.aim; c.strokeStyle = F.mode === 'fruit' ? 'rgba(255,120,100,.9)' : 'rgba(255,255,255,.85)'; c.lineWidth = 1;
      if (F.mode === 'cam') { const a = x - FW / 2, b = y - FH / 2; c.beginPath(); for (const [px, py, dx, dy] of [[a, b, 1, 1], [a + FW, b, -1, 1], [a, b + FH, 1, -1], [a + FW, b + FH, -1, -1]]) { c.moveTo(px + .5, py + dy * 8 + .5); c.lineTo(px + .5, py + .5); c.lineTo(px + dx * 8 + .5, py + .5); } c.stroke(); c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); }
      else { c.beginPath(); c.arc(x, y, 6, 0, Math.PI * 2); c.stroke(); }
    }
    if (F.flash > 0) { c.fillStyle = `rgba(255,255,255,${Math.min(1, F.flash)})`; c.fillRect(0, 0, W, H); }
    // barra do caminho
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(8, 6, W - 16, 3); c.fillStyle = '#ffd34d'; c.fillRect(8, 6, Math.round((W - 16) * F.cam / (LEN - W)), 3);
  }
  function frame(now){
    if (!F.active) return;
    const dt = Math.min(.05, (now - F.last) / 1000 || 0); F.last = now;
    World.update(dt); update(dt); draw();
    F.raf = requestAnimationFrame(frame);
  }
  function fit(){
    if (!F.active) return;
    const st = $('#ftstage'), wrap = $('#fotoview .ft'), top = $('#fotoview .ft-top').offsetHeight || 44;
    const maxW = Math.min((wrap.clientWidth || W) - 8, 1000), maxH = Math.max(200, innerHeight - top - 130);
    let w = Math.floor(Math.min(maxW, maxH * W / H)); const h = Math.floor(w * H / W);
    st.style.width = w + 'px'; cv().style.width = w + 'px'; cv().style.height = h + 'px';
    const k = Math.max(1, Math.ceil(w * (devicePixelRatio || 1) / W)); if (cv().width !== W * k) { cv().width = W * k; cv().height = H * k; } F.k = k; F.cssW = w;
  }
  addEventListener('resize', () => { if (F.active) fit(); });

  // ----- tela
  function say(t){ $('#ftmsg').innerHTML = t; }
  function hud(){
    $('#ftfilm').textContent = `FILME ${F.film}/${FILM}`;
    $('#ftfruit').innerHTML = `Fruta <b>${F.fruits}</b>`;
    $('#ftcam').setAttribute('aria-pressed', F.mode === 'cam'); $('#ftfruit').setAttribute('aria-pressed', F.mode === 'fruit');
    $('#ftalbbtn').innerHTML = `Álbum <b>${F.album.size}</b>`;
  }
  function results(r){
    const box = $('#ftres'), newS = new Set(r.new || []), upS = new Set(r.better || []), top = new Map();
    for (const s of F.shots) if (s.s && (!top.has(s.s) || s.p > top.get(s.s).p)) top.set(s.s, s);
    const why = r.reason === 'limite' ? 'Você já ganhou as 200 PokéMoedas de fotos de hoje.' : r.reason === 'rapido' ? 'Passeio rápido demais: não valeu moedas.' : r.reason === 'sem_passeio' ? 'Este passeio não valeu moedas. Comece outro!' : '';
    box.innerHTML = `<div class="ft-card"><h3>FOTOS DO PASSEIO</h3>
      <p class="ft-sum">Total: <b>${(r.total || 0).toLocaleString('pt-BR')}</b> pontos · <i class="coin" aria-hidden="true"></i> <b>+${r.gained || 0}</b> PokéMoedas${why ? `<br><span>${why}</span>` : ''}</p>
      <div class="ft-grid">${F.shots.map(s => `<figure class="ft-shot${s.s ? '' : ' empty'}"><img src="${s.url}" alt=""><figcaption>${s.s ? `<b>${esc(Safari.nameOf(s.s))}</b> ${'★'.repeat(stars(s.p))}<span>${s.p} pts</span>${top.get(s.s) !== s ? '' : newS.has(s.s) ? '<em>NOVA NO ÁLBUM</em>' : upS.has(s.s) ? '<em>RECORDE</em>' : ''}` : '<span>Só paisagem</span>'}</figcaption></figure>`).join('') || '<p>Nenhuma foto tirada.</p>'}</div>
      <div class="ft-btns"><button class="btn primary" id="ftagain">Passear de novo</button><button class="btn" data-ftalb>Ver álbum</button></div></div>`;
    box.hidden = false; say(''); Music.fx(r.gained ? 'catch' : 'pop');
    $('#ftagain').addEventListener('click', () => { box.hidden = true; $('#ftover').hidden = false; F.state = 'idle'; });
  }
  function albumView(){
    const box = $('#ftalbum'); const L = [...F.album.entries()].sort((a, b) => b[1] - a[1]);
    box.innerHTML = `<div class="ft-card"><h3>ÁLBUM DO BOSQUE</h3><p class="ft-sum">${L.length} espécies fotografadas. A melhor foto de cada uma fica aqui.</p>
      <div class="ft-alb">${L.map(([s, p]) => `<div class="ft-ent"><img src="${S.front[s] || ''}" alt=""><b>${esc(Safari.nameOf(s))}</b><span class="st">${'★'.repeat(stars(p))}${'☆'.repeat(3 - stars(p))}</span><span>${p} pts</span></div>`).join('') || '<p>Seu álbum está vazio. Faça um passeio!</p>'}</div>
      <div class="ft-btns"><button class="btn primary" id="ftalbclose">Fechar</button></div></div>`;
    box.hidden = false; $('#ftalbclose').addEventListener('click', () => { box.hidden = true; });
  }
  async function load(){
    if (!Rank.me) return;
    if (online()) { try { const r = one(await Rank.rpc('pokehub_photo_state', ids())); F.album = new Map((r.album || []).map(a => [a.s, a.p])); F.today = r.coins_today; } catch (e) { console.warn('fotos', e.message); } }
    else { const d = lload(); F.album = new Map(Object.entries(d.album).map(([s, p]) => [+s, p])); F.today = d.coins; }
    hud();
  }
  // controles
  {
    const st = $('#ftstage');
    const pos = e => { const r = cv().getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
    st.addEventListener('pointermove', e => { F.aim = pos(e); });
    st.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') F.aim = null; });
    st.addEventListener('pointerdown', e => { if (e.button > 0 || F.state !== 'run') return; e.preventDefault(); const p = pos(e); F.aim = p; if (F.mode === 'fruit') throwFruit(p.x, p.y); else shoot(p.x, p.y); });
    $('#ftcam').addEventListener('click', () => { F.mode = 'cam'; hud(); Music.blip(880, .04); });
    $('#ftfruit').addEventListener('click', () => { F.mode = F.mode === 'fruit' ? 'cam' : 'fruit'; hud(); Music.blip(660, .04); if (F.mode === 'fruit') say('Toque perto de um Pokémon para jogar a fruta. Ele vem comer e faz pose!'); });
    $('#ftstart').addEventListener('click', start);
    document.addEventListener('click', e => { if (e.target.closest('[data-ftalb]')) albumView(); });
    addEventListener('keydown', e => { if (!F.active || e.repeat) return; if (e.key === ' ' && F.state === 'run') { e.preventDefault(); const p = F.aim || { x: W / 2, y: H / 2 }; F.mode === 'fruit' ? throwFruit(p.x, p.y) : shoot(p.x, p.y); } if (e.key.toLowerCase() === 'f' && F.state === 'run') $('#ftfruit').click(); });
  }
  async function enter(){
    F.active = true; fit(); requestAnimationFrame(fit);
    if (typeof PL !== 'undefined' && !PL.ok) PL.load();
    if (F.state !== 'run') { $('#ftover').hidden = F.state === 'done'; }
    load(); hud();
    cancelAnimationFrame(F.raf); F.last = performance.now(); F.raf = requestAnimationFrame(frame);
  }
  function leave(){
    if (!F.active) return;
    F.active = false; cancelAnimationFrame(F.raf);
    if (F.state === 'run') { F.state = 'idle'; F.mons = []; $('#ftover').hidden = false; say('O passeio foi cancelado. As fotos não foram reveladas.'); }
  }
  Rank.onProfile(() => { F.album = new Map(); if (F.active) load(); });
  return { enter, leave, load, get state(){ return F.state; }, _f: F, _scr: screenOf, finish };
})();
