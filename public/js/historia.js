// ---------- v59 (2026-12-20): Modo História (#historia). Capítulo 1, "A Pedra Aurora": o rival Ravi, o roubo da Pedra Aurora
// pela Equipe Eclipse e o Comandante Nox no Bosque. Cada parte é uma cena (data/cenas/historia-1-N.json, motor js/cena.js);
// as partes 1, 2 e 4 terminam numa batalha (usa o modo B.vil de batalha.js com B.vil.story = parte) e têm uma cena depois
// da vitória (historia-1-Nb). O servidor guarda as partes feitas e paga cada prêmio uma vez (migração 0042).
const storyDex = S;   // a Pokédex (dentro de Story, S é o estado da história)
const Story = (() => {
  // v63: capítulo 2, "A Torre Antiga" (cenas data/cenas/historia-2-*.json, migração 0044). O servidor guarda o capítulo atual e as partes
  // feitas nele; terminar as 4 partes de um capítulo libera o seguinte.
  // v101: hand = quantas das 5 cartas sorteadas chegam com vantagem de tipo; com ele, a mão inteira vem no nível do oponente.
  // Sem isso, cartas de qualquer espécie no nível 50 pegavam times evoluídos de nível maior: um robô que joga bem, sem usar
  // itens, venceu 12% das lutas contra o Dr. Vulto e 34% contra o Ravi da parte 1 (mais de 100 lutas cada). Com ele, 52% e 60%.
  const CHS = [
    { n: 1, name: 'A Pedra Aurora', sub: 'A Equipe Eclipse quer roubar a pedra que acalma os Pokémon da Vila Aurora.', parts: [
      { n: 1, name: 'O rival', desc: 'Ravi, o ajudante da Professora Celeste, quer testar você numa batalha.', prize: '200 PokéMoedas + 3 Great Balls',
        foe: { name: 'Rival Ravi', short: 'Ravi', spr: 'acetrainer', team: [133, 396, 258, 179, 58], lv: 44 }, video: 'rival' },
      { n: 2, name: 'O roubo', desc: 'A Equipe Eclipse invade o laboratório atrás da Pedra Aurora.', prize: '300 PokéMoedas + 2 Ultra Balls',
        foe: { name: 'Equipe Eclipse', short: 'Eclipse', spr: 'rocketgruntf', team: [23, 109, 41, 261, 509], lv: 47 } },
      { n: 3, name: 'Pistas no Bosque', desc: 'Siga as pegadas do Bigode com o Ravi.', prize: '150 PokéMoedas', foe: null },
      { n: 4, name: 'Confronto no Bosque', desc: 'O Comandante Nox espera na tenda da Equipe Eclipse.', prize: '500 PokéMoedas + 1 Revive + 1 Diamante',
        foe: { name: 'Comandante Nox', short: 'Nox', spr: 'psychic', team: [197, 359, 430, 229, 302], lv: 50 } },
    ] },
    { n: 2, name: 'A Torre Antiga', sub: 'Uma luz roxa pisca no alto da torre abandonada do lago. A Equipe Eclipse voltou.', parts: [
      { n: 1, name: 'Revanche', desc: 'Ravi treinou a semana inteira e seus Pokémon evoluíram.', prize: '250 PokéMoedas + 3 Ultra Balls',
        foe: { name: 'Rival Ravi', short: 'Ravi', spr: 'acetrainer', team: [196, 398, 260, 181, 59], lv: 52, hand: 2 }, video: 'rival' },
      { n: 2, name: 'Guardas da torre', desc: 'Vera, Dante e o Bigodão bloqueiam a porta da Torre Antiga.', prize: '350 PokéMoedas + 1 Revive',
        foe: { name: 'Vera e Dante', plural: true, short: 'Vera', spr: 'rocketgruntf', team: [24, 110, 42, 262, 510], lv: 54 } },
      { n: 3, name: 'O plano do Dr. Vulto', desc: 'Dentro da torre, o Oficial Tadeu descobre a máquina da Equipe Eclipse.', prize: '200 PokéMoedas', foe: null },
      { n: 4, name: 'O topo da torre', desc: 'O Dr. Vulto liga o Amplificador Sombrio. Só você pode pará-lo.', prize: '700 PokéMoedas + 1 Revive + 2 Diamantes',
        foe: { name: 'Dr. Vulto', short: 'Vulto', spr: 'scientist', team: [462, 474, 601, 437, 579], lv: 56, hand: 1 } },
    ] },
    // v78: capítulo 3 (cenas historia-3-*.json, migração 0054). bg = cenário da batalha; own = a luta usa o time de batalha do jogador
    // (o mesmo dos duelos contra amigos), no nível do oponente ou acima; sem time completo, valem 5 cartas sorteadas nesse nível.
    { n: 3, name: 'A Imperatriz do Eclipse', sub: 'O sol sumiu do céu da Vila Aurora. A Imperatriz da Equipe Eclipse enfim apareceu.', parts: [
      { n: 1, name: 'O rival nas sombras', desc: 'Ravi sumiu e voltou diferente. Vença a batalha para trazer seu amigo de volta.', prize: '300 PokéMoedas + 4 Ultra Balls',
        foe: { name: 'Rival Ravi', short: 'Ravi', spr: 'acetrainer', team: [196, 398, 260, 181, 59], lv: 58, bg: 'assets/cenas/vila-aurora-eclipse.webp', own: true }, video: 'rival' },
      { n: 2, name: 'O portão da fortaleza', desc: 'O Comandante Nox guarda a entrada, mas parece ter dúvidas.', prize: '450 PokéMoedas + 1 Revive',
        foe: { name: 'Comandante Nox', short: 'Nox', spr: 'psychic', team: [197, 359, 430, 229, 635], lv: 59, bg: 'assets/cenas/arena-eclipse.webp', own: true } },
      { n: 3, name: 'As duas irmãs', desc: 'A Professora Celeste conta quem é a Imperatriz.', prize: '250 PokéMoedas', foe: null },
      { n: 4, name: 'O último eclipse', desc: 'A Imperatriz Astra e Darkrai esperam no salão do trono.', prize: '1.000 PokéMoedas + 2 Revives + 3 Diamantes',
        foe: { name: 'Imperatriz Astra', short: 'Astra', spr: 'hexmaniac-gen6', team: [609, 429, 282, 461, 491], lv: 60, bg: 'assets/cenas/trono-eclipse.webp', own: true } },
    ] },
  ];
  const NP = 4;
  const S = { st: null, busy: false, msg: '', pending: null, ch: 0 };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const lkey = () => 'pokehub-historia:' + (Rank.me && Rank.me.id || 'local');
  const lload = () => { let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} d = d && typeof d === 'object' ? d : { parts_done: 0 }; d.chapter = d.chapter || 1; return d; };
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  const chap = c => CHS[(c || S.ch || 1) - 1];
  const part = (n, c) => chap(c).parts[n - 1];
  // partes feitas no capítulo c (os anteriores ao capítulo atual contam como completos)
  const doneIn = c => { const st = S.st; if (!st) return 0; const cur = st.chapter || 1; return c < cur ? NP : c === cur ? st.parts_done : 0; };
  const done = () => doneIn(S.ch || 1);
  const open_ = c => c === 1 || doneIn(c - 1) >= NP;
  // capítulo mostrado ao abrir: o primeiro ainda não terminado que está liberado (ou o último)
  const pickCh = () => { for (const c of CHS) if (open_(c.n) && doneIn(c.n) < NP) return c.n; return CHS[CHS.length - 1].n; };

  async function load(){
    S.st = null;
    if (online()) { try { S.st = one(await Rank.rpc('pokehub_story_state', ids())); S.st.server = true; } catch (e) { console.warn('historia', e.message); } }
    if (!S.st) S.st = { ...lload(), local: true };
    return S.st;
  }

  // ----- v78: batalha com o time do jogador (parte com foe.own)
  const teamFull = () => !!(online() && Duel.team && Duel.team.catches && Duel.team.catches.length === 5);
  async function loadTeam(){
    if (!online()) return;
    try { await Promise.all([Duel.loadTeam(), Safari.loaded ? null : Safari.load()]); } catch (e) { console.warn('historia', e.message); }
  }
  // os 5 do time (IVs e golpes do PC), ou 5 cartas sorteadas; o brilho da Pedra Aurora põe todos pelo menos no nível do oponente
  async function fighters(){
    const f = foe(); if (!f) return null;
    if (f.hand != null) return hand(f);
    if (!f.own) return null;
    await loadTeam();
    if (!teamFull()) return Promise.all(randomHand(5, new Set(f.team)).map(id => fighter(id, f.lv)));
    const t = Duel.team, mv = new Map((await teamMoves(Rank.me.id)).map(x => [x.id, x])), pc = new Map(Safari.catches.map(c => [c.id, c]));
    return Promise.all(t.catches.map((id, i) => fighter(t.species[i], Math.max(f.lv, Tower.youLv((pc.get(id) || {}).level)), (mv.get(id) || {}).moves || null, IV.ofCatch(id), (mv.get(id) || {}).held)));
  }
  // v101: 5 cartas sorteadas no nível do oponente; f.hand delas têm golpe super efetivo contra pelo menos 3 dos 5 dele e não são
  // fracas contra os tipos da maioria do time (a mesma ideia das cartas ★ dos ginásios, v85)
  async function hand(f){
    const foes = f.team.map(id => storyDex.byId.get(id)), used = new Set(f.team), out = [], tot = r => r[4].reduce((a, b) => a + b, 0);
    const safe = r => foes.filter(e => e[3].some(t => eff(t, r[3]) > 1)).length <= 2;
    const covers = c => foes.filter(e => c.moves.some(m => m.c !== 'status' && m.p >= 40 && (m.a == null || m.a >= 70) && !Golpe.SELFKO.has(m.id) && c.types.includes(m.t) && eff(m.t, e[3]) > 1)).length;
    if (f.hand) for (const r of storyDex.index.filter(r => !r[6].includes('F') && storyDex.front[r[0]] && !used.has(r[0]) && tot(r) >= 450 && safe(r)).sort(() => Math.random() - .5)) {
      const c = await fighter(r[0], f.lv); if (covers(c) < 3) continue;
      c.adv = true; out.push(c); used.add(r[0]); if (out.length >= f.hand) break;
    }
    out.push(...await Promise.all(randomHand(5 - out.length, used).map(id => fighter(id, f.lv))));
    return out.sort(() => Math.random() - .5);
  }
  // linha do começo da luta
  function handLine(){
    const f = foe(); if (!f || f.hand == null) return '';
    const l = B.you.filter(c => c.adv).map(c => `<b>${esc(c.name)}</b>`);
    return `As suas cartas chegaram no nível ${f.lv}, o mesmo do oponente.${l.length ? ` ${l.join(' e ')} ${l.length > 1 ? 'têm' : 'tem'} vantagem de tipo.` : ''}`;
  }
  const teamHtml = () => teamFull()
    ? `<span class="st-team"><b>Você luta com o Meu Time</b><span>${Duel.team.species.map((s, i) => `<img src="${(Duel.team.shiny && Duel.team.shiny[i] && storyDex.shiny[s]) || storyDex.front[s] || ''}" alt="${esc((storyDex.byId.get(s) || [0, 'Pokémon'])[1])}">`).join('')}</span><button type="button" class="btn" data-st-time>Ver time</button></span>`
    : online() ? '<span class="st-team"><b>Aqui você luta com o Meu Time. Sem um time de 5, valem cartas sorteadas.</b><button type="button" class="btn" data-st-time>Montar time</button></span>' : '';

  // ----- janela do capítulo
  function html(){
    const c = chap(), P = c.parts, d = done(), pct = d / P.length * 100;
    const tabs = `<div class="st-tabs" role="tablist" aria-label="Capítulos">${CHS.map(x => { const on = x.n === c.n, ok = open_(x.n), fin = doneIn(x.n) >= NP;
      return `<button type="button" role="tab" class="st-tab${on ? ' on' : ''}" aria-selected="${on}" data-st-ch="${x.n}" ${ok ? '' : 'disabled'}>
        <small>Capítulo ${x.n}</small><b>${ok ? esc(x.name) : 'Bloqueado'}</b><i>${fin ? '✓ completo' : ok ? `${doneIn(x.n)} de ${NP}` : `Termine o capítulo ${x.n - 1}`}</i></button>`; }).join('')}</div>`;
    const cards = P.map(p => {
      const ok = p.n <= d, now = p.n === d + 1;
      return `<li class="st-part${ok ? ' ok' : now ? ' now' : ' lock'}">
        <span class="st-n" aria-hidden="true">${ok ? '✓' : p.n}</span>
        <span class="st-tx"><b>Parte ${p.n} · ${esc(p.name)}</b><small>${esc(p.desc)}</small><em>${p.foe ? 'Cena e batalha' : 'Cena'} · Prêmio: ${esc(p.prize)}</em>${now && p.foe && p.foe.own ? teamHtml() : ''}</span>
        ${ok ? `<button type="button" class="btn" data-st-rever="${p.n}">Rever cena</button>`
          : now && redo(p.n, c.n) ? `<button type="button" class="btn primary" data-st-redo ${S.busy ? 'disabled' : ''}>Tentar registrar de novo</button>`
          : now ? `<button type="button" class="btn primary" data-st-play="${p.n}" ${S.busy ? 'disabled' : ''}>Jogar</button>`
          : '<span class="st-lock">Bloqueada</span>'}</li>`; }).join('');
    const last = c.n === CHS[CHS.length - 1].n;
    return `<h2 class="rw-h">MODO HISTÓRIA</h2>${tabs}
      <div class="st-ch"><span class="st-chn">Capítulo ${c.n}</span><b>${esc(c.name)}</b><small>${esc(c.sub)}</small>
        <div class="st-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${P.length}" aria-valuenow="${d}" aria-label="Partes concluídas"><i style="width:${pct}%"></i></div>
        <span class="st-cnt">${d} de ${P.length} partes</span></div>
      <div class="rw-msg${S.redo && !S.busy ? ' bad' : ''}" aria-live="polite">${S.msg || ''}</div>
      <ol class="st-list">${cards}</ol>
      ${d >= P.length ? `<p class="rw-foot"><b>Capítulo ${c.n} completo!</b> ${last ? 'Você terminou a saga da Equipe Eclipse. Obrigado por jogar!' : `O capítulo ${c.n + 1} já está liberado.`}</p>` : ''}
      ${S.st && S.st.local ? '<p class="rw-foot">Sem conexão com o servidor: o progresso fica só neste aparelho e os prêmios não são pagos.</p>' : ''}`;
  }
  const redo = (n, c) => !!S.redo && S.redo.n === n && S.redo.c === c;
  async function again(){
    if (S.busy || !S.redo) return;
    S.busy = true; S.msg = 'Registrando a vitória...'; draw();
    try { S.msg = await finish(S.redo.n, S.redo.c); } finally { S.busy = false; }
    draw(); S.msg = '';
  }
  function draw(){ const m = Pop.el; if (!m || m.id !== 'stpop') return; m.querySelector('.rwin').innerHTML = html(); }
  async function open(){
    if (!Rank.me) { Rank.ask(open); return; }
    Pop.open('stpop', '<div class="rnote">Carregando...</div>', 'Modo História');
    const m = Pop.el;
    m.addEventListener('click', e => {
      if (e.target.closest('[data-st-time]')) { location.hash = 'time'; return; }
      const p = e.target.closest('[data-st-play]'), r = e.target.closest('[data-st-rever]'), t = e.target.closest('[data-st-ch]');
      if (e.target.closest('[data-st-redo]')) again();
      else if (p && !p.disabled) play(+p.dataset.stPlay); else if (r) rever(+r.dataset.stRever);
      else if (t && !t.disabled && +t.dataset.stCh !== S.ch) { S.ch = +t.dataset.stCh; S.msg = ''; Music.blip(880, .05); draw(); }
    });
    if (S.pending) { try { await S.pending; } catch (e) {} S.pending = null; }
    // v107: ficou uma parte por registrar: tenta de novo sozinho; sem internet, a tela segue com o último progresso que veio do servidor
    const had = S.st;
    if (S.redo) S.msg = await finish(S.redo.n, S.redo.c, 1);
    await Promise.all([load(), loadTeam()]); if (S.redo && S.st.local && had && !had.local) S.st = had;
    if (!S.ch || !open_(S.ch)) S.ch = pickCh(); draw();
    S.msg = '';
  }
  const reopen = msg => { S.msg = msg || ''; if (location.hash === '#historia') open(); else leaveVil('historia'); };

  // ----- jogar uma parte: cena, batalha (se tiver) e prêmio
  async function play(n){
    if (S.busy || n !== done() + 1) return;
    const p = part(n), c = S.ch; Pop.close(true);
    if (S.seen !== `${c}-${n}`) await Cena.play(`historia-${c}-${n}`);   // v104: a cena não repete se só a luta não abriu
    if (p.foe) { fight(n); return; }
    S.busy = true; const r = await finish(n); S.busy = false;
    reopen(r);
  }
  async function rever(n){
    Pop.close(true);
    await Cena.play(`historia-${S.ch}-${n}`);
    if (part(n).foe) await Cena.play(`historia-${S.ch}-${n}b`);
    reopen('');
  }
  async function fight(n){
    if (S.busy) return; S.busy = true;
    try {
      if (online() && !(S.st && S.st.local)) {   // v104: a luta só abre se o servidor responder; sem isso a vitória não valeria
        try { await Rank.rpc('pokehub_story_start', { ...ids(), p_part: n, p_chapter: S.ch }); }
        catch (e) { console.warn('historia', e.message); S.seen = `${S.ch}-${n}`; S.busy = false; reopen(e.code ? 'O servidor não abriu esta batalha. Confira o seu progresso e tente de novo.' : 'Sem conexão com o servidor. A batalha não começou: toque em Jogar para tentar de novo.'); return; }
      }
      S.seen = null;
      await whenIdle();
      // v77: batalha de rivais abre com o vídeo do duelo (os dois de boné se encarando)
      const vid = part(n).video && typeof Abertura !== 'undefined' ? await Abertura.play(part(n).video) : false;
      B.gym = null; B.league = null; B.duel = null; B.tower = null; B.vil = { round: 1, at: Date.now(), story: n, ch: S.ch, vid };
      Gym.mode = 'villain'; Gym.tabs(); Gym.showBt();
      Music.blip(330, .1); setTimeout(() => Music.blip(260, .12), 120);
      newMatch();
      openVil();
    } finally { S.busy = false; }
  }
  // registra a parte (servidor ou aparelho) e devolve o texto do resultado
  // v107: sem resposta, a parte fica em S.redo e a janela oferece registrar de novo em vez de mandar jogar outra vez
  async function finish(n, c = S.ch, tries = 3){
    if (online() && (S.redo || !(S.st && S.st.local))) {
      const me = Rank.me.id, q = await Market.report('pokehub_story_done', { p_part: n, p_chapter: c }, tries, !!(S.redo && S.redo.maybe)), r = q.r;
      if (!Rank.me || Rank.me.id !== me) return '';
      if (!r) {
        S.redo = { n, c, maybe: q.maybe };
        return `${q.err.code ? 'O servidor não aceitou o resultado agora' : 'Sem conexão com o servidor'}: a parte ${n} ainda não foi registrada.${part(n, c).foe ? ' A batalha fica aberta por 30 minutos desde o começo.' : ''} Não feche o jogo e toque em Tentar registrar de novo.`;
      }
      S.redo = null;
      try {
        S.st = { ...r, server: true };
        // a resposta de uma tentativa anterior se perdeu, mas a parte já tinha valido
        if (r.reason === 'fora_de_ordem' && q.maybe && doneIn(c) >= n) {
          Market.load(); Reward.refresh(); if (typeof Gem !== 'undefined') Gem.refresh(); Music.fx('catch');
          return `${n === NP ? `Capítulo ${c} completo!` : `Parte ${n} concluída!`} O prêmio já está na sua conta.`;
        }
        if (r.reason === 'rapido') return 'Batalha rápida demais: o servidor não registrou. Jogue a parte de novo.';
        if (r.reason === 'sem_batalha') return 'Esta batalha não está mais aberta no servidor. Jogue a parte de novo.';
        if (r.reason) return 'Esta parte já foi registrada.';
        Reward.refresh(r.coins);
        const dg = (r.got || []).filter(g => g.kind === 'diamonds').reduce((t, g) => t + g.qty, 0); if (dg && typeof Gem !== 'undefined' && Gem.v != null) Gem.set(Gem.v + dg);
        Music.fx('catch');
        return `${n === NP ? `Capítulo ${c} completo!` : `Parte ${n} concluída!`} Você ganhou: ${esc(Reward.gotText(r.got))}.`;
      } catch (e) { console.warn('historia', e.message); return 'Parte registrada. Confira o seu saldo e a bolsa.'; }
    }
    const d = lload();
    if (c === d.chapter + 1 && d.parts_done >= NP) { d.chapter = c; d.parts_done = 0; }
    if (d.chapter === c && d.parts_done === n - 1) { d.parts_done = n; lsave(d); } S.st = { ...d, local: true };
    return `Parte ${n} concluída!`;
  }

  // ----- ligações com batalha.js (modo B.vil com B.vil.story)
  const foe = () => { const p = B.vil && B.vil.story && part(B.vil.story, B.vil.ch || 1); return p && p.foe; };
  function team(){ const f = foe(); return { list: f.team.slice(), lv: f.lv }; }
  function end(won, box){
    const n = B.vil.story, c = B.vil.ch || 1, p = part(n, c);
    // o servidor exige 20 s de batalha: espera o que falta antes de registrar
    if (won) S.pending = (async () => { const left = 20500 - (Date.now() - (B.vil && B.vil.at || 0)); if (left > 0) await new Promise(z => setTimeout(z, left)); return finish(n, c); })();
    box.innerHTML = `<div class="final"><h2 style="color:${won ? 'var(--good)' : 'var(--bad)'}">${won ? `Você venceu ${esc(p.foe.name)}!` : `${esc(p.foe.name)} ${p.foe.plural ? 'venceram' : 'venceu'}...`}</h2>
      <span>${won ? 'A história continua.' : 'Cure seus Pokémon e tente de novo. A cena não precisa ser vista outra vez.'}</span>
      <span class="eggline" id="begg"></span>
      <div class="fbtns">${won ? '<button class="btn primary" id="stgo">Continuar a história</button>' : '<button class="btn primary" id="stagain">Tentar de novo</button>' + (p.foe.own ? '<button class="btn" id="sttime">Cuidar do meu time</button>' : '') + '<button class="btn" id="stback">Voltar à história</button>'}</div></div>`;
    const go = $('#stgo'), again = $('#stagain'), back = $('#stback');
    if (go) go.addEventListener('click', async () => {
      go.disabled = true; B.vil = null;
      await Cena.play(`historia-${c}-${n}b`);
      let msg = ''; try { msg = await S.pending; } catch (e) {} S.pending = null;
      reopen(msg);
    });
    if (again) again.addEventListener('click', () => { B.vil = null; S.ch = c; fight(n); });
    if (back) back.addEventListener('click', () => { B.vil = null; leaveVil('historia'); });
    const tm = $('#sttime'); if (tm) tm.addEventListener('click', () => { B.vil = null; location.hash = 'time'; });
    Music.fx(won ? 'catch' : 'escape');
  }
  Rank.onProfile(() => { S.st = null; S.redo = null; });
  return { open, load, team, fighters, handLine, end, foe, get st(){ return S.st; }, CHS };
})();
