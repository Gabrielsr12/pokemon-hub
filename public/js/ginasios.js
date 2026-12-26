// ---------- Ginásios (modo da Batalha de cartas) e Ovo diário
const pixTxt = s => String(s).toUpperCase();
const GYMS = [
  { t: 'rock',     city: 'Vila Pedregal', leader: 'Tito',   badge: 'Rocha',  col: '#b8a038', spr: 'brock', ace: 95, q: 'Minha defesa é dura como pedra. Tente quebrar!' },
  { t: 'water',    city: 'Porto Maré',    leader: 'Marina', f: 1, badge: 'Onda',   col: '#4f8be8', spr: 'misty', ace: 121, q: 'A maré sempre volta. Você aguenta a próxima onda?' },
  { t: 'electric', city: 'Usina Faísca',  leader: 'Volt',   badge: 'Raio',   col: '#f5c518', spr: 'ltsurge', ace: 26, q: 'Pisque e você perde! Aqui tudo acontece num raio.' },
  { t: 'grass',    city: 'Jardim Verde',  leader: 'Flora', f: 1,  badge: 'Folha',  col: '#5cbc47', spr: 'erika', ace: 45, q: 'As flores mais bonitas também têm espinhos.' },
  { t: 'poison',   city: 'Pântano Roxo',  leader: 'Vesper', badge: 'Ferrão', col: '#a346b5', spr: 'koga', ace: 110, q: 'No meu pântano, cada passo cobra um preço.' },
  { t: 'psychic',  city: 'Torre Astral',  leader: 'Íris', f: 1,   badge: 'Mente',  col: '#f0588a', spr: 'sabrina', ace: 65, q: 'Eu já vi o fim desta luta. Quer conferir?' },
  { t: 'fire',     city: 'Vulcão Brasa',  leader: 'Ígor',   badge: 'Chama',  col: '#f07b2a', spr: 'blaine', ace: 59, q: 'O vulcão acordou. Espero que você goste de calor!' },
  { t: 'ground',   city: 'Deserto Duna',  leader: 'Saara', f: 1,  badge: 'Terra',  col: '#c99a52', spr: 'roxanne', ace: 464, q: 'O deserto já enterrou muitos desafiantes.' }];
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
const CUP_ICO = `<svg viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true"><rect x="5" y="2" width="14" height="10" fill="#1a1a1a"/><rect x="6" y="3" width="12" height="8" fill="#ffd34d"/><rect x="8" y="4" width="2" height="5" fill="#fff3b0"/><rect x="2" y="4" width="4" height="2" fill="#1a1a1a"/><rect x="2" y="6" width="2" height="3" fill="#1a1a1a"/><rect x="18" y="4" width="4" height="2" fill="#1a1a1a"/><rect x="20" y="6" width="2" height="3" fill="#1a1a1a"/><rect x="10" y="12" width="4" height="5" fill="#c99a1a"/><rect x="6" y="17" width="12" height="5" fill="#1a1a1a"/><rect x="7" y="18" width="10" height="3" fill="#d6312b"/></svg>`;

