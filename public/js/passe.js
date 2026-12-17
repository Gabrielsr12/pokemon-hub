// ---------- v26 (2026-12-17): Passe de Batalha (#passe). Uma temporada por mês, 30 níveis de 500 XP.
// Trilha grátis com prêmios bons e um Pikachu com roupa no nível 30; trilha Premium paga uma vez no Pix (Mercado Pago).
// Valores e prêmios vêm do banco (migração 0025); o Pix passa por api/pix.js (Vercel), que só libera depois de confirmado.
const Pass = (() => {
  const X = { data: null, busy: false, active: false, clock: 0, skew: 0, pix: null };
  const body = () => $('#psbody');
  const brl = v => 'R$ ' + Number(v).toFixed(2).replace('.', ',');
  const skin = f => ({ kind: 'skin', qty: 1, form: f });

  async function load(){ X.data = rwOne(await Rank.rpc('pokehub_pass_state', rwIds())); X.skew = Date.parse(X.data.server_now) - Date.now(); badge(); return X.data; }
  const got = (t, prem) => (prem ? X.data.prem_got : X.data.free_got).includes(t);
  function ready(){
    const d = X.data; if (!d) return 0; let n = 0;
    for (let t = 1; t <= d.tier; t++) { if (!got(t, false)) n++; if (d.premium && !got(t, true)) n++; }
    return n;
  }
  function badge(){ const n = ready(); document.querySelectorAll('.pstag').forEach(t => { t.hidden = !n; t.textContent = n > 9 ? '9+' : n; }); return n; }
  async function check(force){ if (!rwOnline()) return; if (!force && X.data && Date.now() - (X.last || 0) < 60000) return; X.last = Date.now(); try { await load(); if (X.active) draw(); } catch (e) {} }

  function cell(t, prem){
    const d = X.data, rs = d.rewards.filter(r => r.tier === t && r.premium === prem).map(r => r.kind === 'skin' ? skin(prem ? d.skin_prem : d.skin_free) : r);
    const open = t <= d.tier, lockP = prem && !d.premium, have = got(t, prem), can = open && !have && !lockP;
    const cls = ['ps-cell', prem ? 'prem' : 'free', have ? 'got' : can ? 'ready' : 'locked', t === 30 ? 'final' : '', lockP ? 'plock' : ''].filter(Boolean).join(' ');
    const label = `Nível ${t} ${prem ? 'Premium' : 'grátis'}: ${rs.map(Reward.name).join(' + ')}${have ? ' (resgatado)' : can ? ' (toque para resgatar)' : ''}`;
    return `<button type="button" class="${cls}" data-t="${t}" data-p="${prem ? 1 : 0}" ${can && !X.busy ? '' : 'aria-disabled="true"'} aria-label="${esc(label)}" title="${esc(label)}">
      <span class="ps-ico">${rs.map(r => `<span class="dl-r">${Reward.icon(r)}<em>${Reward.short(r)}</em></span>`).join('')}</span>
      ${have ? '<i class="dl-ok" aria-hidden="true">✓</i>' : lockP ? '<i class="ps-lock" aria-hidden="true"></i>' : ''}</button>`;
  }

  function draw(msg){
    const d = X.data; if (!d || !body()) return;
    const inTier = d.tier >= 30 ? d.tier_xp : d.xp % d.tier_xp, n = ready();
    const LF = LUXO_BY.get(d.skin_free), LP = LUXO_BY.get(d.skin_prem);
    const cols = Array.from({ length: 30 }, (_, i) => i + 1).map(t => `<div class="ps-col${t <= d.tier ? ' on' : ''}${t === d.tier + 1 ? ' next' : ''}">
      ${cell(t, true)}<span class="ps-num">${t}</span>${cell(t, false)}</div>`).join('');
    body().innerHTML = `
      <div class="ps-head">
        <div class="ps-title"><small>TEMPORADA ${d.num} · ${esc(seasonName(d.season))}</small><h2>PASSE DE BATALHA</h2><span>Termina em <b data-ps-left>${rwLeft(Date.parse(d.ends) - Date.now() - X.skew)}</b></span></div>
        <div class="ps-lv"><span class="ps-lvn"><small>NÍVEL</small><b>${d.tier}</b><small>/ 30</small></span>
          <span class="ps-xp"><span class="ms-bar"><i style="width:${Math.round(inTier / d.tier_xp * 100)}%"></i></span>
          <small>${d.tier >= 30 ? 'Passe completo!' : `${inTier} / ${d.tier_xp} XP para o nível ${d.tier + 1}`}</small></span></div>
      </div>
      <div class="ps-show">
        <div class="ps-prize free"><img src="${LUXO_PNG(LF)}" alt=""><div><small>GRÁTIS · NÍVEL 30</small><b>${esc(LF.name)}</b><span>Um Pikachu novo com a roupa, direto no seu PC.</span></div></div>
        <div class="ps-prize prem${d.premium ? ' own' : ''}"><img src="${LUXO_PNG(LP)}" alt=""><div><small>PREMIUM · NÍVEL 30</small><b>${esc(LP.name)}</b>
          <span>${d.premium ? 'Premium ativo nesta temporada. Obrigado!' : 'Prêmios melhores em todos os níveis, 2 iniciais brilhantes e este Pikachu.'}</span></div>
          ${d.premium ? '<span class="ps-own">PREMIUM ATIVO</span>' : `<button class="btn primary ps-buy" data-ps="buy">Liberar Premium · ${brl(d.price)} no Pix</button>`}</div>
      </div>
      <div class="rw-msg ps-msg" aria-live="polite">${msg || ''}</div>
      <div class="ps-bar"><span class="ps-lbl"><b class="p">PREMIUM</b><b class="f">GRÁTIS</b></span>
        <button class="btn${n ? ' primary' : ''}" data-ps="all" ${n && !X.busy ? '' : 'disabled'}>${n ? `Resgatar tudo (${n})` : 'Nada para resgatar'}</button></div>
      <div class="ps-track" tabindex="0" aria-label="Níveis do passe">${cols}</div>
      <section class="ps-how"><h3>COMO GANHAR XP</h3><ul>
        <li><b>+150</b> Login diário (ícone do calendário no menu)</li>
        <li><b>+100</b> cada missão diária · <b>+150</b> bônus do dia</li>
        <li><b>+250</b> cada missão semanal · <b>+400</b> bônus da semana</li>
        <li><b>+10</b> cada Pokémon capturado (até 200 por dia; hoje: ${d.catch_xp_today} / 200)</li>
        <li>Turbo do Passe nas Promoções (aparece todo sábado)</li></ul>
        <p class="rw-foot">O passe zera no fim do mês e começa uma temporada nova com outras roupas. O Premium vale só para a temporada em que foi comprado. Prêmio que não cabe na Bolsa vira PokéMoedas.</p></section>`;
  }
  const MES = ['', 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const seasonName = s => { const [y, m] = s.split('-'); return `${MES[+m]} de ${y}`.toUpperCase(); };

  async function enter(){
    X.active = true;
    if (!rwOnline()) { body().innerHTML = '<div class="rnote">O Passe de Batalha precisa do servidor online (Supabase). Entre com o seu perfil na versão publicada.</div>'; return; }
    if (!X.data) body().innerHTML = '<div class="rnote">Carregando...</div>';
    try { await load(); draw(); scrollToTier(); } catch (e) { body().innerHTML = `<div class="rnote">${rwErr(e)}</div>`; return; }
    clearInterval(X.clock);
    X.clock = setInterval(() => { const el = document.querySelector('[data-ps-left]'); if (el && X.data) el.textContent = rwLeft(Date.parse(X.data.ends) - Date.now() - X.skew); }, 1000);
    if (X.data.pending_order && !X.data.premium) X.pix = X.data.pending_order;
  }
  function leave(){ X.active = false; clearInterval(X.clock); }
  function scrollToTier(){
    const tr = document.querySelector('.ps-track'), c = tr && tr.children[Math.max(0, X.data.tier - 1)];
    if (c) tr.scrollLeft = Math.max(0, c.offsetLeft - tr.clientWidth / 2 + c.offsetWidth / 2);
  }
  async function claim(t, prem){
    if (X.busy) return; X.busy = true;
    const keep = document.querySelector('.ps-track'), sl = keep ? keep.scrollLeft : 0;
    try {
      const r = rwOne(await Rank.rpc('pokehub_pass_claim', { ...rwIds(), p_tier: t, p_premium: !!prem }));
      X.data = r; X.busy = false; Music.fx('catch'); Reward.refresh(r.coins); badge();
      const sp = r.got.filter(g => g.kind === 'skin' || g.kind === 'shiny'), coins = r.got.reduce((a, g) => a + (g.kind === 'coins' ? g.qty : 0) + (g.coins || 0), 0);
      draw(r.got.length <= 3 ? `Resgatado: ${esc(Reward.gotText(r.got))}!`
        : `${r.got.length} prêmios resgatados${coins ? `, ${Reward.fmtN(coins)} PokéMoedas no total` : ''}${sp.length ? ` e ${esc(Reward.gotText(sp))}` : ''}! Itens que não couberam na Bolsa viraram moedas.`);
      if (r.got.some(g => g.kind === 'skin' || g.kind === 'shiny')) celebrate(r.got.filter(g => g.kind === 'skin' || g.kind === 'shiny'));
    } catch (e) {
      X.busy = false; Music.fx('nope'); const m = String(e.message || '');
      draw(/bloqueado/.test(m) ? 'Esse nível ainda não foi alcançado.' : /sem premium/.test(m) ? 'Esse prêmio é da trilha Premium.' : /ja resgatado|nada para/.test(m) ? 'Nada novo para resgatar.' : rwErr(e));
    }
    const tr = document.querySelector('.ps-track'); if (tr) tr.scrollLeft = sl;
  }
  function celebrate(list){
    const it = list.map(g => g.kind === 'skin' ? `<img src="${LUXO_PNG(LUXO_BY.get(g.form))}" alt=""><b>${esc(Reward.name(g))}</b>`
      : `<img src="${S.shiny[g.species] || S.front[g.species] || ''}" alt=""><b>${esc(Safari.nameOf(g.species))} brilhante</b>`).map(h => `<div class="ps-cel">${h}</div>`).join('');
    Pop.open('pscel', `<h2 class="rw-h">NOVO NO SEU PC!</h2><div class="ps-cels">${it}</div><p class="rw-sub">Ele já está no seu PC, pronto para o time.</p>
      <div class="rw-row"><button class="btn primary" data-go-pc>Ver no PC</button><button class="btn" data-close>Continuar</button></div>`, 'Prêmio especial');
    Pop.el.addEventListener('click', e => { if (e.target.closest('[data-go-pc]')) { Pop.close(true); location.hash = 'pc'; } else if (e.target.closest('[data-close]')) Pop.close(); });
  }

  // ----- Pix: pedido no banco -> QR Code no Mercado Pago (api/pix.js) -> confirmação automática
  const P = { order: null, poll: 0, apiPoll: 0, clock: 0, exp: 0 };
  function pixHtml(st, o){
    const head = `<h2 class="rw-h">PASSE PREMIUM</h2><p class="rw-sub">Temporada ${X.data.num} · pagamento único de <b>${brl(X.data.price)}</b> no Pix. Libera na hora em que o pagamento for confirmado.</p>`;
    if (st === 'wait') return head + '<div class="rnote">Gerando o QR Code do Pix...</div>';
    if (st === 'off') return head + '<div class="rnote">O pagamento por Pix ainda não foi ligado neste servidor. Avise o dono do jogo.</div>';
    if (st === 'err') return head + `<div class="rnote">${o || 'Não deu para gerar o Pix agora. Tente de novo em alguns minutos.'}</div><div class="rw-row"><button class="btn primary" data-pix="retry">Tentar de novo</button></div>`;
    if (st === 'paid') return `<h2 class="rw-h">PREMIUM LIBERADO!</h2><div class="pix-ok"><img src="${LUXO_PNG(LUXO_BY.get(X.data.skin_prem))}" alt=""><p>Pagamento confirmado. A trilha Premium já está aberta: resgate os prêmios dos níveis que você já alcançou.</p></div>
      <div class="rw-row"><button class="btn primary" data-pix="done">Ver meus prêmios</button></div>`;
    return head + `<div class="pix-box">
        ${o.qr_base64 ? `<img class="pix-qr" src="data:image/png;base64,${o.qr_base64}" alt="QR Code do Pix" width="220" height="220">` : ''}
        <div class="pix-side"><ol><li>Abra o app do seu banco e escolha <b>Pix</b>.</li><li>Leia o QR Code ou use o <b>Pix copia e cola</b>.</li><li>Pague <b>${brl(o.amount || X.data.price)}</b>. Esta tela atualiza sozinha.</li></ol>
          <label class="pix-code"><span>Pix copia e cola</span><textarea readonly rows="3">${esc(o.qr_code || '')}</textarea></label>
          <div class="rw-row"><button class="btn primary" data-pix="copy">Copiar código</button>${o.ticket_url ? `<a class="btn" href="${esc(o.ticket_url)}" target="_blank" rel="noopener">Abrir no Mercado Pago</a>` : ''}</div></div></div>
      <p class="pix-status"><span class="pix-dot" aria-hidden="true"></span><span aria-live="polite">Aguardando o pagamento...</span> <small>O código vence em <b data-pix-left>${rwLeft(P.exp - Date.now())}</b>.</small></p>
      <p class="rw-foot">O pagamento é processado pelo Mercado Pago. O POKE HUB não vê nem guarda dados do seu banco.</p>`;
  }
  function pixDraw(st, o){ const m = Pop.el; if (m && m.id === 'pixpop') m.querySelector('.rwin').innerHTML = pixHtml(st, o); }
  function pixStop(){ clearInterval(P.poll); clearInterval(P.apiPoll); clearInterval(P.clock); P.poll = P.apiPoll = P.clock = 0; }
  async function buy(){
    if (!rwOnline()) return;
    Pop.open('pixpop', pixHtml('wait'), 'Pagamento Pix do Passe Premium');
    Pop.onClose.pixpop = pixStop;
    Pop.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-pix]'); if (!b) return;
      const a = b.dataset.pix;
      if (a === 'copy') { const ta = Pop.el.querySelector('.pix-code textarea'); try { await navigator.clipboard.writeText(ta.value); } catch (er) { ta.select(); document.execCommand('copy'); } b.textContent = 'Copiado!'; setTimeout(() => { if (b.isConnected) b.textContent = 'Copiar código'; }, 1800); }
      if (a === 'retry') buy();
      if (a === 'done') Pop.close();
    });
    try {
      const o = rwOne(await Rank.rpc('pokehub_pix_order_new', rwIds())); P.order = o.id;
      const r = await fetch('api/pix', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order: o.id }) });
      if (r.status === 503 || r.status === 404) { pixDraw('off'); return; }
      const j = await r.json().catch(() => ({}));
      if (j.status === 'paid') { paid(); return; }
      if (!r.ok || !j.qr_code) { pixDraw('err'); return; }
      P.exp = Date.parse(j.expires_at) || Date.now() + 30 * 60e3;
      pixDraw('qr', j); watch();
    } catch (e) {
      const m = String(e.message || '');
      if (/ja premium/.test(m)) { paid(); return; }
      pixDraw('err', /muitos/.test(m) ? 'Muitos pedidos de Pix hoje. Tente de novo amanhã.' : rwErr(e));
    }
  }
  function watch(){
    pixStop();
    P.poll = setInterval(async () => {
      if (!Pop.el || Pop.el.id !== 'pixpop') { pixStop(); return; }
      try { const s = rwOne(await Rank.rpc('pokehub_pix_order_get', { ...rwIds(), p_order: P.order })); if (s.status === 'paid') paid(); } catch (e) {}
    }, 4000);
    // se o aviso automático do Mercado Pago atrasar, o próprio site pergunta de tempos em tempos
    P.apiPoll = setInterval(async () => {
      try { const j = await (await fetch('api/pix?order=' + encodeURIComponent(P.order))).json(); if (j.status === 'paid') paid(); } catch (e) {}
    }, 15000);
    P.clock = setInterval(() => {
      const el = Pop.el && Pop.el.querySelector('[data-pix-left]'); if (!el) return;
      const left = P.exp - Date.now(); el.textContent = rwLeft(left);
      if (left <= 0) { pixStop(); pixDraw('err', 'O código Pix venceu. Gere outro.'); }
    }, 1000);
  }
  async function paid(){
    pixStop(); Music.fx('catch');
    try { await load(); } catch (e) {}
    if (Pop.el && Pop.el.id === 'pixpop') pixDraw('paid');
    if (X.active) draw('Premium liberado! Resgate os prêmios da trilha Premium.');
  }

  document.addEventListener('click', e => {
    if (!X.active || !e.target.closest('#passview')) return;
    const c = e.target.closest('.ps-cell');
    if (c) { if (c.classList.contains('ready')) claim(+c.dataset.t, c.dataset.p === '1'); else if (c.classList.contains('plock')) draw('Esse prêmio é da trilha Premium. Libere o Premium para pegar.'); return; }
    const a = e.target.closest('[data-ps]'); if (!a) return;
    if (a.dataset.ps === 'all') claim(0, X.data.premium);
    if (a.dataset.ps === 'buy') buy();
  });

  return { enter, leave, check, badge, buy, get data(){ return X.data; } };
})();
