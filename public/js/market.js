const Market = (() => {
  const LKEY = 'pokehub-wallet';
  const PRICE = { poke: 20, great: 50, ultra: 100 }, CANDY_PRICE = 10;
  const MEGA_PRICE = 3;   // v96: em Diamantes (igual a pokehub_mega_price, migração 0064)
  const RULE = { quiz: { gain: 5, low: 1, cap: 300, cool: 1500 }, battle: { gain: 100, cap: 1000, min: 15000, ttl: 3 * 3600e3 } };
  const BALLS = [
    { b: 'poke', name: 'POKÉ BOLA', plural: 'Poké Bolas', one: 'Poké Bola', desc: 'A bola de sempre. Chance de captura normal.' },
    { b: 'great', name: 'GREAT BALL', plural: 'Great Balls', one: 'Great Ball', desc: 'Chance de captura 1,5 vez maior.' },
    { b: 'ultra', name: 'ULTRA BALL', plural: 'Ultra Balls', one: 'Ultra Ball', desc: 'Dobra a chance de captura. Boa para os raros.' }];
  const KEY = { poke: 'balls', great: 'great', ultra: 'ultra' };
  const max = () => Stock.cap('balls');   // v92: o Cinto de Bolas aumenta
  const M = { coins: null, quiz: 0, battle: 0, qty: { poke: 1, great: 1, ultra: 1, oran: 1, sitrus: 1, potion: 1, superpotion: 1, revive: 1, candy: 1, mega: 1 }, busy: false, clock: 0, active: false };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const fmtN = n => Number(n).toLocaleString('pt-BR');

  // ----- carteira local (prévia sem servidor): mesmas regras do banco
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  function lload(){
    let d = null; try { d = JSON.parse(store.get(LKEY) || 'null'); } catch (e) {}
    if (!d || typeof d.coins !== 'number') d = { coins: 100, day: today(), quiz: 0, battle: 0, lastQuiz: 0, battleAt: 0 };
    if (d.day !== today()) { d.day = today(); d.quiz = 0; d.battle = 0; }
    return d;
  }
  const lsave = d => store.set(LKEY, JSON.stringify(d));

  function paint(){
    const t = M.coins == null ? '...' : fmtN(M.coins);
    document.querySelectorAll('.coinval').forEach(e => { e.textContent = t; });
    if (M.active) draw();
    try { drawScore(); } catch (e) { /* quiz.js também não */ }
    try { Luxo.paint(); } catch (e) { /* luxo.js ainda não carregou (perfil salvo abre antes dele no pacote) */ }
    Stock.draw();
    try { Egg.shop(); } catch (e) { /* ovo.js também não */ }
    try { if (Sell.on) Sell.draw(); } catch (e) { /* vender.js também não */ }
  }
  function toast(n, text){
    const t = document.createElement('div'); t.className = 'cointoast'; t.setAttribute('role', 'status');
    t.innerHTML = `<i class="coin" aria-hidden="true"></i>${text || `+${n} ${n === 1 ? 'POKÉMOEDA' : 'POKÉMOEDAS'}`}`; document.body.appendChild(t);
    t.animate([{ opacity: 0, transform: 'translate(-50%,12px)' }, { opacity: 1, transform: 'translate(-50%,0)', offset: .15 }, { opacity: 1, transform: 'translate(-50%,0)', offset: .8 }, { opacity: 0, transform: 'translate(-50%,-14px)' }],
      { duration: 1800, easing: 'ease-out', fill: 'forwards' }).finished.then(() => t.remove());
    Music.blip(1320, .05); setTimeout(() => Music.blip(1760, .07), 70);
  }

  async function load(){
    if (!Rank.me) { M.coins = null; paint(); return; }
    if (online()) {
      try { const r = one(await Rank.rpc('pokehub_wallet_state', ids())); M.coins = r.coins; M.quiz = r.quiz_today; M.battle = r.battle_today; }
      catch (e) { console.warn('moedas', e.message); paint(); return false; }
    } else { const d = lload(); lsave(d); M.coins = d.coins; M.quiz = d.quiz; M.battle = d.battle; }
    paint(); return true;
  }
  // v97: uma compra (ou venda) que falhou sem resposta pode ter sido feita. Erro que veio do banco desfaz tudo; sem ele, ninguém
  // sabe: busca de novo o saldo e a bolsa e pede para conferir. `reload` = o que mais precisa voltar do servidor.
  async function unsure(e, ...reload){
    if (/^(?!08|57)[0-9A-Z]{5}$|^PGRST202$/.test(String(e && e.code || ''))) return 'O servidor não aceitou. Nada mudou na sua conta. Tente de novo.';
    let ok = false;
    await Promise.race([Promise.all([load(), ...reload.map(f => f())]).then(r => { ok = r[0]; }).catch(() => {}), new Promise(z => setTimeout(z, 8000))]);
    return ok ? 'A resposta do servidor se perdeu e pode ter dado certo. O saldo e a bolsa já foram atualizados: confira antes de tentar de novo.'
      : 'A conexão caiu e pode ter dado certo. Quando ela voltar, confira o saldo e a bolsa antes de tentar de novo.';
  }

  // vitória num minijogo: o servidor decide se paga. v100: no quiz, `streak` é a sequência com este acerto (migração 0067):
  // acima do recorde paga 5 (até 300 por dia); até o recorde, ou depois das 300, paga 1, sem limite no dia
  async function win(game, streak){
    if (!Rank.me) return null;
    let r;
    if (online()) {
      try { r = one(await Rank.rpc('pokehub_coins_win', { ...ids(), p_game: game, ...(game === 'quiz' ? { p_streak: streak } : {}) })); }
      catch (e) { console.warn('moedas', e.message); return null; }
      if (!r) return null;
      if (game === 'quiz' && r.gained >= RULE.quiz.gain) M.quiz += r.gained;
      if (game === 'battle' && r.gained) M.battle += r.gained;
    } else {
      const d = lload(), R = RULE[game], t = Date.now(); let gained = 0, reason = null;
      if (game === 'quiz') {
        if (d.lastQuiz && t - d.lastQuiz < R.cool) reason = 'cooldown';
        else {
          gained = streak > Rank.best('quiz') && d.quiz + R.gain <= R.cap ? R.gain : R.low; d.lastQuiz = t;
          if (gained === R.gain) d.quiz += gained;
        }
      } else {
        if (!d.battleAt || t - d.battleAt > R.ttl) reason = 'sem_partida';
        else if (t - d.battleAt < R.min) reason = 'rapido';
        else if (d.battle + R.gain > R.cap) reason = 'limite';
        else { gained = R.gain; d.battle += gained; }
        if (reason !== 'sem_partida') d.battleAt = 0;
      }
      d.coins += gained; lsave(d); M.quiz = d.quiz; M.battle = d.battle;
      r = { coins: d.coins, gained, reason };
    }
    M.coins = r.coins; paint();
    if (r.gained) toast(r.gained);
    // v46.1: acerto a menos de 1,5 s do anterior não paga (regra do servidor); agora o jogo avisa
    else if (r.reason === 'cooldown' && game === 'quiz') toast(0, 'RÁPIDO DEMAIS: ESTE ACERTO NÃO PAGOU');
    return r;
  }
  function battleStart(){
    if (!Rank.me) return;
    if (online()) Rank.rpc('pokehub_battle_start', ids()).catch(e => console.warn('moedas', e.message));
    else { const d = lload(); d.battleAt = Date.now(); lsave(d); }
  }
  // v31: lendário +300 e mítico +500 (igual ao gatilho da migração 0028)
  const rare = sp => { const r = sp && S.byId && S.byId.get(sp), f = r ? r[6] : ''; return f.includes('M') ? 500 : f.includes('L') ? 300 : 0; };
  const catchGain = x => 10 + (x.is_new ? 15 : 0) + (x.shiny ? 50 : 0) + rare(x.species);
  // captura: no servidor o gatilho já pagou; aqui só atualiza a tela. Quem chama decide a hora (a captura chama só depois do "Peguei!").
  function caught(x, server, delay = 2600){
    const g = catchGain(x);
    if (!server) { const d = lload(); d.coins += g; lsave(d); M.coins = d.coins; }
    else if (M.coins != null) M.coins += g;
    if (delay) setTimeout(() => { paint(); toast(g); }, delay); else { paint(); toast(g); }
  }
  function why(reason){
    return { limite: 'Você já ganhou o máximo de PokéMoedas da Batalha hoje. Volte amanhã!', rapido: 'Vitória rápida demais: esta partida não paga PokéMoedas.',
             sem_partida: 'Esta partida não valeu PokéMoedas. Comece uma nova!', cooldown: 'Calma! Espere um pouco entre as respostas.' }[reason] || 'Sem PokéMoedas desta vez.';
  }

  // ----- loja
  const msg = t => { $('#mkmsg').textContent = t; };
  function draw(){
    const bag = Safari.bag(), tot = bag.balls + bag.great + bag.ultra, space = Math.max(0, max() - tot);
    $('#mkballs').innerHTML = Stock.tray(bag);
    $('#mkballs').setAttribute('aria-label', `${tot} de ${max()} bolas: ${bag.balls} Poké Bolas, ${bag.great} Great Balls e ${bag.ultra} Ultra Balls`);
    $('#mkbagtxt').textContent = `${tot} / ${max()} BOLAS · ${space ? `CABEM MAIS ${space}` : 'BOLSA CHEIA'}`;
    drawTimer();
    const coins = M.coins ?? 0;
    $('#mkshelf').innerHTML = BALLS.map(it => {
      const p = PRICE[it.b], q = M.qty[it.b] = Math.max(1, Math.min(M.qty[it.b], Math.max(1, space))), cost = p * q;
      const canBuy = space > 0 && coins >= cost && M.coins != null && !M.busy;
      const maxAfford = Math.min(space, Math.floor(coins / p));
      return `<div class="mk-item" data-i="${it.b}">
        <span class="ball${it.b === 'poke' ? '' : ' ' + it.b}" aria-hidden="true">${SPR.ballImg(it.b)}</span>
        <h3>${it.name}</h3><p>${it.desc}</p>
        <div class="mk-price"><i class="coin" aria-hidden="true"></i>${p} <small>CADA</small></div>
        <div class="mk-own">NA BOLSA: ${bag[KEY[it.b]]}</div>
        <div class="mk-qty" role="group" aria-label="Quantidade de ${it.plural}">
          <button data-q="-1" aria-label="Menos uma" ${q <= 1 ? 'disabled' : ''}>-</button><span class="n num" aria-live="polite">${q}</span>
          <button data-q="1" aria-label="Mais uma" ${q >= space ? 'disabled' : ''}>+</button>
          <button class="max" data-q="max" ${maxAfford > 1 && maxAfford !== q ? '' : 'disabled'}>MAX</button></div>
        <button class="btn primary mk-buy" data-buy="${it.b}" ${canBuy ? '' : 'disabled'}>Comprar por <i class="coin" aria-hidden="true"></i>${fmtN(cost)}</button>
      </div>`; }).join('') + megaCard(bag) + (() => {
      const p = CANDY_PRICE, room = Math.max(0, Safari.CANDY_MAX - (bag.candy || 0));
      const q = M.qty.candy = Math.max(1, Math.min(M.qty.candy || 1, Math.max(1, room))), cost = p * q;
      const canBuy = room > 0 && coins >= cost && M.coins != null && !M.busy, maxAfford = Math.min(room, Math.floor(coins / p));
      return `<div class="mk-item" data-i="candy">
        <span class="mk-ico mk-candy" aria-hidden="true">${Safari.CANDY_SVG}</span>
        <h3>DOCE</h3><p>Dê na tela de captura: o Pokémon fica feliz e fica mais fácil de pegar (até 3 por Pokémon).</p>
        <div class="mk-price"><i class="coin" aria-hidden="true"></i>${p} <small>CADA</small></div>
        <div class="mk-own">NA BOLSA: ${bag.candy || 0} / ${Safari.CANDY_MAX}</div>
        <div class="mk-qty" role="group" aria-label="Quantidade de doces">
          <button data-q="-1" aria-label="Menos um" ${q <= 1 ? 'disabled' : ''}>-</button><span class="n num" aria-live="polite">${q}</span>
          <button data-q="1" aria-label="Mais um" ${q >= room ? 'disabled' : ''}>+</button>
          <button class="max" data-q="max" ${maxAfford > 1 && maxAfford !== q ? '' : 'disabled'}>MAX</button></div>
        <button class="btn primary mk-buy" data-buy="candy" ${canBuy ? '' : 'disabled'}>${room ? `Comprar por <i class="coin" aria-hidden="true"></i>${fmtN(cost)}` : `Bolsa cheia (${Safari.CANDY_MAX})`}</button>
      </div>`; })();
    $('#mkitems').innerHTML = ITEM_KEYS.map(k => {
      const it = ITEMS[k], p = it.price, room = Math.max(0, Bag.MAXI - Bag.count(k));
      const q = M.qty[k] = Math.max(1, Math.min(M.qty[k], Math.max(1, room))), cost = p * q;
      const canBuy = room > 0 && coins >= cost && M.coins != null && !M.busy;
      const maxAfford = Math.min(room, Math.floor(coins / p));
      return `<div class="mk-item" data-k="${k}">
        <span class="mk-ico" aria-hidden="true">${it.icon}</span>
        <h3>${esc(it.pix)}</h3><p>${esc(it.desc)}</p>
        <div class="mk-price"><i class="coin" aria-hidden="true"></i>${p} <small>CADA</small></div>
        <div class="mk-own">NA BAG: ${Bag.count(k)} / ${Bag.MAXI}</div>
        <div class="mk-qty" role="group" aria-label="Quantidade de ${esc(it.name)}">
          <button data-q="-1" aria-label="Menos um" ${q <= 1 ? 'disabled' : ''}>-</button><span class="n num" aria-live="polite">${q}</span>
          <button data-q="1" aria-label="Mais um" ${q >= room ? 'disabled' : ''}>+</button>
          <button class="max" data-q="max" ${maxAfford > 1 && maxAfford !== q ? '' : 'disabled'}>MAX</button></div>
        <button class="btn primary mk-buy" data-buy="${k}" ${canBuy ? '' : 'disabled'}>${room ? `Comprar por <i class="coin" aria-hidden="true"></i>${fmtN(cost)}` : `Bag cheia (${Bag.MAXI})`}</button>
      </div>`; }).join('');
    $('#mktoday').textContent = `HOJE: ${M.quiz}/${RULE.quiz.cap} MOEDAS POR RECORDE NO QUIZ · ${M.battle}/${RULE.battle.cap} NA BATALHA`;
    // v28: troca por Diamantes (só com o servidor online)
    if (typeof EvoItems !== 'undefined') EvoItems.draw();
    const gx = $('#mkgems'); if (gx) { const on = typeof rwOnline === 'function' && rwOnline(); gx.closest('.mk-store').hidden = !on; if (on) { gx.innerHTML = Gem.exchange(M.coins); Gem.ensure(); } }
  }
  // Megabola: paga com Diamantes, até 10, em lugar próprio. Só aparece com o servidor (bag.mega nulo = sem conta ou sem a 0064)
  const megaRoom = () => Math.max(0, Safari.MEGA_MAX - (Safari.bag().mega || 0));
  const megaMax = () => Math.max(1, Math.min(megaRoom(), Math.floor((Gem.v || 0) / MEGA_PRICE)));
  function megaCard(bag){
    if (bag.mega == null || !online()) return '';
    if (Gem.v == null) Gem.ensure().then(() => { if (Gem.v != null && M.active) draw(); });
    const room = megaRoom(), q = M.qty.mega = Math.max(1, Math.min(M.qty.mega, Math.max(1, room))), cost = MEGA_PRICE * q;
    const gems = Gem.v, falta = gems == null ? 0 : cost - gems;
    return `<div class="mk-item mk-mega" data-i="mega">
        <span class="ball mega" aria-hidden="true">${SPR.ballImg('mega')}</span>
        <h3>MEGABOLA</h3><p>80% de chance de captura com qualquer Pokémon, até lendários.</p>
        <div class="mk-price">${Gem.ICON}${MEGA_PRICE} <small>CADA</small></div>
        <div class="mk-own">NA BOLSA: ${bag.mega} / ${Safari.MEGA_MAX}</div>
        <div class="mk-qty" role="group" aria-label="Quantidade de Megabolas">
          <button data-q="-1" aria-label="Menos uma" ${q <= 1 ? 'disabled' : ''}>-</button><span class="n num" aria-live="polite">${q}</span>
          <button data-q="1" aria-label="Mais uma" ${q >= room ? 'disabled' : ''}>+</button>
          <button class="max" data-q="max" ${room && megaMax() > 1 && megaMax() !== q ? '' : 'disabled'}>MAX</button></div>
        <button class="btn primary mk-buy" data-buy="mega" ${room && gems != null && falta <= 0 && !M.busy ? '' : 'disabled'}>${!room ? `Bolsa cheia (${Safari.MEGA_MAX})` : falta > 0 ? `Faltam ${Gem.ICON}${fmtN(falta)}` : `Comprar por ${Gem.ICON}${fmtN(cost)}`}</button>
      </div>`;
  }
  async function buyMega(qty){
    const cost = MEGA_PRICE * qty, what = `${qty} ${qty === 1 ? 'Megabola' : 'Megabolas'}`, dia = n => `${fmtN(n)} ${n === 1 ? 'Diamante' : 'Diamantes'}`;
    // Diamante é caro: sempre pede o segundo toque
    const sel = '#mkshelf [data-i="mega"] [data-buy]', key = sel + ':' + cost;
    if (M.armed !== key) {
      M.armed = key; Music.blip(520, .05); const bt = $(sel); if (bt) { bt.classList.add('armed'); bt.textContent = 'Confirmar compra'; }
      msg(`Comprar ${what} por ${dia(cost)}? Toque em "Confirmar compra" para fechar. Depois sobram ${dia(Math.max(0, Gem.v - cost))}.`); return;
    }
    M.armed = null; M.busy = true; draw(); msg('Registrando a compra...');
    try {
      const r = one(await Rank.rpc('pokehub_mega_buy', { ...ids(), p_qty: qty }));
      M.busy = false; M.qty.mega = 1; Gem.set(r.diamonds); Safari.setMega(r.mega); paint(); Music.fx('item');
      const card = $('#mkshelf [data-i="mega"]'); if (card) { card.classList.remove('bump'); void card.offsetWidth; card.classList.add('bump'); }
      msg(`Obrigado! Você comprou ${what} por ${dia(cost)}. Na tela de captura, toque em MEGA para usar.`);
    } catch (e) {
      M.busy = false; Music.fx('nope'); const m = String(e.message || '');
      if (/bolsa cheia/.test(m)) { msg(`Só cabem ${Safari.MEGA_MAX} Megabolas na bolsa.`); Safari.load().then(draw); }
      else if (/sem diamantes/.test(m)) { if (e.hint != null && e.hint !== '') Gem.set(+e.hint); msg('Diamantes insuficientes. Ganhe no login diário ou troque PokéMoedas por Diamantes aqui embaixo.'); }
      else { M.busy = true; draw(); msg('Conferindo a compra...'); msg(await unsure(e, Safari.load, Gem.refresh)); M.busy = false; }
      draw();
    }
  }
  function drawTimer(){
    const bag = Safari.bag(), tot = bag.balls + bag.great + bag.ultra;
    $('#mktimer').textContent = !tot && bag.refill ? `RECARGA GRÁTIS EM ${Safari.fmt(bag.refill - bag.now)}` : '';
  }
  $('#mkshelf').addEventListener('click', async e => {
    const it = e.target.closest('[data-i]'); if (!it || M.busy) return;
    if (it.dataset.i === 'mega') {
      const q = e.target.closest('[data-q]');
      if (q && !q.disabled) { M.armed = null; M.qty.mega = q.dataset.q === 'max' ? megaMax() : M.qty.mega + +q.dataset.q; Music.blip(660, .04); draw(); $(`#mkshelf [data-i="mega"] [data-q="${q.dataset.q}"]`)?.focus(); return; }
      const bt = e.target.closest('[data-buy]'); if (bt && !bt.disabled) buyMega(M.qty.mega);
      return;
    }
    const b = it.dataset.i, bag = Safari.bag(), space = b === 'candy' ? Safari.CANDY_MAX - (bag.candy || 0) : max() - (bag.balls + bag.great + bag.ultra);
    if (b === 'candy') {
      const q = e.target.closest('[data-q]');
      if (q && !q.disabled) { M.qty.candy = q.dataset.q === 'max' ? Math.max(1, Math.min(space, Math.floor((M.coins || 0) / CANDY_PRICE))) : M.qty.candy + +q.dataset.q; Music.blip(660, .04); draw(); $(`#mkshelf [data-i="candy"] [data-q="${q.dataset.q}"]`)?.focus(); return; }
      const bt = e.target.closest('[data-buy]'); if (bt && !bt.disabled) buyCandy(M.qty.candy);
      return;
    }
    const q = e.target.closest('[data-q]');
    if (q && !q.disabled) {
      M.qty[b] = q.dataset.q === 'max' ? Math.max(1, Math.min(space, Math.floor((M.coins || 0) / PRICE[b]))) : M.qty[b] + +q.dataset.q;
      Music.blip(660, .04); draw(); $(`#mkshelf [data-i="${b}"] [data-q="${q.dataset.q}"]`)?.focus(); return;
    }
    const bt = e.target.closest('[data-buy]'); if (!bt || bt.disabled) return;
    buy(b, M.qty[b]);
  });
  $('#mkitems').addEventListener('click', async e => {
    const it = e.target.closest('[data-k]'); if (!it || M.busy) return;
    const k = it.dataset.k, room = Bag.MAXI - Bag.count(k);
    const q = e.target.closest('[data-q]');
    if (q && !q.disabled) {
      M.qty[k] = q.dataset.q === 'max' ? Math.max(1, Math.min(room, Math.floor((M.coins || 0) / ITEMS[k].price))) : M.qty[k] + +q.dataset.q;
      Music.blip(660, .04); draw(); $(`#mkitems [data-k="${k}"] [data-q="${q.dataset.q}"]`)?.focus(); return;
    }
    const bt = e.target.closest('[data-buy]'); if (!bt || bt.disabled) return;
    buyItem(k, M.qty[k]);
  });
  // v46.1 (relatório do Jumento): compra acima de 50 PokéMoedas, ou que deixa o saldo abaixo de uma Poké Bola, pede um segundo toque
  const CONFIRM_OVER = 50;
  function confirmBuy(sel, cost, what){
    const left = (M.coins || 0) - cost, low = M.coins != null && left < PRICE.poke;
    if (cost <= CONFIRM_OVER && !low) { M.armed = null; return true; }
    const key = sel + ':' + cost;
    if (M.armed === key) { M.armed = null; return true; }
    M.armed = key; Music.blip(520, .05);
    const bt = document.querySelector(sel); if (bt) { bt.classList.add('armed'); bt.textContent = 'Confirmar compra'; }
    msg(`Comprar ${what} por ${fmtN(cost)} PokéMoedas? Toque em "Confirmar compra" para fechar.${low ? ` Depois sobram ${fmtN(Math.max(0, left))}, menos que o preço de uma Poké Bola (${PRICE.poke}).` : ''}`);
    return false;
  }
  async function buyItem(k, qty){
    const it = ITEMS[k], cost = it.price * qty;
    if (!confirmBuy(`#mkitems [data-k="${k}"] [data-buy]`, cost, itemQty(k, qty))) return;
    M.busy = true; draw(); msg('Registrando a compra...');
    try {
      if (online()) M.coins = await Bag.buy(k, qty);
      else {
        const d = lload(); if (d.coins < cost) throw new Error('moedas insuficientes');
        await Bag.buy(k, qty); d.coins -= cost; lsave(d); M.coins = d.coins;
      }
      M.busy = false; M.qty[k] = 1; paint();
      Music.fx('item');
      const card = $(`#mkitems [data-k="${k}"]`); if (card) { card.classList.remove('bump'); void card.offsetWidth; card.classList.add('bump'); }
      msg(`Obrigado! Você comprou ${itemQty(k, qty)} por ${fmtN(cost)} PokéMoedas. ${qty === 1 ? 'O item já está' : 'Os itens já estão'} na Bag.`);
    } catch (e) {
      M.busy = false; Music.fx('nope');
      const m = String(e.message || '');
      if (/bolsa cheia/.test(m)) { msg(`A sua Bag guarda até ${Bag.MAXI} de cada item. A Mochila de Batalha, em Gadgets, aumenta.`); Bag.load(); }
      else if (/moedas insuficientes/.test(m)) { msg('PokéMoedas insuficientes. Vença no Quem é esse Pokémon?, na Batalha ou capture Pokémon para ganhar mais.'); load(); }
      else { M.busy = true; draw(); msg('Conferindo a compra...'); msg(await unsure(e, Bag.load)); M.busy = false; }
      draw();
    }
  }
  async function buyCandy(qty){
    const cost = CANDY_PRICE * qty;
    if (!confirmBuy('#mkshelf [data-i="candy"] [data-buy]', cost, `${qty} ${qty === 1 ? 'Doce' : 'Doces'}`)) return;
    M.busy = true; draw(); msg('Registrando a compra...');
    try {
      if (online()) { const r = one(await Rank.rpc('pokehub_market_candy', { ...ids(), p_qty: qty })); M.coins = r.coins; Safari.setCandy(r.candy); }
      else { const d = lload(); if (d.coins < cost) throw new Error('moedas insuficientes'); Safari.localCandy(qty); d.coins -= cost; lsave(d); M.coins = d.coins; }
      M.busy = false; M.qty.candy = 1; paint(); Music.fx('item');
      const card = $('#mkshelf [data-i="candy"]'); if (card) { card.classList.remove('bump'); void card.offsetWidth; card.classList.add('bump'); }
      msg(`Obrigado! Você comprou ${qty} ${qty === 1 ? 'Doce' : 'Doces'} por ${fmtN(cost)} PokéMoedas. Use na tela de captura.`);
    } catch (e) {
      M.busy = false; Music.fx('nope');
      const m = String(e.message || '');
      if (/bolsa cheia/.test(m)) { msg(`Não cabe tudo isso: a sua bolsa guarda ${Safari.CANDY_MAX} doces. O Pote de Doces, em Gadgets, aumenta.`); Safari.load(); }
      else if (/moedas insuficientes/.test(m)) { msg('PokéMoedas insuficientes. Vença no Quem é esse Pokémon?, na Batalha ou capture Pokémon para ganhar mais.'); load(); }
      else { M.busy = true; draw(); msg('Conferindo a compra...'); msg(await unsure(e, Safari.load)); M.busy = false; }
      draw();
    }
  }
  async function buy(b, qty){
    const it = BALLS.find(x => x.b === b), cost = PRICE[b] * qty;
    if (!confirmBuy(`#mkshelf [data-i="${b}"] [data-buy]`, cost, `${qty} ${qty === 1 ? it.one : it.plural}`)) return;
    M.busy = true; draw(); msg('Registrando a compra...');
    try {
      if (online()) {
        const r = one(await Rank.rpc('pokehub_market_buy', { ...ids(), p_ball: b, p_qty: qty }));
        M.coins = r.coins; Safari.applyBag(r.balls, r.great, r.ultra, r.refill_at, r.server_now);
      } else {
        const d = lload(); if (d.coins < cost) { const er = new Error('moedas insuficientes'); throw er; }
        Safari.localBuy(b, qty); d.coins -= cost; lsave(d); M.coins = d.coins;
      }
      M.busy = false; M.qty[b] = 1; paint();
      Music.fx('item');
      const card = $(`#mkshelf [data-i="${b}"]`); if (card) { card.classList.remove('bump'); void card.offsetWidth; card.classList.add('bump'); }
      msg(`Obrigado! Você comprou ${qty} ${qty === 1 ? it.one : it.plural} por ${fmtN(cost)} PokéMoedas. ${qty === 1 ? 'Ela já está' : 'Elas já estão'} na bolsa.`);
    } catch (e) {
      M.busy = false; Music.fx('nope');
      const m = String(e.message || '');
      if (/bolsa cheia/.test(m)) { msg(`Não cabe tudo isso: a sua bolsa guarda ${max()} bolas no total. O Cinto de Bolas, em Gadgets, aumenta.`); Safari.load(); }
      else if (/moedas insuficientes/.test(m)) { msg('PokéMoedas insuficientes. Vença no Quem é esse Pokémon?, na Batalha ou capture Pokémon para ganhar mais.'); load(); }
      else { M.busy = true; draw(); msg('Conferindo a compra...'); msg(await unsure(e, Safari.load)); M.busy = false; }
      draw();
    }
  }

  async function enter(){
    M.active = true; if (typeof Sell !== 'undefined') Sell.tab(location.hash === '#gadgets' ? 'up' : 'buy'); draw();
    if (Rank.me) await Promise.all([Safari.load(), Bag.load(), Stock.load()]);   // bolsa sempre atualizada ao abrir a loja
    await load();
    if (typeof EvoItems !== 'undefined') EvoItems.enterMarket();
    if (location.hash === '#incubadoras') Egg.goShop(); else { Egg.disarm(); Egg.load(); }
    clearInterval(M.clock); M.clock = setInterval(() => { if (M.active) { const b = Safari.bag(); if (!(b.balls + b.great + b.ultra) && b.refill && b.refill <= b.now && !M.reloading) { M.reloading = true; Safari.load().finally(() => { M.reloading = false; draw(); }); } drawTimer(); } }, 1000);
  }
  function leave(){ M.active = false; clearInterval(M.clock); }
  Rank.onProfile(() => { load(); });
  if (Rank.me) load();

  // prêmio de ginásio: online o banco já pagou (coins = saldo novo); sem servidor paga aqui
  function credit(gained, coins){
    if (coins == null && online()) {   // v103: com conta, só o servidor paga; o saldo do aparelho é outro e não pode aparecer aqui
      load(); if (coins === null) { if (gained) toast(0, 'SEM CONEXÃO: O PRÊMIO NÃO FOI REGISTRADO'); return; }
    } else if (coins == null) { const d = lload(); d.coins += gained; lsave(d); M.coins = d.coins; } else M.coins = coins;
    paint(); if (gained) setTimeout(() => toast(gained), 1200);
  }
  // v103: fim de minijogo com conta. Tenta 3 vezes e, se a internet não voltar, pergunta antes de desistir do prêmio.
  // Volta a resposta do servidor; `note` = o que dizer no lugar do prêmio; `lost` = nada foi registrado (não é o estado do jogo).
  async function settle(fn, args){
    const who = ids(), had = M.coins; let maybe = false;   // maybe = uma tentativa ficou sem resposta e pode ter valido
    for (;;) {
      for (let k = 0; k < 3; k++) {
        if (k) await new Promise(z => setTimeout(z, 1500 * k));
        try {
          const r = one(await Rank.rpc(fn, { ...who, ...args }));
          if (!maybe || !/^sem_/.test(r.reason || '')) return r;
          const ok = await load(), got = ok && had != null ? M.coins - had : 0; try { Safari.load(); } catch (e) {}
          return { ...r, coins_gained: 0, gained: 0, note: got > 0 ? `A resposta do servidor se perdeu, mas o prêmio entrou: +${fmtN(got)} PokéMoedas.` : 'A resposta do servidor se perdeu. O resultado já pode estar registrado: confira o seu saldo e o PC.' };
        } catch (e) {
          console.warn(fn, e.message);
          if (e.code) { load(); return { lost: true, note: 'O servidor não aceitou o resultado. O prêmio não foi registrado.' }; }
          maybe = true;
        }
      }
      if (!(await askAgain())) { load(); return { lost: true, note: 'Sem conexão com o servidor: o prêmio desta partida não foi registrado.' }; }
    }
  }
  // v107: fim de luta (ginásio, Equipe Eclipse e história). Manda o resultado até `n` vezes. Volta { r, maybe } com a resposta do servidor
  // ou { err, maybe } se ela não veio: a luta continua aberta no banco, então a tela oferece tentar de novo.
  // maybe = uma tentativa ficou sem resposta e pode ter valido; quem chama confere isso quando o servidor diz que a luta já fechou.
  async function report(fn, args, n = 3, maybe = false){
    const who = ids();
    for (let k = 0; ; k++) {
      let clock;
      try {
        const late = new Promise((_, no) => { clock = setTimeout(() => no(new Error('sem resposta')), 12000); });
        return { r: one(await Promise.race([Rank.rpc(fn, { ...who, ...args }), late])), maybe };
      } catch (e) {
        console.warn(fn, e.message); if (!e.code) maybe = true;
        if (e.code || k >= n - 1) return { err: e, maybe };
      } finally { clearTimeout(clock); }
      await new Promise(z => setTimeout(z, 1500 * (k + 1)));
    }
  }
  function askAgain(){
    return new Promise(done => {
      const m = document.createElement('div'); m.className = 'pmodal rwmodal'; m.id = 'mksettle';
      m.innerHTML = `<div class="rwcard" role="alertdialog" aria-modal="true" aria-label="Prêmio não registrado"><div class="rwin"><h2 class="rw-h">A INTERNET CAIU</h2>
        <p class="rw-sub">O prêmio desta partida ainda não foi registrado. Quando a conexão voltar, toque em Tentar de novo.</p>
        <div class="fbtns"><button type="button" class="btn primary" data-s="1">Tentar de novo</button><button type="button" class="btn" data-s="">Sair sem o prêmio</button></div></div></div>`;
      m.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { m.remove(); done(!!b.dataset.s); } });
      document.body.appendChild(m); setTimeout(() => m.querySelector('button').focus({ preventScroll: true }), 30);
    });
  }
  // Loja de Luxo e Diamantes: online o banco devolve o saldo
  document.addEventListener('pokehub-gems', e => { if (!M.active) return; draw(); if (e.detail.msg) msg(e.detail.msg); });
  function setCoins(n){ M.coins = n; paint(); }
  function spend(cost){ const d = lload(); if (d.coins < cost) throw new Error('moedas insuficientes'); d.coins -= cost; lsave(d); M.coins = d.coins; paint(); }
  return { load, unsure, settle, report, win, battleStart, caught, catchGain, why, paint, enter, leave, credit, toast, setCoins, spend, quizLeft: () => M.quiz + RULE.quiz.gain <= RULE.quiz.cap, get coins(){ return M.coins; } };
})();

