// ---------- v27 (2026-12-17): cosméticos do treinador (moldura do avatar, cor do nome, faixa e cartão)
// Comprados na Loja de Luxo (Diamantes) ou ganhos no Passe Premium; o banco guarda o que cada um tem e o que está usando (migração 0026).
// Faixas e cartões: arte do pokesprite (github.com/msikma/pokesprite, MIT), copiada em assets/cosmeticos/.
const Cosm = (() => {
  const FRAMES = { ouro: 'Ouro', pokebola: 'Poké Bola', fogo: 'Fogo', gelo: 'Gelo', arcoiris: 'Arco-íris', passe: 'Passe Premium' };
  const COLORS = { ouro: 'Dourado', fogo: 'Fogo', gelo: 'Gelo', neon: 'Neon', arcoiris: 'Arco-íris', passe: 'Passe Premium' };
  const RIBBONS = { champion: 'Campeão', legend: 'Lenda', 'world-champion': 'Campeão Mundial', 'galar-champion': 'Campeão de Galar', 'master-rank': 'Mestre',
    'tower-master': 'Mestre da Torre', 'best-friends': 'Melhores Amigos', birthday: 'Aniversário', 'gorgeous-royal': 'Realeza', royal: 'Real', classic: 'Clássica',
    smile: 'Sorriso', souvenir: 'Lembrança', premier: 'Premier (Passe)' };
  const CARDS = { space: ['#1b1440', '#3b2a8a'], flame: ['#4a1408', '#b8441a'], wave: ['#0b2a4a', '#1f6fae'], bloom: ['#3a1236', '#a83c7c'],
    snow: ['#1c3346', '#6fa3c8'], heart: ['#4a0f22', '#c24168'], dream: ['#24123f', '#7a4fc4'], steel: ['#1f2630', '#5d6f84'] };
  const ok = (set, c) => c && Object.prototype.hasOwnProperty.call(set, c);
  const ribbonSrc = c => `assets/cosmeticos/faixas/${c}.png`;
  // endereço completo: dentro de var(--ccimg) um caminho relativo seria lido a partir de css/ (404 em css/assets/...)
  const cardSrc = c => new URL(`assets/cosmeticos/cartoes/${c}.png`, document.baseURI).href;
  // avatar com moldura
  const av = (html, frame) => ok(FRAMES, frame) ? `<span class="cfr cf-${frame}">${html}</span>` : html;
  // nome colorido + faixa
  const name = (nick, color, ribbon) => `<span class="cname${ok(COLORS, color) ? ' cn-' + color : ''}">${esc(nick)}</span>${rib(ribbon)}`;
  const rib = c => ok(RIBBONS, c) ? `<img class="crib" src="${ribbonSrc(c)}" alt="Faixa ${esc(RIBBONS[c])}" title="Faixa ${esc(RIBBONS[c])}" loading="lazy" decoding="async">` : '';
  // estilo inline do cartão de treinador (fundo com a arte em mosaico)
  const card = c => ok(CARDS, c) ? `--cc1:${CARDS[c][0]};--cc2:${CARDS[c][1]};--ccimg:url('${cardSrc(c)}')` : '';
  // cosméticos de vários treinadores (ranking): um pedido só para a lista toda
  const cache = new Map();
  async function many(ids){
    const want = [...new Set(ids)].filter(id => id && !cache.has(id));
    if (want.length && Rank.online) {
      try { const rows = await Rank.api(`pokehub_profiles?select=id,frame,name_color,ribbon,card&id=in.(${want.join(',')})`) || []; for (const r of rows) cache.set(r.id, r); }
      catch (e) { for (const id of want) cache.set(id, {}); }
    }
    return id => cache.get(id) || {};
  }
  function set(id, c){ cache.set(id, { id, ...c }); }
  return { FRAMES, COLORS, RIBBONS, CARDS, av, name, rib, card, many, set, ribbonSrc, cardSrc, has: (k, c) => ok({ frame: FRAMES, name_color: COLORS, ribbon: RIBBONS, card: CARDS }[k] || {}, c) };
})();

