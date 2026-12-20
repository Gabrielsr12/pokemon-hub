// ---------- v60 (2026-12-20): jogo offline e "Instalar app" (PWA). O service worker é o arquivo sw.js na raiz do site.
// Sem internet o jogo abre com o que já foi baixado; prêmios, ranking e partes online esperam a conexão voltar.
// Em Ajustes aparece a seção "App": no Chrome/Android/PC um botão Instalar; no iPhone, o passo a passo do Safari.
const Pwa = (() => {
  let prompt = null, installed = false;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e.message)); });
  }
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; redraw(); });
  addEventListener('appinstalled', () => { installed = true; prompt = null; redraw(); });

  function html(){
    let body;
    if (standalone() || installed) body = '<p class="cf-note">O POKE HUB já está instalado neste aparelho. Ele abre em tela cheia e funciona mesmo sem internet.</p>';
    else if (prompt) body = `<div class="cf-row"><span class="cf-lb"><b>Instalar o POKE HUB</b><small>Vira um ícone na tela inicial, abre em tela cheia e funciona sem internet.</small></span>
      <button class="btn primary" id="cfinstall" type="button">Instalar</button></div>`;
    else if (ios()) body = '<p class="cf-note"><b>No iPhone:</b> abra o site no Safari, toque em <b>Compartilhar</b> (o quadrado com a seta) e depois em <b>Adicionar à Tela de Início</b>.</p>';
    else body = '<p class="cf-note">Para instalar, use o menu do navegador e escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>. Depois da primeira visita, o jogo já abre sem internet.</p>';
    return `<section class="cf-sec" aria-label="App" id="cfapp"><h3>App</h3>${body}</section>`;
  }
  function redraw(){ const s = document.getElementById('cfapp'); if (s) s.outerHTML = html(); }
  document.addEventListener('click', async e => {
    if (!e.target.closest('#cfinstall') || !prompt) return;
    const p = prompt; prompt = null;
    try { await p.prompt(); const r = await p.userChoice; if (r && r.outcome === 'accepted') installed = true; } catch (err) {}
    redraw();
  });

  // aviso discreto quando a internet cai e quando volta
  let bar = null, t = 0;
  function aviso(txt, ok){
    if (!bar) { bar = document.createElement('div'); bar.className = 'net-bar'; bar.setAttribute('role', 'status'); document.body.appendChild(bar); }
    bar.textContent = txt; bar.classList.toggle('ok', !!ok); bar.classList.add('on');
    clearTimeout(t); t = setTimeout(() => bar.classList.remove('on'), ok ? 3000 : 6000);
  }
  addEventListener('offline', () => aviso('Sem internet: o jogo continua. Prêmios e ranking esperam a conexão.'));
  addEventListener('online', () => aviso('Internet de volta!', true));
  if (navigator.onLine === false) addEventListener('load', () => aviso('Sem internet: o jogo continua. Prêmios e ranking esperam a conexão.'));
  return { html, get canInstall(){ return !!prompt; }, standalone };
})();
