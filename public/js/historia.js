// ---------- v59 (2026-12-20): Modo História (#historia). Capítulo 1, "A Pedra Aurora": o rival Ravi, o roubo da Pedra Aurora
// pela Equipe Eclipse e o Comandante Nox no Bosque. Cada parte é uma cena (data/cenas/historia-1-N.json, motor js/cena.js);
// as partes 1, 2 e 4 terminam numa batalha (usa o modo B.vil de batalha.js com B.vil.story = parte) e têm uma cena depois
// da vitória (historia-1-Nb). O servidor guarda as partes feitas e paga cada prêmio uma vez (migração 0042).
const Story = (() => {
  const CH = { n: 1, name: 'A Pedra Aurora', sub: 'A Equipe Eclipse quer roubar a pedra que acalma os Pokémon da Vila Aurora.' };
  const PARTS = [
    { n: 1, name: 'O rival', desc: 'Ravi, o ajudante da Professora Celeste, quer testar você numa batalha.', prize: '200 PokéMoedas + 3 Great Balls',
      foe: { name: 'Rival Ravi', short: 'Ravi', spr: 'acetrainer', team: [133, 396, 258, 179, 58], lv: 44 } },
    { n: 2, name: 'O roubo', desc: 'A Equipe Eclipse invade o laboratório atrás da Pedra Aurora.', prize: '300 PokéMoedas + 2 Ultra Balls',
      foe: { name: 'Equipe Eclipse', short: 'Eclipse', spr: 'rocketgruntf', team: [23, 109, 41, 261, 509], lv: 47 } },
    { n: 3, name: 'Pistas no Bosque', desc: 'Siga as pegadas do Bigode com o Ravi.', prize: '150 PokéMoedas', foe: null },
    { n: 4, name: 'Confronto no Bosque', desc: 'O Comandante Nox espera na tenda da Equipe Eclipse.', prize: '500 PokéMoedas + 1 Revive + 1 Diamante',
      foe: { name: 'Comandante Nox', short: 'Nox', spr: 'psychic', team: [197, 359, 430, 229, 302], lv: 50 } },
  ];
  const S = { st: null, busy: false, msg: '', pending: null };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const lkey = () => 'pokehub-historia:' + (Rank.me && Rank.me.id || 'local');
  const lload = () => { let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} return d && typeof d === 'object' ? d : { parts_done: 0 }; };
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  const part = n => PARTS[n - 1];
  const done = () => S.st ? S.st.parts_done : 0;

  async function load(){
    S.st = null;
    if (online()) { try { S.st = one(await Rank.rpc('pokehub_story_state', ids())); S.st.server = true; } catch (e) { console.warn('historia', e.message); } }
    if (!S.st) S.st = { ...lload(), local: true };
    return S.st;
  }

  // ----- janela do capítulo
  function html(){
    const d = done(), pct = d / PARTS.length * 100;
    const cards = PARTS.map(p => {
      const ok = p.n <= d, now = p.n === d + 1;
      return `<li class="st-part${ok ? ' ok' : now ? ' now' : ' lock'}">
        <span class="st-n" aria-hidden="true">${ok ? '✓' : p.n}</span>
        <span class="st-tx"><b>Parte ${p.n} · ${esc(p.name)}</b><small>${esc(p.desc)}</small><em>${p.foe ? 'Cena e batalha' : 'Cena'} · Prêmio: ${esc(p.prize)}</em></span>
        ${ok ? `<button type="button" class="btn" data-st-rever="${p.n}">Rever cena</button>`
          : now ? `<button type="button" class="btn primary" data-st-play="${p.n}" ${S.busy ? 'disabled' : ''}>Jogar</button>`
          : '<span class="st-lock">Bloqueada</span>'}</li>`; }).join('');
    return `<h2 class="rw-h">MODO HISTÓRIA</h2>
      <div class="st-ch"><span class="st-chn">Capítulo ${CH.n}</span><b>${esc(CH.name)}</b><small>${esc(CH.sub)}</small>
        <div class="st-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${PARTS.length}" aria-valuenow="${d}" aria-label="Partes concluídas"><i style="width:${pct}%"></i></div>
        <span class="st-cnt">${d} de ${PARTS.length} partes</span></div>
      <div class="rw-msg" aria-live="polite">${S.msg || ''}</div>
      <ol class="st-list">${cards}</ol>
      ${d >= PARTS.length ? '<p class="rw-foot"><b>Capítulo 1 completo!</b> O capítulo 2 chega numa próxima versão.</p>' : ''}
      ${S.st && S.st.local ? '<p class="rw-foot">Sem conexão com o servidor: o progresso fica só neste aparelho e os prêmios não são pagos.</p>' : ''}`;
  }
  function draw(){ const m = Pop.el; if (!m || m.id !== 'stpop') return; m.querySelector('.rwin').innerHTML = html(); }
  async function open(){
    if (!Rank.me) { Rank.ask(open); return; }
    Pop.open('stpop', '<div class="rnote">Carregando...</div>', 'Modo História');
    const m = Pop.el;
    m.addEventListener('click', e => {
      const p = e.target.closest('[data-st-play]'), r = e.target.closest('[data-st-rever]');
      if (p && !p.disabled) play(+p.dataset.stPlay); else if (r) rever(+r.dataset.stRever);
    });
    if (S.pending) { try { await S.pending; } catch (e) {} S.pending = null; }
    await load(); draw();
    S.msg = '';
  }
  const reopen = msg => { S.msg = msg || ''; if (location.hash === '#historia') open(); else location.hash = 'historia'; };

  // ----- jogar uma parte: cena, batalha (se tiver) e prêmio
  async function play(n){
    if (S.busy || n !== done() + 1) return;
    const p = part(n); Pop.close(true);
    await Cena.play(`historia-${CH.n}-${n}`);
    if (p.foe) { fight(n); return; }
    S.busy = true; const r = await finish(n); S.busy = false;
    reopen(r);
  }
  async function rever(n){
    Pop.close(true);
    await Cena.play(`historia-${CH.n}-${n}`);
    if (part(n).foe) await Cena.play(`historia-${CH.n}-${n}b`);
    reopen('');
  }
  async function fight(n){
    if (S.busy) return; S.busy = true;
    try {
      if (online() && !(S.st && S.st.local)) { try { await Rank.rpc('pokehub_story_start', { ...ids(), p_part: n }); } catch (e) { console.warn('historia', e.message); } }
      await whenIdle();
      B.gym = null; B.league = null; B.duel = null; B.tower = null; B.vil = { round: 1, at: Date.now(), story: n };
      Gym.mode = 'villain'; Gym.tabs(); Gym.showBt();
      Music.blip(330, .1); setTimeout(() => Music.blip(260, .12), 120);
      newMatch();
      location.hash = 'viloes';
    } finally { S.busy = false; }
  }
  // registra a parte (servidor ou aparelho) e devolve o texto do resultado
  async function finish(n){
    if (online() && !(S.st && S.st.local)) {
      try {
        const r = one(await Rank.rpc('pokehub_story_done', { ...ids(), p_part: n }));
        S.st = { ...r, server: true };
        if (r.reason === 'rapido') return 'Batalha rápida demais: o servidor não registrou. Jogue a parte de novo.';
        if (r.reason === 'sem_batalha') return 'Esta batalha não está mais aberta no servidor. Jogue a parte de novo.';
        if (r.reason) return 'Esta parte já foi registrada.';
        Reward.refresh(r.coins);
        const dg = (r.got || []).filter(g => g.kind === 'diamonds').reduce((t, g) => t + g.qty, 0); if (dg && typeof Gem !== 'undefined' && Gem.v != null) Gem.set(Gem.v + dg);
        Music.fx('catch');
        return `Parte ${n} concluída! Você ganhou: ${esc(Reward.gotText(r.got))}.`;
      } catch (e) { console.warn('historia', e.message); return 'Sem conexão com o servidor. A parte não foi registrada; tente de novo.'; }
    }
    const d = lload(); if (d.parts_done === n - 1) { d.parts_done = n; lsave(d); } S.st = { ...d, local: true };
    return `Parte ${n} concluída!`;
  }

  // ----- ligações com batalha.js (modo B.vil com B.vil.story)
  const foe = () => { const p = B.vil && B.vil.story && part(B.vil.story); return p && p.foe; };
  function team(){ const f = foe(); return { list: f.team.slice(), lv: f.lv }; }
  function end(won, box){
    const n = B.vil.story, p = part(n);
    // o servidor exige 20 s de batalha: espera o que falta antes de registrar
    if (won) S.pending = (async () => { const left = 20500 - (Date.now() - (B.vil && B.vil.at || 0)); if (left > 0) await new Promise(z => setTimeout(z, left)); return finish(n); })();
    box.innerHTML = `<div class="final"><h2 style="color:${won ? 'var(--good)' : 'var(--bad)'}">${won ? `Você venceu ${esc(p.foe.name)}!` : `${esc(p.foe.name)} venceu...`}</h2>
      <span>${won ? 'A história continua.' : 'Cure seus Pokémon e tente de novo. A cena não precisa ser vista outra vez.'}</span>
      <span class="eggline" id="begg"></span>
      <div class="fbtns">${won ? '<button class="btn primary" id="stgo">Continuar a história</button>' : '<button class="btn primary" id="stagain">Tentar de novo</button><button class="btn" id="stback">Voltar à história</button>'}</div></div>`;
    const go = $('#stgo'), again = $('#stagain'), back = $('#stback');
    if (go) go.addEventListener('click', async () => {
      go.disabled = true; B.vil = null;
      await Cena.play(`historia-${CH.n}-${n}b`);
      let msg = ''; try { msg = await S.pending; } catch (e) {} S.pending = null;
      reopen(msg);
    });
    if (again) again.addEventListener('click', () => { B.vil = null; fight(n); });
    if (back) back.addEventListener('click', () => { B.vil = null; location.hash = 'historia'; });
    Music.fx(won ? 'catch' : 'escape');
  }
  Rank.onProfile(() => { S.st = null; });
  return { open, load, team, end, foe, get st(){ return S.st; }, PARTS };
})();
