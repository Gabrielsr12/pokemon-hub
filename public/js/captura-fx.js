// ---------- Captura: arte em pixel desenhada no código (sem imagens externas)
// PokeBall: bola 14x14 em SVG com metade de cima e de baixo separadas (abre, fecha, botão acende).
// Grass: moitas 28x22 desenhadas em canvas, com vento que passa pelo campo em rajadas, folhas, pólen,
// brilhos na grama e vagalumes à noite. Tudo em passos de pixel (nada de esticar a arte).
const PokeBall = (() => {
  const N = 14, C = 7;
  const PAL = {
    poke:  { top: '#e83a30', sh: '#a8231a', hi: '#ff9b8a' },
    great: { top: '#2f74e8', sh: '#1c4aa8', hi: '#9cc4ff', mark: '#e83a30' },
    ultra: { top: '#2e2e2e', sh: '#161616', hi: '#686868', mark: '#ffd34d' },
    mega:  { top: '#f7d652', sh: '#de9c29', hi: '#fff3b8', band: '#296bce', btn: ['#ff8c31', '#ad5a19'] },   // Park Ball: amarelo, azul e branco
  };
  const OUT = '#151515', BOT = '#f4f4f4', BSH = '#c3c3cf', BHI = '#ffffff';
  function cell(kind, x, y){
    const P = PAL[kind] || PAL.poke, dx = x + .5 - C, dy = y + .5 - C, d2 = dx * dx + dy * dy;
    if (d2 > C * C) return null;
    const ins = (a, b) => { const ex = a + .5 - C, ey = b + .5 - C; return ex * ex + ey * ey <= C * C; };
    if (!ins(x - 1, y) || !ins(x + 1, y) || !ins(x, y - 1) || !ins(x, y + 1)) return [OUT, y < C ? 't' : 'b'];
    const ax = Math.abs(dx), ay = Math.abs(dy);
    // botão: anel escuro e miolo claro (fica na metade de baixo)
    if (Math.max(ax, ay) <= 3 && ax + ay <= 5) return Math.max(ax, ay) <= 2 && ax + ay <= 3.5 ? [ax + ay <= 1.5 ? (P.btn ? P.btn[0] : '#ffffff') : (P.btn ? P.btn[1] : '#e6e6ee'), 'n'] : [OUT, 'b'];
    if (y === 6 || y === 7) return [P.band || OUT, y < C ? 't' : 'b'];
    const lit = dx * .55 + dy * .75;           // luz vindo de cima à esquerda
    if (y < 6){
      if (P.mark && kind === 'great' && (x === 2 || x === 3 || x === 10 || x === 11) && y >= 2 && y <= 4) return [P.mark, 't'];
      if (P.mark && kind === 'ultra' && (x === 3 || x === 4 || x === 9 || x === 10) && y <= 4) return [P.mark, 't'];
      if (d2 < 18 && dx < -1 && dy < -1.5 && lit < -3) return [P.hi, 't'];
      return [lit > 2.2 ? P.sh : P.top, 't'];
    }
    return [lit > 3.2 ? BSH : lit < -1.5 && dx < -2 ? BHI : BOT, 'b'];
  }
  const cache = {};
  function svg(kind){
    if (cache[kind]) return cache[kind];
    const g = { t: '', b: '', n: '' };
    for (let y = 0; y < N; y++){
      let run = null;
      const flush = () => { if (run) g[run.p] += `<rect x="${run.x}" y="${y}" width="${run.w}" height="1" fill="${run.c}"/>`; run = null; };
      for (let x = 0; x < N; x++){
        const c = cell(kind, x, y);
        if (!c) { flush(); continue; }
        if (run && run.c === c[0] && run.p === c[1]) run.w++; else { flush(); run = { x, w: 1, c: c[0], p: c[1] }; }
      }
      flush();
    }
    // miolo de luz (só aparece com a bola aberta)
    const inner = `<g class="pb-in"><rect x="2" y="6" width="10" height="2" fill="#fff6d8"/><rect x="4" y="5" width="6" height="1" fill="#ffffff"/></g>`;
    return (cache[kind] = `<svg viewBox="-2 -8 18 22" width="18" height="22" shape-rendering="crispEdges" aria-hidden="true">${inner}<g class="pb-b">${g.b}<g class="pb-n">${g.n}</g></g><g class="pb-t">${g.t}</g></svg>`);
  }
  // cria a bola (div posicionada por transform) já com a escala inteira pedida
  function make(kind, unit, host){
    const el = document.createElement('div'); el.className = 'pball';
    el.style.setProperty('--u', unit); el.innerHTML = svg(kind); host.appendChild(el);
    return el;
  }
  // centro da arte da bola em px de tela (o viewBox tem 2 px de folga dos lados e 8 em cima para a tampa abrir)
  const off = u => ({ x: 9 * u, y: 15 * u });
  return { svg, make, off, N };
})();