// ---------- v28: Diamantes, a moeda da Loja de Luxo. 800 PokéMoedas = 1 Diamante (migração 0027).
const Gem = (() => {
  const G = { v: null, rate: 800, armed: null, busy: false, asked: false };
  const ICON = '<i class="gem" aria-hidden="true"></i>';
  const fmt = n => Number(n || 0).toLocaleString('pt-BR');
  const n = x => `<span class="gemv">${ICON}${fmt(x)}</span>`;
  const PACKS = [1, 5, 10, 25];
  function set(v, rate){
    if (v == null) return; G.v = v; if (rate) G.rate = rate;
    document.querySelectorAll('.gemval').forEach(el => { el.textContent = fmt(v); });
  }
  // carrega o saldo uma vez (Market e menu), sem atrapalhar se o servidor estiver fora
  async function ensure(){
    if (G.v != null || G.asked || typeof rwOnline !== 'function' || !rwOnline()) return; G.asked = true;
    try { const d = rwOne(await Rank.rpc('pokehub_shop_state', rwIds())); set(d.diamonds, d.rate); } catch (e) { G.asked = false; }
  }
  // busca o saldo de novo (compra sem resposta do servidor)
  async function refresh(){ try { const d = rwOne(await Rank.rpc('pokehub_shop_state', rwIds())); set(d.diamonds, d.rate); } catch (e) { console.warn('diamantes', e.message); } }
  // quadro de troca (Loja de Luxo e Market)
  function exchange(coins, rate, busy){
    rate = rate || G.rate; coins = coins ?? (typeof Market !== 'undefined' ? Market.coins : 0) ?? 0;
    return `<div class="gx"><div class="gx-rate">${ICON}<b>1 Diamante</b><span>=</span><i class="coin" aria-hidden="true"></i><b>${fmt(rate)} PokéMoedas</b></div>
      <div class="gx-grid">${PACKS.map(q => { const cost = q * rate, poor = coins < cost, arm = G.armed === q;
        return `<div class="gx-card"><span class="gx-gems">${ICON.repeat(Math.min(q, 5))}</span><b class="num">${q} ${q > 1 ? 'Diamantes' : 'Diamante'}</b>
          <small><i class="coin" aria-hidden="true"></i>${fmt(cost)}</small>
          <button class="btn${arm ? ' armed' : ' primary'}" data-gem-buy="${q}" ${poor || busy || G.busy ? 'disabled' : ''}>${poor ? 'Faltam moedas' : arm ? 'Confirmar?' : 'Trocar'}</button></div>`; }).join('')}</div>
      <p class="gx-have">Você tem <span class="ms-coin"><i class="coin" aria-hidden="true"></i><span class="coinval">${fmt(coins)}</span></span> e <span class="gemv">${ICON}<span class="gemval">${fmt(G.v ?? 0)}</span></span>. A troca não volta: Diamantes não viram PokéMoedas.</p></div>`;
  }
  async function buy(q){
    if (G.busy) return;
    if (G.armed !== q) { G.armed = q; changed(''); return; }
    G.busy = true; G.armed = null;
    try {
      const d = rwOne(await Rank.rpc('pokehub_diamond_buy', { ...rwIds(), p_qty: q }));
      Market.setCoins(d.coins); set(d.diamonds); try { Music.fx('catch'); } catch (e) {}
      G.busy = false; changed(`+${q} ${q > 1 ? 'Diamantes' : 'Diamante'}! Agora você tem ${fmt(d.diamonds)}.`, d);
    } catch (e) {
      try { Music.fx('nope'); } catch (er) {}
      const m = /insuficientes/.test(e.message) ? 'PokéMoedas insuficientes para essa troca.' : e.code ? rwErr(e, '0027') : await Market.unsure(e, refresh);
      G.busy = false; changed(m);
    }
  }
  const changed = (msg, d) => document.dispatchEvent(new CustomEvent('pokehub-gems', { detail: { msg, d } }));
  document.addEventListener('click', e => { const b = e.target.closest('[data-gem-buy]'); if (b && !b.disabled) buy(+b.dataset.gemBuy); });
  return { ICON, n, set, ensure, refresh, exchange, buy, get v(){ return G.v; }, get rate(){ return G.rate; } };
})();
