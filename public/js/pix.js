// ---------- v27 (2026-12-17): pagamento no Pix de qualquer item da Loja (e do Passe Premium)
// Pedido no banco (pokehub_pix_buy, preço vem do catálogo) -> QR Code do Mercado Pago (api/pix.js) -> confirmação automática.
const Pix = (() => {
  const P = { order: null, poll: 0, apiPoll: 0, clock: 0, exp: 0, opt: null };
  const brl = v => 'R$ ' + Number(v).toFixed(2).replace('.', ',');
  function html(st, o){
    const x = P.opt;
    const head = `<h2 class="rw-h">PAGAR NO PIX</h2><div class="pix-item">${x.art ? `<img src="${esc(x.art)}" alt="">` : ''}<span><b>${esc(x.name)}</b><small>Pagamento único de <b>${brl(x.price)}</b>. Liberado na hora em que o pagamento for confirmado.</small></span></div>`;
    if (st === 'wait') return head + '<div class="rnote">Gerando o QR Code do Pix...</div>';
    if (st === 'off') return head + '<div class="rnote">O pagamento por Pix ainda não foi ligado neste servidor. Avise o dono do jogo.</div>';
    if (st === 'err') return head + `<div class="rnote">${o || 'Não deu para gerar o Pix agora. Tente de novo em alguns minutos.'}</div><div class="rw-row"><button class="btn primary" data-pix="retry">Tentar de novo</button></div>`;
    if (st === 'paid') return `<h2 class="rw-h">COMPRA CONFIRMADA!</h2><div class="pix-ok">${x.art ? `<img src="${esc(x.art)}" alt="">` : ''}<p>${esc(x.paidText || `${x.name} já é seu. Obrigado por apoiar o POKE HUB!`)}</p></div>
      <div class="rw-row"><button class="btn primary" data-pix="done">Continuar</button></div>`;
    return head + `<div class="pix-box">
        ${o.qr_base64 ? `<img class="pix-qr" src="data:image/png;base64,${o.qr_base64}" alt="QR Code do Pix" width="220" height="220">` : ''}
        <div class="pix-side"><ol><li>Abra o app do seu banco e escolha <b>Pix</b>.</li><li>Leia o QR Code ou use o <b>Pix copia e cola</b>.</li><li>Pague <b>${brl(o.amount || x.price)}</b>. Esta tela atualiza sozinha.</li></ol>
          <label class="pix-code"><span>Pix copia e cola</span><textarea readonly rows="3">${esc(o.qr_code || '')}</textarea></label>
          <div class="rw-row"><button class="btn primary" data-pix="copy">Copiar código</button>${o.ticket_url ? `<a class="btn" href="${esc(o.ticket_url)}" target="_blank" rel="noopener">Abrir no Mercado Pago</a>` : ''}</div></div></div>
      <p class="pix-status"><span class="pix-dot" aria-hidden="true"></span><span aria-live="polite">Aguardando o pagamento...</span> <small>O código vence em <b data-pix-left>${rwLeft(P.exp - Date.now())}</b>.</small></p>
      <p class="rw-foot">O pagamento é processado pelo Mercado Pago. O POKE HUB não vê nem guarda dados do seu banco.</p>`;
  }
  function draw(st, o){ const m = Pop.el; if (m && m.id === 'pixpop') m.querySelector('.rwin').innerHTML = html(st, o); }
  function stop(){ clearInterval(P.poll); clearInterval(P.apiPoll); clearInterval(P.clock); P.poll = P.apiPoll = P.clock = 0; }
  // opt: { code, name, price, art?, paidText?, onPaid? }
  async function buy(opt){
    if (!rwOnline()) { if (!Rank.me) Rank.ask(() => buy(opt)); return; }
    P.opt = opt;
    Pop.open('pixpop', html('wait'), 'Pagamento Pix');
    Pop.onClose.pixpop = stop;
    Pop.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-pix]'); if (!b) return;
      const a = b.dataset.pix;
      if (a === 'copy') { const ta = Pop.el.querySelector('.pix-code textarea'); try { await navigator.clipboard.writeText(ta.value); } catch (er) { ta.select(); document.execCommand('copy'); } b.textContent = 'Copiado!'; setTimeout(() => { if (b.isConnected) b.textContent = 'Copiar código'; }, 1800); }
      if (a === 'retry') buy(opt);
      if (a === 'done') Pop.close();
    });
    try {
      const o = rwOne(await Rank.rpc('pokehub_pix_buy', { ...rwIds(), p_item: opt.code })); P.order = o.id;
      const r = await fetch('api/pix', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order: o.id }) });
      if (r.status === 503 || r.status === 404) { draw('off'); return; }
      const j = await r.json().catch(() => ({}));
      if (j.status === 'paid') { paid(); return; }
      if (!r.ok || !j.qr_code) { draw('err'); return; }
      P.exp = Date.parse(j.expires_at) || Date.now() + 30 * 60e3;
      draw('qr', j); watch();
    } catch (e) {
      const m = String(e.message || '');
      draw('err', /ja premium/.test(m) ? 'Você já tem o Premium desta temporada.' : /ja tem/.test(m) ? 'Você já tem este item.' : /muitos/.test(m) ? 'Muitos pedidos de Pix hoje. Tente de novo amanhã.'
        : /item invalido/.test(m) ? 'Este item não está mais à venda.' : rwErr(e, '0026'));
    }
  }
  function watch(){
    stop();
    P.poll = setInterval(async () => {
      if (!Pop.el || Pop.el.id !== 'pixpop') { stop(); return; }
      try { const s = rwOne(await Rank.rpc('pokehub_pix_order_get', { ...rwIds(), p_order: P.order })); if (s.status === 'paid') paid(); } catch (e) {}
    }, 4000);
    // se o aviso automático do Mercado Pago atrasar, o próprio site pergunta de tempos em tempos
    P.apiPoll = setInterval(async () => {
      try { const j = await (await fetch('api/pix?order=' + encodeURIComponent(P.order))).json(); if (j.status === 'paid') paid(); } catch (e) {}
    }, 15000);
    P.clock = setInterval(() => {
      const el = Pop.el && Pop.el.querySelector('[data-pix-left]'); if (!el) return;
      const left = P.exp - Date.now(); el.textContent = rwLeft(left);
      if (left <= 0) { stop(); draw('err', 'O código Pix venceu. Gere outro.'); }
    }, 1000);
  }
  async function paid(){
    stop(); Music.fx('catch');
    if (Pop.el && Pop.el.id === 'pixpop') draw('paid');
    try { await (P.opt.onPaid && P.opt.onPaid()); } catch (e) {}
  }
  return { buy, brl };
})();
