// ---------- PokéMoedas + Market (saldo e compras no servidor; sem servidor, no navegador)
// ---------- itens de batalha (mesmos valores da migração 0008)
function berryIcon(c, hi, lo){ return `<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="7" y="0" width="2" height="4" fill="#1a1a1a"/><rect x="9" y="1" width="5" height="3" fill="#1a1a1a"/><rect x="10" y="2" width="3" height="1" fill="#5cc44a"/>
  <rect x="5" y="3" width="6" height="1" fill="#1a1a1a"/><rect x="3" y="4" width="10" height="1" fill="#1a1a1a"/><rect x="2" y="5" width="12" height="8" fill="#1a1a1a"/><rect x="1" y="6" width="14" height="6" fill="#1a1a1a"/><rect x="3" y="13" width="10" height="1" fill="#1a1a1a"/><rect x="5" y="14" width="6" height="1" fill="#1a1a1a"/>
  <rect x="5" y="4" width="6" height="1" fill="${c}"/><rect x="3" y="5" width="10" height="8" fill="${c}"/><rect x="2" y="6" width="12" height="6" fill="${c}"/><rect x="5" y="13" width="6" height="1" fill="${lo}"/><rect x="3" y="11" width="10" height="2" fill="${lo}"/>
  <rect x="4" y="6" width="2" height="2" fill="${hi}"/><rect x="4" y="8" width="1" height="1" fill="${hi}"/></svg>`; }
function bottleIcon(c, hi){ return `<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="5" y="0" width="6" height="4" fill="#1a1a1a"/><rect x="6" y="1" width="4" height="2" fill="#c9d6e8"/><rect x="6" y="1" width="1" height="2" fill="#fff"/>
  <rect x="2" y="4" width="12" height="12" fill="#1a1a1a"/><rect x="3" y="5" width="10" height="10" fill="${c}"/><rect x="4" y="6" width="2" height="3" fill="${hi}"/>
  <rect x="3" y="9" width="10" height="3" fill="#f3f3f3"/><rect x="7" y="9" width="2" height="3" fill="${c}"/><rect x="6" y="10" width="4" height="1" fill="${c}"/></svg>`; }