// ----- estrelinhas e faíscas em pixel (DOM, para ficarem por cima da bola)
const PixFx = (() => {
  const STAR = ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.', '.#.....#.'];
  const HI = new Set(['3,4', '4,4', '2,4', '4,3', '4,5', '3,5', '5,5', '4,6']);
  let starSvg = '';
  function star(){
    if (starSvg) return starSvg;
    let r = '';
    STAR.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${HI.has(y + ',' + x) ? '#fff7c2' : '#ffd34d'}"/>`; }));
    return (starSvg = `<svg viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`);
  }
  function el(host, cls, html, x, y, u){
    const d = document.createElement('div'); d.className = cls; d.style.setProperty('--u', u); if (html) d.innerHTML = html;
    d.style.left = Math.round(x) + 'px'; d.style.top = Math.round(y) + 'px'; host.appendChild(d); return d;
  }
  // 3 estrelas pulando para fora da bola, como no jogo, + cintilância
  function stars(host, x, y, u = 3){
    const out = [];
    [[-1, 1.05], [0, 1.3], [1, 1.05]].forEach(([s, hgt], k) => {
      const d = el(host, 'pfx-star', star(), x, y, u);
      const dx = s * 34 * u / 3, top = -62 * hgt * u / 3;
      out.push(d.animate([
        { transform: 'translate(-50%,-50%) translate(0,0)', opacity: 0 },
        { transform: `translate(-50%,-50%) translate(${dx * .5}px,${top}px)`, opacity: 1, offset: .3 },
        { transform: `translate(-50%,-50%) translate(${dx}px,${top * .7}px)`, opacity: 1, offset: .8 },
        { transform: `translate(-50%,-50%) translate(${dx * 1.15}px,${top * .2}px)`, opacity: 0 }],
        { duration: reduced ? 1 : 1500, delay: k * 90, easing: 'steps(18)', fill: 'forwards' }).finished.then(() => d.remove()));
    });
    return Promise.all(out);
  }
  // brilho em cruz que pisca (2 quadros) e some
  function twinkle(host, x, y, u = 2, col = '#ffffff', ms = 600, delay = 0){
    const d = el(host, 'pfx-tw', '', x, y, u); d.style.setProperty('--c', col);
    d.animate([{ opacity: 0, scale: '.5' }, { opacity: 1, scale: '1.5' }, { opacity: 1, scale: '1' }, { opacity: 0, scale: '.5' }], { duration: reduced ? 1 : ms, delay, easing: 'steps(6)', fill: 'forwards' }).finished.then(() => d.remove());
  }
  // anel de pixels que se abre (captura confirmada / bola abrindo)
  function ring(host, x, y, u = 3, col = '#ffffff', r = 40, n = 12){
    for (let k = 0; k < n; k++){
      const a = Math.PI * 2 * k / n, d = el(host, 'pfx-dot', '', x, y, u); d.style.setProperty('--c', col);
      d.animate([{ transform: 'translate(-50%,-50%) translate(0,0)', opacity: 1 }, { transform: `translate(-50%,-50%) translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px)`, opacity: 0 }],
        { duration: reduced ? 1 : 520, easing: 'steps(8)', fill: 'forwards' }).finished.then(() => d.remove());
    }
  }
  // poeirinha no chão (quique, balanço)
  function dust(host, x, y, u = 3, n = 4){
    for (let k = 0; k < n; k++){
      const s = k % 2 ? 1 : -1, d = el(host, 'pfx-dot', '', x, y, u); d.style.setProperty('--c', k % 3 ? '#e9e2c6' : '#cbbf95');
      d.animate([{ transform: 'translate(-50%,-50%) translate(0,0)', opacity: .9 }, { transform: `translate(-50%,-50%) translate(${s * (8 + k * 5) * u / 3}px,${-(4 + k * 2) * u / 3}px)`, opacity: 0 }],
        { duration: reduced ? 1 : 420, easing: 'steps(6)', fill: 'forwards' }).finished.then(() => d.remove());
    }
  }
  return { star, stars, twinkle, ring, dust };
})();

