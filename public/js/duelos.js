// ---------- v86 (2026-12-22): histórico de duelos entre amigos (#duelos) e replay das lutas (#replay-<número do duelo>).
// Duels: placar contra cada amigo, sequências e todos os duelos, contados aqui a partir de pokehub_duel_log (já existia).
// Replay: durante o duelo, `rec` anota o que acontece (quem entrou, golpe, PS, frases); no fim, save() guarda no banco
// (migração 0059) e qualquer um dos dois assiste depois, no palco próprio desta tela, com os mesmos efeitos da batalha.
// Sem a migração, o histórico funciona e os botões de replay não aparecem. Prefixo hd-.
const Replay = (() => {
  // ----- gravação. Lado: 'y' = quem atacou, 'c' = time que defendeu.
  // n turno · s entrou [lado, vaga, sprite, PS, máx, nome, bola] · h PS · e estado · t frase · m golpe · f desmaiou · r recolheu
  // u reviveu · x sumiu (Cavar...) · v voltou · d Dynamax · g brilho da Mega · p habilidade ou item · w clima e terreno
  const MAX = 6000;
  const sd = side => side === 'you' ? 'y' : 'c';
  const rec = {
    on: false, ball: false, d: null, last: {},
    start(){
      const D = B.duel; rec.on = !!(D && D.id && D.opp && !D.train); rec.d = null; rec.last = {}; rec.ball = false; if (!rec.on) return;
      const team = l => l.map(f => [f.base, f.max, f.it0 || '']);
      rec.d = { v: 1, id: D.id, a: team(B.you), b: team(B.cpu), ev: [] };
    },
    add(k, side, ...x){ if (!rec.on || rec.d.ev.length >= MAX) return; rec.d.ev.push(side == null ? [k, ...x] : [k, sd(side), ...x]); },
    turn(){ rec.add('n'); },
    say(t){
      if (!rec.on || !B.busy || /vai fazer\?$|Em qual Pokémon|Toque em |Você não tem mais|Sem conexão/.test(t)) return;
      t = t.replace(/ Escolha o .*$/, ''); if (t === rec.last.t) return; rec.last.t = t; rec.add('t', null, t);
    },
    mon(side, f){ if (!rec.on) return; const i = (side === 'you' ? B.you : B.cpu).indexOf(f); rec.last[side] = `${f.hp}/${f.max}`; rec.last['e' + side] = ''; rec.add('s', side, i, f.id, f.hp, f.max, f.name, rec.ball ? 1 : 0); rec.ball = false; },
    hp(side, f){
      if (!rec.on) return; const a = `${f.hp}/${f.max}`, e = (f.status || '') + '|' + (f.conf ? 'c' : '') + (f.seed ? 's' : '') + (f.trap ? 't' : '');
      if (rec.last[side] !== a) { rec.last[side] = a; rec.add('h', side, Math.max(0, f.hp), f.max); }
      if ((rec.last['e' + side] || '|') !== e) { rec.last['e' + side] = e; rec.add('e', side, f.status || '', e.split('|')[1]); }
    },
    move(side, m){ rec.last.t = ''; rec.add('m', side, m.max ? 0 : m.id, m.t, m.c, m.n); },
    sky(F){ if (!rec.on) return; const a = [F.w || '', F.t || '', F.w ? F.wn : 0, F.t ? F.tn : 0]; if (a.join() === rec.last.w) return; rec.last.w = a.join(); rec.add('w', null, ...a); },
    stop(won){ if (!rec.on) return; rec.on = false; rec.d.won = !!won; },
  };
  // kept = gravação guardada por retomar.js (o resultado foi enviado depois)
  async function save(id, el, kept){
    const d = kept || rec.d; if (!d || d.id !== id || d.won == null || !d.ev.length) return; if (!kept) rec.d = null;
    let ok = false;
    try { const r = await Rank.rpc('pokehub_duel_replay_save', { p_profile: Rank.me.id, p_secret: Rank.me.secret, p_duel: id, p_data: d }); ok = r === true || Array.isArray(r) && r[0] === true; }
    catch (e) { console.warn('replay', e.message); }
    if (ok && el && el.isConnected) el.insertAdjacentHTML('afterend', `<button type="button" class="btn hd-endrp" data-hd-play="${id}">▶ Assistir ao replay</button>`);
  }

  // ----- leitura: o arquivo vem do aparelho de quem atacou, então tudo é conferido antes de ir para a tela
  const num = (x, a, b) => Math.min(b, Math.max(a, Math.round(+x) || 0)), txt = (x, n = 160) => String(x ?? '').slice(0, n);
  function clean(d){
    const team = l => (Array.isArray(l) ? l : []).slice(0, 5).map(x => ({ id: S.byId.has(+x[0]) ? +x[0] : 0, max: num(x[1], 1, 9999), it: txt(x[2], 40) }));
    const o = { a: team(d.a), b: team(d.b), won: !!d.won, ev: [] };
    for (const e of (Array.isArray(d.ev) ? d.ev : []).slice(0, MAX)) {
      if (!Array.isArray(e)) continue; const [k, s, ...x] = e;
      if (k === 'n') o.ev.push({ k }); else if (k === 't') o.ev.push({ k, t: txt(s) });
      else if (k === 'w') o.ev.push({ k, w: Hab.WX[s] ? s : '', t: Hab.TX[x[0]] ? x[0] : '', wn: num(x[1], 0, 9), tn: num(x[2], 0, 9) });
      else if (s === 'y' || s === 'c') {
        if (k === 's') { if (S.byId.has(+x[1])) o.ev.push({ k, s, i: num(x[0], 0, 4), id: +x[1], hp: num(x[2], 0, 9999), max: num(x[3], 1, 9999), n: txt(x[4], 40), ball: !!x[5] }); }
        else if (k === 'h') o.ev.push({ k, s, hp: num(x[0], 0, 9999), max: num(x[1], 1, 9999) });
        else if (k === 'e') o.ev.push({ k, s, st: Object.hasOwn(Golpe.ST, x[0]) ? x[0] : '', fl: txt(x[1], 3) });
        else if (k === 'm') o.ev.push({ k, s, m: { id: num(x[0], 0, 99999), t: Object.hasOwn(TYPE_PT, x[1]) ? x[1] : 'normal', c: txt(x[2], 10), n: txt(x[3], 40) } });
        else if (k === 'p') o.ev.push({ k, s, n: txt(x[0], 40), t: txt(x[1], 60) });
        else if (k === 'g') o.ev.push({ k, s, c: /^#[0-9a-f]{3,8}$/i.test(x[0]) ? x[0] : '#ffffff' });
        else if (k === 'd') o.ev.push({ k, s, on: !!x[0] });
        else if (k === 'u') o.ev.push({ k, s, i: num(x[0], 0, 4) });
        else if ('frxv'.includes(k)) o.ev.push({ k, s });
      }
    }
    return o;
  }
  // a cena num ponto da luta: só dados, para pular de turno sem tocar o que veio antes
  const blank = () => ({ y: null, c: null, sky: null, msg: '', turn: 0, ko: { y: new Set(), c: new Set() } });
  function apply(st, e){
    const m = e.s && st[e.s];
    switch (e.k) {
      case 'n': st.turn++; break;
      case 't': st.msg = e.t; break;
      case 'w': st.sky = e; break;
      case 's': st[e.s] = { i: e.i, id: e.id, n: e.n, hp: e.hp, max: e.max, st: '', fl: '', dmax: !!(m && m.i === e.i && m.dmax) }; if (e.hp > 0) st.ko[e.s].delete(e.i); break;
      case 'u': st.ko[e.s].delete(e.i); break;
      case 'h': if (m) { m.hp = e.hp; m.max = e.max; } break;
      case 'e': if (m) { m.st = e.st; m.fl = e.fl; } break;
      case 'f': if (m) { m.hp = 0; m.faint = true; m.hid = false; st.ko[e.s].add(m.i); } break;
      case 'd': if (m) m.dmax = e.on; break;
      case 'x': if (m) m.hid = true; break;
      case 'v': if (m) m.hid = false; break;
      case 'r': if (m) m.gone = true; break;
    }
  }
  // turnos (onde cada um começa), momentos importantes e quem mais nocauteou
  function digest(o){
    const st = blank(), turns = [0], moments = [], kos = new Map(); let by = null;
    o.ev.forEach((e, k) => {
      const foe = e.s === 'y' ? 'c' : 'y';
      if (e.k === 'n') { turns.push(k); by = null; }
      if (e.k === 'm') by = e.s;
      if (e.k === 't' && /queimadura|veneno|semente|preso|recuo|machucou|líquido/.test(e.t)) by = null;
      if (e.k === 'g' || e.k === 'd' && e.on) { const m = st[e.s]; if (m && (e.k === 'd' || e.c === '#ffd34d')) moments.push({ k, turn: st.turn, s: e.s, id: m.id, t: `${m.n} ${e.k === 'd' ? 'ficou gigante' : 'Mega Evoluiu'}` }); }
      if (e.k === 'f' && st[e.s]) {
        const v = st[e.s], a = st[foe], hit = by === foe && a && !a.faint; moments.push({ k, turn: st.turn, s: hit ? foe : e.s, id: hit ? a.id : v.id, ko: true, t: hit ? `${a.n} derrubou ${v.n}` : `${v.n} desmaiou` });
        if (hit) { const key = foe + a.i, c = kos.get(key) || { s: foe, i: a.i, n: 0 }; c.n++; kos.set(key, c); }
      }
      apply(st, e);
    });
    return { turns, moments, star: [...kos.values()].sort((a, b) => b.n - a.n)[0] || null };
  }

  // ----- tocador
  let R = null, SPEED = 1;
  const q = s => R && R.root.querySelector(s);
  const wait = ms => new Promise(z => setTimeout(z, ms / SPEED));
  const name = sid => (S.byId.get(sid) || [0, '?'])[1];
  const spr = (id, cls = '') => `<img class="${cls}" src="${S.front[id] || ''}" alt="${esc(name(id))}" title="${esc(name(id))}" loading="lazy">`;
  const when = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

  async function open(root, id){
    close(); root.innerHTML = '<div class="rnote">Abrindo o replay...</div>';
    const tok = R = { root, id, tok: 0, off: true }, bad = t => { if (R === tok) root.innerHTML = `<div class="hd-bar"><button type="button" class="btn" data-hd="open">← Duelos</button></div><div class="rnote">${t}</div>`; };
    let row, log;
    try {
      [row, log] = await Promise.all([Rank.api(`pokehub_duel_replays?select=data&duel_id=eq.${id}`), Rank.api(`pokehub_duel_log?select=id,challenger,challenger_nick,challenger_avatar,defender,defender_nick,defender_avatar,ended_at,won&id=eq.${id}`), Hab.load(), Golpe.load()]);
      R === tok && (R.back = await getBack());
    } catch (e) { console.warn('replay', e.message); return bad('Não foi possível abrir o replay agora. Confira a internet e tente de novo.'); }
    if (R !== tok) return;
    if (!row || !row.length || !log || !log.length) return bad('Este duelo não tem replay. Só os 40 mais recentes de cada treinador ficam guardados.');
    let o; try { o = clean(row[0].data); } catch (e) { return bad('Este replay está com defeito e não pode ser aberto.'); }
    // uma luta que acabou de ser deixada no meio do turno termina antes: os efeitos são os mesmos
    for (let i = 0; i < 40 && B.busy; i++) await new Promise(z => setTimeout(z, 150));
    if (R !== tok) return;
    const L = log[0], g = digest(o); Object.assign(R, { o, L, g, k: 0, st: blank(), paused: false, off: false });
    const me = Rank.me && Rank.me.id, foe = me === L.challenger ? [L.defender, L.defender_nick] : me === L.defender ? [L.challenger, L.challenger_nick] : null;
    const winner = L.won ? L.challenger_nick : L.defender_nick, star = g.star && (g.star.s === 'y' ? o.a : o.b)[g.star.i];
    const side = (s, nick, av, tag, team) => `<div class="hd-side ${s}"><span class="hd-av">${avatarImg(av) || ''}</span><span class="hd-who"><b>${esc(nick)}</b><small>${tag}</small></span><span class="hd-five" data-five="${s}">${team.map(f => spr(f.id)).join('')}</span></div>`;
    root.innerHTML = `<div class="hd-bar"><button type="button" class="btn" data-hd="open">← Duelos</button><span>${when(L.ended_at)}</span><button type="button" class="btn" data-hd="share">Copiar link</button></div>
      <div class="hd-sides">${side('y', L.challenger_nick, L.challenger_avatar, 'atacou', o.a)}<b class="hd-x">VS</b>${side('c', L.defender_nick, L.defender_avatar, 'defendeu', o.b)}</div>
      <div class="hd-stage${duelVulcao(L.id) ? ' vulcao' : ''}" id="hdstage"><i class="hd-pad c"></i><i class="hd-pad y"></i>
        <img class="mon hd-mon c" alt="" hidden><img class="mon hd-mon y" alt="" hidden>
        ${['c', 'y'].map(s => `<div class="hd-hud ${s}" hidden><div><b></b><span class="num"></span></div><div class="hp"><i></i></div><div class="hd-fx"></div></div>`).join('')}
        <div class="ha-field hd-sky" hidden></div><div class="ha-pop" hidden></div>
        <canvas class="fxcanvas" aria-hidden="true"></canvas><div class="hd-msg" role="status"></div>
        <div class="hd-over" hidden><b>${esc(winner)} venceu!</b><div><button type="button" class="btn primary" data-hd="again">Ver de novo</button>${foe ? `<button type="button" class="btn" data-hd-duel="${foe[0]}">Desafiar ${esc(foe[1])}</button>` : ''}</div></div></div>
      <div class="hd-ctl"><input type="range" min="0" max="${g.turns.length - 1}" value="0" aria-label="Turno do replay">
        <div><button type="button" class="btn" data-hd="prev" aria-label="Turno anterior">◀</button><button type="button" class="btn primary hd-pp" data-hd="pause"></button><button type="button" class="btn" data-hd="next" aria-label="Próximo turno">▶</button>
        <span class="hd-turn num"></span><button type="button" class="btn hd-spd" data-hd="speed" aria-label="Velocidade do replay"></button></div></div>
      ${star && g.star.n > 1 ? `<div class="hd-star">${spr(star.id)}<span><small>DESTAQUE DA LUTA</small><b>${esc(name(star.id))}, de ${esc(g.star.s === 'y' ? L.challenger_nick : L.defender_nick)}</b><span>${g.star.n} nocautes</span></span></div>` : ''}
      ${g.moments.length ? `<section class="hd-sec"><h3>MOMENTOS DA LUTA</h3><ol class="hd-mom">${g.moments.map((m, i) => `<li><button type="button" class="${m.s}" data-hd-mom="${i}"><small>${m.turn ? 'Turno ' + m.turn : 'Início'}</small>${spr(m.id)}<span>${esc(m.t)}</span></button></li>`).join('')}</ol></section>` : ''}`;
    q('input[type=range]').addEventListener('input', e => seek(g.turns[+e.target.value]));
    FX.stage(q('.hd-stage'), q('.fxcanvas'), () => SPEED); FX.size();
    render(); ui(); run(); if (innerWidth <= 720) root.scrollIntoView({ block: 'start' });
  }
  function close(){ if (!R) return; R.tok++; R.off = true; const el = R.root.querySelector('.hd-stage'); if (el) el.querySelectorAll('.hd-mon').forEach(PokeAnim.reset); R = null; FX.stage(); }

  const img = s => q('.hd-mon.' + s);
  function drawHud(s){
    const m = R.st[s], h = q('.hd-hud.' + s); h.hidden = !m || !!m.gone; if (!m) return;
    const pct = Math.max(0, Math.min(100, m.hp / m.max * 100)), bar = h.querySelector('.hp i'), st = Golpe.ST[m.st], tag = (c, t) => `<b class="gp-tag" style="--c:${c}">${t}</b>`;
    h.querySelector('b').textContent = m.n; h.querySelector('.num').textContent = `${m.hp}/${m.max}`; bar.style.width = pct + '%'; bar.style.background = hpCol(pct);
    h.querySelector('.hd-fx').innerHTML = (st ? tag(st.c, st.tag) : '') + (m.fl.includes('c') ? tag('#ff8ad8', 'CONF') : '') + (m.fl.includes('s') ? tag('#5cc85c', 'SEM') : '') + (m.fl.includes('t') ? tag('#c08a5a', 'PRESO') : '');
  }
  function drawMon(s){
    const m = R.st[s], el = img(s); PokeAnim.reset(el); el.getAnimations().forEach(a => a.cancel()); el.hidden = !m || !!m.gone; if (!m) return;
    const bk = s === 'y' && R.back[m.id]; el.src = bk || S.front[m.id] || ''; el.alt = m.n; el.dataset.flip = s === 'y' && !bk ? '1' : ''; el.style.transform = el.dataset.flip ? 'scaleX(-1)' : ''; el.style.opacity = m.hid ? '0' : '';
    el.classList.remove('hit'); el.classList.toggle('faint', !!m.faint); el.classList.toggle('big', !!m.dmax);
    PokeAnim.attach(el, m.id, { back: !!bk, dir: s === 'y' ? -1 : 1 });
  }
  function drawKo(){ for (const s of ['y', 'c']) R.root.querySelectorAll(`[data-five="${s}"] img`).forEach((x, i) => { x.classList.toggle('ko', R.st.ko[s].has(i)); x.classList.toggle('on', !!R.st[s] && R.st[s].i === i && !R.st[s].faint && !R.st[s].gone); }); }
  function drawSky(){
    const el = q('.hd-sky'), k = R.st.sky || {}, o = []; if (k.w) o.push(`<span style="--c:${Hab.WX[k.w][1]}">${Hab.WX[k.w][0]} <b>${k.wn}</b></span>`); if (k.t) o.push(`<span style="--c:${Hab.TX[k.t][1]}">${Hab.TX[k.t][0]} <b>${k.tn}</b></span>`);
    el.innerHTML = o.join(''); el.hidden = !o.length; q('.hd-stage').dataset.w = k.w || '';
  }
  const drawMsg = () => { q('.hd-msg').textContent = R.st.msg; };
  function render(){ for (const s of ['c', 'y']) { drawMon(s); drawHud(s); } drawKo(); drawSky(); drawMsg(); q('.ha-pop').hidden = true; q('.hd-over').hidden = R.k < R.o.ev.length; }
  function ui(){
    const T = R.g.turns.length - 1, end = R.k >= R.o.ev.length;
    q('.hd-turn').textContent = R.st.turn ? `Turno ${R.st.turn} de ${T}` : 'Início'; q('input[type=range]').value = R.st.turn;
    q('.hd-pp').textContent = end ? 'Rever' : R.paused ? 'Continuar' : 'Pausar'; q('.hd-spd').textContent = SPEED + 'x';
  }
  function seek(k){
    if (!R || R.off) return; R.tok++; FX.stage(q('.hd-stage'), q('.fxcanvas'), () => SPEED); FX.size();
    R.st = blank(); R.k = Math.max(0, Math.min(k, R.o.ev.length)); for (let i = 0; i < R.k; i++) apply(R.st, R.o.ev[i]);
    render(); ui(); run();
  }
  async function run(){
    const r = R, tok = r.tok, live = () => R === r && r.tok === tok;
    while (live() && r.k < r.o.ev.length) {
      if (r.paused || document.hidden) { await new Promise(z => setTimeout(z, 120)); continue; }
      const e = r.o.ev[r.k]; await play(e, live, r.o.ev[r.k + 1]); if (!live()) return;
      r.k++; if (e.k === 'n') ui();
    }
    if (!live()) return; ui(); q('.hd-over').hidden = false;
    const w = r.L.won ? 'y' : 'c'; if (!reduced && r.st[w] && !r.st[w].faint) PokeAnim.act(img(w), 'win');
  }
  async function play(e, live, nx){
    const st = R.st, s = e.s, foe = s === 'y' ? 'c' : 'y', el = s && img(s), had = s && st[s] && st[s].hp, flip = el && el.dataset.flip ? ' scaleX(-1)' : '';
    apply(st, e);
    switch (e.k) {
      case 'n': return wait(180);
      case 't': drawMsg(); return wait(!nx || 'tn'.includes(nx.k) ? 650 + e.t.length * 11 : nx.k === 'm' ? 420 : 500);
      case 's': drawMon(s); drawHud(s); drawKo(); if (e.ball && !reduced) await FX.throwBall(s === 'y' ? 'you' : 'cpu', el).catch(() => {}); return wait(250);
      case 'r': if (!reduced) await FX.recall(el).catch(() => {}); if (live()) { el.hidden = true; q('.hd-hud.' + s).hidden = true; } return;
      case 'm': {
        const a = img(s), b = img(foe); if (a.hidden || b.hidden) return;
        if (!reduced) { PokeAnim.act(a, 'prep'); a.style.transform = (s === 'y' ? 'translate(14%,-10%)' : 'translate(-14%,10%)') + flip; await wait(240); if (!live()) return; a.style.transform = flip.trim(); await FX.move({ ...e.m, n: e.m.n || '' }, a, b).catch(() => {}); } else await wait(300);
        return;
      }
      case 'h': drawHud(s);
        if (st[s] && e.hp < had) { if (!reduced) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); PokeAnim.act(el, 'hit'); } return wait(480); }
        return wait(300);
      case 'e': drawHud(s); return wait(120);
      case 'f': el.style.opacity = ''; el.classList.add('faint'); drawHud(s); drawKo(); return wait(850);
      case 'u': drawKo(); return wait(150);
      case 'd': el.classList.toggle('big', e.on); return wait(300);
      case 'g': if (!reduced) { FX.flash(e.c, .7); await el.animate([{ filter: 'brightness(1)' }, { filter: `brightness(0) invert(1) drop-shadow(0 0 18px ${e.c})`, offset: .5 }, { filter: 'brightness(1)' }], { duration: 900 / SPEED }).finished.catch(() => {}); } return;
      case 'x': if (!reduced) await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350 / SPEED }).finished.catch(() => {}); if (live()) el.style.opacity = '0'; return;
      case 'v': el.style.opacity = ''; return;
      case 'w': return drawSky();
      case 'p': { const p = q('.ha-pop'); p.className = 'ha-pop ' + (s === 'y' ? 'you' : 'cpu'); p.innerHTML = `<small>${esc(e.n)}</small><b>${esc(e.t)}</b>`; p.hidden = false; p.getAnimations().forEach(x => x.cancel());
        p.animate([{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .85 }, { opacity: 0 }], { duration: 1600 / SPEED }).finished.then(() => { p.hidden = true; }).catch(() => {}); return; }
    }
  }
  async function share(b){
    const url = `${location.origin}${location.pathname}#replay-${R.id}`;
    try { await navigator.clipboard.writeText(url); b.textContent = 'Link copiado!'; } catch (e) { prompt('Copie o link do replay:', url); }
    setTimeout(() => { if (b.isConnected) b.textContent = 'Copiar link'; }, 2500);
  }
  function act(k, b){
    if (!R || R.off) return; const T = R.g.turns, t = R.st.turn;
    if (k === 'share') share(b);
    else if (k === 'again') { R.paused = false; seek(0); }
    else if (k === 'pause') { if (R.k >= R.o.ev.length) { R.paused = false; seek(0); } else { R.paused = !R.paused; ui(); } }
    else if (k === 'prev') seek(T[Math.max(0, t - 1)] + (t > 1 ? 1 : 0));
    else if (k === 'next') seek(t + 1 < T.length ? T[t + 1] + 1 : R.o.ev.length);
    else if (k === 'speed') { SPEED = SPEED === 1 ? 2 : SPEED === 2 ? 4 : 1; ui(); }
    else if (k === 'mom') { const m = R.g.moments[+b.dataset.hdMom]; let i = m.k; while (i > 0 && !'mn'.includes(R.o.ev[i].k)) i--; if (R.o.ev[i].k === 'm' && i > 0 && R.o.ev[i - 1].k === 't') i--; R.paused = false; seek(i); q('.hd-stage').scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }); }
  }
  return { rec, save, open, close, act, _: { clean, digest, get R(){ return R; } } };
})();

