// ---------- v88 (2026-12-22): duelo interrompido pode continuar. Prefixo rt-.
// Durante um duelo de verdade (e a luta da Copa contra um amigo), a luta fica guardada neste aparelho: uma foto a cada escolha e
// outra logo que a escolha é feita (`act`). Se a página fechar, a ligação cair ou o treinador sair da tela, dá para continuar.
//   * O golpe já escolhido é repetido na volta: fechar a página não serve para trocar de ideia.
//   * O banco (migração 0061) manda no resto: 3 horas de prazo e 3 retomadas por duelo. Passou disso, conta como derrota.
//   * Resultado que não chegou ao servidor fica guardado (`end`) e vai sozinho quando a internet volta.
// Sem a migração, só o envio do resultado guardado funciona; o resto fica como era.
const Keep = (() => {
  const K = { open: null, off: false, skew: 0, sending: null, busy: false, armed: false };
  const HOURS3 = 3 * 36e5;
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const key = () => 'pokehub-duelo:' + Rank.me.id;
  const real = () => !!(B.duel && B.duel.id && !B.duel.train && Rank.me);
  const read = () => { if (!Rank.me) return null; try { const s = JSON.parse(store.get(key()) || 'null'); return s && s.v === 1 && s.duel && s.duel.id && Date.now() - s.at < HOURS3 + 6e5 ? s : null; } catch (e) { return null; } };
  const write = s => store.set(key(), s ? JSON.stringify(s) : '');
  const hour = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;

  // ----- guardar
  function begin(){ if (real()) write({ v: 1, at: Date.now(), duel: B.duel, st: null }); }
  // act = o que o treinador acabou de escolher: { k: 'm', id } golpe · { k: 'c', i } carta · { k: 'i', it, i } item (já gasto na bolsa)
  function mark(act){
    if (!real()) return; const s = read(); if (!s || s.duel.id !== B.duel.id || s.end) return;
    s.st = { you: B.you, cpu: B.cpu, y: B.you.indexOf(B.ay), c: B.cpu.indexOf(B.ac), gmk: B.gmk, used: B.used, phase: B.ay || act ? B.phase : 'pick', field: { ...Hab.F }, start: Duel.startAt, rec: Replay.rec.d, last: Replay.rec.last, act: act || null };
    write(s);
  }
  // a luta acabou: guarda o resultado até o servidor confirmar
  function over(won){
    if (!real()) return; const s = read(); if (!s || s.duel.id !== B.duel.id) return;
    write({ ...s, st: null, start: Duel.startAt, rec: Replay.rec.d, end: { won: !!won, cup: B.duel.cup ? Cup.score() : null } });
  }
  function clear(id){ const s = read(); if (s && s.duel.id === id) write(null); if (K.open && K.open.id === id) K.open = null; paint(); }
  // o envio normal do fim da luta (amigos.js e copa.js): enquanto ele corre, nada é mandado em dobro
  function track(id, p){ K.sending = p; p.then(r => { if (r) clear(id); }, () => {}).then(() => { if (K.sending === p) K.sending = null; }); return p; }

  // ----- resultado que ficou para trás
  async function flush(){
    if (K.sending) { try { await K.sending; } catch (e) {} }
    const s = read(); if (!s || !s.end || !online()) return true;
    if (K.flushing) return K.flushing;
    return K.flushing = (async () => {
      const d = s.duel, e = s.end, left = e.won ? 21000 - (Date.now() - (s.start || 0)) : 0; if (left > 0) await new Promise(z => setTimeout(z, left));
      let r;
      try { r = one(d.cup ? await Rank.rpc('pokehub_cup_end', { ...ids(), p_match: d.cup, p_duel: d.id, p_won: e.won, ...e.cup }) : await Rank.rpc('pokehub_duel_end', { ...ids(), p_duel: d.id, p_won: e.won })); }
      catch (err) { console.warn('retomar', err.message); return false; }
      const u = d.cup ? r.duel || {} : r; clear(d.id);
      if (u.reason || r.reason === 'sem_partida') return true;
      if (u.gained) Market.credit(u.gained, u.coins);
      toast(`Resultado enviado: você ${e.won ? 'venceu' : 'perdeu para'} o time de ${d.nickname}.${u.rated ? ` Ranking: ${u.delta > 0 ? '+' : ''}${u.delta} pontos.` : ''}`);
      if (s.rec) Replay.save(d.id, null, s.rec);
      return true;
    })().finally(() => { K.flushing = null; });
  }
  function toast(t){ const el = document.createElement('div'); el.className = 'rt-toast'; el.setAttribute('role', 'status'); el.textContent = t; document.body.appendChild(el); setTimeout(() => el.remove(), 7000); }

  // ----- o duelo aberto, segundo o servidor. Volta false se não deu para perguntar.
  async function check(){
    if (!online()) { K.open = null; paint(); return false; }
    const sent = await flush(), pid = Rank.me.id; if (!sent) return false;
    if (K.off) return true;
    const was = read();   // só apaga o que já estava guardado antes da pergunta (um duelo novo pode começar no meio)
    try {
      const o = one(await Rank.rpc('pokehub_duel_open', ids())) || null; if (!Rank.me || Rank.me.id !== pid) return false;
      K.open = o; if (o) K.skew = Date.parse(o.now) - Date.now();
      const s = read(); if (s && was && s.duel.id === was.duel.id && !s.end && (!o || o.id !== s.duel.id)) write(null);
    } catch (e) { if (/function|404|PGRST202/i.test(String(e && e.message))) { K.off = true; K.open = null; paint(); return true; } return false; }
    paint(); return true;
  }
  const live = id => !!(real() && B.duel.id === id && B.started && B.you.length && B.phase !== 'over');
  // o que mostrar: null se não há duelo parado
  function card(){
    const o = K.open; if (!o) return null;
    const end = Date.parse(o.ends_at); if (Date.now() + K.skew >= end) return null;
    const s = read(), mine = !!(s && s.duel.id === o.id && !s.end), lv = live(o.id), st = mine && s.st, till = hour(end - K.skew);
    const up = l => l.filter(f => f.hp > 0).length, turn = st && st.rec ? st.rec.ev.filter(e => e[0] === 'n').length : 0;
    return { o, s: mine ? s : null, lv, till, can: lv || mine && o.left > 0,
      where: st ? `${turn ? `Turno ${turn}. ` : ''}${up(st.you)} de pé no seu time, ${up(st.cpu)} no outro.` : mine ? 'A luta ainda não tinha começado.' : '',
      note: lv ? `Termine até ${till}, senão conta como derrota.` : !mine ? `Continue no aparelho em que você começou, até ${till}. Depois disso, conta como derrota.`
        : o.left > 0 ? `Continue até ${till}, senão conta como derrota. Dá para voltar mais ${pl(o.left, 'vez', 'vezes')}.` : `Você já voltou 3 vezes a este duelo. Às ${till} ele conta como derrota.` };
  }
  const face = o => avatarImg(o.avatar) || '';
  function paint(){
    const c = card(), box = $('#dukeep');
    if (box) box.innerHTML = !c ? '' : `<div class="rt-card"><span class="rt-av">${face(c.o)}</span><span class="rt-tx"><b>${c.o.cup ? 'LUTA DA COPA' : 'DUELO'} EM ANDAMENTO</b><strong>Contra ${esc(c.o.nickname)}</strong><small>${c.where} ${c.note}</small></span>
      <span class="rt-act">${c.can ? '<button type="button" class="btn primary" data-rt="go">Continuar</button>' : ''}<button type="button" class="btn${K.armed ? ' armed' : ''}" data-rt="quit">${K.armed ? 'Confirmar derrota' : 'Desistir'}</button></span><span class="rt-err" id="rterr" role="alert"></span></div>`;
    const old = $('#rthub'), tb = $('#hbteam');
    if (!c || !c.can) { if (old) old.remove(); }
    else if (tb) {
      const b = old || document.createElement('button');
      if (!old) { b.className = 'mitem hb-team rt-hub'; b.id = 'rthub'; b.type = 'button'; b.dataset.go = 'amigos'; b.addEventListener('click', () => Duel.wantKeep()); tb.before(b); }
      b.setAttribute('aria-label', `Continuar o duelo contra ${c.o.nickname}, até ${c.till}`);
      b.innerHTML = `<span class="rt-av">${face(c.o)}</span><span class="hb-team-l"><b>CONTINUAR DUELO</b><small>Contra ${esc(c.o.nickname)}, até ${c.till}</small></span><span class="hb-play-arr" aria-hidden="true">&#9654;</span>`;
    }
    try { Notice.refresh(); } catch (e) {}
  }
  const fail = t => { Music.fx('nope'); const el = $('#rterr'); if (el) el.textContent = t; else toast(t); };

  // ----- continuar
  async function go(){
    if (K.busy) return; K.busy = true;
    try {
      if (!(await check())) return fail('Sem conexão com o servidor. A luta continua guardada: tente de novo.');
      const c = card(); if (!c || !c.can) return fail(c ? c.note : 'Este duelo não está mais aberto.');
      // ainda está na memória (só trocou de tela): volta para a luta sem gastar uma retomada
      if (c.lv) { Gym.mode = 'duel'; Gym.tabs(); Gym.showBt(); drawAll(); return; }
      await whenIdle();
      const s = read(); let left;
      try { left = one(await Rank.rpc('pokehub_duel_resume', { ...ids(), p_duel: c.o.id })); } catch (e) { return fail('Sem conexão com o servidor. A luta continua guardada: tente de novo.'); }
      if (!s || left == null || left < 0) { await check(); return fail('Não dá mais para voltar a este duelo.'); }
      K.open.left = left;
      await play(s);
    } finally { K.busy = false; }
  }
  async function play(s){
    B.free = false; B.gym = B.league = B.tower = B.vil = null; B.duel = s.duel; Gym.mode = 'duel'; Gym.tabs(); Gym.showBt(); beep(880, .08); setTimeout(() => beep(1320, .1), 90);
    const st = s.st; if (!st) return newMatch();
    const run = B.run = (B.run || 0) + 1;
    Object.assign(B, { started: true, busy: true, phase: 'idle', item: null, bagOpen: false, foeT: null, ay: null, ac: null });
    const [back] = await Promise.all([getBack(), Hab.load(), Golpe.load(), Bag.load && Bag.load()]); if (run !== B.run) return;
    const D = B.duel, rec = Replay.rec;
    Object.assign(B, { you: st.you, cpu: st.cpu, back, gmk: st.gmk, used: st.used || {}, ay: st.you[st.y] || null, ac: st.cpu[st.c] || null });
    rec.on = false; Hab.reset(); Object.assign(Hab.F, st.field); Hab.drawField(); Duel.stageStart(st.start);
    for (const q of ['#bmc', '#bmy', '#bhc', '#bhy']) { const el = $(q); el.hidden = true; el.classList.remove('dmax'); }
    $('#bfinal').hidden = true; $('#blog').innerHTML = ''; $('#bmoves').innerHTML = '';
    $('#bfoe').innerHTML = foeImg('foespr') + `<span>${esc(pixTxt(foeShort()))}</span>`; SPR.setBg($('#bfield'), duelBg(D));
    $('#bnew').textContent = D.cup ? 'Sair da luta da Copa' : 'Voltar aos amigos'; delete $('#bnew').dataset.armed;
    for (const [side, f] of [['cpu', B.ac], ['you', B.ay]]) if (f) {
      showMon(side, f); const el = sideEl(side);
      if (f.dmax) el.classList.add('dmax'); if (f.hp <= 0) el.classList.add('faint'); if (f.semi) el.style.opacity = '0';
    }
    rec.d = st.rec; rec.last = st.last || {};
    log(`<strong>${D.cup ? 'Luta da Copa retomada' : 'Duelo retomado'} contra ${esc(D.nickname)}!</strong> A luta continua de onde parou.`);
    drawAll(); say('A luta continua de onde parou!'); await sleep(1300); if (run !== B.run) return;
    rec.on = !!st.rec;   // daqui em diante a gravação do replay segue
    // fechou durante a abertura, antes de o adversário mandar o primeiro
    if (!B.ac) { B.ac = B.cpu[Math.floor(Math.random() * B.cpu.length)]; say(`${foeSent()} ${B.ac.name}!`); log(`${esc(foeSent())} ${esc(B.ac.name)} para o campo.`); await sendOut('cpu', B.ac); if (run !== B.run) return; }
    B.phase = st.phase; const a = st.act;
    if (a && a.k === 'm') return playTurn(B.ay.charging || B.ay.moves.find(m => m.id === a.id) || B.ay.moves[0]);
    if (a && a.k === 'c') return chooseCard(B.you[a.i]);
    if (a && a.k === 'i') return applyItem(a.it, B.you[a.i]);
    B.busy = false; say(B.phase === 'pick' ? 'Escolha o seu Pokémon no Disco de Duelo.' : `O que ${B.ay.name} vai fazer?`); mark(); drawAll();
  }

  // ----- antes de abrir outro duelo. Volta true se o novo não pode começar agora.
  // next = { name, go }: go() abre o novo mesmo assim, e o servidor fecha o que estava aberto como desistência
  async function guard(next){
    if (K.sending) { try { await K.sending; } catch (e) {} }
    if (!(await check())) { const s = read(); if (!s) return false; toast('Sem conexão com o servidor: o duelo anterior ainda está guardado. Tente de novo quando a internet voltar.'); Music.fx('nope'); return true; }
    const c = card(); if (!c) return false;
    const again = c.o.cup && next.cup === c.o.cup, vs = esc(c.o.nickname);
    Pop.open('rtpop', `<h2 class="rw-h">VOCÊ TEM UM DUELO ABERTO</h2><p class="rw-sub">Contra <b>${vs}</b>. ${c.where} ${c.note}</p>
      <p class="rw-sub">${again ? 'Recomeçar esta luta do zero' : `Desafiar ${esc(next.name || 'outro treinador')} agora`} conta como derrota no duelo contra ${vs}.</p>
      <div class="rt-pact">${c.can ? '<button type="button" class="btn primary" data-rtp="go">Continuar o duelo</button>' : ''}<button type="button" class="btn" data-rtp="new">${again ? 'Recomeçar do zero' : 'Desistir e começar outro'}</button></div>`, 'Duelo em andamento');
    Pop.el.addEventListener('click', e => { const b = e.target.closest('[data-rtp]'); if (!b) return; Pop.close(true); Music.blip(880, .05); if (b.dataset.rtp === 'go') go(); else { if (B.duel && B.duel.id === c.o.id) B.duel = null; next.go(); } });
    return true;
  }
  async function quit(){
    if (!K.armed) { K.armed = true; paint(); setTimeout(() => { if (K.armed) { K.armed = false; paint(); } }, 4000); return; }
    K.armed = false; const c = card(); if (!c || K.busy) return paint(); K.busy = true;
    await whenIdle();
    try { await Rank.rpc('pokehub_duel_quit', ids()); } catch (e) { K.busy = false; paint(); return fail('Sem conexão com o servidor. Tente de novo.'); }
    K.busy = false; if (B.duel && B.duel.id === c.o.id) B.duel = null; clear(c.o.id); Duel.show();
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-rt]'); if (!b) return; Music.blip(880, .05); if (b.dataset.rt === 'go') go(); else quit(); });
  addEventListener('online', () => setTimeout(check, 1500));
  setInterval(() => { const s = read(); if (s && s.end && !K.sending) flush(); else if (K.open && !card()) check(); }, 45000);
  Rank.onProfile(() => { K.open = null; K.off = false; check(); });
  return { begin, mark, over, track, check, card, guard, go, paint, _: K };
})();
