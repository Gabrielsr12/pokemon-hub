// ---------- menu principal (#menu): tela de título de RPG (v62)
// Fundo = Vila Aurora em tela cheia. Topo = cartão do treinador (avatar, nome, nível do Passe, moedas e Diamantes), avisos e ajustes.
// Centro = logo POKE HUB e JOGAR (mapa). Pé = 5 grupos (Aventuras, Pokémon, Prêmios, Loja, Social) que abrem um painel com os atalhos de sempre.
// Setas/WASD movem a seleção (pela posição na tela), Enter ou clique abre. Esc fecha o painel aberto.
let hubSel = 0;
const hubSheet = () => document.querySelector('#hubview .hb-sheet:not([hidden])');
// com um painel aberto, só os atalhos dele; sem painel, os botões da tela (JOGAR, grupos, topo)
const items = () => { const open = hubSheet(); return [...document.querySelectorAll('#hubview .mitem, #hubview .hb-dk')].filter(x => open ? open.contains(x) : !x.closest('.hb-sheet')); };
hubSel = Math.max(0, items().findIndex(x => x.dataset.go === 'mapa'));
function beep(f = 660, d = 0.06){ Music.blip(f, d); }
function hubSelect(i, sound = true){
  const it = items(); if (!it.length) return; i = (i + it.length) % it.length;
  if (i !== hubSel && sound) beep(660);
  hubSel = i; document.querySelectorAll('#hubview .sel').forEach(x => x.classList.remove('sel')); it[i].classList.add('sel');
}
function hubMove(dx, dy){
  const it = items(); if (!it[hubSel]) return hubSelect(0);
  const c = it[hubSel].getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2; let best = -1, bd = Infinity;
  it.forEach((x, k) => { if (k === hubSel) return; const r = x.getBoundingClientRect(); if (!r.width) return; const ex = r.left + r.width / 2 - cx, ey = r.top + r.height / 2 - cy;
    const along = dx ? ex * dx : ey * dy; if (along <= 20) return; const d = along + (dx ? Math.abs(ey) : Math.abs(ex)) * 2.5; if (d < bd) { bd = d; best = k; } });
  if (best < 0) return; hubSelect(best); it[best].focus({ preventScroll: true });
}

// ----- painéis dos grupos
function hubOpen(k){
  const cur = hubSheet(); if (cur && cur.id === 'hbs-' + k) return hubClose();
  hubClose(false);
  const sh = $('#hbs-' + k); if (!sh) return;
  sh.hidden = false; $('#hubview .hb-veil').hidden = false;
  const dk = $(`#hubview .hb-dk[data-sheet="${k}"]`); dk.classList.add('open'); dk.setAttribute('aria-expanded', 'true');
  beep(880); hubSelect(0, false); const f = items()[0]; if (f) f.focus({ preventScroll: true });
}
function hubClose(focus = true){
  const sh = hubSheet(); if (!sh) return;
  const k = sh.id.slice(4); sh.hidden = true; $('#hubview .hb-veil').hidden = true;
  const dk = $(`#hubview .hb-dk[data-sheet="${k}"]`); dk.classList.remove('open'); dk.setAttribute('aria-expanded', 'false');
  if (focus) { beep(520); const i = items().indexOf(dk); hubSelect(i, false); dk.focus({ preventScroll: true }); }
}
function hubGo(i){
  const it = items()[i]; if (!it) return;
  if (it.dataset.sheet) return hubOpen(it.dataset.sheet);
  beep(880, .08); setTimeout(() => beep(1320, .1), 90); setTimeout(() => { location.hash = it.dataset.go; }, 200);
}
$('#hubview').addEventListener('mouseover', e => { const it = e.target.closest('.mitem, .hb-dk'); if (it && items().includes(it)) hubSelect(items().indexOf(it)); });
$('#hubview').addEventListener('focusin', e => { const it = e.target.closest('.mitem, .hb-dk'); if (it && items().includes(it)) hubSelect(items().indexOf(it), false); });
$('#hubview').addEventListener('click', e => {
  if (e.target.closest('[data-sheet-close]') || e.target.closest('.hb-veil')) return hubClose();
  const it = e.target.closest('.mitem, .hb-dk'); if (!it) return;
  if (!items().includes(it)) hubClose(false);
  hubGo(items().indexOf(it));
});
document.addEventListener('keydown', e => {
  if ($('#hubview').hidden || document.querySelector('.rwmodal') || e.target.closest('.ppanel, .pmodal')) return;
  if (e.key === 'Escape' && hubSheet()) { e.preventDefault(); hubClose(); return; }
  const dir = { ArrowDown: [0, 1], s: [0, 1], ArrowUp: [0, -1], w: [0, -1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] }[e.key];
  if (dir) { e.preventDefault(); hubMove(...dir); }
  else if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button')) { e.preventDefault(); hubGo(hubSel); }
});