const Duels = (() => {
  const H = { log: [], rp: null, riv: '', f: 'all', n: 20, fresh: [], at: 0, run: 0 };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const body = () => $('#hdbody');
  const nm = sid => (S.byId.get(sid) || [0, '#' + sid])[1];
  const mini = l => (l || []).map(id => `<img src="${S.front[id] || ''}" alt="${esc(nm(id))}" title="${esc(nm(id))}" loading="lazy">`).join('');
  const day = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;

  // todos os duelos do jogador, do mais novo para o mais antigo (o servidor entrega até 1.000 por vez)
  async function load(){
    const me = Rank.me.id, out = [];
    for (let p = 0; p < 10; p++) {
      const r = await Rank.api(`pokehub_duel_log?select=id,challenger,challenger_nick,challenger_avatar,challenger_team,defender,defender_nick,defender_avatar,defender_team,won,result,ended_at,rated,rating_delta&or=(challenger.eq.${me},defender.eq.${me})&order=ended_at.desc,id.desc&limit=1000&offset=${p * 1000}`) || [];
      out.push(...r); if (r.length < 1000) break;
    }
    H.log = out.map(d => { const mine = d.challenger === me; return { id: d.id, at: d.ended_at, mine, win: mine ? d.won : !d.won, quit: d.result === 'desistencia', opp: mine ? d.defender : d.challenger, nick: mine ? d.defender_nick : d.challenger_nick, av: mine ? d.defender_avatar : d.challenger_avatar, my: mine ? d.challenger_team : d.defender_team, their: mine ? d.defender_team : d.challenger_team, pts: d.rated ? (mine ? d.rating_delta : -d.rating_delta) : 0 }; });
    try {
      const [a, b] = await Promise.all([Rank.api(`pokehub_duel_replays?select=duel_id&challenger=eq.${me}`), Rank.api(`pokehub_duel_replays?select=duel_id,pokehub_duels!inner(defender)&pokehub_duels.defender=eq.${me}&order=duel_id.desc`)]);
      H.rp = new Set([...a, ...b].map(x => x.duel_id));
    } catch (e) { H.rp = null; }
  }
  function streak(l){ if (!l.length) return { n: 0, win: true }; let n = 0; while (n < l.length && l[n].win === l[0].win) n++; return { n, win: l[0].win }; }
  function best(l){ let b = 0, c = 0; for (const d of l) { c = d.win ? c + 1 : 0; b = Math.max(b, c); } return b; }
  function rivals(){
    const m = new Map();
    for (const d of H.log) { let r = m.get(d.opp); if (!r) m.set(d.opp, r = { id: d.opp, nick: d.nick, av: d.av, l: [], w: 0, aw: 0, a: 0, pts: 0 }); r.l.push(d); r.pts += d.pts; if (d.win) r.w++; if (d.mine) { r.a++; if (d.win) r.aw++; } }
    return [...m.values()].map(r => ({ ...r, n: r.l.length, d: r.l.length - r.w, s: streak(r.l) }));
  }

  function rivalCard(r){
    const def = r.n - r.a, dw = r.w - r.aw, lead = r.w === r.d ? 'Placar empatado' : r.w > r.d ? 'Você está na frente' : `${esc(r.nick)} está na frente`;
    return `<li class="hd-riv${H.riv === r.id ? ' on' : ''}"><div class="hd-rt"><span class="hd-av">${avatarImg(r.av) || ''}</span><span class="hd-who"><b>${esc(r.nick)}</b><small>${lead}</small></span>
        <span class="hd-sc" aria-label="${r.w} vitórias suas e ${r.d} de ${esc(r.nick)}"><b class="${r.w >= r.d ? 'up' : ''}">${r.w}</b><i>x</i><b class="${r.d > r.w ? 'dn' : ''}">${r.d}</b></span></div>
      <i class="hd-pct"><i style="width:${r.w / r.n * 100}%"></i></i>
      <div class="hd-rm"><span class="hd-form" aria-label="Últimos duelos, do mais novo para o mais antigo">${r.l.slice(0, 8).map(d => `<i class="${d.win ? 'w' : 'l'}">${d.win ? 'V' : 'D'}</i>`).join('')}</span>${r.s.n > 1 ? `<span class="hd-stk ${r.s.win ? 'w' : 'l'}">${r.s.n} ${r.s.win ? 'vitórias' : 'derrotas'} seguidas</span>` : ''}</div>
      <p>${r.a ? `Atacando: <b>${r.aw}V ${r.a - r.aw}D</b>` : 'Você ainda não atacou'}${def ? ` · Defendendo: <b>${dw}V ${def - dw}D</b>` : ''}${r.pts ? ` · <b class="du-pts ${r.pts > 0 ? 'up' : 'dn'}">${r.pts > 0 ? '+' : ''}${r.pts} pontos</b> no total` : ''}</p>
      <div class="hd-ra"><button type="button" class="btn" data-hd-riv="${r.id}" aria-pressed="${H.riv === r.id}">${H.riv === r.id ? 'Ver todos os duelos' : 'Ver só estes duelos'}</button><button type="button" class="btn primary" data-hd-duel="${r.id}">${r.l[0].win ? 'Desafiar' : 'Revanche'}</button></div></li>`;
  }
  const FL = [['all', 'Todos'], ['w', 'Vitórias'], ['l', 'Derrotas'], ['rp', 'Com replay']];
  function rows(){
    const l = H.log.filter(d => (!H.riv || d.opp === H.riv) && (H.f === 'all' || H.f === 'rp' ? H.f === 'all' || H.rp && H.rp.has(d.id) : d.win === (H.f === 'w')));
    if (!l.length) return `<div class="rnote">${H.f === 'rp' ? 'Nenhum replay ainda. Os próximos duelos terminados ficam gravados aqui.' : 'Nenhum duelo com esse filtro.'}</div>`;
    return `<ul class="hd-list">${l.slice(0, H.n).map(d => `<li class="${d.win ? 'w' : 'l'}"><i class="hd-vd">${d.win ? 'V' : 'D'}</i><div class="hd-tx"><b>${d.mine ? `Você atacou ${esc(d.nick)}` : `${esc(d.nick)} atacou você`}</b><small>${day(d.at)}${d.quit ? ` · ${d.mine ? 'você desistiu' : 'desistiu'}` : ''}${d.pts ? ` · <b class="du-pts ${d.pts > 0 ? 'up' : 'dn'}">${d.pts > 0 ? '+' : ''}${d.pts} pontos</b>` : ''}</small></div>
      <div class="hd-tm"><span>${mini(d.my)}</span><em>x</em><span>${mini(d.their)}</span></div>${H.rp && H.rp.has(d.id) ? `<button type="button" class="btn primary hd-play" data-hd-play="${d.id}">▶ Replay</button>` : ''}</li>`).join('')}</ul>${l.length > H.n ? `<button type="button" class="btn hd-more" data-hd="more">Mostrar mais (${l.length - H.n})</button>` : ''}`;
  }
  function draw(){
    const b = body(), l = H.log;
    if (!l.length) { b.innerHTML = '<section class="hd-hero"><small>BATALHA ENTRE AMIGOS</small><h2>Histórico de duelos</h2><p>Você ainda não duelou. Desafie um amigo, e o placar entre vocês aparece aqui.</p><button type="button" class="btn primary" data-hd="friends">Desafiar um amigo</button></section>'; return; }
    const w = l.filter(d => d.win).length, s = streak(l), rv = rivals(), rn = H.riv && rv.find(r => r.id === H.riv);
    b.innerHTML = `<section class="hd-hero"><small>BATALHA ENTRE AMIGOS</small><h2>Histórico de duelos</h2>
        <div class="hd-nums"><div><b class="num">${w}</b><small>${w === 1 ? 'vitória' : 'vitórias'}</small></div><div><b class="num">${l.length - w}</b><small>${l.length - w === 1 ? 'derrota' : 'derrotas'}</small></div><div><b class="num">${Math.round(w / l.length * 100)}%</b><small>de vitórias</small></div><div><b class="num">${s.n}</b><small>${s.win ? s.n === 1 ? 'vitória seguida' : 'vitórias seguidas' : s.n === 1 ? 'derrota seguida' : 'derrotas seguidas'}</small></div><div><b class="num">${best(l)}</b><small>melhor sequência</small></div></div></section>
      <section class="hd-sec"><h3>PLACAR CONTRA CADA AMIGO</h3><ul class="hd-rivs">${rv.map(rivalCard).join('')}</ul></section>
      <section class="hd-sec" id="hdlistsec"><h3>${rn ? `DUELOS CONTRA ${esc(rn.nick).toUpperCase()}` : 'TODOS OS DUELOS'}</h3>
        <div class="hd-fl" role="group" aria-label="Filtrar os duelos">${FL.filter(x => x[0] !== 'rp' || H.rp).map(([k, t]) => `<button type="button" class="btn${H.f === k ? ' on' : ''}" aria-pressed="${H.f === k}" data-hd-f="${k}">${t}</button>`).join('')}</div>
        ${rows()}${H.rp ? '<p class="hd-foot">Os duelos a partir da v86 ficam gravados. Cada treinador guarda os 40 ataques mais recentes.</p>' : ''}</section>`;
  }
  async function enter(){
    const b = body(), run = ++H.run, m = /^#replay-(\d+)$/.exec(location.hash); if (!b) return;
    if (!Rank.online) { b.innerHTML = '<div class="rnote">O histórico de duelos precisa do servidor online.</div>'; return; }
    if (m) { window.scrollTo(0, 0); Replay.open(b, +m[1]); return; }
    Replay.close();
    if (!online()) { b.innerHTML = '<div class="rnote">Entre com o seu perfil para ver os seus duelos.</div>'; return; }
    b.innerHTML = '<div class="rnote">Carregando os seus duelos...</div>';
    try { await load(); } catch (e) { console.warn('duelos', e.message); if (run === H.run) b.innerHTML = '<div class="rnote">Não foi possível carregar os duelos agora. Confira a internet e tente de novo.</div>'; return; }
    if (run !== H.run) return;
    H.n = 20; if (H.riv && !H.log.some(d => d.opp === H.riv)) H.riv = '';
    draw(); seen();
  }
  function leave(){ H.run++; Replay.close(); }

  // ----- sininho: duelos contra o seu time desde a última visita (na primeira vez, os dos últimos 2 dias)
  const key = () => 'pokehub-duelos-visto:' + Rank.me.id;
  async function loadFresh(){
    if (!online()) { H.fresh = []; return; }
    const since = store.get(key()) || new Date(Date.now() - 2 * 864e5).toISOString();
    H.fresh = await Rank.api(`pokehub_duel_log?select=id,challenger_nick,won,ended_at&defender=eq.${Rank.me.id}&ended_at=gt.${encodeURIComponent(since)}&order=ended_at.desc&limit=50`) || [];
  }
  function seen(){ if (H.log.length) store.set(key(), H.log[0].at); H.fresh = []; try { Notice.refresh(); } catch (e) {} }

  // ----- em Batalha contra amigos: placar ao lado de cada treinador e replay nos últimos duelos
  async function decorate(){
    if (!online()) return; if (Date.now() - H.at > 5000) { H.at = Date.now(); try { await load(); } catch (e) { H.at = 0; return; } }
    const rv = new Map(rivals().map(r => [r.id, r]));
    document.querySelectorAll('[data-hd-vs]').forEach(el => { const r = rv.get(el.dataset.hdVs); el.innerHTML = r ? `Você <b>${r.w} x ${r.d}</b> ${esc(r.nick)}` : 'Vocês ainda não duelaram'; });
    document.querySelectorAll('[data-hd-rp]').forEach(el => { const id = +el.dataset.hdRp; el.innerHTML = H.rp && H.rp.has(id) ? `<button type="button" class="hd-lk" data-hd-play="${id}">▶ Replay</button>` : ''; });
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-hd],[data-hd-play],[data-hd-duel],[data-hd-riv],[data-hd-f],[data-hd-mom]'); if (!b || b.disabled) return;
    const d = b.dataset; Music.blip(880, .04);
    if (d.hdPlay) location.hash = 'replay-' + d.hdPlay;
    else if (d.hdDuel) Duel.from(d.hdDuel);
    else if (d.hdMom) Replay.act('mom', b);
    else if (d.hdRiv) { H.riv = H.riv === d.hdRiv ? '' : d.hdRiv; H.n = 20; draw(); if (H.riv) $('#hdlistsec').scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' }); }
    else if (d.hdF) { H.f = d.hdF; H.n = 20; draw(); }
    else if (d.hd === 'open') location.hash = 'duelos';
    else if (d.hd === 'friends') location.hash = 'amigos';
    else if (d.hd === 'more') { H.n += 40; draw(); }
    else Replay.act(d.hd, b);
  });
  Rank.onProfile(() => { H.log = []; H.fresh = []; H.at = 0; H.riv = ''; H.f = 'all'; });
  return { enter, leave, loadFresh, decorate, get fresh(){ return H.fresh; }, _: { H, rivals, streak, best } };
})();