// ----- moitas e campo vivo
const Grass = (() => {
  const W = 28, H = 22, TAU = Math.PI * 2;
  const COL = { out: '#173d17', d: '#255c25', m: '#3f8f37', l: '#62b552', h: '#8fe07a', tip: '#c9f29c', sh: 'rgba(10,30,10,.28)' };
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  // variantes: copa de folhas em lóbulos (círculos) + poucas lâminas de capim finas + enfeite (flor / frutinha)
  const VAR = [
    { clumps: [[7, 14.5, 5.5], [14, 11.5, 6.5], [21, 14.5, 5.5]], blades: [[4, 7, -1], [11, 9, 0], [18, 8, 1], [24, 6, 1]], deco: null },
    { clumps: [[8, 14, 6], [17, 12, 7], [23, 15.5, 4.5]], blades: [[3, 6, -1], [13, 10, 0], [21, 7, 1]], deco: ['#ffffff', '#ffe07a'] },
    { clumps: [[6, 15, 5], [13, 12, 6.5], [20.5, 13, 6]], blades: [[2, 6, -1], [9, 9, -1], [16, 10, 1], [25, 6, 1]], deco: ['#ff5f7e', '#ffc7d4'] },
    { clumps: [[9, 13, 6.5], [18.5, 13.5, 6.5], [14, 16, 5]], blades: [[5, 8, -1], [14, 11, 0], [23, 8, 1]], deco: ['#ffd34d', '#fff2a8'] },
  ];
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const TONES = ['#123312', '#1d4d1f', '#2a6a2a', '#3f8f37', '#5fb04f', '#8fe07a', '#c4f09a'];
  // máscara + cor da copa (sem vento), calculada uma vez por variante
  const MASK = VAR.map((V, vi) => {
    const m = [], inside = (x, y) => y <= 19 && V.clumps.some(([cx, cy, r]) => { const dx = x + .5 - cx, dy = y + .5 - cy; return dx * dx + dy * dy <= r * r; });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
      if (!inside(x, y)) continue;
      let best = null;
      for (const [cx, cy, r] of V.clumps){ const dx = x + .5 - cx, dy = y + .5 - cy, q = (dx * dx + dy * dy) / (r * r); if (q <= 1 && (!best || q < best.q)) best = { q, dx: dx / r, dy: dy / r }; }
      // luz de cima à esquerda em cada lóbulo + escurece embaixo (sombra da própria moita)
      let lit = -best.dx * .5 - best.dy * .85 + (hash(x + vi * 31, y) - .5) * .35 - Math.max(0, y - 14) * .16;
      // textura de folhinhas: pares de pixels claros em diagonal
      const leaf = ((x + (y >> 1) * 3 + vi) % 5 === 0) && (y & 1) === 0;
      if (leaf) lit += .55;
      if (leaf && ((x + 1 + ((y + 1) >> 1) * 3 + vi) % 5 === 0)) lit += .1;
      const b = BAYER[y & 3][x & 3] / 16 - .5, v = lit + b * .3;
      let k = v > 1.05 ? 6 : v > .62 ? 5 : v > .2 ? 4 : v > -.25 ? 3 : v > -.7 ? 2 : 1;
      // sulco escuro entre um lóbulo e outro
      if (best.q > .72 && !(-best.dy > .5)) k = Math.min(k, 2);
      m.push([x, y, TONES[k]]);
    }
    for (const p of m){ const [x, y] = p; if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1)) p[2] = TONES[0]; }
    const deco = [];
    if (V.deco) V.clumps.forEach(([cx, cy, r], k) => { deco.push([Math.round(cx + (hash(cx, vi) - .5) * r * .8), Math.round(cy - r * .5)]); if (r > 5.5) deco.push([Math.round(cx - r * .45), Math.round(cy + r * .1)]); });
    return { px: m, deco };
  });
  const B = { box: null, field: null, cv: [], spots: [], u: 3, rust: -1, rustT: 0, t: 0, raf: 0, last: 0, acc: 0, gx: -1, gNext: 3, fx: null, fu: 3, ps: [], stage: null, sfx: null, sps: [] };
  // vento: brisa que varia por posição + rajada que atravessa o campo da esquerda para a direita
  function wind(x){
    const base = Math.sin(B.t * 1.6 + x * 7) * .7 + Math.sin(B.t * .53 + x * 2.3) * .5;
    const g = B.gx > -1 ? 2.8 * Math.exp(-(((x - B.gx) / .14) ** 2)) : 0;
    return base + g;
  }
  function draw(i){
    const S = B.spots[i], c = B.cv[i].getContext('2d'), V = VAR[S.v], M = MASK[S.v];
    let lean, lift = 0;
    if (i === B.rust){ const f = Math.floor(B.rustT * 14); lean = (f & 1 ? 3 : -3) + (f % 3 === 0 ? 1 : 0); lift = f & 1; }
    else lean = Math.max(-3, Math.min(3, Math.round(wind(S.x))));
    if (S.lean === lean && S.lift === lift && !S.dirty) return;
    S.lean = lean; S.lift = lift; S.dirty = false;
    c.clearRect(0, 0, W, H);
    // sombra no chão
    c.fillStyle = COL.sh; c.fillRect(5, 19, 18, 1); c.fillRect(2, 20, 24, 1); c.fillRect(4, 21, 20, 1);
    // capim fino saindo de trás da copa: 1 px de lâmina + 1 px de sombra, afinando e curvando com o vento
    for (const [bx, h, dir] of V.blades){
      const base = 12;
      for (let r = 0; r <= h + base - 6; r++){
        const f = r / (h + base - 6), off = Math.round((lean * 1.2 + dir * 1.5) * f * f), y = 18 - r - lift;
        c.fillStyle = r > h + base - 9 ? TONES[6] : TONES[4]; c.fillRect(bx + off, y, 1, 1);
        if (r < h + base - 8){ c.fillStyle = TONES[1]; c.fillRect(bx + off + 1, y, 1, 1); }
      }
    }
    // copa: a parte de cima balança mais que a de baixo
    for (const [x, y, col] of M.px){ const sh = y < 15 ? Math.round(lean * (15 - y) / 9) : 0; c.fillStyle = col; c.fillRect(x + sh, y - lift, 1, 1); }
    // flores / frutinhas
    if (V.deco) for (const [x, y] of M.deco){ const sh = Math.round(lean * (15 - y) / 9), yy = y - lift; c.fillStyle = TONES[0]; c.fillRect(x + sh - 1, yy + 1, 3, 1);
      c.fillStyle = V.deco[0]; c.fillRect(x + sh - 1, yy, 3, 1); c.fillRect(x + sh, yy - 1, 1, 3); c.fillStyle = V.deco[1]; c.fillRect(x + sh, yy, 1, 1); }
    // franja de capim na base (cobre a borda de baixo e funde a moita com o chão)
    for (let x = 1; x < W - 1; x += 2){
      const h = 2 + ((x * 7 + S.v * 3) % 3), sway = Math.round(lean * .5);
      if (x < 2 || x > W - 3) continue;
      for (let r = 0; r < h; r++){ c.fillStyle = r === h - 1 ? TONES[5] : (x & 2) ? TONES[3] : TONES[2]; c.fillRect(x + (r >= h - 1 ? sway : 0), 19 - r, 1, 1); }
    }
  }
  // chão e borda da mata pintados uma vez por tamanho (mesma pixelização dos efeitos)
  function paintGround(){
    const g = B.ground, u = B.fu, cw = Math.ceil(B.field.clientWidth / u), ch = Math.ceil(B.field.clientHeight / u);
    g.width = cw; g.height = ch; g.style.width = cw * u + 'px'; g.style.height = ch * u + 'px';
    const c = g.getContext('2d'), y0 = Math.round(ch * .285), put = (x, y, col) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); };
    // grama: manchas grandes claras/escuras com pontilhado na transição
    const n2 = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, a = hash(xi, yi), b = hash(xi + 1, yi), d = hash(xi, yi + 1), e = hash(xi + 1, yi + 1), sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return a + (b - a) * sx + (d - a) * sy + (a - b - d + e) * sx * sy; };
    for (let y = y0; y < ch; y++) for (let x = 0; x < cw; x++){
      const v = n2(x / 22, y / 11) * .7 + n2(x / 7 + 40, y / 5) * .3 + (BAYER[y & 3][x & 3] / 16 - .5) * .22, depth = (y - y0) / (ch - y0);
      put(x, y, v > .66 ? '#5aa94d' : v > .36 ? '#4f9a45' : v > .2 ? '#468c3d' : '#3e8036');
      if (depth < .06) put(x, y, (x + y) & 1 ? '#3e8036' : '#356f2f');
    }
    // marquinhas de capim, flores miúdas e pedrinhas
    const N = Math.round(cw * (ch - y0) / 55);
    for (let k = 0; k < N; k++){
      const x = Math.floor(hash(k, 1) * cw), y = y0 + 2 + Math.floor(hash(k, 2) * (ch - y0 - 2)), r = hash(k, 3);
      if (r < .78){ put(x, y, '#3a7a33'); put(x + 2, y, '#3a7a33'); put(x + 1, y + 1, '#3a7a33'); put(x, y - 1, '#6fbd5c'); put(x + 2, y - 1, '#6fbd5c'); }
      else if (r < .9 && hash(k, 5) < .45){ const col = hash(k, 4) < .5 ? '#ffffff' : hash(k, 4) < .8 ? '#ffe36a' : '#ff8fb0'; put(x, y - 1, col); put(x - 1, y, col); put(x + 1, y, col); put(x, y + 1, col); put(x, y, '#ffd34d'); }
      else if (r > .96) { put(x, y, '#9aa48a'); put(x + 1, y, '#c9cfb8'); put(x, y + 1, '#6d7760'); put(x + 1, y + 1, '#8a937a'); }
    }
    // borda da mata: copas redondas em 3 tons com contorno, atrás da grama
    const top = Math.round(ch * .17);
    for (let row = 0; row < 2; row++){
      const R = row ? 7 : 9, step = row ? 11 : 15, yb = y0 + (row ? 1 : -1), shade = row ? ['#1d4d1f', '#2a6a2a', '#3f8f37'] : ['#163d18', '#1f5222', '#2c6b2a'];
      for (let cx = -R + (row ? 6 : 0); cx < cw + R; cx += step){
        const cy = yb - R + Math.round((hash(cx, row) - .5) * 4) - (row ? 0 : 3), rr = R + Math.round(hash(cx, row + 7) * 3);
        for (let y = Math.max(top, cy - rr); y <= yb; y++) for (let x = cx - rr; x <= cx + rr; x++){
          const dx = x + .5 - cx, dy = y + .5 - cy; if (dy < 0 && dx * dx + dy * dy > rr * rr) continue; if (dy >= 0 && Math.abs(dx) > rr) continue;
          const edge = dy < 0 && dx * dx + dy * dy > (rr - 1) * (rr - 1), lit = -dx / rr * .4 - dy / rr * .8 + (BAYER[y & 3][x & 3] / 16 - .5) * .4;
          put(x, y, edge ? '#0f2c11' : lit > .45 ? shade[2] : lit > -.1 ? shade[1] : shade[0]);
        }
      }
    }
  }
  function mount(box, field, spots){
    B.box = box; B.field = field;
    B.spots = spots.map((s, i) => ({ ...s, v: (i * 7 + 3) % VAR.length, lean: 99, lift: 0, dirty: true }));
    B.cv = [...box.children].map((b, i) => { b.innerHTML = ''; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'tuft-cv'; b.appendChild(cv); b.style.scale = ''; return cv; });
    B.ground = document.createElement('canvas'); B.ground.className = 'sf-ground'; B.ground.setAttribute('aria-hidden', 'true'); field.insertBefore(B.ground, field.firstChild); field.classList.add('has-ground');
    B.fx = document.createElement('canvas'); B.fx.className = 'sf-fx'; B.fx.setAttribute('aria-hidden', 'true'); field.insertBefore(B.fx, box.nextSibling);
    size(); new ResizeObserver(size).observe(field);
    start();
  }
  // escala inteira: n pixels da tela por pixel da arte (a fileira do fundo fica um passo menor)
  function size(){
    const fw = B.field.clientWidth, fh = B.field.clientHeight; if (!fw) return;
    const n = Math.max(2, Math.round(fw * .105 / W)); B.u = n;
    B.spots.forEach((s, i) => { const k = Math.max(2, Math.round(n * s.sc)), b = B.box.children[i]; b.style.width = W * k + 'px'; b.style.height = H * k + 'px'; });
    B.fu = Math.max(2, n - 1);
    paintGround(); B.spots.forEach(s => { s.dirty = true; });
    B.fx.width = Math.ceil(fw / B.fu); B.fx.height = Math.ceil(fh / B.fu); B.fx.style.width = B.fx.width * B.fu + 'px'; B.fx.style.height = B.fx.height * B.fu + 'px';
  }
  function rustle(i){ B.rust = i; B.rustT = 0; if (i >= 0){ B.spots[i].dirty = true; burst(i, 5); } start(); }
  function stop(){ if (B.rust >= 0) B.spots[B.rust].dirty = true; B.rust = -1; }
  // posição de uma moita na arte do canvas de efeitos
  function at(i){
    const f = B.field.getBoundingClientRect(), r = B.box.children[i].getBoundingClientRect(), u = B.fu;
    return { x: (r.left - f.left + r.width / 2) / u, top: (r.top - f.top + r.height * .25) / u, bot: (r.bottom - f.top - r.height * .1) / u, w: r.width / u };
  }
  const night = () => (typeof World !== 'undefined' && World.env ? World.env.night : 0);
  const LEAF = ['#8fe07a', '#62b552', '#3f8f37', '#c9f29c'];
  // folhas e pedacinhos de capim saindo da moita
  function burst(i, n = 6, strong){
    if (!B.fx) return; const p = at(i);
    for (let k = 0; k < n; k++) B.ps.push({ k: 'leaf', x: p.x + (Math.random() - .5) * p.w * .6, y: p.top + Math.random() * 3, vx: (Math.random() - .5) * (strong ? 50 : 24), vy: -(strong ? 30 : 16) - Math.random() * 16, g: 36, t: 0, life: .9 + Math.random() * .6, c: LEAF[k % 4], ph: Math.random() * 9 });
    if (strong) for (let k = 0; k < 6; k++) B.ps.push({ k: 'dust', x: p.x + (Math.random() - .5) * p.w * .7, y: p.bot, vx: (Math.random() - .5) * 26, vy: -4 - Math.random() * 6, g: 0, t: 0, life: .5, c: k % 2 ? '#e9e2c6' : '#cbbf95' });
  }
  function ambient(dt){
    const cw = B.fx.width, ch = B.fx.height, nt = night();
    // rajada: a cada 5-9 s atravessa o campo
    if (B.gx > -1){ B.gx += dt * .55; if (B.gx > 1.4) { B.gx = -1; B.gNext = 5 + Math.random() * 4; } }
    else if ((B.gNext -= dt) <= 0) B.gx = -.3;
    const cnt = k => B.ps.reduce((a, p) => a + (p.k === k), 0);
    // folhas soltas no vento
    if (cnt('fall') < 7 && Math.random() < dt * (B.gx > -1 ? 2.2 : .5)) B.ps.push({ k: 'fall', x: -2, y: ch * (.12 + Math.random() * .55), vx: 14 + Math.random() * 10, vy: 2 + Math.random() * 3, g: 0, t: 0, life: 9, c: Math.random() < .12 ? '#e0a040' : LEAF[Math.floor(Math.random() * 3)], ph: Math.random() * 9 });
    // pólen / sementes de dente-de-leão flutuando
    if (nt < .5 && cnt('pollen') < 14 && Math.random() < dt * 2.5) B.ps.push({ k: 'pollen', x: Math.random() * cw, y: ch * (.35 + Math.random() * .6), vx: 2 + Math.random() * 3, vy: -2 - Math.random() * 2, g: 0, t: 0, life: 4 + Math.random() * 3, c: Math.random() < .5 ? '#fff8d0' : '#ffffff', ph: Math.random() * 9 });
    // brilhos na grama (sol batendo)
    if (nt < .4 && cnt('glint') < 4 && Math.random() < dt * 1.6) B.ps.push({ k: 'glint', x: Math.random() * cw, y: ch * (.4 + Math.random() * .58), vx: 0, vy: 0, g: 0, t: 0, life: .6, c: '#ffffff' });
    // linhas de vento na rajada
    if (B.gx > -1 && B.gx < 1 && cnt('gust') < 5 && Math.random() < dt * 9) B.ps.push({ k: 'gust', x: B.gx * cw - 10, y: ch * (.3 + Math.random() * .6), vx: 70 + Math.random() * 30, vy: 0, g: 0, t: 0, life: .45, c: '#ffffff', len: 4 + Math.floor(Math.random() * 6) });
    // vagalumes à noite
    if (nt > .5 && cnt('ffly') < 10 && Math.random() < dt * 2) B.ps.push({ k: 'ffly', x: Math.random() * cw, y: ch * (.35 + Math.random() * .6), vx: 0, vy: 0, g: 0, t: 0, life: 5 + Math.random() * 3, c: '#e8ff7a', ph: Math.random() * 9 });
  }
  function drawFx(dt){
    const cv = B.fx, c = cv.getContext('2d'), cw = cv.width, ch = cv.height;
    c.clearRect(0, 0, cw, ch);
    for (let i = B.ps.length - 1; i >= 0; i--){
      const p = B.ps[i]; p.t += dt; if (p.t > p.life || p.x > cw + 10 || p.y > ch + 10){ B.ps.splice(i, 1); continue; }
      const u = p.t / p.life, w = wind(p.x / cw);
      p.vy += p.g * dt;
      if (p.k === 'leaf'){ p.vx *= 1 - dt * 1.5; p.x += Math.sin(p.t * 7 + p.ph) * .35; }
      if (p.k === 'fall'){ p.x += (w * 4) * dt; p.y += Math.sin(p.t * 3 + p.ph) * .25; }
      if (p.k === 'pollen'){ p.x += (Math.sin(p.t * 1.3 + p.ph) * 2 + w * 2) * dt; }
      if (p.k === 'ffly'){ p.x += Math.sin(p.t * .9 + p.ph) * .3; p.y += Math.cos(p.t * .7 + p.ph) * .2; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const x = Math.round(p.x), y = Math.round(p.y);
      c.globalAlpha = u > .75 ? (1 - u) / .25 : 1;
      c.fillStyle = p.c;
      switch (p.k){
        case 'leaf': case 'fall': { const fl = Math.floor(p.t * 8 + p.ph) % 4; if (fl === 0) c.fillRect(x, y, 2, 1); else if (fl === 2) c.fillRect(x, y, 1, 2); else { c.fillRect(x, y, 1, 1); c.fillRect(x + 1, y + 1, 1, 1); } break; }
        case 'pollen': c.globalAlpha *= .55 + .45 * Math.sin(p.t * 4 + p.ph); c.fillRect(x, y, 1, 1); break;
        case 'glint': { const k = u < .5 ? 1 : 0; c.fillRect(x, y, 1, 1); if (k) { c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); } break; }
        case 'gust': c.globalAlpha *= .45; c.fillRect(x, y, p.len, 1); break;
        case 'ffly': { const a = .5 + .5 * Math.sin(p.t * 3 + p.ph); c.globalAlpha *= a; c.fillRect(x, y, 1, 1); c.globalAlpha *= .35; c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); break; }
        default: c.fillRect(x, y, 1, 1);
      }
    }
    c.globalAlpha = 1;
  }
  // tela de captura: folhas e pólen passando por cima da foto, na mesma pixelização
  function mountStage(stage){
    B.stage = stage; B.sfx = document.createElement('canvas'); B.sfx.className = 'ce-fx'; B.sfx.setAttribute('aria-hidden', 'true'); stage.appendChild(B.sfx);
    const sz = () => { const u = 3, w = stage.clientWidth, h = stage.clientHeight; if (!w) return; B.sfx.width = Math.ceil(w / u); B.sfx.height = Math.ceil(h / u); B.sfx.style.width = B.sfx.width * u + 'px'; B.sfx.style.height = B.sfx.height * u + 'px'; };
    sz(); new ResizeObserver(sz).observe(stage);
  }
  function stageFx(dt){
    const cv = B.sfx, c = cv.getContext('2d'), cw = cv.width, ch = cv.height, nt = night();
    if (B.sps.length < 9 && Math.random() < dt * 1.4) B.sps.push({ k: Math.random() < .55 ? 'fall' : 'pollen', x: -2, y: ch * (.15 + Math.random() * .7), vx: 10 + Math.random() * 12, vy: (Math.random() - .3) * 4, t: 0, life: 14, c: Math.random() < .5 ? LEAF[Math.floor(Math.random() * 3)] : '#fff8d0', ph: Math.random() * 9 });
    if (nt > .5 && B.sps.length < 12 && Math.random() < dt) B.sps.push({ k: 'ffly', x: Math.random() * cw, y: ch * (.4 + Math.random() * .5), vx: 0, vy: 0, t: 0, life: 5, c: '#e8ff7a', ph: Math.random() * 9 });
    c.clearRect(0, 0, cw, ch);
    for (let i = B.sps.length - 1; i >= 0; i--){
      const p = B.sps[i]; p.t += dt; if (p.t > p.life || p.x > cw + 4){ B.sps.splice(i, 1); continue; }
      p.x += p.vx * dt + (p.k === 'ffly' ? Math.sin(p.t + p.ph) * .3 : 0); p.y += p.vy * dt + Math.sin(p.t * 2.4 + p.ph) * .2;
      const x = Math.round(p.x), y = Math.round(p.y), u = p.t / p.life; c.globalAlpha = u > .8 ? (1 - u) / .2 : 1; c.fillStyle = p.c;
      if (p.k === 'fall'){ const fl = Math.floor(p.t * 7 + p.ph) % 4; if (fl === 0) c.fillRect(x, y, 2, 1); else if (fl === 2) c.fillRect(x, y, 1, 2); else { c.fillRect(x, y, 1, 1); c.fillRect(x + 1, y + 1, 1, 1); } }
      else if (p.k === 'ffly'){ c.globalAlpha *= .5 + .5 * Math.sin(p.t * 3 + p.ph); c.fillRect(x, y, 1, 1); }
      else { c.globalAlpha *= .6 + .4 * Math.sin(p.t * 4 + p.ph); c.fillRect(x, y, 1, 1); }
    }
    c.globalAlpha = 1;
  }
  function start(){ if (!B.raf){ B.last = performance.now(); B.raf = requestAnimationFrame(loop); } }
  // 12 quadros por segundo nas moitas (cara de pixel art); partículas a cada quadro
  function loop(now){
    const dt = Math.min(.05, (now - B.last) / 1000); B.last = now;
    const fieldOn = B.field && B.field.offsetParent !== null, stageOn = B.stage && B.stage.offsetParent !== null;
    if (!fieldOn && !stageOn){ B.raf = 0; return; }
    if (reduced){ if (fieldOn) B.spots.forEach((s, i) => draw(i)); B.raf = 0; return; }
    if (fieldOn){
      B.t += dt; B.acc += dt; if (B.rust >= 0) B.rustT += dt;
      if (B.acc >= 1 / 12){ B.acc = 0; B.spots.forEach((s, i) => draw(i)); }
      if (B.rust >= 0 && Math.random() < dt * 3) burst(B.rust, 2);
      ambient(dt); drawFx(dt);
    }
    if (stageOn && B.sfx) stageFx(dt);
    B.raf = requestAnimationFrame(loop);
  }
  return { mount, mountStage, start, rustle, stop, burst, unit: () => B.u };
})();
