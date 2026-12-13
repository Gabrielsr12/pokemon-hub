const PC = (() => {
  const P = { box: 0, sel: null, sort: 'new', booted: false, armed: 0 };
  const PER = 30;
  const side = $('#pcside');
  function sorted(){
    const l = Safari.catches.slice();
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
    $('#pccount').textContent = `${l.length} POKEMON · ${Safari.count} ESPECIES`;
    const page = l.slice(P.box * PER, P.box * PER + PER);
    $('#pcgrid').innerHTML = Array.from({ length: PER }, (_, k) => { const c = page[k];
      return c ? `<button class="pc-slot" role="option" data-c="${c.id}" aria-selected="${c.id === P.sel}" aria-label="${esc(Safari.label(c))}" title="${esc(Safari.label(c))}"><img src="${sprite(c)}" alt=""${c.form ? ' class="lximg"' : ''}>${c.shiny ? '<span class="shiny"><i class="star">★</i></span>' : ''}${c.form ? '<span class="lxtag" aria-hidden="true">♛</span>' : ''}${c.level != null ? `<span class="lvtag" aria-hidden="true">${c.level}</span>` : ''}</button>`
               : '<div class="pc-slot empty" aria-hidden="true"></div>'; }).join('');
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
    const when = new Date(c.caught_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    side.innerHTML = `
      <div class="screen"><span class="scn">${pad(c.species)}${c.shiny ? ' <i class="star">★</i>' : ''}</span><img id="pcimg" src="${sprite(c)}" alt="${esc(r[1])}"></div>
      <h2>${esc(Safari.label(c))}</h2>
      <div class="pc-sub">${c.nickname ? `<span>${esc(luxoName(c) || r[1])}</span>` : ''}${r[3].map(typeTag).join('')}${c.shiny ? '<span class="flag">Brilhante</span>' : ''}${c.form ? '<span class="flag luxo">PokéLuxo</span>' : ''}</div>
      <div class="pc-sub">Capturado em ${when}</div>
      ${Evo.lvHtml(c)}
      ${hearts(c.friendship)}
      <div class="pc-act" id="pcact">
        <button class="btn primary" data-a="pet">Afagar</button>
        <button class="btn" data-a="rename">Apelido</button>
        <button class="btn" data-a="evolve">Evoluir</button>
        <button class="btn" data-a="trade">Trocar</button>
        <button class="btn" data-a="partner">Parceiro</button>
        <button class="btn" data-a="dex">Pokédex</button>
        <button class="btn danger" data-a="release" style="grid-column:1/-1">Soltar</button>
      </div>
      <p class="pc-msg" id="pcmsg">${esc(text || `${Safari.label(c)} está olhando para você.`)}</p>`;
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
      } else if (a === 'cancel'){ draw();
      } else if (a === 'evolve'){
        await Evo.panel(c, $('#pcact'), say);
      } else if (a === 'evo'){
        const to = +b.dataset.to, candy = !!b.dataset.candy, toName = Safari.nameOf(to);
        if (!b.classList.contains('armed')){ side.querySelectorAll('[data-a="evo"].armed').forEach(x => { x.classList.remove('armed'); x.textContent = x.dataset.txt; });
          b.dataset.txt = b.textContent; b.classList.add('armed'); b.textContent = 'Confirmar?'; say(candy ? `Gastar ${b.dataset.txt} para evoluir ${n} em ${toName}? Toque de novo para confirmar.` : `Evoluir ${n} em ${toName}? Toque de novo para confirmar.`); return; }
        side.querySelectorAll('button').forEach(x => x.disabled = true);
        const from = c.species;
        try { await Evo.evolve(c, to, candy); }
        catch (err) { say(Evo.why(err)); Music.fx('nope'); setTimeout(() => draw(Evo.why(err)), 1400); return; }
        await evoAnim(from, c);
        draw(`Que incrível! ${n} evoluiu para ${toName}!`);
      } else if (a === 'trade'){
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
  $('#pcprev').addEventListener('click', () => { const n = Math.max(1, Math.ceil(Safari.catches.length / PER)); P.box = (P.box - 1 + n) % n; Music.blip(660); drawGrid(); });
  $('#pcnext').addEventListener('click', () => { const n = Math.max(1, Math.ceil(Safari.catches.length / PER)); P.box = (P.box + 1) % n; Music.blip(660); drawGrid(); });
  $('#pcsort').addEventListener('change', e => { P.sort = e.target.value; P.box = 0; drawGrid(); });
  async function enter(){
    if (!Safari.loaded) await Safari.load();
    if (Safari.catches.some(c => c.shiny)) { try { await getShiny(); } catch (e) {} }
    if (!P.booted){ P.booted = true; Music.fx('pc'); }
    if (P.sel == null && Safari.catches[0]) P.sel = Safari.catches[0].id;
    const l = sorted(), i = l.findIndex(c => c.id === P.sel); if (i >= 0) P.box = Math.floor(i / PER);
    draw(P.sel != null && !P.text ? `${Rank.me ? Rank.me.nickname : 'Você'} ligou o PC. Escolha um Pokémon para interagir.` : undefined);
  }
  function refresh(){ if (!$('#pcview').hidden) draw(); }
  return { enter, refresh, select(id){ P.sel = id; } };
})();

