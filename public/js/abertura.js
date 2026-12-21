// ---------- v77 (2026-12-21): vídeos de abertura de batalha (pedido do Gabriel). O primeiro é o duelo de rivais
// (assets/aberturas/rival-*), que toca antes das batalhas contra o rival Ravi no Modo História. Cada vídeo tem duas versões:
// "alto" (vertical, celular em pé) e "largo" (16:9, PC e tablet: o vídeo original no centro, sem esticar, com o próprio
// cenário ampliado e desfocado nas laterais). Para usar em outra cena: Abertura.play('rival') devolve uma Promise.
// Pula com o botão, Esc, Enter ou espaço. Com "Menos animações" ou "Economia" ligados, não toca.
const Abertura = (() => {
  const VID = { rival: 'assets/aberturas/rival' };
  let busy = null;
  function play(key){
    if (busy) return busy;
    const base = VID[key];
    if (!base || (typeof Cfg !== 'undefined' && Cfg.calm())) return Promise.resolve(false);
    busy = new Promise(done => {
      const wide = innerWidth / innerHeight > 0.9, kind = wide ? 'largo' : 'alto';
      const el = document.createElement('div'); el.className = 'abv' + (wide ? ' wide' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Abertura da batalha');
      el.innerHTML = `<i class="abv-bg" style="background-image:url('${base}-${kind}.jpg')"></i><video playsinline preload="auto" poster="${base}-${kind}.jpg"></video>
        <div class="abv-bt"><button type="button" data-abv="som">🔇 Sem som</button><button type="button" data-abv="pular">Pular ▸</button></div><i class="abv-bar"></i>`;
      document.body.appendChild(el);
      const v = el.querySelector('video'), bar = el.querySelector('.abv-bar'), som = el.querySelector('[data-abv=som]');
      const webm = v.canPlayType('video/webm; codecs="vp9, opus"') === 'probably';
      v.src = `${base}-${kind}.${webm ? 'webm' : 'mp4'}`;
      const snd = typeof Music !== 'undefined' ? Music.get() : { muted: false, vol: 45 };
      v.volume = Math.max(.15, Math.min(1, (snd.fx ?? 60) / 100));
      v.muted = !!snd.muted;
      const label = () => { som.textContent = v.muted ? '🔊 Ativar som' : '🔇 Sem som'; };
      label();
      try { Music.stop(); } catch (e) {}
      let over = false, guard = 0;
      const key = e => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); end(); } };
      function end(){
        if (over) return; over = true; clearTimeout(guard); removeEventListener('keydown', key, true);
        el.classList.add('out'); try { v.pause(); } catch (e) {}
        setTimeout(() => { v.removeAttribute('src'); v.load(); el.remove(); }, 450);
        busy = null; done(true);
      }
      v.addEventListener('ended', end); v.addEventListener('error', end);
      v.addEventListener('timeupdate', () => { if (v.duration) bar.style.width = (v.currentTime / v.duration * 100) + '%'; });
      v.addEventListener('playing', () => clearTimeout(guard));
      el.querySelector('[data-abv=pular]').addEventListener('click', end);
      som.addEventListener('click', () => { v.muted = !v.muted; label(); if (v.paused) v.play().catch(() => {}); });
      addEventListener('keydown', key, true);
      requestAnimationFrame(() => el.classList.add('in'));
      // com som, o navegador pode recusar; então toca sem som e deixa o botão "Ativar som"
      v.play().catch(() => { v.muted = true; label(); return v.play(); }).catch(() => end());
      // internet lenta: se nem começou em 5 s, segue para a batalha
      guard = setTimeout(() => { if (v.paused) end(); }, 5000);
    });
    return busy;
  }
  return { play, has: k => !!VID[k] };
})();
