// ---------- menu principal (#menu): tela de título com minigames, POKE HUB e JOGAR (mapa)
// Setas/WASD movem a seleção (pela posição na tela), Enter ou clique abre.
let hubSel = 0;
const items = () => [...document.querySelectorAll('#hubview .mitem')];
hubSel = Math.max(0, items().findIndex(x => x.dataset.go === 'mapa'));
function beep(f = 660, d = 0.06){ Music.blip(f, d); }
function hubSelect(i, sound = true){
  const it = items(); i = (i + it.length) % it.length;
  if (i !== hubSel && sound) beep(660);
  hubSel = i; it.forEach((x, k) => x.classList.toggle('sel', k === i));
}
function hubMove(dx, dy){
  const it = items(), c = it[hubSel].getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2; let best = -1, bd = Infinity;
  it.forEach((x, k) => { if (k === hubSel) return; const r = x.getBoundingClientRect(); if (!r.width) return; const ex = r.left + r.width / 2 - cx, ey = r.top + r.height / 2 - cy;
    const along = dx ? ex * dx : ey * dy; if (along <= 20) return; const d = along + (dx ? Math.abs(ey) : Math.abs(ex)) * 2.5; if (d < bd) { bd = d; best = k; } });
  if (best < 0) return; hubSelect(best); it[best].focus({ preventScroll: true });
}
function hubGo(i){ const it = items()[i]; beep(880, .08); setTimeout(() => beep(1320, .1), 90); setTimeout(() => { location.hash = it.dataset.go; }, 200); }
$('#hubview').addEventListener('mouseover', e => { const it = e.target.closest('.mitem'); if (it) hubSelect(items().indexOf(it)); });
$('#hubview').addEventListener('focusin', e => { const it = e.target.closest('.mitem'); if (it) hubSelect(items().indexOf(it), false); });
$('#hubview').addEventListener('click', e => { const it = e.target.closest('.mitem'); if (it) hubGo(items().indexOf(it)); });
document.addEventListener('keydown', e => {
  if ($('#hubview').hidden || document.querySelector('.rwmodal') || e.target.closest('.ppanel, .pmodal')) return;
  const dir = { ArrowDown: [0, 1], s: [0, 1], ArrowUp: [0, -1], w: [0, -1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] }[e.key];
  if (dir) { e.preventDefault(); hubMove(...dir); }
  else if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button')) { e.preventDefault(); hubGo(hubSel); }
});
// v47.1: no celular os minijogos ficam numa lista que abre pelo botão "Minijogos"
function hubMg(open){ const m = $('#hubview .hb-mg'); m.classList.toggle('open', open); $('#hbmgbtn').setAttribute('aria-expanded', open); }
$('#hbmgbtn').addEventListener('click', () => { const o = !$('#hubview .hb-mg').classList.contains('open'); beep(o ? 880 : 520); hubMg(o); });
document.addEventListener('click', e => { if (!e.target.closest('.hb-mg') && $('#hubview .hb-mg.open')) hubMg(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#hubview .hb-mg.open')) hubMg(false); });
function hubEnter(){
  hubMg(false);
  Rank.drawChip(); hubSelect(hubSel, false);
  try { Missions.check(); Trade.check(); } catch (e) {}
  try { Side.enter(); } catch (e) {}
  try { Notice.enter(); } catch (e) {}
  const ids = S.index.filter(r => !r[6].includes('F') && S.front[r[0]]);
  if (ids.length) $('#hubsil').src = S.front[ids[Math.floor(Math.random() * ids.length)][0]];
}

// fundo animado da tela de título: formas geométricas subindo devagar e faíscas piscando
(function hubFx(){
  const fx = $('#hubview .hb-fx'); if (!fx) return;
  const R = (a, b) => a + Math.random() * (b - a), cols = ['#5b7bff', '#ffd34d', '#ef4a3f', '#7fe0ff', '#b48cff'];
  let h = '';
  for (let i = 0; i < 16; i++) {
    const k = 'qdtc'[i % 4];
    h += `<i class="${k}" style="--x:${R(2, 96).toFixed(1)}%;--y:${R(8, 92).toFixed(1)}%;--s:${R(10, 30) | 0}px;--c:${cols[i % cols.length]};--o:${R(.12, .3).toFixed(2)};--r:${R(-200, 200) | 0}deg;--d:${R(14, 26).toFixed(1)}s;--w:${(-R(0, 26)).toFixed(1)}s"></i>`;
  }
  for (let i = 0; i < 14; i++)
    h += `<b style="--x:${R(3, 97).toFixed(1)}%;--y:${R(4, 96).toFixed(1)}%;--s:${R(6, 14) | 0}px;--d:${R(2.5, 5).toFixed(1)}s;--w:${(-R(0, 5)).toFixed(1)}s"></b>`;
  fx.insertAdjacentHTML("beforeend", h);
})();
