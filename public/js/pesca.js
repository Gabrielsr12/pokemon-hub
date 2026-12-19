// ---------- v33 (2026-12-19): Pesca no Lago (#pesca). Segure para lançar, espere a boia afundar, toque na hora e
// segure/solte para manter o Pokémon dentro da faixa verde até a barra encher. Regras no banco: migração 0029.
// Varas como nos jogos: Vara Velha (todo mundo tem), Vara Boa e Super Vara (Market, permanentes). 15 Pokémon por dia.
const Fish = (() => {
  const W = 224, H = 168, WY = 92, PIER = 64, LIMIT = 15;
  const RODS = {
    old:   { n: 'Vara Velha', code: null,        zone: 46, win: .85, img: 'old-rod' },
    good:  { n: 'Vara Boa',   code: 'good-rod',  zone: 54, win: 1.0, img: 'good-rod' },
    super: { n: 'Super Vara', code: 'super-rod', zone: 62, win: 1.15, img: 'super-rod' } };
  // dificuldade: velocidade do Pokémon na barra e quanto a barra esvazia fora da faixa
  const TIER = [null, { sp: 38, jit: .9, loss: .16, sz: 5 }, { sp: 56, jit: 1.3, loss: .2, sz: 6 }, { sp: 74, jit: 1.8, loss: .24, sz: 8 }, { sp: 92, jit: 2.4, loss: .28, sz: 10 }];
  const TIERN = ['', 'calmo', 'agitado', 'bravo', 'furioso'];
  const F = { active: false, state: 'idle', rod: 'old', rods: ['old'], today: 0, total: 0, loaded: false, busy: false, raf: 0, last: 0, t: 0,
              hold: false, pow: 0, powDir: 1, bob: null, waitT: 0, nib: [], biteT: 0, tier: 1, fish: 0, fv: 0, ftar: 0, fT: 0, zone: 0, zv: 0, prog: 0,
              res: null, img: null, splash: [], k: 1, lpc: null, shadow: null, reelT: 0 };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  const lkey = () => 'pokehub-pesca:' + (Rank.me && Rank.me.id || 'local');
  function lload(){ let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} if (!d || d.day !== today()) d = { day: today(), n: 0, total: d && d.total || 0 }; return d; }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  const ITEM = slug => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${slug}.png`;
  const cv = () => $('#fscv');

  // ----- estado
  function setState(r){
    if (!r) return;
    if (r.caught_today != null) F.today = r.caught_today;
    if (r.caught != null) F.total = r.caught;
    if (Array.isArray(r.rods)) { F.rods = r.rods; if (!F.rods.includes(F.rod)) F.rod = 'old'; }
    F.loaded = true; side();
  }
  async function load(){
    if (!Rank.me) return;
    if (online()) { try { setState(await Rank.rpc('pokehub_fish_state', ids())); } catch (e) { console.warn('pesca', e.message); } }
    else { const d = lload(); setState({ caught_today: d.n, caught: d.total, rods: ['old'] }); }
    const saved = store.get(lkey() + ':vara'); if (saved && F.rods.includes(saved)) { F.rod = saved; side(); }
  }

  // ----- sorteio sem servidor (mesma regra da 0029, só com a Vara Velha)
  const bst = r => r[4].reduce((a, b) => a + b, 0);
  function pickLocal(){
    let tot = 0; const list = [];
    for (let i = 1; i <= 1025; i++) {
      const r = S.byId.get(i); if (!r || !r[3].includes('water') || bst(r) > 350) continue;
      const sp = S.species && S.species[i]; if (sp && (sp.L || sp.M)) continue;
      tot += ((sp && sp.cr) || 45) + 15; list.push([i, tot]);
    }
    const x = Math.random() * tot; return (list.find(z => z[1] >= x) || list[0])[0];
  }
  const tierOf = sid => { const cr = (S.species && S.species[sid] && S.species[sid].cr) || 45; return cr >= 190 ? 1 : cr >= 90 ? 2 : cr >= 45 ? 3 : 4; };

  // ----- servidor
  async function castReq(){
    if (online()) {
      try { const r = one(await Rank.rpc('pokehub_fish_cast', { ...ids(), p_rod: F.rod })); setState(r); F.tier = r.tier || 1; return true; }
      catch (e) {
        console.warn('pesca', e.message);
        if (/limite/.test(e.message || '')) { F.today = LIMIT; side(); say('Você já pescou 15 Pokémon hoje. O lago descansa até a meia-noite!'); }
        else if (/sem vara/.test(e.message || '')) { F.rod = 'old'; side(); say('Você ainda não tem essa vara. Compre no Market.'); }
        else say('Sem conexão com o servidor. Tente lançar de novo.');
        return false;
      }
    }
    const d = lload(); if (d.n >= LIMIT) { F.today = LIMIT; side(); say('Você já pescou 15 Pokémon hoje. O lago descansa até a meia-noite!'); return false; }
    F.localSp = pickLocal(); F.localShiny = Math.random() < 1 / 256; F.tier = tierOf(F.localSp); return true;
  }
  async function endReq(ok){
    if (online()) {
      try { const r = one(await Rank.rpc('pokehub_fish_end', { ...ids(), p_ok: ok })); setState(r); return r; }
      catch (e) { console.warn('pesca', e.message); return { reason: 'erro' }; }
    }
    if (!ok) return { reason: 'escapou', species: F.localSp };
    const d = lload(), x = Safari.localAdd(F.localSp, F.localShiny); d.n++; d.total = (d.total || 0) + 1; lsave(d);
    setState({ caught_today: d.n, caught: d.total });
    return { reason: null, species: F.localSp, shiny: F.localShiny, is_new: x.is_new, local: true };
  }

  // ----- fluxo da pescaria
  function say(t){ $('#fsmsg').innerHTML = t; }
  function startCharge(){
    if (F.state !== 'idle' && F.state !== 'result') return;
    if (F.today >= LIMIT) { say('Você já pescou 15 Pokémon hoje. O lago descansa até a meia-noite!'); return; }
    F.res = null; F.img = null; F.state = 'charge'; F.pow = 0; F.powDir = 1; say('Solte para lançar! A força decide a distância.');
  }
  async function release(){
    if (F.state !== 'charge') return;
    const p = F.pow; F.state = 'busy'; Music.fx('throw');
    F.bob = { x0: PIER + 22, y0: WY - 44, x1: 104 + p * 100, t: 0, land: false };
    F.state = 'fly';
    const ok = await castReq();
    if (!ok) { F.state = 'idle'; F.bob = null; return; }
    F.castOk = true;
  }
  function landed(){
    F.state = 'wait'; F.waitT = rnd(3.2, 7.5); F.nib = [];
    const n = Math.floor(rnd(0, 3)); for (let i = 0; i < n; i++) F.nib.push(rnd(.8, F.waitT - .6));
    F.shadow = { x: F.bob.x1 + (Math.random() < .5 ? -46 : 46), y: WY + 26, r: TIER[F.tier].sz };
    splash(F.bob.x1, WY, 6); Music.fx('drop');
    say('Agora espere... Toque só quando a boia <b>afundar</b>!');
  }
  function bite(){ F.state = 'bite'; F.biteT = RODS[F.rod].win; Music.fx('pop'); splash(F.bob.x1, WY, 10); say('<b>FISGOU!</b> Toque agora!'); }
  function hook(){
    F.state = 'reel'; F.prog = .3; F.zone = 92; F.zv = 0; F.fish = 100; F.fv = 0; F.ftar = rnd(20, 200); F.fT = 0; F.reelT = 0;
    Music.blip(990, .06);
    say(`Um Pokémon <b>${TIERN[F.tier]}</b> está puxando! <b>Segure</b> para levar a faixa para a direita e <b>solte</b> para voltar. Mantenha ele na faixa verde.`);
  }
  async function finish(ok, why){
    if (F.state === 'busy') return;
    F.state = 'busy';
    const r = await endReq(ok);
    if (ok && r && !r.reason) {
      const sid = r.species, name = Safari.nameOf(sid);
      let src = S.front[sid] || ''; if (r.shiny) { try { const sh = await getShiny(); src = sh[sid] || src; } catch (e) {} }
      F.res = { sid, shiny: !!r.shiny, t: 0 }; F.img = null;
      if (src) { const im = new Image(); im.onload = () => { F.img = im; }; im.src = src; }
      if (!r.local) Safari.addCatch({ id: r.catch_id, species: sid, shiny: !!r.shiny, nickname: null, friendship: 0, caught_at: r.server_now, origin: 'pesca' });
      Market.caught({ species: sid, shiny: !!r.shiny, is_new: r.is_new }, !r.local, 900);
      Music.fx(r.shiny ? 'shiny' : 'catch'); splash(F.bob ? F.bob.x1 : 150, WY, 18);
      say(`Você pescou ${r.shiny ? 'um <b>' + esc(name) + ' BRILHANTE</b>' : '<b>' + esc(name) + '</b>'}! Ele foi para o PC.${r.is_new ? ' <b>Espécie nova!</b>' : ''} <span class="fs-again">Segure para lançar de novo.</span>`);
      F.state = 'result'; F.bob = null; F.shadow = null; return;
    }
    Music.fx('escape');
    const name = r && r.species ? Safari.nameOf(r.species) : null;
    const txt = why === 'cedo' ? 'Puxou cedo demais! O Pokémon se assustou e foi embora.'
      : why === 'tarde' ? 'Demorou! O Pokémon soltou a isca.'
      : r && r.reason === 'rapido' ? 'Calma! Puxou rápido demais e a linha voltou vazia.'
      : r && r.reason === 'limite' ? 'Você já pescou 15 Pokémon hoje. O lago descansa até a meia-noite!'
      : r && r.reason === 'erro' ? 'Sem conexão com o servidor. A linha voltou vazia: tente de novo.'
      : name ? `Ah, não! Era um <b>${esc(name)}</b> e ele escapou.` : 'Ah, não! Ele escapou.';
    say(txt + ' <span class="fs-again">Segure para lançar de novo.</span>');
    F.state = 'idle'; F.bob = null; F.shadow = null;
  }
  function press(){
    if (!F.active) return;
    F.hold = true;
    if (F.state === 'idle' || F.state === 'result') return startCharge();
    if (F.state === 'wait') return finish(false, 'cedo');
    if (F.state === 'bite') return hook();
  }
  function unpress(){ F.hold = false; if (F.state === 'charge') release(); }

  // ----- atualização
  function splash(x, y, n){ for (let i = 0; i < n; i++) F.splash.push({ x, y, vx: rnd(-26, 26), vy: rnd(-60, -20), t: rnd(.4, .8) }); }
  function update(dt){
    F.t += dt;
    for (const p of F.splash) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; }
    F.splash = F.splash.filter(p => p.t > 0 && p.y < WY + 4);
    if (F.state === 'charge') { F.pow += F.powDir * dt * 1.3; if (F.pow > 1) { F.pow = 1; F.powDir = -1; } if (F.pow < 0) { F.pow = 0; F.powDir = 1; } }
    if (F.bob && !F.bob.land) { F.bob.t += dt / .6; if (F.bob.t >= 1) { F.bob.t = 1; F.bob.land = true; } }
    if (F.state === 'fly' && F.bob && F.bob.land && F.castOk) { F.castOk = false; landed(); }
    if (F.state === 'wait') {
      F.waitT -= dt;
      const sh = F.shadow; if (sh) { const tx = F.bob.x1 + Math.sin(F.t * 1.3) * 18 * Math.max(0, Math.min(1, F.waitT / 3)); sh.x += (tx - sh.x) * dt * 1.2; sh.y += (WY + 10 - sh.y) * dt * .5; }
      for (let i = F.nib.length - 1; i >= 0; i--) if (F.waitT < F.nib[i] - 0 && F.nib[i] > F.waitT) { F.nib.splice(i, 1); F.nibT = .25; Music.blip(520, .03); }
      if (F.waitT <= 0) bite();
    }
    if (F.nibT > 0) F.nibT -= dt;
    if (F.state === 'bite') { F.biteT -= dt; if (F.biteT <= 0) finish(false, 'tarde'); }
    if (F.state === 'reel') {
      const T = TIER[F.tier], zw = RODS[F.rod].zone, L = 12, R = W - 12;
      F.reelT += dt;
      // o Pokémon troca de alvo de tempos em tempos e às vezes dá um tranco
      F.fT -= dt; if (F.fT <= 0) { F.ftar = rnd(L + 6, R - 6); F.fT = rnd(.5, 1.6) / T.jit * 1.4; if (Math.random() < .18 * T.jit) F.fv += rnd(-1, 1) * T.sp * 2; }
      F.fv += Math.sign(F.ftar - F.fish) * T.sp * 3.2 * dt; F.fv *= Math.pow(.25, dt); F.fv = Math.max(-T.sp * 1.6, Math.min(T.sp * 1.6, F.fv));
      F.fish = Math.max(L + 4, Math.min(R - 4, F.fish + F.fv * dt));
      F.zv += (F.hold ? 260 : -230) * dt; F.zv *= Math.pow(.5, dt); F.zv = Math.max(-170, Math.min(170, F.zv));
      F.zone += F.zv * dt; if (F.zone < L) { F.zone = L; F.zv = Math.max(0, F.zv) * -.3; } if (F.zone > R - zw) { F.zone = R - zw; F.zv = Math.min(0, F.zv) * -.3; }
      const inZ = F.fish >= F.zone && F.fish <= F.zone + zw;
      F.prog += (inZ ? .3 : -T.loss) * dt; F.inZ = inZ;
      if (F.shadow) { F.shadow.x += ((F.bob.x1 - 10 + (F.fish - W / 2) * .25) - F.shadow.x) * dt * 3; F.shadow.y = WY + 6; }
      if (Math.random() < dt * 6) splash(F.bob.x1 + rnd(-4, 4), WY, 1);
      if (F.prog >= 1) finish(true); else if (F.prog <= 0) finish(false);
    }
    if (F.res) F.res.t += dt;
  }

  // ----- desenho (pixel art no canvas)
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
  function draw(){
    const c = cv().getContext('2d'), E = World.env, n = E.night, t = F.t;
    c.setTransform(F.k, 0, 0, F.k, 0, 0); c.imageSmoothingEnabled = false;
    // céu
    const top = mix(mix([104, 176, 236], [12, 16, 48], n), [96, 104, 120], E.rain ? .5 : 0), bot = mix(mix([206, 236, 250], [44, 50, 100], n), [150, 156, 168], E.rain ? .5 : 0);
    for (let y = 0; y < WY; y += 2) { c.fillStyle = rgb(mix(top, bot, y / WY)); c.fillRect(0, y, W, 2); }
    if (n > .4) { c.fillStyle = '#f4f0d8'; for (let i = 0; i < 30; i++) { const x = World.hash(i, 1) * W, y = World.hash(i, 2) * (WY - 34); if (Math.sin(t * 2 + i) > -.3) c.fillRect(x | 0, y | 0, 1, 1); } c.fillRect(176, 14, 8, 8); c.fillStyle = rgb(top); c.fillRect(179, 13, 7, 7); }
    else if (!E.rain) { c.fillStyle = '#fff6c8'; c.fillRect(34, 16, 10, 10); c.fillRect(32, 18, 14, 6); c.fillRect(36, 14, 6, 14); }
    // montanhas e margem do outro lado
    c.fillStyle = rgb(mix([110, 140, 176], bot, .35 + n * .2));
    for (let x = 0; x < W; x++) { const h = 16 + Math.sin(x * .045) * 8 + Math.sin(x * .13 + 1) * 4; c.fillRect(x, WY - 14 - h, 1, h + 14); }
    c.fillStyle = rgb(mix([46, 104, 60], [16, 34, 40], n));
    for (let i = -1; i < W / 8 + 1; i++) { const x = i * 8 + 4, r = 4 + (World.hash(i, 7) * 4 | 0); for (let yy = -r; yy <= r; yy++) { const w = Math.round(Math.sqrt(r * r - yy * yy)); c.fillRect(x - w, WY - 6 - r + yy, w * 2, 1); } }
    c.fillRect(0, WY - 7, W, 7);
    // água com faixas que se mexem
    const wTop = mix([70, 150, 210], [20, 40, 90], n), wBot = mix([24, 76, 150], [8, 18, 50], n);
    for (let y = WY; y < H; y += 2) { c.fillStyle = rgb(mix(wTop, wBot, (y - WY) / (H - WY))); c.fillRect(0, y, W, 2); }
    c.fillStyle = rgb(mix(wTop, [255, 255, 255], .35));
    for (let i = 0; i < 26; i++) { const y = WY + 3 + (World.hash(i, 3) * (H - WY - 6) | 0), x = ((World.hash(i, 4) * W + t * (6 + (i % 4) * 3)) % (W + 20)) - 10; c.fillRect(x | 0, y, 4 + (i % 3) * 2, 1); }
    if (E.rain) { c.fillStyle = 'rgba(220,230,255,.55)'; for (let i = 0; i < 40; i++) { const x = (World.hash(i, 8) * W + t * 30) % W, y = (World.hash(i, 9) * H + t * 160) % H; c.fillRect(x | 0, y | 0, 1, 3); } }
    // sombra do Pokémon debaixo d'água
    if (F.shadow) { const s = F.shadow; c.fillStyle = 'rgba(6,20,40,.55)'; for (let yy = -2; yy <= 2; yy++) { const w = Math.round(s.r * Math.sqrt(1 - (yy / 3) ** 2)); c.fillRect((s.x - w) | 0, (s.y + yy) | 0, w * 2, 1); } c.fillRect((s.x + s.r) | 0, (s.y - 1) | 0, 3, 3); }
    // píer
    c.fillStyle = '#4a2f1c'; for (const px of [6, 30, 54]) c.fillRect(px, WY - 2, 4, 24);
    c.fillStyle = '#8a5a34'; c.fillRect(0, WY - 6, PIER + 6, 5); c.fillStyle = '#b07a46'; for (let x = 0; x < PIER + 6; x += 6) c.fillRect(x, WY - 6, 5, 1);
    c.fillStyle = '#3a2416'; c.fillRect(0, WY - 1, PIER + 6, 1);
    // treinador (LPC virado para a direita) e a vara
    const px = PIER - 10, py = WY - 6;
    const av = Rank.me && avatarSheet(Rank.me.avatar);   // v42: personagem da foto de perfil
    if (av) c.drawImage(av.img, 0, (av.k * 3 + 2) * 32, 32, 32, px - 16, py - 31, 32, 32);
    else if (F.lpc) c.drawImage(F.lpc, 0, ((Town.state.skin || 0) * 3 + 2) * 32, 32, 32, px - 16, py - 31, 32, 32);
    else { c.fillStyle = '#d6312b'; c.fillRect(px - 4, py - 22, 8, 10); c.fillStyle = '#2a4a8a'; c.fillRect(px - 4, py - 12, 8, 12); }
    const ang = F.state === 'charge' ? -1.9 + F.pow * .5 : F.state === 'reel' ? -.9 + Math.sin(t * 20) * .06 : -1.1;
    const hx = px + 5, hy = py - 15, tipx = hx + Math.cos(ang) * 26, tipy = hy + Math.sin(ang) * 26;
    c.strokeStyle = F.rod === 'super' ? '#e0a81c' : F.rod === 'good' ? '#2a6fd0' : '#7a4a22'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx, hy); c.lineTo(tipx, tipy); c.stroke();
    // linha e boia
    if (F.bob) {
      const b = F.bob, k = b.t, bx = b.x0 + (b.x1 - b.x0) * k, by = b.land ? WY - 1 : b.y0 + (WY - 1 - b.y0) * k - Math.sin(k * Math.PI) * 30;
      let dy = b.land ? Math.round(Math.sin(t * 3) * .8) : 0;
      if (F.nibT > 0) dy += 2; if (F.state === 'bite') dy += 4; if (F.state === 'reel') dy += 3 + Math.round(Math.sin(t * 25));
      c.strokeStyle = 'rgba(240,240,240,.8)'; c.lineWidth = 1; c.beginPath(); c.moveTo(tipx, tipy);
      c.quadraticCurveTo((tipx + bx) / 2, Math.max(tipy, by) + (F.state === 'reel' ? 0 : 10), bx, by + dy - 2); c.stroke();
      c.fillStyle = '#1a1a1a'; c.fillRect(bx - 3, by + dy - 4, 6, 6); c.fillStyle = '#ef4a3f'; c.fillRect(bx - 2, by + dy - 3, 4, 2); c.fillStyle = '#fff'; c.fillRect(bx - 2, by + dy - 1, 4, 2);
      if (F.state === 'bite') { c.fillStyle = '#ffd34d'; c.fillRect(bx - 2, by - 20, 4, 8); c.fillRect(bx - 2, by - 10, 4, 3); }
    }
    // respingos
    c.fillStyle = '#e8f6ff'; for (const p of F.splash) c.fillRect(p.x | 0, p.y | 0, 2, 2);
    // Pokémon pescado pulando para fora d'água
    if (F.res && F.img) {
      const k = Math.min(1, F.res.t / .7), x = 150, y = WY + 10 - Math.sin(k * Math.PI * .5) * 30 + (F.res.t > .7 ? Math.sin(F.res.t * 4) * 2 : 0), s = 48;
      c.drawImage(F.img, (x - s / 2) | 0, (y - s) | 0, s, s);
      if (F.res.shiny) { c.fillStyle = '#fff6a0'; for (let i = 0; i < 5; i++) { const a = t * 2 + i * 1.26; c.fillRect((x + Math.cos(a) * 30) | 0, (y - s / 2 + Math.sin(a) * 26) | 0, 2, 2); } }
    }
    // barra de força
    if (F.state === 'charge') {
      c.fillStyle = '#1a1a1a'; c.fillRect(PIER - 34, WY - 62, 8, 40); c.fillStyle = '#3a3a3a'; c.fillRect(PIER - 33, WY - 61, 6, 38);
      const h = Math.round(38 * F.pow); c.fillStyle = F.pow > .8 ? '#ef4a3f' : F.pow > .45 ? '#ffd34d' : '#6cc35a'; c.fillRect(PIER - 33, WY - 23 - h, 6, h);
    }
    // puxada: faixa verde, Pokémon e barra de progresso
    if (F.state === 'reel' || (F.state === 'busy' && F.reelT > 0 && !F.res)) {
      const y = H - 22, zw = RODS[F.rod].zone;
      c.fillStyle = 'rgba(10,16,30,.78)'; c.fillRect(6, y - 14, W - 12, 32);
      c.fillStyle = '#1a1a1a'; c.fillRect(11, y - 1, W - 22, 12); c.fillStyle = '#2b3a58'; c.fillRect(12, y, W - 24, 10);
      c.fillStyle = F.inZ ? '#6cf08a' : '#3fae5a'; c.fillRect(F.zone | 0, y, zw, 10); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(F.zone | 0, y, zw, 2);
      const fx = F.fish | 0; c.fillStyle = '#1a1a1a'; c.fillRect(fx - 5, y - 1, 10, 12); c.fillStyle = ['', '#ffd34d', '#ff9a3c', '#ef4a3f', '#c04aff'][F.tier]; c.fillRect(fx - 4, y, 8, 10);
      c.fillStyle = '#1a1a1a'; c.fillRect(fx + 1, y + 3, 2, 2); c.fillRect(fx - 7, y + 2, 2, 6);
      c.fillStyle = '#1a1a1a'; c.fillRect(11, y - 10, W - 22, 6); c.fillStyle = '#ffd34d'; c.fillRect(12, y - 9, Math.max(0, Math.round((W - 24) * Math.min(1, F.prog))), 4);
    }
  }
  function frame(now){
    if (!F.active) return;
    const dt = Math.min(.05, (now - F.last) / 1000 || 0); F.last = now;
    World.update(dt); update(dt); draw();
    F.raf = requestAnimationFrame(frame);
  }
  function fit(){
    if (!F.active) return;
    const st = $('#fsstage'), wrap = $('#fishview .fs'), top = $('#fishview .fs-top').offsetHeight || 44;
    const maxW = Math.min((wrap.clientWidth || W) - 8, 900), maxH = Math.max(200, innerHeight - top - 150);
    let w = Math.min(maxW, maxH * W / H); w = Math.floor(w); const h = Math.floor(w * H / W);
    st.style.width = w + 'px'; cv().style.width = w + 'px'; cv().style.height = h + 'px';
    const k = Math.max(1, Math.ceil(w * (devicePixelRatio || 1) / W)); if (cv().width !== W * k) { cv().width = W * k; cv().height = H * k; } F.k = k;
  }
  addEventListener('resize', () => { if (F.active) fit(); });

  // ----- painel de cima: varas e contador
  function side(){
    const box = $('#fsrods'); if (!box) return;
    box.innerHTML = Object.entries(RODS).map(([k, r]) => {
      const has = F.rods.includes(k);
      return `<button class="fs-rod${F.rod === k ? ' on' : ''}" data-rod="${k}" ${has ? '' : 'data-lock="1"'} aria-pressed="${F.rod === k}" title="${has ? r.n : r.n + ': compre no Market'}"><img src="${ITEM(r.img)}" alt="" width="24" height="24" decoding="async"><span>${r.n}</span>${has ? '' : '<i aria-hidden="true">🔒</i>'}</button>`;
    }).join('');
    $('#fscount').textContent = `HOJE ${Math.min(F.today, LIMIT)}/${LIMIT}`;
  }
  $('#fsrods').addEventListener('click', e => {
    const b = e.target.closest('[data-rod]'); if (!b) return; e.stopPropagation();
    if (b.dataset.lock) { say(`A <b>${RODS[b.dataset.rod].n}</b> fica à venda no <a href="#market">Market</a>. Ela traz Pokémon maiores e raros!`); return; }
    if (F.state !== 'idle' && F.state !== 'result') { say('Recolha a linha antes de trocar de vara.'); return; }
    F.rod = b.dataset.rod; store.set(lkey() + ':vara', F.rod); Music.blip(880, .05); side();
    say({ old: 'Vara Velha: Pokémon pequenos do lago, como Magikarp e Poliwag.', good: 'Vara Boa: aparecem Pokémon médios, Dratini e a faixa verde fica maior.', super: 'Super Vara: aparecem os grandes, como Gyarados e Lapras, brilhantes mais fáceis e a maior faixa verde.' }[F.rod]);
  });
  // controles: segurar e soltar (toque, mouse, Espaço ou Enter)
  {
    const st = $('#fsstage');
    st.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); try { st.setPointerCapture(e.pointerId); } catch (x) {} press(); });
    for (const ev of ['pointerup', 'pointercancel']) st.addEventListener(ev, () => unpress());
    st.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => { if (!F.active || e.repeat || (e.key !== ' ' && e.key !== 'Enter')) return; if (e.target.closest && e.target.closest('input, textarea, button, a')) return; e.preventDefault(); press(); });
    addEventListener('keyup', e => { if (!F.active || (e.key !== ' ' && e.key !== 'Enter')) return; unpress(); });
  }

  async function enter(){
    F.active = true; fit(); requestAnimationFrame(fit);
    if (!F.lpc) { const im = new Image(); im.onload = () => { F.lpc = im; }; im.src = 'assets/lpc/personagens.png'; }
    side(); load();
    if (F.state === 'idle' && !$('#fsmsg').textContent) say('<b>Segure</b> na água (ou a tecla Espaço) para preparar o lançamento e <b>solte</b> para lançar.');
    cancelAnimationFrame(F.raf); F.last = performance.now(); F.raf = requestAnimationFrame(frame);
  }
  function leave(){
    if (!F.active) return;
    F.active = false; cancelAnimationFrame(F.raf); F.hold = false;
    // linha na água ao sair: o Pokémon escapa (o lançamento fecha no servidor)
    if (['fly', 'wait', 'bite', 'reel'].includes(F.state)) { endReq(false); F.state = 'idle'; F.bob = null; F.shadow = null; say(''); }
    if (F.state === 'charge') F.state = 'idle';
  }
  Rank.onProfile(() => { F.loaded = false; F.today = 0; F.rods = ['old']; F.rod = 'old'; if (F.active) load(); });
  return { enter, leave, load, get state(){ return F.state; }, _f: F, RODS };
})();
