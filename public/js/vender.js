// ---------- v72 (2026-12-21): o Market também compra (pedido do Gabriel). Aba Vender no Market: os itens da bolsa viram
// PokéMoedas. Preços e limite no servidor (migração 0052): metade do preço da loja (Poké Bola 5, porque volta de graça),
// MOs e varas não se vendem, e no máximo 500 PokéMoedas por dia em vendas.
const Sell = (() => {
  const CAP = 500;
  const BALLP = { poke: 5, great: 25, ultra: 50 }, CANDYP = 5;
  const BALLN = { poke: ['POKÉ BOLA', 'Poké Bola', 'Poké Bolas'], great: ['GREAT BALL', 'Great Ball', 'Great Balls'], ultra: ['ULTRA BALL', 'Ultra Ball', 'Ultra Balls'] };
  const V = { on: false, st: null, qty: {}, busy: false, armed: null };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const fmtN = n => Number(n).toLocaleString('pt-BR');
  const msg = t => { const m = $('#mkmsg'); if (m) m.textContent = t; };
  const left = () => Math.max(0, CAP - ((V.st && V.st.coins_today) || 0));

  // tudo o que dá para vender agora: { k, name, one, many, icon, desc, price, have }
  function list(){
    const out = [], bag = Safari.bag();
    for (const b of ['poke', 'great', 'ultra']) {
      const have = b === 'poke' ? bag.balls : bag[b];
      if (have > 0) out.push({ k: b, name: BALLN[b][0], one: BALLN[b][1], many: BALLN[b][2], icon: `<span class="ball${b === 'poke' ? '' : ' ' + b}" aria-hidden="true">${SPR.ballImg(b)}</span>`,
        desc: b === 'poke' ? 'Vale pouco: as Poké Bolas voltam de graça.' : 'Metade do preço da loja.', price: BALLP[b], have });
    }
    if (bag.candy > 0) out.push({ k: 'candy', name: 'DOCE', one: 'Doce', many: 'Doces', icon: `<span class="mk-ico mk-candy" aria-hidden="true">${Safari.CANDY_SVG}</span>`, desc: 'Metade do preço da loja.', price: CANDYP, have: bag.candy });
    for (const k of ITEM_KEYS) {
      const have = Bag.count(k); if (!have) continue;
      const it = ITEMS[k]; out.push({ k, name: it.pix, one: it.name, many: it.name, icon: `<span class="mk-ico" aria-hidden="true">${it.icon}</span>`, desc: 'Item de batalha. Metade do preço da loja.', price: Math.floor(it.price / 2), have });
    }
    const cat = typeof EvoItems !== 'undefined' && EvoItems.cat;
    if (cat) for (const [code, n] of Object.entries(EvoItems.items || {})) {
      const c = cat.get(code); if (!c || !n || !['stone', 'cord', 'tm', 'held'].includes(c.kind)) continue;
      const nm = EvoItems.label(code);
      out.push({ k: code, name: nm.toUpperCase(), one: nm, many: nm, icon: `<span class="mk-ico ev-ico" aria-hidden="true">${EvoItems.icon(code)}</span>`,
        desc: c.kind === 'tm' ? 'MT que ainda não foi usada. Metade do preço da loja.' : 'Metade do preço da loja.', price: Math.floor(c.price / 2), have: n });
    }
    return out;
  }

  function draw(){
    const box = $('#vdshelf'); if (!box || !V.on) return;
    const head = $('#vdhead');
    if (!online()) {
      head.innerHTML = '';
      box.innerHTML = '<p class="vd-empty">Para vender, conecte a sua conta: as vendas ficam guardadas no servidor.</p>'; return;
    }
    const room = left();
    head.innerHTML = `<span>Vendas hoje <b class="num">${fmtN((V.st && V.st.coins_today) || 0)}</b> de ${fmtN(CAP)} PokéMoedas</span><div class="vd-bar"><i style="width:${Math.min(100, ((V.st && V.st.coins_today) || 0) / CAP * 100).toFixed(1)}%"></i></div>`;
    const items = list();
    if (!items.length) { box.innerHTML = '<p class="vd-empty">Sua bolsa está vazia. Capture, colha e ganhe itens para vender.</p>'; return; }
    box.innerHTML = items.map(it => {
      const maxQ = Math.max(1, Math.min(it.have, 99, Math.floor(room / it.price)));
      const q = V.qty[it.k] = Math.max(1, Math.min(V.qty[it.k] || 1, maxQ)), gain = it.price * q;
      const can = !V.busy && room >= gain && it.have >= q;
      const armed = V.armed === it.k + ':' + q;
      return `<div class="mk-item vd-item" data-v="${esc(it.k)}">
        ${it.icon}<h3>${esc(it.name)}</h3><p>${esc(it.desc)}</p>
        <div class="mk-price vd-price"><i class="coin" aria-hidden="true"></i>${it.price} <small>CADA</small></div>
        <div class="mk-own">VOCÊ TEM: ${it.have}</div>
        <div class="mk-qty" role="group" aria-label="Quantidade de ${esc(it.many)}">
          <button data-q="-1" aria-label="Menos um" ${q <= 1 ? 'disabled' : ''}>-</button><span class="n num" aria-live="polite">${q}</span>
          <button data-q="1" aria-label="Mais um" ${q >= maxQ ? 'disabled' : ''}>+</button>
          <button class="max" data-q="max" ${maxQ > 1 && maxQ !== q ? '' : 'disabled'}>TUDO</button></div>
        <button class="btn mk-buy vd-sell${armed ? ' armed' : ''}" data-sell="${esc(it.k)}" ${can ? '' : 'disabled'}>${room < it.price ? 'Limite de hoje' : armed ? 'Confirmar venda' : `Vender por <i class="coin" aria-hidden="true"></i>${fmtN(gain)}`}</button>
      </div>`;
    }).join('');
  }

  async function loadState(){
    if (!online()) { V.st = null; return; }
    try { V.st = one(await Rank.rpc('pokehub_sell_state', ids())); } catch (e) { console.warn('vender', e.message); V.st = { coins_today: 0, cap: CAP, off: true }; }
  }
  // v92: três abas no Market: 'buy' (comprar), 'sell' (vender) e 'up' (gadgets, estoque.js)
  async function tab(t){
    const on = t === 'sell'; V.on = on; V.armed = null;
    $('.mk').classList.toggle('vd-on', on); $('.mk').classList.toggle('es-on', t === 'up');
    document.querySelectorAll('[data-vtab]').forEach(b => { const me = b.dataset.vtab === t; b.classList.toggle('on', me); b.setAttribute('aria-selected', me); });
    Stock.show(t === 'up'); if (t === 'up') return;
    if (!on) { msg('Bem-vindo ao Market! Escolha o item e a quantidade.'); return; }
    msg('O Market compra os itens da sua bolsa pela metade do preço. Escolha o item e a quantidade.');
    $('#vdshelf').innerHTML = '<p class="vd-empty">Olhando a sua bolsa...</p>';
    await Promise.all([loadState(), online() && typeof EvoItems !== 'undefined' ? Promise.all([EvoItems.catalog(), EvoItems.load()]).catch(() => {}) : null]);
    if (V.st && V.st.off) msg('Sem conexão com o servidor, ou a venda ainda não está ligada. Tente de novo em instantes.');
    draw();
  }

  async function sell(k, q){
    const it = list().find(x => x.k === k); if (!it || V.busy) return;
    const gain = it.price * q;
    // vender pedra, MT ou 50 PokéMoedas ou mais pede um segundo toque
    if ((gain >= 50 || it.price >= 100) && V.armed !== k + ':' + q) {
      V.armed = k + ':' + q; Music.blip(520, .05); draw();
      msg(`Vender ${q} ${q === 1 ? it.one : it.many} por ${fmtN(gain)} PokéMoedas? Toque em "Confirmar venda" para fechar.`); return;
    }
    V.armed = null; V.busy = true; draw(); msg('Registrando a venda...');
    try {
      const r = one(await Rank.rpc('pokehub_market_sell', { ...ids(), p_item: k, p_qty: q }));
      V.st = { ...V.st, coins_today: r.coins_today, total: r.total };
      Market.setCoins(r.coins); Market.toast(r.gained);
      const reload = ['poke', 'great', 'ultra', 'candy'].includes(k) ? Safari.load() : ITEM_KEYS.includes(k) ? Bag.load() : EvoItems.load();
      await reload.catch(() => {});
      V.qty[k] = 1; Music.fx('item');
      msg(`Vendido! ${q} ${q === 1 ? it.one : it.many} por ${fmtN(r.gained)} PokéMoedas.${left() < 5 ? ' O limite de vendas de hoje acabou.' : ''}`);
    } catch (e) {
      Music.fx('nope');
      const m = String(e.message || '');
      if (/limite/.test(m)) { msg('Esta venda passa do limite de 500 PokéMoedas por dia. Venda menos ou volte amanhã.'); await loadState(); }
      else if (/sem item/.test(m)) { msg('Você não tem essa quantidade. A bolsa foi atualizada.'); await Promise.all([Safari.load(), Bag.load()]).catch(() => {}); }
      else { msg('Conferindo a venda...'); const t = await Market.unsure(e, loadState, Safari.load, Bag.load, EvoItems.load); msg(t); }
    } finally { V.busy = false; draw(); }
  }

  $('#vdshelf').addEventListener('click', e => {
    const card = e.target.closest('[data-v]'); if (!card || V.busy) return;
    const k = card.dataset.v, it = list().find(x => x.k === k); if (!it) return;
    const q = e.target.closest('[data-q]');
    if (q && !q.disabled) {
      const maxQ = Math.max(1, Math.min(it.have, 99, Math.floor(left() / it.price)));
      V.qty[k] = q.dataset.q === 'max' ? maxQ : (V.qty[k] || 1) + +q.dataset.q; V.armed = null;
      Music.blip(660, .04); draw(); $(`#vdshelf [data-v="${CSS.escape(k)}"] [data-q="${q.dataset.q}"]`)?.focus(); return;
    }
    const b = e.target.closest('[data-sell]'); if (b && !b.disabled) sell(k, V.qty[k] || 1);
  });
  document.querySelector('.vd-tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-vtab]'); if (!b) return;
    const t = b.dataset.vtab; if (b.classList.contains('on')) return;
    Music.blip(t === 'buy' ? 660 : 880, .04); tab(t);
  });
  Rank.onProfile(() => { V.st = null; V.qty = {}; if (V.on) tab('sell'); });
  return { tab, draw, list, get on(){ return V.on; } };
})();