// ----- bolinha vermelha no grupo quando algum atalho dentro dele tem aviso
function hubDots(){
  document.querySelectorAll('#hubview .hb-sheet').forEach(sh => {
    const on = [...sh.querySelectorAll('.hb-it > b:not(.gmtag)')].some(t => !t.hidden && t.textContent.trim() !== '0' && (!t.classList.contains('eggtag') || t.classList.contains('ready')));
    const dot = $(`#hubview .hb-dk[data-sheet="${sh.id.slice(4)}"] .hb-dk-dot`); if (dot && dot.hidden !== !on) dot.hidden = !on;
  });
}
new MutationObserver(hubDots).observe($('#hubview'), { subtree: true, attributes: true, attributeFilter: ['hidden', 'class'], childList: true, characterData: true });

// ----- cartão do treinador: nome, nível do Passe (com a barra de XP) e o texto do JOGAR
function hubCard(){
  const me = Rank.me;
  $('#hbname').textContent = me && me.nickname ? me.nickname : 'Novo treinador';
  $('#hbplaysub').textContent = me ? 'Continuar aventura' : 'Começar aventura';
  let d = null; try { d = Pass.data; } catch (e) {}
  const lv = $('#hblv'); lv.hidden = !d;
  if (d) { $('#hblvn').textContent = d.tier; const inT = d.tier >= 30 ? d.tier_xp : d.xp % d.tier_xp; $('#hblvx').style.width = Math.round(inT / d.tier_xp * 100) + '%'; }
}
setInterval(() => { if (!$('#hubview').hidden) hubCard(); }, 2000);

function hubEnter(){
  hubClose(false);
  Rank.drawChip(); hubCard(); hubSelect(Math.max(0, items().findIndex(x => x.dataset.go === 'mapa')), false);
  try { Missions.check(); Trade.check(); } catch (e) {}
  try { Side.enter(); } catch (e) {}
  try { Notice.enter(); } catch (e) {}
  try { Keep.check(); } catch (e) {}
  const ids = S.index.filter(r => !r[6].includes('F') && S.front[r[0]]);
  if (ids.length) $('#hubsil').src = S.front[ids[Math.floor(Math.random() * ids.length)][0]];
  hubDots();
}

// fundo animado: estrelas piscando no céu e vaga-lumes subindo sobre a vila (desligados no modo econômico e com "menos animação")
(function hubFx(){
  const fx = $('#hubview .hb-fx'); if (!fx) return;
  const R = (a, b) => a + Math.random() * (b - a);
  let h = '';
  for (let i = 0; i < 26; i++)
    h += `<b class="st" style="--x:${R(2, 98).toFixed(1)}%;--y:${R(2, 34).toFixed(1)}%;--s:${R(5, 11) | 0}px;--d:${R(2.4, 5).toFixed(1)}s;--w:${(-R(0, 5)).toFixed(1)}s"></b>`;
  for (let i = 0; i < 18; i++)
    h += `<i class="ff" style="--x:${R(3, 97).toFixed(1)}%;--y:${R(62, 94).toFixed(1)}%;--s:${R(3, 6) | 0}px;--d:${R(7, 14).toFixed(1)}s;--w:${(-R(0, 14)).toFixed(1)}s;--dx:${R(-40, 40) | 0}px"></i>`;
  fx.insertAdjacentHTML('beforeend', h);
})();
