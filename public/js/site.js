// ---------- v93 (2026-12-23): jogo aberto, em manutenção ou com erro (pedido do Gabriel). Prefixo sx-.
// O administrador liga e desliga as duas páginas em #admin (admin.js); o estado fica no servidor (migração 0063).
// v94: o perfil de administrador não joga: ele abre direto no painel e o jogo nem carrega.
// Quem não é administrador vê a página no lugar do jogo, e ela sai sozinha quando o jogo abre. O último estado fica
// guardado no aparelho: com o jogo fechado, main.js pergunta ao servidor antes de carregar; aberto, não espera nada.
const Site = (() => {
  const KEY = 'pokehub-site', AKEY = 'pokehub-admin', EVERY = 60000;
  const PAGES = {
    manutencao: { kick: 'MANUTENÇÃO', h: 'A Vila Aurora está em obras', p: 'Estamos arrumando o jogo. Seus Pokémon e suas moedas estão guardados.', img: 'obra' },
    erro: { kick: 'ERRO', h: 'Algo deu errado', p: 'O jogo teve um problema e já estamos consertando. Seus Pokémon e suas moedas estão guardados.', img: 'erro' }
  };
  const OPEN = { mode: 'aberto', msg: '', back_at: null, admin: false };
  let st = OPEN, known = false, el = null, booted = false, timer = 0, only = false; const subs = [];
  const closed = s => !!PAGES[s.mode];
  const cred = () => Rank.me && Rank.me.secret ? { p_profile: Rank.me.id, p_secret: Rank.me.secret } : {};
  const saved = () => { try { const s = JSON.parse(store.get(KEY) || 'null'); return s && closed(s) ? s : null; } catch (e) { return null; } };
  const save = s => store.set(KEY, JSON.stringify(closed(s) && !s.admin ? { mode: s.mode, msg: s.msg, back_at: s.back_at } : { mode: 'aberto' }));

  // ----- previsão de volta, no horário do aparelho
  function backTxt(iso){
    if (!iso) return 'Ainda sem horário para voltar.';
    const d = new Date(iso), h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    if (d <= Date.now()) return 'Está demorando um pouco mais que o previsto.';
    const dia = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), n = Math.round((dia(d) - dia(new Date())) / 864e5);
    return `Previsão de volta: <b>${n === 0 ? 'hoje' : n === 1 ? 'amanhã' : 'dia ' + d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, ${h}</b>`;
  }

  // ----- a página
  function hide(){ if (!el) return; el.remove(); el = null; document.body.classList.remove('sx-on'); [...document.body.children].forEach(x => { if (x.dataset.sxInert) { x.inert = false; delete x.dataset.sxInert; } }); }
  let shown = '';
  function show(s, preview){
    const sig = [s.mode, s.msg, s.back_at, !!preview].join('|'), old = el && el.querySelector('.sx-back');
    if (old && sig === shown) { old.innerHTML = backTxt(s.back_at); return; }   // nada mudou: só atualiza a previsão
    const P = PAGES[s.mode]; hide(); shown = sig;
    el = document.createElement('section'); el.className = `sx sx-${s.mode}`; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'sxh');
    el.innerHTML = `${preview ? '<div class="sx-prev"><span>Prévia: só você está vendo</span><button class="btn" type="button" data-sx="fechar">Fechar prévia</button></div>' : ''}
      <img class="sx-logo" src="assets/marca/logo.webp" alt="POKE HUB">
      <div class="sx-card"><img class="sx-art" src="assets/site/${P.img}.png" alt="">
        <span class="sx-kick">${P.kick}</span><h1 id="sxh" tabindex="-1">${P.h}</h1>
        <p class="sx-msg">${esc(s.msg || P.p)}</p><p class="sx-back">${backTxt(s.back_at)}</p>
        <button class="btn primary sx-try" type="button" data-sx="tentar">Tentar de novo</button>
        <p class="sx-note" role="status">Esta página sai sozinha quando o jogo voltar.</p></div>
      ${preview ? '' : '<button class="sx-adm" type="button" data-sx="entrar">Entrar como administrador</button>'}`;
    el.addEventListener('click', e => { const b = e.target.closest('[data-sx]'); if (b) act(b.dataset.sx, preview); });
    [...document.body.children].forEach(x => { if (!x.inert && !x.classList.contains('pmodal')) { x.inert = true; x.dataset.sxInert = '1'; } });
    document.body.appendChild(el); document.body.classList.add('sx-on'); el.querySelector('#sxh').focus({ preventScroll: true });
  }
  const note = t => { const n = el && el.querySelector('.sx-note'); if (n) n.textContent = t; };
  async function act(k, preview){
    if (k === 'fechar') { hide(); return; }
    if (k === 'tentar') { if (preview) { note('Na página de verdade, este botão confere se o jogo já voltou.'); return; }
      note('Conferindo...'); const ok = await check(); if (el) note(ok ? 'Ainda não. Esta página sai sozinha quando o jogo voltar.' : 'Sem resposta do servidor. Vamos tentar de novo em 1 minuto.'); return; }
    if (k === 'entrar') {
      // já é a conta certa? confere antes de pedir apelido e chave
      await check(); if (!el) return;
      Rank.ask(async () => { await check(); if (el) note('Esta conta não é de administrador.'); }, false, true);
    }
  }
  // as teclas não chegam no jogo que está por baixo
  addEventListener('keydown', e => { if (!el) return; if (e.key === 'Escape' && el.querySelector('.sx-prev')) { hide(); e.stopPropagation(); return; }
    if (!e.target.closest || !e.target.closest('.pmodal')) e.stopPropagation(); }, true);

  // ----- estado
  function apply(s){
    st = { ...OPEN, ...s }; known = true; save(st);
    // v94: a conta de administrador só tem o painel. Entrou agora ou deixou de ser: recarrega para trocar de tela.
    if (st.admin !== only) {
      store.set(AKEY, st.admin ? Rank.me.id : '');
      if ((store.get(AKEY) || '') === (st.admin ? Rank.me.id : '')) { location.reload(); return; }
    }
    const lock = closed(st) && !st.admin;
    if (lock && booted) {
      // estava jogando: recarrega para parar música, relógios e pedidos. Sem memória no aparelho, só cobre a tela.
      if (saved()) { location.reload(); return; }
      show(st);
    } else if (lock) show(st);
    else if (el && !el.querySelector('.sx-prev')) { location.reload(); return; }
    subs.forEach(f => f(st));
  }
  async function check(){
    if (!Rank.online) return false;
    try { apply(await Rank.rpc('pokehub_site_status', cred())); return true; }
    catch (e) { return false; }   // sem resposta (ou sem a migração 0063): continua como estava
  }
  function watch(){ clearInterval(timer); timer = setInterval(() => { if (!document.hidden) check(); }, EVERY); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  Rank.onProfile(() => { if (booted) check(); });   // entrou em outra conta: pode ser a do administrador

  // v95: sem conta neste navegador, a página de entrada vem antes do jogo
  async function start(go){
    if (!Rank.signedIn) {
      await Rank.enter(); await check();
      if (closed(st) && !st.admin) return;                               // o jogo fechou enquanto a pessoa entrava
      if (st.admin && store.get(AKEY) === Rank.me.id) return;            // administrador: apply() já recarrega no painel
    }
    return go();
  }
  // main.js entrega o boot() aqui
  async function gate(go){
    const old = saved(); watch();
    if (Rank.me && store.get(AKEY) === Rank.me.id) { only = true; Admin.only(); return; }   // nem carrega o jogo
    if (old) {
      st = { ...OPEN, ...old }; show(st);
      let r = null; try { r = Rank.online ? { ...OPEN, ...await Rank.rpc('pokehub_site_status', cred()) } : OPEN; } catch (e) { if (navigator.onLine === false) r = OPEN; }
      if (!r) return;                                  // servidor sem resposta: fica na página e tenta a cada minuto
      if (closed(r) && !r.admin) { apply(r); return; }
      hide(); booted = true; apply(r); return r.admin ? undefined : start(go);
    }
    booted = true; check(); return start(go);
  }
  return { gate, check, apply, preview: s => show(s, true), on: f => subs.push(f), PAGES, backTxt, closed: () => closed(st), get st(){ return st; }, get only(){ return only; }, get known(){ return known; } };
})();
