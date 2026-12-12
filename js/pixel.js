// ---------- Pixel art sempre em escala inteira. 1 pixel do sprite vira n pixels físicos da tela (n inteiro), nunca 1,4x:
// é o que evita sprites "tortos" com colunas mais largas que outras. Sprite maior que a caixa: divide por inteiro.
function pixScale(w, h, bw, bh, unit){
  const dpr = window.devicePixelRatio || 1, maxN = Math.floor(Math.min(bw * dpr / w, bh * dpr / h) + 1e-6);
  if (maxN >= 1) return { s: Math.max(1, Math.min(maxN, unit ? Math.round(unit * dpr) || 1 : maxN)) / dpr, up: true };
  return { s: 1 / (Math.ceil(Math.max(w / (bw * dpr), h / (bh * dpr))) * dpr), up: false };
}
// caixa fixa (batalha, captura, ovo, arena): centraliza, pés a 6 px (do quadro de 96) do chão. Sprite grande pode passar
// da caixa até "over" vezes (a caixa cresce para cima e para os lados); o que sobrar de deslocamento volta em ox/oy
function pixBox(img, w, h, tb = 0, over = 1, div = 1){
  if (!w || !h) return null;
  const st = img.style; st.padding = '0'; st.width = st.height = ''; st.boxSizing = 'border-box'; st.objectFit = 'contain'; st.aspectRatio = '1 / 1';
  const cs = getComputedStyle(img), W = parseFloat(cs.width), H = parseFloat(cs.height); if (!W || !H) return null;
  const unit = H / 96, { s, up } = pixScale(w, h, W * over, H * over, unit / div), q = v => Math.ceil(v * 64 - 1e-6) / 64, cw = q(w * s), ch = q(h * s);
  let padB = 6 * unit - tb * s, oy = 0, ox = 0; if (padB < 0){ oy = -padB; padB = 0; }
  padB = Math.floor(padB * 64) / 64; const BW = Math.max(W, cw), BH = Math.max(H, ch + padB);
  if (BW > W || BH > H){ const L0 = img.offsetLeft, T0 = img.offsetTop; st.width = BW + 'px'; st.height = BH + 'px';
    ox = (L0 + W / 2) - (img.offsetLeft + BW / 2); oy += (T0 + H) - (img.offsetTop + BH); }
  st.padding = `${Math.max(0, BH - ch - padB)}px ${Math.max(0, (BW - cw) / 2)}px ${padB}px`; st.imageRendering = up ? 'pixelated' : 'auto';
  return { s, ox, oy, H };
}
// tamanho livre (cartas, PC, ficha): maior múltiplo inteiro que cabe no espaço
function pixSize(img, bw, bh){
  const w = img.naturalWidth, h = img.naturalHeight; if (!w || !h || !bw || !bh) return;
  const { s, up } = pixScale(w, h, bw, bh); img.style.width = w * s + 'px'; img.style.height = h * s + 'px'; img.style.imageRendering = up ? 'pixelated' : 'auto';
}
document.addEventListener('load', e => {
  const im = e.target; if (!im || im.tagName !== 'IMG' || !im.isConnected) return;
  if (im.matches('.card .pic img')) { const p = im.parentElement; pixSize(im, p.clientWidth - 8, 84); }
  else if (im.matches('.pcard .art img')) pixSize(im, im.parentElement.clientWidth - 4, 60);
  else if (im.matches('.pc-slot img')) { const p = im.parentElement; pixSize(im, p.clientWidth * .96, p.clientHeight * .96); }
  else if (im.matches('#heroimg')) { if (im.style.imageRendering === 'pixelated' || (im.src.startsWith('data:image/png') && im.naturalWidth <= 120)) { const p = im.parentElement; pixSize(im, p.clientWidth * .88, p.clientHeight * .8); } else { im.style.width = im.style.height = ''; } }
  else if (im.matches('.amon')) pixBox(im, im.naturalWidth, im.naturalHeight);
}, true);

// desenha pixel art num canvas sem esticar: mantém a proporção e usa escala inteira (ou 1/n) centrada em (x, y)
function pixDraw(c, im, x, y, box){
  const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height; if (!w || !h) return;
  const n = Math.floor(box / Math.max(w, h)), s = n >= 1 ? n : 1 / Math.ceil(Math.max(w, h) / box), dw = w * s, dh = h * s;
  c.drawImage(im, Math.round(x - dw / 2), Math.round(y - dh / 2), dw, dh);
}
