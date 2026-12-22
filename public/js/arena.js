// ---------- v13 (2026-12-14): menu da Batalha de cartas (#arena)
// Antes, "Batalha de cartas" no menu principal abria direto uma partida livre. Agora abre esta tela com todos os
// modos de batalha: Partida livre, Ginásios, Liga, Amigos e Torre (mais atalhos para o Ranking e o time).
// Cada cartão só troca o hash; quem abre cada modo continua sendo o roteador (pokedex.js route) e o Gym.enter.
const Arena = (() => {
  const el = () => $('#arenamenu');
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const num = n => Number(n || 0).toLocaleString('pt-BR');
  // ícones em pixel art (32x32), no mesmo estilo dos ícones do menu principal
  const px = s => `<svg viewBox="0 0 32 32" shape-rendering="crispEdges" aria-hidden="true">${s}</svg>`;
  const ICO = {
    free: px('<g transform="rotate(-14 11 17)"><rect x="3" y="6" width="14" height="20" fill="#1a1a1a"/><rect x="4" y="7" width="12" height="18" fill="#2a8de0"/><rect x="6" y="9" width="8" height="8" fill="#bfe6ff"/><rect x="6" y="19" width="8" height="1" fill="#fff"/><rect x="6" y="21" width="5" height="1" fill="#fff"/></g><g transform="rotate(14 21 17)"><rect x="15" y="6" width="14" height="20" fill="#1a1a1a"/><rect x="16" y="7" width="12" height="18" fill="#d6312b"/><rect x="18" y="9" width="8" height="8" fill="#ffd1c9"/><rect x="18" y="19" width="8" height="1" fill="#fff"/><rect x="18" y="21" width="5" height="1" fill="#fff"/></g><rect x="11" y="18" width="10" height="10" fill="#1a1a1a"/><rect x="12" y="19" width="8" height="4" fill="#ef4a3f"/><rect x="12" y="23" width="8" height="1" fill="#1a1a1a"/><rect x="12" y="24" width="8" height="3" fill="#f3f3f3"/><rect x="15" y="22" width="2" height="3" fill="#1a1a1a"/><rect x="15" y="23" width="2" height="1" fill="#fff"/>'),
    gym: px('<rect x="4" y="12" width="24" height="18" fill="#1a1a1a"/><rect x="5" y="13" width="22" height="16" fill="#c34b35"/><rect x="2" y="8" width="28" height="5" fill="#1a1a1a"/><rect x="3" y="9" width="26" height="3" fill="#ffd34d"/><rect x="8" y="4" width="16" height="5" fill="#1a1a1a"/><rect x="9" y="5" width="14" height="3" fill="#ef4a3f"/><rect x="13" y="20" width="6" height="9" fill="#1a1a1a"/><rect x="14" y="21" width="4" height="8" fill="#ffd34d"/><rect x="7" y="16" width="4" height="4" fill="#bfe6ff"/><rect x="21" y="16" width="4" height="4" fill="#bfe6ff"/><rect x="15" y="9" width="2" height="3" fill="#1a1a1a"/>'),
    league: px('<rect x="7" y="3" width="18" height="13" fill="#1a1a1a"/><rect x="8" y="4" width="16" height="11" fill="#ffd34d"/><rect x="10" y="5" width="3" height="7" fill="#fff3b0"/><rect x="3" y="5" width="5" height="7" fill="#1a1a1a"/><rect x="4" y="6" width="3" height="4" fill="#ffd34d"/><rect x="24" y="5" width="5" height="7" fill="#1a1a1a"/><rect x="25" y="6" width="3" height="4" fill="#ffd34d"/><rect x="10" y="15" width="12" height="3" fill="#1a1a1a"/><rect x="13" y="17" width="6" height="6" fill="#1a1a1a"/><rect x="14" y="17" width="4" height="5" fill="#e0a13a"/><rect x="8" y="22" width="16" height="7" fill="#1a1a1a"/><rect x="9" y="23" width="14" height="5" fill="#7a5cc4"/><rect x="12" y="25" width="8" height="1" fill="#ffd34d"/>'),
    duel: px('<rect x="2" y="6" width="13" height="13" fill="#1a1a1a"/><rect x="3" y="7" width="11" height="11" fill="#2a8de0"/><rect x="6" y="9" width="5" height="5" fill="#ffd1a8"/><rect x="6" y="8" width="5" height="2" fill="#3a2a1a"/><rect x="5" y="14" width="7" height="4" fill="#bfe6ff"/><rect x="17" y="13" width="13" height="13" fill="#1a1a1a"/><rect x="18" y="14" width="11" height="11" fill="#d6312b"/><rect x="21" y="16" width="5" height="5" fill="#ffd1a8"/><rect x="21" y="15" width="5" height="2" fill="#1a1a1a"/><rect x="20" y="21" width="7" height="4" fill="#ffd1c9"/><rect x="13" y="20" width="6" height="2" fill="#ffd34d"/><rect x="15" y="18" width="2" height="6" fill="#ffd34d"/>'),
    tower: px('<rect x="9" y="2" width="14" height="29" fill="#1a1a1a"/><rect x="10" y="3" width="12" height="27" fill="#8c7bb8"/><rect x="10" y="3" width="3" height="27" fill="#b3a5dc"/><rect x="7" y="9" width="18" height="2" fill="#1a1a1a"/><rect x="7" y="17" width="18" height="2" fill="#1a1a1a"/><rect x="7" y="25" width="18" height="2" fill="#1a1a1a"/><rect x="14" y="5" width="4" height="3" fill="#ffd34d"/><rect x="14" y="12" width="4" height="3" fill="#bfe6ff"/><rect x="14" y="20" width="4" height="3" fill="#bfe6ff"/><rect x="14" y="27" width="4" height="3" fill="#1a1a1a"/><rect x="15" y="0" width="2" height="2" fill="#d6312b"/>'),
    rank: px('<rect x="2" y="16" width="9" height="14" fill="#1a1a1a"/><rect x="3" y="17" width="7" height="12" fill="#bfc8d8"/><rect x="11" y="9" width="10" height="21" fill="#1a1a1a"/><rect x="12" y="10" width="8" height="19" fill="#ffd34d"/><rect x="21" y="20" width="9" height="10" fill="#1a1a1a"/><rect x="22" y="21" width="7" height="8" fill="#e0862f"/><rect x="15" y="13" width="2" height="5" fill="#1a1a1a"/><rect x="14" y="2" width="4" height="4" fill="#ffd34d"/>')
  };
  const MODES = [
    { k: 'free',   go: 'batalha',  name: 'Partida livre',    desc: '5 cartas aleatórias contra a CPU. Rápida e sem regras extras.' },
    { k: 'gym',    go: 'ginasios', name: 'Ginásios',         desc: 'Vença os 8 líderes em ordem e ganhe as insígnias.' },
    { k: 'league', go: 'ginasios', name: 'Liga Pokémon',     desc: 'Elite 4 e Campeã em sequência, sem curar.' },
    { k: 'duel',   go: 'amigos',   name: 'Contra amigos',    desc: 'Desafie o time de outros treinadores e suba no ranking.' },
    { k: 'tower',  go: 'torre',    name: 'Torre de Batalha', desc: 'Suba andares contra a CPU com o seu time.' }
  ];
  let lock = 0, towerBest = null;

  // texto de status de cada modo (só com o que já está carregado; o resto chega depois e repinta)
  function status(k){
    const inFree = B.started && B.phase !== 'over' && !B.gym && !B.league && !B.duel && !B.tower && !B.vil;
    if (k === 'free') return inFree ? { t: 'PARTIDA EM ANDAMENTO', hot: true } : { t: 'JOGAR AGORA' };
    if (k === 'gym') { const n = Gym.count; return { t: n >= 8 ? '8/8 INSÍGNIAS' : `${n}/8 INSÍGNIAS`, hot: n < 8 }; }
    if (k === 'league') {
      if (Gym.count < 8) return { t: 'BLOQUEADA', lock: true };   // abre depois das 8 insígnias
      return { t: League.titles ? `CAMPEÃO x${League.titles}` : 'LIBERADA', hot: !League.titles };
    }
    if (k === 'duel') {
      if (!online()) return { t: 'PRECISA DO SERVIDOR', lock: true };
      const t = Duel.team;
      if (!t || (t.catches || []).length !== 5) return { t: 'MONTE O SEU TIME', hot: true };
      return { t: `${num(t.rating ?? 1000)} PONTOS` };
    }
    if (k === 'tower') {
      if (!online()) return { t: 'PRECISA DO SERVIDOR', lock: true };
      if (!League.titles) return { t: 'BLOQUEADA', lock: true };   // abre depois de vencer a Liga 1 vez
      return { t: towerBest ? `RECORDE: ANDAR ${towerBest}` : 'SUBA O PRIMEIRO ANDAR' };
    }
    return { t: '' };
  }
  function card(m, hero){
    const s = status(m.k);
    return `<button class="am-card${hero ? ' am-hero' : ''}${s.lock ? ' lock' : ''}" data-am="${m.k}" type="button">
      <span class="am-ico">${ICO[m.k]}</span>
      <span class="am-txt"><b>${m.name}</b><small>${m.desc}</small><i class="am-st${s.hot ? ' hot' : ''}">${s.lock ? '<span aria-hidden="true">🔒</span> ' : ''}${s.t}</i></span>
      ${hero ? '<span class="am-go" aria-hidden="true">▶</span>' : ''}</button>`;
  }
  function paint(){
    const box = $('#amgrid'); if (!box) return;
    box.innerHTML = card(MODES[0], true) + MODES.slice(1).map(m => card(m)).join('');
  }
  // carrega os números (insígnias, títulos, time, torre) sem travar a tela
  async function refresh(){
    paint();
    const jobs = [];
    try { jobs.push(Gym.load()); } catch (e) {}
    try { jobs.push(League.load()); } catch (e) {}
    if (online()) {
      try { jobs.push(Duel.loadTeam()); } catch (e) {}
      jobs.push(Tower.peek().then(st => { towerBest = st && st.best || null; }).catch(() => {}));
    }
    await Promise.allSettled(jobs);
    if (!el().hidden) paint();
  }
  function show(){
    $('#battleview .bt').hidden = true; $('#gymmap').hidden = true; $('#duelview').hidden = true; $('#towerview').hidden = true;
    el().hidden = false; window.scrollTo({ top: 0, behavior: 'auto' });
    lock = performance.now() + 350;   // o toque que abriu esta tela não pode cair num cartão
    refresh();
    const f = el().querySelector('.am-hero'); if (f && matchMedia('(hover:hover)').matches) f.focus({ preventScroll: true });
  }
  function hide(){ el().hidden = true; }

  // modo bloqueado: não abre, treme e diz o que falta (Liga: 8 insígnias; Torre: vencer a Liga 1 vez)
  const WHY = { league: () => `${falt(8 - Gym.count).toUpperCase()} ${8 - Gym.count} INSÍGNIA${Gym.count === 7 ? '' : 'S'}`, tower: () => 'VENÇA A LIGA 1 VEZ', duel: () => 'PRECISA DO SERVIDOR' };
  function deny(b, k){
    Music.fx('nope'); lock = 0;
    const st = b.querySelector('.am-st'), why = WHY[k] && WHY[k]();
    if (why && st) { st.textContent = why; clearTimeout(b._t); b._t = setTimeout(() => { if (!el().hidden) paint(); }, 2200); }
    b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope');
  }
  el().addEventListener('click', e => {
    const b = e.target.closest('[data-am]'); if (!b) return;
    if (performance.now() < lock) return;
    lock = performance.now() + 600;   // um toque só: evita abrir dois modos (ou duas partidas) com clique duplo
    const k = b.dataset.am;
    if (k === 'rank') { location.hash = 'ranking'; return; }
    if (k === 'team') { location.hash = 'amigos'; return; }
    const m = MODES.find(x => x.k === k); if (!m) return;
    if (b.classList.contains('lock')) { deny(b, k); return; }
    beep(880, .08); setTimeout(() => beep(1320, .1), 90);
    if (k === 'league') Gym.select(9);   // só chega aqui com as 8 insígnias
    else if (k === 'gym') Gym.select(Math.min(9, Gym.count + 1));
    location.hash = m.go;
  });
  // teclado: setas andam entre os cartões, Esc volta ao menu principal
  el().addEventListener('keydown', e => {
    const list = [...el().querySelectorAll('[data-am]')], i = list.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); location.hash = 'menu'; return; }
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (d && list.length) { e.preventDefault(); list[(Math.max(0, i) + d + list.length) % list.length].focus(); }
  });
  return { show, hide, paint, refresh };
})();
