// ---------- menu principal (#menu): foto do treinador, atalhos em ícone e a lista de jogos
// Setas/WASD movem a seleção (pela posição na tela), Enter ou clique abre.
let hubSel = 0;
const items = () => [...document.querySelectorAll('#hubview .mitem')];
hubSel = Math.max(0, items().findIndex(x => x.dataset.go === 'batalha'));
function beep(f = 660, d = 0.06){ Music.blip(f, d); }
function hubSelect(i, sound = true){
  const it = items(); i = (i + it.length) % it.length;
  if (i !== hubSel && sound) beep(660);
  hubSel = i; it.forEach((x, k) => x.classList.toggle('sel', k === i));
}
function hubMove(dx, dy){
  const it = items(), c = it[hubSel].getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2; let best = -1, bd = Infinity;
  it.forEach((x, k) => { if (k === hubSel) return; const r = x.getBoundingClientRect(), ex = r.left + r.width / 2 - cx, ey = r.top + r.height / 2 - cy;
    const along = dx ? ex * dx : ey * dy; if (along <= 20) return; const d = along + (dx ? Math.abs(ey) : Math.abs(ex)) * 2.5; if (d < bd) { bd = d; best = k; } });
  if (best < 0) return; hubSelect(best); it[best].focus({ preventScroll: true });
}
function hubGo(i){ const it = items()[i]; beep(880, .08); setTimeout(() => beep(1320, .1), 90); setTimeout(() => { location.hash = it.dataset.go; }, 200); }
$('#hubview').addEventListener('mouseover', e => { const it = e.target.closest('.mitem'); if (it) hubSelect(items().indexOf(it)); });
$('#hubview').addEventListener('focusin', e => { const it = e.target.closest('.mitem'); if (it) hubSelect(items().indexOf(it), false); });
$('#hubview').addEventListener('click', e => { const it = e.target.closest('.mitem'); if (it) hubGo(items().indexOf(it)); });
document.addEventListener('keydown', e => {
  if ($('#hubview').hidden || e.target.closest('.ppanel, .pmodal')) return;
  const dir = { ArrowDown: [0, 1], s: [0, 1], ArrowUp: [0, -1], w: [0, -1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] }[e.key];
  if (dir) { e.preventDefault(); hubMove(...dir); }
  else if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button')) { e.preventDefault(); hubGo(hubSel); }
});
function hubEnter(){
  Rank.drawChip(); hubSelect(hubSel, false);
  try { Missions.check(); Trade.check(); } catch (e) {}
  const ids = S.index.filter(r => !r[6].includes('F') && S.front[r[0]]);
  if (ids.length) $('#hubsil').src = S.front[ids[Math.floor(Math.random() * ids.length)][0]];
}
