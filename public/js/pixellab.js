// PL: arte gerada no PixelLab (PNGs em assets/pixellab/, feitos uma vez; o site nunca chama a API).
// Prédios, árvores e arbustos do mapa lateral; tiles Wang 4x4 (índice = NW*8 + NE*4 + SW*2 + SE) só no chão do Safari fujão.
// Se algum PNG faltar, PL.ok fica falso e o mapa/fujão usam o desenho de reserva.
const PL = (() => {
  const TS = 16, DIR = 'assets/pixellab/';
  const FILES = {
    agua: 'chao-agua-grama', terra: 'chao-terra-grama', alta: 'chao-grama-gramaalta',
    carvalho: 'arvore-carvalho', pinheiro: 'arvore-pinheiro', outono: 'arvore-outono', cerejeira: 'arvore-cerejeira',
    arbusto: 'arbusto', arbustoF: 'arbusto-flores', rocha: 'pedra',
    pc: 'predio-pc', centro: 'predio-centro', market: 'predio-market', lab: 'predio-lab', casa: 'predio-casa', arena: 'predio-arena', escola: 'predio-escola', gym: 'predio-ginasio', liga: 'predio-liga',
  };
  const ANIM = { carvalho: 'anim-carvalho', cerejeira: 'anim-cerejeira', arbusto: 'anim-arbusto' };   // tiras horizontais de quadros
  const IMG = {}, FR = {}, META = new Map();
  let ready = null, ok = false;
  // v45: arte do Tuxemon (assets/tuxemon/, CC BY-SA, créditos em CREDITOS.txt) vem primeiro; o PixelLab fica de reserva.
  // ?tx=0 na URL volta para o PixelLab. Peças do Tuxemon não têm quadros animados (a árvore só balança 1 px).
  const TX = new Set(['carvalho', 'pinheiro', 'outono', 'cerejeira', 'arbusto', 'arbustoF', 'rocha', 'pc', 'centro', 'market', 'lab', 'casa', 'arena', 'escola', 'gym', 'liga']);
  const txOff = new URLSearchParams(location.search).get('tx') === '0', TXF = { arbustoF: 'arbusto-flores', rocha: 'pedra' };
  const isTx = {};
  const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const off = new URLSearchParams(location.search).get('pl') === '0';
  function load(){
    if (ready) return ready;
    const get = (k, f, opt) => new Promise(res => { const im = new Image(); im.onload = () => { IMG[k] = im; res(true); }; im.onerror = () => res(!!opt); im.src = DIR + f + '.png'; });
    const getTx = (k, f) => new Promise(res => { const im = new Image(); im.onload = () => { IMG[k] = im; isTx[k] = true; res(true); }; im.onerror = () => (k === 'centro' ? res(true) : get(k, f).then(res)); im.src = 'assets/tuxemon/' + (TXF[k] || f) + '.png'; });
    const one = ([k, f]) => !txOff && TX.has(k) ? getTx(k, f) : k === 'centro' ? Promise.resolve(true) : get(k, f);
    ready = Promise.all([...Object.entries(FILES).map(one), ...Object.entries(ANIM).map(([k, f]) => isTx[k] || (!txOff && TX.has(k)) ? true : get('A_' + k, f, true))])
      .then(r => { ok = !off && r.every(Boolean); if (ok) for (const k in ANIM) if (IMG['A_' + k] && !isTx[k]) cutFrames(k); return ok; });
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

  const TREE = { oak: 'carvalho', deep: 'carvalho', round: 'carvalho', fruit: 'carvalho', lime: 'carvalho', autumn: 'outono', blossom: 'cerejeira', pine: 'pinheiro', pineB: 'pinheiro' };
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
  function drawBush(l, o, ix, iy, t){
    const k = o.v % 2 ? 'arbustoF' : 'arbusto', m = meta(k), fr = k === 'arbusto' && FR.arbusto;
    const im = fr ? fr[Math.floor(t * 6 + o.px * .1) % fr.length] : IMG[k];
    l.drawImage(im, Math.round(o.px - m.ax - ix), Math.round(o.py + 2 - m.ay - iy));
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
  return { load, get ok(){ return ok; }, loopGround, drawTree, drawBush, IMG, isTx };
})();
