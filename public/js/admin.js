// ---------- v93 (2026-12-23): painel do administrador (#admin). Prefixo adm-.
// v94: o perfil de administrador só tem este painel (sem menu, mapa, batalhas ou minijogos).
// Liga e desliga a página de manutenção e a página de erro (site.js). Quem é administrador fica no servidor
// (pokehub_admins, migração 0063), então esconder ou mostrar o botão aqui é só conforto: quem decide é o banco.
const Admin = (() => {
  const OPT = [['aberto', 'Jogo no ar', 'Todos jogam normalmente.'], ['manutencao', 'Manutenção', 'Para quando você vai mexer no jogo.'], ['erro', 'Página de erro', 'Para quando algo quebrou.']];
  const BACK = [['', 'Sem previsão'], ['30', 'Em 30 minutos'], ['60', 'Em 1 hora'], ['120', 'Em 2 horas'], ['240', 'Em 4 horas'], ['hora', 'Escolher dia e hora']];
  const T = { mode: '', msg: '', back: '', at: '', busy: false, ask: false, note: '', bad: false };
  const on = () => !$('#admview').hidden;
  const local = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  const nome = m => OPT.find(o => o[0] === m)[1];
  function pull(){ const s = Site.st; T.mode = s.mode; T.msg = s.msg || ''; T.back = s.back_at ? 'hora' : ''; T.at = s.back_at ? local(new Date(s.back_at)) : ''; T.ask = false; }
  function backAt(){ if (T.back === '') return null; if (T.back === 'hora') { const d = new Date(T.at); return isNaN(d) ? NaN : d; } return new Date(Date.now() + T.back * 6e4); }
  const changed = () => { const s = Site.st, b = T.back === 'hora' ? T.at : T.back; return T.mode !== s.mode || (T.mode !== 'aberto' && (T.msg.trim() !== (s.msg || '') || b !== (s.back_at ? local(new Date(s.back_at)) : ''))); };

  function draw(){
    const box = $('#admbody'), s = Site.st;
    if (!Site.known) { box.innerHTML = '<p class="adm-off" role="status">Conferindo a sua conta...</p>'; return; }
    if (!s.admin) { box.innerHTML = '<div class="adm-off"><h2>Página só do administrador</h2><p>Esta conta não tem acesso ao painel.</p><button class="btn primary" type="button" data-adm="menu">Voltar ao menu</button></div>'; return; }
    const shut = T.mode !== 'aberto', P = Site.PAGES[T.mode], same = T.mode === s.mode;
    const go = !shut ? 'Abrir o jogo para todos' : same ? 'Salvar mudanças' : T.mode === 'erro' ? 'Ligar página de erro' : 'Ligar manutenção';
    box.innerHTML = `<section class="adm-now adm-${s.mode}"><i aria-hidden="true"></i><div><b>${s.mode === 'aberto' ? 'O jogo está no ar' : s.mode === 'erro' ? 'A página de erro está ligada' : 'A manutenção está ligada'}</b>
        <span>${s.mode === 'aberto' ? 'Todos conseguem jogar.' : `Desde ${new Date(s.since).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}. Ninguém consegue jogar agora.`}</span></div></section>
      <section class="adm-sec"><h3 id="admh">O que os jogadores veem</h3>
        <div class="adm-opts" role="radiogroup" aria-labelledby="admh">${OPT.map(([k, t, d]) => `<button type="button" role="radio" aria-checked="${T.mode === k}" tabindex="${T.mode === k ? 0 : -1}" class="adm-opt" data-mode="${k}">
          <span class="adm-pic adm-p-${k}"><img src="${k === 'aberto' ? 'assets/marca/logo.webp' : `assets/site/${Site.PAGES[k].img}.png`}" alt=""></span><b>${t}</b><small>${d}</small></button>`).join('')}</div></section>
      ${shut ? `<section class="adm-sec adm-form"><label for="admmsg"><b>Recado para os jogadores</b><span id="admn">${T.msg.length}/240</span></label>
        <textarea id="admmsg" rows="3" maxlength="240" placeholder="${esc(P.p)}">${esc(T.msg)}</textarea><small>Em branco, vale o texto padrão da página.</small>
        <label for="admback"><b>Previsão de volta</b></label>
        <div class="adm-when"><select id="admback">${BACK.map(([v, t]) => `<option value="${v}"${v === T.back ? ' selected' : ''}>${t}</option>`).join('')}</select>
          ${T.back === 'hora' ? `<input type="datetime-local" id="admat" aria-label="Dia e hora da volta" value="${T.at}" min="${local(new Date())}">` : ''}</div>
        <small>É só um aviso: o jogo não abre sozinho nessa hora. Quem abre é você, aqui.</small></section>` : ''}
      <p class="adm-msg${T.bad ? ' bad' : ''}" role="status">${esc(T.note)}</p>
      ${T.ask ? `<div class="adm-ask"><p><b>${T.mode === 'erro' ? 'Ligar a página de erro agora?' : 'Ligar a manutenção agora?'}</b> Todos os jogadores saem do jogo em até 1 minuto. Um duelo parado no meio pode ser retomado até 3 horas depois de começar.</p>
          <div class="adm-act"><button class="btn" type="button" data-adm="nao">Cancelar</button><button class="btn primary" type="button" data-adm="sim">Sim, ligar</button></div></div>`
      : !shut && same ? '' : `<div class="adm-act">${shut ? '<button class="btn" type="button" data-adm="ver">Ver prévia</button>' : ''}<button class="btn primary" type="button" data-adm="ok"${T.busy || !changed() ? ' disabled' : ''}>${T.busy ? 'Salvando...' : go}</button></div>`}`;
  }
  function form(){ const g = $('#admview [data-adm="ok"]'); if (g) g.disabled = T.busy || !changed(); }
  const say = (t, bad) => { T.note = t; T.bad = !!bad; };
  function valid(){ const d = backAt(); if (T.mode !== 'aberto' && d !== null && !(d > Date.now())) { say('Escolha um dia e uma hora que ainda vão chegar.', true); return false; } return true; }
  async function send(){
    if (T.busy) return; const was = Site.st.mode, d = T.mode === 'aberto' ? null : backAt();
    T.busy = true; T.ask = false; say(''); draw();
    try {
      const r = await Rank.rpc('pokehub_admin_site', { p_profile: Rank.me.id, p_secret: Rank.me.secret, p_mode: T.mode, p_msg: T.msg, p_back_at: d ? d.toISOString() : null });
      T.busy = false; say(r.mode === 'aberto' ? 'Pronto! O jogo está aberto para todos.' : r.mode === was ? 'Pronto! O aviso foi atualizado.' : `Pronto! ${nome(r.mode)} no ar para os jogadores.`);
      Music.fx('item'); Site.apply(r); pull();
    } catch (e) {
      const m = String(e && e.message || ''); T.busy = false; Music.fx('nope');
      say(/nao e administrador/.test(m) ? 'Esta conta não é de administrador.' : /previsao/.test(m) ? 'A previsão precisa ser nos próximos 30 dias.' : rwErr(e, '0063'), true);
    }
    draw();
  }
  $('#admview').addEventListener('click', e => {
    const o = e.target.closest('[data-mode]'), b = e.target.closest('[data-adm]');
    if (o) { T.mode = o.dataset.mode; T.ask = false; say(''); Music.blip(990, .05); draw(); $(`#admview [data-mode="${T.mode}"]`).focus({ preventScroll: true }); return; }
    if (!b) return; const k = b.dataset.adm;
    if (k === 'menu') location.hash = 'menu';
    if (k === 'chave') { Rank.ask(() => { const n = $('.adm-top span'); if (n) n.textContent = `${Rank.me.nickname} · v${VERSAO.n}`; }, true); return; }
    if (k === 'sair') { leave(b); return; }
    if (k === 'denovo') { enter(); return; }
    if (k === 'ver') { if (valid()) { const d = backAt(); Site.preview({ mode: T.mode, msg: T.msg.trim(), back_at: d && d.toISOString() }); } else draw(); }
    if (k === 'nao') { T.ask = false; draw(); }
    if (k === 'sim') send();
    if (k === 'ok') { if (!valid()) { draw(); return; }
      if (T.mode !== 'aberto' && T.mode !== Site.st.mode) { T.ask = true; say(''); draw(); $('#admview [data-adm="nao"]').focus(); } else send(); }
  });
  $('#admview').addEventListener('keydown', e => {
    const o = e.target.closest('[data-mode]'), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 2 }[e.key]; if (!o || !d) return;
    e.preventDefault(); $(`#admview [data-mode="${OPT[(OPT.findIndex(x => x[0] === o.dataset.mode) + d) % 3][0]}"]`).click();
  });
  $('#admview').addEventListener('input', e => {
    if (e.target.id === 'admmsg') { T.msg = e.target.value; $('#admn').textContent = T.msg.length + '/240'; form(); }
    if (e.target.id === 'admat') { T.at = e.target.value; form(); }
  });
  $('#admview').addEventListener('change', e => { if (e.target.id !== 'admback') return; T.back = e.target.value; if (T.back === 'hora' && !T.at) T.at = local(new Date(Date.now() + 36e5)); draw(); $('#admback').focus(); });

  // só redesenha com novidade do servidor, para não apagar o recado que está sendo escrito
  let seen = ''; const sig = () => { const s = Site.st; return [s.mode, s.msg, s.back_at, s.admin].join('|'); };
  Site.on(() => { if (sig() === seen && Site.known) return; seen = sig(); if (on()) { if (!T.busy) pull(); draw(); } });
  async function enter(){ say(''); pull(); draw(); const ok = await Site.check(); if (!on()) return;
    if (!Site.known && !ok) { $('#admbody').innerHTML = '<p class="adm-off">Sem resposta do servidor. Tentamos de novo a cada minuto.</p>'; return; } draw(); }

  // ----- v94: a tela inteira da conta de administrador
  function only(){
    history.replaceState(null, '', '#admin'); document.title = 'POKE HUB · Administrador';
    document.body.classList.add('adm-only'); const l = document.getElementById('loader'); if (l) l.remove();
    $('#admbody').insertAdjacentHTML('beforebegin', `<header class="adm-top"><img src="assets/marca/logo.webp" alt="POKE HUB"><div><h1>Administrador</h1><span>${esc(Rank.me.nickname)} · v${VERSAO.n}</span></div>
      <div class="adm-acc"><button class="btn" type="button" data-adm="chave">Minha conta</button><button class="btn" type="button" data-adm="sair">Sair</button></div></header>`);
    $('#admview').hidden = false; enter();
  }
  async function leave(b){
    if (!Rank.me.hasKey && !b.dataset.sure) { b.dataset.sure = '1'; say('Esta conta não tem chave, e sem ela você não entra de novo. Crie uma em Minha conta, ou toque em Sair outra vez.', true); draw(); return; }
    try { await Rank.rpc('pokehub_logout', { p_profile: Rank.me.id, p_secret: Rank.me.secret }); } catch (e) {}
    try { localStorage.removeItem('pokehub-profile'); localStorage.removeItem('pokehub-admin'); } catch (e) {}
    history.replaceState(null, '', '#menu'); location.reload();
  }
  return { enter, only };
})();
