// ---------- v49: Configurações. Som (música e efeitos separados), velocidade das batalhas e do texto,
// reduzir animações, tamanho do texto, vibração e modo economia. Tudo fica salvo no aparelho (localStorage 'pokehub-cfg').
// Carrega logo depois do core.js: batalha.js lê Cfg.calm() para a variável global `reduced`.
const Cfg = (() => {
  const KEY = 'pokehub-cfg', SYS = matchMedia('(prefers-reduced-motion: reduce)');
  const DEF = { spd: 1, calm: false, zoom: 1, vib: true, saver: false };
  let c = {}; try { c = JSON.parse(store.get(KEY) || '{}') || {}; } catch (e) { c = {}; }
  c = Object.assign({}, DEF, c);
  const subs = [];
  const calm = () => SYS.matches || !!c.calm || !!c.saver;
  function body(){
    const b = document.body; if (!b) return;
    b.classList.toggle('cfg-calm', !!(c.calm || c.saver));
    b.classList.toggle('cfg-saver', !!c.saver);
    b.classList.toggle('cfg-big', c.zoom > 1);
    b.style.setProperty('--cfg-zoom', c.zoom);
  }
  function emit(){ body(); subs.forEach(f => { try { f(c); } catch (e) { console.warn('cfg', e); } }); }
  function set(k, v){ c[k] = v; store.set(KEY, JSON.stringify(c)); emit(); }
  function reset(){ c = Object.assign({}, DEF); store.set(KEY, JSON.stringify(c)); emit(); }
  SYS.addEventListener && SYS.addEventListener('change', emit);
  // vibração curta nos momentos importantes (só em aparelhos que vibram; iPhone não tem essa função no navegador)
  const canVib = typeof navigator.vibrate === 'function';
  const PAT = { catch: [30, 40, 70], shiny: [20, 30, 20, 30, 90], item: [25], nope: [60], escape: [40, 30, 40], heart: [15] };
  function buzz(kind){ if (!c.vib || !canVib || !PAT[kind] || document.hidden) return; try { navigator.vibrate(PAT[kind]); } catch (e) {} }
  body();
  return { get: k => c[k], set, reset, on: f => subs.push(f), calm, buzz, canVib, sysCalm: () => SYS.matches };
})();