const Gym = (() => {
  const Y = { mode: 'free', won: new Map(), info: new Map(), loaded: false, sel: null };
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const lkey = () => 'pokehub-gyms:' + (Rank.me && Rank.me.id || 'local');
  const lload = () => { try { return JSON.parse(store.get(lkey()) || '{}') || {}; } catch (e) { return {}; } };
  const count = () => Y.won.size;
  const level = n => 45 + n;
  const prize = n => 100 + 50 * n;
  const again = n => 20 + 5 * n;   // v85: 1ª revanche vencida do dia em cada ginásio
  const isOpen = n => n <= count() + 1;
  const stars = n => (Y.info.get(n) || {}).stars || 0;
  const canPay = n => Y.won.has(n) && (Y.info.get(n) || {}).day !== today();
  const starTxt = n => `<span class="gn-st" role="img" aria-label="${n} de 3 estrelas">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
  const strongVs = t => MAIN_TYPES.filter(x => (S.dict && S.dict.chart[x]?.[t] || 1) > 1);

  async function load(){
    Y.won = new Map(); Y.info = new Map();
    if (!Rank.me) return;
    if (online()) {
      try { const rows = await Rank.api(`pokehub_badges?select=gym,won_at,stars,rematch_on&profile_id=eq.${Rank.me.id}`) || []; for (const r of rows) { Y.won.set(r.gym, r.won_at); Y.info.set(r.gym, { stars: r.stars, day: r.rematch_on }); } }
      catch (e) { console.warn('ginasios', e.message); }
    } else { const d = lload(); for (let n = 1; n <= 8; n++) if (d[n]) { Y.won.set(n, d[n]); Y.info.set(n, (d._info || {})[n] || {}); } }
    Y.loaded = true; if (!Y.picked) Y.sel = null; paint();
  }
  function paint(){
    $('#bmgymn').textContent = `${count()}/8`;
    try { Rank.drawChip(); } catch (e) {}
    if (!$('#gymmap').hidden) drawMap();
  }
  // 8 insígnias pequenas para o perfil
  const mini = () => `<span class="pbadges" title="${count()} de 8 insígnias" aria-label="${count()} de 8 insígnias">${GYMS.map((g, i) => `<i class="${Y.won.has(i + 1) ? 'on' : ''}">${badgeArt(i + 1, Y.won.has(i + 1))}</i>`).join('')}</span>`;

  // time do líder: 5 Pokémon do tipo do ginásio, mais fortes a cada ginásio. v85: o principal dele está sempre no time e entra por último
  function team(n, exclude){
    const T = GYMS[n - 1].t, tot = r => r[4].reduce((a, b) => a + b, 0);
    let pool = S.index.filter(r => !r[6].includes('F') && S.front[r[0]] && r[3].includes(T) && !exclude.has(r[0]) && r[0] !== GYMS[n - 1].ace).sort((a, b) => tot(a) - tot(b));
    const start = Math.floor((n - 1) / 7 * 0.6 * pool.length), size = Math.max(8, Math.ceil(pool.length * 0.4));
    pool = pool.slice(Math.min(start, Math.max(0, pool.length - size)), start + size);
    const out = new Set(); while (out.size < 4 && out.size < pool.length) out.add(pool[Math.floor(Math.random() * pool.length)][0]);
    return [...out, GYMS[n - 1].ace];
  }
  // quem o líder manda agora: o principal só quando os outros caírem
  const next = list => { const l = list.filter(f => f.base !== GYMS[B.gym - 1].ace), p = l.length ? l : list; return p[Math.floor(Math.random() * p.length)]; };
  // v85 (pedido do Gabriel): em toda luta de ginásio, 2 das 5 cartas chegam com vantagem de tipo de verdade (têm golpe super efetivo
  // do tipo certo contra pelo menos 3 dos 5 do líder e não são fracas contra o tipo dele) e com a soma dos IVs maior que a de qualquer Pokémon do líder
  const ACES = 2;
  const bestIv = team => Math.max(...team.map(f => IV.sum(f.iv)));
  function overIv(min){
    const iv = IV.roll(20), goal = Math.min(186, min + 4 + Math.floor(Math.random() * 10));
    while (IV.sum(iv) < goal) { const low = iv.map((v, i) => i).filter(i => iv[i] < 31); iv[low[Math.floor(Math.random() * low.length)]]++; }
    return iv;
  }
  async function hand(n, cpu){
    const g = GYMS[n - 1], strong = strongVs(g.t), tot = r => r[4].reduce((a, b) => a + b, 0), used = new Set(cpu.map(f => f.base));
    const base = S.index.filter(r => !r[6].includes('F') && S.front[r[0]] && !used.has(r[0]));
    const pick = l => l[Math.floor(Math.random() * l.length)];
    // sem filhotes entre as duas: a força mínima sobe com o ginásio
    const adv = base.filter(r => r[3].some(t => strong.includes(t)) && eff(g.t, r[3]) <= 1 && tot(r) >= 380 + 10 * n).sort(() => Math.random() - .5);
    const covers = f => cpu.filter(d => f.moves.some(m => m.c !== 'status' && m.p >= 40 && (m.a == null || m.a >= 70) && !Golpe.SELFKO.has(m.id) && strong.includes(m.t) && eff(m.t, d.types) > 1)).length;
    const top = bestIv(cpu), out = [];
    for (const [need, mix] of [[3, true], [3, false], [1, false]]) for (const r of adv) {
      if (out.length >= ACES) break;
      if (out.some(f => f.base === r[0] || (mix && f.types.some(t => strong.includes(t) && r[3].includes(t))))) continue;   // de preferência, de tipos diferentes
      const f = await fighter(r[0], 50, null, overIv(top)); if (covers(f) >= need) { f.adv = true; out.push(f); }
    }
    const rest = new Set(); while (rest.size < 5 - out.length) { const r = pick(base); if (!out.some(f => f.base === r[0])) rest.add(r[0]); }
    out.push(...await Promise.all([...rest].map(id => fighter(id))));
    return out.sort(() => Math.random() - .5);
  }
  // linha do começo da luta: quem tem vantagem
  const advLine = () => { const l = B.you.filter(f => f.adv).map(f => `<b>${esc(f.name)}</b>`); return l.length ? `${l.join(' e ')} ${l.length > 1 ? 'chegaram' : 'chegou'} com vantagem de tipo e IVs maiores que os de todo o time d${GYMS[B.gym - 1].f ? 'a' : 'o'} ${esc(foe())}.` : ''; };
  // v104: a luta só abre depois que o servidor responde; sem isso a vitória não valeria (o erro vai para "A luta não carregou")
  async function serverStart(n){
    if (online()) await Rank.rpc('pokehub_gym_start', { ...ids(), p_gym: n });
    else { const d = lload(); d._run = { n, at: Date.now() }; store.set(lkey(), JSON.stringify(d)); }
    Y.startAt = Date.now();
  }
  // vitória: o servidor decide se dá a insígnia; devolve o HTML do prêmio, ou { retry, html } se ela ainda não foi registrada (v107)
  async function won(n, left5 = 1, run = {}){
    const g = GYMS[n - 1]; let r;
    // o servidor exige 20 s de partida: numa vitória muito rápida espera o resto antes de pedir a insígnia
    const left = 21000 - (Date.now() - (Y.startAt || 0)); if (left > 0) await new Promise(z => setTimeout(z, left));
    if (online()) {
      const q = await Market.report('pokehub_gym_win', { p_gym: n, p_left: left5 }, 3, run.maybe); run.maybe = q.maybe; r = q.r;
      // a resposta de uma tentativa anterior se perdeu: a tabela de insígnias diz se a vitória já tinha valido
      if (r && r.reason === 'sem_partida' && q.maybe) { try { r = await already(n, r); } catch (e) { console.warn('ginasio', e.message); r = null; } }
      if (!r) return { retry: true, html: `<span>${q.err && q.err.code ? 'O servidor não aceitou o resultado agora' : 'Sem conexão com o servidor'}: a vitória ainda não foi registrada. <b>A luta fica aberta por 3 horas desde o começo.</b> Se você sair agora, vai precisar vencer ${g.f ? 'a' : 'o'} líder de novo.</span>` };
    } else {
      const d = lload(), run = d._run; delete d._run; let why = null;
      if (!run || run.n !== n) why = 'sem_partida'; else if (Date.now() - run.at < 20000) why = 'rapido';
      const isNew = !why && !d[n], st = why ? 0 : left5 >= 4 ? 3 : left5 >= 2 ? 2 : 1, inf = d._info = d._info || {}, old = inf[n] || {};
      if (!why && !isNew) why = old.day === today() ? 'revanche' : 'revanche_paga';
      if (isNew) d[n] = new Date().toISOString();
      if (st) inf[n] = { stars: Math.max(old.stars || 0, st), day: today() };
      store.set(lkey(), JSON.stringify(d));
      r = { new_badge: isNew, gained: isNew ? prize(n) : why === 'revanche_paga' ? again(n) : 0, coins: null, reason: why, stars: st };
    }
    const had = stars(n);
    if (r.stars) Y.info.set(n, { stars: Math.max(had, r.stars), day: today() });
    if (r.reason === 'revanche_paga') { Market.credit(r.gained, r.coins); Music.fx('catch'); }
    if (r.new_badge) { Y.won.set(n, new Date().toISOString()); Y.sel = Math.min(9, count() + 1); Market.credit(r.gained, r.coins); Music.fx('catch'); }
    paint();
    const st = r.stars ? starTxt(r.stars) : '';
    if (r.new_badge) return `<span class="gymrew-badge">${badgeArt(n, true)}</span><b>INSÍGNIA ${pixTxt(g.badge)}!</b>${st}<span>+${r.gained} PokéMoedas${count() >= 8 ? ' · Você venceu os 8 ginásios: a LIGA POKÉMON foi liberada no fim da estrada!' : n < 8 ? ` · O Ginásio ${n + 1} (${TYPE_PT[GYMS[n].t]}) foi liberado.` : ''}</span>`;
    const rec = r.stars > had ? ' Novo recorde de estrelas!' : r.stars && r.stars < 3 ? ' Vença com 4 ou 5 Pokémon de pé para ganhar 3 estrelas.' : '';
    return { revanche: `${st}<span>Revanche vencida! O prêmio de hoje deste ginásio você já recebeu.${rec}</span>`,
             revanche_paga: `${st}<b>+${r.gained} PokéMoedas</b><span>Prêmio de revanche do dia.${rec}</span>`,
             rapido: 'Vitória rápida demais: esta partida não valeu a insígnia. Tente de novo.',
             sem_partida: 'Esta partida não foi registrada no servidor. Volte ao mapa e desafie o líder de novo.' }[r.reason] || 'Sem insígnia desta vez.';
  }

  async function already(n, r){
    const b = (await Rank.api(`pokehub_badges?select=stars,rematch_on&profile_id=eq.${Rank.me.id}&gym=eq.${n}`) || [])[0], old = Y.info.get(n) || {};
    if (!b) return r;
    if (!Y.won.has(n)) return { ...r, new_badge: true, gained: prize(n), reason: null, stars: b.stars };
    if (b.rematch_on !== old.day) return { ...r, gained: again(n), reason: 'revanche_paga', stars: b.stars };
    return { ...r, reason: 'revanche', stars: b.stars };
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
      leaveVil(B.vil ? B.vil.story ? 'historia' : 'mapa' : ''); return;
    }
    if (Y.mode === 'tower') {
      if (B.tower && playing) return;
      Tower.show(); return;
    }
    showBt();
    // v104: B.free diz se a luta guardada é livre. Só olhar os modos não basta: eles são limpos ao sair do duelo, da Torre ou da Liga
    const stale = () => !B.started || !B.free || B.gym || B.league || B.duel || B.tower || B.vil;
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

  // ----- v85: mapa da região, uma terra para cada ginásio (arte e pontos em scripts/ginasios-mapa.py). As terras bloqueadas ficam
  // escuras e se acendem quando a insígnia anterior é ganha; o treinador anda pela estrada até a próxima parada.
  const IMG = {};
  const pix = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); ok(x.getImageData(0, 0, i.width, i.height)); }; i.onerror = no; i.src = src; });
  const art = k => IMG[k] || (IMG[k] = Promise.all([pix(`assets/ginasios/mapa-${k}.png`), pix(`assets/ginasios/zona-${k}.png`)]).catch(e => { delete IMG[k]; throw e; }));
  // pinta o mapa: zonas acima de "open" ficam na sombra; "glow" (0 a 1) acende a última que abriu
  function shadeMap(cv, m, z, open, glow){
    const x = cv.getContext('2d'), o = x.createImageData(m.width, m.height), a = m.data, q = z.data, d = o.data;
    for (let i = 0; i < a.length; i += 4) {
      const n = q[i], k = n > 9 || n < open ? 0 : n === open ? 1 - glow : 1, y = (a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11) * .42;
      d[i] = a[i] + (y + 12 - a[i]) * k * .86; d[i + 1] = a[i + 1] + (y + 18 - a[i + 1]) * k * .86; d[i + 2] = a[i + 2] + (y + 48 - a[i + 2]) * k * .86; d[i + 3] = 255;
    }
    x.putImageData(o, 0, 0);
  }
  const atKey = () => 'pokehub-gymat:' + (Rank.me && Rank.me.id || 'local');
  let walkId = 0;
  function drawMap(){
    if (!Y.sel || Y.sel > 9) Y.sel = Math.min(9, count() + 1);
    const box = $('#gymmapbox'), W = box.clientWidth || 360, k = W >= 560 ? 'l' : 'a', M = GYM_MAP[k], run = ++walkId;
    const done = count(), here = Math.min(9, done + 1);   // índice da parada onde o treinador está
    const pc = (v, t) => (v / t * 100).toFixed(2) + '%', pos = (x, y) => `left:${pc(x, M.w)};top:${pc(y, M.h)}`;
    const line = n => M.r.slice(0, n + 1).map(p => p.join(',')).join(' ');
    const node = i => {
      const st = pos(...M.p[i]);
      if (i === 0) return `<div class="gn-node home" style="${st}"><span class="gn-lb">Vila Aurora</span></div>`;
      if (i === 9) return `<button class="gn-node cup${done >= 8 ? ' next' : ' lock'}${Y.sel === 9 ? ' sel' : ''}" type="button" data-gym="9" style="${st}" aria-label="Liga Pokémon${done >= 8 ? ', liberada' : ', bloqueada'}"><span class="gn-md">${done >= 8 ? CUP_ICO : '🔒'}</span><span class="gn-lb">${League.titles ? `Campeão x${League.titles}` : 'Liga'}</span></button>`;
      const g = GYMS[i - 1], has = Y.won.has(i), open = isOpen(i), pay = canPay(i);
      return `<button class="gn-node ${has ? 'done' : open ? 'next' : 'lock'}${Y.sel === i ? ' sel' : ''}" type="button" data-gym="${i}" style="${st};--c:${g.col}" aria-label="Ginásio ${i}, ${esc(g.city)}, tipo ${TYPE_PT[g.t]}${has ? `, insígnia ganha, ${stars(i)} de 3 estrelas${pay ? ', revanche com prêmio hoje' : ''}` : open ? ', próximo desafio' : ', bloqueado'}">
        <span class="gn-md">${has ? badgeArt(i, true) : open ? i : '🔒'}</span>${pay ? '<i class="coin gn-pay" aria-hidden="true"></i>' : ''}<span class="gn-lb">${esc(g.city)}${has ? starTxt(stars(i)) : ''}</span></button>`;
    };
    const face = Rank.me && avatarImg(Rank.me.avatar), av = face ? `<span class="gn-me" role="img" aria-label="Você está aqui">${face}</span>` : '';
    box.style.height = ''; box.dataset.k = k; box.style.aspectRatio = `${M.w} / ${M.h}`;
    const keep = box.querySelector('canvas'), cv = keep && keep.width === M.w ? keep : Object.assign(document.createElement('canvas'), { width: M.w, height: M.h, className: 'gn-cv' });
    box.innerHTML = `<svg class="gn-road" viewBox="0 0 ${M.w} ${M.h}" aria-hidden="true"><polyline points="${line(M.s[here])}"/></svg>` + M.p.map((_, i) => node(i)).join('') + av;
    box.prepend(cv);
    const el = box.querySelector('.gn-me'), put = i => { if (el) { const p = M.r[Math.min(M.r.length - 1, i)]; el.style.left = pc(p[0], M.w); el.style.top = pc(p[1], M.h); } };
    // a insígnia nova: anda da parada antiga até a nova e acende a terra
    const from = +(store.get(atKey()) || 0), go = Y.loaded && from > 0 && from < here && !reduced;
    if (Y.loaded) store.set(atKey(), String(here));
    put(go ? M.s[from] : M.s[here]);
    art(k).then(([m, z]) => {
      if (run !== walkId) return;
      if (!go) { shadeMap(cv, m, z, here, 1); return; }
      shadeMap(cv, m, z, here, 0); const t0 = performance.now(), ln = box.querySelector('polyline');
      const tick = t => { if (run !== walkId) return; const u = Math.max(0, Math.min(1, (t - t0 - 400) / 2200)), i = Math.round(M.s[from] + (M.s[here] - M.s[from]) * u);
        put(i); ln.setAttribute('points', line(i)); shadeMap(cv, m, z, here, u); if (u < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }).catch(() => { cv.classList.add('off'); });
    const tot = GYMS.reduce((t, _, i) => t + stars(i + 1), 0), nx = GYMS[done];
    $('#gymcount').textContent = `${done} / 8`;
    $('#gymprog').innerHTML = `<b>${done >= 8 ? 'Todas as insígnias são suas' : `Próxima parada: ${esc(nx.city)}`}</b><span class="gn-bar" role="img" aria-label="${done} de 8 insígnias"><i style="width:${done / 8 * 100}%"></i></span><span>${done}/8 insígnias</span><span><i class="gn-one">★</i> ${tot}/24</span>`;
    $('#gymbadges').innerHTML = GYMS.map((g, i) => { const has = Y.won.has(i + 1);
      return `<button class="gbadge${has ? ' on' : ''}" type="button" data-gym="${i + 1}" aria-label="Insígnia ${esc(g.badge)}${has ? `, ${stars(i + 1)} de 3 estrelas` : ' (ainda não ganha)'}">${badgeArt(i + 1, has)}<span>${esc(g.badge)}</span>${starTxt(stars(i + 1))}</button>`; }).join('');
    drawInfo();
  }
  function drawInfo(){
    $('#gyminfo').classList.toggle('lg', Y.sel === 9);
    if (Y.sel === 9) { League.info($('#gyminfo')); return; }
    const n = Y.sel, g = GYMS[n - 1], has = Y.won.has(n), open = isOpen(n);
    const when = has ? new Date(Y.won.get(n)).toLocaleDateString('pt-BR') : '', ace = S.byId.get(g.ace);
    $('#gyminfo').innerHTML = `<div class="gn-ld${open ? '' : ' lock'}" style="--c:${g.col}">${SPR.trainerImg(g.spr, { alt: `Líder ${g.leader}` })}${has ? `<span class="gn-ldb">${badgeArt(n, true)}</span>` : ''}</div>
      <div class="gn-tx"><h3>Líder ${esc(g.leader)} ${typeTag(g.t)}</h3>
        <p class="gn-sub">Ginásio ${n}, ${esc(g.city)}. 5 Pokémon no nível ${level(n)}.${has ? ` Insígnia ganha em ${when}.` : ''}</p>
        ${open ? `<p class="gn-q">“${esc(g.q)}”</p>` : `<p>Vença o Ginásio ${n - 1} (${esc(GYMS[n - 2].city)}) para abrir esta porta.</p>`}
        <dl class="gn-dl"><div><dt>Principal</dt><dd>${ace && open ? `<img src="${S.front[g.ace] || ''}" alt=""><span>${esc(ace[1])}, entra por último</span>` : '???'}</dd></div>
          <div><dt>Fraco contra</dt><dd>${strongVs(g.t).map(typeTag).join('')}</dd></div>
          <div><dt>Sua mão</dt><dd>2 das 5 cartas com vantagem de tipo e IVs maiores que os d${g.f ? 'a' : 'o'} líder</dd></div>
          <div><dt>Prêmio</dt><dd>${!has ? `Insígnia ${esc(g.badge)} e ${prize(n)} PokéMoedas` : canPay(n) ? `${again(n)} PokéMoedas na revanche de hoje` : 'Revanche de hoje já paga, volte amanhã'}</dd></div>
          ${has ? `<div><dt>Recorde</dt><dd>${starTxt(stars(n))}<span>${stars(n) === 3 ? 'Vitória perfeita' : 'Vença com 4 ou 5 de pé para 3 estrelas'}</span></dd></div>` : ''}</dl></div>
      <button class="btn${open && (!has || canPay(n)) ? ' primary' : ''}" id="gigo" type="button" ${open ? '' : 'disabled'}>${has ? 'Revanche' : open ? 'Desafiar' : 'Bloqueado'}</button>`;
    const b = $('#gigo'); if (b && open) b.addEventListener('click', () => challenge(n));
  }
  $('#gymmap').addEventListener('click', e => {
    const b = e.target.closest('[data-gym]'); if (!b) return;
    Y.sel = +b.dataset.gym; Y.picked = true; Music.blip(isOpen(Y.sel) ? 880 : 330, .05);
    document.querySelectorAll('#gymmapbox .gn-node').forEach(x => x.classList.toggle('sel', +x.dataset.gym === Y.sel));
    drawInfo();
    if (matchMedia('(max-width:760px)').matches) $('#gyminfo').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
  });
  let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!$('#gymmap').hidden) drawMap(); }, 150); });
  Rank.onProfile(() => { load(); });
  if (Rank.me) setTimeout(load, 700);
  return { get mode(){ return Y.mode; }, set mode(v){ Y.mode = v; }, get count(){ return count(); }, isOpen, has: n => Y.won.has(n), select(n){ Y.sel = n; Y.picked = true; }, next, advLine, bestIv, challenge, enter, showMap, showBt, tabs, load, mini, team, hand, level, serverStart, won, paint };
})();

