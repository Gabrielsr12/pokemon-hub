// ---------- v92 (2026-12-23): gadgets que aumentam o estoque (pedido do Gabriel, como os upgrades de bolsa do Pokémon GO).
// Aba Gadgets do Market (#gadgets). Cada nível custa mais que o anterior; preços e limites vêm do servidor (migração 0062).
// O resto do jogo pergunta o limite aqui: Stock.cap('balls' | 'items' | 'candy'). Prefixo es-.
// Sem servidor ou sem a migração, valem os limites de sempre: 30 bolas, 10 de cada item e 50 doces.
const Stock = (() => {
  const BASE = { balls: 30, items: 10, candy: 50 }, LKEY = 'pokehub-estoque:';
  const G = {
    balls: { name: 'Cinto de Bolas', img: 'cinto', unit: 'bolas', desc: 'Mais bolas para as capturas, somando os três tipos.' },
    items: { name: 'Mochila de Batalha', img: 'mochila', unit: 'de cada item', desc: 'Mais Berries, Potions e Revives. O limite vale para cada item.' },
    candy: { name: 'Pote de Doces', img: 'pote', unit: 'doces', desc: 'Mais doces para deixar os Pokémon selvagens felizes.' } };
  const T = { d: null, pid: null, off: false, on: false, busy: false, armed: null };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const fmtN = n => Number(n).toLocaleString('pt-BR');
  const msg = t => { const m = $('#mkmsg'); if (m) m.textContent = t; };
  const mine = () => online() && T.pid === Rank.me.id ? T.d : null;
  const cap = k => { const d = mine(); return (d && d[k] && d[k].cap) || BASE[k]; };

  function set(d){
    T.d = d; T.pid = Rank.me.id; store.set(LKEY + T.pid, JSON.stringify(d));
    for (const f of [() => Safari.drawHud(), () => Bag.repaint(), () => Market.paint()]) try { f(); } catch (e) { /* a tela ainda não carregou */ }
  }
  async function load(){
    if (!online()) { T.d = null; T.pid = null; return; }
    const pid = Rank.me.id;
    // o último estoque conhecido deste perfil aparece na hora, sem piscar 30 e depois 60
    if (T.pid !== pid) { T.d = null; try { T.d = JSON.parse(store.get(LKEY + pid) || 'null'); } catch (e) {} T.pid = pid; }
    try { const d = one(await Rank.rpc('pokehub_storage_state', ids())); if (!Rank.me || Rank.me.id !== pid) return; T.off = false; set(d); }
    catch (e) { console.warn('estoque', e.message); T.off = /function|404|PGRST202/i.test(String(e.message)); if (T.off) T.d = null; }
  }

  // quantas bolas há na bolsa: bolinhas até 30; acima disso, uma barra dividida pelos três tipos
  function tray(bag){
    const max = cap('balls'), l = [['', bag.balls], [' great', bag.great], [' ultra', bag.ultra]];
    if (max > 30) return `<span class="es-tray">${l.map(([c, n]) => n ? `<i class="es-seg${c}" style="width:${(n / max * 100).toFixed(2)}%"></i>` : '').join('')}</span>`;
    const g1 = bag.balls, g2 = g1 + bag.great, g3 = g2 + bag.ultra;
    return Array.from({ length: max }, (_, i) => `<span class="ball${i < g1 ? '' : i < g2 ? ' great' : i < g3 ? ' ultra' : ' used'}"></span>`).join('');
  }

  // quanto do espaço está em uso (na Mochila, o item que está mais perto do limite)
  function used(k){
    const b = Safari.bag();
    if (k === 'balls') { const n = b.balls + b.great + b.ultra; return { n, t: `Na bolsa: ${n} de ${cap(k)}` }; }
    if (k === 'candy') return { n: b.candy || 0, t: `Na bolsa: ${b.candy || 0} de ${cap(k)}` };
    const top = ITEM_KEYS.reduce((a, i) => Bag.count(i) > Bag.count(a) ? i : a, ITEM_KEYS[0]), n = Bag.count(top);
    return { n, t: n ? `Mais cheio: ${ITEMS[top].name}, ${n} de ${cap(k)}` : `Na bolsa: 0 de ${cap(k)}` };
  }
  function card(k){
    const g = G[k], d = mine()[k], tot = d.prices.length, full = d.level >= tot, price = d.prices[d.level], next = d.prices[d.level + 1];
    const coins = Market.coins, short = !full && coins != null && coins < price, u = used(k);
    const btn = full ? 'Nível máximo' : T.armed === k ? 'Confirmar compra' : short ? `Faltam <i class="coin" aria-hidden="true"></i>${fmtN(price - coins)}` : `${d.level ? 'Melhorar' : 'Comprar'} por <i class="coin" aria-hidden="true"></i>${fmtN(price)}`;
    return `<article class="es-card${full ? ' full' : ''}" data-es="${k}">
      <span class="es-art"><img src="assets/gadgets/${g.img}.png" alt="" width="96" height="96"></span>
      <div class="es-tx"><h3>${g.name}</h3><p>${g.desc}</p></div>
      <div class="es-jump" role="img" aria-label="${full ? `Cabem ${d.cap} ${g.unit}` : `De ${d.cap} para ${d.cap + d.step} ${g.unit}`}"><b class="num">${fmtN(d.cap)}</b>${full ? '' : `<i>→</i><b class="num up">${fmtN(d.cap + d.step)}</b>`}<small>${g.unit}</small></div>
      <div class="es-lv"><span class="es-pips" aria-hidden="true">${d.prices.map((_, i) => `<i class="${i < d.level ? 'on' : i === d.level ? 'nx' : ''}"></i>`).join('')}</span><small>Nível ${d.level} de ${tot}</small></div>
      <div class="es-use"><span class="es-bar"><i style="width:${Math.min(100, u.n / d.cap * 100).toFixed(1)}%"></i></span><small>${u.t}</small></div>
      <button type="button" class="btn primary mk-buy es-buy${T.armed === k ? ' armed' : ''}" data-esbuy="${k}" ${full || short || coins == null || T.busy ? 'disabled' : ''}>${btn}</button>
      <small class="es-next">${full ? 'Você já tem o maior.' : next ? `O nível seguinte custará ${fmtN(next)}.` : 'Este é o último nível.'}</small>
    </article>`;
  }
  function draw(){
    const box = $('#esshelf'); if (!box || !T.on) return;
    box.innerHTML = !online() ? '<p class="es-off">Para comprar gadgets, conecte a sua conta: eles ficam guardados no servidor.</p>'
      : T.off ? '<p class="es-off">Os gadgets chegam com a atualização do servidor (migração 0062).</p>'
      : !mine() ? '<p class="es-off">Abrindo a vitrine...</p>' : Object.keys(G).map(card).join('');
  }
  function show(on){
    T.on = on; T.armed = null; if (!on) return;
    msg('Gadgets aumentam para sempre o que cabe na sua bolsa. Cada nível custa mais que o anterior.');
    draw(); load().then(() => { draw(); if (online() && !T.off && !mine()) msg('Sem conexão com o servidor. Tente de novo em instantes.'); });
  }
  async function buy(k){
    const d = mine() && mine()[k]; if (!d || T.busy) return;
    const cost = d.prices[d.level], lv = d.level; if (cost == null) return;
    if (T.armed !== k) {
      T.armed = k; Music.blip(520, .05); draw(); $(`[data-esbuy="${k}"]`)?.focus();
      msg(`${G[k].name}, nível ${lv + 1}, por ${fmtN(cost)} PokéMoedas? Passa de ${fmtN(d.cap)} para ${fmtN(d.cap + d.step)} ${G[k].unit}. Toque em "Confirmar compra" para fechar.`); return;
    }
    T.armed = null; T.busy = true; draw(); msg('Registrando a compra...');
    try {
      const r = one(await Rank.rpc('pokehub_storage_buy', { ...ids(), p_kind: k, p_level: lv }));
      T.busy = false; set(r.gadgets); Market.setCoins(r.coins); draw(); Music.fx('item');
      const c = $(`[data-es="${k}"]`); if (c) c.classList.add('bump');
      msg(`${G[k].name} no nível ${lv + 1}! Agora cabem ${fmtN(cap(k))} ${G[k].unit}.`);
    } catch (e) {
      T.busy = false; Music.fx('nope'); const m = String(e.message || '');
      msg(/insuficientes/.test(m) ? 'PokéMoedas insuficientes.' : /nivel/.test(m) ? 'Este gadget já mudou de nível em outro aparelho. A vitrine foi atualizada.' : 'Sem resposta do servidor. A vitrine foi atualizada: confira o nível antes de tentar de novo.');
      await Promise.all([load(), Market.load()]); draw();
    }
  }
  // abre a aba Gadgets de qualquer tela
  function goto(){ if (!$('#marketview').hidden) { Sell.tab('up'); $('.vd-tabs').scrollIntoView({ block: 'center', behavior: 'auto' }); } else location.hash = 'gadgets'; }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-esbuy]'); if (b && !b.disabled) { buy(b.dataset.esbuy); return; }
    if (e.target.closest('[data-esgo]')) { e.preventDefault(); goto(); }
  });
  Rank.onProfile(() => { load().then(draw); });
  if (Rank.me) load();
  return { cap, load, tray, show, draw, goto, get on(){ return T.on; } };
})();
