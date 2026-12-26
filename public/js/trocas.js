// ---------- v11 (2026-12-13): Trocas de Pokémon entre treinadores (migração 0021)
// Quem propõe escolhe o treinador, o Pokémon dele que quer e o seu que oferece, e confirma. O outro aceita ou recusa
// (confirmando de novo). O banco confere tudo na hora de aceitar e troca os donos.
const Trade = (() => {
  const T = { data: null, step: 0, who: null, their: [], want: null, offer: null, q: '', people: [], busy: false, lastCheck: 0, pre: null, mineQ: '' };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const nm = sid => (S.byId.get(sid) || [0, '#' + sid])[1];
  const spr = (sid, sh) => (sh && S.shiny[sid]) || S.front[sid] || '';
  const mon = (sid, sh, lv, nick) => `<span class="tr-mon"><img src="${spr(sid, sh)}" alt=""><b>${esc(nick || nm(sid))}${sh ? ' ★' : ''}</b><small>${lv != null ? 'Nv. ' + lv : ''}</small></span>`;
  const msg = t => { const el = $('#trmsg'); if (el) { el.textContent = t || ''; el.hidden = !t; } };
  const errTxt = e => { const m = String(e && e.message || '');
    return /function|404|PGRST202/i.test(m) ? 'O servidor ainda não tem as trocas (falta rodar a migração 0021 no Supabase).'
      : /muitas/.test(m) ? 'Você já tem 5 propostas abertas. Cancele uma para enviar outra.' : /ja oferecido/.test(m) ? 'Esse Pokémon já está numa proposta sua aberta.'
      : /nao encontrado/.test(m) ? 'Um dos Pokémon não está mais no PC.' : /preso ao dono/.test(m) ? 'Um dos Pokémon ' + LOCK : /fechada/.test(m) ? 'Essa proposta já foi fechada.' : 'Sem conexão com o servidor. Tente de novo.'; };

  // v102 (0068): quem nasceu do ovo misterioso da beta fica com o dono atual. O banco também recusa.
  const locked = c => !!c && c.origin === 'beta';
  const LOCK = 'nasceu do ovo misterioso da versão beta e não pode ser trocado.';

  async function load(){ T.data = one(await Rank.rpc('pokehub_trade_list', ids())); return T.data; }
  async function enter(){
    if (!online()) { $('#trlists').innerHTML = '<div class="rnote">As trocas precisam do servidor online (Supabase). Entre com o seu perfil na versão publicada.</div>'; $('#trnew').hidden = true; return; }
    $('#trnew').hidden = false; msg('');
    if (!Safari.loaded) await Safari.load();
    $('#trlists').innerHTML = '<div class="rnote">Carregando trocas...</div>';
    try { await Promise.all([load(), Duel.loadTeam()]); draw(); } catch (e) { $('#trlists').innerHTML = `<div class="rnote">${errTxt(e)}</div>`; }
    if (T.pre) { const p = T.pre; T.pre = null; openBuild(p); }
  }
  function leave(){ closeBuild(); }
  function draw(){
    const d = T.data; if (!d) return;
    const when = t => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const inc = d.incoming.map(t => `<div class="tr-row in" data-id="${t.id}"><div class="du-who">${avatarImg(t.avatar) || ''}<span><b>${esc(t.nickname)}</b><small>oferece · ${when(t.created_at)}</small></span></div>
        <div class="tr-swap">${mon(t.offer_species, t.offer_shiny, t.offer_level)}<i aria-hidden="true">⇄</i>${mon(t.want_species, t.want_shiny, t.want_level)}</div>
        <div class="tr-btns"><button class="btn primary" data-acc="${t.id}">Aceitar</button><button class="btn" data-dec="${t.id}">Recusar</button></div></div>`).join('');
    const out = d.outgoing.map(t => `<div class="tr-row out"><div class="du-who">${avatarImg(t.avatar) || ''}<span><b>${esc(t.nickname)}</b><small>aguardando · ${when(t.created_at)}</small></span></div>
        <div class="tr-swap">${mon(t.offer_species, t.offer_shiny, t.offer_level)}<i aria-hidden="true">⇄</i>${mon(t.want_species, t.want_shiny, t.want_level)}</div>
        <div class="tr-btns"><button class="btn" data-can="${t.id}">Cancelar</button></div></div>`).join('');
    const ST = { aceita: 'aceita', recusada: 'recusada', cancelada: 'cancelada', expirada: 'expirou', invalida: 'não valeu (um Pokémon saiu do PC)' };
    const hist = d.history.map(t => `<div class="du-ev ${t.status === 'aceita' ? 'w' : 'l'}"><i>${t.status === 'aceita' ? '✓' : '×'}</i><span>${t.mine ? 'Você ofereceu' : `<b>${esc(t.nickname)}</b> ofereceu`} ${esc(nm(t.offer_species))} por ${esc(nm(t.want_species))}${t.mine ? ` de <b>${esc(t.nickname)}</b>` : ''}: ${ST[t.status] || t.status}</span><small>${t.done_at ? when(t.done_at) : ''}</small></div>`).join('');
    $('#trlists').innerHTML = `<div class="du-sec"><h3>RECEBIDAS <span class="tr-n">${d.incoming.length}</span></h3>${inc || '<div class="rnote">Nenhuma proposta recebida.</div>'}</div>
      <div class="du-sec"><h3>ENVIADAS <span class="tr-n">${d.outgoing.length}/5</span></h3>${out || '<div class="rnote">Nenhuma proposta enviada.</div>'}</div>
      <div class="du-sec"><h3>HISTÓRICO</h3><div class="du-log">${hist || '<div class="rnote">Nenhuma troca ainda.</div>'}</div></div>`;
    badge(d.incoming.length);
  }
  function badge(n){ document.querySelectorAll('.trtag').forEach(t => { t.hidden = !n; t.textContent = n > 9 ? '9+' : n; }); }
  async function check(){
    if (!online() || Date.now() - T.lastCheck < 60000) return; T.lastCheck = Date.now();
    try { const d = await load(); badge(d.incoming.length); } catch (e) {}
  }

  // ----- nova troca: 1) treinador  2) Pokémon dele  3) o seu  4) confirmar
  function openBuild(preOffer){
    T.step = 1; T.who = null; T.want = null; T.offer = preOffer || null; T.their = []; T.q = '';
    $('#trbuild').hidden = false; $('#trnew').hidden = true; msg('');
    drawBuild(); searchPeople('');
    $('#trbuild').scrollIntoView({ block: 'nearest' });
  }
  function closeBuild(){ T.step = 0; const b = $('#trbuild'); if (b) { b.hidden = true; b.innerHTML = ''; } const n = $('#trnew'); if (n && online()) n.hidden = false; }
  async function searchPeople(q){
    T.q = q;
    const f = q.trim().replace(/[^\p{L}\p{N}_ .-]/gu, '');
    try { T.people = await Rank.api(`pokehub_profiles?select=id,nickname,avatar,pokehub_catches!inner(id)&pokehub_catches.limit=1&id=neq.${Rank.me.id}${f ? `&nickname=ilike.*${encodeURIComponent(f)}*` : ''}&order=created_at.desc&limit=24`) || []; }
    catch (e) { T.people = null; }
    if (T.step === 1) drawBuild();
  }
  async function pickWho(p){
    T.who = p; T.step = 2; T.their = []; T.theirQ = ''; T.wait = true; drawBuild();
    // v105: de 1.000 em 1.000 até o fim (antes parava em 600)
    const all = async (cols, order) => { const out = []; for (let off = 0; off < 100000; off += 1000) { const l = await Rank.api(`pokehub_catches?select=${cols}&profile_id=eq.${p.id}&order=${order}&limit=1000&offset=${off}`) || []; out.push(...l); if (l.length < 1000) break; } return out; };
    let l; try { l = await all('id,species,shiny,nickname,level,form,origin', 'level.desc,id.desc'); }
    catch (e) { try { l = await all('id,species,shiny,nickname', 'id.desc'); } catch (x) { l = null; } }
    if (T.who !== p) return; T.their = l; T.wait = false;
    if (T.step === 2) drawBuild();
  }
  const grid = (list, sel, attr) => `<div class="tr-grid">${list.map(c => `<button class="pc-slot${c.id === sel ? ' on' : ''}${locked(c) ? ' tr-lock' : ''}"${locked(c) ? ' aria-disabled="true"' : ''} ${attr}="${c.id}" title="${esc(c.nickname || nm(c.species))}${c.level != null ? ' · Nv. ' + c.level : ''}${locked(c) ? ' · não pode ser trocado' : ''}"><img src="${catchSprite(c)}" alt=""${c.form ? ' class="lximg"' : ''}>${c.shiny ? '<span class="shiny"><i class="star">★</i></span>' : ''}${c.level != null ? `<span class="lvtag">${c.level}</span>` : ''}${locked(c) ? '<span class="tr-lk" aria-hidden="true">🔒</span>' : ''}</button>`).join('')}</div>`;
  const none = '<div class="rnote">Nenhum Pokémon com esse nome.</div>';
  const theirs = () => { const l = T.their.filter(monFinder(T.theirQ)); return `<input class="du-search" id="trtq" type="search" placeholder="Buscar entre os ${T.their.length} Pokémon" maxlength="16" value="${esc(T.theirQ || '')}" autocomplete="off" spellcheck="false" autocapitalize="off" aria-label="Buscar no PC de ${esc(T.who.nickname)}">${l.length ? grid(l, T.want && T.want.id, 'data-want') : none}`; };
  function drawBuild(){
    const box = $('#trbuild'); if (!box || !T.step) return;
    const steps = ['Treinador', 'Pokémon dele', 'Seu Pokémon', 'Confirmar'].map((s, i) => `<span class="${i + 1 === T.step ? 'on' : i + 1 < T.step ? 'ok' : ''}">${i + 1}. ${s}</span>`).join('');
    let inner = '';
    if (T.step === 1) {
      inner = `<input class="du-search" id="trq" type="search" placeholder="Buscar treinador pelo apelido" maxlength="16" value="${esc(T.q)}" autocomplete="off" spellcheck="false" autocapitalize="off" aria-label="Buscar treinador">
        <div class="tr-people">${T.people === null ? '<div class="rnote">Não foi possível buscar agora.</div>' : !T.people.length ? '<div class="rnote">Nenhum treinador encontrado.</div>'
          : T.people.map(p => `<button class="tr-person" data-who="${p.id}">${avatarImg(p.avatar) || ''}<b>${esc(p.nickname)}</b></button>`).join('')}</div>`;
    } else if (T.step === 2) {
      inner = `<p class="tr-q">Qual Pokémon de <b>${esc(T.who.nickname)}</b> você quer?</p>${T.their === null ? '<div class="rnote">Não foi possível abrir o PC dele.</div>' : T.wait ? '<div class="rnote">Carregando o PC...</div>' : !T.their.length ? '<div class="rnote">O PC dele está vazio.</div>' : theirs()}`;
    } else if (T.step === 3) {
      const mine = Safari.catches.filter(monFinder(T.mineQ));
      inner = `<p class="tr-q">Você quer ${mon(T.want.species, T.want.shiny, T.want.level, T.want.nickname)}. O que você oferece?</p>
        <input class="du-search" id="trmq" type="search" placeholder="Filtrar o seu PC" maxlength="16" value="${esc(T.mineQ)}" autocomplete="off" aria-label="Filtrar o seu PC">${mine.length || !T.mineQ ? grid(mine, T.offer, 'data-offer') : none}`;
    } else {
      const o = Safari.catches.find(c => c.id === T.offer);
      inner = `<div class="tr-confirm"><div><small>VOCÊ DÁ</small>${mon(o.species, o.shiny, o.level, o.nickname)}</div><i aria-hidden="true">⇄</i><div><small>VOCÊ RECEBE</small>${mon(T.want.species, T.want.shiny, T.want.level, T.want.nickname)}</div></div>
        <p class="tr-q">A proposta vai para <b>${esc(T.who.nickname)}</b>, que precisa aceitar. Até lá os dois Pokémon continuam com os donos. ${o.id && isInTeam(o.id) ? '<b>Atenção: esse Pokémon está no seu time de batalha e sai dele se a troca acontecer.</b>' : ''}</p>
        <button class="btn primary" id="trsend">Confirmar e enviar</button>`;
    }
    box.innerHTML = `<div class="tr-steps">${steps}</div>${inner}<div class="tr-nav">${T.step > 1 ? '<button class="btn" id="trback">‹ Voltar</button>' : ''}<button class="btn" id="trclose">Cancelar</button></div>`;
    const q = $('#trq'); if (q) { q.addEventListener('input', () => { clearTimeout(T.qt); T.qt = setTimeout(() => searchPeople(q.value), 300); }); if (T.step === 1 && document.activeElement !== q && !matchMedia('(pointer:coarse)').matches) q.focus(); }
    for (const [id, k] of [['#trmq', 'mineQ'], ['#trtq', 'theirQ']]) { const mq = $(id); if (mq) mq.addEventListener('input', () => { T[k] = mq.value; const pos = mq.selectionStart; drawBuild(); const m2 = $(id); m2.focus(); try { m2.setSelectionRange(pos, pos); } catch (e) {} }); }
  }
  const refuse = c => { Music.fx('nope'); msg(`${c.nickname || nm(c.species)} ${LOCK}`); $('#trmsg').scrollIntoView({ block: 'nearest' }); };
  const isInTeam = id => { const t = Duel.team; return !!(t && ((t.catches || []).includes(id) || (t.def_catches || []).includes(id))); };
  async function send(btn){
    if (T.busy) return;
    if (!btn.classList.contains('armed')) { btn.classList.add('armed'); btn.textContent = 'Toque de novo para enviar'; return; }
    T.busy = true; btn.disabled = true;
    try { T.data = one(await Rank.rpc('pokehub_trade_propose', { ...ids(), p_to: T.who.id, p_offer: T.offer, p_want: T.want.id })); Music.fx('item'); closeBuild(); draw(); msg(`Proposta enviada para ${T.who.nickname}!`); }
    catch (e) { Music.fx('nope'); msg(errTxt(e)); btn.disabled = false; btn.classList.remove('armed'); btn.textContent = 'Confirmar e enviar'; }
    finally { T.busy = false; }
  }
  async function respond(id, accept, btn){
    if (T.busy) return;
    if (accept && !btn.classList.contains('armed')) {
      btn.classList.add('armed'); btn.textContent = 'Confirmar troca?';
      const t = T.data.incoming.find(x => x.id === id); if (t) msg(`Você vai dar ${nm(t.want_species)} e receber ${nm(t.offer_species)}. ${isInTeam(t.want_catch) ? `Atenção: ${nm(t.want_species)} está no seu time de batalha e sai dele se você trocar. ` : ''}Toque de novo em "Confirmar troca?" para trocar.`);
      return;
    }
    T.busy = true;
    try {
      const r = one(await Rank.rpc('pokehub_trade_respond', { ...ids(), p_trade: id, p_accept: accept })); T.data = r; draw();
      if (r.result === 'aceita') {
        Music.fx('catch'); msg('Troca feita! O novo Pokémon já está no seu PC.'); await Safari.load(); try { await Duel.loadTeam(); } catch (e) {}
        // v31: quem evolui por troca evolui na hora (o aviso aparece para os dois jogadores)
        const got = Safari.catches.find(c => c.id === r.got);
        if (got && got.trade_evo_from) msg(`Troca feita! ${Safari.nameOf(got.trade_evo_from)} chegou e evoluiu para ${Safari.nameOf(got.species)}!`);
        try { EvoItems.check(true); } catch (e) {}
      }
      else if (r.result === 'invalida') { Music.fx('nope'); msg('A troca não valeu: um dos Pokémon não está mais no PC.'); }
      else msg('Proposta recusada.');
    } catch (e) { Music.fx('nope'); msg(errTxt(e)); }
    finally { T.busy = false; }
  }
  async function cancel(id){
    if (T.busy) return; T.busy = true;
    try { T.data = one(await Rank.rpc('pokehub_trade_cancel', { ...ids(), p_trade: id })); draw(); msg('Proposta cancelada.'); }
    catch (e) { msg(errTxt(e)); } finally { T.busy = false; }
  }
  $('#tradeview').addEventListener('click', e => {
    const t = e.target;
    if (t.closest('#trnew')) { openBuild(null); return; }
    if (t.closest('#trclose')) { closeBuild(); return; }
    if (t.closest('#trback')) { T.step = Math.max(1, T.step - 1); drawBuild(); return; }
    if (t.closest('#trsend')) { send(t.closest('#trsend')); return; }
    const w = t.closest('[data-who]'); if (w) { const p = T.people.find(x => x.id === w.dataset.who); if (p) { Music.blip(880, .04); pickWho(p); } return; }
    const wa = t.closest('[data-want]'); if (wa) { const c = T.their.find(x => x.id === +wa.dataset.want); if (locked(c)) { refuse(c); return; } T.want = c; msg(''); Music.blip(880, .04); T.step = T.offer ? 4 : 3; drawBuild(); return; }
    const of = t.closest('[data-offer]'); if (of) { const c = Safari.catches.find(x => x.id === +of.dataset.offer); if (locked(c)) { refuse(c); return; } T.offer = c.id; msg(''); Music.blip(880, .04); T.step = 4; drawBuild(); return; }
    const a = t.closest('[data-acc]'); if (a) { respond(+a.dataset.acc, true, a); return; }
    const d = t.closest('[data-dec]'); if (d) { respond(+d.dataset.dec, false, d); return; }
    const c = t.closest('[data-can]'); if (c) { cancel(+c.dataset.can); return; }
  });
  // vindo do PC ("Trocar"): abre a proposta com o seu Pokémon já escolhido
  function offer(id){ if ($('#tradeview').hidden) T.pre = id; else openBuild(id); }
  Rank.onProfile(() => { T.data = null; T.lastCheck = 0; badge(0); });
  return { enter, leave, check, offer, locked, LOCK };
})();
