const PC = (() => {
  const P = { box: 0, sel: null, sort: 'new', filt: 'all', q: '', booted: false, armed: 0 };
  const PER = 30;
  const side = $('#pcside');
  // v75: filtros do PC (busca, IVs, brilhantes, evolução) e ordem por IVs
  const ivOf = c => IV.ofCatch(c.id);
  const FILT = {
    all: () => true,
    iv3: c => IV.grade(ivOf(c)).s >= 3, iv2: c => IV.grade(ivOf(c)).s >= 2, iv1: c => IV.grade(ivOf(c)).s >= 1, iv0: c => IV.grade(ivOf(c)).s === 0,
    perf: c => ivOf(c).includes(31), shiny: c => !!c.shiny, evo: c => Evo.ready(c), lv100: c => (c.level || 0) >= 100, team: c => inTeam(c.id) };
  const inTeam = id => { try { const t = Duel.team; return !!(t && ((t.catches || []).includes(id) || (t.def_catches || []).includes(id))); } catch (e) { return false; } };
  const ivMode = () => /^iv/.test(P.sort) || /^(iv|perf)/.test(P.filt);
  function sorted(){
    const q = P.q.trim().toLowerCase(), f = FILT[P.filt] || FILT.all;
    const l = Safari.catches.filter(c => f(c) && (!q || Safari.label(c).toLowerCase().includes(q) || Safari.nameOf(c.species).toLowerCase().includes(q) || String(c.species) === q));
    if (P.sort === 'iv') l.sort((a, b) => IV.sum(ivOf(b)) - IV.sum(ivOf(a)) || b.id - a.id);
    else if (/^iv\d$/.test(P.sort)) { const k = +P.sort[2]; l.sort((a, b) => ivOf(b)[k] - ivOf(a)[k] || IV.sum(ivOf(b)) - IV.sum(ivOf(a)) || b.id - a.id); }
    if (P.sort === 'dex') l.sort((a, b) => a.species - b.species || a.id - b.id);
    else if (P.sort === 'name') l.sort((a, b) => Safari.label(a).localeCompare(Safari.label(b)));
    else if (P.sort === 'fr') l.sort((a, b) => b.friendship - a.friendship || b.id - a.id);
    else if (P.sort === 'lv') l.sort((a, b) => (b.level || 0) - (a.level || 0) || (b.xp || 0) - (a.xp || 0) || b.id - a.id);
    return l;
  }
  const sprite = c => catchSprite(c);
  function drawGrid(){
    const l = sorted(), boxes = Math.max(1, Math.ceil(l.length / PER));
    P.box = Math.min(P.box, boxes - 1);
    $('#pcbox').textContent = `CAIXA ${P.box + 1} / ${boxes}`;
    const all = Safari.catches.length, filtered = l.length !== all;
    $('#pccount').textContent = filtered ? `${l.length} DE ${all} POKÉMON` : `${l.length} POKÉMON · ${Safari.count} ESPÉCIES`;
    const iv = ivMode(), ivk = /^iv\d$/.test(P.sort) ? +P.sort[2] : -1;
    const page = l.slice(P.box * PER, P.box * PER + PER);
    $('#pcgrid').innerHTML = Array.from({ length: PER }, (_, k) => { const c = page[k];
      return c ? `<button class="pc-slot" role="option" data-c="${c.id}" aria-selected="${c.id === P.sel}" aria-label="${esc(Safari.label(c))}" title="${esc(Safari.label(c))}"><img src="${sprite(c)}" alt=""${c.form ? ' class="lximg"' : ''}>${c.shiny ? '<span class="shiny"><i class="star">★</i></span>' : ''}${c.form ? '<span class="lxtag" aria-hidden="true">♛</span>' : ''}${c.level != null ? `<span class="lvtag" aria-hidden="true">${c.level}</span>` : ''}${Evo.ready(c) ? '<span class="evotag" title="Pode evoluir">EVO</span>' : ''}${iv ? ivTag(c, ivk) : ''}</button>`
               : '<div class="pc-slot empty" aria-hidden="true"></div>'; }).join('');
    if (!l.length) $('#pcgrid').insertAdjacentHTML('afterbegin', `<p class="pf-none">Nenhum Pokémon com esse filtro. <button class="btn" type="button" id="pfclear">Limpar filtros</button></p>`);
  }
  // etiqueta de IV no quadradinho: estrelas da nota, ou o valor do atributo escolhido na ordem
  function ivTag(c, k){
    const v = ivOf(c), g = IV.grade(v);
    return k >= 0 ? `<span class="pf-iv ${g.c}${v[k] === 31 ? ' max' : ''}" aria-hidden="true">${v[k]}</span>` : `<span class="pf-iv ${g.c}" aria-hidden="true">${'★'.repeat(g.s) || '·'}</span>`;
  }
  function hearts(f){ const n = Math.round(f / 51); return `<div class="hearts" aria-label="Amizade ${f} de 255">${Array.from({ length: 5 }, (_, k) => `<span class="${k < n ? '' : 'off'}">♥</span>`).join('')}<small>${f}/255</small></div>`; }
  function say(t){ const m = $('#pcmsg'); if (m) m.textContent = t; }
  function drawSide(text){
    const c = Safari.catches.find(k => k.id === P.sel);
    if (!Safari.catches.length){
      side.innerHTML = `<h3>PC DE ${esc((Rank.me && Rank.me.nickname || '').toUpperCase())}</h3><div class="pc-empty"><p class="pc-msg">O PC está vazio. Vá para a Captura e lance suas Poké Bolas!</p><button class="btn primary" id="pcgo">Ir para a Captura</button></div>`;
      $('#pcgo').addEventListener('click', () => { location.hash = 'captura'; }); return;
    }
    if (!c){ side.innerHTML = `<h3>PC DE ${esc((Rank.me && Rank.me.nickname || '').toUpperCase())}</h3><p class="pc-msg" id="pcmsg">${esc(text || 'Escolha um Pokémon na caixa.')}</p>`; return; }
    const r = S.byId.get(c.species) || [c.species, '#' + c.species, c.species, []];
    const when = captureInfo(c);
    side.innerHTML = `
      <div class="screen"><span class="scn">${pad(c.species)}${c.shiny ? ' <i class="star">★</i>' : ''}</span><img id="pcimg" src="${sprite(c)}" alt="${esc(r[1])}"></div>
      <h2>${esc(Safari.label(c))}</h2>
      <div class="pc-sub">${c.nickname ? `<span>${esc(luxoName(c) || r[1])}</span>` : ''}${r[3].map(typeTag).join('')}${c.shiny ? '<span class="flag">Brilhante</span>' : ''}${c.form ? '<span class="flag luxo">PokéLuxo</span>' : ''}</div>
      ${when}
      ${Evo.lvHtml(c)}
      ${hearts(c.friendship)}
      <details class="iv-pc"><summary>IVs: ${IV.badge(IV.ofCatch(c.id))} <small>${esc(IV.judge(IV.ofCatch(c.id)))}</small></summary>${IV.bars(IV.ofCatch(c.id))}<p class="iv-note">Os IVs deste Pokémon são fixos e valem na Torre de Batalha.</p></details>
      <div class="ha-pc" id="habpc" hidden></div>
      <div id="sgpc">${Rank.online && Rank.me && Rank.me.secret ? Held.slot(c.id) : ''}</div>
      <div class="pc-act" id="pcact">
        <button class="btn primary" data-a="pet">Afagar</button>
        <button class="btn${Partner.is(c) ? ' on' : ''}" data-a="walk" title="O parceiro anda atrás de você no mapa e acha coisas no chão">${Partner.is(c) ? 'Guardar' : 'Passear'}</button>
        <button class="btn" data-a="rename">Apelido</button>
        <button class="btn${Evo.ready(c) ? ' primary evo-ready' : ''}" data-a="evolve">Evoluir</button>
        <button class="btn" data-a="moves">Golpes</button>
        <button class="btn${EvoItems.count(EvoItems.RARE) ? ' pf-rc-on' : ''}" data-a="rare" title="Sobe 1 nível na hora">Doce Raro${EvoItems.count(EvoItems.RARE) ? ` <small>x${EvoItems.count(EvoItems.RARE)}</small>` : ''}</button>
        <button class="btn" data-a="trade">Trocar</button>
        <button class="btn" data-a="partner">Parceiro</button>
        <button class="btn" data-a="dex">Pokédex</button>
        <button class="btn danger" data-a="release">Soltar</button>
      </div>
      <p class="pc-msg" id="pcmsg">${esc(text || `${Safari.label(c)} está olhando para você.`)}</p>`;
    Hab.load().then(() => { const el = $('#habpc'), h = Hab.info(c.species); if (el && h) { el.innerHTML = `Habilidade: <b>${esc(h.n)}</b>. ${esc(h.d)}`; el.hidden = false; } });
  }
  // v31: dados de captura (bola, dia e hora, origem, treinador original, troca)
  const BALLN = { poke: 'Poké Bola', great: 'Great Ball', ultra: 'Ultra Ball', mega: 'Megabola' };
  const ORIG = { captura: 'Capturado na grama', jardim: 'Capturado no Jardim', ovo: 'Chocou de um ovo', presente: 'Prêmio', loja: 'Veio da Loja de Luxo', pesca: 'Pescado no lago', fossil: 'Revivido de um fóssil', creche: 'Nasceu na Creche', evento: 'Prêmio do Evento do mês', beta: 'Nasceu do ovo misterioso da versão beta' };
  const dt = t => { const d = new Date(t); return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`; };
  function captureInfo(c){
    const met = c.met_at || c.caught_at, me = Rank.me && Rank.me.nickname;
    const ball = c.ball && BALLN[c.ball] ? `<span class="ci-ball">${SPR.ballImg(c.ball)}</span>${BALLN[c.ball]}` : c.origin && c.origin !== 'captura' ? '' : c.origin ? 'Bola não registrada' : 'Bola não registrada (captura antiga)';
    const rows = [
      [c.origin === 'ovo' || c.origin === 'beta' || c.origin === 'creche' ? 'Chocou em' : c.origin === 'fossil' ? 'Revivido em' : 'Capturado em', met ? dt(met) : '—'],
      ...(ball ? [['Poké Bola', ball]] : []),
      ...(c.origin ? [['Origem', ORIG[c.origin] || c.origin]] : []),
      ...(Trade.locked(c) ? [['Troca', 'Não pode ser trocado']] : []),
      ...(c.ot && c.ot !== me ? [['Treinador original', esc(c.ot)]] : []),
      ...(c.traded_at ? [['Recebido em troca', dt(c.traded_at) + (c.trade_evo_from ? ` · evoluiu de ${esc(Safari.nameOf(c.trade_evo_from))}` : '')]] : [])];
    return `<dl class="pc-cap">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  }
  function draw(text){ drawGrid(); drawSide(text); }
  // animação da evolução: pisca entre o antes e o depois e termina num brilho
  async function evoAnim(from, c){
    const img = $('#pcimg'); if (!img) return;
    const a = (c.shiny && S.shiny[from]) || S.front[from] || img.src, z = catchSprite(c);
    Music.fx('shiny');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (let i = 0; i < 9; i++) { img.src = i % 2 ? z : a; img.style.filter = 'brightness(0) invert(1)'; await new Promise(r => setTimeout(r, 120 + i * 25)); }
      img.style.filter = ''; img.src = z;
      img.animate([{ transform: 'scale(1.25)', filter: 'brightness(2)' }, { transform: 'scale(1)', filter: 'none' }], { duration: 500 });
    }
    Music.fx('catch');
  }
  const LINES = ['{n} pulou de alegria!', '{n} parece feliz.', '{n} quer mais carinho!', '{n} se aconchegou em você.', '{n} soltou um gritinho feliz!'];
  side.addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const c = Safari.catches.find(k => k.id === P.sel); if (!c) return;
    const a = b.dataset.a, n = Safari.label(c);
    try {
      if (a === 'pet'){
        if (P.petBusy) return; P.petBusy = true;
        const img = $('#pcimg'); img.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-14%)' }, { transform: 'translateY(0)' }, { transform: 'translateY(-8%)' }, { transform: 'translateY(0)' }], { duration: 600 });
        const box = side.querySelector('.screen'); for (let k = 0; k < 5; k++){ const h = document.createElement('span'); h.className = 'sf-heart'; h.textContent = '♥'; h.style.left = (30 + Math.random() * 40) + '%'; h.style.top = '55%'; box.appendChild(h);
          h.animate([{ transform: 'translateY(0) scale(.6)', opacity: 1 }, { transform: `translate(${(Math.random() - .5) * 60}px,-90px) scale(1.1)`, opacity: 0 }], { duration: 900 + k * 120, delay: k * 90, easing: 'ease-out', fill: 'forwards' }).finished.then(() => h.remove()); }
        Music.fx('heart');
        const before = c.friendship; await Safari.act(c, 'pet');
        const line = c.friendship >= 255 && before < 255 ? `${n} adora você! Amizade no máximo.` : c.friendship >= 255 ? `${n} já adora você!` : LINES[Math.floor(Math.random() * LINES.length)].replace('{n}', n);
        draw(line); P.petBusy = false;
      } else if (a === 'rename'){
        $('#pcact').innerHTML = `<div class="pc-rename" style="grid-column:1/-1"><input id="pcnick" maxlength="12" placeholder="${esc(Safari.nameOf(c.species))}" value="${esc(c.nickname || '')}" aria-label="Apelido"><button class="btn primary" data-a="save">OK</button></div><button class="btn" data-a="cancel" style="grid-column:1/-1">Cancelar</button>`;
        say('Escolha um apelido de até 12 letras. Deixe vazio para usar o nome da espécie.'); $('#pcnick').focus();
        $('#pcnick').addEventListener('keydown', ev => { if (ev.key === 'Enter') side.querySelector('[data-a="save"]').click(); if (ev.key === 'Escape') side.querySelector('[data-a="cancel"]').click(); });
      } else if (a === 'save'){
        const v = $('#pcnick').value.trim();
        if (v && !/^[\p{L}\p{N}_ .-]{1,12}$/u.test(v)) { say('Use só letras, números, espaço, ponto, hífen ou _.'); return; }
        await Safari.act(c, 'rename', v); Music.blip(990, .06); draw(v ? `Agora ele se chama ${v}!` : `O apelido foi removido.`);
      } else if (a === 'walk'){
        const was = Partner.is(c);
        try { await Partner.set(was ? null : c); } catch (err) { say('Sem conexão com o servidor. Tente de novo.'); return; }
        Music.fx(was ? 'pc' : 'heart');
        draw(was ? `${n} voltou para o PC.` : `${n} vai passear com você! Ele anda atrás de você no mapa e às vezes acha coisas no chão (até 6 por dia).`);
      } else if (a === 'cancel'){ draw();
      } else if (a === 'evolve'){
        await Evo.panel(c, $('#pcact'), say);
      } else if (a === 'evo'){
        const to = +b.dataset.to, item = b.dataset.item || null, toName = Safari.nameOf(to);
        if (!b.classList.contains('armed')){ side.querySelectorAll('[data-a="evo"].armed').forEach(x => { x.classList.remove('armed'); x.textContent = x.dataset.txt; });
          b.dataset.txt = b.textContent; b.classList.add('armed'); b.textContent = 'Confirmar?'; say(item ? `Usar ${EvoItems.STONES[item] || item} para evoluir ${n} em ${toName}? Toque de novo para confirmar.` : `Evoluir ${n} em ${toName}? Toque de novo para confirmar.`); return; }
        side.querySelectorAll('button').forEach(x => x.disabled = true);
        const from = c.species;
        try { await Evo.evolve(c, to, item); }
        catch (err) {
          // v104: sem resposta, a evolução pode ter valido. Olha no servidor antes de dizer que falhou
          if (err.code) { say(Evo.why(err)); Music.fx('nope'); setTimeout(() => draw(Evo.why(err)), 1400); return; }
          say('Conferindo a evolução...'); const t = await Market.unsure(err, Safari.load, EvoItems.load), z = Safari.catches.find(k => k.id === c.id);
          if (P.sel !== c.id || $('#pcview').hidden) return;
          if (!z || z.species !== to) { Music.fx('nope'); draw(t); return; }
        }
        await evoAnim(from, c);
        draw(`Que incrível! ${n} evoluiu para ${toName}!`);
      } else if (a === 'rare'){
        await rarePanel(c);
      } else if (a === 'rareuse'){
        side.querySelectorAll('#pcact button').forEach(x => x.disabled = true);
        const before = c.level;
        try {
          const res = await Rank.rpc('pokehub_rare_candy', { p_profile: Rank.me.id, p_secret: Rank.me.secret, p_catch: c.id, p_qty: +b.dataset.n }), r = Array.isArray(res) ? res[0] : res;
          EvoItems.set(r); Safari.patchCatch(c.id, { level: r.level, xp: r.xp });
          Music.fx('item'); lvAnim();
          await rarePanel(c, `${n} subiu do nível ${before} para o ${r.level}!${Evo.ready(c) ? ' Ele já pode evoluir: toque em Evoluir.' : ''}`);
        } catch (err) {
          if (err.code) { Music.fx('nope'); await rarePanel(c, rareWhy(err)); return; }
          // v104: sem resposta, o doce pode ter sido usado. O nível que volta do servidor diz
          say('Conferindo o Doce Raro...'); const t = await Market.unsure(err, Safari.load, EvoItems.load), z = Safari.catches.find(k => k.id === c.id);
          if (P.sel !== c.id || $('#pcview').hidden) return;
          const up = z && z.level > before; Music.fx(up ? 'item' : 'nope');
          draw(); await rarePanel(z || c, up ? `A resposta demorou, mas deu certo: ${n} subiu do nível ${before} para o ${z.level}!` : t);
        }
      } else if (a === 'moves'){
        await Golpes.panel(c, $('#pcact'), say);
      } else if (a === 'tmpick'){
        Music.blip(880, .04); Golpes.pickSlot(c, b.dataset.tm, $('#pcact'), say);
      } else if (a === 'tmteach'){
        side.querySelectorAll('button').forEach(x => x.disabled = true);
        try { const m = await Golpes.teach(c, +b.dataset.slot); Music.fx('item'); await Golpes.panel(c, $('#pcact'), say); say(`${n} aprendeu ${m ? m.n : 'o golpe'}!`); }
        catch (err) { Music.fx('nope'); await Golpes.panel(c, $('#pcact'), say); say(Golpes.why(err)); }
      } else if (a === 'tmforget'){
        const off = x => { x.classList.remove('armed'); x.textContent = 'Esquecer'; };
        if (!b.classList.contains('armed')){
          side.querySelectorAll('[data-a="tmforget"].armed').forEach(off); clearTimeout(P.armed);
          const ask = Golpes.forgetAsk(c, +b.dataset.slot); b.classList.add('armed'); b.textContent = ask.btn; Music.blip(520, .05); say(ask.msg);
          P.armed = setTimeout(() => { if (b.isConnected) { off(b); say('Nenhum golpe foi esquecido.'); } }, 6000); return;
        }
        clearTimeout(P.armed); b.disabled = true;
        try { await Golpes.forget(c, +b.dataset.slot); Music.blip(440, .05); await Golpes.panel(c, $('#pcact'), say); say(`${n} voltou a usar o golpe de antes.`); }
        catch (err) { off(b); b.disabled = false; Music.fx('nope'); say(Golpes.why(err)); }
      } else if (a === 'trade'){
        if (Trade.locked(c)) { Music.fx('nope'); say(`${n} ${Trade.LOCK}`); return; }
        location.hash = 'trocas'; setTimeout(() => { try { Trade.offer(c.id); } catch (e) {} }, 60);
      } else if (a === 'partner'){
        await Rank.setAvatar(c.species); Music.fx('click'); draw(`${n} agora é o seu parceiro no menu e no ranking!`);
      } else if (a === 'dex'){ location.hash = 'p' + c.species;
      } else if (a === 'release'){
        if (!b.classList.contains('armed')){ b.classList.add('armed'); b.textContent = 'Toque de novo para soltar'; clearTimeout(P.armed); P.armed = setTimeout(() => { b.classList.remove('armed'); b.textContent = 'Soltar'; }, 3500); return; }
        await Safari.act(c, 'release'); P.sel = null; Music.fx('escape'); draw(`${n} foi solto na natureza. Tchau, ${n}!`);
      }
    } catch (err) { P.petBusy = false; say('Não foi possível falar com o servidor agora. Tente de novo.'); console.warn('pc', err.message); }
  });
  $('#pcgrid').addEventListener('click', e => { const s = e.target.closest('[data-c]'); if (!s) return; P.sel = +s.dataset.c; Music.blip(880, .04); draw(); });
  $('#pcgrid').addEventListener('keydown', e => {
    const k = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 6, ArrowUp: -6 }[e.key]; if (!k) return; e.preventDefault();
    const l = sorted(); let i = l.findIndex(c => c.id === P.sel); i = Math.max(0, Math.min(l.length - 1, (i < 0 ? 0 : i + k)));
    P.sel = l[i].id; P.box = Math.floor(i / PER); draw(); const el = $(`#pcgrid [data-c="${P.sel}"]`); if (el) el.focus();
  });
  $('#pcprev').addEventListener('click', () => { const n = Math.max(1, Math.ceil(sorted().length / PER)); P.box = (P.box - 1 + n) % n; Music.blip(660); drawGrid(); });
  $('#pcnext').addEventListener('click', () => { const n = Math.max(1, Math.ceil(sorted().length / PER)); P.box = (P.box + 1) % n; Music.blip(660); drawGrid(); });
  $('#pcsort').addEventListener('change', e => { P.sort = e.target.value; P.box = 0; drawGrid(); });
  $('#pcfilt').addEventListener('change', async e => { P.filt = e.target.value; P.box = 0; Music.blip(660, .04); if (P.filt === 'team' && !Duel.team) { try { await Duel.loadTeam(); } catch (err) {} } drawGrid(); });
  let qt = 0;
  $('#pcq').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { P.q = e.target.value; P.box = 0; drawGrid(); }, 150); });
  $('#pcgrid').addEventListener('click', e => { if (!e.target.closest('#pfclear')) return; P.q = ''; P.filt = 'all'; $('#pcq').value = ''; $('#pcfilt').value = 'all'; P.box = 0; Music.blip(660, .04); drawGrid(); });
  // ----- v75: Doce Raro
  async function rarePanel(c, text){
    const n = Safari.label(c), box = $('#pcact');
    if (!(Rank.online && Rank.me && Rank.me.secret)) { say('O Doce Raro precisa do servidor online.'); return; }
    box.innerHTML = '<p class="pc-msg" style="grid-column:1/-1">Abrindo a bolsa...</p>';
    try { await Promise.all([EvoItems.catalog(), EvoItems.load()]); } catch (e) {}
    const have = EvoItems.count(EvoItems.RARE), L = c.level || 5, room = Math.max(0, 100 - L);
    const top = Math.min(have, room, 10), opts = [...new Set([1, 5, 10, top])].filter(k => k <= top).sort((x, y) => x - y);
    box.innerHTML = `<div class="pf-rc" style="grid-column:1/-1"><span class="pf-rc-ico" aria-hidden="true">${EvoItems.icon(EvoItems.RARE)}</span>
        <div><b>Doce Raro</b><small>Você tem ${have}. ${n} está no nível ${L}${L >= 100 ? ' (máximo)' : ''}.</small></div></div>
      ${have && room ? opts.map(k => `<button class="btn primary" data-a="rareuse" data-n="${k}">Usar ${k} (nível ${Math.min(100, L + k)})</button>`).join('') : `<p class="gl-none" style="grid-column:1/-1">${room ? 'Você não tem Doce Raro. Compre no <a href="#market">Market</a>.' : `${esc(n)} já está no nível 100.`}</p>`}
      <button class="btn" data-a="cancel" style="grid-column:1/-1">Voltar</button>`;
    say(text || `Cada Doce Raro sobe 1 nível de ${n} na hora.`);
  }
  function rareWhy(e){
    const m = String(e && e.message || '');
    return /nivel maximo/.test(m) ? 'Ele já está no nível 100.' : /sem item/.test(m) ? 'Você não tem mais Doce Raro.' : /nao encontrado/.test(m) ? 'Esse Pokémon não está mais no seu PC.' : /function|404/.test(m) ? 'O servidor ainda não tem o Doce Raro (falta a migração 0053).' : 'Não foi possível agora. Tente de novo.';
  }
  function lvAnim(){
    const img = $('#pcimg'); if (!img || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    img.animate([{ transform: 'translateY(0)', filter: 'none' }, { transform: 'translateY(-10%)', filter: 'brightness(1.8)' }, { transform: 'translateY(0)', filter: 'none' }], { duration: 520, iterations: 2 });
  }
  async function enter(){
    if (!Safari.loaded) await Safari.load();
    if (!Partner._p.loaded) await Partner.load();
    if (Safari.catches.some(c => c.shiny)) { try { await getShiny(); } catch (e) {} }
    if (!P.booted){ P.booted = true; Music.fx('pc'); }
    if (Rank.online && Rank.me && Rank.me.secret) EvoItems.load().then(() => { if (!$('#pcview').hidden && P.sel != null && !$('#pcact .gl, #pcact .pf-rc, #pcact .pc-rename')) drawSide(); }).catch(() => {});
    Held.load().then(() => { const el = $('#sgpc'); if (el && P.sel != null && Rank.me && Rank.me.secret) el.innerHTML = Held.slot(P.sel); });
    Evo.load().then(() => { if (!$('#pcview').hidden) drawGrid(); }).catch(() => {});
    if (P.sel == null && Safari.catches[0]) P.sel = Safari.catches[0].id;
    let l = sorted(), i = l.findIndex(c => c.id === P.sel);
    if (i < 0 && P.sel != null && Safari.catches.some(c => c.id === P.sel)) { P.q = ''; P.filt = 'all'; $('#pcq').value = ''; $('#pcfilt').value = 'all'; l = sorted(); i = l.findIndex(c => c.id === P.sel); }
    if (i >= 0) P.box = Math.floor(i / PER);
    draw(P.sel != null && !P.text ? `${Rank.me ? Rank.me.nickname : 'Você'} ligou o PC. Escolha um Pokémon para interagir.` : undefined);
    if (P.act) { const a = P.act; P.act = null; setTimeout(() => { const b = side.querySelector(`[data-a="${a}"]`); if (b) { b.click(); side.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 80); }
  }
  document.addEventListener('pokehub-held', e => { const el = $('#sgpc'); if (el && P.sel === e.detail.id) el.innerHTML = Held.slot(P.sel); });
  function refresh(){ if (!$('#pcview').hidden) draw(); }
  // v76: a tela Meu Time abre o PC num Pokémon (e já no painel pedido: golpes, evoluir) ou ordenado por IVs
  function select(id, act, o){ if (id != null) P.sel = id; P.act = act || null; if (o && o.sort) { P.sort = o.sort; P.filt = 'all'; P.q = ''; const s = $('#pcsort'), f = $('#pcfilt'), q = $('#pcq'); if (s) s.value = o.sort; if (f) f.value = 'all'; if (q) q.value = ''; } }
  return { enter, refresh, select };
})();

