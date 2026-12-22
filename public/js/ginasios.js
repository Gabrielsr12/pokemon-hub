// ---------- Ginásios (modo da Batalha de cartas) e Ovo diário
const pixTxt = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
const GYMS = [
  { t: 'rock',     city: 'Vila Pedregal', leader: 'Tito',   badge: 'Rocha',  col: '#b8a038', spr: 'brock' },
  { t: 'water',    city: 'Porto Maré',    leader: 'Marina', f: 1, badge: 'Onda',   col: '#4f8be8', spr: 'misty' },
  { t: 'electric', city: 'Usina Faísca',  leader: 'Volt',   badge: 'Raio',   col: '#f5c518', spr: 'ltsurge' },
  { t: 'grass',    city: 'Jardim Verde',  leader: 'Flora', f: 1,  badge: 'Folha',  col: '#5cbc47', spr: 'erika' },
  { t: 'poison',   city: 'Pântano Roxo',  leader: 'Vesper', badge: 'Ferrão', col: '#a346b5', spr: 'koga' },
  { t: 'psychic',  city: 'Torre Astral',  leader: 'Íris', f: 1,   badge: 'Mente',  col: '#f0588a', spr: 'sabrina' },
  { t: 'fire',     city: 'Vulcão Brasa',  leader: 'Ígor',   badge: 'Chama',  col: '#f07b2a', spr: 'blaine' },
  { t: 'ground',   city: 'Deserto Duna',  leader: 'Saara', f: 1,  badge: 'Terra',  col: '#c99a52', spr: 'roxanne' }];
const BADGE_SHAPES = [
  '<polygon points="8,2 16,2 22,8 22,16 16,22 8,22 2,16 2,8"/>',
  '<polygon points="12,1 18,9 20,15 17,21 12,23 7,21 4,15 6,9"/>',
  '<polygon points="12,1 15,8 23,9 17,14 19,23 12,18 5,23 7,14 1,9 9,8"/>',
  '<polygon points="12,1 20,6 22,14 17,21 12,23 7,21 2,14 4,6"/>',
  '<polygon points="12,1 22,7 22,17 12,23 2,17 2,7"/>',
  '<circle cx="12" cy="12" r="11"/>',
  '<polygon points="12,1 16,7 21,11 20,18 15,23 9,23 4,18 3,11 8,8 10,12"/>',
  '<polygon points="12,1 23,22 1,22"/>'];
function badgeSvg(n, on){
  const g = GYMS[n - 1], c = on ? g.col : '#26305a', st = on ? '#1a1a1a' : '#3a4680';
  return `<svg viewBox="-1 -1 26 26" aria-hidden="true"><g fill="${c}" stroke="${st}" stroke-width="2" stroke-linejoin="round">${BADGE_SHAPES[n - 1]}</g>`
    + (on ? `<circle cx="12" cy="13" r="4" fill="rgba(0,0,0,.25)"/><circle cx="12" cy="13" r="2.4" fill="rgba(255,255,255,.55)"/><circle cx="8.5" cy="8" r="1.6" fill="#fff" opacity=".85"/>` : `<text x="12" y="16.5" text-anchor="middle" font-size="10" font-family="monospace" fill="#3a4680">?</text>`) + '</svg>';
}
// insígnia de verdade (PokeAPI/sprites/badges, na mesma ordem de tipos dos ginásios); o desenho antigo fica de reserva
function badgeArt(n, on){ return SPR.img(SPR.badge(n), { fb: badgeSvg(n, on), cls: 'bdg' + (on ? '' : ' off') }); }
const GYM_HOUSE = c => `<svg viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="9" width="20" height="13" fill="#1a1a1a"/><rect x="3" y="10" width="18" height="11" fill="#e8e3d0"/>
  <rect x="1" y="5" width="22" height="5" fill="#1a1a1a"/><rect x="2" y="6" width="20" height="3" fill="${c}"/><rect x="5" y="2" width="14" height="4" fill="#1a1a1a"/><rect x="6" y="3" width="12" height="2" fill="${c}"/>
  <rect x="10" y="14" width="4" height="7" fill="#1a1a1a"/><rect x="11" y="15" width="2" height="6" fill="#6d86bf"/><rect x="5" y="13" width="3" height="3" fill="#6d86bf"/><rect x="16" y="13" width="3" height="3" fill="#6d86bf"/></svg>`;