const REVIVE_ICON = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><polygon points="8,0 15,8 8,16 1,8" fill="#1a1a1a"/><polygon points="8,2 13,8 8,14 3,8" fill="#ffd34d"/><polygon points="8,2 8,8 3,8" fill="#fff3b0"/><polygon points="8,8 13,8 8,14" fill="#e0a91f"/><rect x="7" y="7" width="2" height="2" fill="#fff"/></svg>`;
const ITEMS = {
  oran: { name: 'Oran Berry', pix: 'ORAN BERRY', heal: 30, price: 20, desc: 'Cura 30 PS de um Pokémon.', icon: SPR.img(SPR.item('oran-berry'), { fb: berryIcon('#3b6fe0', '#9fc2ff', '#2449a8'), cls: 'ispr' }), svg: berryIcon('#3b6fe0', '#9fc2ff', '#2449a8') },
  sitrus: { name: 'Sitrus Berry', pix: 'SITRUS BERRY', pct: .25, price: 40, desc: 'Cura 1/4 dos PS máximos de um Pokémon.', icon: SPR.img(SPR.item('sitrus-berry'), { fb: berryIcon('#f2c53d', '#fff3b0', '#c9971c'), cls: 'ispr' }), svg: berryIcon('#f2c53d', '#fff3b0', '#c9971c') },
  potion: { name: 'Potion', pix: 'POTION', heal: 50, price: 40, desc: 'Cura 50 PS de um Pokémon.', icon: SPR.img(SPR.item('potion'), { fb: bottleIcon('#9b55d6', '#d9b3ff'), cls: 'ispr' }), svg: bottleIcon('#9b55d6', '#d9b3ff') },
  superpotion: { name: 'Super Potion', pix: 'SUPER POTION', heal: 100, price: 80, desc: 'Cura 100 PS de um Pokémon.', icon: SPR.img(SPR.item('super-potion'), { fb: bottleIcon('#ef7d22', '#ffc27a'), cls: 'ispr' }), svg: bottleIcon('#ef7d22', '#ffc27a') },
  revive: { name: 'Revive', pix: 'REVIVE', revive: .5, price: 150, desc: 'Traz de volta um Pokémon que desmaiou, com metade dos PS.', icon: SPR.img(SPR.item('revive'), { fb: REVIVE_ICON, cls: 'ispr' }), svg: REVIVE_ICON }
};
const ITEM_KEYS = Object.keys(ITEMS);
// "1 Revive", "2 Revives", "3 Oran Berries"
const itemQty = (k, q) => `${q} ${q === 1 ? ITEMS[k].name : ITEMS[k].name.replace(/y$/, 'ie') + 's'}`;
const BAG_ICON = `<svg viewBox="0 0 32 32" shape-rendering="crispEdges" aria-hidden="true"><rect x="11" y="2" width="10" height="2" fill="#1a1a1a"/><rect x="9" y="4" width="3" height="5" fill="#1a1a1a"/><rect x="20" y="4" width="3" height="5" fill="#1a1a1a"/><rect x="4" y="8" width="24" height="22" fill="#1a1a1a"/><rect x="5" y="9" width="22" height="20" fill="#e0862f"/><rect x="5" y="9" width="22" height="8" fill="#c96a1c"/><rect x="7" y="10" width="4" height="2" fill="#f0a65a"/><rect x="5" y="17" width="22" height="1" fill="#1a1a1a"/><rect x="14" y="14" width="4" height="6" fill="#1a1a1a"/><rect x="15" y="15" width="2" height="4" fill="#ffd34d"/><rect x="8" y="21" width="16" height="7" fill="#1a1a1a"/><rect x="9" y="22" width="14" height="5" fill="#c96a1c"/><rect x="9" y="22" width="14" height="1" fill="#f0a65a"/><rect x="2" y="13" width="2" height="12" fill="#1a1a1a"/><rect x="28" y="13" width="2" height="12" fill="#1a1a1a"/></svg>`;

// ---------- Bag: itens de batalha guardados no servidor (sem servidor, no navegador)
const Bag = (() => {
  const LKEY = 'pokehub-bag', GIFT = { oran: 3, sitrus: 0, potion: 1, superpotion: 0, revive: 0 };
  const maxi = () => Stock.cap('items');   // v92: a Mochila de Batalha aumenta
  const Q = { have: { ...GIFT }, loaded: false, err: false, active: false, sel: null };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  function lload(){
    let d = null; try { d = JSON.parse(store.get(LKEY) || 'null'); } catch (e) {}
    if (!d || typeof d !== 'object') d = { ...GIFT };
    for (const k of ITEM_KEYS) d[k] = Math.max(0, Math.min(maxi(), Math.floor(+d[k] || 0)));
    return d;
  }
  const lsave = d => store.set(LKEY, JSON.stringify(d));
  function set(r){ for (const k of ITEM_KEYS) Q.have[k] = Math.max(0, +r[k] || 0); Q.loaded = true; paint(); }
  const count = k => Q.have[k] || 0;
  const total = () => ITEM_KEYS.reduce((a, k) => a + count(k), 0);

  async function load(){
    if (!Rank.me) return;
    Q.err = false;
    if (online()) { try { set(one(await Rank.rpc('pokehub_bag_state', ids()))); } catch (e) { console.warn('bag', e.message); Q.err = true; paint(); } }
    else { const d = lload(); lsave(d); set(d); }
  }
  // usar na batalha: tira 1 da bolsa (lança erro se não tiver)
  async function use(k){
    if (online()) { set(one(await Rank.rpc('pokehub_bag_use', { ...ids(), p_item: k }))); return; }
    const d = lload(); if (d[k] < 1) throw new Error('sem item'); d[k]--; lsave(d); set(d);
  }
  // compra no Market: online devolve o saldo novo de moedas; sem servidor o Market cobra
  async function buy(k, qty){
    if (online()) { const r = one(await Rank.rpc('pokehub_market_item', { ...ids(), p_item: k, p_qty: qty })); set(r); return r.coins; }
    const d = lload(); if (d[k] + qty > maxi()) throw new Error('bolsa cheia'); d[k] += qty; lsave(d); set(d); return null;
  }
  // achado na grama: no servidor já foi guardado; sem servidor guarda aqui (false se não cabe)
  function found(k, server){
    if (server) { Q.have[k] = Math.min(maxi(), count(k) + 1); paint(); return true; }
    const d = lload(); if (d[k] >= maxi()) return false; d[k]++; lsave(d); set(d); return true;
  }

  // ----- tela da Bag
  const msg = t => { $('#bgmsg').textContent = t; };
  function paint(){
    if (B.started && !$('#battleview').hidden && !B.busy) drawItems();
    if (Q.active) draw();
  }
  function draw(){
    $('#bgtotal').textContent = total(); $('#bgitemtxt').textContent = `ATÉ ${maxi()} DE CADA`;
    $('#bgitems').innerHTML = ITEM_KEYS.map(k => { const it = ITEMS[k], n = count(k);
      return `<button class="bg-row${n ? '' : ' none'}${Q.sel === k ? ' on' : ''}" data-k="${k}" role="listitem"><span class="iico" aria-hidden="true">${it.icon}</span>
        <span class="bg-nm"><b>${esc(it.pix)}</b><span>${esc(it.desc)}</span></span><span class="bg-n">x${n}<small>/${maxi()}</small></span></button>`; }).join('');
    const bag = Safari.bag(), tb = bag.balls + bag.great + bag.ultra;
    $('#bgballtxt').textContent = `${tb} / ${Stock.cap('balls')}`;
    $('#bgballs').innerHTML = [['poke', 'POKÉ BOLA', bag.balls, 'Chance de captura normal.'], ['great', 'GREAT BALL', bag.great, 'Chance de captura 1,5 vez maior.'], ['ultra', 'ULTRA BALL', bag.ultra, 'Dobra a chance de captura.'], ...(bag.mega == null ? [] : [['mega', 'MEGABOLA', bag.mega, '80% de chance com qualquer Pokémon. Não ocupa o Cinto de Bolas.']])]
      .map(([b, nm, n, d]) => `<div class="bg-row${n ? '' : ' none'}" role="listitem"><span class="iico" aria-hidden="true"><span class="ball${b === 'poke' ? '' : ' ' + b}">${SPR.ballImg(b)}</span></span>
        <span class="bg-nm"><b>${nm}</b><span>${d} Usada na Captura.</span></span><span class="bg-n">x${n}${b === 'mega' ? `<small>/${Safari.MEGA_MAX}</small>` : ''}</span></div>`).join('')
      + `<div class="bg-row${bag.candy ? '' : ' none'}" role="listitem"><span class="iico" aria-hidden="true">${Safari.CANDY_SVG}</span>
        <span class="bg-nm"><b>DOCE</b><span>Dê na tela de captura (até 3 por Pokémon): ele fica feliz e fica mais fácil de pegar.</span></span><span class="bg-n">x${bag.candy || 0}<small>/${Safari.CANDY_MAX}</small></span></div>`;
  }
  $('#bgitems').addEventListener('click', e => {
    const r = e.target.closest('[data-k]'); if (!r) return; const it = ITEMS[r.dataset.k], n = count(r.dataset.k);
    Q.sel = r.dataset.k; Music.blip(660, .04); draw();
    msg(`${it.name}: ${it.desc} ${n ? `Você tem ${n}. Use na Batalha de cartas tocando em BOLSA na sua vez.` : 'Você não tem nenhuma. Ache nas moitas da Captura ou compre no Market.'}`);
  });
  $('#bgmarket').addEventListener('click', () => { location.hash = 'market'; });
  $('#bgbattle').addEventListener('click', () => { location.hash = 'batalha'; });
  async function enter(){
    Q.active = true; Q.sel = null; draw(); msg(Q.err ? 'Sem conexão com o servidor. Tente de novo em instantes.' : 'Toque num item para ver o que ele faz.');
    await Promise.all([load(), Rank.me ? Safari.load() : null]); draw();
    try { Market.load(); } catch (e) {}
  }
  function leave(){ Q.active = false; }
  Rank.onProfile(() => { load(); });
  if (Rank.me) load();
  return { load, use, buy, found, count, total, enter, leave, repaint: paint, get MAXI(){ return maxi(); } };
})();

