// ---------- v12 (2026-12-13): HUD "Disco de Duelo" na parte de baixo da batalha.
// Só EXIBE dados que já existem: equipe e PS de B.you (montados por fighter() com os dados da PokéAPI do pacote local),
// sprites pela mesma cadeia do PokeAnim (PokeAPI B/W animado → Showdown gen5ani → Showdown gen5 → sprite do site),
// avatar de Rank.me (avatarImg: treinador do Showdown embutido em treinadores.js ou Pokémon) e saldo do Market (.coinval).
// Não muda nada da batalha: se pendura em drawAll/setHP/drawTeams (funções globais) e redesenha no próximo quadro.
const DuelDisk = (() => {
  const SLOTS = 6;
  const src = new Map();     // chave do sprite -> URL já resolvida (fica na sessão; a imagem não é baixada de novo)
  const asked = new Set();   // chaves que já pediram a fonte animada ao PokeAnim
  let root = null, slots = [], av = null, coin = null, avKey, raf = 0;
  const fmtN = n => Number(n).toLocaleString('pt-BR');
  const keyOf = f => f.id + (f.shiny ? 's' : '');
  const local = f => (f.shiny && S.shiny && S.shiny[f.id]) || S.front[f.id] || '';

  function build(){
    const dock = document.querySelector('#battleview .bt-dock'); if (!dock) return false;
    root = document.createElement('div');
    root.className = 'dd'; root.id = 'ddisk'; root.setAttribute('role', 'group');
    root.setAttribute('aria-label', 'Disco de Duelo: seu treinador, sua equipe e suas PokéMoedas');
    root.innerHTML = `
      <div class="dd-blade" aria-hidden="true">
        <i class="dd-plate"></i><i class="dd-red"></i><i class="dd-edge"></i>
        <i class="dd-led l1"></i><i class="dd-led l2"></i><i class="dd-tip"></i>
      </div>
      <div class="dd-panel"><div class="dd-slots">${Array.from({ length: SLOTS }, (_, i) => `
        <div class="dd-slot empty" role="img" aria-label="Espaço ${i + 1}: vazio"><div class="dd-in">
          <span class="dd-spr"><img alt="" decoding="async" hidden></span><i class="dd-ko">KO</i>
          <span class="dd-hp"><b></b></span></div></div>`).join('')}</div></div>
      <div class="dd-core"><i class="dd-cap" aria-hidden="true"></i><span class="dd-ring"><span class="dd-av"></span></span><i class="dd-pb" aria-hidden="true"></i></div>
      <div class="dd-coin" title="PokéMoedas"><span><i class="coin" aria-hidden="true"></i><b class="coinval num">...</b></span></div>`;
    dock.prepend(root);
    dock.closest('.bt').classList.add('has-dd');
    av = root.querySelector('.dd-av'); coin = root.querySelector('.coinval');
    slots = [...root.querySelectorAll('.dd-slot')].map(el => {
      const s = { el, img: el.querySelector('img'), bar: el.querySelector('.dd-hp b'), key: null };
      s.img.addEventListener('load', () => fit(s));
      // falha na fonte externa: volta para o sprite do site; sem nenhum, o espaço mostra só a silhueta
      s.img.addEventListener('error', () => {
        // host sem CORS: tenta a mesma imagem sem crossorigin antes de desistir dela
        if (s.img.hasAttribute('crossorigin')) { const u = s.img.getAttribute('src'); s.img.removeAttribute('crossorigin'); s.img.src = u; return; }
        const f = (B.you || [])[slots.indexOf(s)]; const fb = f ? local(f) : '';
        if (f && s.key === keyOf(f) && fb && s.img.getAttribute('src') !== fb) { src.set(s.key, fb); setSrc(s.img, fb); }
        else { s.img.hidden = true; s.el.classList.add('nospr'); }
      });
      return s;
    });
    return true;
  }
  // escala inteira (pixel art nunca esticada), com a mesma regra do resto do site
  function fit(s){
    const box = s.img.parentElement; if (!box || !s.img.naturalWidth) return;
    pixSize(s.img, box.clientWidth, box.clientHeight);
  }
  // pede a fonte animada uma vez por espécie; o PokeAnim guarda o resultado (e as falhas) para a batalha inteira
  function want(f, key){
    if (asked.has(key) || typeof PokeAnim === 'undefined') return;
    asked.add(key);
    PokeAnim.preload(f.id, { shiny: !!f.shiny }, 8000).then(u => {
      if (!u) { setTimeout(() => asked.delete(key), 15000); return; }
      src.set(key, u);
      for (const s of slots) if (s.key === key && s.img.getAttribute('src') !== u) setSrc(s.img, u);
    }).catch(() => {});
  }
  // mesma forma de pedido (CORS) que o PokeAnim usa na batalha: o navegador reaproveita a imagem do cache
  function setSrc(img, u){
    if (/^https?:/.test(u)) img.crossOrigin = 'anonymous'; else img.removeAttribute('crossorigin');
    img.src = u;
  }
  function slot(s, f, i){
    const el = s.el;
    if (!f) {
      if (s.key !== null) { s.key = null; s.img.hidden = true; s.img.removeAttribute('src'); }
      el.className = 'dd-slot empty'; s.bar.style.width = '0%';
      el.setAttribute('aria-label', `Espaço ${i + 1}: vazio`); el.title = 'Espaço vazio';
      return;
    }
    const key = keyOf(f), pct = Math.max(0, Math.min(100, f.hp / f.max * 100)), ko = f.hp <= 0;
    if (s.key !== key) {
      s.key = key; el.classList.remove('nospr');
      const u = src.get(key) || local(f);
      s.img.hidden = !u; if (u) setSrc(s.img, u); else el.classList.add('nospr');
      want(f, key);
    }
    el.className = 'dd-slot' + (ko ? ' ko' : '') + (f === B.ay && !ko ? ' on' : '') + (!ko && pct <= 20 ? ' low' : '') + (el.classList.contains('nospr') ? ' nospr' : '');
    s.bar.style.width = pct + '%'; s.bar.style.background = hpCol(pct);
    const txt = `${f.name}${f.lv ? `, nível ${f.lv}` : ''}: ${ko ? 'desmaiado' : `${Math.max(0, f.hp)} de ${f.max} PS`}${f === B.ay && !ko ? ', em campo' : ''}`;
    el.setAttribute('aria-label', txt); el.title = txt;
  }
  function render(){
    raf = 0;
    if (!root && !build()) return;
    const team = (typeof B !== 'undefined' && B.you) || [];
    slots.forEach((s, i) => slot(s, team[i], i));
    // avatar: só troca o HTML quando o avatar muda (a imagem não recarrega a cada turno)
    const a = Rank.me ? Rank.me.avatar : null;
    if (a !== avKey) {
      avKey = a;
      av.innerHTML = (a != null && avatarImg(a, 'dd-avimg', Rank.me.nickname || '')) || '<i class="dd-noav" aria-hidden="true"></i>';
      av.classList.toggle('tr', a != null && isTrainerAv(a));
    }
    // moedas: o Market.paint() já atualiza todo .coinval quando o saldo muda; aqui só o valor de agora
    coin.textContent = Market.coins == null ? '...' : fmtN(Market.coins);
  }
  const sync = () => { if (!raf) raf = requestAnimationFrame(render); };

  // ganchos: redesenha depois das funções da batalha, sem mexer nelas
  for (const n of ['drawAll', 'setHP', 'drawTeams']) {
    const fn = window[n];
    if (typeof fn === 'function') window[n] = function(){ const r = fn.apply(this, arguments); sync(); return r; };
  }
  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => slots.forEach(fit), 150); });
  // troca de avatar pelo perfil com a batalha aberta
  setInterval(() => { if (root && !$('#battleview').hidden && (Rank.me ? Rank.me.avatar : null) !== avKey) sync(); }, 1500);
  render();
  return { sync, render };
})();
