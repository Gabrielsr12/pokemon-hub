// ---------- v26 (2026-12-17): Login diário (30 dias), Promoções e os ícones flutuantes da esquerda no menu
// Tudo é contado e pago pelo banco (migração 0025); o site só mostra e resgata. O Passe de Batalha fica em js/passe.js.

// prêmio { kind, qty, form? } -> nome e ícone (usado no login, no passe e nas promoções)
const Reward = (() => {
  const fmtN = n => Number(n).toLocaleString('pt-BR');
  const BALL = { poke: 'Poké Ball', great: 'Great Ball', ultra: 'Ultra Ball' };
  const SPARK = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="7" y="0" width="2" height="16" fill="#ffd34d"/><rect x="0" y="7" width="16" height="2" fill="#ffd34d"/><rect x="5" y="5" width="6" height="6" fill="#fff3b0"/><rect x="7" y="7" width="2" height="2" fill="#fff"/><rect x="2" y="2" width="2" height="2" fill="#ffd34d"/><rect x="12" y="12" width="2" height="2" fill="#ffd34d"/><rect x="12" y="2" width="2" height="2" fill="#ffd34d"/><rect x="2" y="12" width="2" height="2" fill="#ffd34d"/></svg>`;
  const BCOL = { poke: '#ef4a3f', great: '#2a8de0', ultra: '#3a3a3a' };
  const ballSvg = k => `<svg class="rw-spr" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="4" y="1" width="8" height="14" fill="#1a1a1a"/><rect x="1" y="4" width="14" height="8" fill="#1a1a1a"/><rect x="2" y="2" width="12" height="12" fill="#1a1a1a"/><rect x="5" y="2" width="6" height="5" fill="${BCOL[k]}"/><rect x="3" y="4" width="10" height="3" fill="${BCOL[k]}"/><rect x="3" y="9" width="10" height="3" fill="#f3f3f3"/><rect x="5" y="9" width="6" height="5" fill="#f3f3f3"/><rect x="6" y="6" width="4" height="4" fill="#1a1a1a"/><rect x="7" y="7" width="2" height="2" fill="#fff"/>${k === 'ultra' ? '<rect x="4" y="3" width="2" height="3" fill="#ffd34d"/><rect x="10" y="3" width="2" height="3" fill="#ffd34d"/>' : ''}</svg>`;
  function name(r){
    const k = r.kind, q = r.qty;
    if (k === 'coins') return `${fmtN(q)} PokéMoedas`;
    if (k === 'diamonds') return `${q} ${q > 1 ? 'Diamantes' : 'Diamante'}`;
    if (BALL[k]) return `${q} ${BALL[k]}${q > 1 ? 's' : ''}`;
    if (k === 'candy') return `${q} ${q === 1 ? 'Doce' : 'Doces'}`;
    if (k === 'xp') return `+${fmtN(q)} XP do passe`;
    if (k === 'shiny') return 'Inicial brilhante surpresa';
    if (k === 'skin') { const L = typeof LUXO_BY !== 'undefined' && LUXO_BY.get(r.form); return L ? L.name : 'Pokémon com roupa'; }
    if (typeof ITEMS !== 'undefined' && ITEMS[k]) return itemQty(k, q);
    return `${q} ${k}`;
  }
  function icon(r){
    const k = r.kind;
    if (k === 'coins') return '<i class="coin rw-coin" aria-hidden="true"></i>';
    if (k === 'diamonds') return '<i class="gem rw-gem" aria-hidden="true"></i>';
    if (BALL[k]) return SPR.img(SPR.item(k + '-ball'), { cls: 'rw-spr', fb: ballSvg(k) });
    if (k === 'candy') return `<span class="rw-svg">${Safari.CANDY_SVG}</span>`;
    if (k === 'xp') return '<b class="rw-xp">XP</b>';
    if (k === 'shiny') return `<span class="rw-svg rw-shiny">${SPARK}</span>`;
    if (k === 'skin') { const L = typeof LUXO_BY !== 'undefined' && LUXO_BY.get(r.form); return L ? `<img class="rw-skin" src="${LUXO_PNG(L)}" alt="" loading="lazy" decoding="async">` : ''; }
    if (typeof ITEMS !== 'undefined' && ITEMS[k]) return `<span class="rw-svg">${ITEMS[k].icon}</span>`;
    return '';
  }
  // quantidade curta para o canto do ícone
  const short = r => r.kind === 'coins' ? (r.qty >= 1000 ? (r.qty / 1000).toLocaleString('pt-BR') + 'k' : r.qty) : r.kind === 'skin' || r.kind === 'shiny' ? '' : (r.kind === 'xp' ? '+' + r.qty : '×' + r.qty);
  // o que chegou de verdade (prêmio que não coube vira moedas)
  function gotText(list){
    return (list || []).map(g => {
      if (g.kind === 'shiny') return `${Safari.nameOf(g.species)} brilhante no PC`;
      if (g.kind === 'skin') return `${name(g)} no PC`;
      const parts = [];
      if (g.qty) parts.push(name(g));
      if (g.coins) parts.push(`${fmtN(g.coins)} PokéMoedas (sem espaço na Bolsa)`);
      return parts.join(' + ');
    }).filter(Boolean).join(', ');
  }
  // atualiza moedas, bolas, doces, Bolsa e PC depois de um prêmio
  function refresh(coins){
    if (coins != null) Market.setCoins(coins);
    try { Safari.load(); } catch (e) {}
    try { Bag.load(); } catch (e) {}
  }
  return { name, icon, short, gotText, refresh, fmtN };
})();

// janelinha (popup) por cima do menu
const Pop = (() => {
  let cur = null, back = null;
  function open(id, html, label){
    close(true);
    const m = document.createElement('div'); m.className = 'pmodal rwmodal'; m.id = id;
    m.innerHTML = `<div class="rwcard" role="dialog" aria-modal="true" aria-label="${esc(label)}"><button class="rwx" type="button" aria-label="Fechar">✕</button><div class="rwin">${html}</div></div>`;
    document.body.appendChild(m); cur = m; back = document.activeElement;
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('.rwx')) close(); });
    setTimeout(() => { const f = m.querySelector('.rwin button:not([disabled]), .rwx'); if (f) f.focus({ preventScroll: true }); }, 30);
    return m;
  }
  function close(quiet){
    if (!cur) return; const id = cur.id; cur.remove(); cur = null;
    if (/^#(diario|promocoes|online|config|ajuda|creditos|erro|avisos|novidades|historia)$/.test(location.hash)) history.replaceState(null, '', '#menu');
    if (!quiet && back && back.isConnected) back.focus({ preventScroll: true });
    if (!quiet && typeof onClose[id] === 'function') onClose[id]();
  }
  const onClose = {};
  addEventListener('keydown', e => { if (cur && e.key === 'Escape') { e.preventDefault(); close(); } });
  return { open, close, onClose, get el(){ return cur; } };
})();

const rwOnline = () => !!(Rank.online && Rank.me && Rank.me.secret);
const rwIds = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
const rwOne = x => Array.isArray(x) ? x[0] : x;
const rwErr = (e, mig = '0025') => /function|404|PGRST202|does not exist/i.test(String(e && e.message || '')) ? `O servidor ainda não tem esta parte (falta rodar a migração ${mig} no Supabase).` : 'Sem conexão com o servidor. Tente de novo.';
const rwLeft = ms => { ms = Math.max(0, ms); const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s).padStart(2, '0')}s`; };

// ---------- Login diário: 30 prêmios, um por dia. Perder um dia não zera.
const Daily = (() => {
  const D = { data: null, busy: false, clock: 0, skew: 0 };
  const SPECIAL = new Set([7, 14, 21, 28, 30]);
  async function load(){ D.data = rwOne(await Rank.rpc('pokehub_login_state', rwIds())); D.skew = Date.parse(D.data.server_now) - Date.now(); D.at = Date.now(); D.pid = Rank.me.id; return D.data; }
  // v46.1: o menu reaproveita a resposta por 5 min (antes chamava o servidor a cada volta ao menu); a virada do dia força uma consulta nova
  const fresh = () => D.data && D.pid === Rank.me.id && Date.now() - D.at < 5 * 6e4 && !(D.data.today_done && Date.now() + D.skew >= Date.parse(D.data.next_at));
  function byDay(){ const m = new Map(); for (const r of D.data.rewards) { if (!m.has(r.day)) m.set(r.day, []); m.get(r.day).push(r); } return m; }
  function html(msg){
    const d = D.data, days = byDay(), today = d.today_done ? d.claimed : d.next_day;
    const cells = [...days].map(([n, rs]) => {
      const got = n <= d.claimed, now = !d.today_done && n === d.next_day, big = SPECIAL.has(n);
      return `<div class="dl-day${got ? ' got' : ''}${now ? ' now' : ''}${big ? ' big' : ''}${n === 30 ? ' last' : ''}" title="Dia ${n}: ${esc(rs.map(Reward.name).join(' + '))}">
        <span class="dl-n">${n === 30 ? 'DIA 30' : 'DIA ' + n}</span>
        <span class="dl-ico">${rs.map(r => `<span class="dl-r">${Reward.icon(r)}<em>${Reward.short(r)}</em></span>`).join('')}</span>
        ${got ? '<i class="dl-ok" aria-label="resgatado">✓</i>' : ''}</div>`; }).join('');
    const todayR = !d.today_done && days.get(d.next_day);
    return `<h2 class="rw-h">LOGIN DIÁRIO</h2>
      <p class="rw-sub">Entre todo dia e pegue um prêmio. Cada dia vale mais que o anterior, e o dia 30 traz um inicial <b>brilhante</b>. Perder um dia não zera: o próximo prêmio fica guardado.</p>
      <div class="dl-top">${d.today_done
        ? `<div class="dl-done"><b>Prêmio de hoje resgatado!</b><small>Volte em <span data-dl-left>${rwLeft(Date.parse(d.next_at) - Date.now() - D.skew)}</span> para o dia ${d.claimed >= 30 ? 1 : d.claimed + 1}.</small></div>`
        : `<div class="dl-today"><span class="dl-big">${todayR.map(r => Reward.icon(r)).join('')}</span><span><small>HOJE · DIA ${d.next_day} DE 30</small><b>${esc(todayR.map(Reward.name).join(' + '))}</b></span>
          <button class="btn primary" data-dl="claim" ${D.busy ? 'disabled' : ''}>Resgatar</button></div>`}</div>
      <div class="rw-msg" aria-live="polite">${msg || ''}</div>
      <div class="dl-grid">${cells}</div>
      <p class="rw-foot">Dias resgatados neste calendário: <b>${d.claimed} / 30</b>${d.cycles ? ` · calendários completos: <b>${d.cycles}</b>` : ''} · Cada login também dá <b>+150 XP</b> no Passe de Batalha.</p>`;
  }
  function draw(msg){ const m = Pop.el; if (!m || m.id !== 'dlpop') return; m.querySelector('.rwin').innerHTML = html(msg); }
  async function open(){
    if (!Rank.me) { Rank.ask(open); return; }
    Pop.open('dlpop', '<div class="rnote">Carregando...</div>', 'Login diário');
    const m = Pop.el;
    m.addEventListener('click', e => { if (e.target.closest('[data-dl="claim"]')) claim(); });
    if (!rwOnline()) { m.querySelector('.rwin').innerHTML = '<h2 class="rw-h">LOGIN DIÁRIO</h2><div class="rnote">O login diário precisa do servidor online (Supabase). Entre com o seu perfil na versão publicada.</div>'; return; }
    try { await load(); draw(); badge(); } catch (e) { m.querySelector('.rwin').innerHTML = `<h2 class="rw-h">LOGIN DIÁRIO</h2><div class="rnote">${rwErr(e)}</div>`; return; }
    clearInterval(D.clock);
    D.clock = setInterval(() => { const el = Pop.el && Pop.el.querySelector('[data-dl-left]'); if (!Pop.el || Pop.el.id !== 'dlpop') { clearInterval(D.clock); return; }
      if (el) el.textContent = rwLeft(Date.parse(D.data.next_at) - Date.now() - D.skew); }, 1000);
  }
  async function claim(){
    if (D.busy) return; D.busy = true; draw();
    try {
      const r = rwOne(await Rank.rpc('pokehub_login_claim', rwIds()));
      D.data = r; Music.fx('catch'); Reward.refresh(r.coins);
      const dg = (r.got || []).filter(g => g.kind === 'diamonds').reduce((t, g) => t + g.qty, 0); if (dg && Gem.v != null) Gem.set(Gem.v + dg);
      D.busy = false; draw(`Dia ${r.day}: ${esc(Reward.gotText(r.got))}! +150 XP no passe.`); badge();
      try { Pass.check(true); } catch (e) {}
      const cell = Pop.el && Pop.el.querySelector('.dl-day.got:nth-child(' + r.day + ')'); if (cell) cell.classList.add('pop');
    } catch (e) { D.busy = false; Music.fx('nope'); draw(/ja resgatou/.test(e.message) ? 'Você já pegou o prêmio de hoje.' : rwErr(e)); }
  }
  function badge(){ const n = D.data && !D.data.today_done ? 1 : 0; document.querySelectorAll('.dltag').forEach(t => { t.hidden = !n; }); return n; }
  // no menu: confere se há prêmio e abre sozinho uma vez por dia
  async function check(){
    if (!rwOnline()) { badge(); return; }
    if (!fresh()) { try { await load(); } catch (e) { return; } }
    if (badge() && !$('#hubview').hidden && !Pop.el) {
      const k = 'pokehub-dl-auto', day = new Date(Date.now() + D.skew - 3 * 36e5).toISOString().slice(0, 10) + ':' + Rank.me.id;
      if (store.get(k) !== day) { store.set(k, day); open(); }
    }
  }
  return { open, check, badge };
})();

// ---------- Promoções: 3 ofertas do dia em PokéMoedas + atalho para o Passe Premium
const Promo = (() => {
  const P = { data: null, busy: false, skew: 0, clock: 0, armed: null };
  async function load(){ P.data = rwOne(await Rank.rpc('pokehub_promos', rwIds())); P.skew = Date.parse(P.data.server_now) - Date.now(); return P.data; }
  function seen(){ const day = new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10); store.set('pokehub-promo-seen', day); badge(); }
  function badge(){ const day = new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10), n = store.get('pokehub-promo-seen') !== day;
    document.querySelectorAll('.prtag').forEach(t => { t.hidden = !n; }); }
  function html(msg){
    const d = P.data, coins = d.coins ?? Market.coins ?? 0, ps = Pass.data;
    const passCard = ps && ps.premium ? '' : `<div class="pr-pass"><div class="pr-pass-art">${ps ? `<img src="${LUXO_PNG(LUXO_BY.get(ps.skin_prem))}" alt="">` : ''}</div>
      <div><small>PASSE DE BATALHA PREMIUM</small><b>Prêmios em dobro, 2 brilhantes e ${ps ? esc(LUXO_BY.get(ps.skin_prem).name) : 'um Pikachu de boné raro'}</b>
      <span>Libere na Loja de Luxo por <b>${Gem.n(ps ? ps.price : 10)}</b></span></div>
      <button class="btn primary" data-pr="pass">Ver passe</button></div>`;
    const cards = d.list.map(o => {
      const off = o.old ? Math.round((1 - o.price / o.old) * 100) : 0, poor = coins < o.price;
      return `<div class="pr-card${o.bought ? ' done' : ''}">${off ? `<span class="pr-off">-${off}%</span>` : '<span class="pr-off hot">SÓ HOJE</span>'}
        <div class="pr-ico">${o.items.map(r => `<span class="dl-r">${Reward.icon(r)}<em>${Reward.short(r)}</em></span>`).join('')}</div>
        <h3>${esc(o.name)}</h3><p>${esc(o.items.map(Reward.name).join(' + '))}</p>
        <div class="pr-price">${o.old ? `<s>${Reward.fmtN(o.old)}</s>` : ''}<span class="ms-coin"><i class="coin" aria-hidden="true"></i>${Reward.fmtN(o.price)}</span></div>
        ${o.bought ? '<span class="ms-ok">COMPRADO HOJE</span>' : `<button class="btn${P.armed === o.code ? ' armed' : ' primary'}" data-buy="${o.code}" ${poor || P.busy ? 'disabled' : ''}>${poor ? 'Faltam moedas' : P.armed === o.code ? 'Confirmar?' : 'Comprar'}</button>`}</div>`; }).join('');
    return `<h2 class="rw-h">PROMOÇÕES</h2>
      <p class="rw-sub">Ofertas novas todo dia à meia-noite. Cada uma pode ser comprada 1 vez por dia. Novas ofertas em <b data-pr-left>${rwLeft(Date.parse(d.ends) - Date.now() - P.skew)}</b>.</p>
      ${passCard}<div class="rw-msg" aria-live="polite">${msg || ''}</div><div class="pr-grid">${cards}</div>
      <p class="rw-foot">Seu saldo: <span class="ms-coin"><i class="coin" aria-hidden="true"></i><span class="coinval">${Reward.fmtN(coins)}</span></span></p>`;
  }
  function draw(msg){ const m = Pop.el; if (!m || m.id !== 'prpop') return; m.querySelector('.rwin').innerHTML = html(msg); }
  async function open(){
    if (!Rank.me) { Rank.ask(open); return; }
    Pop.open('prpop', '<div class="rnote">Carregando...</div>', 'Promoções'); seen();
    const m = Pop.el; P.armed = null;
    m.addEventListener('click', e => {
      if (e.target.closest('[data-pr="pass"]')) { Pop.close(true); location.hash = 'passe'; return; }
      const b = e.target.closest('[data-buy]'); if (b) buy(b.dataset.buy);
    });
    if (!rwOnline()) { m.querySelector('.rwin').innerHTML = '<h2 class="rw-h">PROMOÇÕES</h2><div class="rnote">As promoções precisam do servidor online (Supabase). Entre com o seu perfil na versão publicada.</div>'; return; }
    try { await Promise.all([load(), Pass.data ? null : Pass.check(true).catch(() => {})]); draw(); } catch (e) { m.querySelector('.rwin').innerHTML = `<h2 class="rw-h">PROMOÇÕES</h2><div class="rnote">${rwErr(e)}</div>`; return; }
    clearInterval(P.clock);
    P.clock = setInterval(() => { if (!Pop.el || Pop.el.id !== 'prpop') { clearInterval(P.clock); return; } const el = Pop.el.querySelector('[data-pr-left]'); if (el) el.textContent = rwLeft(Date.parse(P.data.ends) - Date.now() - P.skew); }, 1000);
  }
  async function buy(code){
    if (P.busy) return;
    if (P.armed !== code) { P.armed = code; draw('Toque de novo em Confirmar para comprar.'); return; }
    P.busy = true; P.armed = null; draw();
    try {
      const r = rwOne(await Rank.rpc('pokehub_promo_buy', { ...rwIds(), p_code: code }));
      P.data = r; Music.fx('catch'); Reward.refresh(r.coins); P.busy = false; draw(`Comprado: ${esc(Reward.gotText(r.got))}!`);
      if (r.got.some(g => g.kind === 'xp')) try { Pass.check(true); } catch (e) {}
    } catch (e) {
      P.busy = false; Music.fx('nope');
      const m = String(e.message || '');
      draw(/sem espaco/.test(m) ? `Não cabe na sua Bolsa (${Stock.cap('balls')} bolas, ${Stock.cap('items')} de cada item e ${Stock.cap('candy')} doces). Use alguns ou aumente o espaço em Gadgets, no Market.`
        : /moedas/.test(m) ? 'PokéMoedas insuficientes.' : /ja comprou/.test(m) ? 'Você já comprou esta oferta hoje.' : /encerrada/.test(m) ? 'Esta oferta acabou. Abra de novo para ver as de hoje.' : rwErr(e));
    }
  }
  return { open, badge };
})();

// ---------- ícones flutuantes da esquerda (só no menu)
const Side = {
  enter(){
    Promo.badge();
    if (!Rank.me) return;
    Daily.check();
    try { Pass.check(); } catch (e) {}
    try { Gem.ensure(); } catch (e) {}
  }
};
