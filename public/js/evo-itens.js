// ---------- v31 (2026-12-18): pedras de evolução, Cabo de Ligação, MTs e MOs (migração 0028)
// Itens ficam no servidor (pokehub_inventory). Compra no Market com PokéMoedas; uso no PC (Evoluir e Golpes).
// Também avisa quando um Pokémon chega ao nível da evolução e quando um Pokémon evoluiu numa troca.
const EvoItems = (() => {
  const X = { items: {}, cat: null, catP: null, loaded: false, busy: false, msg: '', lastCheck: 0 };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const fmtN = n => Number(n).toLocaleString('pt-BR');
  const IMG = slug => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${slug}.png`;
  // nomes oficiais em português
  const STONES = {
    'fire-stone': 'Pedra de Fogo', 'water-stone': "Pedra d'Água", 'thunder-stone': 'Pedra Trovão', 'leaf-stone': 'Pedra Folha',
    'moon-stone': 'Pedra Lunar', 'sun-stone': 'Pedra Solar', 'shiny-stone': 'Pedra Brilhante', 'dusk-stone': 'Pedra Sombria',
    'dawn-stone': 'Pedra Alvorada', 'ice-stone': 'Pedra de Gelo', 'linking-cord': 'Cabo de Ligação' };
  // v33: varas de pesca (permanentes, uma de cada)
  const RODS = { 'good-rod': 'Vara Boa', 'super-rod': 'Super Vara' };
  const RODD = { 'good-rod': 'Pesca Pokémon médios do lago e Dratini, com uma faixa verde maior. Para sempre.',
    'super-rod': 'Pesca os grandes, como Gyarados, Lapras e Milotic. Brilhantes 2x mais fáceis e a maior faixa verde. Para sempre.' };
  const STONE_KEYS = Object.keys(STONES);
  // v75: Doce Raro (sobe 1 nível na hora, usado no PC)
  const RARE = 'rare-candy', RARE_NAME = 'Doce Raro';
  const count = k => X.items[k] || 0;
  const moveOf = code => { const c = X.cat && X.cat.get(code); return c && S.dict && S.dict.moves[c.move] ? { id: c.move, ...S.dict.moves[c.move] } : null; };
  const label = code => {
    if (STONES[code]) return STONES[code];
    if (RODS[code]) return RODS[code];
    if (code === RARE) return RARE_NAME;
    if (Held.name(code)) return Held.name(code);
    const m = moveOf(code); return m ? `${code.slice(0, 2).toUpperCase().replace('TM', 'MT').replace('HM', 'MO')}${code.slice(2)} ${m.n}` : code;
  };
  const icon = code => {
    if (STONES[code] || RODS[code] || code === RARE || Held.name(code)) return `<img src="${IMG(code)}" alt="" width="30" height="30" decoding="async">`;
    const c = X.cat && X.cat.get(code), m = moveOf(code);
    return `<img src="${IMG(c && c.kind === 'hm' ? 'hm-normal' : 'tm-' + (m ? m.t : 'normal'))}" alt="" width="30" height="30" decoding="async">`;
  };
  // catálogo (preços e quem aprende cada MT/MO), lido uma vez
  function catalog(){
    if (X.cat) return Promise.resolve(X.cat);
    if (!X.catP) X.catP = Rank.api('pokehub_item_catalog?select=code,kind,move,price,compat&order=code.asc').then(rows => {
      X.cat = new Map((rows || []).map(r => [r.code, { ...r, compat: new Set(r.compat || []) }])); return X.cat;
    }).catch(e => { X.catP = null; throw e; });
    return X.catP;
  }
  function set(d){
    if (!d) return;
    if (d.items) X.items = d.items;
    if (d.coins != null) try { Market.setCoins(d.coins); } catch (e) {}
    X.loaded = true; draw();
  }
  async function load(){
    if (!online()) return;
    try { await catalog(); set(one(await Rank.rpc('pokehub_items_state', ids()))); }
    catch (e) { console.warn('itens', e.message); }
  }

  // ----- prateleiras do Market
  function card(code){
    const c = X.cat.get(code), have = count(code), hm = c.kind === 'hm' || c.kind === 'rod', coins = Market.coins ?? 0;
    const m = moveOf(code);
    const desc = c.kind === 'held' ? Held.text(code) : c.kind === 'level' ? 'Sobe 1 nível de um Pokémon do PC na hora. Use no PC, no botão Doce Raro. Vale na Torre e na evolução por nível.' : c.kind === 'rod' ? RODD[code] : c.kind === 'stone' ? whoStone(code) : c.kind === 'cord' ? 'Evolui na hora quem só evolui por troca (Kadabra, Machoke, Haunter...). Sem precisar trocar.'
      : m ? `${typeTag(m.t)} Poder ${m.p} · ${m.c === 'physical' ? 'Físico' : 'Especial'}. ${hm ? 'MO: ensina quantas vezes quiser.' : 'MT: some depois de usar.'} ${c.compat.size} Pokémon aprendem.` : '';
    const owned = hm && have > 0, can = !X.busy && !owned && coins >= c.price && have < 99;
    const five = c.kind === 'level' ? `<button class="btn mk-buy" data-evbuy="${code}" data-qty="5" ${!X.busy && coins >= c.price * 5 && have <= 94 ? '' : 'disabled'}>Comprar 5 por <i class="coin" aria-hidden="true"></i>${fmtN(c.price * 5)}</button>` : '';
    return `<div class="mk-item ev-item" data-ev="${code}">
      <span class="mk-ico ev-ico" aria-hidden="true">${icon(code)}</span>
      <h3>${esc(label(code))}</h3><p>${desc}</p>
      <div class="mk-price"><i class="coin" aria-hidden="true"></i>${fmtN(c.price)}</div>
      <div class="mk-own">${hm ? (owned ? 'VOCÊ JÁ TEM' : 'VOCÊ NÃO TEM') : `NA BOLSA: ${have}`}</div>
      <button class="btn primary mk-buy" data-evbuy="${code}" ${can ? '' : 'disabled'}>${owned ? 'Já é sua' : `Comprar por <i class="coin" aria-hidden="true"></i>${fmtN(c.price)}`}</button>${five}
    </div>`;
  }
  // quem evolui com a pedra (até 6 nomes)
  function whoStone(code){
    const list = Evo.byItem(code);
    if (!list.length) return 'Evolui alguns Pokémon na hora.';
    const names = [...new Set(list.map(e => Safari.nameOf(e.from_id)))];
    return `Evolui: ${names.slice(0, 6).map(esc).join(', ')}${names.length > 6 ? ` e mais ${names.length - 6}` : ''}.`;
  }
  function draw(){
    const st = $('#mkstones'), tm = $('#mktms'), rd = $('#mkrods'), rc = $('#mkrare'), hd = $('#mkheld'); if (!st || !tm || $('#marketview').hidden) return;
    const box = st.closest('.mk-store'), box2 = tm.closest('.mk-store');
    if (!online()) { box.hidden = box2.hidden = false; st.innerHTML = tm.innerHTML = '<p class="ev-off">Pedras, MTs e MOs precisam do servidor online. Entre com o seu perfil.</p>'; if (rd) rd.innerHTML = '<p class="ev-off">As varas precisam do servidor online. Sem ele, a pesca usa a Vara Velha.</p>'; if (rc) rc.innerHTML = '<p class="ev-off">O Doce Raro precisa do servidor online. Entre com o seu perfil.</p>'; if (hd) hd.innerHTML = '<p class="ev-off">Os itens para segurar precisam do servidor online. Entre com o seu perfil.</p>'; return; }
    if (!X.cat || !X.loaded) { st.innerHTML = tm.innerHTML = '<p class="ev-off">Abrindo a prateleira...</p>'; if (rd) rd.innerHTML = ''; if (rc) rc.innerHTML = ''; if (hd) hd.innerHTML = ''; return; }
    if (rc) rc.innerHTML = X.cat.has(RARE) ? card(RARE) : '<p class="ev-off">O Doce Raro chega com a atualização do servidor (migração 0053).</p>';
    if (hd) { const l = Held.KEYS.filter(k => X.cat.has(k)), part = f => l.filter(f).map(card).join('');
      hd.innerHTML = l.length ? `<p class="ev-off">Cada Pokémon segura um. O item nunca gasta e dá para trocar quando quiser. Não sabe qual comprar? <a href="#time">Meu Time</a> mostra o melhor para cada um.</p><div class="mk-shelf ev-shelf">${part(k => !Held.TYPE[k])}</div><h3 class="sg-h">FORÇA PARA UM TIPO DE GOLPE</h3><div class="mk-shelf ev-shelf">${part(k => Held.TYPE[k])}</div>` : '<p class="ev-off">Os itens para segurar chegam com a atualização do servidor (migração 0056).</p>'; }
    if (rd) rd.innerHTML = Object.keys(RODS).filter(k => X.cat.has(k)).map(card).join('') || '<p class="ev-off">As varas chegam com a atualização do servidor (migração 0029).</p>';
    st.innerHTML = STONE_KEYS.filter(k => X.cat.has(k)).map(card).join('');
    const codes = [...X.cat.keys()].filter(k => /^(tm|hm)/.test(k)).sort((a, b) => (a[0] === 'h') - (b[0] === 'h') || a.localeCompare(b));
    tm.innerHTML = `<div class="ev-tabs" role="tablist">${['tm', 'hm'].map(k => `<button role="tab" data-evtab="${k}" aria-selected="${X.tab === k}">${k === 'tm' ? 'MTs (somem ao usar)' : 'MOs (para sempre)'}</button>`).join('')}</div>`
      + `<div class="mk-shelf ev-shelf">${codes.filter(k => k.startsWith(X.tab || 'tm')).map(card).join('')}</div>`;
  }
  X.tab = 'tm';
  async function buy(code, qty = 1){
    if (X.busy) return;
    X.busy = true; draw();
    try {
      const r = one(await Rank.rpc('pokehub_item_buy', { ...ids(), p_item: code, p_qty: qty }));
      X.busy = false; set(r); Music.fx('item');
      $('#mkmsg').textContent = `Você comprou ${qty > 1 ? qty + ' ' : ''}${label(code)}${qty > 1 ? 's' : ''}! ${RODS[code] ? 'Escolha a vara na Pesca.' : STONES[code] ? 'Use no PC, em Evoluir.' : code === RARE ? 'Use no PC, no botão Doce Raro.' : Held.name(code) ? 'Dê para um Pokémon em Meu Time ou no PC.' : 'Use no PC, em Golpes.'}`;
      if (RODS[code] && typeof Fish !== 'undefined') Fish.load();
      const el = document.querySelector(`[data-ev="${code}"]`); if (el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    } catch (e) {
      Music.fx('nope'); const m = String(e.message || ''), sure = /moedas|ja tem|cheia|function|404/.test(m);
      if (!sure) $('#mkmsg').textContent = 'Conferindo a compra...';
      const lost = sure ? '' : await Market.unsure(e, load);
      X.busy = false; draw();
      $('#mkmsg').textContent = /moedas/.test(m) ? 'PokéMoedas insuficientes.' : /ja tem/.test(m) ? (RODS[code] ? 'Você já tem essa vara.' : 'Você já tem essa MO. Ela não acaba.') : /cheia/.test(m) ? `Cabem no máximo 99 desse item na bolsa${qty > 1 ? '. Compre menos de uma vez' : ''}.` : /function|404/.test(m) ? (code === RARE ? 'O servidor ainda não tem o Doce Raro (falta a migração 0053).' : 'O servidor ainda não tem a loja de pedras (falta a migração 0028).') : lost;
    }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-evbuy]'); if (b && !b.disabled) { buy(b.dataset.evbuy, +(b.dataset.qty || 1)); return; }
    const t = e.target.closest('[data-evtab]'); if (t) { X.tab = t.dataset.evtab; Music.blip(660, .04); draw(); }
  });
  async function enterMarket(){ draw(); if (online()) { try { await Evo.load(); } catch (e) {} await load(); } }

  // ----- avisos: "é possível evoluir" e evolução na troca
  function notice(html, catchId){
    const t = document.createElement('div'); t.className = 'evtoast'; t.setAttribute('role', 'status');
    t.innerHTML = `<span class="evspark" aria-hidden="true"></span><span>${html}</span>${catchId ? '<button class="btn primary">Ver no PC</button>' : ''}`;
    document.body.appendChild(t);
    const bt = t.querySelector('button'); if (bt) bt.addEventListener('click', () => { PC.select(catchId); location.hash = 'pc'; t.remove(); });
    try { Music.fx('shiny'); } catch (e) {}
    t.animate([{ opacity: 0, transform: 'translate(-50%,-12px)' }, { opacity: 1, transform: 'translate(-50%,0)', offset: .08 }, { opacity: 1, transform: 'translate(-50%,0)', offset: .92 }, { opacity: 0, transform: 'translate(-50%,-12px)' }],
      { duration: 6500, easing: 'ease-out', fill: 'forwards' }).finished.then(() => t.remove());
  }
  const TKEY = () => 'pokehub-trade-evo-' + (Rank.me ? Rank.me.id : '');
  async function check(force){
    if (!online() || (!force && Date.now() - X.lastCheck < 20000)) return;
    X.lastCheck = Date.now();
    let list = [];
    try { list = await Rank.rpc('pokehub_evo_ready', ids()) || []; } catch (e) { return; }
    list.slice(0, 3).forEach((x, i) => setTimeout(() => notice(`<b>É possível evoluir esse Pokémon!</b> ${esc(Safari.nameOf(x.species))} chegou ao nível ${x.level} e pode virar ${esc(Safari.nameOf(x.to))}.`, x.catch_id), i * 7000));
    if (list.length > 3) setTimeout(() => notice(`E mais ${list.length - 3} Pokémon podem evoluir. Veja no PC.`), 21000);
    // evoluiu numa troca (avisa uma vez por Pokémon)
    try {
      const seen = new Set(JSON.parse(localStorage.getItem(TKEY()) || '[]'));
      const rows = await Rank.api(`pokehub_catches?select=id,species,trade_evo_from&profile_id=eq.${Rank.me.id}&trade_evo_from=not.is.null&order=traded_at.desc&limit=10`) || [];
      const fresh = rows.filter(r => !seen.has(r.id));
      fresh.forEach((r, i) => setTimeout(() => notice(`<b>Evoluiu na troca!</b> ${esc(Safari.nameOf(r.trade_evo_from))} chegou e virou ${esc(Safari.nameOf(r.species))}.`, r.id), (list.length + i) * 7000));
      rows.forEach(r => seen.add(r.id)); localStorage.setItem(TKEY(), JSON.stringify([...seen].slice(-200)));
      if (fresh.length && Safari.loaded) Safari.load().catch(() => {});
    } catch (e) {}
  }
  addEventListener('hashchange', () => { if (/^#?(menu|hub|mapa|pc|arena|bmtower|torre|amigos|trocas)?$/.test(location.hash)) setTimeout(() => check(), 600); });
  setInterval(() => { if (!document.hidden) check(); }, 90000);

  // v80: abre o Market na prateleira certa e rola até o item (Guia do Time)
  function goto(code){
    if (/^(tm|hm)/.test(code)) X.tab = code.slice(0, 2);
    location.hash = 'market'; let n = 0;
    const t = setInterval(() => { const el = $('#marketview').hidden ? null : document.querySelector(`[data-ev="${code}"]`); if (!el && ++n < 40) return; clearInterval(t); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('bump'); } }, 150);
  }

  return { load, goto, catalog, count, label, icon, moveOf, draw, enterMarket, check, notice, STONES, RARE, set, get cat(){ return X.cat; }, get items(){ return X.items; } };
})();

// ---------- v31: Golpes (MT/MO) no PC
const Golpes = (() => {
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const G = { pick: null };
  async function current(c){
    const base = await baseMoves(c.species);
    const out = applyMoves(base, c.moves);
    return out.map((m, i) => ({ id: m, mv: S.dict.moves[m], taught: !!(c.moves && c.moves[i] === m) }));
  }
  function row(m, i, extra){
    const mv = m.mv || {};
    return `<div class="gl-row${m.taught ? ' taught' : ''}" style="--mt:${tcol(mv.t || 'normal')}"><b>${esc(mv.n || '?')}</b>${typeTag(mv.t || 'normal')}<small>Poder ${mv.p || '—'}${m.taught ? ' · MT/MO' : ''}</small>${extra || ''}</div>`;
  }
  async function panel(c, box, say){
    if (!(Rank.online && Rank.me && Rank.me.secret)) { say('Os golpes precisam do servidor online.'); return; }
    box.innerHTML = '<p class="pc-msg" style="grid-column:1/-1">Lendo os golpes...</p>';
    try { await Promise.all([EvoItems.catalog(), EvoItems.load()]); } catch (e) { box.innerHTML = ''; say('Não foi possível ler as MTs. Confira se a migração 0028 foi rodada.'); return; }
    const cur = await current(c), cat = EvoItems.cat;
    const mine = [...cat.values()].filter(x => (x.kind === 'tm' || x.kind === 'hm') && EvoItems.count(x.code) > 0);
    const ok = mine.filter(x => x.compat.has(c.species) && !cur.some(m => m.id === x.move));
    G.pick = null;
    box.innerHTML = `<div class="gl" style="grid-column:1/-1"><div class="gl-cur">${cur.map((m, i) => row(m, i, m.taught ? `<button class="btn" data-a="tmforget" data-slot="${i}">Esquecer</button>` : '')).join('')}</div>
      ${ok.length ? `<div class="gl-hd">Ensinar com MT/MO</div><div class="gl-tms">${ok.map(x => `<button class="gl-tm" data-a="tmpick" data-tm="${x.code}"><span aria-hidden="true">${EvoItems.icon(x.code)}</span>${esc(EvoItems.label(x.code))}<small>${x.kind === 'hm' ? 'MO' : 'x' + EvoItems.count(x.code)}</small></button>`).join('')}</div>`
        : `<p class="gl-none">${mine.some(x => x.compat.has(c.species)) ? `${esc(Safari.label(c))} já sabe os golpes das suas MTs e MOs que servem para ele.` : mine.length ? `Nenhuma MT/MO sua serve para ${esc(Safari.label(c))}.` : 'Você não tem MTs nem MOs.'} ${!mine.some(x => x.compat.has(c.species)) ? 'Compre' : 'Veja outras'} no <a href="#market">Market</a>.</p>`}</div>
      <button class="btn" data-a="cancel" style="grid-column:1/-1">Voltar</button>`;
    say(`Golpes de ${Safari.label(c)} nas batalhas do seu time (Torre e duelos).${ok.length ? ' Escolha uma MT/MO para ensinar.' : ''}`);
    G.cur = cur;
  }
  // escolheu a MT: agora escolhe qual golpe sai
  function pickSlot(c, code, box, say){
    G.pick = code; const m = EvoItems.moveOf(code);
    box.querySelector('.gl-cur').innerHTML = G.cur.map((x, i) => row(x, i, `<button class="btn primary" data-a="tmteach" data-slot="${i}">Trocar por ${esc(m.n)}</button>`)).join('')
      + (G.cur.length < 4 ? row({ id: 0, mv: { n: '(vazio)', t: 'normal' } }, G.cur.length, `<button class="btn primary" data-a="tmteach" data-slot="${G.cur.length}">Ensinar ${esc(m.n)}</button>`) : '');
    box.querySelectorAll('.gl-tm').forEach(b => b.classList.toggle('on', b.dataset.tm === code));
    say(`Qual golpe ${Safari.label(c)} esquece para aprender ${m.n}?`);
  }
  async function teach(c, slot){
    const r = one(await Rank.rpc('pokehub_tm_teach', { ...ids(), p_catch: c.id, p_item: G.pick, p_slot: slot }));
    EvoItems.set(r); Safari.patchCatch(c.id, { moves: r.moves });
    return EvoItems.moveOf(G.pick);
  }
  async function forget(c, slot){
    const r = one(await Rank.rpc('pokehub_tm_forget', { ...ids(), p_catch: c.id, p_slot: slot }));
    const mv = r.moves && r.moves.some(x => x) ? r.moves : null;
    Safari.patchCatch(c.id, { moves: mv });
  }
  function why(e){
    const m = String(e && e.message || '');
    return /nao aprende/.test(m) ? 'Esse Pokémon não aprende esse golpe.' : /ja sabe/.test(m) ? 'Ele já sabe esse golpe.' : /sem item/.test(m) ? 'Você não tem mais essa MT.' : /function|404/.test(m) ? 'O servidor ainda não tem as MTs (falta a migração 0028).' : 'Não foi possível agora. Tente de novo.';
  }
  // v97: o que se perde ao esquecer (a MT some ao ensinar; a MO fica para sempre)
  function forgetAsk(c, slot){
    const id = (c.moves || [])[slot], mv = S.dict.moves[id] || {}, hm = [...EvoItems.cat.values()].some(x => x.kind === 'hm' && x.move === id);
    return { btn: hm ? 'Confirmar?' : 'Perder a MT?', msg: `${Safari.label(c)} vai esquecer ${mv.n || 'esse golpe'}. ${hm ? 'A MO continua sua.' : 'A MT não volta para a bolsa.'} Toque de novo para confirmar.` };
  }
  return { panel, pickSlot, teach, forget, forgetAsk, why, get pick(){ return G.pick; } };
})();