const HOME_ICO = `<svg viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="11" width="18" height="11" fill="#1a1a1a"/><rect x="4" y="12" width="16" height="9" fill="#f4f1e4"/><rect x="5" y="7" width="14" height="4" fill="#1a1a1a"/><rect x="8" y="4" width="8" height="3" fill="#1a1a1a"/><rect x="6" y="8" width="12" height="3" fill="#d6312b"/><rect x="9" y="5" width="6" height="2" fill="#d6312b"/><rect x="10" y="15" width="4" height="6" fill="#8a5a2b"/><rect x="5" y="14" width="3" height="3" fill="#6d86bf"/></svg>`;
const CUP_ICO = `<svg viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true"><rect x="5" y="2" width="14" height="10" fill="#1a1a1a"/><rect x="6" y="3" width="12" height="8" fill="#ffd34d"/><rect x="8" y="4" width="2" height="5" fill="#fff3b0"/><rect x="2" y="4" width="4" height="2" fill="#1a1a1a"/><rect x="2" y="6" width="2" height="3" fill="#1a1a1a"/><rect x="18" y="4" width="4" height="2" fill="#1a1a1a"/><rect x="20" y="6" width="2" height="3" fill="#1a1a1a"/><rect x="10" y="12" width="4" height="5" fill="#c99a1a"/><rect x="6" y="17" width="12" height="5" fill="#1a1a1a"/><rect x="7" y="18" width="10" height="3" fill="#d6312b"/></svg>`;

