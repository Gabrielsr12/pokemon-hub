// PL: arte gerada no PixelLab (PNGs em assets/pixellab/, feitos uma vez; o site nunca chama a API).
// Chão em tiles Wang 4x4 (índice = NW*8 + NE*4 + SW*2 + SE, 1 = terreno de cima), árvores, arbustos, pedras e prédios.
// Se algum PNG faltar, o mapa volta para o desenho antigo do World.
const PL = (() => {
  const TS = 16, DIR = 'assets/pixellab/';
  const FILES = {
    agua: 'chao-agua-grama', terra: 'chao-terra-grama', pedra: 'chao-pedra-grama', alta: 'chao-grama-gramaalta', mata: 'chao-floresta-grama',
    carvalho: 'arvore-carvalho', pinheiro: 'arvore-pinheiro', outono: 'arvore-outono', cerejeira: 'arvore-cerejeira',
    arbusto: 'arbusto', arbustoF: 'arbusto-flores', rocha: 'pedra', tronco: 'tronco',
    pc: 'predio-pc', market: 'predio-market', lab: 'predio-lab', casa: 'predio-casa', arena: 'predio-arena', escola: 'predio-escola', gym: 'predio-ginasio', liga: 'predio-liga',
  };
  const ANIM = { carvalho: 'anim-carvalho', cerejeira: 'anim-cerejeira', arbusto: 'anim-arbusto' };   // tiras horizontais de quadros
  const IMG = {}, FR = {}, META = new Map();
  let ready = null, ok = false;
  const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const off = new URLSearchParams(location.search).get('pl') === '0';
  function load(){
    if (ready) return ready;
    const get = (k, f, opt) => new Promise(res => { const im = new Image(); im.onload = () => { IMG[k] = im; res(true); }; im.onerror = () => res(!!opt); im.src = DIR + f + '.png'; });
    ready = Promise.all([...Object.entries(FILES).map(([k, f]) => get(k, f)), ...Object.entries(ANIM).map(([k, f]) => get('A_' + k, f, true))])
      .then(r => { ok = !off && r.every(Boolean); if (ok) for (const k in ANIM) if (IMG['A_' + k]) cutFrames(k); return ok; });
    return ready;
  }
  function cutFrames(k){
    const s = IMG['A_' + k], b = IMG[k], n = Math.max(1, Math.round(s.width / b.width)), list = [];
    for (let i = 0; i < n; i++){ const c = cnv(b.width, b.height); c.getContext('2d').drawImage(s, i * b.width, 0, b.width, b.height, 0, 0, b.width, b.height); list.push(c); }
    FR[k] = list;
  }
  // base visível do sprite (última linha com pixel opaco) e centro horizontal dela
  function meta(k){
    if (META.has(k)) return META.get(k);
    const im = IMG[k], c = cnv(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, im.width, im.height).data; let by = 0, minx = im.width, maxx = 0, top = im.height;
    for (let y = 0; y < im.height; y++) for (let i = 0; i < im.width; i++) if (d[(y * im.width + i) * 4 + 3] > 40){ by = y; if (y < top) top = y; }
    for (let y = Math.max(0, by - 3); y <= by; y++) for (let i = 0; i < im.width; i++) if (d[(y * im.width + i) * 4 + 3] > 40){ minx = Math.min(minx, i); maxx = Math.max(maxx, i); }
    const m = { ax: Math.round((minx + maxx + 1) / 2), ay: by + 1, w: im.width, h: im.height, top };
    META.set(k, m); return m;
  }
  const tile = (c, set, i, X, Y) => c.drawImage(IMG[set], (i & 3) * TS, (i >> 2) * TS, TS, TS, X, Y, TS, TS);

  // camada Wang deslocada meio tile: os cantos de cada tile Wang ficam no centro de 4 tiles do mapa,
  // então a borda entre terrenos cai exatamente na borda dos tiles (rua de 2 tiles continua com 2 tiles)
  function wang(c, Z, set, A, upper, cond){
    const w = Z.w, h = Z.h, cl = (v, m) => v < 0 ? 0 : v >= m ? m - 1 : v, at = (x, y) => cond(A[cl(y, h) * w + cl(x, w)]) ? 1 : 0;
    for (let ty = 0; ty <= h; ty++) for (let tx = 0; tx <= w; tx++){
      let nw = at(tx - 1, ty - 1), ne = at(tx, ty - 1), sw = at(tx - 1, ty), se = at(tx, ty);
      if (!(nw || ne || sw || se)) continue;
      if (!upper){ nw ^= 1; ne ^= 1; sw ^= 1; se ^= 1; }          // o terreno é o "de baixo" do conjunto
      tile(c, set, nw * 8 + ne * 4 + sw * 2 + se, tx * TS - 8, ty * TS - 8);
    }
  }
  const TREE = { oak: 'carvalho', deep: 'carvalho', round: 'carvalho', fruit: 'carvalho', lime: 'carvalho', autumn: 'outono', blossom: 'cerejeira', pine: 'pinheiro', pineB: 'pinheiro' };
  const BLD = { pc: 'pc', casa: 'casa', market: 'market', lab: 'lab', arena: 'arena', escola: 'escola', liga: 'liga' };
  const bldKey = b => b.gym ? 'gym' : BLD[b.id];
  const inBld = (Z, x, y) => (Z.blds || []).some(b => bldKey(b) && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.rh + 2);

  // chão inteiro da cena; orig = chão antigo (para copiar penhascos e cachoeira, que o PixelLab não tem)
  function ground(Z, orig, IMGK, blit){
    const W = Z.w * TS, H = Z.h * TS, cv = cnv(W, H), c = cv.getContext('2d'), w = Z.w;
    c.imageSmoothingEnabled = false;
    for (let ty = 0; ty < Z.h; ty++) for (let tx = 0; tx < Z.w; tx++) tile(c, 'agua', 15, tx * TS, ty * TS);   // grama
    if (Z.forest) wang(c, Z, 'mata', Z.forest, false, v => v);
    if (Z.kind) wang(c, Z, 'alta', Z.kind, false, v => v === 1);   // neste conjunto a grama alta é o terreno de baixo
    if (Z.dirt) wang(c, Z, 'terra', Z.dirt, false, v => v);
    if (Z.pave) wang(c, Z, 'pedra', Z.pave, false, v => v);
    if (Z.water) wang(c, Z, 'agua', Z.water, false, v => v === 1);
    if (Z.cliff) for (let ty = 0; ty < Z.h; ty++) for (let tx = 0; tx < Z.w; tx++) if (Z.cliff[ty * w + tx]) c.drawImage(orig, tx * TS, ty * TS, TS, TS, tx * TS, ty * TS, TS, TS);
    // sombras macias embaixo de árvores, arbustos, pedras e prédios
    c.fillStyle = 'rgba(20,40,30,.28)';
    const ell = (x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); };
    for (const t of Z.trees) ell(t.px + 3, t.py - 1, 13, 5);
    for (const b of Z.bushes) ell(b.px + 2, b.py, 9, 3);
    for (const r of Z.rocks) ell(r.px + 2, r.py, r.big ? 11 : 8, 3);
    if (World.stamp) for (const s of Z.stamps || []) if (/stump|log|mush/.test(s[0])) World.stamp(c, s[0], s[1], s[2]);
    // objetos do Kenney que não são prédios (cercas, postes, placas, banco, caminhão)
    for (const [shn, cc, rr, x, y] of Z.obj) if (!inBld(Z, x, y)) blit(c, shn, cc, rr, x * TS, y * TS);
    for (const b of Z.blds || []){
      const k = bldKey(b); if (!k) continue;
      const im = IMG[k], m = meta(k), fw = b.w * TS, fh = (b.rh + 2) * TS, X = Math.round(b.x * TS + fw / 2 - m.ax), Y = b.y * TS + fh + 1 - m.ay;
      if (b.gym){ c.drawImage(tint(im, (b.plate && b.plate[1]) || '#888', b.rh), X, Y); }
      else c.drawImage(im, X, Y);
    }
    return cv;
  }
  // telhado do ginásio na cor do tipo (só a parte de cima)
  const tintCache = new Map();
  function tint(im, col, rh){
    const key = col + rh; if (tintCache.has(key)) return tintCache.get(key);
    const c = cnv(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const roof = Math.round(im.height * rh / (rh + 2));
    x.globalCompositeOperation = 'source-atop'; x.globalAlpha = .45; x.fillStyle = col; x.fillRect(0, 0, im.width, roof);
    tintCache.set(key, c); return c;
  }
  // brilhos que correm na água (o tile é parado)
  function drawWater(l, Z, ix, iy, t){
    if (!Z.water) return; const w = Z.w;
    for (let ty = Math.max(0, iy >> 4); ty < Math.min(Z.h, (iy + l.canvas.height >> 4) + 1); ty++) for (let tx = Math.max(0, ix >> 4); tx < Math.min(Z.w, (ix + l.canvas.width >> 4) + 1); tx++){
      if (Z.water[ty * w + tx] !== 1) continue;
      const h = World.hash(tx, ty, 7), p = (t * .6 + h * 5) % 3; if (p > 1) continue;
      const a = Math.sin(p * Math.PI); l.fillStyle = `rgba(255,255,255,${(.55 * a).toFixed(2)})`;
      const x = tx * TS + 3 + (h * 9 | 0) - ix, y = ty * TS + 4 + (World.hash(ty, tx, 8) * 8 | 0) - iy;
      l.fillRect(x, y, 3 + Math.round(a * 2), 1);
    }
  }
  // árvore: quadro animado (se houver) ou balanço de 1 px; transparente quando o jogador está atrás
  function drawTree(l, o, ix, iy, t, behind){
    const k = TREE[o.k] || 'carvalho', m = meta(k), fr = FR[k];
    const ph = World.hash(o.px, o.py, 3) * 6;
    const im = fr ? fr[Math.floor(t * 6 + ph * fr.length) % fr.length] : IMG[k];
    const dx = fr ? 0 : (Math.sin(t * 1.3 + ph) > .6 ? 1 : 0);
    if (behind) l.globalAlpha = .55;
    l.drawImage(im, Math.round(o.px - m.ax - ix + dx), Math.round(o.py + 3 - m.ay - iy));
    l.globalAlpha = 1;
  }
  const treeBox = o => { const m = meta(TREE[o.k] || 'carvalho'); return { cw: Math.min(20, m.w * .4), top: m.ay - m.top }; };
  function drawBush(l, o, ix, iy, t){
    const k = o.v % 2 ? 'arbustoF' : 'arbusto', m = meta(k), fr = k === 'arbusto' && FR.arbusto;
    const im = fr ? fr[Math.floor(t * 6 + o.px * .1) % fr.length] : IMG[k];
    l.drawImage(im, Math.round(o.px - m.ax - ix), Math.round(o.py + 2 - m.ay - iy));
  }
  function drawRock(l, o, ix, iy, Z){
    const k = !o.big && Z && Z.id === 'bosque' && o.v % 2 === 0 ? 'tronco' : 'rocha', m = meta(k);
    l.drawImage(IMG[k], Math.round(o.px - m.ax - ix), Math.round(o.py + 2 - m.ay - iy));
  }
  // grama alta na frente das pernas: a metade de baixo do próprio tile do chão
  function tallFront(l, Z, ti, ix, iy){
    const tx = ti % Z.w, ty = (ti / Z.w) | 0;
    l.drawImage(Z.cv, tx * TS, ty * TS + 10, TS, 6, tx * TS - ix, ty * TS + 10 - iy, TS, 6);
  }
  // chão do Safari fujão: cols x rows tiles que se repetem na vertical (a linha rows volta para a 0)
  function loopGround(cols, rows){
    const cv = cnv(cols * TS, rows * TS), c = cv.getContext('2d'), H = World.hash;
    const mid = y => cols / 2 + Math.sin(y / rows * Math.PI * 2) * cols * .22;
    const trail = (x, y) => Math.abs(x + .5 - mid(y + .5)) < 1.25;
    const tall = (x, y) => !trail(x, y) && Math.abs(x + .5 - mid(y + .5)) > 2.5 && H(x >> 1, y >> 1, 5) < .3;
    const lay = (set, f, upper) => {
      const at = (x, y) => x >= 0 && x < cols && f(x, ((y % rows) + rows) % rows);
      const V = (vx, vy) => at(vx - 1, vy - 1) || at(vx, vy - 1) || at(vx - 1, vy) || at(vx, vy);
      for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++){
        let a = V(tx, ty), b = V(tx + 1, ty), d = V(tx, ty + 1), e = V(tx + 1, ty + 1); if (!(a || b || d || e)) continue;
        if (!upper){ a = !a; b = !b; d = !d; e = !e; } tile(c, set, a * 8 + b * 4 + d * 2 + e, tx * TS, ty * TS);
      }
    };
    for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) tile(c, 'agua', 15, tx * TS, ty * TS);
    lay('alta', tall, false); lay('terra', trail, false);
    const put = (k, x, y) => { const m = meta(k); c.drawImage(IMG[k], Math.round(x - m.ax), Math.round(y - m.ay)); };
    for (let k = 0; k < 7; k++){ const y = 20 + k * (rows * TS - 40) / 7, side = k % 2 ? 1 : -1, x = mid(y / TS) * TS + side * (40 + H(k, 1, 2) * 30); put(k % 3 ? 'arbustoF' : 'rocha', x, y); }
    return cv;
  }
  return { load, get ok(){ return ok; }, ground, loopGround, drawWater, drawTree, treeBox, drawBush, drawRock, tallFront, IMG };
})();
