// ---------- perfil do treinador + ranking (Supabase)
const Rank = (() => {
  const CFG = window.POKEHUB_CONFIG || {};
  const online = !!(CFG.supabaseUrl && CFG.supabaseKey);
  const AVATARS = [25, 1, 4, 7, 133, 152, 155, 158, 252, 255, 258, 393];
  let me = null;
  try { me = JSON.parse(store.get('pokehub-profile') || 'null'); } catch (e) {}
  // recordes e Pokédex guardados por conta: cada perfil tem as suas chaves neste navegador
  let localBest = {}, seen = new Set();
  const pkey = n => n + ':' + (me && me.id || 'local');
  function loadLocal(){
    // versão antiga guardava tudo junto no navegador: passa uma vez para o perfil que está aqui agora
    if (me && store.get('pokehub-best') != null && store.get(pkey('pokehub-best')) == null) {
      store.set(pkey('pokehub-best'), store.get('pokehub-best')); store.set(pkey('pokehub-seen'), store.get('pokehub-seen') || '[]');
      try { localStorage.removeItem('pokehub-best'); localStorage.removeItem('pokehub-seen'); localStorage.removeItem('dex-best'); } catch (e) {}
    }
    try { localBest = JSON.parse(store.get(pkey('pokehub-best')) || '{}') || {}; } catch (e) { localBest = {}; }
    try { seen = new Set(JSON.parse(store.get(pkey('pokehub-seen')) || '[]')); } catch (e) { seen = new Set(); }
  }
  loadLocal();

  async function api(path, opts = {}){
    const headers = { apikey: CFG.supabaseKey, 'Content-Type': 'application/json' };
    if (/^eyJ/.test(CFG.supabaseKey)) headers.Authorization = 'Bearer ' + CFG.supabaseKey;
    const res = await fetch(CFG.supabaseUrl.replace(/\/$/, '') + '/rest/v1/' + path, { ...opts, headers: { ...headers, ...(opts.headers || {}) } });
    const txt = await res.text(); let body = null; try { body = txt ? JSON.parse(txt) : null; } catch (e) {}
    if (!res.ok) { const err = new Error((body && body.message) || res.statusText); err.code = body && body.code; if (err.message === 'site fechado') Site.check(); throw err; }
    return body;
  }
  const rpc = (fn, args) => api('rpc/' + fn, { method: 'POST', body: JSON.stringify(args) });

  // ----- modal de perfil (criar, editar, entrar com apelido + chave)
  const modal = document.createElement('div'); modal.className = 'pmodal'; modal.hidden = true;
  modal.innerHTML = `<div class="pbox" role="dialog" aria-modal="true" aria-labelledby="ptitle">
    <h2 id="ptitle">NOVO TREINADOR</h2>
    <p class="pintro" id="pintro">Crie seu perfil para entrar no ranking.</p>
    <label for="pnick" class="plabel">Apelido</label>
    <input id="pnick" maxlength="16" autocomplete="username" placeholder="Ex.: Gabriel" spellcheck="false" autocapitalize="off">
    <div id="pcodewrap" class="pkeywrap" hidden>
      <label for="pcode" class="plabel">Código de recuperação</label>
      <input id="pcode" maxlength="24" autocomplete="one-time-code" spellcheck="false" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX-XXXX">
    </div>
    <div id="pkeywrap" class="pkeywrap">
      <label for="pkey" class="plabel" id="pkeylbl">Chave de segurança</label>
      <div class="pkeyrow"><input id="pkey" type="password" maxlength="64" autocomplete="new-password" spellcheck="false" autocapitalize="off"><button type="button" class="btn" id="pshow" aria-pressed="false">Ver</button></div>
      <p class="phint" id="pkeyhint"></p>
    </div>
    <div id="precwrap" class="pkeywrap precwrap" hidden>
      <div class="plabel">Código de recuperação</div>
      <p class="phint" id="prechint"></p>
      <div class="preccode" id="preccode" hidden><b id="preccodev"></b>
        <div class="pact"><button type="button" class="btn" id="preccopy">Copiar</button><button type="button" class="btn" id="precsave">Baixar arquivo</button></div></div>
      <button type="button" class="btn" id="precnew">Gerar código</button>
      <button type="button" class="plink" id="pexport">Baixar uma cópia do meu perfil</button>
    </div>
    <div id="pavwrap"><div class="plabel">Foto de perfil</div><div class="pav" id="pav"></div></div>
    <div class="perr" id="perr" role="alert"></div>
    <div class="pact"><button class="btn" id="pcancel">Voltar</button><button class="btn primary" id="pok">Começar</button></div>
    <button type="button" class="plink" id="pswitch"></button>
    <button type="button" class="plink" id="precover">Esqueci a chave: usar o código de recuperação</button>
    <button type="button" class="plink pout" id="pout">Sair desta conta neste navegador</button>
  </div>`;
  document.body.appendChild(modal);
  let pick = AVATAR_PADRAO, after = null, editing = false, mode = 'new', outArmed = false, gate = false;
  const saveMe = () => store.set('pokehub-profile', JSON.stringify(me));
  function drawAv(){
    const btn = (a, label) => `<button class="${a === pick ? 'on' : ''}${isTrainerAv(a) ? ' tr' : ''}${isPhotoAv(a) ? ' pf' : ''}" type="button" data-av="${a}" aria-label="${esc(label)}" aria-pressed="${a === pick}">${avatarImg(a) || a}</button>`;
    $('#pav').innerHTML = `<span class="pavh">FOTOS</span>` + PHOTO_AVATARS.map((t, i) => btn(3001 + i, t)).join('')
      + `<span class="pavh">POKÉMON</span>` + AVATARS.map(a => btn(a, S.byId.get(a)?.[1] || '')).join('')
      + `<span class="pavh">TREINADORES</span>` + TRAINER_AVATARS.map((t, i) => btn(2001 + i, 'Treinador ' + t)).join('');
  }
  $('#pav').addEventListener('click', e => { const b = e.target.closest('[data-av]'); if (b) { pick = +b.dataset.av; drawAv(); beep(990, .04); } });
  $('#pshow').addEventListener('click', () => { const k = $('#pkey'), show = k.type === 'password'; k.type = show ? 'text' : 'password'; $('#pshow').textContent = show ? 'Ocultar' : 'Ver'; $('#pshow').setAttribute('aria-pressed', show); });
  // mode: 'new' (criar perfil), 'edit' (editar o perfil deste navegador), 'login' (entrar com apelido + chave)
  function modeTo(m){
    mode = m; editing = m === 'edit'; outArmed = false;
    const T = { new: 'NOVO TREINADOR', edit: 'EDITAR PERFIL', login: 'ENTRAR NA CONTA', recover: 'RECUPERAR A CONTA' };
    $('#ptitle').textContent = T[m];
    $('#pintro').textContent = !online ? 'Crie seu perfil. Nesta versão os recordes ficam só neste navegador; o ranking online funciona na versão publicada na Vercel.'
      : m === 'login' ? 'Digite o apelido e a chave de segurança da sua conta. Seus Pokémon, moedas e recordes vêm junto.'
      : m === 'recover' ? 'Digite o apelido, o código de recuperação que você guardou e crie uma chave nova. O código vale uma vez só.'
      : m === 'new' ? 'Crie seu perfil para entrar no ranking. Com a chave de segurança você entra nesta conta em qualquer navegador.'
      : 'Mude o apelido, a foto de perfil ou a chave de segurança.';
    $('#pkeywrap').hidden = !online;
    $('#pavwrap').hidden = m === 'login' || m === 'recover';
    $('#pcodewrap').hidden = !online || m !== 'recover'; $('#pcode').value = '';
    $('#precwrap').hidden = !online || m !== 'edit'; if (m === 'edit') recDraw();
    $('#precover').hidden = !online || m !== 'login';
    $('#pswitch').hidden = !online || m === 'edit';
    $('#pswitch').textContent = m === 'login' ? 'Ainda não tenho conta: criar perfil' : m === 'recover' ? 'Voltar: entrar com apelido e chave' : 'Já tenho conta: entrar com apelido e chave';
    $('#pout').hidden = !online || m !== 'edit';
    $('#pout').textContent = 'Sair desta conta neste navegador';
    $('#pok').textContent = m === 'login' ? 'Entrar' : m === 'recover' ? 'Recuperar e entrar' : m === 'edit' ? 'Salvar' : 'Começar';
    const k = $('#pkey'); k.value = ''; k.type = 'password'; $('#pshow').textContent = 'Ver';
    k.autocomplete = m === 'login' ? 'current-password' : 'new-password';
    $('#pkeylbl').textContent = m === 'recover' ? 'Nova chave de segurança' : m === 'edit' ? (me && me.hasKey ? 'Nova chave de segurança' : 'Crie sua chave de segurança') : 'Chave de segurança';
    k.placeholder = m === 'edit' && me && me.hasKey ? 'Deixe em branco para manter' : m === 'login' ? '' : '6 ou mais caracteres';
    $('#pkeyhint').textContent = m === 'login' ? 'Esqueceu a chave? Use o código de recuperação (logo abaixo) ou crie uma chave nova em Editar, no navegador onde você já joga.'
      : m === 'recover' ? 'Com a chave nova você entra em qualquer navegador. Os outros navegadores saem da conta.'
      : m === 'edit' && !(me && me.hasKey) ? 'Sua conta ainda não tem chave. Crie uma para poder entrar nela em outro celular ou computador.'
      : 'Guarde a chave: é com ela e o apelido que você entra em outro navegador.';
    $('#perr').textContent = '';
    if (gate) {
      if (m === 'new' && online) $('#pintro').textContent = 'Escolha um apelido, uma chave de segurança e uma foto. Seus Pokémon e suas moedas ficam guardados nesta conta.';
      if (m === 'new') $('#pok').textContent = 'Criar conta e jogar';
      $('#pswitch').hidden = m !== 'recover';
      modal.querySelectorAll('.en-tabs button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.en === 'new') === (m === 'new')));
    }
  }
  // v95: página de entrada (css/entrada.css, prefixo en-). Sem conta neste navegador, ela fica no lugar do jogo e só sai
  // depois de entrar ou criar a conta. É a mesma janela de perfil, em tela cheia, com a logo e sem o Voltar.
  const signedIn = () => !!me && (!online || !!me.secret);
  function enter(){
    return new Promise(done => {
      gate = true; modal.classList.add('en'); document.body.classList.add('en-on');
      modal.insertAdjacentHTML('afterbegin', '<img class="en-logo" src="assets/marca/logo.webp" width="800" height="533" alt="POKE HUB">');
      if (online) modal.querySelector('.pbox').insertAdjacentHTML('afterbegin', '<div class="en-tabs" role="group" aria-label="Entrar ou criar conta"><button type="button" data-en="login">Entrar</button><button type="button" data-en="new">Criar conta</button></div>');
      modal.querySelectorAll('.en-tabs button').forEach(b => b.addEventListener('click', () => { modeTo(b.dataset.en); beep(660); $('#pnick').focus(); }));
      [...document.body.children].forEach(x => { if (x !== modal && !x.inert) { x.inert = true; x.dataset.enInert = '1'; } });
      ask(done, false, online);
      // os dados do jogo chegam por trás; as fotos de Pokémon aparecem quando os sprites chegam
      gameData().then(() => { if (gate) drawAv(); });
    });
  }
  const gameData = async () => { try { const [i, f] = bootData(); for (const r of await i) S.byId.set(r[0], r); S.front = await f; } catch (e) {} };
  function leaveGate(){
    gate = false; modal.classList.remove('en'); document.body.classList.remove('en-on');
    modal.querySelectorAll('.en-logo, .en-tabs').forEach(x => x.remove());
    document.querySelectorAll('[data-en-inert]').forEach(x => { x.inert = false; delete x.dataset.enInert; });
  }
  function ask(next, edit = false, login = false){
    after = next;
    modeTo(edit ? 'edit' : login ? 'login' : 'new');
    $('#pnick').value = me && edit ? me.nickname : ''; pick = me ? me.avatar : AVATAR_PADRAO;
    drawAv(); modal.hidden = false; setTimeout(() => $('#pnick').focus(), 30);
    if (edit) recLoad();
  }
  function close(){ modal.hidden = true; after = null; }
  $('#pswitch').addEventListener('click', () => { modeTo(mode === 'login' ? 'new' : 'login'); beep(660); $('#pnick').focus(); });
  $('#precover').addEventListener('click', () => { modeTo('recover'); beep(660); ($('#pnick').value ? $('#pcode') : $('#pnick')).focus(); });

  // ----- v55: código de recuperação (gerado no Editar, usado no "Esqueci a chave") e cópia do perfil
  const REC = { st: null, code: '', armed: false };
  const dateBR = t => { try { return new Date(t).toLocaleDateString('pt-BR'); } catch (e) { return ''; } };
  function recDraw(){
    const st = REC.st;
    $('#prechint').textContent = REC.code ? 'Anote ou baixe este código AGORA: ele aparece só esta vez. Com ele e o seu apelido você recupera a conta se esquecer a chave.'
      : !st ? 'Guarde um código para recuperar a conta se você esquecer a chave.'
      : st.has ? `Você já tem um código (criado em ${dateBR(st.at)}). Gerar outro cancela o antigo.` : 'Você ainda não tem código. Gere um e guarde num lugar seguro (papel, foto ou anotação).';
    $('#preccode').hidden = !REC.code; $('#preccodev').textContent = REC.code;
    $('#precnew').textContent = REC.armed ? 'Toque de novo: o código antigo deixa de valer' : st && st.has ? 'Gerar um código novo' : 'Gerar código';
  }
  async function recLoad(){
    REC.code = ''; REC.armed = false; REC.st = null; recDraw();
    if (!online || !me || !me.secret) return;
    try { REC.st = await rpc('pokehub_recovery_status', { p_profile: me.id, p_secret: me.secret }); } catch (e) { REC.st = null; }
    if (mode === 'edit') recDraw();
  }
  const recTxt = () => `POKE HUB: código de recuperação\n\nApelido: ${me.nickname}\nCódigo: ${REC.code}\nCriado em: ${new Date().toLocaleString('pt-BR')}\n\nEsqueceu a chave? No jogo, toque em Entrar na conta > "Esqueci a chave: usar o código de recuperação",\ndigite o apelido, este código e uma chave nova. O código vale uma vez só.\n`;
  function download(name, text, type = 'text/plain'){
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const fileNick = () => String(me && me.nickname || 'perfil').replace(/[^\p{L}\p{N}_-]+/gu, '_');
  $('#precnew').addEventListener('click', async () => {
    if (!me || !me.secret) return;
    if (REC.st && REC.st.has && !REC.armed) { REC.armed = true; recDraw(); return; }
    $('#precnew').disabled = true; $('#perr').textContent = '';
    try { REC.code = await rpc('pokehub_recovery_new', { p_profile: me.id, p_secret: me.secret }); REC.st = { has: true, at: new Date().toISOString() }; REC.armed = false; beep(880, .08); }
    catch (e) { $('#perr').textContent = /function|404|PGRST202/i.test(String(e && e.message)) ? 'O servidor ainda não tem esta parte (falta a migração 0041).' : 'Não foi possível gerar o código agora. Tente de novo.'; }
    finally { $('#precnew').disabled = false; recDraw(); }
  });
  $('#preccopy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(REC.code); $('#preccopy').textContent = 'Copiado!'; } catch (e) { $('#preccopy').textContent = 'Selecione e copie'; }
    setTimeout(() => { $('#preccopy').textContent = 'Copiar'; }, 1800);
  });
  $('#precsave').addEventListener('click', () => download(`pokehub-recuperacao-${fileNick()}.txt`, recTxt()));
  $('#pexport').addEventListener('click', async () => {
    if (!me || !me.secret) return;
    $('#pexport').disabled = true; $('#perr').textContent = '';
    try {
      const d = await rpc('pokehub_profile_export', { p_profile: me.id, p_secret: me.secret });
      (d.pokemon || []).forEach(p => { const r = S.byId.get(p.especie); if (r) p.nome = r[1]; });
      download(`pokehub-perfil-${fileNick()}.json`, JSON.stringify(d, null, 2), 'application/json');
      $('#pexport').textContent = 'Cópia baixada!'; setTimeout(() => { $('#pexport').textContent = 'Baixar uma cópia do meu perfil'; }, 2200);
    } catch (e) { $('#perr').textContent = /function|404|PGRST202/i.test(String(e && e.message)) ? 'O servidor ainda não tem esta parte (falta a migração 0041).' : 'Não foi possível baixar agora. Tente de novo.'; }
    finally { $('#pexport').disabled = false; }
  });
  $('#pcancel').addEventListener('click', () => { if (gate) return; const wasEdit = editing; close(); if (!wasEdit && location.hash !== '#menu' && location.hash !== '') location.hash = 'menu'; });
  modal.addEventListener('keydown', e => { if (e.key === 'Escape') $('#pcancel').click(); if (e.key === 'Enter' && (e.target.id === 'pnick' || e.target.id === 'pkey' || e.target.id === 'pcode')) $('#pok').click(); e.stopPropagation(); });
  $('#pout').addEventListener('click', async () => {
    if (!me) return;
    if (!outArmed) {
      outArmed = true;
      $('#pout').textContent = me.hasKey ? 'Toque de novo para sair' : 'Sem chave você não volta a esta conta! Toque de novo para sair mesmo assim';
      return;
    }
    try { if (me.secret) await rpc('pokehub_logout', { p_profile: me.id, p_secret: me.secret }); } catch (e) {}
    try { localStorage.removeItem('pokehub-profile'); } catch (e) {}
    location.hash = 'menu'; location.reload();
  });
  function finish(){
    saveMe(); beep(880, .08); setTimeout(() => beep(1320, .1), 90);
    const next = after, wasNew = !editing, first = gate; close(); if (first) leaveGate(); drawChip();
    const go = () => { if (wasNew) { loadLocal(); pullScores(); pushSeen(); hooks.forEach(f => f()); } if (next) next(); };
    if (first) gameData().then(go); else go();   // na página de entrada o jogo ainda não carregou: espera os dados
  }
  const keyOk = k => k.length >= 6 && k.length <= 64;
  $('#pok').addEventListener('click', async () => {
    const nick = $('#pnick').value.trim(), key = $('#pkey').value;
    if (nick.length < 3) { $('#perr').textContent = 'O apelido precisa ter pelo menos 3 letras.'; return; }
    if (!/^[\p{L}\p{N}_ .-]+$/u.test(nick)) { $('#perr').textContent = 'Use só letras, números, espaço, ponto, hífen ou _.'; return; }
    if (online && mode === 'login' && !key) { $('#perr').textContent = 'Digite a sua chave de segurança.'; return; }
    if (online && mode === 'recover') {
      const code = $('#pcode').value.replace(/[^A-Za-z0-9]/g, '');
      if (code.length !== 16) { $('#perr').textContent = 'O código tem 16 letras e números (ex.: K7QM-2XPA-9RTB-HC4N).'; return; }
      if (!keyOk(key)) { $('#perr').textContent = 'A chave nova precisa ter de 6 a 64 caracteres.'; return; }
      $('#pok').disabled = true; $('#perr').textContent = '';
      try {
        const r = await rpc('pokehub_recover', { p_nickname: nick, p_code: code, p_new_key: key }); const row = Array.isArray(r) ? r[0] : r;
        if (!row || row.status !== 'ok') {
          $('#perr').textContent = !row ? 'Não foi possível recuperar agora.'
            : row.status === 'locked' ? `Muitas tentativas erradas. Espere ${Math.max(1, Math.ceil(row.wait_s / 60))} min e tente de novo.`
            : row.status === 'badkey' ? 'A chave nova precisa ter de 6 a 64 caracteres.'
            : 'Apelido ou código errados (ou o código já foi usado).';
          beep(220, .12); return;
        }
        me = { id: row.id, secret: row.secret, nickname: row.nickname, avatar: row.avatar, hasKey: true };
        editing = false; finish();
      } catch (err) { $('#perr').textContent = /function|404|PGRST202/i.test(String(err && err.message)) ? 'O servidor ainda não tem esta parte (falta a migração 0041).' : 'Sem conexão com o servidor. Tente de novo.'; }
      finally { $('#pok').disabled = false; }
      return;
    }
    if (online && mode === 'new' && !keyOk(key)) { $('#perr').textContent = 'A chave precisa ter de 6 a 64 caracteres.'; return; }
    if (online && mode === 'edit' && key && !keyOk(key)) { $('#perr').textContent = 'A chave precisa ter de 6 a 64 caracteres.'; return; }
    $('#pok').disabled = true; $('#perr').textContent = '';
    try {
      if (online && mode === 'login') {
        const r = await rpc('pokehub_login', { p_nickname: nick, p_key: key }); const row = Array.isArray(r) ? r[0] : r;
        if (!row || row.status !== 'ok') {
          $('#perr').textContent = !row ? 'Não foi possível entrar agora.'
            : row.status === 'locked' ? `Muitas tentativas erradas. Espere ${Math.max(1, Math.ceil(row.wait_s / 60))} min e tente de novo.`
            : row.status === 'nokey' ? 'Essa conta ainda não tem chave. Crie a chave em Editar, no navegador onde você já joga.'
            : 'Apelido ou chave errados.';
          beep(220, .12); return;
        }
        me = { id: row.id, secret: row.secret, nickname: row.nickname, avatar: row.avatar, hasKey: true };
        editing = false; finish(); return;
      }
      if (online) {
        if (mode === 'edit' && me && me.secret) await rpc('pokehub_update_profile', { p_profile: me.id, p_secret: me.secret, p_nickname: nick, p_avatar: pick });
        else { const r = await rpc('pokehub_create_profile', { p_nickname: nick, p_avatar: pick }); const row = Array.isArray(r) ? r[0] : r; me = { id: row.id, secret: row.secret, hasKey: false }; }
        me.nickname = nick; me.avatar = pick; saveMe();
        if (key) {
          try { await rpc('pokehub_set_key', { p_profile: me.id, p_secret: me.secret, p_key: key }); me.hasKey = true; }
          catch (err) {
            console.warn('chave', err && err.message);
            if (mode === 'edit') { $('#perr').textContent = 'O perfil foi salvo, mas a chave não. Tente de novo em instantes.'; drawChip(); return; }
          }
        }
      } else if (!me) me = { id: 'local' };
      if (!online) { me.nickname = nick; me.avatar = pick; }
      finish();
    } catch (err) {
      console.warn('perfil', err && err.message);
      $('#perr').textContent = /sem troca de nome/.test(err.message || '') ? 'Trocar o apelido gasta 1 troca de nome. Você não tem nenhuma agora: compre na Loja (aba NOME). O avatar pode mudar à vontade.' : err.code === '23505' ? 'Esse apelido já está em uso. Se a conta é sua, toque em ' + (gate ? '"Entrar", no alto.' : '"Já tenho conta" abaixo.') : mode === 'login' ? 'Sem conexão com o servidor. Tente de novo.' : err.code === '23514' && isPhotoAv(pick) ? 'O servidor ainda não aceita as fotos de perfil (falta rodar a migração 0034). Escolha outro avatar por enquanto.' : err.code === '23514' && isTrainerAv(pick) ? 'O servidor ainda não aceita avatares de treinador (falta rodar a migração 0012). Escolha um Pokémon por enquanto.' : 'Não foi possível salvar o perfil agora. Verifique a conexão e tente de novo.';
    } finally { $('#pok').disabled = false; }
  });
  // perfis antigos: descobre se já têm chave (para o botão "Criar chave" aparecer)
  async function checkKey(){
    if (!online || !me || !me.secret || me.hasKey) return;
    try { const has = await rpc('pokehub_key_status', { p_profile: me.id, p_secret: me.secret }); me.hasKey = !!has; saveMe(); drawChip(); } catch (e) {}
  }
  setTimeout(checkKey, 800);

  // ----- foto do treinador no canto do menu: abre o painel do perfil
  // v27: cosméticos do próprio treinador (moldura, cor do nome, faixa, cartão)
  let myCos = {}, cosAsked = false;
  function loadCos(){
    if (cosAsked || !online || !me || !me.id || me.id === 'local') return; cosAsked = true;
    api(`pokehub_profiles?select=frame,name_color,ribbon,card&id=eq.${me.id}`).then(r => { if (r && r[0]) setCos(r[0]); }).catch(() => {});
  }
  function setCos(c){ myCos = { ...c }; if (me) Cosm.set(me.id, myCos); drawChip(); }
  function drawChip(){
    const c = $('#pchip'); if (!c) return;
    loadCos();
    [...c.classList].filter(k => k.startsWith('cf-')).forEach(k => c.classList.remove(k));
    if (me && Cosm.has('frame', myCos.frame)) c.classList.add('cf-' + myCos.frame);
    const needKey = online && me && me.hasKey === false;
    c.innerHTML = me ? (avatarImg(me.avatar) || '<b>?</b>') + (needKey ? '<i class="hb-dot" title="Crie sua chave de segurança"></i>' : '') : '<b>?</b>';
    c.classList.toggle('nome', !me);
    c.setAttribute('aria-label', me ? `Perfil de ${me.nickname}` : 'Criar perfil ou entrar');
    if (!panel.hidden && panelView === 'me') drawProfile();
    try { Market.paint(); } catch (e) {}
  }

  // ----- painel (perfil do treinador e Hall da Fama)
  const panel = document.createElement('div'); panel.className = 'ppanel'; panel.hidden = true;
  panel.innerHTML = '<div class="ppbox" role="dialog" aria-modal="true" aria-label="Perfil do treinador"><button class="ppx" type="button" aria-label="Fechar">✕</button><div class="ppbody" id="ppbody"></div></div>';
  document.body.appendChild(panel);
  let panelView = 'me', panelBack = null;
  const closePanel = () => { panel.hidden = true; if (panelBack) { const f = panelBack; panelBack = null; try { f.focus(); } catch (e) {} } };
  panel.addEventListener('click', e => { if (e.target === panel || e.target.closest('.ppx')) closePanel(); });
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closePanel(); } });
  function openPanel(view){
    panelView = view; panelBack = document.activeElement; panel.hidden = false; beep(990, .05);
    if (view === 'hall') drawHall(); else drawProfile();
    setTimeout(() => panel.querySelector('.ppx').focus(), 20);
  }
  async function drawHall(){
    const b = $('#ppbody'); b.innerHTML = '<div class="rnote">Carregando o Hall da Fama...</div>';
    const h = await League.hallHtml(); if (panelView !== 'hall' || panel.hidden) return;
    b.innerHTML = (Rank.me ? '<button class="btn pp-back" type="button" id="ppback">‹ Perfil</button>' : '') + h;
    const bk = $('#ppback'); if (bk) bk.addEventListener('click', () => openPanel('me'));
  }
  const sec = (t, html) => `<section class="pp-sec"><h3>${t}</h3>${html}</section>`;
  const stat = (v, l, cls = '') => `<div class="pp-stat${cls}"><b class="num">${v}</b><small>${l}</small></div>`;
  async function drawProfile(){
    const b = $('#ppbody');
    if (!me) {
      b.innerHTML = `<div class="pp-hero"><span class="pp-av nome"><b>?</b></span><div><h2>SEM PERFIL</h2><p>Crie um treinador para guardar Pokémon, moedas e entrar no ranking.</p></div></div>
        <div class="pp-act"><button class="btn primary" id="pnew">Criar perfil</button>${online ? '<button class="btn" id="plogin">Entrar com apelido e chave</button>' : ''}</div>`;
      $('#pnew').addEventListener('click', () => { closePanel(); ask(null); });
      const lg = $('#plogin'); if (lg) lg.addEventListener('click', () => { closePanel(); ask(null, false, true); });
      return;
    }
    const needKey = online && me.hasKey === false;
    const safe = f => { try { return f(); } catch (e) { return 0; } };
    const badges = GYMS.map((g, i) => { const on = safe(() => Gym.has(i + 1)); return `<span class="pp-badge${on ? ' on' : ''}" title="Insígnia ${esc(g.badge)} (${esc(g.leader)})">${badgeArt(i + 1, on)}<small>${esc(g.badge)}</small></span>`; }).join('');
    const titles = safe(() => League.titles);
    const pc = safe(() => Safari.catches.length), species = safe(() => Safari.count);
    b.innerHTML = `<div class="pp-hero${myCos.card ? ' has-card' : ''}${isPhotoAv(me.avatar) ? ' has-body' : ''}" style="${Cosm.card(myCos.card)}"><span class="pp-av">${Cosm.av(avatarImg(me.avatar) || '', myCos.frame)}</span><div><small>TREINADOR</small><h2>${Cosm.name(me.nickname, myCos.name_color, myCos.ribbon)}</h2>${me.title ? `<span class="pp-title">${esc(me.title)}</span>` : ''}
        <button class="btn${needKey ? ' primary' : ''}" id="pedit">${needKey ? 'Criar chave de segurança' : 'Editar perfil'}</button></div>${isPhotoAv(me.avatar) ? avatarBody(me.avatar, 'pp-body', '') : ''}</div>
      <div class="pp-stats pp-top">${stat('<i class="coin" aria-hidden="true"></i><span class="coinval">...</span>', 'PokéMoedas')}<span id="pppvp">${stat('...', 'Pontos de batalha')}${stat('-', 'Posição')}${stat('-', 'Vitórias / derrotas')}</span></div>
      ${online && me.secret && typeof Team !== 'undefined' ? sec('MEU TIME DE BATALHA <span>o jogo principal</span>', `<div id="ppteam">${Team.profileHtml()}</div>`) : ''}
      ${sec('FOTO DE PERFIL', `<div class="pp-fotos" id="ppfotos" role="radiogroup" aria-label="Foto de perfil">${PHOTO_AVATARS.map((t, i) => { const a = 3001 + i, on = a === me.avatar; return `<button type="button" class="pp-foto${on ? ' on' : ''}" data-av="${a}" role="radio" aria-checked="${on}" title="${esc(t)}">${avatarImg(a)}</button>`; }).join('')}</div><p class="pp-fhint" id="ppfmsg">Toque numa foto para trocar. Pokémon e treinadores ficam em Editar perfil.</p>`)}
      ${sec(`INSÍGNIAS <span>${safe(() => Gym.count)}/8</span>`, `<div class="pp-badges">${badges}</div>`)}
      ${sec('LIGA POKÉMON', `<div class="pp-row"><span class="pp-cup">${CUP_ICO}</span><span>${titles ? `Campeão ${titles} ${titles > 1 ? 'vezes' : 'vez'}` : 'Ainda sem título. Vença os 8 ginásios para entrar na Liga.'}</span><button class="btn" id="pphall">Hall da Fama</button></div>`)}
      ${online && me.secret ? sec('MISSÕES E CONQUISTAS', `<div class="pp-row"><span class="pp-cup">★</span><span>Missões do dia e da semana, metas da Pokédex e títulos para usar no perfil.</span><button class="btn" id="ppmiss">Abrir</button></div>`) : ''}
      ${sec('COLEÇÃO', `<div class="pp-stats">${stat(pc, 'Pokémon no PC')}${stat(species, 'espécies')}${stat(Math.max(seen.size, server && server.dex || 0), 'vistos na Pokédex')}</div>`)}
      ${sec('RECORDES', `<div class="pp-stats">${stat(best('battle'), 'Batalha contra a CPU')}${stat(best('quiz'), 'Quem é? (sequência)')}${stat(best('fuga'), 'Safari fujão')}<span id="pptower">${stat('-', 'Torre (andares)')}</span></div>`)}`;
    $('#pedit').addEventListener('click', () => { closePanel(); ask(null, true); });
    $('#pphall').addEventListener('click', () => openPanel('hall'));
    $('#ppfotos').addEventListener('click', async e => {
      const t = e.target.closest('[data-av]'); if (!t || !me) return;
      const av = +t.dataset.av, old = me.avatar; if (av === old) return;
      beep(990, .04);
      try { await setAvatar(av); }
      catch (err) { me.avatar = old; const m = $('#ppfmsg'); if (m) m.textContent = err.code === '23514' ? 'O servidor ainda não aceita as fotos de perfil (falta a migração 0034).' : 'Não foi possível trocar a foto agora. Verifique a conexão.'; return; }
      if (!panel.hidden && panelView === 'me') drawProfile();
    });
    const pm = $('#ppmiss'); if (pm) pm.addEventListener('click', () => { closePanel(); location.hash = 'missoes'; });
    const pt = $('#ppteam');
    if (pt) { pt.addEventListener('click', e => { if (!e.target.closest('[data-pp-team]')) return; closePanel(); location.hash = 'time'; });
      Duel.loadTeam().then(() => { const x = $('#ppteam'); if (x && !panel.hidden) x.innerHTML = Team.profileHtml(); }).catch(() => {}); }
    if (online && me.id) api(`pokehub_tower?select=best&profile_id=eq.${me.id}`).then(rows => { const t = $('#pptower'); if (t && rows && rows[0]) t.innerHTML = stat(rows[0].best, 'Torre (andares)'); }).catch(() => {});
    try { Market.paint(); } catch (e) {}
    const r = await myPvp(); const box = $('#pppvp'); if (!box || panel.hidden) return;
    box.innerHTML = stat(r ? r.rating : '-', 'Pontos de batalha') + stat(r && r.position ? r.position + 'º' : '-', 'Posição') + stat(r ? `${r.wins} / ${r.losses}` : '0 / 0', 'Vitórias / derrotas');
  }
  // título escolhido nas conquistas (migração 0023); fica guardado junto do perfil
  function setTitle(t){
    if (!me || (me.title || null) === (t || null)) return;
    me.title = t || null; store.set('pokehub-profile', JSON.stringify(me));
    if (!panel.hidden && panelView === 'me') drawProfile();
  }
  // pontos de batalha do treinador (duelos contra jogadores)
  async function myPvp(){
    if (!online || !me || !me.id) return null;
    try {
      const one = x => Array.isArray(x) ? x[0] : x;
      const r = one(await api(`pokehub_pvp_board?select=rating,wins,losses,position&profile_id=eq.${me.id}`));
      if (r) return r;
      const t = one(await api(`pokehub_teams?select=rating&profile_id=eq.${me.id}`));
      return { rating: t && t.rating != null ? t.rating : 1000, wins: 0, losses: 0, position: null };
    } catch (e) { return null; }
  }
  $('#pchip').addEventListener('click', () => openPanel('me'));

  // ----- pontuação
  async function submit(game, score, finished = true){
    score = Math.max(0, Math.round(score));
    if (score > (localBest[game] || 0)) { localBest[game] = score; store.set(pkey('pokehub-best'), JSON.stringify(localBest)); }
    if (!online || !me || !me.secret || game === 'dex' || game === 'safari' || game === 'fuga') return;   // Pokédex, Captura e Safari fujão são contados no banco
    try { await rpc('pokehub_submit_score', { p_profile: me.id, p_secret: me.secret, p_game: game, p_score: score, p_finished: finished }); } catch (e) { console.warn('ranking', e.message); }
  }
  // recordes da conta que estão no servidor (valem em qualquer navegador)
  let server = null;
  async function pullScores(){
    server = null;
    if (!online || !me || !me.id) return null;
    try {
      const rows = await api(`pokehub_scores?select=game,best&profile_id=eq.${me.id}`);
      server = {}; for (const r of rows || []) server[r.game] = r.best;
      for (const g of ['quiz', 'battle', 'fuga']) if ((server[g] || 0) > (localBest[g] || 0)) localBest[g] = server[g];
      store.set(pkey('pokehub-best'), JSON.stringify(localBest));
      try { drawScore(); } catch (e) {}
    } catch (e) { console.warn('ranking', e.message); }
    return server;
  }
  const best = g => localBest[g] || 0;
  const hooks = [];
  async function setAvatar(av){
    if (!me) return;
    if (online && me.secret) await rpc('pokehub_update_profile', { p_profile: me.id, p_secret: me.secret, p_nickname: me.nickname, p_avatar: av });
    me.avatar = av; store.set('pokehub-profile', JSON.stringify(me)); drawChip();
  }
  let seenTimer = 0;
  async function pushSeen(){
    if (!online || !me || !me.secret || !seen.size) return;
    try { const n = await rpc('pokehub_dex_seen', { p_profile: me.id, p_secret: me.secret, p_species: [...seen] }); if (server) server.dex = n; }
    catch (e) { console.warn('pokedex', e.message); }
  }
  function sawPokemon(sid){
    if (!me || seen.has(sid)) return; seen.add(sid); store.set(pkey('pokehub-seen'), JSON.stringify([...seen]));
    submit('dex', seen.size, false);
    clearTimeout(seenTimer); seenTimer = setTimeout(pushSeen, 1500);
  }
  if (me) setTimeout(() => { pullScores(); pushSeen(); }, 900);

  // ----- tela de ranking: só a Batalha de cartas contra jogadores (pontos de batalha, migração 0017)
  async function drawRanking(){
    const box = $('#rankbody'); if (!box) return;
    if (!online) { box.innerHTML = '<div class="rnote">O ranking online aparece quando o site está publicado com o Supabase configurado (veja o README do projeto).</div>'; return; }
    box.innerHTML = '<div class="rnote">Carregando ranking...</div>';
    try {
      const q = c => api(`pokehub_pvp_board?select=profile_id,nickname,avatar,rating,wins,losses,species,shiny,position${c}&order=rating.desc,wins.desc&limit=100`);
      const [rows, mine] = await Promise.all([q(',title').catch(() => q('')), myPvp()]);
      const cos = await Cosm.many(rows.map(r => r.profile_id));
      const team = r => (r.species || []).map((id, i) => S.front[id] ? `<img src="${(r.shiny || [])[i] && S.shiny[id] ? S.shiny[id] : S.front[id]}" alt="${esc((S.byId.get(id) || [0, ''])[1])}" loading="lazy">` : '').join('');
      const you = !me ? '' : `<div class="rk-you${myCos.card ? ' has-card' : ''}" style="${Cosm.card(myCos.card)}">${Cosm.av(avatarImg(me.avatar) || '', myCos.frame)}<span><b>${Cosm.name(me.nickname, myCos.name_color, myCos.ribbon)}</b><small>${mine && mine.position ? `${mine.position}º lugar · ${mine.wins} V / ${mine.losses} D` : 'Você ainda não duelou. Registre um time e desafie outro treinador.'}</small></span>
        <span class="rk-pts num">${mine ? mine.rating : '-'}<small>pontos</small></span><button class="btn primary" id="rkduel">Duelar</button></div>`;
      box.innerHTML = you + (rows.length ? `<ol class="rlist">${rows.map(r => `<li class="${me && r.profile_id === me.id ? 'me' : ''}${r.position <= 3 ? ' top' + r.position : ''}">
          <span class="rpos num">${r.position}</span>${Cosm.av(avatarImg(r.avatar) || '<span></span>', cos(r.profile_id).frame)}
          <span class="rnick">${Cosm.name(r.nickname, cos(r.profile_id).name_color, cos(r.profile_id).ribbon)}${r.title ? `<small class="rtitle">${esc(r.title)}</small>` : ''}<small>${r.wins} V · ${r.losses} D</small></span><span class="rteam">${team(r)}</span><span class="rscore num">${r.rating}</span></li>`).join('')}</ol>`
        : '<div class="rnote">Ninguém duelou ainda. Registre seu time em Batalha › Amigos e seja o primeiro do ranking!</div>');
      const d = $('#rkduel'); if (d) d.addEventListener('click', () => { location.hash = 'amigos'; });
    } catch (e) { box.innerHTML = '<div class="rnote">Não foi possível carregar o ranking agora. Tente de novo em instantes. Se você administra o site, confira se a migração 0017 foi rodada no Supabase.</div>'; }
  }

  return { setCos, get cos(){ return myCos; }, get me(){ return me; }, ask, enter, get signedIn(){ return signedIn(); }, get gate(){ return gate; }, drawChip, submit, sawPokemon, drawRanking, online, api, rpc, setAvatar, best, myPvp, openPanel, setTitle, onProfile: f => hooks.push(f) };
})();