const Gym = (() => {
  const Y = { mode: 'free', won: new Map(), loaded: false, sel: null };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const lkey = () => 'pokehub-gyms:' + (Rank.me && Rank.me.id || 'local');
  const lload = () => { try { return JSON.parse(store.get(lkey()) || '{}') || {}; } catch (e) { return {}; } };
  const count = () => Y.won.size;
  const level = n => 45 + n;
  const prize = n => 100 + 50 * n;
  const isOpen = n => n <= count() + 1;

  async function load(){
    Y.won = new Map();
    if (!Rank.me) return;
    if (online()) {
      try { const rows = await Rank.api(`pokehub_badges?select=gym,won_at&profile_id=eq.${Rank.me.id}`) || []; for (const r of rows) Y.won.set(r.gym, r.won_at); }
      catch (e) { console.warn('ginasios', e.message); }
    } else { const d = lload(); for (const k of Object.keys(d)) Y.won.set(+k, d[k]); }
    Y.loaded = true; paint();
  }
  function paint(){
    $('#bmgymn').textContent = `${count()}/8`;
    try { Rank.drawChip(); } catch (e) {}
    if (!$('#gymmap').hidden) drawMap();
  }
  // 8 insígnias pequenas para o perfil
  const mini = () => `<span class="pbadges" title="${count()} de 8 insígnias" aria-label="${count()} de 8 insígnias">${GYMS.map((g, i) => `<i class="${Y.won.has(i + 1) ? 'on' : ''}">${badgeArt(i + 1, Y.won.has(i + 1))}</i>`).join('')}</span>`;

  // time do líder: 5 Pokémon do tipo do ginásio, mais fortes a cada ginásio
  function team(n, exclude){
    const T = GYMS[n - 1].t, tot = r => r[4].reduce((a, b) => a + b, 0);
    let pool = S.index.filter(r => !r[6].includes('F') && S.front[r[0]] && r[3].includes(T) && !exclude.has(r[0])).sort((a, b) => tot(a) - tot(b));
    const start = Math.floor((n - 1) / 7 * 0.6 * pool.length), size = Math.max(8, Math.ceil(pool.length * 0.4));
    pool = pool.slice(Math.min(start, Math.max(0, pool.length - size)), start + size);
    const out = new Set(); while (out.size < 5 && out.size < pool.length) out.add(pool[Math.floor(Math.random() * pool.length)][0]);
    return [...out];
  }
  // sua mão: 5 cartas aleatórias, pelo menos 2 com vantagem de tipo contra o líder
  function hand(g){
    const strong = MAIN_TYPES.filter(t => (S.dict.chart[t]?.[g.t] ?? 1) > 1);
    const base = S.index.filter(r => !r[6].includes('F') && S.front[r[0]]);
    const adv = base.filter(r => r[3].some(t => strong.includes(t)) && !r[3].includes(g.t));
    const out = new Set(); while (out.size < 2) out.add(adv[Math.floor(Math.random() * adv.length)][0]);
    while (out.size < 5) out.add(base[Math.floor(Math.random() * base.length)][0]);
    return [...out].sort(() => Math.random() - .5);
  }
  function serverStart(n){
    Y.startAt = Date.now();
    if (online()) Rank.rpc('pokehub_gym_start', { ...ids(), p_gym: n }).catch(e => console.warn('ginasio', e.message));
    else { const d = lload(); d._run = { n, at: Date.now() }; store.set(lkey(), JSON.stringify(d)); }
  }
  // vitória: o servidor decide se dá a insígnia; devolve o HTML do prêmio
  async function won(n){
    const g = GYMS[n - 1]; let r;
    // o servidor exige 20 s de partida: numa vitória muito rápida espera o resto antes de pedir a insígnia
    const left = 21000 - (Date.now() - (Y.startAt || 0)); if (left > 0) await new Promise(z => setTimeout(z, left));
    if (online()) {
      try { r = one(await Rank.rpc('pokehub_gym_win', { ...ids(), p_gym: n })); } catch (e) { console.warn('ginasio', e.message); return 'Sem conexão com o servidor. A insígnia não foi registrada: tente de novo.'; }
    } else {
      const d = lload(), run = d._run; delete d._run; let why = null;
      if (!run || run.n !== n) why = 'sem_partida'; else if (Date.now() - run.at < 20000) why = 'rapido';
      const isNew = !why && !d[n]; if (!why && !isNew) why = 'revanche';
      if (isNew) d[n] = new Date().toISOString();
      store.set(lkey(), JSON.stringify(d));
      r = { new_badge: isNew, gained: isNew ? prize(n) : 0, coins: null, reason: why };
    }
    if (r.new_badge) { Y.won.set(n, new Date().toISOString()); Y.sel = Math.min(9, count() + 1); Market.credit(r.gained, r.coins); Music.fx('catch'); }
    paint();
    if (r.new_badge) return `<span class="gymrew-badge">${badgeArt(n, true)}</span><b>INSIGNIA ${pixTxt(g.badge)}!</b><span>+${r.gained} PokéMoedas${count() >= 8 ? ' · Você venceu os 8 ginásios: a LIGA POKÉMON foi liberada no fim da estrada!' : n < 8 ? ` · O Ginásio ${n + 1} (${TYPE_PT[GYMS[n].t]}) foi liberado.` : ''}</span>`;
    return { revanche: `Revanche vencida! A Insígnia ${g.badge} já é sua (revanche não paga PokéMoedas).`,
             rapido: 'Vitória rápida demais: esta partida não valeu a insígnia. Tente de novo.',
             sem_partida: 'Esta partida não foi registrada no servidor. Volte ao mapa e desafie o líder de novo.' }[r.reason] || 'Sem insígnia desta vez.';
  }

  // ----- telas: partida livre x mapa
  function tabs(){ $('#bmenu').setAttribute('aria-selected', Y.mode === 'menu'); $('#bmfree').setAttribute('aria-selected', Y.mode === 'free'); $('#bmgym').setAttribute('aria-selected', Y.mode === 'gym'); $('#bmduel').setAttribute('aria-selected', Y.mode === 'duel'); $('#bmtower').setAttribute('aria-selected', Y.mode === 'tower'); }
  function showBt(){ $('#arenamenu').hidden = true; $('#gymmap').hidden = true; $('#duelview').hidden = true; $('#towerview').hidden = true; $('#battleview .bt').hidden = false; }
  function showMap(){
    Y.mode = 'gym'; tabs();
    if (location.hash !== '#ginasios') { history.replaceState(null, '', '#ginasios'); }
    $('#arenamenu').hidden = true; $('#battleview .bt').hidden = true; $('#duelview').hidden = true; $('#towerview').hidden = true; $('#gymmap').hidden = false;
    if (!Y.sel || Y.sel > 9) Y.sel = Math.min(9, count() + 1);
    drawMap(); if (!Y.loaded) load();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  async function enter(){
    tabs();
    const playing = B.started && B.phase !== 'over' && !$('#battleview .bt').hidden;
    // v13: #arena abre o menu com todos os modos (a partida em andamento continua guardada em B)
    if (Y.mode === 'menu') { Arena.show(); return; }
    if (Y.mode === 'gym') {
      if ((B.gym || B.league) && playing) return;
      showMap(); return;
    }
    if (Y.mode === 'duel') {
      if (B.duel && playing) return;
      Duel.show(); return;
    }
    if (Y.mode === 'villain') {
      if (B.vil && playing) return;
      location.hash = B.vil && B.vil.story ? 'historia' : 'mapa'; return;
    }
    if (Y.mode === 'tower') {
      if (B.tower && playing) return;
      Tower.show(); return;
    }
    showBt();
    const stale = () => !B.started || B.gym || B.league || B.duel || B.tower || B.vil;
    // v12: confere de novo depois de esperar (dois toques seguidos iniciavam duas partidas ao mesmo tempo)
    if (stale()) { await whenIdle(); if (Y.mode !== 'free' || !stale()) return; B.gym = null; B.league = null; B.duel = null; B.tower = null; B.vil = null; newMatch(); }
  }
  async function challenge(n){
    if (!isOpen(n)) { Music.fx('nope'); return; }
    await whenIdle();
    B.gym = n; B.league = null; B.duel = null; B.tower = null; B.vil = null; Y.mode = 'gym'; tabs(); showBt(); beep(880, .08); setTimeout(() => beep(1320, .1), 90);
    newMatch();
  }
  $('#bmenu').addEventListener('click', () => { if (location.hash === '#arena') { Y.mode = 'menu'; enter(); } else location.hash = 'arena'; });
  $('#bmfree').addEventListener('click', () => { if (location.hash === '#batalha') { Y.mode = 'free'; enter(); } else location.hash = 'batalha'; });
  $('#bmgym').addEventListener('click', () => { if (location.hash === '#ginasios') { Y.mode = 'gym'; enter(); } else location.hash = 'ginasios'; });
  $('#bmduel').addEventListener('click', () => { if (location.hash === '#amigos') { Y.mode = 'duel'; enter(); } else location.hash = 'amigos'; });

  // ----- mapa: casa -> 8 ginásios -> Liga, numa estrada em zigue-zague
  function points(W){
    const wide = W >= 640, P = [];
    if (wide) {
      const H = 380, cx = c => W * (.1 + .2 * c);
      for (let i = 0; i < 5; i++) P.push([cx(i), H * .26]);
      for (let i = 0; i < 5; i++) P.push([cx(4 - i), H * .74]);
      return { P, H };
    }
    const row = 112, H = row * 5 + 16, L = W * .26, R = W * .74;
    for (let i = 0; i < 10; i++) { const r = Math.floor(i / 2), first = i % 2 === 0, ltr = r % 2 === 0; P.push([(first === ltr) ? L : R, 58 + r * row]); }
    return { P, H };
  }
  // trecho suave entre dois pontos (Catmull-Rom)
  function seg(P, i){
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    return `M${p1[0].toFixed(1)} ${p1[1].toFixed(1)}C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  function drawMap(){
    const box = $('#gymmapbox'); const W = box.clientWidth || 360; const { P, H } = points(W);
    const done = count(), here = Math.min(9, done + 1);   // índice do ponto onde o treinador está
    const all = P.slice(0, -1).map((_, i) => seg(P, i));
    // decoração: árvores e pedras longe da estrada
    let deco = '', k = 0;
    for (let y = 18; y < H - 10; y += 34) for (let x = 14; x < W - 10; x += 38) {
      k++; const h = Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1; if (h > .22) continue;
      const jx = x + (h * 97 % 1) * 18, jy = y + (h * 57 % 1) * 14;
      if (P.some(([px, py]) => Math.hypot(px - jx, py - jy) < 62)) continue;
      if (P.slice(0, -1).some((p, i) => { const q = P[i + 1]; for (let t = 0; t <= 1; t += .1) if (Math.hypot(p[0] + (q[0] - p[0]) * t - jx, p[1] + (q[1] - p[1]) * t - jy) < 30) return true; return false; })) continue;
      deco += h < .15 ? `<g transform="translate(${jx.toFixed(0)} ${jy.toFixed(0)})"><rect x="-2" y="4" width="4" height="7" fill="#5a3a1a"/><rect x="-8" y="-8" width="16" height="13" fill="#1a1a1a"/><rect x="-7" y="-7" width="14" height="11" fill="#2f7a34"/><rect x="-5" y="-6" width="5" height="3" fill="#57b04a"/></g>`
                      : `<g transform="translate(${jx.toFixed(0)} ${jy.toFixed(0)})"><rect x="-6" y="-3" width="12" height="7" fill="#1a1a1a"/><rect x="-5" y="-2" width="10" height="5" fill="#8b93a8"/><rect x="-4" y="-2" width="3" height="2" fill="#c3c9d8"/></g>`;
    }
    const svg = `<svg class="gym-road" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${deco}
      <path d="${all.join('')}" fill="none" stroke="#1a1a1a" stroke-width="24" stroke-linecap="round"/>
      <path d="${all.join('')}" fill="none" stroke="#e6cf8f" stroke-width="17" stroke-linecap="round"/>
      <path d="${all.join('')}" fill="none" stroke="#c9ad66" stroke-width="2" stroke-dasharray="2 9"/>
      ${here > 0 ? `<path d="${all.slice(0, here).join('')}" fill="none" stroke="#ffd34d" stroke-width="5" stroke-linecap="round" stroke-dasharray="10 8" class="gym-walked"/>` : ''}</svg>`;
    const node = (i) => {
      const [x, y] = P[i], st = `left:${(x / W * 100).toFixed(2)}%;top:${y.toFixed(0)}px`;
      if (i === 0) return `<div class="gnode home" style="${st}"><span class="gico">${HOME_ICO}</span><span class="gl">INICIO</span></div>`;
      if (i === 9) return `<button class="gnode cup${done >= 8 ? ' done' : ' lock'}${Y.sel === 9 ? ' sel' : ''}" data-gym="9" style="${st}" aria-label="Liga Pokémon${done >= 8 ? ', liberada' : ', bloqueada'}"><span class="gico">${CUP_ICO}</span>${done >= 8 ? '' : '<span class="glock" aria-hidden="true">🔒</span>'}<span class="gl">${League.titles ? `CAMPEAO x${League.titles}` : 'LIGA'}</span></button>`;
      const g = GYMS[i - 1], has = Y.won.has(i), open = isOpen(i), cls = has ? 'done' : open ? 'next' : 'lock';
      return `<button class="gnode ${cls}${Y.sel === i ? ' sel' : ''}" data-gym="${i}" style="${st};--c:${g.col}" aria-label="Ginásio ${i}, ${esc(g.city)}, tipo ${TYPE_PT[g.t]}${has ? ', insígnia ganha' : open ? ', próximo desafio' : ', bloqueado'}">
        <span class="gico">${has ? badgeArt(i, true) : GYM_HOUSE(open ? g.col : '#4a5580')}</span>${!has && !open ? '<span class="glock" aria-hidden="true">🔒</span>' : ''}<span class="gl">${i} ${pixTxt(g.city.split(' ').pop())}</span></button>`;
    };
    const me = Rank.me, [mx, my] = P[here];
    const av = me && (isTrainerAv(me.avatar) || S.front[me.avatar]) ? `<span class="gme" style="left:${(mx / W * 100).toFixed(2)}%;top:${my.toFixed(0)}px" role="img" aria-label="Você está aqui">${avatarImg(me.avatar)}</span>` : '';
    box.style.height = H + 'px';
    box.innerHTML = svg + P.map((_, i) => node(i)).join('') + av;
    $('#gymcount').textContent = `${done} / 8`;
    $('#gymbadges').innerHTML = GYMS.map((g, i) => { const has = Y.won.has(i + 1);
      return `<button class="gbadge${has ? ' on' : ''}" data-gym="${i + 1}" aria-label="Insígnia ${esc(g.badge)}${has ? '' : ' (ainda não ganha)'}">${badgeArt(i + 1, has)}<span>${has ? pixTxt(g.badge) : '???'}</span></button>`; }).join('');
    drawInfo();
  }
  function drawInfo(){
    $('#gyminfo').classList.toggle('lg', Y.sel === 9);
    if (Y.sel === 9) { League.info($('#gyminfo')); return; }
    const n = Y.sel, g = GYMS[n - 1], has = Y.won.has(n), open = isOpen(n);
    const when = has ? new Date(Y.won.get(n)).toLocaleDateString('pt-BR') : '';
    $('#gyminfo').innerHTML = `<div class="gi-badge" style="--c:${g.col}">${has ? badgeArt(n, true) : GYM_HOUSE(open ? g.col : '#4a5580')}</div>
      <div class="gi-leader${open ? '' : ' lock'}" style="--c:${g.col}">${SPR.trainerImg(g.spr, { alt: `Líder ${g.leader}` })}</div>
      <div class="gi-txt"><b>GINASIO ${n} · ${pixTxt(g.city)}</b>
        <span>Líder <strong>${esc(g.leader)}</strong> · ${typeTag(g.t)} · Pokémon nível ${level(n)}</span>
        <span>${has ? `Insígnia ${esc(g.badge)} conquistada em ${when}. Revanche livre, sem PokéMoedas.`
          : open ? `Prêmio: Insígnia ${esc(g.badge)} + ${prize(n)} PokéMoedas.` : `Bloqueado: vença o Ginásio ${n - 1} (${esc(GYMS[n - 2].city)}) para chegar aqui.`}</span></div>
      <button class="btn${open && !has ? ' primary' : ''}" id="gigo" ${open ? '' : 'disabled'}>${has ? 'Revanche' : open ? 'Desafiar' : 'Bloqueado'}</button>`;
    const b = $('#gigo'); if (b && open) b.addEventListener('click', () => challenge(n));
  }
  $('#gymmap').addEventListener('click', e => {
    const b = e.target.closest('[data-gym]'); if (!b) return;
    Y.sel = +b.dataset.gym; Music.blip(isOpen(Y.sel) ? 880 : 330, .05);
    document.querySelectorAll('#gymmapbox .gnode').forEach(x => x.classList.toggle('sel', +x.dataset.gym === Y.sel));
    drawInfo();
    if (matchMedia('(max-width:760px)').matches) $('#gyminfo').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
  });
  let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!$('#gymmap').hidden) drawMap(); }, 150); });
  Rank.onProfile(() => { load(); });
  if (Rank.me) setTimeout(load, 700);
  return { get mode(){ return Y.mode; }, set mode(v){ Y.mode = v; }, get count(){ return count(); }, isOpen, has: n => Y.won.has(n), select(n){ Y.sel = n; }, challenge, enter, showMap, showBt, tabs, load, mini, team, hand, level, serverStart, won, paint };
})();

