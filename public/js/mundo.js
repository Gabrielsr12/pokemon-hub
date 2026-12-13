// ---------- Mapa da cidade (#mapa): andar com o personagem visto de cima
// ---------- Mundo vivo em pixel art. Tudo é desenhado no código (sem arquivos novos), com 1 px de arte = 1 px do canvas lógico,
// depois ampliado com escala inteira e sem suavização. Categorias: Environment (chão, terra, pedras, cogumelos, penhasco),
// Trees, Plants, Grass, Water, Particles, Lighting e Weather. Animações usam delta time e trocam de quadro em FPS fixo,
// então a velocidade é a mesma em monitores de 60, 120 ou 144 Hz. Os sprites são gerados uma vez e guardados em cache.
const World = (() => {
  const TS = 16, OUT = '#3f2631';
  const imul = Math.imul, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const hash = (x, y, s = 0) => { let h = (imul(x | 0, 374761393) + imul(y | 0, 668265263) + imul(s | 0, 1442695041)) | 0; h = imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const rnd = seed => { let a = seed | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = imul(a ^ (a >>> 15), 1 | a); t = (t + imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  function vn(x, y, s){ const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s), su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv; }
  const fbm = (x, y, s) => vn(x, y, s) * .58 + vn(x * 2.03, y * 2.03, s + 17) * .29 + vn(x * 4.1, y * 4.1, s + 31) * .13;
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
  const bay = (x, y) => BAY[((y & 3) << 2) | (x & 3)];
  const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
  const col = h => { const n = parseInt(h.slice(1), 16); return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >>> 16)) >>> 0; };
  const pal = a => a.map(col);
  function Pix(w, h){ return { w, h, d: new Uint32Array(w * h),
    set(x, y, c){ x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) this.d[y * w + x] = c; },
    get(x, y){ x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < w && y < h ? this.d[y * w + x] : 0; } }; }
  function toCnv(p){ const c = cnv(p.w, p.h), x = c.getContext('2d'), id = x.createImageData(p.w, p.h); new Uint32Array(id.data.buffer).set(p.d); x.putImageData(id, 0, 0); return c; }
  function outline(p, c = col(OUT)){
    const add = [];
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (!p.d[y * p.w + x] && (p.get(x - 1, y) || p.get(x + 1, y) || p.get(x, y - 1) || p.get(x, y + 1))) add.push(y * p.w + x);
    for (const i of add) p.d[i] = c; return p;
  }

  // ----- paletas (harmonizadas com o Kenney: contorno #3f2631, grama #84c669)
  const GR = pal(['#2f6b3f', '#3f8146', '#4f964b', '#65a556', '#74b85f', '#84c669', '#93d173', '#a5dc80']);
  const TG = pal(['#1d4f30', '#2a6a37', '#38843f', '#4f9e48', '#6cbb57', '#97d873', '#c4ee96']);   // grama alta (mais escura e saturada)
  const DIRT = pal(['#7a5638', '#94693f', '#ab7f4e', '#c0965f', '#d1ab72', '#e2c38a']);
  const ROCK = pal(['#4a4552', '#686470', '#8a8792', '#adabb4', '#d2d0d8']);
  const CLIFF = pal(['#4a2f26', '#6b4632', '#8c6142', '#aa7d52', '#c79c68']);
  const BARK = pal(['#3f2631', '#5a3428', '#7b4d3e', '#97695a', '#b4876c']);
  const WAT = pal(['#b4ecf6', '#76cdeb', '#4cb0e2', '#3893d2', '#2f78bf', '#2a62a8']);
  const LEAF = {
    oak: pal(['#2c5a3a', '#3f7f44', '#5aa34f', '#7cc160', '#b4e48a']),
    deep: pal(['#1b4236', '#265a48', '#317456', '#438f68', '#72b78a']),
    round: pal(['#33693a', '#479f4a', '#65b556', '#8bd87d', '#c2f09c']),
    lime: pal(['#4a6a2a', '#66902f', '#86b03c', '#acd04e', '#dcef80']),
    autumn: pal(['#7a3420', '#b5523b', '#e0862f', '#f2ad4a', '#ffd98a']),
    blossom: pal(['#8a3d62', '#bd5a8a', '#e08aaa', '#f5b8cc', '#ffe6ef']),
    pine: pal(['#173d33', '#215444', '#2c6b52', '#3c8763', '#68ad80']),
  };
  const LEAF_HEX = { oak: '#5aa34f', deep: '#438f68', round: '#65b556', lime: '#acd04e', autumn: '#e0862f', blossom: '#f5b8cc', pine: '#3c8763' };

  // ----- Trees: copa feita de tufos sombreados (luz do alto à esquerda), tronco com casca, galhos e raízes.
  // A copa é separada em 3 camadas: a de cima balança mais que a do meio e a de baixo fica presa ao tronco.
  const TREES = {
    oak:     { w: 46, h: 56, cw: 20, ch: 16, cy: 20, n: 24, r0: 4.5, r1: 7.5, tw: 8, roots: 3, pal: 'oak' },
    deep:    { w: 42, h: 54, cw: 18, ch: 16, cy: 19, n: 22, r0: 4, r1: 7, tw: 7, roots: 3, pal: 'deep' },
    autumn:  { w: 40, h: 50, cw: 17, ch: 14, cy: 18, n: 18, r0: 4, r1: 6.5, tw: 6, roots: 2, pal: 'autumn' },
    round:   { w: 30, h: 40, cw: 12, ch: 11, cy: 14, n: 11, r0: 3.5, r1: 5.5, tw: 4, roots: 1, pal: 'round' },
    fruit:   { w: 32, h: 42, cw: 13, ch: 11, cy: 15, n: 12, r0: 3.5, r1: 6, tw: 5, roots: 1, pal: 'round', fruit: ['#ff9a7a', '#d6312b', '#8a1f24'] },
    lime:    { w: 30, h: 42, cw: 11, ch: 13, cy: 16, n: 11, r0: 3.5, r1: 5.5, tw: 4, roots: 1, pal: 'lime' },
    blossom: { w: 34, h: 44, cw: 14, ch: 12, cy: 16, n: 13, r0: 4, r1: 6, tw: 5, roots: 1, pal: 'blossom', petals: true },
    pine:    { w: 28, h: 50, pine: 4, tw: 4, pal: 'pine' },
    pineB:   { w: 34, h: 60, pine: 5, tw: 5, pal: 'pine' },
  };
  const treeCache = new Map();
  function makeTree(kind, v){
    const key = kind + ':' + v; if (treeCache.has(key)) return treeCache.get(key);
    const S = TREES[kind], R = rnd(v * 977 + kind.charCodeAt(0) * 131 + kind.length), w = S.w, h = S.h, ax = w >> 1, ay = h - 3, lp = LEAF[S.pal];
    const trunk = Pix(w, h), can = Pix(w, h), own = new Int16Array(w * h).fill(-1), lay = [];
    const top = S.pine ? h - 15 : Math.round(S.cy + S.ch * .35);
    for (let y = top; y <= ay; y++){
      const fl = Math.max(0, y - (ay - 4)), half = S.tw / 2 + fl * .7;
      for (let x = Math.floor(ax - half); x < Math.ceil(ax + half); x++){
        const u = (x + .5 - (ax - half)) / (2 * half);
        let k = u < .3 ? 3 : u < .72 ? 2 : 1;
        if (hash(x, (y + (x & 1) * 2) >> 2, v) < .24) k = Math.max(1, k - 1);       // sulcos da casca
        if (k === 3 && hash(x, y, v + 5) < .14) k = 4;
        trunk.set(x, y, BARK[k]);
      }
    }
    for (let i = 0; i < (S.roots || 1) * 2; i++){                                    // raízes aparentes
      const dir = i % 2 ? 1 : -1; let x = ax + dir * Math.ceil(S.tw / 2 + 1) - (dir < 0 ? 1 : 0), y = ay - 1 - Math.floor(R() * 2);
      for (let j = 0, n = 2 + Math.floor(R() * ((S.roots || 1) + 2)); j < n; j++){ trunk.set(x, y, BARK[3]); trunk.set(x, y + 1, BARK[1]); x += dir; if (R() < .45) y++; if (y > ay + 1) y = ay + 1; }
    }
    if (!S.pine) for (let i = 0; i < 3; i++){                                          // galhos entrando na copa
      let x = ax + (R() - .5) * 2, y = top + 2; const dx = (i === 0 ? -1 : i === 1 ? 1 : (R() < .5 ? -1 : 1)) * (.7 + R() * .6);
      for (let j = 0, n = 4 + R() * 5; j < n; j++){ x += dx; y -= .75; trunk.set(x, y, BARK[2]); trunk.set(x, y + 1, BARK[1]); }
    }
    outline(trunk);
    if (S.pine){
      const tiers = S.pine, top0 = 2, bot = h - 13, th = (bot - top0) / tiers;
      for (let k = 0; k < tiers; k++){
        const y0 = top0 + k * th * .86, y1 = y0 + th * 1.5, half = 3 + (k + 1) / tiers * (w / 2 - 3);
        for (let y = Math.floor(y0); y < y1; y++){
          const f = (y - y0) / (y1 - y0), hw = 1 + f * half;
          for (let x = Math.round(ax - hw); x <= Math.round(ax + hw); x++){
            const u = (x - ax) / hw;
            if (f > .82 && (x + y + k) % 3 === 0) continue;                             // ponta serrilhada
            if (Math.abs(u) > .8 && hash(x, y, k + v) < .45) continue;
            const l = .66 - u * .38 - f * .4 + (hash(x >> 1, y, k * 7 + v) - .5) * .3;
            can.set(x, y, lp[clamp(Math.floor(l * 4.2 + bay(x, y) * .8 - .2), 0, 4)]); own[y * w + x] = k;
          }
        }
        lay[k] = k === 0 ? 2 : k === 1 ? 1 : 0;
      }
    } else {
      const cx = ax, cy = S.cy, list = [{ x: cx, y: cy + 1, r: Math.min(S.cw, S.ch) * .85 }], more = [];
      for (let i = 0; i < S.n; i++){ const a = R() * 6.283, rr = Math.sqrt(R()), r = S.r0 + R() * (S.r1 - S.r0); more.push({ x: cx + Math.cos(a) * rr * (S.cw - r * .7), y: cy + Math.sin(a) * rr * (S.ch - r * .7), r }); }
      more.sort((a, b) => a.y - b.y); list.push(...more);
      list.forEach((p, pi) => {
        const x0 = Math.floor(p.x - p.r - 2), x1 = Math.ceil(p.x + p.r + 2), y0 = Math.floor(p.y - p.r - 2), y1 = Math.ceil(p.y + p.r + 2);
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const dx = (x + .5 - p.x) / p.r, dy = (y + .5 - p.y) / p.r, d2 = dx * dx + dy * dy;
          if (d2 > 1){ if (pi && d2 < 1.32 && dy < .25 && own[y * w + x] >= 0) can.set(x, y, lp[0]); continue; }   // sombra entre as camadas da copa
          if (d2 > .7 && hash(x, y, v * 13 + pi) < .4) continue;                                                     // borda recortada de folhas
          let l = .58 - (dx * .5 + dy * .8) * .42 + (1 - d2) * .22 - ((y - cy) / S.ch) * .16;
          l += (hash(x >> 1, y >> 1, v * 7 + pi) - .5) * .34 + (hash(x, y, v + 3) - .5) * .12;
          can.set(x, y, lp[clamp(Math.floor(l * 4.2 + bay(x, y) * .8 - .3), 0, 4)]); own[y * w + x] = pi;
        }
        lay[pi] = p.y < cy - S.ch * .3 ? 2 : p.y < cy + S.ch * .15 ? 1 : 0;
      });
      if (S.fruit){ const fc = pal(S.fruit); for (let i = 0; i < 10; i++){ const p = list[1 + Math.floor(R() * (list.length - 1))], fx = Math.round(p.x + (R() - .6) * p.r), fy = Math.round(p.y + (R() - .6) * p.r);
        if (own[fy * w + fx] < 0 || own[(fy + 1) * w + fx + 1] < 0) continue; can.set(fx, fy, fc[0]); can.set(fx + 1, fy, fc[1]); can.set(fx, fy + 1, fc[1]); can.set(fx + 1, fy + 1, fc[2]); } }
      if (S.petals){ const pc = pal(['#ffffff', '#ffe6ef']); for (let i = 0; i < 26; i++){ const x = Math.floor(R() * w), y = Math.floor(R() * h); if (own[y * w + x] >= 0 && can.get(x, y) !== lp[0]) can.set(x, y, pc[i & 1]); } }
    }
    outline(can);
    const L1 = Pix(w, h), L2 = Pix(w, h);
    for (let i = 0; i < w * h; i++){
      if (!can.d[i]) continue; let o = own[i];
      if (o < 0) o = [i - 1, i + 1, i - w, i + w].map(j => j >= 0 && j < w * h ? own[j] : -1).find(z => z >= 0) ?? -1;
      const lv = o >= 0 ? lay[o] : 0; if (lv >= 1) L1.d[i] = can.d[i]; if (lv >= 2) L2.d[i] = can.d[i];
    }
    const T = { kind, w, h, ax, ay, trunk: toCnv(trunk), layers: [toCnv(can), toCnv(L1), toCnv(L2)], cw: S.cw || w * .42, cy: S.cy || h * .4, top: 2, leaf: LEAF_HEX[S.pal] };
    treeCache.set(key, T); return T;
  }

  // ----- Plants / Grass: cada planta é uma lista de pixels; os quadros entortam o topo (vento) mantendo a base presa
  function bake(sp, amps){
    const pad = 4, W = sp.w + pad * 2;
    return { ax: sp.ax + pad, ay: sp.ay, w: W, h: sp.h, f: amps.map(a => { const p = Pix(W, sp.h); for (const q of sp.px){ const k = Math.pow(clamp((sp.ay - q.y) / Math.max(1, sp.ay), 0, 1), 1.3); p.set(q.x + pad + (typeof a === 'function' ? a(q, k) : Math.round(a * k)), q.y, q.c); } return toCnv(p); }) };
  }
  const SWAY = [-1, 0, 1, -3, 3];                               // 0..2 vento, 3..4 planta empurrada pelo jogador
  const FLOWERS = [['#ffffff', '#fdbe53'], ['#fdbe53', '#e38628'], ['#f6a6c8', '#ffffff'], ['#8fb8ff', '#ffffff'], ['#ef5a4a', '#fdd27a'], ['#c99bf0', '#fff3a0']];
  const FERN = pal(['#1f4a34', '#2f6b45', '#3f8a52', '#62ad6a', '#8fd08a']);
  const SPRITES = {
    tuft(v){ const R = rnd(v * 53 + 1), px = [], n = 4 + (R() * 3 | 0);
      for (let i = 0; i < n; i++){ const bx = 1 + i * 6 / n + R(), hg = 3 + (R() * 4 | 0), lean = (R() - .5) * 2.2;
        for (let y = 0; y < hg; y++) px.push({ x: Math.round(bx + lean * y / hg), y: 7 - y, c: y === hg - 1 ? GR[7] : y < 1 ? GR[2] : (i & 1 ? GR[3] : GR[4]) }); }
      return { px, w: 9, h: 8, ax: 4, ay: 7 }; },
    flower(v){ const R = rnd(v * 71 + 3), [pc, cc] = FLOWERS[v % FLOWERS.length].map(col), st = 3 + (R() * 3 | 0), px = [], cx = 3, hy = 8 - st;
      for (let y = 0; y < st; y++) px.push({ x: cx, y: 8 - y, c: GR[2] });
      px.push({ x: cx - 1, y: 7, c: GR[4] }, { x: cx + 1, y: 6, c: GR[3] }, { x: cx - 1, y: 8, c: GR[3] });
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) px.push({ x: cx + dx, y: hy + dy, c: pc });
      if (R() < .5) px.push({ x: cx - 1, y: hy - 1, c: pc }, { x: cx + 1, y: hy + 1, c: pc });
      px.push({ x: cx, y: hy, c: cc });
      return { px, w: 7, h: 9, ax: 3, ay: 8 }; },
    lupine(v){ const px = [], c = pal(v % 2 ? ['#9a6ad8', '#c8a0f0', '#6a40a8'] : ['#e070a0', '#f6a6c8', '#a83f6a']);
      for (let y = 0; y < 11; y++) px.push({ x: 3, y: 12 - y, c: GR[2] });
      for (let y = 1; y < 8; y++){ const wdt = y < 2 ? 0 : y < 5 ? 1 : 1; for (let x = -wdt; x <= wdt; x++) px.push({ x: 3 + x, y, c: (x + y) % 3 === 0 ? c[2] : x < 0 ? c[1] : c[0] }); }
      px.push({ x: 2, y: 11, c: GR[4] }, { x: 1, y: 10, c: GR[4] }, { x: 4, y: 10, c: GR[3] }, { x: 5, y: 9, c: GR[3] });
      return { px, w: 7, h: 13, ax: 3, ay: 12 }; },
    fern(v){ const R = rnd(v * 29 + 5), px = [], n = 5;
      for (let i = 0; i < n; i++){ const ang = -Math.PI / 2 + (i - (n - 1) / 2) * .58 + (R() - .5) * .2, len = 6 + R() * 3;
        for (let s = 0; s < len; s++){ const x = 7 + Math.cos(ang) * s * 1.15, y = 11 + Math.sin(ang) * s * .9 + s * s * .07;
          px.push({ x: Math.round(x), y: Math.round(y), c: FERN[2] });
          if (s % 2 === 1 && s < len - 1){ const nx = -Math.sin(ang), ny = Math.cos(ang); px.push({ x: Math.round(x + nx), y: Math.round(y + ny), c: FERN[1] }, { x: Math.round(x - nx), y: Math.round(y - ny), c: FERN[s > len * .6 ? 4 : 3] }); } } }
      return { px, w: 15, h: 13, ax: 7, ay: 12 }; },
    tropical(v){ const R = rnd(v * 43 + 2), px = [], c = pal(['#1f5a3a', '#2f7a46', '#46a054', '#70c46a', '#a6e28a']), n = 4 + (v & 1);
      for (let i = 0; i < n; i++){ const ang = -Math.PI / 2 + (i - (n - 1) / 2) * .62, len = 7 + R() * 3, dx = Math.cos(ang), dy = Math.sin(ang);
        for (let s = 0; s < len; s++){ const wdt = Math.sin((s + 1) / (len + 1) * Math.PI) * 2.4, bx = 8 + dx * s, by = 13 + dy * s * .85 + s * s * .05;
          for (let o = -Math.ceil(wdt); o <= Math.ceil(wdt); o++){ if (Math.abs(o) > wdt) continue; const x = bx - dy * o, y = by + dx * o * .8;
            px.push({ x: Math.round(x), y: Math.round(y), c: o === 0 ? c[1] : o < 0 ? (Math.abs(o) > wdt - 1 ? c[3] : c[2]) : (s > len * .6 ? c[4] : c[3]) }); } } }
      for (let y = 10; y < 14; y++) px.push({ x: 8, y, c: c[0] });
      return { px, w: 17, h: 15, ax: 8, ay: 14 }; },
    reed(v){ const R = rnd(v * 61 + 4), px = [], br = pal(['#5a3428', '#8a5a34', '#a8743e']);
      for (let i = 0; i < 3; i++){ const bx = 2 + i * 2.5 + R(), hg = 9 + (R() * 5 | 0), lean = (R() - .5) * 2;
        for (let y = 0; y < hg; y++) px.push({ x: Math.round(bx + lean * y / hg), y: 15 - y, c: y > hg - 2 ? GR[5] : GR[i === 1 ? 3 : 2] });
        if (i !== 1){ const tx = Math.round(bx + lean * .8); for (let y = 0; y < 4; y++){ px.push({ x: tx, y: 15 - hg + 1 + y, c: y === 0 ? br[2] : br[1] }); px.push({ x: tx + 1, y: 15 - hg + 1 + y, c: br[0] }); } } }
      for (let i = 0; i < 2; i++){ const lx = 3 + i * 4; for (let y = 0; y < 6; y++) px.push({ x: lx + (i ? y >> 1 : -(y >> 1)), y: 15 - y, c: GR[4] }); }
      return { px, w: 11, h: 16, ax: 5, ay: 15 }; },
    tall(v){                                                              // grama alta de encontro (16 px + 6 px acima do tile)
      const R = rnd(v * 97 + 11), px = [];
      const rows = [{ y: 13, n: 7, h0: 8, h1: 12, back: true }, { y: 21, n: 8, h0: 8, h1: 12 }];
      for (const r of rows) for (let i = 0; i < r.n; i++){
        const bx = (i + .5) * 16 / r.n + (R() - .5) * 1.4, hg = r.h0 + (R() * (r.h1 - r.h0 + 1) | 0), lean = (R() - .5) * 3, wide = R() < .55;
        for (let y = 0; y < hg; y++){ const f = y / hg, x = bx + lean * f * f, c = y >= hg - 2 ? TG[r.back ? 4 : 6] : f > .55 ? TG[r.back ? 3 : 5] : f > .2 ? TG[r.back ? 2 : 4] : TG[r.back ? 1 : 3];
          px.push({ x: Math.round(x), y: r.y - y, c, front: !r.back }); if (wide && y < hg - 3) px.push({ x: Math.round(x) + 1, y: r.y - y, c: TG[r.back ? 1 : 2], front: !r.back }); }
      }
      return { px, w: 16, h: 22, ax: 8, ay: 21 };
    },
  };
  const plantCache = new Map();
  function plant(kind, v){
    const key = kind + v; if (plantCache.has(key)) return plantCache.get(key);
    const sp = SPRITES[kind](v); let P;
    if (kind === 'tall'){
      const part = (q, k) => Math.round(Math.sign(q.x - 7.5) * 3 * k);
      const amps = [-1, 0, 1, part, -2, 2];
      P = bake(sp, amps); P.front = bake({ ...sp, px: sp.px.filter(q => q.front) }, amps).f;
    } else P = bake(sp, SWAY);
    plantCache.set(key, P); return P;
  }

  // ----- arbustos e pedras (sólidos), carimbos pequenos (cogumelos, folhas, galhos)
  const bushCache = new Map();
  function bush(v){
    if (bushCache.has(v)) return bushCache.get(v);
    const R = rnd(v * 19 + 77), w = 22, h = 17, p = Pix(w, h), lp = LEAF[['round', 'oak', 'deep', 'lime'][v % 4]], cx = 11, cy = 10, list = [{ x: cx, y: cy, r: 6 }];
    for (let i = 0; i < 6; i++) list.push({ x: cx + (R() - .5) * 11, y: cy + (R() - .6) * 5, r: 3 + R() * 2 });
    list.slice(1).sort((a, b) => a.y - b.y);
    list.forEach((q, qi) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){ const dx = (x + .5 - q.x) / q.r, dy = (y + .5 - q.y) / q.r, d2 = dx * dx + dy * dy; if (d2 > 1 || (d2 > .72 && hash(x, y, v + qi) < .4)) continue;
      const l = .55 - (dx * .5 + dy * .8) * .4 + (1 - d2) * .2 + (hash(x >> 1, y >> 1, v + qi) - .5) * .3; p.set(x, y, lp[clamp(Math.floor(l * 4.2 + bay(x, y) * .8 - .3), 0, 4)]); } });
    const fl = v % 3 === 1 ? pal(['#ef5a4a', '#ffffff']) : v % 3 === 2 ? pal(['#fdbe53', '#ffffff']) : null;
    if (fl) for (let i = 0; i < 6; i++){ const x = 4 + (R() * 14 | 0), y = 5 + (R() * 8 | 0); if (p.get(x, y) && p.get(x + 1, y)){ p.set(x, y, fl[1]); p.set(x + 1, y, fl[0]); } }
    outline(p); const B = { img: toCnv(p), w, h, ax: 11, ay: 15 }; bushCache.set(v, B); return B;
  }
  const rockCache = new Map();
  function rock(v, big){
    const key = v + (big ? 'b' : ''); if (rockCache.has(key)) return rockCache.get(key);
    const w = big ? 22 : 16, h = big ? 18 : 13, R = rnd(v * 31 + 5), p = Pix(w, h), cx = w / 2, cy = h * .56, rx = w / 2 - 1.3, ry = h / 2 - 1.2, MOSS = pal(['#4f964b', '#74b85f', '#a5dc80']);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){
      const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry; let d = dx * dx + dy * dy + (hash(x >> 1, y >> 1, v) - .5) * .3; if (d > 1) continue;
      let l = .52 - (dx * .5 + dy * .9) * .45 + (hash(x, y, v + 1) - .5) * .18 + (dy < -.3 ? .14 : 0);
      if (big && Math.abs(dx + .15) < .05) l -= .3;                                                  // fenda entre dois blocos
      p.set(x, y, ROCK[clamp(Math.floor(l * 4.2 + bay(x, y) * .8 - .3), 0, 4)]);
    }
    for (let k = 0; k < (big ? 2 : 1); k++){ let x = cx + (R() - .5) * w * .5, y = 2 + R() * 3; for (let j = 0, n = 4 + R() * 4; j < n; j++){ if (p.get(x, y)){ p.set(x, y, ROCK[0]); p.set(x + 1, y, ROCK[3]); } y++; x += R() < .5 ? -1 : 1 * (R() < .5 ? 1 : 0); } }   // rachaduras
    if (R() < .55) for (let x = 0; x < w; x++) for (let y = 0; y < h * .45; y++){ if (p.get(x, y) && !p.get(x, y - 1) && hash(x, y, v + 9) < .7){ p.set(x, y, MOSS[1]); if (hash(x, 0, v) < .5) p.set(x, y + 1, MOSS[0]); if (hash(x, 1, v) < .3) p.set(x, y, MOSS[2]); } }
    outline(p); const r = { img: toCnv(p), w, h, ax: w >> 1, ay: h - 2 }; rockCache.set(key, r); return r;
  }
  // carimbos em texto: cada letra é uma cor
  const STAMP = {
    mushR: { k: { r: '#d6312b', R: '#8a1f24', w: '#ffffff', s: '#f0e2c8', S: '#c9b48e', o: OUT }, rows: ['.ooo.', 'orwro', 'orrwRo', 'oRRRo', '.oso.', '.oSo.'] },
    mushB: { k: { r: '#b07a4a', R: '#7a4d2e', w: '#e8c690', s: '#f0e2c8', S: '#c9b48e', o: OUT }, rows: ['.ooo.', 'owrro', 'orrRo', '.oso.', '.oSo.'] },
    mushG: { k: { r: '#5ad8e8', R: '#2a8aa8', w: '#e8fbff', s: '#d8f0f0', S: '#9ac8c8', o: OUT }, rows: ['.oo.', 'owro', 'oRRo', '.os.', '.oS.'] },
    leafO: { k: { a: '#e0862f', b: '#b5523b' }, rows: ['aa', '.b'] },
    leafY: { k: { a: '#f2c94a', b: '#c99a2a' }, rows: ['.a', 'ab'] },
    leafR: { k: { a: '#d6503b', b: '#8a2f24' }, rows: ['ab', 'a.'] },
    twig: { k: { a: '#7b4d3e', b: '#5a3428' }, rows: ['a...', '.ab.', '...b'] },
    twig2: { k: { a: '#97695a', b: '#5a3428' }, rows: ['.a..a', 'a.bb.', '....b'] },
    pebble: { k: { a: '#d2d0d8', b: '#8a8792' }, rows: ['ab', 'bb'] },
    pebble2: { k: { a: '#e2c38a', b: '#94693f' }, rows: ['.a.', 'abb'] },
    clover: { k: { a: '#5aa34f', b: '#93d173', c: '#3f8146' }, rows: ['.b.b', 'bacb', '.ca.'] },
    daisy: { k: { a: '#ffffff', b: '#fdbe53' }, rows: ['.a.', 'aba', '.a.'] },
    stump: { k: { o: OUT, a: '#c4a070', b: '#97695a', c: '#7b4d3e', d: '#5a3428', r: '#aa7d52' }, rows: ['..oooooo..', '.oaarraao.', 'oarabbaraо'.replace('о', 'o'), 'oaraabarao', '.oaarraao.', 'ocbcbcccdo', 'ocbcbccddo', 'ocbbcccddo', 'odcccdddo.', '.oooooooo.'] },
    log: { k: { o: OUT, a: '#c4a070', r: '#aa7d52', b: '#97695a', c: '#7b4d3e', d: '#5a3428', g: '#5aa34f' }, rows: ['.ooooooooooooooooo..', 'obbbbcbbbbgbbcbbbooo', 'obcccccbcccggcccboaao', 'occcdcccccdcccccoarao', 'occdddcccddccdcdoaaao', 'odddddddddddddddd.oo.', '.oooooooooooooooo....'] },
  };
  function stamp(c, name, x, y){
    const S = STAMP[name]; S.rows.forEach((row, j) => { for (let i = 0; i < row.length; i++){ const ch = row[i]; if (ch === '.' || !S.k[ch]) continue; c.fillStyle = S.k[ch]; c.fillRect(x + i, y + j, 1, 1); } });
  }

  // ----- vento: rajadas que atravessam o mapa (o mesmo para árvores, grama e flores)
  const wind = (x, y, t) => .58 * Math.sin(t * 1.25 - x * .011 - y * .005) + .42 * Math.sin(t * .43 + x * .0037 + 1.7);
  const swayF = (x, y, t) => { const w = wind(x, y, Math.floor(t * 8) / 8); return w > .38 ? 2 : w < -.38 ? 0 : 1; };   // 8 FPS

  // ----- Environment: chão estático da cena (grama com tons, terra, sombras, bordas de calçada, penhasco)
  function buildGround(Z, IMG, blit){
    const W = Z.w * TS, H = Z.h * TS, w = Z.w, cv = cnv(W, H), c = cv.getContext('2d');
    const sh = new Float32Array(W * H);
    const shade = (cx, cy, rx, ry, a) => { for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(H, cy + ry); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(W, cx + rx); x++){ const dx = (x - cx) / rx, dy = (y - cy) / ry, d = dx * dx + dy * dy; if (d < 1){ const v = a * Math.min(1, (1 - d) * 2.2); if (v > sh[y * W + x]) sh[y * W + x] = v; } } };
    for (const tr of Z.trees){ const T = makeTree(tr.k, tr.v); shade(tr.px + 5, tr.py - 1, T.cw * 1.05, T.cw * .5, .62); }
    for (const b of Z.bushes || []) shade(b.px + 3, b.py, 10, 4, .5);
    for (const r of Z.rocks || []) shade(r.px + 3, r.py, r.big ? 12 : 9, 4, .55);
    for (const s of Z.shadeRects || []) for (let y = s[1]; y < s[1] + s[3]; y++) for (let x = s[0]; x < s[0] + s[2]; x++) if (x >= 0 && y >= 0 && x < W && y < H){ const v = s[4] * (1 - (y - s[1]) / s[3] * .5); if (v > sh[y * W + x]) sh[y * W + x] = v; }
    const bil = (A, fx, fy, out = 0) => { const x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0, g = (x, y) => x >= 0 && y >= 0 && x < Z.w && y < Z.h ? (A[y * w + x] ? 1 : 0) : out; return (g(x0, y0) * (1 - u) + g(x0 + 1, y0) * u) * (1 - v) + (g(x0, y0 + 1) * (1 - u) + g(x0 + 1, y0 + 1) * u) * v; };
    const dirtAt = (fx, fy) => { const x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0, g = (x, y) => (x >= 0 && y >= 0 && x < Z.w && y < Z.h && Z.dirt[y * w + x]) ? 1 : 0; return (g(x0, y0) * (1 - u) + g(x0 + 1, y0) * u) * (1 - v) + (g(x0, y0 + 1) * (1 - u) + g(x0 + 1, y0 + 1) * u) * v; };
    const id = c.createImageData(W, H), d32 = new Uint32Array(id.data.buffer);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
      const tx = x >> 4, ty = y >> 4, ti = ty * w + tx, k = Z.kind[ti], i = y * W + x;
      if (Z.pave && Z.pave[ti]) continue;
      const n = fbm(x / 26, y / 26, 3), m = fbm(x / 7, y / 7, 9), s = sh[i] + (Z.forest ? bil(Z.forest, x / 16 - .5, y / 16 - .5, 1) * .5 * (.8 + n * .4) : 0) + (Z.dark ? Z.dark : 0);
      const dv = Z.dirt ? dirtAt(x / 16 - .5, y / 16 - .5) : 0;
      if (dv > .5 + (m - .5) * .55 && !(Z.water && Z.water[ti])){
        let t = 3 + (n - .5) * 1.8 + (m - .5) * 1.2 - s * 2.2 + (bay(x, y) - .5) * .9 - (dv < .62 ? .8 : 0);
        d32[i] = DIRT[clamp(Math.round(t), 0, 5)];
        if (hash(x, y, 21) < .018){ d32[i] = DIRT[5]; if (y + 1 < H) d32[i + W] = DIRT[0]; }
        continue;
      }
      if (k === 1){ const t = 1.4 + (n - .5) * 1.6 + (bay(x, y) - .5) * 1.1 - s * 1.2; d32[i] = TG[clamp(Math.round(t), 0, 3)]; continue; }
      let t = 5 + (n - .5) * 2.4 + (m - .5) * .9 - s * 3 + (bay(x, y) - .5) * .8;
      if (dv > .25) t -= (dv - .25) * 2;
      let g = clamp(Math.round(t), 0, 7);
      if (hash(x, y, 1) < .022 && y > 0){ g = Math.max(0, g - 2); }          // fiapos de grama
      else if (hash(x, y + 1, 1) < .022) g = Math.min(7, g + 1);
      d32[i] = GR[g];
    }
    c.putImageData(id, 0, 0);
    // calçadas do Kenney com bordas de grama, rachaduras e musgo
    if (Z.pave) for (let ty = 0; ty < Z.h; ty++) for (let tx = 0; tx < Z.w; tx++){
      const ti = ty * w + tx; if (!Z.pave[ti]) continue; const X = tx * TS, Y = ty * TS, t = Z.g[ti];
      c.drawImage(IMG[t[0]], t[1] * TS, t[2] * TS, TS, TS, X, Y, TS, TS);
      const grassAt = (x, y) => x >= 0 && y >= 0 && x < Z.w && y < Z.h && !Z.pave[y * w + x] && !Z.water[y * w + x];
      if (hash(tx, ty, 61) < .16){ c.fillStyle = '#8b9bb4'; let x = X + 3 + (hash(tx, ty, 62) * 9 | 0), y = Y + 3; for (let j = 0; j < 6; j++){ c.fillRect(x, y, 1, 1); y++; if (hash(tx + j, ty, 63) < .5) x++; } }
      if (hash(tx, ty, 64) < .25){ c.fillStyle = '#7cab5a'; c.fillRect(X + (hash(tx, ty, 65) < .5 ? 0 : 15), Y + 4 + (hash(tx, ty, 66) * 8 | 0), 1, 2); }
      c.fillStyle = 'rgba(63,38,49,.18)';
      if (grassAt(tx, ty - 1)) c.fillRect(X, Y, TS, 2);
      if (grassAt(tx - 1, ty)) c.fillRect(X, Y, 1, TS);
      const edge = (horiz, fx, fy, dir) => { for (let k = 0; k < TS; k++){ const h0 = hash(fx + k, fy, 70 + dir); if (h0 < .42) continue; const len = h0 > .85 ? 3 : h0 > .65 ? 2 : 1;
        for (let j = 0; j < len; j++){ c.fillStyle = j === len - 1 ? '#a5dc80' : '#74b85f'; if (horiz) c.fillRect(fx + k, fy + (dir > 0 ? j : -j), 1, 1); else c.fillRect(fx + (dir > 0 ? j : -j), fy + k, 1, 1); } } };
      if (grassAt(tx, ty - 1)) edge(true, X, Y, 1);
      if (grassAt(tx, ty + 1)) edge(true, X, Y + TS - 1, -1);
      if (grassAt(tx - 1, ty)) edge(false, X, Y, 1);
      if (grassAt(tx + 1, ty)) edge(false, X + TS - 1, Y, -1);
    }
    if (Z.cliff) cliff(c, Z);
    // pequenos detalhes no chão: flores rasteiras, trevos, pedrinhas, folhas caídas, galhos, cogumelos
    const free = (tx, ty) => tx >= 0 && ty >= 0 && tx < Z.w && ty < Z.h && !Z.solid[ty * w + tx] && !Z.kind[ty * w + tx] && !(Z.pave && Z.pave[ty * w + tx]) && !(Z.water && Z.water[ty * w + tx]);
    for (let ty = 0; ty < Z.h; ty++) for (let tx = 0; tx < Z.w; tx++){
      const X = tx * TS, Y = ty * TS, fo = Z.forest && Z.forest[ty * w + tx], dirt = Z.dirt && Z.dirt[ty * w + tx];
      if (!free(tx, ty) && !fo) continue;
      for (let j = 0; j < 3; j++){
        const h0 = hash(tx, ty, 90 + j), px = X + 2 + (hash(tx, ty, 95 + j) * 11 | 0), py = Y + 2 + (hash(tx, ty, 99 + j) * 11 | 0);
        if (dirt){ if (h0 < .25) stamp(c, hash(tx, ty, j) < .5 ? 'pebble2' : 'pebble', px, py); else if (h0 < .3) stamp(c, 'twig', px, py); continue; }
        if (fo){ if (h0 < .1) stamp(c, ['leafO', 'leafY', 'leafR'][j], px, py); else if (h0 < .16) stamp(c, 'twig2', px, py); else if (h0 < .2 && Z.forestShrooms) stamp(c, hash(tx, ty, 7) < .6 ? 'mushB' : 'mushR', px, py); continue; }
        if (h0 < .045) stamp(c, 'daisy', px, py);
        else if (h0 < .08) stamp(c, 'clover', px, py);
        else if (h0 < .1) stamp(c, 'pebble', px, py);
        else if (h0 < .115 && Z.leaves) stamp(c, ['leafO', 'leafY', 'leafR'][j], px, py);
        else if (h0 < .125) stamp(c, 'twig', px, py);
      }
    }
    for (const s of Z.stamps || []) stamp(c, s[0], s[1], s[2]);
    // objetos do Kenney (prédios, cercas, postes, placas)
    for (const [shn, cc, rr, x, y] of Z.obj) blit(c, shn, cc, rr, x * TS, y * TS);
    // trepadeiras subindo nos mourões da cerca e nas laterais dos prédios
    for (const v of Z.vines || []){ let x = v[0], y = v[1]; for (let j = 0; j < v[2]; j++){ c.fillStyle = j % 3 === 0 ? '#93d173' : '#4f964b'; c.fillRect(x, y, 1, 1); if (j % 3 === 1){ c.fillStyle = '#74b85f'; c.fillRect(x + (j & 2 ? 1 : -1), y, 1, 1); } y--; if (hash(x, y, 5) < .3) x += hash(x, y, 6) < .5 ? 1 : -1; } }
    return cv;
  }
  // penhasco de rocha com blocos sombreados, borda de grama em cima e trepadeiras penduradas
  function cliff(c, Z){
    const w = Z.w, isC = (tx, ty) => tx >= 0 && ty >= 0 && tx < Z.w && ty < Z.h && Z.cliff[ty * w + tx];
    for (let ty = 0; ty < Z.h; ty++) for (let tx = 0; tx < Z.w; tx++){
      if (!isC(tx, ty)) continue;
      const top = !isC(tx, ty - 1), bot = !isC(tx, ty + 1);
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++){
        const X = tx * TS + x, Y = ty * TS + y, row = Math.floor((Y + 2) / 7), off = hash(row, 0, 3) * 13, bw = 8 + (hash(Math.floor((X + off) / 11), row, 9) * 6 | 0), cell = Math.floor((X + off) / bw), u = ((X + off) % bw) / bw, v = ((Y + 2) % 7) / 7 + (hash(cell, row, 12) - .5) * .25;
        let l = .55 - (u - .5) * .5 - (v - .5) * .6 + (hash(cell, row, 4) - .5) * .35 + (hash(X, Y, 8) - .5) * .12;
        if ((u < .1 && hash(cell, Y, 13) < .8) || v > .9) l = .08;
        let k = clamp(Math.floor(l * 4.2 + bay(X, Y) * .8 - .3), 0, 4);
        if (top && y < 4){ const edge = 2 + (hash(X, 0, 11) * 3 | 0); if (y < edge){ c.fillStyle = y === edge - 1 ? '#3f8146' : y === 0 ? '#a5dc80' : '#74b85f'; c.fillRect(X, Y, 1, 1); continue; } if (y === edge) k = 0; }
        if (bot && y > 12) k = Math.min(k, 1);
        c.fillStyle = ['#4a2f26', '#6b4632', '#8c6142', '#aa7d52', '#c79c68'][k]; c.fillRect(X, Y, 1, 1);
      }
      if (top && hash(tx, ty, 31) < .6){ let x = tx * TS + 2 + (hash(tx, ty, 32) * 12 | 0); const n = 6 + (hash(tx, ty, 33) * 22 | 0);
        for (let j = 0; j < n; j++){ const y = ty * TS + 3 + j; c.fillStyle = j % 4 === 3 ? '#93d173' : '#3f8a52'; c.fillRect(x, y, 1, 1); if (j % 4 === 1){ c.fillStyle = '#62ad6a'; c.fillRect(x + (j & 4 ? 1 : -1), y, 1, 1); } if (hash(x, y, 34) < .2) x += hash(x, y, 35) < .5 ? 1 : -1; } }
      if (bot){ c.fillStyle = 'rgba(30,20,30,.35)'; c.fillRect(tx * TS, (ty + 1) * TS, TS, 3); }
    }
  }

  // ----- Water: lagos com profundidade em faixas, margem de terra, espuma, brilhos que correm e vitórias-régias.
  // Cada lago vira 8 quadros pré-desenhados (6 FPS). Cachoeiras têm 6 quadros próprios.
  function buildWater(Z){
    const w = Z.w, bodies = [], seen = new Uint8Array(Z.w * Z.h), isW = (tx, ty) => tx >= 0 && ty >= 0 && tx < Z.w && ty < Z.h && Z.water[ty * w + tx] === 1;
    for (let i = 0; i < Z.w * Z.h; i++){
      if (Z.water[i] !== 1 || seen[i]) continue;
      const q = [i]; seen[i] = 1; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      while (q.length){ const j = q.pop(), tx = j % w, ty = (j / w) | 0; x0 = Math.min(x0, tx); y0 = Math.min(y0, ty); x1 = Math.max(x1, tx); y1 = Math.max(y1, ty);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){ const nx = tx + dx, ny = ty + dy; if (isW(nx, ny) && !seen[ny * w + nx]){ seen[ny * w + nx] = 1; q.push(ny * w + nx); } } }
      const BX = x0 * TS, BY = y0 * TS, BW = (x1 - x0 + 1) * TS, BH = (y1 - y0 + 1) * TS;
      // distância até a margem (chanfro 3-4)
      const dist = new Float32Array(BW * BH);
      // máscara suavizada (cantos arredondados e margem irregular) antes de medir a distância
      const raw = new Float32Array(BW * BH), tmp = new Float32Array(BW * BH), RB = 9;
      for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) raw[y * BW + x] = isW((BX + x) >> 4, (BY + y) >> 4) ? 1 : 0;
      for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++){ let a = 0; for (let k = -RB; k <= RB; k++){ const xx = x + k; a += xx < 0 || xx >= BW ? (isW((BX + xx) >> 4, (BY + y) >> 4) ? 1 : 0) : raw[y * BW + xx]; } tmp[y * BW + x] = a / (RB * 2 + 1); }
      for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++){ let a = 0; for (let k = -RB; k <= RB; k++){ const yy = y + k; a += yy < 0 || yy >= BH ? (isW((BX + x) >> 4, (BY + yy) >> 4) ? 1 : 0) : tmp[yy * BW + x]; } a /= RB * 2 + 1;
        dist[y * BW + x] = raw[y * BW + x] && a > .5 + (vn((BX + x) / 9, (BY + y) / 9, 8) - .5) * .35 ? 1e4 : 0; }
      const D = (x, y) => x < 0 || y < 0 || x >= BW || y >= BH ? 0 : dist[y * BW + x];
      for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++){ const i2 = y * BW + x; if (!dist[i2]) continue; dist[i2] = Math.min(dist[i2], D(x - 1, y) + 3, D(x, y - 1) + 3, D(x - 1, y - 1) + 4, D(x + 1, y - 1) + 4); }
      for (let y = BH - 1; y >= 0; y--) for (let x = BW - 1; x >= 0; x--){ const i2 = y * BW + x; if (!dist[i2]) continue; dist[i2] = Math.min(dist[i2], D(x + 1, y) + 3, D(x, y + 1) + 3, D(x + 1, y + 1) + 4, D(x - 1, y + 1) + 4); }
      const northDist = (x, y) => { for (let k = 1; k <= 7; k++) if (D(x, y - k) === 0) return k; return 99; };
      const R = rnd(i * 7 + 3), pads = [];
      for (let k = 0; k < Math.max(2, (BW * BH) / 900); k++){ const x = 6 + R() * (BW - 12), y = 6 + R() * (BH - 12); if (D(x | 0, y | 0) / 3 > 9) pads.push([x | 0, y | 0, R() < .35]); }
      const frames = [];
      for (let f = 0; f < 8; f++){
        const p = Pix(BW, BH), ph = f / 8 * Math.PI * 2;
        for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++){
          const d0 = D(x, y) / 3; if (!d0) continue;
          const rim = 1.6 + 2 * vn((BX + x) / 6, (BY + y) / 6, 5), nd = northDist(x, y);
          if (d0 <= rim){                                                               // margem de terra
            const north = nd <= rim + 1;
            p.set(x, y, north ? (d0 > rim - 1 ? CLIFF[1] : CLIFF[2 + ((x + y) & 1)]) : (d0 > rim - 1 ? DIRT[1] : DIRT[3]));
            continue;
          }
          const dd = d0 - rim + Math.sin(ph + x * .35 + y * .22) * .55;
          let k = clamp(Math.floor(Math.log2(1 + dd) * 1.25 + bay(x, y) * .85 - .45), 0, 5);
          if (nd < 6 && nd <= rim + 4) k = Math.min(5, k + 1);                           // sombra da margem norte na água
          let c = WAT[k];
          if (dd < 1.1 && hash(x >> 1, y >> 1, f >> 1) > .45) c = col('#f0fcff');      // espuma na beira
          else if (k >= 1 && hash(Math.floor((x + f * 2 + (y % 3) * 5) / 5), y, 41) > .962) c = WAT[0];   // brilhos que correm
          else if (k >= 2 && ((Math.floor(x * .5 + y * 2.3 + f * 1.5)) % 41 === 0) && hash(x >> 3, y, 3) > .5) c = col('#cdeef8');
          p.set(x, y, c);
        }
        for (const [x, y, fl] of pads){ const LP = pal(['#2f7a3a', '#4f9e4b', '#7cc160']), bob = (f >> 2) & 1;
          for (let yy = -2; yy <= 2; yy++) for (let xx = -3; xx <= 3; xx++){ if (xx * xx / 10 + yy * yy / 4 > 1 || (xx === 1 && yy < 0 && yy > -3)) continue; p.set(x + xx, y + yy + bob, xx + yy < -1 ? LP[2] : xx + yy > 2 ? LP[0] : LP[1]); }
          if (fl){ p.set(x - 1, y - 1 + bob, col('#f6a6c8')); p.set(x, y - 2 + bob, col('#ffffff')); p.set(x - 1, y - 2 + bob, col('#f6a6c8')); } }
        frames.push(toCnv(p));
      }
      bodies.push({ x: BX, y: BY, w: BW, h: BH, frames });
    }
    // cachoeiras (Z.water === 2)
    const falls = [];
    for (let tx = 0; tx < Z.w; tx++) for (let ty = 0; ty < Z.h; ty++){
      if (Z.water[ty * w + tx] !== 2 || (ty > 0 && Z.water[(ty - 1) * w + tx] === 2) || (tx > 0 && Z.water[ty * w + tx - 1] === 2)) continue;
      let fw = 0, fh = 0; while (tx + fw < Z.w && Z.water[ty * w + tx + fw] === 2) fw++; while (ty + fh < Z.h && Z.water[(ty + fh) * w + tx] === 2) fh++;
      const BW = fw * TS, BH = fh * TS + 6, frames = [];
      for (let f = 0; f < 6; f++){ const p = Pix(BW, BH);
        for (let x = 0; x < BW; x++){ const off = hash(x >> 1, 0, 77) * 14, edge = x < 2 || x > BW - 3;
          for (let y = 0; y < BH - 6; y++){ const s = (y - f * 4 + off + 120) % 14, k = edge ? 3 : s < 3 ? 0 : s < 6 ? 1 : 2; p.set(x, y, y < 2 ? WAT[1] : WAT[k]); }
          for (let y = BH - 9; y < BH; y++){ const ff = hash(x >> 1, y >> 1, f) > (y - (BH - 9)) / 10 + .15; if (ff) p.set(x, y, col(hash(x, y, f) < .7 ? '#f0fcff' : '#b4ecf6')); } }
        frames.push(toCnv(p)); }
      falls.push({ x: tx * TS, y: ty * TS, w: BW, h: BH, frames });
    }
    return { bodies, falls };
  }

  // ----- Lighting: hora local -> cor de multiplicação; luzes em faixas pontilhadas (sem borrão)
  const KEY = [[0, [92, 104, 170], 1], [4.6, [92, 104, 170], 1], [6, [206, 160, 196], .4], [7.4, [255, 244, 232], 0], [12, [255, 255, 255], 0], [16, [255, 246, 228], 0],
               [17.6, [255, 214, 170], .05], [18.7, [214, 140, 156], .45], [19.7, [92, 104, 170], 1], [24, [92, 104, 170], 1]];
  const Q = new URLSearchParams(location.search);
  function env(){
    const now = new Date(); let h = now.getHours() + now.getMinutes() / 60;
    const ceu = (() => { try { return localStorage.getItem('pokehub-ceu'); } catch (e) { return null; } })();   // escolha do botão "Céu" do mapa
    if (ceu === 'dia') h = 12; else if (ceu === 'tarde') h = 18.5; else if (ceu === 'noite') h = 22;
    if (Q.get('hora') != null) h = +Q.get('hora') % 24;
    let a = KEY[0], b = KEY[1]; for (let i = 0; i < KEY.length - 1; i++) if (h >= KEY[i][0] && h <= KEY[i + 1][0]){ a = KEY[i]; b = KEY[i + 1]; break; }
    const k = (h - a[0]) / Math.max(.001, b[0] - a[0]), tint = a[1].map((v, i) => Math.round(v + (b[1][i] - v) * k)), night = a[2] + (b[2] - a[2]) * k;
    const day = Math.floor((now - now.getTimezoneOffset() * 6e4) / 864e5), slot = Math.floor(now.getHours() / 3);
    const rain = Q.get('clima') ? Q.get('clima') === 'chuva' : hash(day, slot, 77) < .2;
    return { h, tint, night, rain };
  }
  const lightCache = new Map();
  function lightSprite(r, hex){
    const key = r + hex; if (lightCache.has(key)) return lightCache.get(key);
    const c = cnv(r * 2, r * 2), x = c.getContext('2d'), id = x.createImageData(r * 2, r * 2), [R, G, B] = [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16));
    for (let y = 0; y < r * 2; y++) for (let xx = 0; xx < r * 2; xx++){ const d = Math.hypot(xx + .5 - r, y + .5 - r) / r; if (d >= 1) continue; const band = Math.floor((1 - d) * 4 + bay(xx, y) * .95) / 4, i = (y * r * 2 + xx) * 4;
      id.data[i] = R * band; id.data[i + 1] = G * band; id.data[i + 2] = B * band; id.data[i + 3] = 255; }
    x.putImageData(id, 0, 0); lightCache.set(key, c); return c;
  }
  let rayC = null, cloudC = null;
  function rays(){
    if (rayC) return rayC; const w = 70, h = 120, p = Pix(w, h), c = col('#fff3c4');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){ const u = x - y * .45; if (u < 4 || u > 26) continue; const e = Math.min(u - 4, 26 - u) / 6, a = Math.min(1, e) * (1 - y / h); if (bay(x, y) < a * .55) p.set(x, y, c); }
    return rayC = toCnv(p);
  }
  function cloud(){
    if (cloudC) return cloudC; const w = 150, h = 80, p = Pix(w, h), c = col('#1b2433');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){ const d = ((x - 75) / 72) ** 2 + ((y - 40) / 34) ** 2 + (fbm(x / 18, y / 18, 4) - .5) * 1.1; if (d < .9 && ((x + y) & 1)) p.set(x, y, c); }
    return cloudC = toCnv(p);
  }

  // ----- Particles: folhas caindo, pólen, borboletas, insetos, vagalumes, chuva, respingos e ondinhas
  const PT = [];
  const add = o => { if (PT.length < 260) PT.push(o); };
  const BFLY = [['#ffffff', '#c9d6e8'], ['#fdd27a', '#e38628'], ['#8fb8ff', '#3f6fd0'], ['#f6a6c8', '#bd5a8a']];
  const S = { t: 0, rust: null, nextRust: 3, wet: 0, env: env(), envT: 0, bend: new Map() };
  function update(dt, Z, V){
    S.t += dt; const t = S.t;
    if ((S.envT -= dt) <= 0){ S.env = env(); S.envT = 30; }
    const E = S.env, out = Z.outdoor, night = E.night > .6, rain = out && E.rain;
    S.wet = clamp(S.wet + (rain ? dt / 18 : -dt / 60), 0, 1);
    if (!out){ PT.length = 0; return; }
    const vx0 = V.x - 24, vy0 = V.y - 24, vx1 = V.x + V.w + 24, vy1 = V.y + V.h + 24, inV = (x, y) => x > vx0 && x < vx1 && y > vy0 && y < vy1;
    const count = k => { let n = 0; for (const p of PT) if (p.k === k) n++; return n; };
    // folhas caindo das copas visíveis
    if (Math.random() < dt * (rain ? .3 : 1.4) && Z.trees.length){ const tr = Z.trees[Math.floor(Math.random() * Z.trees.length)];
      if (inV(tr.px, tr.py)){ const T = makeTree(tr.k, tr.v); add({ k: 'leaf', x: tr.px + (Math.random() - .5) * T.cw * 1.4, y: tr.py - T.ay + T.cy + (Math.random() - .3) * T.cw * .6, vy: 7 + Math.random() * 5, ph: Math.random() * 6, life: 0, max: 5 + Math.random() * 3, c: tr.k === 'autumn' ? (Math.random() < .5 ? '#f2ad4a' : '#e0862f') : tr.k === 'blossom' ? '#f5b8cc' : Math.random() < .25 ? '#e0a83f' : T.leaf, ground: tr.py + 4 + Math.random() * 18 }); } }
    if (!rain && !night && E.night < .4){
      if (Math.random() < dt * 2.2 && Z.flowers && Z.flowers.length){ const f = Z.flowers[Math.floor(Math.random() * Z.flowers.length)]; if (inV(f.x, f.y)) add({ k: 'pol', x: f.x + Math.random() * 6 - 3, y: f.y - 6, life: 0, max: 3 + Math.random() * 3, ph: Math.random() * 6 }); }
      if (count('bfly') < (Z.flyN || 2) && Math.random() < dt * .25){ const c = BFLY[Math.floor(Math.random() * BFLY.length)], fromL = Math.random() < .5;
        add({ k: 'bfly', x: fromL ? V.x - 8 : V.x + V.w + 8, y: V.y + 20 + Math.random() * (V.h - 40), a: fromL ? 0 : Math.PI, sp: 14 + Math.random() * 8, c, life: 0, max: 40, rest: 0, ph: Math.random() * 9 }); }
      if (Z.gnats && count('gnat') < 8 && Math.random() < dt * 2){ const g = Z.gnats[Math.floor(Math.random() * Z.gnats.length)]; if (inV(g[0], g[1])) for (let k = 0; k < 4; k++) add({ k: 'gnat', cx: g[0], cy: g[1], x: g[0], y: g[1], ph: Math.random() * 9, r: 3 + Math.random() * 5, life: 0, max: 6 + Math.random() * 4 }); }
    }
    if (E.night > .5 && !rain && count('ffly') < (Z.fireN || 10) && Math.random() < dt * 3){
      add({ k: 'ffly', x: V.x + Math.random() * V.w, y: V.y + Math.random() * V.h, ph: Math.random() * 9, life: 0, max: 8 + Math.random() * 8, vx: 0, vy: 0 }); }
    if (rain){ const want = 150; for (let n = count('drop'); n < want && Math.random() < .5; n++){ const x = V.x - 30 + Math.random() * (V.w + 60), y = V.y - 20 - Math.random() * 60;
      add({ k: 'drop', x, y, gy: y + 40 + Math.random() * (V.h + 20), life: 0, max: 3 }); } }
    if (Z.waterB && Math.random() < dt * (rain ? 14 : .8)){ const b = Z.waterB.bodies[Math.floor(Math.random() * Z.waterB.bodies.length)];
      if (b){ const x = b.x + 8 + Math.random() * (b.w - 16), y = b.y + 8 + Math.random() * (b.h - 16); if (Z.water[(y >> 4) * Z.w + (x >> 4)] === 1 && inV(x, y)) add({ k: 'rip', x, y, life: 0, max: 1.1 }); } }
    if (Z.waterB) for (const f of Z.waterB.falls) if (Math.random() < dt * 8) add({ k: 'mist', x: f.x + Math.random() * f.w, y: f.y + f.h - 4, vx: (Math.random() - .5) * 10, vy: -6 - Math.random() * 6, life: 0, max: 1.4 });
    // grama alta se mexendo sozinha (um Pokémon passando)
    if ((S.nextRust -= dt) <= 0 && Z.tallList && Z.tallList.length){ S.nextRust = 2.5 + Math.random() * 3.5; const c = Z.tallList.filter(i => inV((i % Z.w) * TS + 8, ((i / Z.w) | 0) * TS + 8)); if (c.length){ const i = c[Math.floor(Math.random() * c.length)]; S.rust = { i, t }; for (let k = 0; k < 3; k++) add({ k: 'bit', x: (i % Z.w) * TS + 4 + Math.random() * 8, y: ((i / Z.w) | 0) * TS + 6, vx: (Math.random() - .5) * 30, vy: -20 - Math.random() * 20, life: 0, max: .7 }); } }
    for (let i = PT.length - 1; i >= 0; i--){
      const p = PT[i]; p.life += dt; if (p.life > p.max){ PT.splice(i, 1); continue; }
      switch (p.k){
        case 'leaf': if (p.y < p.ground){ p.y += p.vy * dt; p.x += (Math.sin(t * 2.2 + p.ph) * 9 + wind(p.x, p.y, t) * 6) * dt; } else p.landed = true; break;
        case 'pol': p.y -= 3 * dt; p.x += Math.sin(t * 1.5 + p.ph) * 4 * dt + wind(p.x, p.y, t) * 3 * dt; break;
        case 'bfly': { if (p.rest > 0){ p.rest -= dt; break; } p.a += Math.sin(t * 1.7 + p.ph) * 1.6 * dt + (Math.random() - .5) * dt * 2; p.x += Math.cos(p.a) * p.sp * dt; p.y += Math.sin(p.a) * p.sp * .6 * dt + Math.sin(t * 7 + p.ph) * 6 * dt;
          if (Math.random() < dt * .15 && Z.flowers){ const f = Z.flowers.find(q => Math.abs(q.x - p.x) < 20 && Math.abs(q.y - p.y) < 20); if (f){ p.x = f.x; p.y = f.y - 7; p.rest = 2 + Math.random() * 3; } }
          if (!inV(p.x, p.y) && p.life > 4) p.life = p.max; break; }
        case 'gnat': p.x = p.cx + Math.cos(t * 5 + p.ph) * p.r + Math.sin(t * 13 + p.ph) * 1.5; p.y = p.cy + Math.sin(t * 4.3 + p.ph * 2) * p.r * .5 - 6; break;
        case 'ffly': p.vx += (Math.random() - .5) * 30 * dt; p.vy += (Math.random() - .5) * 30 * dt; p.vx *= .97; p.vy *= .97; p.x += p.vx * dt; p.y += p.vy * dt; break;
        case 'drop': p.x -= 50 * dt; p.y += 230 * dt; if (p.y >= p.gy){ PT.splice(i, 1); const tx = p.x >> 4, ty = p.y >> 4, wt = tx >= 0 && ty >= 0 && tx < Z.w && ty < Z.h && Z.water[ty * Z.w + tx] === 1; if (Math.random() < .5) add({ k: wt ? 'rip' : 'spl', x: p.x, y: p.y, life: 0, max: wt ? .7 : .25 }); } break;
        case 'bit': p.vy += 80 * dt; p.x += p.vx * dt; p.y += p.vy * dt; break;
        case 'dust': p.x += p.vx * dt; p.y -= 6 * dt; break;
        case 'mist': p.x += p.vx * dt; p.y += p.vy * dt; break;
      }
    }
  }
  function drawParticles(c, cx, cy, t){
    const E = S.env;
    for (const p of PT){
      const x = Math.round(p.x - cx), y = Math.round(p.y - cy), k = p.life / p.max;
      switch (p.k){
        case 'leaf': { c.globalAlpha = p.landed ? Math.max(0, 1 - (k - .7) / .3) : 1; c.fillStyle = p.c; const fl = Math.floor(t * 5 + p.ph) & 1; if (p.landed || fl) c.fillRect(x, y, 2, 1); else c.fillRect(x, y, 1, 2); c.globalAlpha = 1; break; }
        case 'pol': c.globalAlpha = Math.sin(k * Math.PI) * .9; c.fillStyle = '#fff6b0'; c.fillRect(x, y, 1, 1); c.globalAlpha = 1; break;
        case 'bfly': { const open = p.rest > 0 ? Math.floor(t * 2 + p.ph) & 1 : Math.floor(t * 10 + p.ph) & 1; c.fillStyle = '#3f2631'; c.fillRect(x, y, 1, 2); c.fillStyle = p.c[0];
          if (open){ c.fillRect(x - 2, y - 1, 2, 2); c.fillRect(x + 1, y - 1, 2, 2); c.fillStyle = p.c[1]; c.fillRect(x - 1, y + 1, 1, 1); c.fillRect(x + 1, y + 1, 1, 1); }
          else { c.fillRect(x - 1, y - 1, 1, 2); c.fillRect(x + 1, y - 1, 1, 2); } break; }
        case 'gnat': c.fillStyle = '#2a2a33'; c.fillRect(x, y, 1, 1); break;
        case 'ffly': { const g = Math.max(0, Math.sin(t * 2.4 + p.ph)) * Math.sin(k * Math.PI); if (g < .05) break; c.globalAlpha = g; c.fillStyle = '#f4ff9a'; c.fillRect(x, y, 1, 1); c.globalAlpha = g * .35; c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); c.globalAlpha = 1; break; }
        case 'drop': c.fillStyle = 'rgba(230,242,255,.95)'; c.fillRect(x, y, 1, 4); c.fillRect(x - 1, y + 4, 1, 1); c.fillStyle = 'rgba(40,60,90,.35)'; c.fillRect(x + 1, y + 1, 1, 3); break;
        case 'spl': c.fillStyle = 'rgba(215,235,255,.8)'; if (k < .5){ c.fillRect(x - 1, y - 1, 1, 1); c.fillRect(x + 1, y - 1, 1, 1); } else { c.fillRect(x - 2, y, 1, 1); c.fillRect(x + 2, y, 1, 1); } break;
        case 'rip': { const r = 1 + k * 5; c.globalAlpha = 1 - k; c.fillStyle = '#e8fbff'; for (let a = 0; a < 12; a++){ const an = a / 12 * Math.PI * 2; c.fillRect(Math.round(x + Math.cos(an) * r), Math.round(y + Math.sin(an) * r * .5), 1, 1); } c.globalAlpha = 1; break; }
        case 'bit': c.fillStyle = '#6cbb57'; c.fillRect(x, y, 1, 1); break;
        case 'dust': c.globalAlpha = 1 - k; c.fillStyle = '#e2d6bc'; c.fillRect(x, y, 2, 1); c.globalAlpha = 1; break;
        case 'mist': c.globalAlpha = (1 - k) * .7; c.fillStyle = '#ffffff'; c.fillRect(x, y, 2, 2); c.globalAlpha = 1; break;
      }
    }
    void E;
  }

  // ----- desenho por quadro: água, plantas, grama alta, objetos com profundidade (ordenados por y), luz e clima
  let LC = null, OC = null;
  function layer(w, h){ if (!LC || LC.width !== w || LC.height !== h){ LC = cnv(w, h); OC = cnv(w, h); } return LC; }
  function drawWater(c, Z, cx, cy, t){
    if (!Z.waterB) return; const f8 = Math.floor(t * 6) % 8, f6 = Math.floor(t * 12) % 6;
    for (const b of Z.waterB.bodies) if (b.x - cx < c.canvas.width && b.y - cy < c.canvas.height && b.x + b.w > cx && b.y + b.h > cy) c.drawImage(b.frames[f8], b.x - cx, b.y - cy);
    for (const f of Z.waterB.falls) c.drawImage(f.frames[f6], f.x - cx, f.y - cy);
  }
  function plantFrame(Z, p, t){
    const b = S.bend.get(p.ti); if (b && t - b.t < .45) return b.d < 0 ? 3 : 4;
    return swayF(p.x, p.y, t);
  }
  function drawPlants(c, Z, cx, cy, t, V){
    const x0 = V.x - 20, x1 = V.x + V.w + 20, y0 = V.y - 4, y1 = V.y + V.h + 24;
    for (const p of Z.plants){ if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue; const P = plant(p.k, p.v); c.drawImage(P.f[plantFrame(Z, p, t)], Math.round(p.x - P.ax - cx), Math.round(p.y - P.ay - cy)); }
  }
  function tallFrame(i, t, x){
    const b = S.bend.get(i); if (b && t - b.t < .5) return 3;
    if (S.rust && S.rust.i === i && t - S.rust.t < .9) return 4 + (Math.floor(t * 14) & 1);
    return swayF(x, 0, t);
  }
  function drawTall(c, Z, cx, cy, t, V){
    for (const i of Z.tallList){ const tx = i % Z.w, ty = (i / Z.w) | 0, X = tx * TS, Y = ty * TS; if (X < V.x - 16 || X > V.x + V.w || Y < V.y - 8 || Y > V.y + V.h + 8) continue;
      const P = plant('tall', (tx * 7 + ty * 3) % 6); c.drawImage(P.f[tallFrame(i, t, X)], X - 4 - cx, Y - 6 - cy); }
  }
  function drawTallFront(c, Z, i, cx, cy, t){ const tx = i % Z.w, ty = (i / Z.w) | 0, X = tx * TS, Y = ty * TS, P = plant('tall', (tx * 7 + ty * 3) % 6); c.drawImage(P.front[tallFrame(i, t, X)], X - 4 - cx, Y - 6 - cy); }
  function drawTree(c, tr, cx, cy, t, fade){
    const T = makeTree(tr.k, tr.v), bx = tr.px - T.ax - cx, by = tr.py - T.ay - cy, w = wind(tr.px, tr.py, Math.floor(t * 6) / 6);
    c.drawImage(T.trunk, bx, by);
    if (fade) c.globalAlpha = .6;
    c.drawImage(T.layers[0], bx, by);
    c.drawImage(T.layers[1], bx + Math.round(w * .75), by);
    c.drawImage(T.layers[2], bx + Math.round(w * 1.35 + Math.sin(t * 1.9 + tr.v) * .3), by + (Math.abs(w) > .8 ? 1 : 0));
    c.globalAlpha = 1;
  }
  function drawLight(c, Z, cx, cy, t, V, extra){
    const E = S.env; if (!Z.outdoor) return;
    const w = c.canvas.width, h = c.canvas.height, o = OC.getContext('2d');
    // raios de sol na floresta e sombras de nuvens passando
    if (E.night < .3 && !E.rain){
      if (Z.rays){ c.globalCompositeOperation = 'lighter'; c.globalAlpha = (.09 + .04 * Math.sin(t * .5)) * (1 - E.night / .3); for (const r of Z.rays) c.drawImage(rays(), r[0] - cx, r[1] - cy); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      c.globalAlpha = .13 * (1 - E.night / .3); const CL = cloud(), span = Z.w * TS + 300;
      for (let k = 0; k < 3; k++){ const x = ((t * 5 + k * 280) % span) - 150, y = (k * 197 + 60) % (Z.h * TS); c.drawImage(CL, Math.round(x - cx), Math.round(y - cy)); }
      c.globalAlpha = 1;
    }
    // poças quando chove
    if (S.wet > .02 && Z.puddles){ for (const p of Z.puddles){ const x = p[0] - cx, y = p[1] - cy; if (x < -12 || y < -8 || x > w + 12 || y > h + 8) continue; c.globalAlpha = S.wet * .85; c.fillStyle = '#5f7fa6'; c.fillRect(x - p[2], y - 1, p[2] * 2, 3); c.fillRect(x - p[2] + 1, y - 2, p[2] * 2 - 2, 5); c.fillStyle = '#a9c6e6'; c.fillRect(x - p[2] + 2, y - 2, 3, 1); c.globalAlpha = 1; } }
    let tint = E.tint; if (E.rain) tint = tint.map((v, i) => Math.round(v * [.66, .72, .86][i]));
    if (tint[0] > 252 && tint[1] > 252 && tint[2] > 252 && E.night < .02) return;
    o.globalCompositeOperation = 'source-over'; o.fillStyle = `rgb(${tint})`; o.fillRect(0, 0, w, h);
    if (E.night > .05){
      o.globalCompositeOperation = 'lighter'; o.globalAlpha = Math.min(1, E.night * 1.1);
      for (const L of Z.lights || []){ const x = L[0] - cx, y = L[1] - cy, r = L[2]; if (x < -r || y < -r || x > w + r || y > h + r) continue; o.drawImage(lightSprite(r, L[3]), Math.round(x - r), Math.round(y - r)); }
      for (const e of extra) o.drawImage(lightSprite(e[2], e[3]), Math.round(e[0] - cx - e[2]), Math.round(e[1] - cy - e[2]));
      for (const p of PT) if (p.k === 'ffly'){ const g = Math.max(0, Math.sin(t * 2.4 + p.ph)); if (g > .2) o.drawImage(lightSprite(6, '#9aa860'), Math.round(p.x - cx - 6), Math.round(p.y - cy - 6)); }
      o.globalAlpha = 1;
    }
    c.globalCompositeOperation = 'multiply'; c.drawImage(OC, 0, 0); c.globalCompositeOperation = 'source-over';
    if (E.night > .3){ c.globalCompositeOperation = 'lighter'; c.globalAlpha = E.night * .22; for (const L of Z.lights || []) if (L[4]) c.drawImage(lightSprite(6, L[3]), Math.round(L[0] - cx - 6), Math.round(L[1] - cy - 6)); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
  }
  // o jogador mexe nas plantas por onde passa
  function step(Z, x, y, dir, run){
    const i = y * Z.w + x; S.bend.set(i, { t: S.t, d: dir === 2 ? -1 : 1 });
    if (S.bend.size > 40) S.bend.delete(S.bend.keys().next().value);
    if (Z.kind[i] === 1) for (let k = 0; k < 4; k++) add({ k: 'bit', x: x * TS + 3 + Math.random() * 10, y: y * TS + 8, vx: (Math.random() - .5) * 36, vy: -24 - Math.random() * 18, life: 0, max: .6 });
    else if (run && (Z.dirt && Z.dirt[i] || Z.pave && Z.pave[i])) for (let k = 0; k < 2; k++) add({ k: 'dust', x: x * TS + 5 + Math.random() * 6, y: y * TS + 14, vx: (Math.random() - .5) * 10, life: 0, max: .5 });
    if (S.wet > .3 && Z.puddles && Z.puddles.some(p => Math.abs(p[0] - (x * TS + 8)) < 9 && Math.abs(p[1] - (y * TS + 10)) < 6)) for (let k = 0; k < 3; k++) add({ k: 'spl', x: x * TS + 4 + k * 4, y: y * TS + 12, life: 0, max: .3 });
  }
  function shake(Z, x, y){ S.rust = { i: y * Z.w + x, t: S.t }; }

  return { TS, hash, rnd, stamp, makeTree, plant, bush, rock, TREES, buildGround, buildWater, update, drawParticles, drawWater, drawPlants, drawTall, drawTallFront, drawTree, drawLight, layer, step, shake,
    get t(){ return S.t; }, get env(){ return S.env; }, refreshEnv(){ S.env = env(); S.envT = 30; } };
})();

