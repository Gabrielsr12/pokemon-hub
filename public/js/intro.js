// v52 (2026-12-20): vídeo de introdução ao abrir o site. Depois dele aparece a tela de loading (#loader).
// Os dados da Pokédex já carregam por trás enquanto o vídeo toca. Começa sem som (regra dos navegadores); o botão "Ativar som" liga.
const Intro = (() => {
  let fim; const done = new Promise(r => { fim = r; });
  const el = document.getElementById('intro');
  if (!el) { fim(); return { done }; }
  const cel = matchMedia('(orientation:portrait)').matches;
  const v = el.querySelector('video'), bar = el.querySelector('.ab-bar'), som = el.querySelector('[data-intro=som]');
  v.poster = `assets/intro/intro-${cel ? 'cel' : 'pc'}.jpg`;
  // WebM é menor (Chrome, Firefox, Android); o MP4 fica para o Safari/iPhone
  const webm = v.canPlayType('video/webm; codecs="vp9, opus"') === 'probably';
  v.src = `assets/intro/intro-${cel ? 'cel' : 'pc'}.${webm ? 'webm' : 'mp4'}`;
  let acabou = false, guard = 0;
  function sair(){ if (acabou) return; acabou = true; clearTimeout(guard); el.classList.add('out'); el.setAttribute('aria-hidden', 'true');
    try { v.pause(); } catch(e){} fim(); setTimeout(() => { v.removeAttribute('src'); v.load(); el.remove(); }, 600); }
  function tocar(){ return v.play().then(() => { el.querySelector('.ab-play')?.remove(); }); }
  v.addEventListener('ended', sair);
  v.addEventListener('error', sair);
  v.addEventListener('timeupdate', () => { if (v.duration) bar.style.width = (v.currentTime / v.duration * 100) + '%'; });
  v.addEventListener('playing', () => clearTimeout(guard));
  el.querySelector('[data-intro=pular]').addEventListener('click', sair);
  som.addEventListener('click', () => { v.muted = !v.muted; som.textContent = v.muted ? '🔊 Ativar som' : '🔇 Sem som'; if (v.paused) tocar().catch(() => {}); });
  addEventListener('keydown', e => { if (!acabou && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sair(); } });
  // se o navegador bloquear o autoplay (ex.: modo economia do iPhone), mostra um botão para assistir
  tocar().catch(() => { if (acabou) return; const b = document.createElement('button'); b.className = 'ab-play'; b.type = 'button'; b.textContent = '▶ Ver introdução';
    b.onclick = () => { v.muted = false; som.textContent = '🔇 Sem som'; tocar().catch(sair); }; el.appendChild(b); });
  // se o vídeo nem começar em 6 s (internet lenta), segue direto para o loading
  guard = setTimeout(() => { if (v.paused && !el.querySelector('.ab-play')) sair(); }, 6000);
  return { done, sair };
})();
