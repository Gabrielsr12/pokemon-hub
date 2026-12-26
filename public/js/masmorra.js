// ---------- v66 (2026-12-20): Masmorra Misteriosa (#masmorra). Minijogo por turnos com regras próprias: um Pokémon do PC
// desce 5 andares gerados ao acaso. Cada passo é um turno: os Pokémon selvagens andam junto, a fome cai e frutas, maçãs e
// moedas ficam pelo chão. O servidor sorteia a semente e paga o prêmio (migração 0046: 2 expedições por dia).
const Dungeon = (() => {
  const MW = 30, MH = 20, TS = 24, VW = 13, VH = 9, FLOORS = 5, SCALE = 3;
  const ICON = sp => sp <= 809 ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-vii/icons/${sp}.png` : (S.front[sp] || '');
  const ITEM = slug => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${slug}.png`;
  const POOL = [[16, 19, 21, 41, 43, 46, 48, 69], [27, 50, 56, 74, 79, 92, 100, 109], [66, 95, 104, 111, 126, 202, 207, 228], [75, 93, 105, 112, 125, 215, 246, 302], [82, 112, 142, 228, 248, 302, 330, 442]];
  const THEMES = [{ n: 'Gruta Úmida', f: '#8a9bb0', g: '#73859c', w: '#2b3346', t: '#46526e' }, { n: 'Gruta Úmida', f: '#8a9bb0', g: '#73859c', w: '#2b3346', t: '#46526e' },
    { n: 'Túnel de Cristal', f: '#9a8cc4', g: '#8274ae', w: '#2f2846', t: '#54487a' }, { n: 'Túnel de Cristal', f: '#9a8cc4', g: '#8274ae', w: '#2f2846', t: '#54487a' },
    { n: 'Câmara do Tesouro', f: '#c09a68', g: '#a8834f', w: '#3a2716', t: '#6a4a2a' }];
  const ITEMS = { berry: { n: 'Fruta Oran', d: 'Recupera 15 de vida' }, apple: { n: 'Maçã', d: 'Enche 50 de barriga' }, rope: { n: 'Corda de fuga', d: 'Leva direto à escada' } };
  const K = { phase: 'lobby', st: null, run: null, busy: false, active: false, pick: null, imgs: {} };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const body = () => $('#mzbody');
  const say = t => { const m = $('#mzmsg'); if (m) m.innerHTML = t; };
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  const lkey = () => 'pokehub-masmorra:' + (Rank.me && Rank.me.id || 'local');
  const nm = sp => (typeof Safari !== 'undefined' && Safari.nameOf) ? Safari.nameOf(sp) : '#' + sp;
  const img = src => { if (!src) return null; if (!K.imgs[src]) { const i = new Image(); i.src = src; K.imgs[src] = i; } return K.imgs[src]; };
  const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // ----- estado
  function lload(){ let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} d = d && typeof d === 'object' ? d : {}; if (d.day !== today()) Object.assign(d, { day: today(), runs: 0 }); d.best = d.best || 0; d.clears = d.clears || 0; return d; }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  async function load(){
    K.st = null;
    if (online()) { try { K.st = one(await Rank.rpc('pokehub_dungeon_state', ids())); } catch (e) { console.warn('masmorra', e.message); K.st = null; } }
    if (!K.st) { const d = lload(); K.st = { local: true, runs_today: d.runs, day_limit: 2, best_floor: d.best, clears: d.clears }; }
    hud();
  }
  function hud(){
    const s = K.st || { runs_today: 0, day_limit: 2, best_floor: 0, clears: 0 };
    $('#mzday').textContent = `HOJE ${s.runs_today}/${s.day_limit}`;
    $('#mzbest').innerHTML = `Tesouros <b>${s.clears || 0}</b>`;
  }

  // ----- saguão: escolher o explorador no PC
  const picked = () => (Safari.catches || []).find(c => c.id === K.pick);
  function team(){
    const all = (Safari.catches || []).filter(monFinder(K.q));
    all.sort((a, b) => (b.level || 5) - (a.level || 5) || a.species - b.species);
    // v105: a busca alcança o PC inteiro; quem está escolhido aparece sempre
    const l = all.slice(0, 24), c = !K.q && picked(); if (c && !l.includes(c)) l.unshift(c);
    return l;
  }
  const cards = list => list.length ? list.map(c => `<button type="button" class="mz-mon${c.id === K.pick ? ' on' : ''}" data-pick="${c.id}" aria-pressed="${c.id === K.pick}">
        <img src="${ICON(c.species)}" alt=""><b>${esc(c.nickname || nm(c.species))}</b><small>Nv ${c.level || 5}</small></button>`).join('') : '<p class="ki-none">Nenhum Pokémon com esse nome.</p>';
  function lobby(){
    K.phase = 'lobby';
    const s = K.st, left = s.day_limit - s.runs_today, list = team();
    if (!picked()) K.pick = (list[0] || (Safari.catches || [])[0] || {}).id;
    body().innerHTML = `<div class="mz-lobby">
      <section class="mz-gate"><div class="mz-gate-art" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="mz-gate-txt"><h3>Masmorra Misteriosa</h3>
        <p>Escolha um Pokémon do PC para explorar <b>5 andares</b> que mudam a cada expedição. Cada passo é um turno: os Pokémon selvagens andam junto com você e a <b>barriga</b> vai esvaziando. Junte moedas, frutas e maçãs e ache a escada. No fim do 5º andar está o <b>tesouro</b>!</p>
        <button type="button" class="btn primary" id="mzstart" ${left > 0 && K.pick ? '' : 'disabled'}>${!K.pick ? 'Capture um Pokémon primeiro' : left > 0 ? 'ENTRAR NA MASMORRA' : 'As expedições de hoje acabaram'}</button>
        <small>${left > 0 ? `${falt(left)} ${left} expediç${left === 1 ? 'ão' : 'ões'} hoje. Recorde: ${s.best_floor || 0}º andar.` : 'Volte amanhã: são 2 por dia.'}</small></div></section>
      <section class="mz-pick"><h3>EXPLORADOR</h3>${K.pick ? `<input type="search" class="ki-q" id="mzq" placeholder="Buscar Pokémon" maxlength="16" value="${esc(K.q || '')}" autocomplete="off" spellcheck="false" autocapitalize="off" aria-label="Buscar Pokémon do PC"><div class="mz-team" id="mzteam">${cards(list)}</div>` : '<p class="mz-empty">Seu PC está vazio. Vá até a Captura e volte aqui!</p>'}
        <p class="mz-tip">Nível alto aguenta mais golpes e bate mais forte. Se achar o tesouro, o explorador ganha +1 nível.</p></section></div>`;
    say(s.local ? 'Sem conexão: dá para jogar e ganhar PokéMoedas, mas o prêmio completo precisa da conta conectada.' : '');
  }

  // ----- gerar o andar
  function genFloor(r, f){
    const R = rng(r.seed + f * 7919), ri = (a, b) => a + Math.floor(R() * (b - a + 1));
    const map = new Uint8Array(MW * MH), rooms = [];   // 0 parede, 1 chão
    for (let tries = 0; rooms.length < 7 && tries < 200; tries++) {
      const w = ri(4, 8), h = ri(3, 5), x = ri(1, MW - w - 2), y = ri(1, MH - h - 2);
      if (rooms.some(o => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 2 && y + h + 2 > o.y)) continue;
      rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
    }
    rooms.sort((a, b) => a.cx - b.cx);
    for (const o of rooms) for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) map[(o.y + j) * MW + o.x + i] = 1;
    const dig = (x, y) => { map[y * MW + x] = 1; };
    for (let k = 1; k < rooms.length; k++) {
      const a = rooms[k - 1], b = rooms[k]; let x = a.cx, y = a.cy;
      const hFirst = R() < .5;
      if (hFirst) { while (x !== b.cx) { dig(x, y); x += Math.sign(b.cx - x); } while (y !== b.cy) { dig(x, y); y += Math.sign(b.cy - y); } }
      else { while (y !== b.cy) { dig(x, y); y += Math.sign(b.cy - y); } while (x !== b.cx) { dig(x, y); x += Math.sign(b.cx - x); } }
      dig(x, y);
    }
    const used = new Set(), cell = o => { for (let t = 0; t < 40; t++) { const x = ri(o.x, o.x + o.w - 1), y = ri(o.y, o.y + o.h - 1), k = y * MW + x; if (!used.has(k)) { used.add(k); return { x, y }; } } return null; };
    const start = cell(rooms[0]), stairs = cell(rooms[rooms.length - 1]);
    const foes = [], items = [];
    const nFoes = 2 + f, pool = POOL[f - 1];
    for (let i = 0; i < nFoes; i++) {
      const p = cell(rooms[1 + Math.floor(R() * (rooms.length - 1))]); if (!p) continue;
      const hp = 7 + f * 3;
      foes.push({ ...p, sp: pool[Math.floor(R() * pool.length)], hp, max: hp, atk: 1 + f, awake: false, hit: 0 });
    }
    const nItems = 5 + ri(0, 2);
    for (let i = 0; i < nItems; i++) {
      const p = cell(rooms[Math.floor(R() * rooms.length)]); if (!p) continue;
      const q = R(), k = q < .4 ? 'coin' : q < .65 ? 'berry' : q < .9 ? 'apple' : 'rope';
      items.push({ ...p, k, v: k === 'coin' ? ri(4, 9) : 0 });
    }
    return { map, rooms, start, stairs, foes, items, seen: new Uint8Array(MW * MH), theme: THEMES[f - 1] };
  }

  // ----- a expedição
  async function start(){
    if (K.busy || K.phase !== 'lobby') return;
    const c = (Safari.catches || []).find(x => x.id === K.pick); if (!c) return;
    K.busy = true; $('#mzstart').disabled = true;
    try {
      let seed;
      if (!K.st.local) {
        try { const r = one(await Rank.rpc('pokehub_dungeon_start', { ...ids(), p_catch: c.id })); K.st = r; seed = r.seed; hud(); }
        catch (e) { Music.fx('nope'); say(/limite/.test(e.message) ? 'As expedições de hoje acabaram. Volte amanhã!' : 'Sem conexão com o servidor. Tente de novo.'); $('#mzstart').disabled = false; return; }
      } else { const d = lload(); d.runs++; lsave(d); K.st.runs_today = d.runs; hud(); seed = Math.floor(Math.random() * 2e9); }
      const lv = c.level || 5, max = 24 + Math.floor(lv / 2);
      K.run = { seed, c, sp: c.species, shiny: !!c.shiny, lv, hp: max, max, atk: 4 + Math.floor(lv / 8), belly: 100, turn: 0, coins: 0, floor: 0,
        bag: { berry: 1, apple: 1, rope: 0 }, wall0: Date.now(), dir: 1, log: [], busy: false, done: false, fx: [] };
      K.phase = 'play'; Music.fx('pop');
      arena(); nextFloor();
    } finally { K.busy = false; }
  }
  function nextFloor(){
    const r = K.run; r.floor++;
    r.F = genFloor(r, r.floor); r.x = r.F.start.x; r.y = r.F.start.y;
    reveal(); Music.fx('item');
    const t = $('#mzfloor'); if (t) { t.textContent = `${r.floor}º ANDAR · ${r.F.theme.n}`; t.classList.remove('in'); void t.offsetWidth; t.classList.add('in'); }
    log(`Você chegou ao <b>${r.floor}º andar</b>.${r.floor === FLOORS ? ' O tesouro está perto da escada!' : ''}`);
    paint();
  }
  function arena(){
    body().innerHTML = `<div class="mz-play">
      <div class="mz-stats" id="mzstats"></div>
      <div class="mz-stage"><canvas id="mzcv" class="mz-cv" width="${VW * TS * SCALE}" height="${VH * TS * SCALE}" aria-label="Masmorra: use as setas para andar"></canvas>
        <div class="mz-floor" id="mzfloor" aria-hidden="true"></div></div>
      <div class="mz-ctl">
        <div class="mz-pad" role="group" aria-label="Andar">${[[-1, -1, '↖'], [0, -1, '↑'], [1, -1, '↗'], [-1, 0, '←'], [0, 0, '•'], [1, 0, '→'], [-1, 1, '↙'], [0, 1, '↓'], [1, 1, '↘']]
          .map(([dx, dy, a]) => `<button type="button" data-mv="${dx},${dy}" aria-label="${dx || dy ? 'Andar ' + a : 'Esperar 1 turno'}">${a}</button>`).join('')}</div>
        <div class="mz-bag" id="mzbag"></div>
      </div>
      <div class="mz-end"><button type="button" class="btn" id="mzstop">Sair da masmorra</button></div></div>`;
  }
  function stats(){
    const r = K.run, el = $('#mzstats'); if (!r || !el) return;
    el.innerHTML = `<span class="mz-who"><img src="${ICON(r.sp)}" alt="">${esc(r.c.nickname || nm(r.sp))} <small>Nv ${r.lv}</small></span>
      <span class="mz-bar hp${r.hp <= r.max * .3 ? ' low' : ''}"><b>VIDA</b><i><u style="width:${r.hp / r.max * 100}%"></u></i><small class="num">${r.hp}/${r.max}</small></span>
      <span class="mz-bar belly${r.belly <= 20 ? ' low' : ''}"><b>BARRIGA</b><i><u style="width:${r.belly}%"></u></i><small class="num">${r.belly}</small></span>
      <span class="mz-coins"><i class="coin" aria-hidden="true"></i> <b class="num">${r.coins}</b></span>
      <span class="mz-fl">${r.floor}/${FLOORS}</span>`;
    $('#mzbag').innerHTML = Object.entries(ITEMS).map(([k, t]) => `<button type="button" class="mz-it" data-use="${k}" ${r.bag[k] ? '' : 'disabled'} title="${t.d}">
      <img src="${ITEM(k === 'berry' ? 'oran-berry' : k === 'apple' ? 'sweet-apple' : 'escape-rope')}" alt=""><span><b>${t.n} ×${r.bag[k]}</b><small>${t.d}</small></span></button>`).join('');
  }
  function log(t){ say(t); }

  // ----- turnos
  const floorAt = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH && K.run.F.map[y * MW + x] === 1;
  const foeAt = (x, y) => K.run.F.foes.find(o => o.hp > 0 && o.x === x && o.y === y);
  function reveal(){
    const r = K.run, F = r.F, room = F.rooms.find(o => r.x >= o.x && r.x < o.x + o.w && r.y >= o.y && r.y < o.y + o.h);
    const mark = (x, y) => { if (x >= 0 && y >= 0 && x < MW && y < MH) F.seen[y * MW + x] = 1; };
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) mark(r.x + i, r.y + j);
    if (room) for (let j = -1; j <= room.h; j++) for (let i = -1; i <= room.w; i++) mark(room.x + i, room.y + j);
  }
  function act(dx, dy){
    const r = K.run; if (!r || K.phase !== 'play' || r.busy || r.done) return;
    if (dx || dy) r.dir = dx > 0 ? 1 : dx < 0 ? -1 : r.dir;
    const nx = r.x + dx, ny = r.y + dy;
    if (dx || dy) {
      const foe = foeAt(nx, ny);
      if (foe) attack(foe);
      else {
        if (!floorAt(nx, ny)) return;
        if (dx && dy && (!floorAt(r.x + dx, r.y) || !floorAt(r.x, r.y + dy))) return;   // não corta quina de parede
        r.x = nx; r.y = ny; reveal(); pickup();
        if (r.x === r.F.stairs.x && r.y === r.F.stairs.y) { endTurn(); if (!r.done) stairs(); return; }
      }
    }
    endTurn();
  }
  function attack(foe){
    const r = K.run, dmg = r.atk + Math.floor(Math.random() * 3);
    foe.hp -= dmg; foe.awake = true; foe.hit = 1; Music.blip(300, .04);
    r.fx.push({ x: foe.x, y: foe.y, t: `-${dmg}`, c: '#fff', life: 1 });
    if (foe.hp <= 0) {
      log(`${esc(nm(foe.sp))} desmaiou!`); Music.fx('catch');
      if (Math.random() < .5) { r.F.items.push({ x: foe.x, y: foe.y, k: 'coin', v: 3 + r.floor }); }
    } else log(`Você atacou ${esc(nm(foe.sp))}: ${dmg} de dano.`);
  }
  function endTurn(){
    const r = K.run; r.turn++;
    if (r.turn % 2 === 0) r.belly = Math.max(0, r.belly - 1);
    if (r.belly > 0 && r.turn % 4 === 0 && r.hp < r.max) r.hp++;
    if (r.belly === 0) { r.hp--; if (r.turn % 4 === 0) log('Sua barriga está vazia! Coma uma maçã.'); }
    // Pokémon selvagens: acordam quando você chega perto, seguem e atacam ao lado
    for (const o of r.F.foes) {
      if (o.hp <= 0) continue;
      o.hit = 0;
      const d = Math.max(Math.abs(o.x - r.x), Math.abs(o.y - r.y));
      if (!o.awake && d <= 4) o.awake = true;
      if (d === 1) {
        const dmg = Math.max(1, o.atk + Math.floor(Math.random() * 3) - Math.floor(r.lv / 20));
        r.hp -= dmg; r.fx.push({ x: r.x, y: r.y, t: `-${dmg}`, c: '#ff8a8a', life: 1 }); Music.blip(180, .05);
        log(`${esc(nm(o.sp))} atacou: ${dmg} de dano.`);
      } else if (o.awake && d <= 8) step(o, Math.sign(r.x - o.x), Math.sign(r.y - o.y));
      else if (Math.random() < .35) step(o, Math.floor(Math.random() * 3) - 1, Math.floor(Math.random() * 3) - 1);
    }
    if (r.hp <= 0) { r.hp = 0; paint(); return lose('faint'); }
    paint();
  }
  function step(o, dx, dy){
    const r = K.run, ok = (x, y) => floorAt(x, y) && !foeAt(x, y) && !(x === r.x && y === r.y);
    const tries = [[dx, dy], [dx, 0], [0, dy]];
    for (const [a, b] of tries) { if (!a && !b) continue; if (ok(o.x + a, o.y + b) && (!a || !b || (floorAt(o.x + a, o.y) && floorAt(o.x, o.y + b)))) { o.x += a; o.y += b; return; } }
  }
  function pickup(){
    const r = K.run, i = r.F.items.findIndex(it => it.x === r.x && it.y === r.y); if (i < 0) return;
    const it = r.F.items.splice(i, 1)[0];
    if (it.k === 'coin') { r.coins += it.v; log(`Você pegou <b>${it.v} PokéMoedas</b>.`); Music.blip(990, .04); }
    else { r.bag[it.k]++; log(`Você pegou: <b>${ITEMS[it.k].n}</b>.`); Music.fx('item'); }
  }
  function use(k){
    const r = K.run; if (!r || K.phase !== 'play' || r.done || !r.bag[k]) return;
    // sem efeito = não gasta o item nem o turno
    const full = k === 'berry' && r.hp >= r.max ? 'A vida já está cheia. A Fruta Oran ficou guardada.' : k === 'apple' && r.belly >= 100 ? 'A barriga já está cheia. A maçã ficou guardada.' : '';
    if (full) { log(full); Music.fx('nope'); return; }
    r.bag[k]--;
    if (k === 'berry') { const h = Math.min(15, r.max - r.hp); r.hp += h; log(`Fruta Oran: +${h} de vida.`); }
    if (k === 'apple') { const b = Math.min(50, 100 - r.belly); r.belly += b; log(`Maçã: barriga +${b}.`); }
    if (k === 'rope') { r.x = r.F.stairs.x; r.y = r.F.stairs.y; reveal(); log('A corda levou você até a escada!'); Music.fx('item'); stairs(); return; }
    Music.fx('item'); endTurn();
  }
  function stairs(){
    const r = K.run;
    if (r.floor >= FLOORS) return win();
    r.busy = true; Music.fx('pop');
    setTimeout(() => { if (K.run !== r) return; r.busy = false; nextFloor(); }, 450);
    say('Descendo a escada...');
  }

  // ----- desenho (24 px por casa, escala inteira 3x)
  function paint(){
    stats(); draw();
  }
  function draw(){
    const r = K.run, cv = $('#mzcv'); if (!r || !cv) return;
    const c = cv.getContext('2d'), F = r.F, T = F.theme;
    c.setTransform(SCALE, 0, 0, SCALE, 0, 0); c.imageSmoothingEnabled = false;
    c.fillStyle = '#0a0a14'; c.fillRect(0, 0, VW * TS, VH * TS);
    const ox = r.x - (VW >> 1), oy = r.y - (VH >> 1);
    for (let j = 0; j < VH; j++) for (let i = 0; i < VW; i++) {
      const x = ox + i, y = oy + j, px = i * TS, py = j * TS;
      if (x < 0 || y < 0 || x >= MW || y >= MH || !F.seen[y * MW + x]) continue;
      if (F.map[y * MW + x]) {
        c.fillStyle = T.f; c.fillRect(px, py, TS, TS);
        const h = (x * 73856093 ^ y * 19349663) >>> 0;   // pedrinhas fixas em cada casa
        c.fillStyle = T.g; c.fillRect(px + (h % 9) * 2, py + ((h >> 4) % 9) * 2, 4, 2); c.fillRect(px + ((h >> 8) % 9) * 2 + 2, py + ((h >> 12) % 9) * 2 + 4, 2, 2);
        c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(px, py, TS, 1); c.fillRect(px, py, 1, TS);
      } else {
        const edge = floorAt(x, y + 1) || floorAt(x, y - 1) || floorAt(x + 1, y) || floorAt(x - 1, y) || floorAt(x + 1, y + 1) || floorAt(x - 1, y + 1) || floorAt(x + 1, y - 1) || floorAt(x - 1, y - 1);
        c.fillStyle = edge ? T.w : '#07060c'; c.fillRect(px, py, TS, TS);
        if (edge) { c.fillStyle = 'rgba(0,0,0,.35)'; for (let k = 0; k < TS; k += 6) c.fillRect(px, py + k, TS, 1); for (let k = (y % 2) * 6; k < TS; k += 12) c.fillRect(px + k, py, 1, TS); }
        if (floorAt(x, y + 1)) { c.fillStyle = T.t; c.fillRect(px, py + TS - 8, TS, 8); c.fillStyle = 'rgba(0,0,0,.3)'; for (let k = (x % 2) * 4; k < TS; k += 8) c.fillRect(px + k, py + TS - 8, 1, 8); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(px, py + TS - 1, TS, 1); }
      }
    }
    const inView = (x, y) => x >= ox && y >= oy && x < ox + VW && y < oy + VH && F.seen[y * MW + x];
    // escada
    if (inView(F.stairs.x, F.stairs.y)) {
      const px = (F.stairs.x - ox) * TS, py = (F.stairs.y - oy) * TS;
      if (r.floor >= FLOORS) { chest(c, px, py); }
      else { c.fillStyle = '#1a1a1a'; c.fillRect(px + 3, py + 3, 18, 18); c.fillStyle = '#c9c2b0'; for (let k = 0; k < 4; k++) c.fillRect(px + 4 + k * 2, py + 5 + k * 4, 16 - k * 4, 3); }
    }
    // itens
    for (const it of F.items) if (inView(it.x, it.y)) {
      const px = (it.x - ox) * TS, py = (it.y - oy) * TS;
      if (it.k === 'coin') coin(c, px + 6, py + 6);
      else { const im = img(ITEM(it.k === 'berry' ? 'oran-berry' : it.k === 'apple' ? 'sweet-apple' : 'escape-rope')); if (im && im.complete && im.naturalWidth) { const s = im.naturalWidth > 32 ? 24 : im.naturalWidth >= 30 ? 30 : im.naturalWidth; c.drawImage(im, px + (TS - s) / 2, py + (TS - s) / 2, s, s); } }
    }
    // Pokémon (ícones 40x30 em tamanho real, pés na base da casa)
    const mon = (sp, x, y, flip, hit, sh) => {
      const im = img(ICON(sp)), px = (x - ox) * TS, py = (y - oy) * TS;
      c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(px + 5, py + TS - 4, TS - 10, 3);
      if (!im || !im.complete || !im.naturalWidth) { c.fillStyle = '#fff'; c.fillRect(px + 8, py + 8, 8, 8); return; }
      const w = im.naturalWidth > 40 ? 40 : im.naturalWidth, h = im.naturalWidth > 40 ? 40 : im.naturalHeight;
      c.save(); if (hit) c.globalAlpha = .55;
      if (flip) { c.translate(px * 2 + TS, 0); c.scale(-1, 1); }
      c.drawImage(im, px + (TS - w) / 2, py + TS - h - 1, w, h); c.restore();
    };
    for (const o of F.foes) if (o.hp > 0 && inView(o.x, o.y)) mon(o.sp, o.x, o.y, o.x < r.x, o.hit);
    mon(r.sp, r.x, r.y, r.dir > 0, 0, r.shiny);
    // números de dano
    c.font = '800 9px Nunito, sans-serif'; c.textAlign = 'center';
    for (const f of r.fx) { const px = (f.x - ox) * TS + TS / 2, py = (f.y - oy) * TS - 2; c.fillStyle = '#000'; c.fillText(f.t, px + 1, py + 1); c.fillStyle = f.c; c.fillText(f.t, px, py); }
    r.fx = r.fx.filter(f => (f.life -= .5) > 0);
  }
  function coin(c, x, y){ c.fillStyle = '#7a5200'; c.fillRect(x + 2, y, 8, 12); c.fillRect(x, y + 2, 12, 8); c.fillStyle = '#ffd34d'; c.fillRect(x + 2, y + 1, 8, 10); c.fillRect(x + 1, y + 2, 10, 8); c.fillStyle = '#fff3b0'; c.fillRect(x + 3, y + 3, 2, 4); }
  function chest(c, x, y){
    c.fillStyle = '#1a1a1a'; c.fillRect(x + 2, y + 5, 20, 16); c.fillStyle = '#b5652a'; c.fillRect(x + 3, y + 6, 18, 14);
    c.fillStyle = '#7a3f16'; c.fillRect(x + 3, y + 11, 18, 2); c.fillStyle = '#ffd34d'; c.fillRect(x + 10, y + 10, 4, 5); c.fillRect(x + 3, y + 6, 2, 14); c.fillRect(x + 19, y + 6, 2, 14);
  }

  // ----- fim
  function win(){
    const r = K.run; r.done = true; K.phase = 'judge';
    Music.fx('catch'); log('<b>Você achou o tesouro da masmorra!</b>');
    finish(true);
  }
  function lose(why){
    const r = K.run; if (!r || r.done) return; r.done = true; K.phase = 'judge';
    log(why === 'stop' ? 'Você saiu da masmorra.' : `<b>${esc(r.c.nickname || nm(r.sp))} desmaiou!</b> Você volta para a entrada com metade das moedas.`);
    Music.fx(why === 'stop' ? 'pop' : 'nope'); finish(false);
  }
  async function finish(clear){
    const r = K.run; if (!r || r.ended) return; r.ended = true;
    const stop = $('#mzstop'); if (stop) stop.disabled = true;
    const fl = clear ? FLOORS : r.floor, found = Math.min(r.coins, 45 * fl);
    const wait = 15 * fl * 1000 + 300 - (Date.now() - r.wall0);
    if (wait > 0) { say((clear ? '<b>Você achou o tesouro!</b> ' : '') + 'Saindo da masmorra...'); await new Promise(z => setTimeout(z, wait)); }
    if (K.run !== r) return;
    let res = null;
    if (!K.st.local) { res = await Market.settle('pokehub_dungeon_end', { p_floor: fl, p_coins: found, p_clear: !!clear }); if (!res.lost) K.st = res; }
    if (!res) {
      const c = clear ? found + 150 : Math.floor(found / 2); if (c) Market.credit(c, null);
      if (K.st.local) { const d = lload(); d.best = Math.max(d.best, fl); if (clear) d.clears++; lsave(d); K.st.best_floor = d.best; K.st.clears = d.clears; }
      res = { clear: !!clear, floor: fl, found, coins_gained: c, local: true };
    } else {
      if (res.coins_gained) Market.credit(res.coins_gained, res.coins);
      if (res.clear) try { await Safari.load(); } catch (e) {}
    }
    hud(); result(res, r);
  }
  function result(res, r){
    K.phase = 'result';
    const why = res.note || (res.reason === 'rapido' ? 'Expedição rápida demais: não valeu.' : res.reason === 'sem_expedicao' ? 'Esta expedição não estava mais aberta no servidor.' : '');
    Pop.open('mzres', `<h2 class="rw-h">${res.clear ? 'TESOURO ENCONTRADO!' : 'FIM DA EXPEDIÇÃO'}</h2>
      <div class="mz-res"><img src="${ICON(r.sp)}" alt="">${res.clear ? '<span class="mz-chest" aria-hidden="true"></span>' : ''}</div>
      <p class="rw-sub">${why || (res.clear ? `${esc(r.c.nickname || nm(r.sp))} passou pelos 5 andares${res.local ? '' : ` e subiu para o nível ${res.level || r.lv + 1}`}!` : `Você chegou ao ${res.floor}º andar e juntou ${res.found} PokéMoedas.`)}</p>
      ${!why ? `<ul class="mz-got">${res.coins_gained ? `<li><i class="coin" aria-hidden="true"></i> +${res.coins_gained} PokéMoedas${res.clear ? ' (com o bônus de 150 do tesouro)' : ' (metade do que juntou)'}</li>` : ''}
        ${res.clear && !res.local ? '<li>+2 Ultra Balls</li><li>+1 nível para o explorador</li>' : ''}</ul>` : ''}`, 'Resultado da Masmorra');
    if (res.clear && typeof FX !== 'undefined' && FX.confetti) try { FX.confetti(); } catch (e) {}
    K.run = null; lobby();
  }

  // ----- eventos
  $('#mzbody').addEventListener('click', e => {
    const t = e.target;
    const pk = t.closest('[data-pick]'); if (pk) { K.pick = +pk.dataset.pick; document.querySelectorAll('.mz-mon').forEach(b => { const on = +b.dataset.pick === K.pick; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); Music.blip(990, .03); return; }
    if (t.closest('#mzstart')) { start(); return; }
    const mv = t.closest('[data-mv]'); if (mv) { const [dx, dy] = mv.dataset.mv.split(',').map(Number); act(dx, dy); return; }
    const us = t.closest('[data-use]'); if (us && !us.disabled) { use(us.dataset.use); return; }
    if (t.closest('#mzstop') && K.phase === 'play') { const r = K.run; Quit.ask('Sair da masmorra?', 'A ida de hoje já foi gasta. Saindo agora, você leva metade das moedas que achou.', 'Sair da masmorra', () => { if (K.run === r && K.phase === 'play') lose('stop'); }); return; }
    if (t.closest('#mzcv') && K.phase === 'play') {   // tocar perto do explorador anda naquela direção
      const b = $('#mzcv').getBoundingClientRect(), cx = (e.clientX - b.left) / b.width * VW, cy = (e.clientY - b.top) / b.height * VH;
      const dx = cx - (VW >> 1) - .5, dy = cy - (VH >> 1) - .5;
      if (Math.abs(dx) < .5 && Math.abs(dy) < .5) return act(0, 0);
      const a = Math.atan2(dy, dx), k = Math.round(a / (Math.PI / 4));
      act(Math.round(Math.cos(k * Math.PI / 4)), Math.round(Math.sin(k * Math.PI / 4)));
    }
  });
  $('#mzbody').addEventListener('input', e => { if (e.target.id !== 'mzq') return; K.q = e.target.value; $('#mzteam').innerHTML = cards(team()); });
  const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1], ' ': [0, 0] };
  addEventListener('keydown', e => {
    if (!K.active || K.phase !== 'play' || Pop.el || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
    const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k) return;
    e.preventDefault(); act(k[0], k[1]);
  });
  async function enter(){
    K.active = true;
    if (K.phase === 'play' || K.phase === 'judge') return;
    body().innerHTML = '<div class="rnote">Acendendo a tocha...</div>';
    await Promise.all([Safari.loaded ? null : Safari.load(), load()]);
    if (K.active && K.phase === 'lobby') lobby();
  }
  function leave(){
    if (!K.active) return; K.active = false;
    if (K.phase === 'play') { K.run = null; K.phase = 'lobby'; say('A expedição foi abandonada.'); }
  }
  Rank.onProfile(() => { K.st = null; K.run = null; K.phase = 'lobby'; K.pick = null; });
  return { enter, leave, load, get phase(){ return K.phase; }, _k: K, act, use };
})();