// janela de configurações com abas: Ajustes, Ajuda, Créditos e Achei um erro (v50)
// abre pelo botão Ajustes do menu, pelo painel de som ou pelos endereços #config, #ajuda, #creditos e #erro
const CfgUI = (() => {
  const SPD = [[1, 'Normal'], [2, 'Rápida'], [4, 'Muito rápida']];
  const ZOOM = [[1, 'Normal'], [1.12, 'Grande'], [1.25, 'Maior']];
  const TABS = [['cfg', 'Ajustes'], ['help', 'Ajuda'], ['cred', 'Créditos'], ['bug', 'Achei um erro']];
  const T = { tab: 'cfg', from: '', bug: { kind: 'nao_funciona', text: '', msg: '', ok: false, busy: false } };
  // últimos erros de JavaScript (vão junto no relato, para achar o problema mais rápido)
  const ERRS = [];
  addEventListener('error', e => { ERRS.push(String(e.message || 'erro').slice(0, 160)); if (ERRS.length > 3) ERRS.shift(); });
  addEventListener('unhandledrejection', e => { ERRS.push(String((e.reason && e.reason.message) || e.reason || 'promessa').slice(0, 160)); if (ERRS.length > 3) ERRS.shift(); });
  // em que tela o jogador estava antes de abrir a janela
  const place = () => (location.hash || '#menu').slice(0, 40);
  addEventListener('hashchange', () => { if (!/^#(config|ajuda|creditos|erro)$/.test(location.hash)) T.from = place(); });
  T.from = place();

  const sw = (id, on, label, desc, dis) => `<div class="cf-row"><span class="cf-lb"><b id="${id}-l">${label}</b><small>${desc}</small></span>
    <button class="cf-sw" id="${id}" type="button" role="switch" aria-checked="${on}" aria-labelledby="${id}-l"${dis ? ' disabled' : ''}><i></i></button></div>`;
  const seg = (k, opts, cur, label) => `<div class="cf-row cf-col"><span class="cf-lb"><b>${label}</b></span>
    <div class="cf-seg" role="group" aria-label="${label}">${opts.map(([v, t]) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${+cur === v}">${t}</button>`).join('')}</div></div>`;
  function cfgHtml(){
    const m = Music.get();
    return `<p class="rw-sub">Tudo fica salvo neste aparelho e vale na hora.</p>
      <section class="cf-sec" aria-label="Som"><h3>Som</h3>
        <div class="cf-row cf-col"><label class="cf-lb" for="cfmus"><b>Música</b><span class="num" id="cfmusv">${m.vol}%</span></label>
          <input type="range" id="cfmus" min="0" max="100" step="5" value="${m.vol}"></div>
        <div class="cf-row cf-col"><label class="cf-lb" for="cffx"><b>Efeitos sonoros</b><span class="num" id="cffxv">${m.fx}%</span></label>
          <input type="range" id="cffx" min="0" max="100" step="5" value="${m.fx}"></div>
        ${sw('cfmute', !m.muted, 'Som ligado', 'Desligue para jogar em silêncio.')}
      </section>
      <section class="cf-sec" aria-label="Jogo"><h3>Jogo</h3>
        ${seg('spd', SPD, Cfg.get('spd'), 'Velocidade das batalhas e do texto')}
      </section>
      <section class="cf-sec" aria-label="Tela"><h3>Tela</h3>
        ${seg('zoom', ZOOM, Cfg.get('zoom'), 'Tamanho do texto')}
        ${sw('cfcalm', Cfg.calm(), 'Reduzir animações', Cfg.sysCalm() ? 'Seu aparelho já pede menos movimento, então fica sempre ligado.' : 'Tira tremidas, brilhos e transições.', Cfg.sysCalm() || Cfg.get('saver'))}
        ${sw('cfsaver', Cfg.get('saver'), 'Modo economia', 'Para a música e as animações para gastar menos bateria.')}
      </section>
      <section class="cf-sec" aria-label="Celular"><h3>Celular</h3>
        ${sw('cfvib', Cfg.canVib && Cfg.get('vib'), 'Vibração', Cfg.canVib ? 'Vibra ao capturar, achar brilhante ou ganhar item.' : 'Este aparelho ou navegador não deixa o site vibrar.', !Cfg.canVib)}
      </section>
      ${typeof Pwa !== 'undefined' ? Pwa.html() : ''}
      ${typeof Admin !== 'undefined' ? Admin.cfgHtml() : ''}
      <div class="cf-foot"><button class="btn" id="cfreset" type="button">Restaurar padrão</button><span class="rw-foot">POKE HUB v${VERSAO.n}</span></div>`;
  }
  const HELP = [
    ['Como eu começo?', 'Toque em <b>JOGAR</b> para andar pela Vila Aurora. Cada prédio e cada morador abre uma parte do jogo. Os minigames também ficam na fila do menu principal (no celular, no botão <b>Minijogos</b>).'],
    ['Como pego Pokémon?', 'Ande na grama alta da Rota 1 para achar Pokémon selvagens. Também dá para conseguir no Jardim, na Pesca, no Ovo diário, na Creche e revivendo fósseis. Bolas melhores pegam mais fácil. Quem você pega vai para o <b>PC</b>.'],
    ['Como ganho PokéMoedas?', 'Acertando no <b>Quem é esse Pokémon?</b>, vencendo batalhas e ginásios, cumprindo missões, no login diário e no Passe. Gaste no <b>Market</b> com Poké Bolas, doces e itens.'],
    ['O que são Diamantes?', 'A moeda especial da <b>Loja de Luxo</b> (skins, molduras, cor do nome e Passe Premium). Eles vêm de prêmios do próprio jogo. O POKE HUB não vende nada por dinheiro de verdade.'],
    ['Quando os prêmios do dia voltam?', 'Login diário, ovo, missões e limites do dia recomeçam à <b>meia-noite no horário de Brasília</b>. O evento do mês muda no dia 1.'],
    ['Meu perfil e a chave de segurança', 'Sua conta é o <b>apelido + a chave de segurança</b>. Com os dois você entra em qualquer celular ou computador. Crie ou troque a chave tocando na sua foto no menu, em Editar, e anote num lugar seguro.'],
    ['Os botões com “i”', 'Em quase toda tela há um botão <b>i</b> com as regras daquele jogo. Toque nele quando tiver dúvida.'],
    ['Achou algo estranho?', 'Use a aba <b>Achei um erro</b> aqui ao lado. A tela onde você estava vai junto no relato.']
  ];
  const helpHtml = () => `<p class="rw-sub">Respostas rápidas para as dúvidas mais comuns.</p>
    <button class="btn cf-replay" id="cfreplay" type="button">Rever a cena de chegada à Vila Aurora</button>
    <div class="cf-faq">${HELP.map(([q, a], i) => `<details${i === 0 ? ' open' : ''}><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`;
  const CRED = [
    ['Criação', 'POKE HUB, um jogo de fã feito pelo Gabriel com o Claude.'],
    ['Dados e imagens dos Pokémon', '<a href="https://pokeapi.co/" target="_blank" rel="noopener">PokeAPI</a> (dados e sprites) e <a href="https://play.pokemonshowdown.com/" target="_blank" rel="noopener">Pokémon Showdown</a> (sprites animados).'],
    ['Arte do mapa', 'Prédios, árvores e moradores do projeto livre <a href="https://github.com/Tuxemon/Tuxemon" target="_blank" rel="noopener">Tuxemon</a>, licença <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br" target="_blank" rel="noopener">CC BY-SA 4.0</a>. Autores: <a href="assets/tuxemon/ATTRIBUTIONS-tuxemon.md" target="_blank" rel="noopener">lista completa</a> e <a href="assets/tuxemon/CREDITOS.txt" target="_blank" rel="noopener">o que foi usado</a>.'],
    ['Personagens', 'Peças do <a href="https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator" target="_blank" rel="noopener">Liberated Pixel Cup (LPC)</a>, licenças CC BY-SA 3.0, GPL 3.0 e OGA-BY 3.0. <a href="assets/lpc/CREDITOS.txt" target="_blank" rel="noopener">Autores de cada peça</a>.'],
    ['Outras artes', 'Algumas árvores e enfeites antigos foram gerados com o PixelLab. Ícones, céu e efeitos são desenhados no próprio código.'],
    ['Animações das cenas', '<a href="https://gsap.com/" target="_blank" rel="noopener">GSAP</a>, licença padrão gratuita da GreenSock.'],
    ['Música e sons', 'Chiptune original, tocado pelo navegador (Web Audio).'],
    ['Fonte', '<a href="https://fonts.google.com/specimen/Nunito" target="_blank" rel="noopener">Nunito</a>, licença SIL Open Font.']
  ];
  const credHtml = () => `<p class="rw-sub">Obrigado a todos que fizeram as peças livres usadas aqui.</p>
    <dl class="cf-cred">${CRED.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>
    <p class="cf-legal">Pokémon e os nomes dos Pokémon são marcas da Nintendo, Creatures Inc. e GAME FREAK inc. O POKE HUB é um projeto de fã, gratuito, sem fins lucrativos e sem ligação oficial com essas empresas.</p>`;
  const KINDS = [['nao_funciona', 'Algo não funciona'], ['visual', 'Tela ou desenho estranho'], ['premio', 'Prêmio ou moedas'], ['texto', 'Texto errado'], ['ideia', 'Ideia ou sugestão'], ['outro', 'Outro']];
  function bugHtml(){
    const B = T.bug;
    if (B.ok) return `<div class="cf-ok"><b>Obrigado! Seu relato chegou.</b><p>Ele vai ser conferido e, se for um erro, corrigido numa das próximas versões.</p><button class="btn" id="cfbugnew" type="button">Contar outra coisa</button></div>`;
    const logged = typeof Rank !== 'undefined' && Rank.me && Rank.me.secret;
    return `<p class="rw-sub">Conte o que aconteceu. A tela onde você estava (<b>${esc(T.from)}</b>), a versão e o tamanho da tela vão junto, sem nenhum dado pessoal.</p>
      ${logged ? '' : '<div class="rnote">Entre com o seu perfil para enviar um relato.</div>'}
      <div class="cf-row cf-col"><label class="cf-lb" for="cfbugk"><b>O que é?</b></label>
        <select id="cfbugk">${KINDS.map(([v, t]) => `<option value="${v}"${v === B.kind ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="cf-row cf-col"><label class="cf-lb" for="cfbugt"><b>O que aconteceu?</b><span class="num" id="cfbugn">${B.text.length}/600</span></label>
        <textarea id="cfbugt" maxlength="600" rows="5" placeholder="Ex.: na Pesca, ao tocar em Lançar, a tela travou.">${esc(B.text)}</textarea></div>
      <p class="rw-msg${B.msg && !B.ok ? ' bad' : ''}" id="cfbugmsg" role="status">${esc(B.msg)}</p>
      <button class="btn cf-send" id="cfbugsend" type="button"${!logged || B.busy ? ' disabled' : ''}>${B.busy ? 'Enviando...' : 'Enviar relato'}</button>`;
  }
  function html(){
    const body = T.tab === 'help' ? helpHtml() : T.tab === 'cred' ? credHtml() : T.tab === 'bug' ? bugHtml() : cfgHtml();
    return `<h2 class="rw-h">${T.tab === 'cfg' ? 'CONFIGURAÇÕES' : TABS.find(t => t[0] === T.tab)[1].toUpperCase()}</h2>
      <div class="cf-tabs" role="tablist" aria-label="Seções">${TABS.map(([k, t]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === T.tab}">${t}</button>`).join('')}</div>
      <div class="cf-body" role="tabpanel">${body}</div>`;
  }
  function draw(){
    const m = Pop.el; if (!m || m.id !== 'cfgpop') return;
    const a = document.activeElement, key = a && m.contains(a) ? (a.id ? '#' + a.id : a.dataset.k ? `[data-k="${a.dataset.k}"][data-v="${a.dataset.v}"]` : a.dataset.tab ? `[data-tab="${a.dataset.tab}"]` : '') : '';
    const y = m.scrollTop; m.querySelector('.rwin').innerHTML = html(); m.scrollTop = y;
    const f = key && m.querySelector(key); if (f) f.focus({ preventScroll: true });
  }
  async function send(){
    const B = T.bug; if (B.busy) return;
    B.text = B.text.trim();
    if (B.text.length < 10) { B.msg = 'Escreva um pouco mais (pelo menos 10 letras).'; draw(); return; }
    if (!(Rank.me && Rank.me.secret)) { B.msg = 'Entre com o seu perfil para enviar.'; draw(); return; }
    B.busy = true; B.msg = ''; draw();
    const ctx = { page: T.from, v: VERSAO.n, w: innerWidth, h: innerHeight, dpr: devicePixelRatio || 1, ua: navigator.userAgent.slice(0, 160),
      cfg: { spd: Cfg.get('spd'), calm: Cfg.calm(), zoom: Cfg.get('zoom'), saver: Cfg.get('saver') }, errs: ERRS.slice() };
    try {
      await Rank.rpc('pokehub_bug_report', { p_profile: Rank.me.id, p_secret: Rank.me.secret, p_kind: B.kind, p_body: B.text, p_ctx: ctx });
      B.ok = true; B.text = ''; Music.fx('item');
    } catch (e) {
      const m = String(e && e.message || '');
      B.msg = /limite/.test(m) ? 'Você já mandou 5 relatos hoje. Amanhã dá para mandar mais.' : /function|404|PGRST202|does not exist/i.test(m) ? 'O servidor ainda não tem esta parte (falta a migração 0040).' : 'Sem conexão com o servidor. Tente de novo.';
      Music.fx('nope');
    }
    B.busy = false; draw();
  }
  function open(tab){
    T.tab = TABS.some(t => t[0] === tab) ? tab : 'cfg';
    if (T.bug.ok) T.bug.ok = false;
    const m = Pop.open('cfgpop', html(), 'Configurações'); m.classList.add('cfgmodal');
    m.addEventListener('input', e => {
      if (e.target.id === 'cfmus') { Music.set({ vol: +e.target.value }); m.querySelector('#cfmusv').textContent = e.target.value + '%'; }
      if (e.target.id === 'cffx') { Music.set({ fx: +e.target.value }); m.querySelector('#cffxv').textContent = e.target.value + '%'; }
      if (e.target.id === 'cfbugt') { T.bug.text = e.target.value; m.querySelector('#cfbugn').textContent = e.target.value.length + '/600'; }
    });
    m.addEventListener('change', e => {
      if (e.target.id === 'cffx') Music.blip(880, .08);
      if (e.target.id === 'cfbugk') T.bug.kind = e.target.value;
      const t = m.querySelector('#cfmute'); if (t) t.setAttribute('aria-checked', !Music.get().muted);
    });
    m.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled || b.classList.contains('rwx')) return;
      if (b.dataset.tab) { T.tab = b.dataset.tab; Music.blip(990, .05); draw(); m.scrollTop = 0; return; }
      if (b.dataset.k) { Cfg.set(b.dataset.k, +b.dataset.v); Music.blip(990, .05); draw(); return; }
      if (b.id === 'cfbugsend') { send(); return; }
      if (b.id === 'cfreplay') { Pop.close(true); Cena.play('chegada'); return; }
      if (b.id === 'cfbugnew') { T.bug.ok = false; T.bug.msg = ''; draw(); return; }
      if (b.id === 'cfmute') Music.set({ muted: !Music.get().muted });
      if (b.id === 'cfcalm') Cfg.set('calm', !Cfg.get('calm'));
      if (b.id === 'cfsaver') Cfg.set('saver', !Cfg.get('saver'));
      if (b.id === 'cfvib') { Cfg.set('vib', !Cfg.get('vib')); if (Cfg.get('vib')) Cfg.buzz('item'); }
      if (b.id === 'cfreset') { Cfg.reset(); Music.set({ vol: 45, fx: 60, muted: false }); }
      Music.blip(990, .05); draw();
    });
    // setas trocam de aba quando o foco está nas abas
    m.addEventListener('keydown', e => {
      const b = e.target.closest && e.target.closest('[data-tab]'); if (!b || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
      const i = TABS.findIndex(t => t[0] === b.dataset.tab), n = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length][0];
      T.tab = n; draw(); const f = m.querySelector(`[data-tab="${n}"]`); if (f) f.focus(); e.preventDefault();
    });
  }
  // a velocidade da batalha (seletor dentro da partida) e a das configurações são a mesma
  const sp = document.getElementById('bspeed');
  if (sp) {
    sp.value = String(Cfg.get('spd'));
    sp.addEventListener('change', () => Cfg.set('spd', +sp.value || 1));
    Cfg.on(c => { if (+sp.value !== c.spd) sp.value = String(c.spd); });
  }
  return { open };
})();
